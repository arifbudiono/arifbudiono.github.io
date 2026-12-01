---
title: "A field guide to journalctl"
description: "The journalctl flags I actually use during incidents: filtering by unit, time and priority, following boots, and keeping the journal from eating the disk."
date: 2026-10-31
tags: [linux, systemd, logging, troubleshooting]
featured: false
---

On systemd machines the journal is often the fastest route to an answer, as long as you know how to cut it down to the lines that matter.

## Filter, then read

```bash
journalctl -u nginx.service --since "1 hour ago"        # one unit, recent
journalctl -p warning -b                                 # warnings and worse, this boot
journalctl -b -1 -e                                      # end of the previous boot
journalctl -k --grep "I/O error"                         # kernel messages only
journalctl _PID=4182                                     # one process
journalctl -u app.service -o json-pretty -n 5            # structured fields
```

`-b -1` is the one to remember after an unexpected reboot: it shows how the last boot ended.

## Follow several units at once

```bash
journalctl -f -u nginx.service -u app.service -u postgresql.service
```

## Keep it bounded

By default the journal may use up to 10% of the filesystem. Set an explicit limit:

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
