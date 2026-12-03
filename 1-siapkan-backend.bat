@echo off
REM Jalankan sekali saja: membuat virtual environment Python dan memasang pustaka backend.
cd /d "%~dp0backend"
if not exist .venv (
  echo Membuat virtual environment...
  py -3.12 -m venv .venv || python -m venv .venv
)
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r requirements.txt
if not exist .env copy .env.example .env
echo.
echo Selesai. Buka backend\.env lalu cek DATABASE_URL (database MySQL Laragon) dan pengaturan email SMTP.
pause
