"""Pengolahan file unggahan: potong, kecilkan, ubah ke WebP, cek latar transparan.

Dipanggil oleh backend (mode inline) atau oleh worker (mode antrean).
"""
import io
import uuid

from PIL import Image, ImageOps

from .db import SessionLocal
from .models import Media
from .storage import get_storage

# jenis -> (mode, lebar, tinggi). mode "crop" = dipotong pas; "fit" = dikecilkan maksimal ukuran itu
IMAGE_RULES = {
    "avatar": ("crop", 400, 400),
    "banner_profil": ("crop", 1600, 400),
    "sampul": ("crop", 512, 800),
    "banner_cerita": ("crop", 1600, 400),
    "gambar": ("fit", 1600, 1600),
    "latar": ("crop", 1080, 1440),
    "stiker": ("fit", 512, 512),
    "foto_member": ("fit", 1200, 1600),
    "foto_email": ("fit", 800, 800),
}
NEEDS_ALPHA = {"stiker", "foto_member"}
MAX_BYTES = {"suara": 10 * 1024 * 1024, "video": 50 * 1024 * 1024}
DEFAULT_MAX = 5 * 1024 * 1024


def max_bytes(kind: str) -> int:
    return MAX_BYTES.get(kind, DEFAULT_MAX)


def _has_transparency(img: Image.Image) -> bool:
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        alpha = img.convert("RGBA").getchannel("A")
        lo, _ = alpha.getextrema()
        return lo < 250
    return False


def process_media(media_id: str) -> None:
    db = SessionLocal()
    try:
        m = db.get(Media, uuid.UUID(str(media_id)))
        if m is None or m.status == "siap":
            return
        m.status = "diproses"
        db.commit()
        storage = get_storage()
        raw = storage.read("uploads-raw", m.original_path)
        folder = m.kind.replace("_", "-")
        if m.kind in IMAGE_RULES:
            mode, w, h = IMAGE_RULES[m.kind]
            try:
                img = Image.open(io.BytesIO(raw))
                img = ImageOps.exif_transpose(img)
            except Exception:  # noqa: BLE001
                raise ValueError("File bukan gambar yang valid")
            alpha = _has_transparency(img)
            if m.kind in NEEDS_ALPHA and not alpha:
                raise ValueError("Gambar wajib berlatar transparan (PNG/WebP tanpa latar)")
            img = img.convert("RGBA" if alpha else "RGB")
            if mode == "crop":
                img = ImageOps.fit(img, (w, h), Image.LANCZOS)
            else:
                img.thumbnail((w, h), Image.LANCZOS)
            out = io.BytesIO()
            img.save(out, "WEBP", quality=85, method=4)
            data = out.getvalue()
            path = f"{folder}/{m.id}.webp"
            storage.save("media", path, data, "image/webp")
            m.processed_path, m.mime_type = path, "image/webp"
            m.width, m.height, m.has_alpha, m.size_bytes = img.width, img.height, alpha, len(data)
        else:
            # suara & video disalin apa adanya (konversi format bisa ditambahkan nanti dengan ffmpeg)
            ext = m.original_path.rsplit(".", 1)[-1].lower() if "." in m.original_path else "bin"
            path = f"{folder}/{m.id}.{ext}"
            storage.save("media", path, raw, m.mime_type)
            m.processed_path = path
        m.status, m.error = "siap", None
        db.commit()
        storage.delete("uploads-raw", m.original_path)
    except Exception as e:  # noqa: BLE001
        db.rollback()
        m = db.get(Media, uuid.UUID(str(media_id)))
        if m is not None:
            m.status, m.error = "gagal", str(e)[:300]
            db.commit()
    finally:
        db.close()
