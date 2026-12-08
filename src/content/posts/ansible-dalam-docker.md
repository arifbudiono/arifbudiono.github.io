---
title: "Menjalankan Ansible dari container Docker: target container dan server"
description: "Membungkus Ansible dalam image Docker agar tidak perlu dipasang di host, lalu memakainya untuk dua jenis target: container lewat Docker API dan server biasa lewat SSH, dalam satu inventory."
date: 2026-12-08
tags: [ansible, docker, automation, linux]
featured: false
lang: id
---

Di [tulisan pengantar Ansible](/posts/ansible-playbook-pertama/), Ansible dipasang langsung di control node dengan `pipx`. Cara lain yang sering lebih praktis adalah menjalankan Ansible **di dalam container**:

- Host tidak perlu Python, pip, atau Ansible. Cukup Docker.
- Seluruh tim memakai versi Ansible dan collection yang sama persis, karena semuanya terkunci di image.
- Image yang sama bisa dipakai di laptop, server admin, maupun pipeline CI.

Tulisan ini membangun image tersebut, lalu memakainya untuk dua jenis target sekaligus: **container** yang dihubungi lewat Docker API, dan **server biasa** yang dihubungi lewat SSH. Bila Docker belum terpasang, lihat dulu [tulisan dasar Docker](/posts/docker-dasar-ubuntu-sles/).

## Gambaran besar

```text
host (Docker terpasang)
└── container "ansible"  ── control node
    ├── /var/run/docker.sock ──► container target1, target2   (Docker API)
    └── SSH ───────────────────► web1, db1                    (server biasa)
```

Container Ansible tidak berjalan terus. Setiap perintah membuat container baru, menjalankan Ansible, lalu container dihapus (`--rm`). Yang tersisa hanya hasil kerjanya di target.

## 1. Image untuk control node

Buat folder proyek, misalnya `ansible-lab/`, lalu `Dockerfile`:

```dockerfile
FROM python:3.13-slim

# Klien SSH untuk target server; git untuk collection/role dari repository.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-client git \
 && rm -rf /var/lib/apt/lists/*

# ansible-core + SDK Docker untuk koneksi ke container.
# Untuk tim, kunci versinya, misalnya "ansible-core==2.18.*".
RUN pip install --no-cache-dir ansible-core docker

# Collection untuk koneksi dan module Docker.
RUN ansible-galaxy collection install community.docker

WORKDIR /work
```

Build image-nya:

```bash
docker build -t ansible-cn .
docker run --rm ansible-cn ansible --version
```

Image ini memakai `ansible-core`, yaitu Ansible tanpa kumpulan collection besar. Collection yang dibutuhkan dipasang eksplisit, sehingga image tetap kecil dan isinya jelas.

## 2. Perintah pembungkus

Perintah `docker run` lengkapnya cukup panjang, jadi simpan sebagai alias di `~/.bashrc`:

```bash
alias ansible-docker='docker run --rm -it \
  -v "$PWD":/work \
  -v "$HOME/.ssh":/root/.ssh:ro \
  -v /var/run/docker.sock:/var/run/docker.sock \
  ansible-cn'
```

Setiap mount punya fungsi:

| Mount | Fungsi |
|---|---|
| `$PWD:/work` | Folder proyek (inventory, playbook) terlihat di dalam container |
| `~/.ssh:/root/.ssh:ro` | Key dan `known_hosts` untuk target SSH, hanya baca |
| `docker.sock` | Akses ke Docker host, untuk target berupa container |

> Mount `docker.sock` memberi container akses setara root ke host. Pakai hanya untuk image yang Anda bangun sendiri, dan jangan tambahkan bila tidak ada target container.

Setelah alias aktif, perintah Ansible dijalankan dengan awalan `ansible-docker`:

```bash
ansible-docker ansible --version
ansible-docker ansible-playbook -i inventory.yml site.yml
```

## 3. Siapkan target container

Sebagai contoh, jalankan dua container target. Ansible butuh Python di target, jadi gunakan image yang sudah membawanya:

```bash
docker run -d --name target1 python:3.13-slim sleep infinity
docker run -d --name target2 python:3.13-slim sleep infinity
```

`sleep infinity` hanya menjaga container tetap hidup untuk latihan. Untuk container aplikasi sungguhan, targetnya adalah container yang memang sedang berjalan.

Tidak ada SSH di dalam container ini. Ansible masuk lewat Docker API, sama seperti `docker exec`.

## 4. Siapkan target server

Untuk server biasa, syaratnya sama seperti di tulisan pengantar: user admin dengan key SSH dan sudo, serta Python 3. Login sekali dari host sebelum memakai Ansible:

```bash
ssh deploy@10.0.0.11
```

Langkah ini mencatat host key server ke `~/.ssh/known_hosts`. Karena folder `.ssh` di-mount read-only, container Ansible tidak bisa menambahkan host key baru sendiri, sehingga server yang belum pernah dikunjungi akan ditolak dengan error *Host key verification failed*. Perilaku ini justru aman: Anda memverifikasi setiap server baru secara sadar.

## 5. Satu inventory untuk dua jenis target

Format YAML memudahkan pengaturan per kelompok. Simpan sebagai `inventory.yml`:

```yaml
all:
  children:
    containers:
      hosts:
        target1:
        target2:
      vars:
        ansible_connection: community.docker.docker_api
        ansible_python_interpreter: /usr/local/bin/python3

    servers:
      hosts:
        web1:
          ansible_host: 10.0.0.11
        db1:
          ansible_host: 10.0.0.21
      vars:
        ansible_user: deploy
```

- Di kelompok `containers`, **nama host adalah nama container**, dan `ansible_connection` memakai Docker API, bukan SSH.
- `ansible_python_interpreter` ditulis eksplisit karena image `python:slim` menaruh Python di `/usr/local/bin`.
- Kelompok `servers` memakai koneksi default, yaitu SSH.

Uji koneksi ke semua target sekaligus:

```bash
ansible-docker ansible -i inventory.yml all -m ping
```

```text
target1 | SUCCESS => {"changed": false, "ping": "pong"}
target2 | SUCCESS => {"changed": false, "ping": "pong"}
web1    | SUCCESS => {"changed": false, "ping": "pong"}
db1     | SUCCESS => {"changed": false, "ping": "pong"}
```

## 6. Playbook untuk kedua target

`site.yml` berisi tiga play. Play pertama berlaku untuk semua target, dua lainnya menyesuaikan perbedaannya:

```yaml
- name: Kenali semua target
  hosts: all
  tasks:
    - name: Tampilkan OS dan jenis koneksi
      ansible.builtin.debug:
        msg: >-
          {{ inventory_hostname }}:
          {{ ansible_distribution }} {{ ansible_distribution_version }}
          via {{ ansible_connection | default('ssh') }}

- name: Konfigurasi container
  hosts: containers
  tasks:
    - name: Pasang curl
      ansible.builtin.apt:
        name: curl
        state: present
        update_cache: true

    - name: Tulis file penanda
      ansible.builtin.copy:
        dest: /etc/dikelola-ansible
        content: "Dikelola oleh Ansible dari container control node\n"
        mode: "0644"

- name: Konfigurasi server
  hosts: servers
  become: true
  tasks:
    - name: Pasang paket dasar
      ansible.builtin.apt:
        name: [curl, htop]
        state: present
        update_cache: true
        cache_valid_time: 3600

    - name: Tulis file penanda
      ansible.builtin.copy:
        dest: /etc/dikelola-ansible
        content: "Dikelola oleh Ansible dari container control node\n"
        mode: "0644"
```

Perbedaan utamanya ada di `become`. Proses di container contoh berjalan sebagai root, jadi tidak perlu sudo. Di server, Ansible login sebagai `deploy` lalu naik ke root dengan `become: true`.

Jalankan dengan simulasi dulu, lalu sungguhan:

```bash
ansible-docker ansible-playbook -i inventory.yml site.yml --check --diff
ansible-docker ansible-playbook -i inventory.yml site.yml
```

Bila dijalankan kedua kali, `PLAY RECAP` harus menunjukkan `changed=0` di semua target.

## 7. Cek hasilnya

Di target container:

```bash
docker exec target1 cat /etc/dikelola-ansible
docker exec target1 curl --version
```

Di target server:

```bash
ssh deploy@10.0.0.11 cat /etc/dikelola-ansible
```

## Catatan dan jebakan

- **Container tanpa Python.** Banyak image minimal (Alpine, distroless) tidak membawa Python, sehingga module biasa gagal. Untuk Alpine, pasang dulu lewat `ansible.builtin.raw: apk add --no-cache python3`. Untuk image distroless, Ansible memang bukan alat yang tepat.
- **Perubahan di container bersifat sementara.** Paket yang dipasang Ansible ke container hilang ketika container dibuat ulang dari image-nya. Untuk perubahan permanen, ubah Dockerfile. Target container paling cocok untuk pengecekan, perbaikan darurat, atau menguji playbook sebelum dijalankan ke server.
- **Folder proyek di Windows.** Bila folder proyek ada di drive Windows dan di-mount dari WSL, Ansible bisa menolak `ansible.cfg` dengan pesan *world writable directory*. Itu sebabnya contoh di atas memakai `-i inventory.yml` secara eksplisit. Simpan proyek di filesystem WSL (`~/ansible-lab`) agar `ansible.cfg` terbaca normal.
- **Permission key SSH.** SSH menolak private key yang bisa dibaca orang lain (*UNPROTECTED PRIVATE KEY FILE*). Pastikan `chmod 600 ~/.ssh/id_ed25519` di host sebelum di-mount.
- **Container di Docker host lain.** Contoh di sini memakai Docker host yang sama dengan tempat container Ansible berjalan. Untuk mengelola container di server lain, cara paling sederhana adalah menjalankan image `ansible-cn` yang sama di server tersebut.

Dengan pola ini, satu image kecil menjadi "toolbox" Ansible yang bisa dibawa ke mana saja, dan satu inventory cukup untuk mengelola container maupun server biasa.
