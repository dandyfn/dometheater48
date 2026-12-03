@echo off
REM Jalankan sekali saja: memasang pustaka Next.js.
cd /d "%~dp0frontend"
if not exist .env.local copy .env.local.example .env.local
call npm install
pause
