---
title: "Peringatan disk penuh dengan 40 baris Python"
description: "Script Python tanpa dependency yang mengecek mount point terhadap ambang batas dan mengirim pesan ke webhook chat, dijalankan oleh systemd timer."
date: 2026-07-25
updated: 2026-09-12
tags: [python, automation, monitoring, linux]
featured: false
lang: id
---

Tidak semua server butuh stack monitoring lengkap. Untuk segelintir mesin, script kecil yang memberi peringatan sebelum disk penuh sudah menutup penyebab gangguan yang paling umum.

## Script-nya

Hanya standard library, jadi bisa jalan di Python 3.9+ mana pun tanpa virtualenv:

```python
#!/usr/bin/env python3
"""Warn when a mount point crosses its usage threshold."""
import json
import os
import shutil
import socket
import urllib.request

THRESHOLDS = {"/": 85, "/var": 80, "/srv": 90}
WEBHOOK = os.environ["ALERT_WEBHOOK_URL"]  # set in the systemd unit, never in code


def usage_percent(path: str) -> float:
    total, used, _ = shutil.disk_usage(path)
    return used / total * 100


def main() -> None:
    host = socket.gethostname()
    alerts = [
        f"{path} at {pct:.0f}% (limit {limit}%)"
        for path, limit in THRESHOLDS.items()
        if os.path.ismount(path) and (pct := usage_percent(path)) >= limit
    ]
    if not alerts:
        return
    body = json.dumps({"text": f"[{host}] disk usage: " + "; ".join(alerts)}).encode()
    req = urllib.request.Request(WEBHOOK, data=body, headers={"Content-Type": "application/json"})
    urllib.request.urlopen(req, timeout=10)


if __name__ == "__main__":
    main()
```

## Jadwalkan

```ini
# /etc/systemd/system/disk-alert.service
[Service]
Type=oneshot
EnvironmentFile=/etc/disk-alert.env
ExecStart=/usr/local/bin/disk-alert.py
```

Pasangkan dengan timer yang berjalan setiap 15 menit, seperti di [tulisan backup rsync](/posts/rsync-backup-systemd-timer/).

**Update:** URL webhook dipindahkan dari script ke `EnvironmentFile` yang hanya bisa dibaca root, sehingga script-nya aman disimpan di repository publik.
