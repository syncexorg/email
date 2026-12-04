$ErrorActionPreference = "Continue"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[ERROR] Please right-click and Run as Administrator!" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

$nssmDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $nssmDir
$nssmExe = Join-Path $nssmDir "nssm.exe"

if (-not (Test-Path $nssmExe)) {
    Write-Host "[ERROR] nssm.exe not found in: $nssmDir" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

$backendDir = Join-Path $rootDir "backend"
$caddyDir = Join-Path $rootDir "caddy"
$logDir = Join-Path $rootDir "logs"

if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$nodeExe = if ($nodeCmd) { $nodeCmd.Source } elseif (Test-Path "C:\Program Files\nodejs\node.exe") { "C:\Program Files\nodejs\node.exe" } else { $null }

if (-not $nodeExe) {
    Write-Host "[ERROR] node.exe not found. Please install Node.js." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "============================================"
Write-Host "Root   : $rootDir"
Write-Host "Node   : $nodeExe"
Write-Host "Logs   : $logDir"
Write-Host "============================================"

# Stop any stray manual node/caddy processes on ports 3000/80? No, just install services cleanly
Write-Host "[1/2] Installing MailSystemBackend..."
& $nssmExe stop MailSystemBackend 2>$null | Out-Null
& $nssmExe remove MailSystemBackend confirm 2>$null | Out-Null

& $nssmExe install MailSystemBackend $nodeExe "src/index.js"
& $nssmExe set MailSystemBackend AppDirectory $backendDir
& $nssmExe set MailSystemBackend DisplayName "Mail System Backend (Node.js)"
& $nssmExe set MailSystemBackend Start SERVICE_AUTO_START
& $nssmExe set MailSystemBackend AppStdout (Join-Path $logDir "backend-out.log")
& $nssmExe set MailSystemBackend AppStderr (Join-Path $logDir "backend-err.log")
& $nssmExe set MailSystemBackend AppRotateFiles 1
& $nssmExe set MailSystemBackend AppRotateBytes 5242880
& $nssmExe start MailSystemBackend

$caddyExe = Join-Path $caddyDir "caddy.exe"
if (Test-Path $caddyExe) {
    Write-Host "[2/2] Installing MailSystemCaddy..."
    & $nssmExe stop MailSystemCaddy 2>$null | Out-Null
    & $nssmExe remove MailSystemCaddy confirm 2>$null | Out-Null

    & $nssmExe install MailSystemCaddy $caddyExe "run"
    & $nssmExe set MailSystemCaddy AppDirectory $caddyDir
    & $nssmExe set MailSystemCaddy DisplayName "Mail System Caddy Proxy"
    & $nssmExe set MailSystemCaddy Start SERVICE_AUTO_START
    & $nssmExe set MailSystemCaddy AppStdout (Join-Path $logDir "caddy-out.log")
    & $nssmExe set MailSystemCaddy AppStderr (Join-Path $logDir "caddy-err.log")
    & $nssmExe set MailSystemCaddy AppRotateFiles 1
    & $nssmExe set MailSystemCaddy AppRotateBytes 5242880
    & $nssmExe start MailSystemCaddy
} else {
    Write-Host "[2/2] caddy.exe not found in $caddyDir, skipped." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Service status:"
sc.exe query MailSystemBackend | findstr "STATE"
if (Test-Path $caddyExe) {
    sc.exe query MailSystemCaddy | findstr "STATE"
}
Write-Host ""
Write-Host "Done! If STATE is not RUNNING, check $logDir\backend-err.log and caddy-err.log."
Read-Host "Press Enter to close"
