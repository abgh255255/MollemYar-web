@echo off
chcp 65001 >nul
title معلم‌یار - نسخه وب
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js روی این رایانه نصب نیست.
  echo   برای اجرای یک‌کلیکی، آن را از https://nodejs.org نصب کنید.
  echo.
  pause
  exit /b 1
)

echo.
echo   در حال اجرای معلم‌یار...
echo   این پنجره را باز نگه دارید؛ برای بستن Ctrl+C را بزنید.
echo.

node server.js
if errorlevel 1 (
  echo.
  echo   اجرای برنامه با خطا مواجه شد. پیام بالا را ببینید.
  pause
)
