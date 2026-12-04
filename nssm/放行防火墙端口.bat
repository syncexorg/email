@echo off
chcp 65001 >nul

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 请右键点击此文件，选择「以管理员身份运行」！
    pause
    exit /b 1
)

echo 正在配置 Windows 防火墙入站规则 (TCP 25, 80, 443)...
netsh advfirewall firewall delete rule name="MailSystem-Inbound-Ports" >nul 2>&1
netsh advfirewall firewall add rule name="MailSystem-Inbound-Ports" dir=in action=allow protocol=TCP localport=25,80,443

if %errorlevel% equ 0 (
    echo.
    echo [成功] 已放行 Windows 防火墙入站端口: 25, 80, 443
    echo [提示] 请别忘了在云厂商网页控制台的「安全组」中也放行 TCP 25, 80, 443。
) else (
    echo [错误] 防火墙规则添加失败！
)
pause
