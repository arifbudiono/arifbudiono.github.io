---
title: "Inventaris Windows Server dalam satu script PowerShell"
description: "Mengumpulkan versi OS, uptime, ruang disk, dan status pending reboot dari banyak Windows Server lewat PowerShell remoting, lalu mengekspornya ke CSV."
date: 2026-03-21
tags: [powershell, windows-server, automation]
featured: false
lang: id
---

Ketika ada yang bertanya "server mana yang masih memakai 2016?", jawabannya seharusnya didapat dalam hitungan detik. PowerShell remoting plus CIM memberi inventaris seluruh server tanpa perlu memasang agent.

## Script-nya

```powershell
# Get-ServerInventory.ps1
param(
    [Parameter(Mandatory)]
    [string[]] $ComputerName,
    [string] $OutFile = ".\inventory-$(Get-Date -Format yyyyMMdd).csv"
)

$result = Invoke-Command -ComputerName $ComputerName -ErrorAction Continue -ScriptBlock {
    $os   = Get-CimInstance Win32_OperatingSystem
    $disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
    $pending = Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending'

    [pscustomobject]@{
        OS            = $os.Caption
        Build         = $os.BuildNumber
        UptimeDays    = [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalDays, 1)
        FreeGB_C      = [math]::Round($disk.FreeSpace / 1GB, 1)
        RebootPending = $pending
    }
}

$result |
    Select-Object PSComputerName, OS, Build, UptimeDays, FreeGB_C, RebootPending |
    Sort-Object PSComputerName |
    Export-Csv -Path $OutFile -NoTypeInformation -Encoding utf8

Write-Host "Saved $($result.Count) rows to $OutFile"
```

## Menjalankannya

```powershell
$servers = Get-ADComputer -Filter 'OperatingSystem -like "*Server*"' | Select-Object -ExpandProperty Name
.\Get-ServerInventory.ps1 -ComputerName $servers
```

Server yang offline atau memblokir WinRM menghasilkan non-terminating error dan begitu saja tidak muncul di CSV. Bandingkan jumlah baris dengan daftar input untuk menemukannya.
