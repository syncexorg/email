@echo off
chcp 65001 >nul

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 请右键点击此文件，选择「以管理员身份运行」！
    pause
    exit /b 1
)

echo 正在停止并卸载 Caddy 服务...
sc.exe stop Caddy >nul 2>&1
timeout /t 2 /nobreak >nul
sc.exe delete Caddy

if %errorlevel% equ 0 (
    echo [成功] Caddy 服务已卸载。
) else (
    echo [提示] 未找到 Caddy 服务或已卸载。
)
pause
