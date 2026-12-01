---
title: "Backup volume Docker tanpa menghentikan semuanya"
description: "Mengarsipkan named volume Docker dengan container sekali pakai, hanya menjeda service pemilik data, dan me-restore-nya di host baru."
date: 2026-08-22
tags: [docker, backup, bash]
featured: false
lang: id
---

Named volume tersimpan di `/var/lib/docker/volumes`, tetapi menyalin direktori itu langsung membuat backup Anda bergantung pada struktur internal Docker. Container berumur pendek yang me-mount volume tersebut lebih rapi dan bekerja sama persis di setiap host.

## Backup satu volume

```bash
#!/usr/bin/env bash
set -euo pipefail

VOLUME="$1"
OUT="/backup/volumes/${VOLUME}-$(date +%F).tar.gz"

docker compose pause app        # hentikan penulisan sementara, container tetap di tempat
trap 'docker compose unpause app' EXIT

docker run --rm \
  -v "${VOLUME}:/data:ro" \
  -v "$(dirname "$OUT"):/out" \
  alpine:3.21 tar -czf "/out/$(basename "$OUT")" -C /data .
```

`trap` menjamin service kembali berjalan meskipun `tar` gagal.

## Restore

```bash
docker volume create app_data
docker run --rm -v app_data:/data -v /backup/volumes:/in alpine:3.21 \
  tar -xzf /in/app_data-2026-08-22.tar.gz -C /data
```

Untuk database, gunakan tool dump bawaannya (`pg_dump`, `mysqldump`) daripada salinan tingkat file. Tool itu menghasilkan snapshot yang konsisten tanpa perlu menjeda apa pun.
