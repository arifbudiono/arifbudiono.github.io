---
title: "Docker healthcheck yang benar-benar bermakna"
description: "Menulis instruksi HEALTHCHECK yang menguji aplikasi, bukan sekadar proses, menghubungkannya ke Compose lewat depends_on, dan membaca hasilnya."
date: 2026-01-17
tags: [docker, docker-compose, monitoring, linux]
featured: true
lang: id
---

Container yang berjalan belum tentu sehat. Prosesnya bisa hidup sementara aplikasinya membalas 500 untuk setiap request. Healthcheck membuat Docker, dan apa pun yang membaca statusnya, bisa membedakan keduanya.

## Di Dockerfile

Cek endpoint yang menyentuh dependency nyata aplikasi, bukan sekadar halaman statis:

```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/healthz', timeout=2).status == 200 else 1)"
CMD ["gunicorn", "-b", "0.0.0.0:8000", "app:app"]
```

Memakai Python untuk probe menghindari pemasangan `curl` di image slim.

## Di Compose

`depends_on` dengan `condition: service_healthy` membuat aplikasi menunggu sampai database siap, bukan sekadar sudah start:

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 3s
      retries: 5
    secrets: [db_password]

  app:
    build: .
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "127.0.0.1:8000:8000"

secrets:
  db_password:
    file: ./secrets/db_password.txt
```

## Membaca status

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}'
docker inspect --format '{{json .State.Health}}' app-1 | python3 -m json.tool
```

Array `Log` pada output inspect berisi beberapa hasil probe terakhir, lengkap dengan output-nya. Di situlah tempat pertama yang perlu dilihat ketika container berubah menjadi `unhealthy`.
