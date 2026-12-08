---
title: "Lab Ansible dengan Docker Compose: target container dan server"
description: "Membangun lab Ansible dengan Docker Compose: satu container sebagai control node, satu container Ubuntu dengan SSH sebagai target, ditambah server sungguhan. Login memakai key, bukan password, dan host key tetap diverifikasi."
date: 2026-12-08
tags: [ansible, docker, automation, linux]
featured: false
lang: id
---

Di [tulisan pengantar Ansible](/posts/ansible-playbook-pertama/), Ansible dipasang langsung di control node. Untuk belajar dan menguji playbook, lebih nyaman bila semuanya berjalan di Docker:

- Host cukup punya Docker. Ansible, Python, dan SSH client ada di dalam container.
- Target latihan berupa container Ubuntu yang bisa dibuang dan dibuat ulang kapan saja.
- Playbook yang sudah lolos di container bisa langsung diarahkan ke server sungguhan.

Lab ini berisi tiga mesin:

```text
host (Docker terpasang)
├── ansible-master   container, control node (Ansible + SSH client)
├── ubuntu-target    container, target latihan (sshd + Python)
│        └─ keduanya di network Docker "ansible-net"
└── vm-eksternal     server/VM sungguhan di 192.0.2.10, dihubungi lewat SSH
```

Bila Docker belum terpasang, lihat dulu [tulisan dasar Docker](/posts/docker-dasar-ubuntu-sles/).

## Struktur folder

```text
~/docker/ansible/
├── docker-compose.yml
├── Dockerfile            # image ansible-master
├── Dockerfile.target     # image ubuntu-target
├── .dockerignore
├── keys/                 # key SSH khusus lab, jangan di-commit
│   ├── ansible_lab
│   └── ansible_lab.pub
└── playbooks/            # di-mount ke /ansible di ansible-master
    ├── ansible.cfg
    ├── hosts.ini
    └── site.yml
```

## 1. Buat key SSH khusus lab

Semua login di lab ini memakai key, termasuk ke container target. Buat key terpisah dari key pribadi Anda, supaya bisa dicabut kapan saja tanpa mengganggu akses lain:

```bash
mkdir -p ~/docker/ansible/keys && cd ~/docker/ansible
ssh-keygen -t ed25519 -f keys/ansible_lab -N "" -C "ansible-lab"
chmod 600 keys/ansible_lab
```

Key ini sengaja tanpa passphrase agar Ansible bisa berjalan tanpa ditanya. Karena itu, gunakan hanya untuk lab dan server yang memang dikelola Ansible.

Cegah private key ikut terkirim ke Docker saat build. Buat `.dockerignore`:

```text
keys/ansible_lab
```

Bila folder ini disimpan di Git, tambahkan juga `keys/` ke `.gitignore`.

## 2. Image control node: `Dockerfile`

```dockerfile
FROM ubuntu:24.04

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ansible openssh-client iputils-ping vim-tiny \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /ansible
CMD ["/bin/bash"]
```

- `ubuntu:24.04`, bukan `ubuntu:latest`, supaya versi Ubuntu dan Ansible tidak berubah diam-diam saat image dibangun ulang.
- Paket `ansible` dari repository Ubuntu sudah membawa Python dan kumpulan collection umum. Versinya sedikit di belakang rilis terbaru, tapi stabil untuk lab.
- `rm -rf /var/lib/apt/lists/*` membuang cache daftar paket agar image lebih kecil.

## 3. Image target: `Dockerfile.target`

Container target dibuat menyerupai server: ada sshd dan Python, dan login root hanya boleh dengan key.

```dockerfile
FROM ubuntu:24.04

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      openssh-server python3 \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /root/.ssh \
 && chmod 700 /root/.ssh \
 && sed -i -E 's/^#?PermitRootLogin .*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config \
 && sed -i -E 's/^#?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config

# Hanya public key yang masuk ke image.
COPY keys/ansible_lab.pub /root/.ssh/authorized_keys
RUN chmod 600 /root/.ssh/authorized_keys

EXPOSE 22
CMD ["/usr/sbin/sshd", "-D", "-e"]
```

Tidak ada password di sini. Password yang di-set dengan `RUN ... chpasswd` akan ikut tersimpan di riwayat image dan bisa dilihat siapa pun lewat `docker history`. Dengan `PermitRootLogin prohibit-password` dan `PasswordAuthentication no`, satu-satunya cara masuk adalah dengan key lab.

## 4. `docker-compose.yml`

Kedua container didefinisikan sebagai service, sehingga otomatis berada di network `ansible-net` yang sama dan bisa saling memanggil dengan nama:

```yaml
services:
  ansible-master:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: ansible-master
    tty: true
    stdin_open: true
    volumes:
      - ./playbooks:/ansible
      - ./keys/ansible_lab:/root/.ssh/ansible_lab:ro
    networks:
      - ansible-net
    depends_on:
      - ubuntu-target

  ubuntu-target:
    build:
      context: .
      dockerfile: Dockerfile.target
    container_name: ubuntu-target
    networks:
      - ansible-net

networks:
  ansible-net:
    driver: bridge
```

- `tty` dan `stdin_open` membuat `ansible-master` tetap hidup, sehingga bisa dimasuki dengan `docker exec`.
- Yang di-mount hanya **satu file key lab**, dan read-only (`:ro`). Me-mount seluruh `~/.ssh` host secara read-write akan memberi root di dalam container kendali atas key dan `authorized_keys` milik user di host.
- `ubuntu-target` tidak membuka port ke host. Ia hanya bisa dijangkau dari dalam network `ansible-net`.

## 5. Siapkan server sungguhan

Pasang public key lab ke user admin di server, lalu login sekali untuk memastikan semuanya berjalan:

```bash
ssh-copy-id -i keys/ansible_lab.pub admin@192.0.2.10
ssh -i keys/ansible_lab admin@192.0.2.10 'sudo -v && python3 --version'
```

User `admin` perlu hak sudo. Bila sudo meminta password, jalankan playbook nanti dengan opsi `-K`.

## 6. Inventory dan konfigurasi Ansible

`playbooks/hosts.ini`:

```ini
[container]
ubuntu-target ansible_user=root

[vms]
vm-eksternal ansible_host=192.0.2.10 ansible_user=admin

[all:vars]
ansible_ssh_private_key_file=/root/.ssh/ansible_lab
ansible_ssh_common_args='-o StrictHostKeyChecking=accept-new'
```

`playbooks/ansible.cfg`:

```ini
[defaults]
inventory = hosts.ini
```

Tentang `StrictHostKeyChecking`:

- `no` membuat SSH menerima host key apa pun, setiap saat. Bila ada yang menyamar sebagai server Anda, Ansible tetap terhubung tanpa peringatan.
- `accept-new` menerima host key **sekali** untuk host yang belum dikenal, lalu menolak bila key itu berubah di kemudian hari. Ini kompromi yang aman untuk lab maupun server.

Host key yang diterima disimpan di `/root/.ssh/known_hosts` di dalam `ansible-master`. Bila container itu dibuat ulang, host key akan diterima ulang sekali lagi.

## 7. Playbook: `playbooks/site.yml`

```yaml
- name: Kenali semua target
  hosts: all
  tasks:
    - name: Tampilkan OS
      ansible.builtin.debug:
        msg: "{{ inventory_hostname }}: {{ ansible_distribution }} {{ ansible_distribution_version }}"

- name: Konfigurasi container target
  hosts: container
  tasks:
    - name: Pasang paket dasar
      ansible.builtin.apt:
        name: [curl, htop]
        state: present
        update_cache: true

    - name: Tulis file penanda
      ansible.builtin.copy:
        dest: /etc/dikelola-ansible
        content: "Dikelola oleh ansible-master\n"
        mode: "0644"

- name: Konfigurasi server
  hosts: vms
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
        content: "Dikelola oleh ansible-master\n"
        mode: "0644"
```

Perbedaannya hanya di `become`. Di container target Ansible sudah login sebagai root. Di server, Ansible login sebagai `admin` lalu naik ke root lewat sudo.

## 8. Jalankan lab

Bangun dan nyalakan kedua container:

```bash
cd ~/docker/ansible
docker compose up -d --build
docker compose ps
```

Masuk ke control node dan uji koneksi:

```bash
docker exec -it ansible-master bash
ansible all -m ping
```

```text
ubuntu-target | SUCCESS => {"changed": false, "ping": "pong"}
vm-eksternal  | SUCCESS => {"changed": false, "ping": "pong"}
```

Jalankan playbook, simulasi dulu lalu sungguhan:

```bash
ansible-playbook site.yml --check --diff -K
ansible-playbook site.yml -K
```

Perintah yang sama juga bisa dijalankan dari host tanpa masuk ke container:

```bash
docker exec -it ansible-master ansible-playbook site.yml -K
```

Jalankan playbook sekali lagi. `PLAY RECAP` harus menunjukkan `changed=0` di kedua target.

## Jebakan yang perlu diketahui

- **Salah ketik nama variabel tidak menghasilkan error.** Ansible menganggap `ansibel_password` sebagai variabel biasa dan mengabaikannya. Bila login tidak berperilaku seperti yang diharapkan, cek ejaan variabel `ansible_*` lebih dulu. `ansible-inventory --host ubuntu-target` menampilkan semua variabel yang berlaku untuk satu host.
- **Login dengan password butuh `sshpass`.** Paket itu tidak ada di image control node, dan memang sebaiknya tidak dipakai. Key lebih aman dan tidak perlu disimpan sebagai teks biasa.
- **Perubahan di container target bersifat sementara.** Paket yang dipasang Ansible hilang ketika `ubuntu-target` dibuat ulang (`docker compose up --build` atau `down`/`up`). Itu justru berguna untuk latihan: target selalu bisa dikembalikan ke kondisi bersih.
- **Semua target dari image yang sama berbagi host key.** Host key sshd dibuat saat image dibangun. Untuk lab ini wajar, tapi jangan jadikan pola untuk container produksi.

## Alternatif: tanpa SSH di container

Bila yang ingin dikelola adalah container aplikasi yang tidak menjalankan sshd, Ansible bisa masuk lewat Docker API dengan connection plugin `community.docker.docker_api`. Syaratnya, control node punya SDK Python `docker` dan akses ke `/var/run/docker.sock` di host:

```ini
[apps]
web-app ansible_connection=community.docker.docker_api
```

Mount `docker.sock` memberi container akses setara root ke host, jadi gunakan hanya untuk control node yang Anda bangun sendiri.

## Membersihkan lab

```bash
docker compose down          # hentikan dan hapus kedua container
docker compose down --rmi local   # sekaligus hapus image yang dibangun lab ini
```

Key di `keys/` tetap ada. Bila lab tidak dipakai lagi, hapus juga public key `ansible-lab` dari `~/.ssh/authorized_keys` user `admin` di server.
