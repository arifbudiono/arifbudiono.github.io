---
title: "Log rotation for your own applications"
description: "Writing a logrotate rule for a custom service, choosing between copytruncate and a reload signal, and testing the rule without waiting a day."
date: 2025-10-11
tags: [linux, logrotate, logging]
featured: false
---

Distribution packages ship their own logrotate rules. Your in-house app does not, and one day `/var/log` fills the root partition. A rule takes five minutes to write.

## The rule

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

## copytruncate or a signal?

- **Signal (`postrotate`)**: the app reopens its log file. Nothing is lost, but the app must handle `SIGHUP`.
- **`copytruncate`**: logrotate copies the file and truncates it in place. Works with any app, but lines written during the copy can be lost.

Prefer the signal when you control the code.

## Test without waiting

```bash
sudo logrotate --debug /etc/logrotate.d/inventory-api   # dry run
sudo logrotate --force /etc/logrotate.d/inventory-api   # rotate now
ls -lh /var/log/inventory-api/
```
