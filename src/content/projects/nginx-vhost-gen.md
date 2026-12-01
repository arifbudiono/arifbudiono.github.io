---
title: "nginx-vhost-gen"
description: "Generates Nginx reverse-proxy server blocks from a short YAML file, with TLS paths and WebSocket support built in."
tags: [python, nginx, automation]
repo: "https://github.com/arifbudiono/nginx-vhost-gen"
order: 2
snippet:
  file: "sites.yaml"
  lang: "yaml"
  code: |
    sites:
      - host: grafana.example.com
        upstream: 127.0.0.1:3000
        websocket: true
      - host: git.example.com
        upstream: 127.0.0.1:3001
---
