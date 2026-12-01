---
title: "Memblokir penyerang berulang dengan fail2ban"
description: "Mengonfigurasi jail fail2ban untuk SSH dan Nginx dengan backend nftables, lalu memastikan ban benar-benar terjadi."
date: 2025-04-12
tags: [linux, fail2ban, nginx, security, hardening]
featured: false
series: "Hardening server Linux baru"
seriesPart: 3
lang: id
---

Rate limit memperlambat penyerang; fail2ban membuat mereka pergi. fail2ban memantau file log (atau journal systemd), menghitung kegagalan per IP, lalu memasang ban sementara.

## Instal dan konfigurasi

```bash
sudo apt install fail2ban
```

Jangan pernah mengedit `jail.conf`. Taruh pengaturan Anda di `jail.local`:

```ini
# /etc/fail2ban/jail.local
[DEFAULT]
banaction = nftables-multiport
backend   = systemd
bantime   = 1h
findtime  = 10m
maxretry  = 5
ignoreip  = 127.0.0.1/8 ::1

[sshd]
enabled = true

[nginx-botsearch]
enabled  = true
backend  = auto
logpath  = /var/log/nginx/access.log
maxretry = 10
```

## Verifikasi

```bash
sudo systemctl restart fail2ban
sudo fail2ban-client status
sudo fail2ban-client status sshd
```

Setelah sehari di IP publik, penghitung `Total banned` untuk `sshd` jarang sekali nol.

## Penutup seri

Tiga perubahan kecil (SSH hanya dengan key, firewall default-deny, dan ban otomatis) menghilangkan sebagian besar "kebisingan" yang menimpa server publik. Tidak satu pun menggantikan patching: aktifkan juga `unattended-upgrades` untuk update keamanan.
