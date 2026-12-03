"""Cerita: daftar, cari, buat/ubah, terbitkan, suka, bagikan, laporkan."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import current_user, optional_user, parse_uuid
from ..models import Chapter, Genre, Media, ReadingProgress, Report, Share, Story, StoryLike, Tag, User
from ..serializers import chapter_brief, media_out, story_card, user_brief
from .users import STORY_LOAD

router = APIRouter(prefix="/api", tags=["stories"])

REPORT_REASONS = [
    "Konten seksual tentang member",
    "Melibatkan member di bawah 18 tahun secara tidak pantas",
    "Ujaran kebencian atau perundungan",
    "Plagiat atau spam",
]


def visible(q):
    return q.where(Story.status == "terbit")


@router.get("/stories")
def list_stories(genre: str | None = None, sort: str = "populer", q: str | None = None, limit: int = 24,
                 db: Session = Depends(get_db)):
    query = visible(select(Story).options(*STORY_LOAD))
    if genre and genre.lower() != "semua":
        query = query.join(Genre, Genre.id == Story.genre_id).where(func.lower(Genre.slug) == genre.lower())
    if q:
        like = f"%{q.lower()}%"
        query = query.where(or_(func.lower(Story.title).like(like), func.lower(Story.synopsis).like(like)))
    if sort == "baru":
        query = query.order_by(Story.published_at.desc())
    else:
        query = query.order_by((Story.like_count + Story.comment_count + Story.share_count).desc(),
                               Story.read_count.desc())
    return [story_card(s) for s in db.scalars(query.limit(min(limit, 60))).all()]


@router.get("/stories/featured")
def featured(db: Session = Depends(get_db)):
    s = db.scalars(visible(select(Story).options(*STORY_LOAD))
                   .order_by((Story.like_count * 2 + Story.read_count).desc()).limit(1)).first()
    return story_card(s) if s else None


@router.get("/search")
def search(q: str, db: Session = Depends(get_db)):
    like = f"%{q.lower().strip()}%"
    if len(q.strip()) < 1:
        return {"stories": [], "authors": []}
    stories = db.scalars(visible(select(Story).options(*STORY_LOAD))
                         .where(func.lower(Story.title).like(like)).limit(8)).all()
    authors = db.scalars(select(User).where(or_(func.lower(User.username).like(like),
                                                func.lower(User.display_name).like(like)),
                                            User.status == "aktif").limit(6)).all()
    return {"stories": [story_card(s) for s in stories], "authors": [user_brief(a) for a in authors]}


@router.get("/me/stories")
def my_stories(me: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Story).options(*STORY_LOAD).where(Story.author_id == me.id)
                      .order_by(Story.updated_at.desc())).all()
    return [story_card(s) for s in rows]


class StoryIn(BaseModel):
    title: str | None = None
    synopsis: str | None = None
    genre_id: str | None = None
    tags: list[str] | None = None
    cover_media_id: str | None = None
    banner_media_id: str | None = None
    clear_cover: bool = False
    clear_banner: bool = False
    is_completed: bool | None = None


def _apply_story(db: Session, s: Story, body: StoryIn, me: User):
    if body.title is not None:
        t = body.title.strip()
        if not 1 <= len(t) <= 120:
            raise HTTPException(400, "Judul 1–120 karakter")
        s.title = t
    if body.synopsis is not None:
        s.synopsis = body.synopsis.strip()[:2000]
    if body.genre_id is not None:
        g = db.get(Genre, parse_uuid(body.genre_id))
        if g is None:
            raise HTTPException(400, "Genre tidak ditemukan")
        s.genre_id = g.id
    if body.tags is not None:
        names = []
        for raw in body.tags:
            n = raw.strip().lstrip("#").lower()[:40]
            if n and n not in names:
                names.append(n)
        tags = []
        for n in names[:10]:
            tag = db.scalar(select(Tag).where(Tag.name == n))
            if tag is None:
                tag = Tag(name=n)
                db.add(tag)
            tags.append(tag)
        s.tags = tags
    for field, kind in (("cover_media_id", "sampul"), ("banner_media_id", "banner_cerita")):
        value = getattr(body, field)
        if value:
            m = db.get(Media, parse_uuid(value))
            if m is None or m.owner_id != me.id or m.kind != kind:
                raise HTTPException(400, "File tidak valid")
            setattr(s, field, m.id)
    if body.clear_cover:
        s.cover_media_id = None
    if body.clear_banner:
        s.banner_media_id = None
    if body.is_completed is not None:
        s.is_completed = body.is_completed


@router.post("/stories")
def create_story(body: StoryIn, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = Story(author_id=me.id, title=(body.title or "Tanpa judul").strip() or "Tanpa judul")
    if body.genre_id is None:
        first = db.scalar(select(Genre).order_by(Genre.sort_order))
        s.genre_id = first.id if first else None
    db.add(s)
    _apply_story(db, s, body, me)
    db.flush()
    db.add(Chapter(story_id=s.id, number=1, title="Bab 1"))
    db.commit()
    return {"id": str(s.id)}


def _load_story(db: Session, story_id: str) -> Story:
    s = db.scalar(select(Story).options(*STORY_LOAD).where(Story.id == parse_uuid(story_id)))
    if s is None:
        raise HTTPException(404, "Cerita tidak ditemukan")
    return s


def _own_story(db: Session, story_id: str, me: User) -> Story:
    s = _load_story(db, story_id)
    if s.author_id != me.id and me.role != "admin":
        raise HTTPException(403, "Ini bukan ceritamu")
    return s


@router.get("/stories/{story_id}")
def get_story(story_id: str, db: Session = Depends(get_db), me: User | None = Depends(optional_user)):
    s = _load_story(db, story_id)
    is_owner = bool(me and (me.id == s.author_id or me.role == "admin"))
    if s.status != "terbit" and not is_owner:
        raise HTTPException(404, "Cerita tidak ditemukan")
    chapters = [chapter_brief(c) for c in s.chapters if is_owner or c.status == "terbit"]
    progress = None
    liked = False
    if me:
        rp = db.get(ReadingProgress, (me.id, s.id))
        if rp and rp.last_chapter_id:
            c = db.get(Chapter, rp.last_chapter_id)
            if c:
                progress = chapter_brief(c)
        liked = bool(db.get(StoryLike, (me.id, s.id)))
    out = story_card(s)
    out.update({"chapters": chapters, "progress": progress, "liked": liked, "is_owner": is_owner,
                "cover": media_out(s.cover), "banner": media_out(s.banner),
                "genre_id": str(s.genre_id) if s.genre_id else None})
    return out


@router.patch("/stories/{story_id}")
def update_story(story_id: str, body: StoryIn, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _own_story(db, story_id, me)
    _apply_story(db, s, body, me)
    s.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.expire_all()
    return get_story(story_id, db, me)


@router.delete("/stories/{story_id}")
def delete_story(story_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _own_story(db, story_id, me)
    db.delete(s)
    db.commit()
    return {"ok": True}


@router.post("/stories/{story_id}/publish")
def publish_story(story_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _own_story(db, story_id, me)
    if s.status == "disembunyikan" and me.role != "admin":
        raise HTTPException(403, "Cerita ini disembunyikan admin karena laporan")
    if not any(c.status == "terbit" for c in s.chapters):
        raise HTTPException(400, "Terbitkan minimal satu bab dulu")
    s.status = "terbit"
    s.published_at = s.published_at or datetime.now(timezone.utc)
    db.commit()
    return {"ok": True}


@router.post("/stories/{story_id}/unpublish")
def unpublish_story(story_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _own_story(db, story_id, me)
    if s.status == "terbit":
        s.status = "draf"
        db.commit()
    return {"ok": True}


@router.post("/stories/{story_id}/chapters")
def add_chapter(story_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _own_story(db, story_id, me)
    n = (max((c.number for c in s.chapters), default=0)) + 1
    c = Chapter(story_id=s.id, number=n, title=f"Bab {n}")
    db.add(c)
    db.commit()
    return chapter_brief(c)


@router.post("/stories/{story_id}/like")
def like(story_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _load_story(db, story_id)
    if not db.get(StoryLike, (me.id, s.id)):
        db.add(StoryLike(user_id=me.id, story_id=s.id))
        s.like_count += 1
        db.commit()
    return {"liked": True, "like_count": s.like_count}


@router.delete("/stories/{story_id}/like")
def unlike(story_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _load_story(db, story_id)
    lk = db.get(StoryLike, (me.id, s.id))
    if lk:
        db.delete(lk)
        s.like_count = max(0, s.like_count - 1)
        db.commit()
    return {"liked": False, "like_count": s.like_count}


class ShareIn(BaseModel):
    channel: str = "salin_tautan"


@router.post("/stories/{story_id}/share")
def share(story_id: str, body: ShareIn, db: Session = Depends(get_db), me: User | None = Depends(optional_user)):
    s = _load_story(db, story_id)
    channel = body.channel if body.channel in ("salin_tautan", "whatsapp", "x", "lainnya") else "lainnya"
    db.add(Share(story_id=s.id, user_id=me.id if me else None, channel=channel))
    s.share_count += 1
    db.commit()
    return {"share_count": s.share_count}


class ReportIn(BaseModel):
    reason: str
    note: str = ""


@router.get("/report-reasons")
def report_reasons():
    return REPORT_REASONS


@router.post("/stories/{story_id}/report")
def report(story_id: str, body: ReportIn, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _load_story(db, story_id)
    if body.reason not in REPORT_REASONS:
        raise HTTPException(400, "Pilih alasan laporan")
    db.add(Report(reporter_id=me.id, story_id=s.id, reason=body.reason, note=body.note.strip()[:1000]))
    db.commit()
    return {"ok": True}
