---
title: "Scheduled task sebagai kode dengan PowerShell"
description: "Membuat scheduled task Windows dari script, menjalankannya dengan gMSA alih-alih password user, dan mengekspornya untuk ditinjau."
date: 2026-05-09
tags: [powershell, windows-server, automation, scheduling]
featured: false
lang: id
---

Mengklik Task Scheduler di sepuluh server adalah awal dari konfigurasi yang melenceng satu sama lain. Modul `ScheduledTasks` memungkinkan Anda mendefinisikan task sekali dan menerapkannya di mana saja.

## Definisikan task

```powershell
$action  = New-ScheduledTaskAction -Execute 'powershell.exe' `
           -Argument '-NoProfile -ExecutionPolicy Bypass -File C:\Ops\Cleanup-Temp.ps1'
$trigger = New-ScheduledTaskTrigger -Daily -At 3am
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)

# Group Managed Service Account: tidak ada password yang perlu disimpan atau dirotasi
$principal = New-ScheduledTaskPrincipal -UserId 'CORP\svc-ops$' -LogonType Password

Register-ScheduledTask -TaskName 'Ops\Cleanup-Temp' `
    -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force
```

Tanda `$` di akhir nama akun menandakan gMSA. Server harus diizinkan mengambil password-nya (`PrincipalsAllowedToRetrieveManagedPassword`).

## Tinjau yang sudah ada

```powershell
Get-ScheduledTask -TaskPath '\Ops\' |
    Select-Object TaskName, State, @{n='RunAs'; e={$_.Principal.UserId}}

Export-ScheduledTask -TaskName 'Cleanup-Temp' -TaskPath '\Ops\' | Out-File .\Cleanup-Temp.xml
```

Menyimpan XML hasil ekspor di git memberi Anda diff setiap kali ada yang mengedit task secara manual.
