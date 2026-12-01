---
title: "A default-deny firewall with nftables"
description: "Replacing ad-hoc iptables rules with a single, readable nftables ruleset that allows SSH, HTTP and HTTPS and drops everything else."
date: 2025-03-22
tags: [linux, nftables, firewall, security, hardening]
featured: false
series: "Hardening a fresh Linux server"
seriesPart: 2
---

With SSH locked down, the next layer is a firewall. nftables has been the default backend on Debian and Ubuntu for years, and its syntax is far easier to review than a long list of `iptables` commands.

## The ruleset

Everything lives in one file. The policy on `input` is `drop`, so only what is listed gets through:

```bash
#!/usr/sbin/nft -f
# /etc/nftables.conf
flush ruleset

table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;

    ct state established,related accept
    ct state invalid drop
    iif "lo" accept

    ip protocol icmp icmp type { echo-request, destination-unreachable, time-exceeded } accept
    ip6 nexthdr icmpv6 accept

    tcp dport 22 ct state new limit rate 10/minute accept
    tcp dport { 80, 443 } accept
  }

  chain forward {
    type filter hook forward priority 0; policy drop;
  }

  chain output {
    type filter hook output priority 0; policy accept;
  }
}
```

The `limit rate` on port 22 is a cheap first defence against brute force. Part 3 adds a smarter one.

## Apply it safely

Load the file, then enable the service so it survives a reboot:

```bash
sudo nft -c -f /etc/nftables.conf   # syntax check only
sudo nft -f /etc/nftables.conf
sudo systemctl enable --now nftables
sudo nft list ruleset
```

> If you are connected over SSH, keep the session open and test a new connection from another terminal before you log out.

## A note on Docker

Docker writes its own rules for published ports and bypasses the `input` chain. If a container publishes a port, it is reachable regardless of this ruleset. Bind such ports to `127.0.0.1` and put a reverse proxy in front instead.
