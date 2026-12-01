---
title: "Docker healthchecks that mean something"
description: "Writing HEALTHCHECK instructions that test the app rather than the process, wiring them into Compose with depends_on, and reading the results."
date: 2026-01-17
tags: [docker, docker-compose, monitoring, linux]
featured: true
---

A running container is not a healthy container. The process can be alive while the app returns 500 for every request. A healthcheck lets Docker, and anything that reads its status, tell the difference.

## In the Dockerfile

Check an endpoint that touches the app's real dependencies, not just a static page:

```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/healthz', timeout=2).status == 200 else 1)"
CMD ["gunicorn", "-b", "0.0.0.0:8000", "app:app"]
```

Using Python for the probe avoids installing `curl` into a slim image.

## In Compose

`depends_on` with `condition: service_healthy` makes the app wait until the database is ready, not merely started:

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

## Reading the status

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}'
docker inspect --format '{{json .State.Health}}' app-1 | python3 -m json.tool
```

The `Log` array in the inspect output holds the last few probe results, including their output. It is the first place to look when a container flips to `unhealthy`.
