---
title: "Automatic ZFS snapshots with sanoid"
description: "Work in progress: snapshot policies with sanoid, replication with syncoid, and pruning old snapshots on a file server."
date: 2026-11-20
tags: [linux, zfs, backup, storage]
featured: false
draft: true
---

Draft. This post is excluded from production builds and only appears in `npm run dev`.

## Outline

- Why snapshots are not backups on their own
- A `sanoid.conf` policy for hourly, daily and monthly snapshots
- Replicating to a second host with `syncoid`
- Monitoring snapshot age

```ini
# /etc/sanoid/sanoid.conf
[tank/data]
    use_template = production

[template_production]
    hourly = 36
    daily = 30
    monthly = 6
    autosnap = yes
    autoprune = yes
```
