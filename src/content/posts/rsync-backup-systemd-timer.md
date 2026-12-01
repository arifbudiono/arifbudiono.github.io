---
title: "Backup inkremental dengan rsync dan systemd timer"
description: "Backup harian bergaya snapshot memakai rsync --link-dest, dijadwalkan dengan systemd timer alih-alih cron, dengan log yang benar-benar bisa ditemukan."
date: 2025-08-30
updated: 2026-10-05
tags: [linux, backup, rsync, systemd, bash]
featured: true
lang: id
---

Cron memang bekerja, tetapi systemd timer memberi log di journal, menjalankan ulang jadwal yang terlewat lewat `Persistent=true`, dan unit yang bisa dijalankan manual untuk pengujian. Dipadukan dengan `rsync --link-dest`, Anda mendapat snapshot harian yang hanya memakan ruang disk untuk file yang berubah.

## Script backup

Setiap eksekusi membuat direktori bertanggal. File yang tidak berubah menjadi hard link ke snapshot sebelumnya:

```bash
#!/usr/bin/env bash
# /usr/local/bin/backup-snapshot
set -euo pipefail

SRC="/srv/data/"
DEST="/backup/snapshots"
TODAY="$(date +%F)"
LATEST="$DEST/latest"

mkdir -p "$DEST"
rsync -aH --delete --numeric-ids \
  ${LATEST:+--link-dest="$LATEST"} \
  "$SRC" "$DEST/$TODAY/"

ln -sfn "$DEST/$TODAY" "$LATEST"
find "$DEST" -maxdepth 1 -type d -name '20*' -mtime +30 -exec rm -rf {} +
```

## Service dan timer

```ini
# /etc/systemd/system/backup-snapshot.service
[Unit]
Description=Daily rsync snapshot of /srv/data

[Service]
Type=oneshot
ExecStart=/usr/local/bin/backup-snapshot
Nice=10
IOSchedulingClass=idle
```

```ini
# /etc/systemd/system/backup-snapshot.timer
[Unit]
Description=Run backup-snapshot daily

[Timer]
OnCalendar=*-*-* 02:30
RandomizedDelaySec=15m
Persistent=true

[Install]
WantedBy=timers.target
```

## Aktifkan dan uji

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now backup-snapshot.timer
sudo systemctl start backup-snapshot.service   # jalankan sekali sekarang
systemctl list-timers backup-snapshot.timer
journalctl -u backup-snapshot.service --since today
```

**Update:** baris retensi sekarang memakai `-mtime +30` khusus untuk direktori, jadi file nyasar di folder snapshot tidak lagi bisa terhapus tanpa sengaja.

Backup yang belum pernah di-restore hanyalah harapan, bukan backup. Jadwalkan uji restore bulanan ke direktori sementara.
