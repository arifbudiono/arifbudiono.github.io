---
title: "Firewall default-deny dengan nftables"
description: "Mengganti aturan iptables yang tambal sulam dengan satu ruleset nftables yang mudah dibaca: izinkan SSH, HTTP dan HTTPS, tolak sisanya."
date: 2025-03-22
tags: [linux, nftables, firewall, security, hardening]
featured: false
series: "Hardening server Linux baru"
seriesPart: 2
lang: id
---

Setelah SSH dikunci, lapisan berikutnya adalah firewall. nftables sudah bertahun-tahun menjadi backend default di Debian dan Ubuntu, dan sintaksnya jauh lebih mudah ditinjau daripada deretan panjang perintah `iptables`.

## Ruleset

Semuanya ada di satu file. Policy untuk chain `input` adalah `drop`, jadi hanya yang tercantum yang boleh lewat:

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

`limit rate` pada port 22 adalah pertahanan awal yang murah terhadap brute force. Bagian 3 menambahkan pertahanan yang lebih cerdas.

## Terapkan dengan aman

Muat file-nya, lalu aktifkan service agar tetap berlaku setelah reboot:

```bash
sudo nft -c -f /etc/nftables.conf   # cek sintaks saja
sudo nft -f /etc/nftables.conf
sudo systemctl enable --now nftables
sudo nft list ruleset
```

> Bila Anda terhubung lewat SSH, biarkan sesi tetap terbuka dan uji koneksi baru dari terminal lain sebelum logout.

## Catatan soal Docker

Docker menulis aturannya sendiri untuk port yang di-publish dan melewati chain `input`. Bila container mem-publish sebuah port, port itu tetap bisa dijangkau apa pun isi ruleset ini. Bind port seperti itu ke `127.0.0.1` dan pasang reverse proxy di depannya.
