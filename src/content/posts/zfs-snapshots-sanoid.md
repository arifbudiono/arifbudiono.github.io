---
title: "Snapshot ZFS otomatis dengan sanoid"
description: "Masih dikerjakan: kebijakan snapshot dengan sanoid, replikasi dengan syncoid, dan pembersihan snapshot lama di file server."
date: 2026-11-20
tags: [linux, zfs, backup, storage]
featured: false
draft: true
lang: id
---

Draft. Tulisan ini tidak ikut di build production dan hanya muncul di `npm run dev`.

## Kerangka

- Mengapa snapshot saja belum bisa disebut backup
- Kebijakan `sanoid.conf` untuk snapshot per jam, harian, dan bulanan
- Replikasi ke host kedua dengan `syncoid`
- Memantau umur snapshot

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
