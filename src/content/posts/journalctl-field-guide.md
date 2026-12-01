---
title: "Panduan lapangan journalctl"
description: "Flag journalctl yang benar-benar saya pakai saat insiden: filter per unit, waktu dan prioritas, menelusuri boot sebelumnya, dan mencegah journal memakan disk."
date: 2026-10-31
tags: [linux, systemd, logging, troubleshooting]
featured: false
lang: id
---

Di mesin dengan systemd, journal sering menjadi jalan tercepat menuju jawaban, asalkan Anda tahu cara memangkasnya sampai tinggal baris yang penting.

## Filter dulu, baru baca

```bash
journalctl -u nginx.service --since "1 hour ago"        # satu unit, yang terbaru
journalctl -p warning -b                                 # warning ke atas, boot ini
journalctl -b -1 -e                                      # akhir boot sebelumnya
journalctl -k --grep "I/O error"                         # pesan kernel saja
journalctl _PID=4182                                     # satu proses
journalctl -u app.service -o json-pretty -n 5            # field terstruktur
```

`-b -1` adalah yang perlu diingat setelah reboot tak terduga: perintah ini menunjukkan bagaimana boot terakhir berakhir.

## Pantau beberapa unit sekaligus

```bash
journalctl -f -u nginx.service -u app.service -u postgresql.service
```

## Batasi ukurannya

Secara default journal boleh memakai hingga 10% filesystem. Tetapkan batas yang eksplisit:

```ini
# /etc/systemd/journald.conf.d/size.conf
[Journal]
SystemMaxUse=1G
MaxRetentionSec=1month
```

```bash
sudo systemctl restart systemd-journald
journalctl --disk-usage
```
