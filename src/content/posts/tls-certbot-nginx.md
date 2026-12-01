---
title: "Sertifikat TLS gratis dengan Certbot dan Nginx"
description: "Menerbitkan sertifikat Let's Encrypt dengan metode webroot, memperbaruinya lewat timer, dan me-reload Nginx hanya bila ada yang berubah."
date: 2025-07-19
tags: [nginx, tls, letsencrypt, linux]
featured: false
lang: id
---

Plugin Nginx milik Certbot akan mengedit konfigurasi Anda secara otomatis. Saya lebih suka metode webroot: Certbot hanya menulis sebuah file, dan konfigurasi Nginx tetap berada di bawah version control.

## Sajikan direktori challenge

```nginx
server {
    listen 80;
    server_name example.com www.example.com;

    location /.well-known/acme-challenge/ {
        root /var/www/acme;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}
```

## Terbitkan sertifikat

```bash
sudo mkdir -p /var/www/acme
sudo certbot certonly --webroot -w /var/www/acme -d example.com -d www.example.com
```

## Reload saat pembaruan

Paket Debian sudah menyertakan `certbot.timer`. Tambahkan deploy hook agar Nginx hanya di-reload ketika sebuah sertifikat benar-benar diperbarui:

```bash
#!/bin/sh
# /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
systemctl reload nginx
```

Jadikan executable, lalu latih proses pembaruannya:

```bash
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
sudo certbot renew --dry-run
```
