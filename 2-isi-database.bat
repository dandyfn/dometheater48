@echo off
REM Membuat 22 tabel + data awal (genre, latar, stiker, akun admin) + data contoh.
cd /d "%~dp0backend"
call .venv\Scripts\activate.bat
python -m app.seed --demo
pause
