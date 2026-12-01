---
title: "Free TLS certificates with Certbot and Nginx"
description: "Issuing Let's Encrypt certificates with the webroot method, renewing them on a timer, and reloading Nginx only when something changed."
date: 2025-07-19
tags: [nginx, tls, letsencrypt, linux]
featured: false
---

Certbot's Nginx plugin edits your config for you. I prefer the webroot method: Certbot only writes a file, and the Nginx config stays under version control.

## Serve the challenge directory

```nginx
server {
    listen 80;
    server_name example.com www.example.com;

    location /.well-known/acme-challenge/ {
        root /var/www/acme;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}
```

## Issue the certificate

```bash
sudo mkdir -p /var/www/acme
sudo certbot certonly --webroot -w /var/www/acme -d example.com -d www.example.com
```

## Reload on renewal

The Debian package already ships a `certbot.timer`. Add a deploy hook so Nginx reloads only when a certificate was actually renewed:

```bash
#!/bin/sh
# /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
systemctl reload nginx
```

Make it executable and rehearse a renewal:

```bash
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
sudo certbot renew --dry-run
```
