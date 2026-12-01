---
title: "Incremental backups with rsync and a systemd timer"
description: "Daily snapshot-style backups using rsync --link-dest, scheduled by a systemd timer instead of cron, with logs you can actually find."
date: 2025-08-30
updated: 2026-10-05
tags: [linux, backup, rsync, systemd, bash]
featured: true
---

Cron works, but systemd timers give you logging in the journal, missed-run catch-up with `Persistent=true`, and a unit you can start by hand to test. Paired with `rsync --link-dest`, you get daily snapshots that only cost disk space for files that changed.

## The backup script

Each run creates a dated directory. Unchanged files are hard links to the previous snapshot:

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

## The service and timer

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

## Enable and test

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now backup-snapshot.timer
sudo systemctl start backup-snapshot.service   # run once now
systemctl list-timers backup-snapshot.timer
journalctl -u backup-snapshot.service --since today
```

**Update:** the retention line now uses `-mtime +30` on directories only, so a stray file in the snapshot folder can no longer be deleted by accident.

A backup you have never restored is a hope, not a backup. Schedule a monthly restore test into a scratch directory.
