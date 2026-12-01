---
title: "snapshot-backup"
description: "rsync --link-dest snapshots with systemd units, retention, and a restore test that runs every month."
tags: [bash, backup, systemd]
repo: "https://github.com/arifbudiono/snapshot-backup"
order: 3
snippet:
  file: "backup-snapshot.timer"
  lang: "ini"
  code: |
    [Timer]
    OnCalendar=*-*-* 02:30
    RandomizedDelaySec=15m
    Persistent=true
---
