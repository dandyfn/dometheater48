"""Tugas terjadwal: dijalankan worker (atau dipicu manual dari admin)."""
import math
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .db import SessionLocal
from .models import User, AccountToken, AppSetting, AuthorRanking, Chapter, Comment, MemberPhoto, Share, Story, StoryLike
from .storage import get_storage

PERIODS = {"minggu": 7, "bulan": 30, "sepanjang_waktu": None}
PHOTO_KEY = "foto_beranda"


def iso_week(dt: datetime | None = None) -> str:
    dt = dt or datetime.now(timezone(timedelta(hours=7)))  # WIB
    y, w, _ = dt.isocalendar()
    return f"{y}-W{w:02d}"


# ---------------------------------------------------------------- peringkat penulis
def compute_rankings(db: Session | None = None) -> int:
    own = db is None
    db = db or SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        db.execute(delete(AuthorRanking))
        total = 0
        for period, days in PERIODS.items():
            since = now - timedelta(days=days) if days else None
            scores: dict = {}

            def add(rows, idx):
                for author_id, n in rows:
                    scores.setdefault(author_id, [0, 0, 0])[idx] += n

            q_like = select(Story.author_id, func.count()).join(StoryLike, StoryLike.story_id == Story.id)
            q_com = (select(Story.author_id, func.count()).join(Chapter, Chapter.story_id == Story.id)
                     .join(Comment, Comment.chapter_id == Chapter.id).where(Comment.status == "tampil"))
            q_share = select(Story.author_id, func.count()).join(Share, Share.story_id == Story.id)
            if since:
                q_like = q_like.where(StoryLike.created_at >= since)
                q_com = q_com.where(Comment.created_at >= since)
                q_share = q_share.where(Share.created_at >= since)
            add(db.execute(q_like.where(Story.status == "terbit").group_by(Story.author_id)).all(), 0)
            add(db.execute(q_com.where(Story.status == "terbit").group_by(Story.author_id)).all(), 1)
            add(db.execute(q_share.where(Story.status == "terbit").group_by(Story.author_id)).all(), 2)
            ranked = sorted(scores.items(), key=lambda kv: -sum(kv[1]))
            for rank, (author_id, (lk, cm, sh)) in enumerate(ranked[:50], start=1):
                db.add(AuthorRanking(period=period, user_id=author_id, like_total=lk, comment_total=cm,
                                     share_total=sh, score=lk + cm + sh, rank=rank, computed_at=now))
                total += 1
        db.commit()
        return total
    finally:
        if own:
            db.close()


# ---------------------------------------------------------------- foto member bergilir
# Ada dua "tempat tayang" (slot) dengan stok terpisah:
#   beranda : 2 foto per minggu di beranda tamu
#   email   : 1 foto per minggu di email konfirmasi
SLOTS = {
    "beranda": {"key": PHOTO_KEY, "per_week": 2},
    "email": {"key": "foto_email", "per_week": 1},
}


def _slot(slot: str) -> dict:
    if slot not in SLOTS:
        raise ValueError(f"slot tidak dikenal: {slot}")
    return SLOTS[slot]


def photo_state(db: Session, slot: str = "beranda") -> dict:
    key = _slot(slot)["key"]
    row = db.get(AppSetting, key)
    if row is None:
        row = AppSetting(key=key, value={"pair": 0, "week": iso_week()})
        db.add(row)
        db.commit()
    return dict(row.value)


def set_photo_state(db: Session, value: dict, slot: str = "beranda") -> None:
    key = _slot(slot)["key"]
    row = db.get(AppSetting, key)
    if row is None:
        db.add(AppSetting(key=key, value=value))
    else:
        row.value = value
    db.commit()


def ordered_photos(db: Session, slot: str = "beranda") -> list[MemberPhoto]:
    return list(db.scalars(select(MemberPhoto).where(MemberPhoto.slot == slot)
                           .order_by(MemberPhoto.queue_position, MemberPhoto.created_at)).all())


def cycle_length(n: int, per_week: int = 2) -> int:
    """Berapa minggu sampai susunan foto berulang.

    1 foto per minggu : n minggu (A, B, C, ...).
    2 foto per minggu : penunjuk maju 2 langkah di antrean yang melingkar.
      - n genap : n/2 minggu (pasangan tetap: 1-2, 3-4, ...)
      - n ganjil: n minggu (pasangan bergeser tiap putaran: ..., 5-1, 2-3, ...)
    """
    if per_week == 1:
        return max(1, n)
    if n <= 2:
        return 1
    return n // 2 if n % 2 == 0 else n


def pair_indices(n: int, week: int) -> list[int]:
    """Nomor urut 2 foto yang tayang pada minggu ke-`week` (melingkar, selalu 2 foto jika stok >= 2)."""
    if n == 0:
        return []
    if n == 1:
        return [0]
    a = (2 * week) % n
    return [a, (a + 1) % n]


def shown_indices(n: int, week: int, per_week: int = 2) -> list[int]:
    if per_week == 1:
        return [week % n] if n else []
    return pair_indices(n, week)


def current_pair(db: Session, slot: str = "beranda") -> tuple[int, int, list[MemberPhoto]]:
    """(minggu ke-berapa dalam putaran, panjang putaran, daftar foto urut)."""
    photos = ordered_photos(db, slot)
    weeks = cycle_length(len(photos), _slot(slot)["per_week"])
    pair = photo_state(db, slot).get("pair", 0) % weeks
    return pair, weeks, photos


def current_photos(db: Session, slot: str = "beranda") -> list[MemberPhoto]:
    """Foto yang sedang tayang minggu ini di slot tersebut."""
    pair, _, photos = current_pair(db, slot)
    return [photos[i] for i in shown_indices(len(photos), pair, _slot(slot)["per_week"])]


def advance_photos(db: Session | None = None, force: bool = False, slot: str | None = None) -> bool:
    """Majukan giliran foto jika minggu sudah berganti (atau dipaksa admin). slot=None = semua slot."""
    own = db is None
    db = db or SessionLocal()
    try:
        changed = False
        for name in ([slot] if slot else list(SLOTS)):
            state = photo_state(db, name)
            week = iso_week()
            if not force and state.get("week") == week:
                continue
            _, weeks, _ = current_pair(db, name)
            set_photo_state(db, {"pair": (state.get("pair", 0) + 1) % weeks, "week": week}, name)
            changed = True
        return changed
    finally:
        if own:
            db.close()


# ---------------------------------------------------------------- bersih-bersih
def cleanup() -> dict:
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        r = db.execute(delete(AccountToken).where(AccountToken.expires_at < now))
        stale = db.execute(delete(User).where(User.email_verified_at.is_(None), User.google_id.is_(None),
                                             User.role != "admin", User.created_at < now - timedelta(days=7)))
        db.commit()
        removed = 0
        storage = get_storage()
        limit = now.timestamp() - 24 * 3600
        for path, mtime in list(storage.list("uploads-raw")):
            if mtime < limit:
                storage.delete("uploads-raw", path)
                removed += 1
        return {"tokens": r.rowcount or 0, "unconfirmed_users": stale.rowcount or 0, "files": removed}
    finally:
        db.close()
