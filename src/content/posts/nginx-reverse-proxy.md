---
title: "Nginx as a reverse proxy for internal services"
description: "One Nginx instance in front of several apps: upstream blocks, the headers your backends need, WebSocket support, and sane timeouts."
date: 2025-06-07
tags: [nginx, reverse-proxy, linux, web]
featured: true
---

Most self-hosted apps expect to sit behind a reverse proxy. Nginx terminates TLS, adds the forwarding headers, and routes by hostname, so each app can listen on `127.0.0.1` only.

## A minimal server block

```nginx
upstream grafana {
    server 127.0.0.1:3000;
    keepalive 16;
}

server {
    listen 443 ssl;
    http2 on;
    server_name grafana.example.com;

    ssl_certificate     /etc/letsencrypt/live/grafana.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/grafana.example.com/privkey.pem;

    location / {
        proxy_pass http://grafana;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection        "";
    }
}
```

## WebSockets

Apps with live updates need the `Upgrade` handshake passed through. A `map` keeps the `Connection` header correct for both normal and upgraded requests:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      "";
}

location /api/live/ {
    proxy_pass http://grafana;
    proxy_http_version 1.1;
    proxy_set_header Upgrade    $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_read_timeout 1h;
}
```

## Test before reload

```bash
sudo nginx -t && sudo systemctl reload nginx
```

A single log line from a misbehaving backend often explains more than any dashboard. This one is from an upstream that closed connections early:

```text
2025/06/07 21:14:03 [error] 1182#1182: *4471 upstream prematurely closed connection while reading response header from upstream, client: 203.0.113.24, server: grafana.example.com, request: "GET /api/dashboards/home HTTP/1.1", upstream: "http://127.0.0.1:3000/api/dashboards/home", host: "grafana.example.com"
```
