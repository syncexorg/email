@echo off
chcp 65001 >nul
cd /d "%~dp0"

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 请右键点击此文件，选择「以管理员身份运行」！
    pause
    exit /b 1
)

if not exist "%~dp0caddy.exe" (
    echo [错误] 未在当前目录找到 caddy.exe，请先将 caddy.exe 放到本目录。
    pause
    exit /b 1
)

if not exist "%~dp0Caddyfile" (
    echo [错误] 未在当前目录找到 Caddyfile。
    pause
    exit /b 1
)

echo 正在清理旧的 Caddy 服务（如有）...
sc.exe stop Caddy >nul 2>&1
timeout /t 2 /nobreak >nul
sc.exe delete Caddy >nul 2>&1
timeout /t 1 /nobreak >nul

echo 正在注册 Caddy 为 Windows 系统服务...
sc.exe create Caddy start= auto binPath= "\"%~dp0caddy.exe\" run --config \"%~dp0Caddyfile\"" DisplayName= "Caddy Web Proxy"
if %errorlevel% neq 0 (
    echo [错误] 服务注册失败！
    pause
    exit /b 1
)

sc.exe description Caddy "Caddy HTTPS Reverse Proxy for Mail System" >nul
sc.exe failure Caddy reset= 86400 actions= restart/5000/restart/5000/restart/5000 >nul

echo 正在启动 Caddy 服务...
sc.exe start Caddy
if %errorlevel% neq 0 (
    echo [警告] 服务已注册，但启动失败。请检查 80/443 端口是否被占用或 Caddyfile 配置。
    pause
    exit /b 1
)

echo.
echo [成功] Caddy 已注册为开机自启系统服务并正在后台运行！
echo 可在「服务 (services.msc)」中查看 "Caddy Web Proxy"。
pause
