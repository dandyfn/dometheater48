"""Dashboard admin: moderasi, genre, stiker, latar, foto member, pengguna, statistik."""
import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import admin_user, parse_uuid
from ..config import settings
from ..jobs import (SLOTS, advance_photos, compute_rankings, current_pair, ordered_photos, photo_state,
                    set_photo_state, shown_indices)
from ..mail import send_account_email
from ..models import (Background, Genre, Media, MemberPhoto, Report, Sticker, StickerSet, Story, User)
from ..serializers import user_brief
from ..storage import media_url
from .assets import genre_out, sticker_out

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/stats")
def stats(db: Session = Depends(get_db), _: User = Depends(admin_user)):
    week = datetime.now(timezone.utc) - timedelta(days=7)
    month = datetime.now(timezone.utc) - timedelta(days=30)
    users = db.scalar(select(func.count()).select_from(User))
    users_week = db.scalar(select(func.count()).select_from(User).where(User.created_at >= week))
    stories = db.scalar(select(func.count()).select_from(Story).where(Story.status == "terbit"))
    stories_week = db.scalar(select(func.count()).select_from(Story).where(Story.status == "terbit",
                                                                           Story.published_at >= week))
    pending = db.scalar(select(func.count()).select_from(Report).where(Report.status == "menunggu"))
    storage = db.scalar(select(func.coalesce(func.sum(Media.size_bytes), 0)).where(Media.status == "siap"))
    per_genre = db.execute(select(Genre.name, func.count(Story.id))
                           .join(Story, (Story.genre_id == Genre.id) & (Story.status == "terbit")
                                 & (Story.published_at >= month), isouter=True)
                           .group_by(Genre.name, Genre.sort_order).order_by(Genre.sort_order)).all()
    pending_stickers = db.scalar(select(func.count()).select_from(Sticker).where(Sticker.review_status == "menunggu"))
    return {"users": users, "users_week": users_week, "stories": stories, "stories_week": stories_week,
            "pending_reports": pending, "pending_stickers": pending_stickers, "storage_bytes": int(storage or 0),
            "per_genre": [{"name": n, "count": c} for n, c in per_genre]}


# ---------------------------------------------------------------- moderasi
@router.get("/reports")
def reports(status: str = "menunggu", db: Session = Depends(get_db), _: User = Depends(admin_user)):
    q = select(Report).options(selectinload(Report.story).selectinload(Story.author)).order_by(Report.created_at.desc())
    if status != "semua":
        q = q.where(Report.status == status)
    rows = db.scalars(q.limit(200)).all()
    grouped: dict = {}
    for r in rows:
        key = (r.story_id, r.reason)
        g = grouped.setdefault(key, {"ids": [], "story": {"id": str(r.story.id), "title": r.story.title,
                                                          "status": r.story.status,
                                                          "author": user_brief(r.story.author)},
                                     "reason": r.reason, "status": r.status, "notes": [], "count": 0,
                                     "last_at": r.created_at.isoformat()})
        g["ids"].append(str(r.id))
        g["count"] += 1
        if r.note:
            g["notes"].append(r.note)
    return list(grouped.values())


class ReportAction(BaseModel):
    ids: list[str]
    action: str  # sembunyikan | abaikan | pulihkan


@router.post("/reports/action")
def report_action(body: ReportAction, db: Session = Depends(get_db), me: User = Depends(admin_user)):
    now = datetime.now(timezone.utc)
    for rid in body.ids:
        r = db.get(Report, parse_uuid(rid))
        if r is None:
            continue
        s = db.get(Story, r.story_id)
        if body.action == "sembunyikan":
            r.status, s.status = "disembunyikan", "disembunyikan"
        elif body.action == "abaikan":
            r.status = "diabaikan"
        elif body.action == "pulihkan":
            r.status, s.status = "diabaikan", "terbit"
        else:
            raise HTTPException(400, "Aksi tidak dikenal")
        r.handled_by, r.handled_at = me.id, now
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- genre
class GenreIn(BaseModel):
    name: str
    color: str = "#E11D48"
    sort_order: int | None = None


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "genre"


@router.get("/genres")
def admin_genres(db: Session = Depends(get_db), _: User = Depends(admin_user)):
    rows = db.execute(select(Genre, func.count(Story.id)).join(Story, Story.genre_id == Genre.id, isouter=True)
                      .group_by(Genre.id).order_by(Genre.sort_order)).all()
    return [genre_out(g, c) for g, c in rows]


@router.post("/genres")
def add_genre(body: GenreIn, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    name = body.name.strip()
    if not name or db.scalar(select(Genre).where(func.lower(Genre.name) == name.lower())):
        raise HTTPException(400, "Nama genre kosong atau sudah ada")
    order = body.sort_order if body.sort_order is not None else (db.scalar(select(func.max(Genre.sort_order))) or 0) + 1
    g = Genre(name=name, slug=slugify(name), color=body.color, sort_order=order)
    db.add(g)
    db.commit()
    return genre_out(g)


@router.patch("/genres/{genre_id}")
def edit_genre(genre_id: str, body: GenreIn, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    g = db.get(Genre, parse_uuid(genre_id))
    if g is None:
        raise HTTPException(404, "Genre tidak ditemukan")
    g.name, g.slug, g.color = body.name.strip(), slugify(body.name), body.color
    if body.sort_order is not None:
        g.sort_order = body.sort_order
    db.commit()
    return genre_out(g)


@router.delete("/genres/{genre_id}")
def delete_genre(genre_id: str, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    g = db.get(Genre, parse_uuid(genre_id))
    if g is None:
        raise HTTPException(404, "Genre tidak ditemukan")
    if db.scalar(select(func.count()).select_from(Story).where(Story.genre_id == g.id)):
        raise HTTPException(400, "Genre masih dipakai cerita, pindahkan ceritanya dulu")
    db.delete(g)
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- stiker
@router.get("/stickers")
def admin_stickers(db: Session = Depends(get_db), _: User = Depends(admin_user)):
    load = selectinload(StickerSet.stickers).selectinload(Sticker.media)
    sets = db.scalars(select(StickerSet).options(load).where(StickerSet.is_official.is_(True))
                      .order_by(StickerSet.created_at)).all()
    pending = db.scalars(select(Sticker).options(selectinload(Sticker.media), selectinload(Sticker.set))
                         .join(StickerSet).where(StickerSet.is_official.is_(False),
                                                 Sticker.review_status == "menunggu")).all()
    owners = {u.id: u for u in db.scalars(select(User).where(User.id.in_([p.set.owner_id for p in pending]))).all()} if pending else {}
    return {"sets": [{"id": str(s.id), "name": s.name, "status": s.status,
                      "stickers": [sticker_out(st) for st in s.stickers]} for s in sets],
            "pending": [{**sticker_out(p), "owner": user_brief(owners.get(p.set.owner_id))} for p in pending]}


class SetIn(BaseModel):
    name: str


@router.post("/sticker-sets")
def add_set(body: SetIn, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    s = StickerSet(name=body.name.strip()[:60] or "Set baru", is_official=True)
    db.add(s)
    db.commit()
    return {"id": str(s.id)}


@router.post("/sticker-sets/{set_id}/toggle")
def toggle_set(set_id: str, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    s = db.get(StickerSet, parse_uuid(set_id))
    if s is None:
        raise HTTPException(404, "Set tidak ditemukan")
    s.status = "nonaktif" if s.status == "aktif" else "aktif"
    db.commit()
    return {"status": s.status}


class StickerIn(BaseModel):
    media_id: str
    name: str = "Stiker"


@router.post("/sticker-sets/{set_id}/stickers")
def add_official_sticker(set_id: str, body: StickerIn, db: Session = Depends(get_db), me: User = Depends(admin_user)):
    s = db.get(StickerSet, parse_uuid(set_id))
    m = db.get(Media, parse_uuid(body.media_id))
    if s is None or m is None or m.kind != "stiker":
        raise HTTPException(400, "Set atau file tidak valid")
    st = Sticker(set_id=s.id, media_id=m.id, name=body.name.strip()[:40] or "Stiker",
                 review_status="disetujui", reviewed_by=me.id)
    db.add(st)
    db.commit()
    return {"id": str(st.id)}


class ReviewIn(BaseModel):
    decision: str  # disetujui | ditolak
    to_set_id: str | None = None  # jika disetujui, boleh dipindah ke set resmi


@router.post("/stickers/{sticker_id}/review")
def review_sticker(sticker_id: str, body: ReviewIn, db: Session = Depends(get_db), me: User = Depends(admin_user)):
    st = db.get(Sticker, parse_uuid(sticker_id))
    if st is None or body.decision not in ("disetujui", "ditolak"):
        raise HTTPException(400, "Data tidak valid")
    st.review_status, st.reviewed_by = body.decision, me.id
    if body.decision == "disetujui" and body.to_set_id:
        st.set_id = parse_uuid(body.to_set_id)
    db.commit()
    return {"ok": True}


@router.delete("/stickers/{sticker_id}")
def delete_sticker(sticker_id: str, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    st = db.get(Sticker, parse_uuid(sticker_id))
    if st:
        db.delete(st)
        db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- latar bawaan
@router.get("/backgrounds")
def admin_backgrounds(db: Session = Depends(get_db), _: User = Depends(admin_user)):
    rows = db.scalars(select(Background).options(selectinload(Background.media)).order_by(Background.sort_order)).all()
    return [{"id": str(b.id), "name": b.name, "css": b.css, "url": media_url(b.media), "is_active": b.is_active}
            for b in rows]


class BackgroundIn(BaseModel):
    name: str
    media_id: str


@router.post("/backgrounds")
def add_background(body: BackgroundIn, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    m = db.get(Media, parse_uuid(body.media_id))
    if m is None or m.kind != "latar":
        raise HTTPException(400, "File latar tidak valid")
    order = (db.scalar(select(func.max(Background.sort_order))) or 0) + 1
    b = Background(name=body.name.strip()[:40] or "Latar", media_id=m.id, sort_order=order)
    db.add(b)
    db.commit()
    return {"id": str(b.id)}


@router.post("/backgrounds/{bg_id}/toggle")
def toggle_background(bg_id: str, db: Session = Depends(get_db), _: User = Depends(admin_user)):
    b = db.get(Background, parse_uuid(bg_id))
    if b is None:
        raise HTTPException(404, "Latar tidak ditemukan")
    b.is_active = not b.is_active
    db.commit()
    return {"is_active": b.is_active}


# ---------------------------------------------------------------- foto member beranda
SLOT_KINDS = {"beranda": ("foto_member",), "email": ("foto_email", "foto_member")}


def check_slot(slot: str) -> str:
    if slot not in SLOTS:
        raise HTTPException(400, "Tempat tayang tidak dikenal")
    return slot


def photos_out(db: Session, slot: str = "beranda") -> dict:
    per_week = SLOTS[slot]["per_week"]
    pair, weeks, photos = current_pair(db, slot)
    n = len(photos)
    # jadwal satu putaran penuh mulai minggu ini: [{offset, names}, ...]
    schedule = []
    for k in range(weeks):
        idx = shown_indices(n, (pair + k) % weeks, per_week)
        schedule.append({"offset": k, "names": [photos[i].member_name for i in idx]})
    items = []
    for i, p in enumerate(photos):
        offsets = [k for k in range(weeks) if i in shown_indices(n, (pair + k) % weeks, per_week)]
        first = offsets[0] if offsets else None
        label = "Minggu ini" if first == 0 else ("Minggu depan" if first == 1 else f"{first} minggu lagi")
        items.append({"id": str(p.id), "member_name": p.member_name, "url": media_url(p.media),
                      "status": "Tayang" if first == 0 else "Antre", "week": label,
                      "appearances": len(offsets)})
    return {"slot": slot, "per_week": per_week, "items": items, "pair": pair, "pairs": weeks, "weeks": weeks,
            "schedule": schedule, "week": photo_state(db, slot).get("week")}


@router.get("/member-photos")
def list_photos(slot: str = "beranda", db: Session = Depends(get_db), _: User = Depends(admin_user)):
    return photos_out(db, check_slot(slot))


class PhotoIn(BaseModel):
    media_id: str
    member_name: str


@router.post("/member-photos")
def add_photo(body: PhotoIn, slot: str = "beranda", db: Session = Depends(get_db), me: User = Depends(admin_user)):
    check_slot(slot)
    m = db.get(Media, parse_uuid(body.media_id))
    if m is None or m.kind not in SLOT_KINDS[slot]:
        raise HTTPException(400, "File tidak valid")
    pos = (db.scalar(select(func.max(MemberPhoto.queue_position)).where(MemberPhoto.slot == slot)) or 0) + 1
    db.add(MemberPhoto(media_id=m.id, member_name=body.member_name.strip()[:60] or "Member", queue_position=pos,
                       slot=slot, uploaded_by=me.id))
    db.commit()
    return photos_out(db, slot)


@router.post("/member-photos/{photo_id}/move")
def move_photo(photo_id: str, direction: int, slot: str = "beranda", db: Session = Depends(get_db),
               _: User = Depends(admin_user)):
    photos = ordered_photos(db, check_slot(slot))
    idx = next((i for i, p in enumerate(photos) if str(p.id) == photo_id), None)
    if idx is None:
        raise HTTPException(404, "Foto tidak ditemukan")
    j = idx + (1 if direction > 0 else -1)
    if 0 <= j < len(photos):
        photos[idx], photos[j] = photos[j], photos[idx]
    for i, p in enumerate(photos):
        p.queue_position = i
    db.commit()
    return photos_out(db, slot)


@router.delete("/member-photos/{photo_id}")
def delete_photo(photo_id: str, slot: str = "beranda", db: Session = Depends(get_db), _: User = Depends(admin_user)):
    p = db.get(MemberPhoto, parse_uuid(photo_id))
    if p:
        db.delete(p)
        db.commit()
    return photos_out(db, check_slot(slot))


@router.post("/member-photos/next")
def next_pair(slot: str = "beranda", db: Session = Depends(get_db), _: User = Depends(admin_user)):
    advance_photos(db, force=True, slot=check_slot(slot))
    return photos_out(db, slot)


@router.post("/member-photos/reset")
def reset_pair(slot: str = "beranda", db: Session = Depends(get_db), _: User = Depends(admin_user)):
    state = photo_state(db, check_slot(slot))
    set_photo_state(db, {**state, "pair": 0}, slot)
    return photos_out(db, slot)


@router.post("/email-test")
def email_test(db: Session = Depends(get_db), me: User = Depends(admin_user)):
    """Kirim contoh email konfirmasi (dengan foto minggu ini) ke email admin, tanpa membuat akun."""
    send_account_email(db, me.email, "[Contoh] Konfirmasi email dometheater48", me.display_name,
                       ["Ini contoh email konfirmasi yang diterima pengguna baru.",
                        "Foto di atas adalah foto email minggu ini dari stok yang kamu atur."],
                       "Konfirmasi email", f"{settings.frontend_url}/verifikasi-email?token=contoh",
                       "Ini hanya contoh; tombolnya tidak mengaktifkan akun mana pun.")
    return {"ok": True, "to": me.email,
            "mode": "dikirim lewat SMTP" if settings.smtp_host else "dicatat di backend/dev_emails.log (SMTP belum diisi)"}


# ---------------------------------------------------------------- pengguna
@router.get("/users")
def list_users(q: str = "", db: Session = Depends(get_db), _: User = Depends(admin_user)):
    query = select(User).options(selectinload(User.avatar)).order_by(User.created_at.desc()).limit(100)
    if q:
        like = f"%{q.lower()}%"
        query = query.where(or_(func.lower(User.username).like(like), func.lower(User.email).like(like)))
    users = db.scalars(query).all()
    counts = dict(db.execute(select(Story.author_id, func.count()).group_by(Story.author_id)).all())
    return [{**user_brief(u), "email": u.email, "role": u.role, "status": u.status,
             "email_verified": u.email_verified_at is not None,
             "stories": counts.get(u.id, 0), "joined": u.created_at.isoformat()} for u in users]


class UserPatch(BaseModel):
    status: str | None = None
    role: str | None = None
    verify_email: bool = False


@router.patch("/users/{user_id}")
def patch_user(user_id: str, body: UserPatch, db: Session = Depends(get_db), me: User = Depends(admin_user)):
    u = db.get(User, parse_uuid(user_id))
    if u is None:
        raise HTTPException(404, "Pengguna tidak ditemukan")
    if u.id == me.id:
        if body.status or body.role:
            raise HTTPException(400, "Tidak bisa mengubah akunmu sendiri")
    if body.status in ("aktif", "diblokir"):
        u.status = body.status
    if body.role in ("pengguna", "admin"):
        u.role = body.role
    if body.verify_email and u.email_verified_at is None:
        u.email_verified_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True}


@router.post("/rankings/recompute")
def recompute(db: Session = Depends(get_db), _: User = Depends(admin_user)):
    return {"rows": compute_rankings(db)}
