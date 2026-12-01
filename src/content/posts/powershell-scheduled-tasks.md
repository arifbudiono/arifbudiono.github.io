---
title: "Scheduled tasks as code with PowerShell"
description: "Creating Windows scheduled tasks from a script, running them under a gMSA instead of a user password, and exporting them for review."
date: 2026-05-09
tags: [powershell, windows-server, automation, scheduling]
featured: false
---

Clicking through Task Scheduler on ten servers is how configurations drift. The `ScheduledTasks` module lets you define a task once and apply it everywhere.

## Define the task

```powershell
$action  = New-ScheduledTaskAction -Execute 'powershell.exe' `
           -Argument '-NoProfile -ExecutionPolicy Bypass -File C:\Ops\Cleanup-Temp.ps1'
$trigger = New-ScheduledTaskTrigger -Daily -At 3am
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)

# Group Managed Service Account: no password to store or rotate
$principal = New-ScheduledTaskPrincipal -UserId 'CORP\svc-ops$' -LogonType Password

Register-ScheduledTask -TaskName 'Ops\Cleanup-Temp' `
    -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force
```

The trailing `$` in the account name marks a gMSA. The server must be allowed to retrieve its password (`PrincipalsAllowedToRetrieveManagedPassword`).

## Review what exists

```powershell
Get-ScheduledTask -TaskPath '\Ops\' |
    Select-Object TaskName, State, @{n='RunAs'; e={$_.Principal.UserId}}

Export-ScheduledTask -TaskName 'Cleanup-Temp' -TaskPath '\Ops\' | Out-File .\Cleanup-Temp.xml
```

Keeping the exported XML in git gives you a diff whenever someone edits a task by hand.
