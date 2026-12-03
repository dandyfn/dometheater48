"""Pengaturan aplikasi dibaca dari environment variable / file .env."""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")

    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/dometheater48"
    jwt_secret: str = "dev-secret-ganti-saya"
    jwt_days: int = 14

    storage_backend: str = "local"  # local | azure
    storage_connection_string: str = "UseDevelopmentStorage=true"
    local_storage_dir: str = str(BASE_DIR / "storage_data")

    queue_backend: str = "inline"  # inline | azure
    queue_name: str = "media-jobs"

    api_url: str = "http://localhost:8000"
    frontend_url: str = "http://localhost:3000"

    google_client_id: str = ""

    # Pengiriman email sungguhan lewat SMTP (misalnya Gmail + App Password).
    # Jika smtp_host kosong, email hanya dicetak ke terminal dan dev_emails.log.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    email_from: str = ""

    admin_email: str = "admin@dometheater48.local"
    admin_username: str = "admin"
    admin_password: str = "admin12345"


settings = Settings()
