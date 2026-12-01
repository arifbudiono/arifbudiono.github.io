---
title: "Hardening SSH di server Linux baru"
description: "Satu jam pertama di VPS baru: login hanya dengan key, user admin khusus, dan sshd_config yang menolak semua hal yang tidak diizinkan secara eksplisit."
date: 2025-03-08
updated: 2026-02-14
tags: [linux, ssh, security, hardening]
featured: true
series: "Hardening server Linux baru"
seriesPart: 1
lang: id
---

Server baru langsung bisa dijangkau dari seluruh internet begitu menyala. Dalam hitungan menit, auth log sudah penuh percobaan login dengan password ke `root`, `admin`, dan `ubuntu`. Tulisan ini membahas perubahan pertama yang saya lakukan, sebelum memasang apa pun.

## Buat user admin

Jangan bekerja sebagai root. Buat user biasa, beri akses sudo, lalu salin public key Anda:

```bash
adduser deploy
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh
cp ~/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh && chmod 600 /home/deploy/.ssh/authorized_keys
```

Buka terminal **kedua** dan pastikan Anda bisa login sebagai `deploy` sebelum melanjutkan. Terkunci di luar server jarak jauh adalah pelajaran yang cukup dialami sekali saja.

## Perketat sshd

Daripada mengedit file utama, taruh file override di `sshd_config.d`. File ini tidak akan tertimpa saat paket di-upgrade:

```ini
# /etc/ssh/sshd_config.d/10-hardening.conf
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowUsers deploy
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
```

Validasi sintaksnya sebelum reload. Salah ketik di sini adalah cara lain untuk kehilangan akses:

```bash
sudo sshd -t && sudo systemctl reload ssh
```

## Cek konfigurasi yang benar-benar berlaku

`sshd -T` menampilkan konfigurasi efektif setelah semua include digabung. Hanya tampilan inilah yang penting:

```bash
sudo sshd -T | grep -Ei '^(permitrootlogin|passwordauthentication|allowusers|maxauthtries)'
```

## Selanjutnya

Login hanya dengan key menghentikan serangan tebak password, tetapi port SSH masih terbuka untuk semua orang. Di bagian 2 kita memasang firewall default-deny dengan nftables di depannya.
