@echo off
chcp 65001 >nul
title Giao An Chay Bo 4 Tru Cot - May Chu Cuc Bo
cd /d "%~dp0"

echo ============================================================
echo   DANG KHOI DONG: GIAO AN CHAY BO 4 TRU COT (PWA OFFLINE)
echo ============================================================
echo   Trinh duyet se tu dong mo tai: http://localhost:8080/
echo   De dung ung dung an toan, bam Ctrl + C roi dong cua so nay.
echo ============================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080
if errorlevel 1 (
    echo.
    echo Khong the khoi dong may chu PowerShell. Dang mo truc tiep file index.html...
    start "" "%~dp0index.html"
)
pause
