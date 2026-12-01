---
title: "Disk usage alerts with 40 lines of Python"
description: "A dependency-free Python script that checks mount points against thresholds and posts a message to a chat webhook, run by a systemd timer."
date: 2026-07-25
updated: 2026-09-12
tags: [python, automation, monitoring, linux]
featured: false
---

Not every server needs a full monitoring stack. For a handful of machines, a small script that warns before a disk fills up covers the most common outage.

## The script

Only the standard library, so it runs on any Python 3.9+ without a virtualenv:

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

## Schedule it

```ini
# /etc/systemd/system/disk-alert.service
[Service]
Type=oneshot
EnvironmentFile=/etc/disk-alert.env
ExecStart=/usr/local/bin/disk-alert.py
```

Pair it with a timer that runs every 15 minutes, as in the [rsync backup post](/posts/rsync-backup-systemd-timer/).

**Update:** the webhook URL moved from the script to an `EnvironmentFile` readable only by root, so the script can live in a public repository.
