---
title: "server-bootstrap"
description: "Idempotent Bash script that turns a fresh Debian or Ubuntu VPS into a hardened baseline in one run."
tags: [bash, linux, hardening]
repo: "https://github.com/arifbudiono/server-bootstrap"
order: 1
snippet:
  file: "bootstrap.sh"
  lang: "bash"
  code: |
    $ sudo ./bootstrap.sh --user deploy
    [ok] created user deploy
    [ok] sshd: root login disabled
    [ok] nftables: default-deny loaded
    [ok] unattended-upgrades enabled
---
