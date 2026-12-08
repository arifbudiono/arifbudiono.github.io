---
title: "Ansible dari container Docker: mengelola container di server remote dengan benar"
description: "Ansible dibungkus dalam image Docker, lalu dipakai untuk dua jenis target: container di Docker host remote dan server biasa. Tanpa SSH di dalam container, tanpa membuka Docker API ke jaringan."
date: 2026-12-08
tags: [ansible, docker, automation, linux]
featured: false
lang: id
---

Di [tulisan pengantar Ansible](/posts/ansible-playbook-pertama/), Ansible dipasang langsung di control node. Tulisan ini membungkusnya dalam image Docker, lalu memakainya untuk dua jenis target:

- **Container** yang berjalan di sebuah Docker host remote.
- **Server biasa** yang tidak memakai container.

Bagian container sering dikerjakan dengan cara yang terlihat praktis tetapi rapuh: memasang sshd di dalam container, atau membuka Docker API lewat TCP. Keduanya dihindari di sini.

## Prinsip: kelola container dari host-nya

Container berbeda dari server. Isinya seharusnya ditentukan oleh **image** dan **parameter saat dibuat** (environment, volume, port), bukan diubah dari dalam setelah berjalan. Konsekuensinya:

| Hindari | Gunakan |
|---|---|
| sshd di dalam container agar bisa di-SSH | Ansible SSH ke **Docker host**, lalu mengelola container lewat socket lokal host itu |
| Docker API dibuka di TCP `2375` | Socket lokal `/var/run/docker.sock` di host. Bila TCP benar-benar perlu, port `2376` dengan TLS dan sertifikat klien |
| Memasang paket ke container yang sedang berjalan | Ubah Dockerfile, bangun image baru, lalu buat ulang container |
| Image `:latest` | Tag versi yang jelas, misalnya `nginx:1.27-alpine` |
| `docker.sock` di-mount ke control node | Control node cukup punya key SSH ke host |

Masuk ke dalam container (`docker exec`) tetap boleh, tetapi untuk diagnosis seperti mengecek konfigurasi atau membaca status, bukan untuk mengubah isi container.

## Gambaran lab

```text
laptop/admin host
└── container "ansible" (control node, sekali jalan)
     │ SSH (key lab)
     ├──► docker1  192.0.2.20   Docker host
     │       └─ docker.sock ──► container "web" (nginx)
     └──► web1     192.0.2.10   server biasa, tanpa container
```

Control node tidak punya akses Docker sama sekali. Ia hanya bisa SSH ke host yang key-nya diizinkan, dan semua perintah Docker berjalan di Docker host itu sendiri.

## Struktur folder

```text
ansible-lab/
├── Dockerfile
├── inventory.ini
├── site.yml
├── known_hosts        # dibuat otomatis saat koneksi pertama
└── keys/              # jangan di-commit
    ├── ansible_lab
    └── ansible_lab.pub
```

## 1. Image control node

```dockerfile
FROM python:3.13-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-client \
 && rm -rf /var/lib/apt/lists/*

# Kunci versinya untuk tim, misalnya "ansible-core==2.18.*".
RUN pip install --no-cache-dir ansible-core \
 && ansible-galaxy collection install community.docker

WORKDIR /work
```

```bash
docker build -t ansible-cn .
docker run --rm ansible-cn ansible --version
```

Image ini tidak butuh SDK Docker dan tidak butuh akses ke Docker lokal. Module `community.docker` berjalan di Docker host target, bukan di control node.

## 2. Key SSH khusus lab

```bash
mkdir -p keys
ssh-keygen -t ed25519 -f keys/ansible_lab -N "" -C "ansible-lab"
chmod 600 keys/ansible_lab
touch known_hosts
```

Pasang public key ke user admin di kedua host, lalu pastikan bisa login:

```bash
ssh-copy-id -i keys/ansible_lab.pub admin@192.0.2.20
ssh-copy-id -i keys/ansible_lab.pub admin@192.0.2.10
```

Key ini tanpa passphrase agar Ansible bisa berjalan tanpa ditanya. Gunakan hanya untuk host yang memang dikelola Ansible, dan tambahkan `keys/` ke `.gitignore`.

## 3. Pembungkus `ansible-docker`

Cukup satu mount: folder proyek. Key, inventory, dan `known_hosts` semuanya ada di sana.

```bash
alias ansible-docker='docker run --rm -it -v "$PWD":/work ansible-cn'
```

Tidak ada mount `~/.ssh` dan tidak ada mount `docker.sock`. Container Ansible hanya melihat folder proyek ini.

## 4. Inventory

`inventory.ini`:

```ini
[docker_hosts]
docker1 ansible_host=192.0.2.20

[servers]
web1 ansible_host=192.0.2.10

[all:vars]
ansible_user=admin
ansible_ssh_private_key_file=/work/keys/ansible_lab
ansible_ssh_common_args='-o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=/work/known_hosts'
```

- `StrictHostKeyChecking=accept-new` menerima host key **sekali** untuk host baru, lalu menolak bila key itu berubah. Jangan pakai `no`, karena koneksi tetap jalan walau ada yang menyamar sebagai server Anda.
- `UserKnownHostsFile=/work/known_hosts` menyimpan host key di folder proyek, sehingga tetap ada walau container Ansible dibuat ulang setiap kali dijalankan.

Uji koneksi:

```bash
ansible-docker ansible -i inventory.ini all -m ping
```

## 5. Playbook

`site.yml` berisi dua play: satu untuk Docker host beserta container-nya, satu untuk server biasa.

```yaml
- name: Docker host dan container
  hosts: docker_hosts
  become: true
  vars:
    web_image: nginx:1.27-alpine

  tasks:
    - name: Pasang library Python untuk module community.docker
      ansible.builtin.apt:
        name: python3-docker
        state: present
        update_cache: true
        cache_valid_time: 3600

    - name: Jalankan container web
      community.docker.docker_container:
        name: web
        image: "{{ web_image }}"
        state: started
        restart_policy: unless-stopped
        published_ports:
          - "127.0.0.1:8080:80"
        read_only: true
        tmpfs:
          - /var/cache/nginx
          - /var/run
          - /tmp
        healthcheck:
          test: ["CMD", "wget", "-qO-", "http://127.0.0.1/"]
          interval: 30s
          timeout: 3s
          retries: 3

    - name: Tunggu sampai container sehat
      community.docker.docker_container_info:
        name: web
      register: web_info
      until: web_info.container.State.Health.Status == "healthy"
      retries: 10
      delay: 5

    - name: Validasi konfigurasi nginx di dalam container
      community.docker.docker_container_exec:
        container: web
        command: nginx -t
      changed_when: false

- name: Server biasa
  hosts: servers
  become: true
  tasks:
    - name: Pasang paket dasar
      ansible.builtin.apt:
        name: [curl, htop]
        state: present
        update_cache: true
        cache_valid_time: 3600
```

Yang dilakukan play pertama, dan alasannya:

- **`become: true`** dipakai untuk mengakses Docker, alih-alih memasukkan user `admin` ke grup `docker`. Anggota grup `docker` praktis setara root setiap saat, sedangkan sudo tercatat di log dan bisa dibatasi.
- **`docker_container` bersifat deklaratif.** Bila container sudah sesuai, tidak ada yang berubah. Bila `web_image` diganti, misalnya ke `nginx:1.27.3-alpine`, Ansible membuat ulang container dengan image baru. Begitulah update yang benar untuk container.
- **`read_only: true` + `tmpfs`** membuat filesystem container tidak bisa ditulis, kecuali folder sementara yang memang dibutuhkan Nginx. Bila container berhasil dibobol, penyerang tidak bisa menaruh file di sana.
- **Port di-bind ke `127.0.0.1`**, karena port yang di-publish Docker melewati firewall host. Akses dari luar sebaiknya lewat [reverse proxy](/posts/nginx-reverse-proxy/).
- **Healthcheck dan `until`** membuat playbook menunggu sampai aplikasi benar-benar melayani request, bukan sekadar prosesnya hidup. Lihat juga [tulisan Docker healthcheck](/posts/docker-healthcheck/).
- **`docker_container_exec`** dipakai hanya untuk membaca (`nginx -t`), dengan `changed_when: false`.

Docker sendiri diasumsikan sudah terpasang di `docker1`, misalnya dengan langkah di [tulisan dasar Docker](/posts/docker-dasar-ubuntu-sles/). Untuk SLES, ganti module `apt` dengan `community.general.zypper`.

## 6. Jalankan

```bash
ansible-docker ansible-playbook -i inventory.ini site.yml --check --diff -K
ansible-docker ansible-playbook -i inventory.ini site.yml -K
```

`-K` meminta password sudo user `admin`. Jalankan sekali lagi: `PLAY RECAP` harus menunjukkan `changed=0` di kedua host.

Cek hasilnya langsung di Docker host:

```bash
ssh -i keys/ansible_lab admin@192.0.2.20 'sudo docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}"'
```

## Bila aplikasi memakai Compose

Banyak layanan sudah punya `docker-compose.yaml`. Ansible bisa menyalin file itu ke Docker host lalu menjalankannya dengan `community.docker.docker_compose_v2`:

```yaml
- name: Salin file Compose
  ansible.builtin.copy:
    src: files/docker-compose.yaml
    dest: /opt/app/docker-compose.yaml
    mode: "0644"

- name: Jalankan stack
  community.docker.docker_compose_v2:
    project_src: /opt/app
    state: present
```

Prinsipnya sama: Ansible mengelola file dan siklus hidup container dari host, bukan masuk ke dalam container.

## Kapan koneksi `docker_api` boleh dipakai

`community.docker` juga punya connection plugin `docker_api`, yang membuat Ansible menjalankan task langsung **di dalam** container seolah-olah container itu sebuah server. Ini berguna untuk menguji playbook di container lokal saat mengembangkan role. Untuk container di server remote, cara ini membutuhkan Docker API yang bisa dijangkau dari control node, yang berarti membuka akses setara root ke host lewat jaringan. Hindari untuk lingkungan nyata.

## Ringkasan praktik terbaik

1. Tidak ada sshd di dalam container. Kelola container dari Docker host-nya.
2. Docker API tidak dibuka ke jaringan. Bila terpaksa, gunakan TLS dengan sertifikat klien.
3. Control node tidak me-mount `docker.sock` bila tidak perlu.
4. Akses Docker lewat `become`, bukan grup `docker`.
5. Image dengan tag versi, perubahan lewat image baru, bukan lewat `exec`.
6. Container dibatasi: `read_only`, `tmpfs` seperlunya, port di `127.0.0.1`, dan healthcheck.
7. Login dengan key khusus, host key diverifikasi dengan `accept-new`, dan semua rahasia di luar repository.
