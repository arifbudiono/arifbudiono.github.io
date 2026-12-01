---
title: "logwatch-lite"
description: "Summarises the systemd journal into a daily email: failed units, auth failures, and disk warnings."
tags: [python, linux, logging]
repo: "https://github.com/arifbudiono/logwatch-lite"
order: 6
snippet:
  file: "summary.txt"
  lang: "text"
  code: |
    == web1 / last 24h ==
    failed units : 0
    ssh failures : 214 (31 IPs, 12 banned)
    disk /var    : 71%
---
