"""Genre, latar bawaan, stiker, foto member beranda, peringkat penulis."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import current_user, optional_user, parse_uuid
from ..jobs import current_photos
from ..models import AuthorRanking, Background, Follow, Genre, Media, Sticker, StickerSet, Story, User
from ..serializers import user_brief
from ..storage import media_url

router = APIRouter(prefix="/api", tags=["assets"])


def genre_out(g: Genre, count: int | None = None) -> dict:
    out = {"id": str(g.id), "name": g.name, "slug": g.slug, "color": g.color, "sort_order": g.sort_order}
    if count is not None:
        out["story_count"] = count
    return out


@router.get("/genres")
def genres(db: Session = Depends(get_db)):
    return [genre_out(g) for g in db.scalars(select(Genre).order_by(Genre.sort_order, Genre.name)).all()]


@router.get("/backgrounds")
def backgrounds(db: Session = Depends(get_db)):
    rows = db.scalars(select(Background).options(selectinload(Background.media))
                      .where(Background.is_active.is_(True)).order_by(Background.sort_order)).all()
    return [{"id": str(b.id), "name": b.name, "css": b.css, "url": media_url(b.media)} for b in rows]


def sticker_out(st: Sticker) -> dict:
    return {"id": str(st.id), "name": st.name, "url": media_url(st.media), "review_status": st.review_status,
            "media_status": st.media.status if st.media else None, "media_error": st.media.error if st.media else None}


def _my_set(db: Session, me: User) -> StickerSet:
    s = db.scalar(select(StickerSet).where(StickerSet.owner_id == me.id, StickerSet.is_official.is_(False)))
    if s is None:
        s = StickerSet(name="Stikerku", owner_id=me.id, is_official=False)
        db.add(s)
        db.commit()
    return s


@router.get("/sticker-sets")
def sticker_sets(db: Session = Depends(get_db), me: User | None = Depends(optional_user)):
    load = selectinload(StickerSet.stickers).selectinload(Sticker.media)
    official = db.scalars(select(StickerSet).options(load)
                          .where(StickerSet.is_official.is_(True), StickerSet.status == "aktif")).all()
    out = [{"id": str(s.id), "name": s.name, "official": True,
            "stickers": [sticker_out(st) for st in s.stickers
                         if st.review_status == "disetujui" and media_url(st.media)]} for s in official]
    if me:
        mine = db.scalar(select(StickerSet).options(load)
                         .where(StickerSet.owner_id == me.id, StickerSet.is_official.is_(False)))
        out.append({"id": str(mine.id) if mine else None, "name": "Stikerku", "official": False,
                    "stickers": [sticker_out(st) for st in (mine.stickers if mine else [])]})
    return out


class MyStickerIn(BaseModel):
    media_id: str
    name: str = "Stiker"


@router.post("/stickers/mine")
def add_my_sticker(body: MyStickerIn, me: User = Depends(current_user), db: Session = Depends(get_db)):
    m = db.get(Media, parse_uuid(body.media_id))
    if m is None or m.owner_id != me.id or m.kind != "stiker":
        raise HTTPException(400, "File stiker tidak valid")
    s = _my_set(db, me)
    st = Sticker(set_id=s.id, media_id=m.id, name=body.name.strip()[:40] or "Stiker", review_status="menunggu")
    db.add(st)
    db.commit()
    db.refresh(st)
    return sticker_out(st)


@router.delete("/stickers/mine/{sticker_id}")
def delete_my_sticker(sticker_id: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    st = db.get(Sticker, parse_uuid(sticker_id))
    if st is None or st.set.owner_id != me.id:
        raise HTTPException(404, "Stiker tidak ditemukan")
    db.delete(st)
    db.commit()
    return {"ok": True}


@router.get("/home/member-photos")
def member_photos(db: Session = Depends(get_db)):
    shown = current_photos(db, "beranda")
    return [{"id": str(p.id), "member_name": p.member_name, "url": media_url(p.media)} for p in shown]


@router.get("/rankings")
def rankings(period: str = "bulan", db: Session = Depends(get_db), me: User | None = Depends(optional_user)):
    if period not in ("minggu", "bulan", "sepanjang_waktu"):
        raise HTTPException(400, "Periode tidak dikenal")
    rows = db.scalars(select(AuthorRanking).options(selectinload(AuthorRanking.user).selectinload(User.avatar))
                      .where(AuthorRanking.period == period).order_by(AuthorRanking.rank).limit(10)).all()
    following = set()
    if me:
        following = set(db.scalars(select(Follow.followed_id).where(Follow.follower_id == me.id)).all())
    story_counts = {}
    for r in rows:
        story_counts[r.user_id] = len(db.scalars(select(Story.id).where(Story.author_id == r.user_id,
                                                                        Story.status == "terbit")).all())
    computed = rows[0].computed_at.isoformat() if rows else None
    return {"computed_at": computed, "items": [
        {"rank": r.rank, "user": user_brief(r.user), "like": r.like_total, "comment": r.comment_total,
         "share": r.share_total, "score": r.score, "stories": story_counts[r.user_id],
         "is_following": r.user_id in following, "is_me": bool(me and me.id == r.user_id)} for r in rows]}
