@echo off
chcp 65001 >nul
title Cap Nhat Giao An Chay Bo 4 Tru Cot Len GitHub Pages
cd /d "%~dp0"

echo ====================================================================
echo   CAP NHAT TU DONG: GIAO AN CHAY BO 4 TRU COT LEN GITHUB PAGES
echo ====================================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [LOI] Khong tim thay Git tren may. Vui long kiem tra lai PATH.
    pause
    exit /b 1
)

echo [1/4] Kiem tra thay doi trong thu muc du an...
git status --short
echo.

for /f "delims=" %%i in ('git status --porcelain') do set HAS_CHANGES=1
if not defined HAS_CHANGES (
    echo Khong co thay doi moi nao can day len GitHub.
    echo Duong link web hien tai: https://nguyenban01-ai.github.io/giao-an-chay-bo/
    echo.
    pause
    exit /b 0
)

set /p COMMIT_MSG="Nhap ghi chu cap nhat (de trong de dung ngay gio tu dong): "
if "%COMMIT_MSG%"=="" (
    for /f "tokens=1-3 delims=/- " %%a in ('date /t') do set TODAY=%%a-%%b-%%c
    set COMMIT_MSG=Cap nhat Giao An Chay Bo 4 Tru Cot (%DATE% %TIME:~0,5%)
)

echo.
echo [2/4] Them toan bo thay doi (git add -A)...
git add -A

echo [3/4] Luu phien ban (git commit)...
git commit -m "%COMMIT_MSG%"
if errorlevel 1 (
    echo [CANH BAO] Khong the tao commit. Kiem tra lai trang thai Git.
    pause
    exit /b 1
)

echo [4/4] Day ma nguon len GitHub (git push origin main)...
git push origin main
if errorlevel 1 (
    echo [LOI] Day ma nguon that bai. Hay kiem tra ket noi mang hoac chay: gh auth login
    pause
    exit /b 1
)

echo.
echo ====================================================================
echo   THANH CONG! GitHub Pages se tu cap nhat sau khoang 30-60 giay.
echo   Link App: https://nguyenban01-ai.github.io/giao-an-chay-bo/
echo   Luu y: Neu co thay doi lon giao dien/JS, nho tang CACHE_NAME
echo          trong service-worker.js de dien thoai tu nap ban moi.
echo ====================================================================
echo.
pause
