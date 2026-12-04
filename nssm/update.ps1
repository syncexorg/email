$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[ERROR] Please right-click and Run as Administrator!" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

$nssmDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $nssmDir
$nssmExe = Join-Path $nssmDir "nssm.exe"
$backendDir = Join-Path $rootDir "backend"
$frontendDir = Join-Path $rootDir "frontend"

try {
    Write-Host "============================================"
    Write-Host "[1/4] Pulling latest code from Git..."
    Set-Location $rootDir
    git pull
    if ($LASTEXITCODE -ne 0) { throw "git pull failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[2/4] Updating backend dependencies..."
    Set-Location $backendDir
    npm install --omit=dev
    if ($LASTEXITCODE -ne 0) { throw "backend npm install failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[3/4] Installing frontend dependencies and building..."
    Set-Location $frontendDir
    npm install
    if ($LASTEXITCODE -ne 0) { throw "frontend npm install failed (exit code $LASTEXITCODE)" }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "frontend npm run build failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[4/4] Restarting MailSystemBackend..."
    Set-Location $rootDir
    if (Test-Path $nssmExe) {
        & $nssmExe restart MailSystemBackend
    } else {
        Restart-Service MailSystemBackend
    }
    if ($LASTEXITCODE -ne 0) { throw "service restart failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "Service status:"
    sc.exe query MailSystemBackend | findstr "STATE"
    Write-Host ""
    Write-Host "[OK] Update and restart completed!" -ForegroundColor Green
} catch {
    Write-Host ""
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
}

Read-Host "Press Enter to close"
