---
title: "winsrv-toolkit"
description: "PowerShell module with inventory, patch-status and scheduled-task helpers for Windows Server fleets."
tags: [powershell, windows-server, automation]
repo: "https://github.com/arifbudiono/winsrv-toolkit"
order: 5
snippet:
  file: "Get-ServerInventory.ps1"
  lang: "powershell"
  code: |
    PS> Get-ServerInventory -ComputerName (Get-Content .\servers.txt) |
    >>   Where-Object RebootPending |
    >>   Select-Object PSComputerName, UptimeDays
---
