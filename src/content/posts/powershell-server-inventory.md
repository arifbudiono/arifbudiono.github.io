---
title: "A Windows Server inventory in one PowerShell script"
description: "Collecting OS version, uptime, disk space and pending reboots from many Windows Servers over PowerShell remoting, and exporting the result to CSV."
date: 2026-03-21
tags: [powershell, windows-server, automation]
featured: false
---

When someone asks "which servers still run 2016?", the answer should take seconds. PowerShell remoting plus CIM gives you a fleet inventory without installing an agent.

## The script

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

## Run it

```powershell
$servers = Get-ADComputer -Filter 'OperatingSystem -like "*Server*"' | Select-Object -ExpandProperty Name
.\Get-ServerInventory.ps1 -ComputerName $servers
```

Servers that are offline or block WinRM produce a non-terminating error and are simply missing from the CSV. Compare the row count with the input list to spot them.
