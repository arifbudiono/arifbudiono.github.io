---
title: "Ansible untuk sysadmin: dari inventory sampai playbook pertama"
description: "Berhenti mengulang perintah yang sama di setiap server. Mengenal Ansible lewat contoh nyata: inventory, perintah ad-hoc, playbook baseline dengan template dan handler, serta uji aman dengan --check --diff."
date: 2026-12-08
tags: [ansible, automation, linux]
featured: false
lang: id
---

Seri [Hardening server Linux baru](/posts/hardening-ssh/) membahas langkah yang sama untuk setiap server: buat user admin, perketat SSH, pasang firewall dan fail2ban. Mengerjakannya manual di satu server itu wajar. Di sepuluh server, hasilnya hampir pasti berbeda-beda, karena ada yang terlewat atau salah ketik.

Ansible menyelesaikan masalah itu. Anda menulis kondisi yang diinginkan dalam file YAML, lalu Ansible memastikan setiap server mencapai kondisi tersebut lewat SSH. Tidak ada agent yang perlu dipasang di server tujuan; cukup SSH dan Python, yang sudah ada di hampir semua distribusi Linux.

## Konsep dalam satu menit

| Istilah | Artinya |
|---|---|
| **Control node** | Mesin tempat Ansible dijalankan (laptop atau server admin) |
| **Managed node** | Server yang dikelola |
| **Inventory** | Daftar managed node, dikelompokkan per peran |
| **Module** | Unit kerja, misalnya `apt`, `copy`, `service`, `user` |
| **Task** | Satu pemanggilan module dengan parameternya |
| **Playbook** | File YAML berisi urutan task untuk sekelompok host |
| **Handler** | Task yang hanya berjalan bila dipicu perubahan, misalnya reload service |

Sifat terpenting Ansible adalah **idempoten**: menjalankan playbook yang sama berkali-kali menghasilkan kondisi akhir yang sama. Bila server sudah sesuai, Ansible tidak mengubah apa pun.

## 1. Pasang Ansible di control node

Control node harus Linux atau macOS. Di Windows, gunakan WSL. Cara yang paling bersih adalah `pipx`, karena Ansible terpasang di lingkungan terpisah dan tidak mengganggu Python sistem:

```bash
sudo apt install pipx
pipx install --include-deps ansible
ansible --version
```

Managed node tidak butuh instalasi apa pun, selama bisa diakses lewat SSH dengan key dan punya Python 3.

## 2. Susun folder proyek

```text
infra/
├── ansible.cfg
├── inventory.ini
├── group_vars/
│   └── all.yml
├── templates/
│   └── 10-hardening.conf.j2
└── site.yml
```

`ansible.cfg` di folder proyek membuat perintah tidak perlu diberi opsi panjang setiap kali:

```ini
[defaults]
inventory = inventory.ini
remote_user = deploy
callback_result_format = yaml
```

`callback_result_format = yaml` membuat output error lebih mudah dibaca dibanding JSON satu baris panjang.

## 3. Inventory

Kelompokkan server berdasarkan perannya. Nama kelompok nanti dipakai untuk memilih target:

```ini
[web]
web1 ansible_host=10.0.0.11
web2 ansible_host=10.0.0.12

[db]
db1 ansible_host=10.0.0.21
```

Uji koneksi ke semua server:

```bash
ansible all -m ping
```

```text
web1 | SUCCESS => {"changed": false, "ping": "pong"}
web2 | SUCCESS => {"changed": false, "ping": "pong"}
db1  | SUCCESS => {"changed": false, "ping": "pong"}
```

`ping` di sini bukan ICMP. Module ini memastikan Ansible bisa login lewat SSH dan menjalankan Python di server tujuan.

## 4. Perintah ad-hoc

Untuk pekerjaan sekali jalan, tidak perlu playbook:

```bash
ansible all -a "uptime"                                   # jalankan perintah di semua server
ansible web -a "df -h /"                                  # hanya kelompok web
ansible all -b -m ansible.builtin.apt -a "name=htop state=present update_cache=true"
ansible db1 -m ansible.builtin.setup -a "filter=ansible_distribution*"
```

`-b` (become) menjalankan perintah dengan sudo. Ad-hoc cocok untuk mengecek sesuatu dengan cepat. Untuk perubahan yang ingin diulang dan ditinjau, tulis playbook.

## 5. Playbook pertama: baseline semua server

Variabel diletakkan di `group_vars/all.yml`, supaya nilai yang sama tidak tersebar di banyak file:

```yaml
admin_user: deploy
ssh_max_auth_tries: 3
baseline_packages:
  - htop
  - curl
  - unattended-upgrades
  - fail2ban
```

Konfigurasi SSH dibuat dari template Jinja2, `templates/10-hardening.conf.j2`. Isinya sama dengan file override di [tulisan hardening SSH](/posts/hardening-ssh/), hanya nilainya diambil dari variabel:

```ini
# Dikelola oleh Ansible. Perubahan manual akan ditimpa.
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowUsers {{ admin_user }}
MaxAuthTries {{ ssh_max_auth_tries }}
X11Forwarding no
```

Lalu playbook-nya, `site.yml`:

```yaml
- name: Baseline untuk semua server
  hosts: all
  become: true

  tasks:
    - name: Pasang paket dasar
      ansible.builtin.apt:
        name: "{{ baseline_packages }}"
        state: present
        update_cache: true
        cache_valid_time: 3600

    - name: Pasang konfigurasi hardening SSH
      ansible.builtin.template:
        src: templates/10-hardening.conf.j2
        dest: /etc/ssh/sshd_config.d/10-hardening.conf
        owner: root
        group: root
        mode: "0644"
      notify: Reload ssh

    - name: Validasi konfigurasi sshd
      ansible.builtin.command: sshd -t
      changed_when: false

    - name: Pastikan fail2ban aktif
      ansible.builtin.service:
        name: fail2ban
        state: started
        enabled: true

  handlers:
    - name: Reload ssh
      ansible.builtin.service:
        name: ssh
        state: reloaded
```

Beberapa hal yang membuat playbook ini aman:

- **Handler hanya berjalan bila template berubah.** Bila file di server sudah sama, SSH tidak di-reload sama sekali.
- **Handler berjalan di akhir play.** Task validasi `sshd -t` dijalankan lebih dulu. Bila konfigurasinya salah, play berhenti dengan error dan reload tidak pernah terjadi, sehingga Anda tidak terkunci dari server.
- **`changed_when: false`** memberi tahu Ansible bahwa perintah validasi hanya membaca, jadi tidak dihitung sebagai perubahan.
- **Nama module lengkap** (`ansible.builtin.apt`, bukan `apt`) menghindari bentrok dengan module dari collection lain.

## 6. Jalankan dengan aman

Selalu mulai dengan mode simulasi. `--check` tidak mengubah apa pun, dan `--diff` menampilkan isi file yang akan berubah:

```bash
ansible-playbook site.yml --check --diff
```

Uji ke satu server dulu sebelum ke semuanya:

```bash
ansible-playbook site.yml --limit web1
```

Bila hasilnya sesuai, jalankan untuk semua server:

```bash
ansible-playbook site.yml
```

Di akhir eksekusi, Ansible menampilkan ringkasan per host:

```text
PLAY RECAP *********************************************************************
db1    : ok=6  changed=3  unreachable=0  failed=0  skipped=0  rescued=0  ignored=0
web1   : ok=6  changed=3  unreachable=0  failed=0  skipped=0  rescued=0  ignored=0
web2   : ok=6  changed=3  unreachable=0  failed=0  skipped=0  rescued=0  ignored=0
```

Jalankan playbook yang sama sekali lagi. Bila semuanya benar, `changed=0` di setiap host. Inilah bukti idempotensi, dan sekaligus cara cepat mendeteksi server yang "melenceng" karena diubah manual.

## 7. Jangan simpan rahasia sebagai teks biasa

Password database, token API, dan sejenisnya tidak boleh masuk repository dalam bentuk terbaca. Ansible Vault mengenkripsi nilai tersebut:

```bash
ansible-vault encrypt_string 'rahasia-yang-panjang' --name 'db_password'
```

Hasilnya bisa ditempel ke `group_vars`, lalu playbook dijalankan dengan `--ask-vault-pass` atau `--vault-password-file`. File password vault itu sendiri tentu tidak boleh ikut di-commit.

## Langkah berikutnya

- **Roles**: memecah playbook besar menjadi bagian yang bisa dipakai ulang (`roles/baseline`, `roles/nginx`). Buat kerangkanya dengan `ansible-galaxy role init`.
- **ansible-lint**: memeriksa playbook terhadap praktik yang disarankan sebelum dijalankan.
- **Windows Server**: Ansible juga bisa mengelola Windows lewat WinRM atau SSH dengan collection `ansible.windows`, sehingga script PowerShell seperti di [tulisan inventaris Windows Server](/posts/powershell-server-inventory/) bisa dijalankan dari satu tempat.

Simpan folder `infra/` di Git. Setiap perubahan konfigurasi server kini punya riwayat, bisa ditinjau sebelum diterapkan, dan bisa dikembalikan bila ada yang salah.
