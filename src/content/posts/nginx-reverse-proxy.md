---
title: "Nginx sebagai reverse proxy untuk layanan internal"
description: "Satu instance Nginx di depan beberapa aplikasi: blok upstream, header yang dibutuhkan backend, dukungan WebSocket, dan timeout yang wajar."
date: 2025-06-07
tags: [nginx, reverse-proxy, linux, web]
featured: true
lang: id
---

Sebagian besar aplikasi self-hosted dirancang untuk berjalan di belakang reverse proxy. Nginx mengurus TLS, menambahkan header forwarding, dan meneruskan request berdasarkan hostname, sehingga setiap aplikasi cukup listen di `127.0.0.1`.

## Server block minimal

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

## WebSocket

Aplikasi dengan update real-time butuh handshake `Upgrade` diteruskan. Sebuah `map` menjaga header `Connection` tetap benar, baik untuk request biasa maupun yang di-upgrade:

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

## Uji sebelum reload

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Satu baris log dari backend yang bermasalah sering menjelaskan lebih banyak daripada dashboard mana pun. Baris ini berasal dari upstream yang menutup koneksi terlalu cepat:

```text
2025/06/07 21:14:03 [error] 1182#1182: *4471 upstream prematurely closed connection while reading response header from upstream, client: 203.0.113.24, server: grafana.example.com, request: "GET /api/dashboards/home HTTP/1.1", upstream: "http://127.0.0.1:3000/api/dashboards/home", host: "grafana.example.com"
```
