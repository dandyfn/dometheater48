@echo off
cd /d "%~dp0backend"
call .venv\Scripts\activate.bat
echo Backend berjalan di http://localhost:8000  (dokumentasi API: http://localhost:8000/docs)
uvicorn app.main:app --reload --port 8000
