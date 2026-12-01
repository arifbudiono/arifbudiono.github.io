---
title: "Backing up Docker volumes without stopping the world"
description: "Archiving named Docker volumes with a throwaway container, pausing only the service that owns the data, and restoring onto a fresh host."
date: 2026-08-22
tags: [docker, backup, bash]
featured: false
---

Named volumes live under `/var/lib/docker/volumes`, but copying that directory directly ties your backup to Docker's internal layout. A short-lived container that mounts the volume is cleaner and works the same on every host.

## Back up one volume

```bash
#!/usr/bin/env bash
set -euo pipefail

VOLUME="$1"
OUT="/backup/volumes/${VOLUME}-$(date +%F).tar.gz"

docker compose pause app        # quiesce writers, keep containers in place
trap 'docker compose unpause app' EXIT

docker run --rm \
  -v "${VOLUME}:/data:ro" \
  -v "$(dirname "$OUT"):/out" \
  alpine:3.21 tar -czf "/out/$(basename "$OUT")" -C /data .
```

The `trap` guarantees the service is unpaused even if `tar` fails.

## Restore

```bash
docker volume create app_data
docker run --rm -v app_data:/data -v /backup/volumes:/in alpine:3.21 \
  tar -xzf /in/app_data-2026-08-22.tar.gz -C /data
```

For databases, prefer the database's own dump tool (`pg_dump`, `mysqldump`) over a file-level copy. It produces a consistent snapshot without pausing anything.
