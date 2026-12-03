@echo off
REM Memperbarui isi bab contoh supaya sesuai ceritanya + menambah foto contoh untuk email.
REM Cerita buatanmu sendiri tidak disentuh.
cd /d "%~dp0backend"
call .venv\Scripts\activate.bat
python -m app.seed --perbarui-contoh
pause
