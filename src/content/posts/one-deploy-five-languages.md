---
title: "Satu deploy, lima bahasa: dari shell ke container"
description: "Mengirim aplikasi web internal kecil melibatkan Bash, Dockerfile, Compose YAML, vhost Nginx, dan pengecekan PowerShell dari sisi Windows. Ini seluruh alurnya dalam satu tempat."
date: 2026-11-28
tags: [docker, nginx, bash, powershell, deployment]
featured: false
lang: id
---

Deploy internal yang umum melewati beberapa tool sekaligus. Tulisan ini menelusuri satu deploy dari awal sampai akhir, sekaligus menjadi contoh tampilan kode di situs ini: setiap blok punya label bahasa, tombol copy, dan baris panjang di-scroll di dalam blok tanpa melebarkan halaman.

## 1. Build dan push (Bash)

```bash
#!/usr/bin/env bash
set -euo pipefail

IMAGE="registry.example.com/ops/inventory-api"
TAG="$(git rev-parse --short HEAD)"

docker build --pull --build-arg BUILD_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)" --build-arg GIT_SHA="$TAG" --label org.opencontainers.image.source="https://github.com/arifbudiono/inventory-api" -t "$IMAGE:$TAG" -t "$IMAGE:latest" .
docker push "$IMAGE:$TAG" && docker push "$IMAGE:latest"
echo "pushed $IMAGE:$TAG"
```

## 2. Image-nya (Dockerfile)

```dockerfile
FROM python:3.13-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt && useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin app
COPY --chown=app:app . .
USER app
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/healthz', timeout=2).status == 200 else 1)"
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "3", "--access-logfile", "-", "app:create_app()"]
```

## 3. Jalankan (Compose YAML)

```yaml
services:
  api:
    image: registry.example.com/ops/inventory-api:latest
    restart: unless-stopped
    env_file: .env
    ports:
      - "127.0.0.1:8000:8000"
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "5" }
    labels:
      com.example.description: "Inventory API for the ops team; exposes /healthz, /metrics and /api/v1/servers behind the shared Nginx reverse proxy"
```

## 4. Publikasikan (Nginx)

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name inventory.example.com;

    add_header Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 5. Cek dari Windows (PowerShell)

Tim service desk memakai Windows, jadi smoke test-nya berupa one-liner PowerShell yang bisa langsung mereka tempel:

```powershell
$r = Invoke-RestMethod -Uri 'https://inventory.example.com/api/v1/servers?os=windows-server&status=pending-reboot&fields=name,os,build,uptimeDays' -Headers @{ Authorization = "Bearer $env:INVENTORY_TOKEN" } -TimeoutSec 10
$r | Sort-Object uptimeDays -Descending | Format-Table name, os, build, uptimeDays -AutoSize
```

## Output

Blok teks biasa mendapat label `text`:

```text
name       os                    build  uptimeDays
----       --                    -----  ----------
FS01       Windows Server 2022   20348  41.2
APP03      Windows Server 2019   17763  12.7
```
