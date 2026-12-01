---
title: "dockhealth"
description: "Small CLI that lists unhealthy containers across Docker hosts and shows the last failing probe output."
tags: [docker, python, monitoring]
repo: "https://github.com/arifbudiono/dockhealth"
order: 4
snippet:
  file: "terminal"
  lang: "text"
  code: |
    $ dockhealth --hosts web1,web2
    web1  app-1      healthy    12d
    web1  worker-1   unhealthy  3m   exit 1
    web2  db-1       healthy    40d
---
