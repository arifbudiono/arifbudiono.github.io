---
title: "Hardening SSH on a fresh Linux server"
description: "The first hour on a new VPS: key-only logins, a dedicated admin user, and an sshd_config that rejects everything you did not explicitly allow."
date: 2025-03-08
updated: 2026-02-14
tags: [linux, ssh, security, hardening]
featured: true
series: "Hardening a fresh Linux server"
seriesPart: 1
---

A new server is reachable from the whole internet the moment it boots. Within minutes the auth log fills with password attempts against `root`, `admin`, and `ubuntu`. This post covers the first changes I make, before installing anything else.

## Create an admin user

Never work as root. Create a regular user, give it sudo, and copy your public key over:

```bash
adduser deploy
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh
cp ~/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh
chmod 700 /home/deploy/.ssh && chmod 600 /home/deploy/.ssh/authorized_keys
```

Open a **second** terminal and confirm you can log in as `deploy` before going further. Locking yourself out of a remote machine is a lesson you only need once.

## Tighten sshd

Instead of editing the main file, drop an override into `sshd_config.d`. Package upgrades will not overwrite it:

```ini
# /etc/ssh/sshd_config.d/10-hardening.conf
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowUsers deploy
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
```

Validate the syntax before reloading. A typo here is another way to lose access:

```bash
sudo sshd -t && sudo systemctl reload ssh
```

## Check what is actually applied

`sshd -T` prints the effective configuration after all includes are merged, which is the only view that matters:

```bash
sudo sshd -T | grep -Ei '^(permitrootlogin|passwordauthentication|allowusers|maxauthtries)'
```

## What's next

Key-only logins stop password spraying, but the port is still open to everyone. In part 2 we put a default-deny firewall in front of it with nftables.
