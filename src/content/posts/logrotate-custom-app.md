---
title: "Log rotation untuk aplikasi buatan sendiri"
description: "Menulis aturan logrotate untuk service custom, memilih antara copytruncate dan sinyal reload, serta menguji aturan tanpa harus menunggu sehari."
date: 2025-10-11
tags: [linux, logrotate, logging]
featured: false
lang: id
---

Paket distribusi membawa aturan logrotate sendiri. Aplikasi internal Anda tidak, dan suatu hari `/var/log` memenuhi partisi root. Menulis aturannya hanya butuh lima menit.

## Aturannya

```bash
# /etc/logrotate.d/inventory-api
/var/log/inventory-api/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    create 0640 inventory adm
    sharedscripts
    postrotate
        systemctl kill -s HUP inventory-api.service >/dev/null 2>&1 || true
    endscript
}
```

## copytruncate atau sinyal?

- **Sinyal (`postrotate`)**: aplikasi membuka ulang file log-nya. Tidak ada yang hilang, tetapi aplikasi harus menangani `SIGHUP`.
- **`copytruncate`**: logrotate menyalin file lalu mengosongkannya di tempat. Bekerja untuk aplikasi apa pun, tetapi baris yang ditulis selama proses salin bisa hilang.

Pilih sinyal bila Anda memegang kode aplikasinya.

## Uji tanpa menunggu

```bash
sudo logrotate --debug /etc/logrotate.d/inventory-api   # dry run
sudo logrotate --force /etc/logrotate.d/inventory-api   # rotasi sekarang
ls -lh /var/log/inventory-api/
```
