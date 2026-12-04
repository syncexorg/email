$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[ERROR] Please right-click and Run as Administrator!" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

$nssmDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$nssmExe = Join-Path $nssmDir "nssm.exe"

if (-not (Test-Path $nssmExe)) {
    Write-Host "[ERROR] nssm.exe not found in: $nssmDir" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

& $nssmExe stop MailSystemBackend 2>$null | Out-Null
& $nssmExe remove MailSystemBackend confirm

& $nssmExe stop MailSystemCaddy 2>$null | Out-Null
& $nssmExe remove MailSystemCaddy confirm

Write-Host "Done! Services removed."
Read-Host "Press Enter to close"
