"""Bab: baca, simpan isi (adegan + elemen), terbitkan, komentar."""
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import current_user, optional_user, parse_uuid
from ..models import (Background, Chapter, Comment, Media, ReadingProgress, Scene, SceneElement, Sticker,
                      Story, StoryLike, User)
from ..serializers import chapter_brief, scene_out, story_card, user_brief
from .users import STORY_LOAD

router = APIRouter(prefix="/api", tags=["chapters"])

SCENE_LOAD = selectinload(Chapter.scenes).options(
    selectinload(Scene.background).selectinload(Background.media),
    selectinload(Scene.background_media),
    selectinload(Scene.elements).options(selectinload(SceneElement.media),
                                         selectinload(SceneElement.sticker).selectinload(Sticker.media)))


def _chapter(db: Session, chapter_id: str) -> Chapter:
    c = db.scalar(select(Chapter).options(SCENE_LOAD).where(Chapter.id == parse_uuid(chapter_id)))
    if c is None:
        raise HTTPException(404, "Bab tidak ditemukan")
    return c


def _story(db: Session, story_id) -> Story:
    return db.scalar(select(Story).options(*STORY_LOAD).where(Story.id == story_id))


def _is_owner(me: User | None, s: Story) -> bool:
    return bool(me and (me.id == s.author_id or me.role == "admin"))


@router.get("/chapters/{chapter_id}")
def read_chapter(chapter_id: str, edit: bool = False, db: Session = Depends(get_db),
                 me: User | None = Depends(optional_user)):
    c = _chapter(db, chapter_id)
    s = _story(db, c.story_id)
    owner = _is_owner(me, s)
    if not owner and (s.status != "terbit" or c.status != "terbit"):
        raise HTTPException(404, "Bab tidak ditemukan")
    if edit and not owner:
        raise HTTPException(403, "Ini bukan ceritamu")
    published = [x for x in s.chapters if owner or x.status == "terbit"]
    idx = next((i for i, x in enumerate(published) if x.id == c.id), 0)
    liked = False
    if not edit:
        s.read_count += 1
        if me:
            rp = db.get(ReadingProgress, (me.id, s.id))
            if rp is None:
                db.add(ReadingProgress(user_id=me.id, story_id=s.id, last_chapter_id=c.id))
            else:
                rp.last_chapter_id = c.id
                rp.updated_at = datetime.now(timezone.utc)
            liked = bool(db.get(StoryLike, (me.id, s.id)))
        db.commit()
    return {
        "chapter": chapter_brief(c),
        "story": {**story_card(s), "liked": liked, "is_owner": owner,
                  "chapters": [chapter_brief(x) for x in published]},
        "scenes": [scene_out(sc) for sc in c.scenes],
        "prev": chapter_brief(published[idx - 1]) if idx > 0 else None,
        "next": chapter_brief(published[idx + 1]) if idx + 1 < len(published) else None,
    }


class ElementIn(BaseModel):
    type: Literal["teks", "gambar", "stiker", "suara", "video"]
    x: float = Field(50, ge=0, le=100)
    y: float = Field(50, ge=0, le=100)
    rotation: int = Field(0, ge=0, le=360)
    flip_x: bool = False
    flip_y: bool = False
    scale: int = Field(100, ge=20, le=300)
    opacity: int = Field(100, ge=10, le=100)
    text: str | None = None
    media_id: str | None = None
    sticker_id: str | None = None
    style: dict = {}


class SceneIn(BaseModel):
    background_type: Literal["bawaan", "unggahan", "polos"] = "polos"
    background_id: str | None = None
    background_media_id: str | None = None
    dim_percent: int = Field(20, ge=0, le=60)
    elements: list[ElementIn] = []


class ContentIn(BaseModel):
    title: str | None = None
    scenes: list[SceneIn]


ALLOWED_STYLE = {"font", "size", "color", "box", "width", "align", "bold", "italic"}


@router.put("/chapters/{chapter_id}")
def save_chapter(chapter_id: str, body: ContentIn, me: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chapter(db, chapter_id)
    s = db.get(Story, c.story_id)
    if not _is_owner(me, s):
        raise HTTPException(403, "Ini bukan ceritamu")
    if len(body.scenes) > 60:
        raise HTTPException(400, "Maksimal 60 adegan per bab")
    if body.title is not None:
        c.title = body.title.strip()[:120] or f"Bab {c.number}"

    def check_media(mid: str | None, kinds: tuple[str, ...]):
        if not mid:
            return None
        m = db.get(Media, parse_uuid(mid))
        if m is None or m.kind not in kinds or (m.owner_id != s.author_id and me.role != "admin"):
            raise HTTPException(400, "File di adegan tidak valid")
        return m.id

    for old in list(c.scenes):
        db.delete(old)
    db.flush()
    for pos, sc in enumerate(body.scenes):
        scene = Scene(chapter_id=c.id, position=pos, background_type=sc.background_type, dim_percent=sc.dim_percent)
        if sc.background_type == "bawaan" and sc.background_id:
            bg = db.get(Background, parse_uuid(sc.background_id))
            scene.background_id = bg.id if bg else None
        elif sc.background_type == "unggahan":
            scene.background_media_id = check_media(sc.background_media_id, ("latar",))
        db.add(scene)
        db.flush()
        if len(sc.elements) > 40:
            raise HTTPException(400, "Maksimal 40 elemen per adegan")
        for layer, el in enumerate(sc.elements):
            e = SceneElement(scene_id=scene.id, type=el.type, layer=layer, x_percent=el.x, y_percent=el.y,
                             rotation=el.rotation % 361, flip_x=el.flip_x, flip_y=el.flip_y,
                             scale_percent=el.scale,
                             # stiker selalu tampil penuh (transparansinya dari latar PNG), teks boleh diatur
                             opacity_percent=el.opacity if el.type == "teks" else 100,
                             style={k: v for k, v in (el.style or {}).items() if k in ALLOWED_STYLE})
            if el.type == "teks":
                e.text_content = (el.text or "")[:3000]
            elif el.type == "stiker":
                st = db.get(Sticker, parse_uuid(el.sticker_id)) if el.sticker_id else None
                if st is None:
                    raise HTTPException(400, "Stiker tidak ditemukan")
                own = st.set.owner_id == s.author_id
                if not own and not (st.set.is_official and st.review_status == "disetujui"):
                    raise HTTPException(400, "Stiker belum disetujui admin")
                e.sticker_id = st.id
            else:
                kind = {"gambar": ("gambar",), "suara": ("suara",), "video": ("video",)}[el.type]
                e.media_id = check_media(el.media_id, kind)
            db.add(e)
    c.updated_at = datetime.now(timezone.utc)
    s.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.expire_all()
    return read_chapter(chapter_id, edit=True, db=db, me=me)


@router.post("/chapters/{chapter_id}/publish")
def publish_chapter(chapter_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chapter(db, chapter_id)
    s = db.get(Story, c.story_id)
    if not _is_owner(me, s):
        raise HTTPException(403, "Ini bukan ceritamu")
    if not c.scenes:
        raise HTTPException(400, "Bab masih kosong, tambahkan minimal satu adegan")
    c.status = "terbit"
    c.published_at = c.published_at or datetime.now(timezone.utc)
    if s.status == "draf":
        s.status = "terbit"
        s.published_at = s.published_at or datetime.now(timezone.utc)
    db.commit()
    return {"ok": True, "story_status": s.status}


@router.post("/chapters/{chapter_id}/unpublish")
def unpublish_chapter(chapter_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chapter(db, chapter_id)
    s = db.get(Story, c.story_id)
    if not _is_owner(me, s):
        raise HTTPException(403, "Ini bukan ceritamu")
    c.status = "draf"
    db.commit()
    return {"ok": True}


@router.delete("/chapters/{chapter_id}")
def delete_chapter(chapter_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _chapter(db, chapter_id)
    s = db.scalar(select(Story).options(selectinload(Story.chapters)).where(Story.id == c.story_id))
    if not _is_owner(me, s):
        raise HTTPException(403, "Ini bukan ceritamu")
    if len(s.chapters) <= 1:
        raise HTTPException(400, "Cerita minimal punya satu bab")
    db.delete(c)
    db.flush()
    for i, ch in enumerate(sorted((x for x in s.chapters if x.id != c.id), key=lambda x: x.number), start=1):
        ch.number = i
    db.commit()
    return {"ok": True}


# ---------------------------------------------------------------- komentar
def comment_out(cm: Comment) -> dict:
    return {"id": str(cm.id), "body": cm.body, "parent_id": str(cm.parent_id) if cm.parent_id else None,
            "user": user_brief(cm.user), "created_at": cm.created_at.isoformat()}


@router.get("/chapters/{chapter_id}/comments")
def list_comments(chapter_id: str, db: Session = Depends(get_db)):
    rows = db.scalars(select(Comment).options(selectinload(Comment.user).selectinload(User.avatar))
                      .where(Comment.chapter_id == parse_uuid(chapter_id), Comment.status == "tampil")
                      .order_by(Comment.created_at.desc()).limit(200)).all()
    return [comment_out(cm) for cm in rows]


class CommentIn(BaseModel):
    body: str
    parent_id: str | None = None


@router.post("/chapters/{chapter_id}/comments")
def add_comment(chapter_id: str, body: CommentIn, me: User = Depends(current_user), db: Session = Depends(get_db)):
    c = db.get(Chapter, parse_uuid(chapter_id))
    if c is None or c.status != "terbit":
        raise HTTPException(404, "Bab tidak ditemukan")
    text = body.body.strip()
    if not 1 <= len(text) <= 1000:
        raise HTTPException(400, "Komentar 1–1000 karakter")
    cm = Comment(chapter_id=c.id, user_id=me.id, body=text,
                 parent_id=parse_uuid(body.parent_id) if body.parent_id else None)
    db.add(cm)
    s = db.get(Story, c.story_id)
    s.comment_count += 1
    db.commit()
    db.refresh(cm)
    return comment_out(cm)


@router.delete("/comments/{comment_id}")
def delete_comment(comment_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    cm = db.get(Comment, parse_uuid(comment_id))
    if cm is None:
        raise HTTPException(404, "Komentar tidak ditemukan")
    if cm.user_id != me.id and me.role != "admin":
        raise HTTPException(403, "Bukan komentarmu")
    cm.status = "disembunyikan"
    ch = db.get(Chapter, cm.chapter_id)
    s = db.get(Story, ch.story_id)
    s.comment_count = max(0, s.comment_count - 1)
    db.commit()
    return {"ok": True}
