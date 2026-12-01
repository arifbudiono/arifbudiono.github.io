---
title: "Banning repeat offenders with fail2ban"
description: "Configuring fail2ban jails for SSH and Nginx, using the nftables backend, and checking that bans actually happen."
date: 2025-04-12
tags: [linux, fail2ban, nginx, security, hardening]
featured: false
series: "Hardening a fresh Linux server"
seriesPart: 3
---

Rate limits slow attackers down; fail2ban makes them go away. It watches log files (or the systemd journal), counts failures per IP, and inserts a temporary ban.

## Install and configure

```bash
sudo apt install fail2ban
```

Never edit `jail.conf`. Put your settings in `jail.local`:

```ini
# /etc/fail2ban/jail.local
[DEFAULT]
banaction = nftables-multiport
backend   = systemd
bantime   = 1h
findtime  = 10m
maxretry  = 5
ignoreip  = 127.0.0.1/8 ::1

[sshd]
enabled = true

[nginx-botsearch]
enabled  = true
backend  = auto
logpath  = /var/log/nginx/access.log
maxretry = 10
```

## Verify

```bash
sudo systemctl restart fail2ban
sudo fail2ban-client status
sudo fail2ban-client status sshd
```

After a day on a public IP, the `Total banned` counter for `sshd` is rarely zero.

## Series wrap-up

Three small changes (key-only SSH, a default-deny firewall, and automatic bans) remove most of the noise a public server attracts. None of them replace patching: enable `unattended-upgrades` for security updates as well.
