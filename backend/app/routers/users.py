"""Profil penulis, edit profil, ikuti penulis."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import current_user, optional_user, parse_uuid
from ..models import Follow, Media, Story, StoryLike, User
from ..security import hash_password, verify_password
from ..serializers import story_card, user_brief, user_me
from ..storage import media_url
from .auth import field_error, send_verification, validate_password, validate_username

router = APIRouter(prefix="/api", tags=["users"])

STORY_LOAD = (selectinload(Story.author).selectinload(User.avatar), selectinload(Story.genre),
              selectinload(Story.cover), selectinload(Story.banner), selectinload(Story.chapters),
              selectinload(Story.tags))


@router.get("/users/check-username")
def check_username(u: str, db: Session = Depends(get_db), me: User | None = Depends(optional_user)):
    username = u.strip().lower()
    err = validate_username(db, username, exclude_id=me.id if me else None)
    return {"ok": err is None, "message": err or f"Tersedia: dometheater48.id/@{username}"}


def _own_media(db: Session, user: User, media_id: str | None, kinds: tuple[str, ...]):
    if not media_id:
        return None
    m = db.get(Media, parse_uuid(media_id))
    if m is None or m.owner_id != user.id or m.kind not in kinds:
        raise HTTPException(400, "File tidak valid")
    return m.id


class ProfileIn(BaseModel):
    display_name: str | None = None
    bio: str | None = None
    avatar_media_id: str | None = None
    banner_media_id: str | None = None
    clear_avatar: bool = False
    clear_banner: bool = False


@router.patch("/me/profile")
def update_profile(body: ProfileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.display_name is not None:
        name = body.display_name.strip()
        if not 1 <= len(name) <= 60:
            raise field_error("display_name", "Nama tampilan wajib diisi, maksimal 60 karakter.")
        user.display_name = name
    if body.bio is not None:
        user.bio = body.bio.strip()[:500]
    if body.avatar_media_id:
        user.avatar_media_id = _own_media(db, user, body.avatar_media_id, ("avatar",))
    if body.banner_media_id:
        user.banner_media_id = _own_media(db, user, body.banner_media_id, ("banner_profil",))
    if body.clear_avatar:
        user.avatar_media_id = None
    if body.clear_banner:
        user.banner_media_id = None
    db.commit()
    db.refresh(user)
    return user_me(user)


class AccountIn(BaseModel):
    username: str | None = None
    email: EmailStr | None = None


@router.patch("/me/account")
def update_account(body: AccountIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    msg = []
    if body.username and body.username.strip().lower() != user.username:
        username = body.username.strip().lower()
        if user.username_changed_at:
            last = user.username_changed_at if user.username_changed_at.tzinfo else user.username_changed_at.replace(tzinfo=timezone.utc)
            if datetime.now(timezone.utc) - last < timedelta(days=30):
                boleh = (last + timedelta(days=30)).astimezone(timezone(timedelta(hours=7)))
                raise field_error("username", "Nama pengguna hanya bisa diganti 1 kali tiap 30 hari. "
                                              f"Kamu bisa menggantinya lagi mulai {boleh:%d-%m-%Y}.")
        if err := validate_username(db, username, exclude_id=user.id):
            raise field_error("username", err)
        user.username = username
        user.username_changed_at = datetime.now(timezone.utc)
        msg.append("Nama pengguna diganti")
    if body.email and body.email.lower() != user.email:
        email = body.email.lower()
        if db.scalar(select(User).where(func.lower(User.email) == email)):
            raise field_error("email", "Email ini sudah dipakai akun lain.")
        send_verification(db, user, new_email=email)
        msg.append("Cek email baru untuk verifikasi")
    db.commit()
    db.refresh(user)
    return {"user": user_me(user), "message": ". ".join(msg) or "Tidak ada perubahan"}


class PasswordIn(BaseModel):
    current: str | None = None
    new: str


@router.post("/me/password")
def change_password(body: PasswordIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.password_hash and not verify_password(body.current or "", user.password_hash):
        raise field_error("current", "Kata sandi saat ini salah.")
    if err := validate_password(body.new):
        raise field_error("new", err)
    user.password_hash = hash_password(body.new)
    db.commit()
    return {"ok": True}


def _get_user(db: Session, username: str) -> User:
    u = db.scalar(select(User).options(selectinload(User.avatar), selectinload(User.banner))
                  .where(func.lower(User.username) == username.lower()))
    if u is None:
        raise HTTPException(404, "Pengguna tidak ditemukan")
    return u


@router.get("/users/{username}")
def profile(username: str, db: Session = Depends(get_db), me: User | None = Depends(optional_user)):
    u = _get_user(db, username)
    stories = db.scalars(select(Story).where(Story.author_id == u.id, Story.status == "terbit")).all()
    followers = db.scalar(select(func.count()).select_from(Follow).where(Follow.followed_id == u.id))
    following = db.scalar(select(func.count()).select_from(Follow).where(Follow.follower_id == u.id))
    is_following = bool(me and db.get(Follow, (me.id, u.id)))
    return {**user_brief(u), "bio": u.bio, "banner_url": media_url(u.banner), "role": u.role,
            "joined": u.created_at.isoformat(), "story_count": len(stories),
            "read_total": sum(s.read_count for s in stories), "followers": followers,
            "following": following, "is_following": is_following, "is_me": bool(me and me.id == u.id)}


@router.get("/users/{username}/stories")
def profile_stories(username: str, tab: str = "cerita", db: Session = Depends(get_db),
                    me: User | None = Depends(optional_user)):
    u = _get_user(db, username)
    q = select(Story).options(*STORY_LOAD)
    if tab == "draf":
        if not me or me.id != u.id:
            raise HTTPException(403, "Draf hanya bisa dilihat pemiliknya")
        q = q.where(Story.author_id == u.id, Story.status != "terbit")
    elif tab == "disukai":
        q = q.join(StoryLike, StoryLike.story_id == Story.id).where(StoryLike.user_id == u.id,
                                                                     Story.status == "terbit")
    else:
        q = q.where(Story.author_id == u.id, Story.status == "terbit")
    return [story_card(s) for s in db.scalars(q.order_by(Story.updated_at.desc())).all()]


@router.post("/users/{username}/follow")
def follow(username: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    u = _get_user(db, username)
    if u.id == me.id:
        raise HTTPException(400, "Tidak bisa mengikuti diri sendiri")
    if not db.get(Follow, (me.id, u.id)):
        db.add(Follow(follower_id=me.id, followed_id=u.id))
        db.commit()
    return {"following": True}


@router.delete("/users/{username}/follow")
def unfollow(username: str, me: User = Depends(current_user), db: Session = Depends(get_db)):
    u = _get_user(db, username)
    f = db.get(Follow, (me.id, u.id))
    if f:
        db.delete(f)
        db.commit()
    return {"following": False}


@router.get("/me/following")
def my_following(me: User = Depends(current_user), db: Session = Depends(get_db)):
    ids = db.scalars(select(Follow.followed_id).where(Follow.follower_id == me.id)).all()
    return [str(i) for i in ids]
