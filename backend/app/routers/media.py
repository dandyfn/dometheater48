"""Unggah file: simpan ke uploads-raw, catat di tabel media, lalu diproses."""
import mimetypes

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import current_user, parse_uuid
from ..jobqueue import enqueue_media
from ..media_processing import IMAGE_RULES, max_bytes
from ..models import Media, User
from ..serializers import media_out
from ..storage import get_storage

router = APIRouter(prefix="/api/media", tags=["media"])

KINDS = set(IMAGE_RULES) | {"suara", "video"}
ADMIN_ONLY = {"foto_member", "foto_email"}
ALLOWED_PREFIX = {"suara": ("audio/",), "video": ("video/",)}


@router.post("")
async def upload(background: BackgroundTasks, kind: str = Form(...), file: UploadFile = File(...),
                 me: User = Depends(current_user), db: Session = Depends(get_db)):
    if kind not in KINDS:
        raise HTTPException(400, "Jenis file tidak dikenal")
    if kind in ADMIN_ONLY and me.role != "admin":
        raise HTTPException(403, "Khusus admin")
    data = await file.read()
    if not data:
        raise HTTPException(400, "File kosong")
    if len(data) > max_bytes(kind):
        raise HTTPException(400, f"Ukuran maksimal {max_bytes(kind) // (1024 * 1024)} MB")
    mime = file.content_type or mimetypes.guess_type(file.filename or "")[0] or "application/octet-stream"
    if kind in ALLOWED_PREFIX and not mime.startswith(ALLOWED_PREFIX[kind]):
        raise HTTPException(400, "Format file tidak sesuai")
    if kind in IMAGE_RULES and not mime.startswith("image/"):
        raise HTTPException(400, "File harus berupa gambar")
    ext = (file.filename or "file").rsplit(".", 1)[-1].lower()[:5] if "." in (file.filename or "") else "bin"
    m = Media(owner_id=me.id, kind=kind, original_path="", mime_type=mime, size_bytes=len(data))
    db.add(m)
    db.flush()
    m.original_path = f"{kind}/{m.id}.{ext}"
    get_storage().save("uploads-raw", m.original_path, data, mime)
    db.commit()
    enqueue_media(str(m.id), background)
    return media_out(m)


@router.get("/{media_id}")
def status(media_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    m = db.get(Media, parse_uuid(media_id))
    if m is None or (m.owner_id != me.id and me.role != "admin"):
        raise HTTPException(404, "File tidak ditemukan")
    return media_out(m)
