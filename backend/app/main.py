"""Titik masuk backend dometheater48 (FastAPI).

Jalankan:  uvicorn app.main:app --reload --port 8000
Dokumentasi API otomatis:  http://localhost:8000/docs
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import models  # noqa: F401 - mendaftarkan semua tabel
from .config import settings
from .db import Base, engine
from .migrations import ensure_schema
from .routers import admin, assets, auth, chapters, media, stories, users
from .storage import get_storage

app = FastAPI(title="dometheater48 API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth.router, users.router, stories.router, chapters.router, media.router, assets.router, admin.router):
    app.include_router(r)


@app.on_event("startup")
def startup() -> None:
    Base.metadata.create_all(bind=engine)
    added = ensure_schema(engine)
    if added:
        print("Kolom baru ditambahkan:", ", ".join(added), flush=True)
    get_storage()


if settings.storage_backend != "azure":
    import os

    os.makedirs(f"{settings.local_storage_dir}/media", exist_ok=True)
    app.mount("/files/media", StaticFiles(directory=f"{settings.local_storage_dir}/media"), name="media")


@app.get("/api/health")
def health():
    return {"ok": True, "storage": settings.storage_backend, "queue": settings.queue_backend}
