"""22 tabel database dometheater48 (lihat dokumen rancangan database).

Nilai pilihan (status, jenis, dll.) disimpan sebagai teks biasa agar mudah dibaca
di phpMyAdmin/DBeaver dan mudah ditambah tanpa mengubah tipe database.
"""
import uuid
from datetime import date, datetime, timezone

from sqlalchemy import (JSON, Boolean, Date, DateTime, ForeignKey, Integer, String, Text,
                        TypeDecorator, UniqueConstraint, Uuid)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class UTCDateTime(TypeDecorator):
    """Waktu selalu disimpan dalam UTC.

    PostgreSQL menyimpan zona waktu, sedangkan MySQL dan SQLite tidak. Kelas ini
    mengubah waktu ke UTC tanpa zona sebelum disimpan (untuk MySQL/SQLite), lalu
    menempelkan kembali zona UTC saat dibaca, sehingga kode lain selalu menerima
    waktu yang jelas zonanya di database mana pun.
    """
    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is not None and value.tzinfo is not None and dialect.name != "postgresql":
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value

    def process_result_value(self, value, dialect):
        if value is not None and value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value


def now() -> datetime:
    return datetime.now(timezone.utc)


def uid() -> uuid.UUID:
    return uuid.uuid4()


# ---------------------------------------------------------------- 1. Akun
class User(Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    username: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(60))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(100), nullable=True)
    google_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)
    birth_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    bio: Mapped[str] = mapped_column(Text, default="")
    avatar_media_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media.id", ondelete="SET NULL", use_alter=True), nullable=True)
    banner_media_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media.id", ondelete="SET NULL", use_alter=True), nullable=True)
    role: Mapped[str] = mapped_column(String(10), default="pengguna")  # pengguna | admin
    status: Mapped[str] = mapped_column(String(10), default="aktif")  # aktif | diblokir
    email_verified_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    username_changed_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now, onupdate=now)

    avatar = relationship("Media", foreign_keys=[avatar_media_id])
    banner = relationship("Media", foreign_keys=[banner_media_id])


class Follow(Base):
    __tablename__ = "follows"
    follower_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    followed_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)


class AccountToken(Base):
    __tablename__ = "account_tokens"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(20))  # verifikasi_email | reset_sandi | ganti_email
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    new_email: Mapped[str | None] = mapped_column(String(254), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime)
    used_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)


# ---------------------------------------------------------------- 2. Cerita
class Genre(Base):
    __tablename__ = "genres"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(40), unique=True)
    slug: Mapped[str] = mapped_column(String(40), unique=True)
    color: Mapped[str] = mapped_column(String(20), default="#E11D48")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)


class Story(Base):
    __tablename__ = "stories"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    author_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    genre_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("genres.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(120))
    synopsis: Mapped[str] = mapped_column(Text, default="")
    cover_media_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media.id", ondelete="SET NULL"), nullable=True)
    banner_media_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(15), default="draf")  # draf | terbit | disembunyikan
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    published_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    like_count: Mapped[int] = mapped_column(Integer, default=0)
    comment_count: Mapped[int] = mapped_column(Integer, default=0)
    share_count: Mapped[int] = mapped_column(Integer, default=0)
    read_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now, onupdate=now)

    author = relationship("User")
    genre = relationship("Genre")
    cover = relationship("Media", foreign_keys=[cover_media_id])
    banner = relationship("Media", foreign_keys=[banner_media_id])
    chapters = relationship("Chapter", back_populates="story", order_by="Chapter.number", cascade="all, delete-orphan")
    tags = relationship("Tag", secondary="story_tags")


class Tag(Base):
    __tablename__ = "tags"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(40), unique=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)


class StoryTag(Base):
    __tablename__ = "story_tags"
    story_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True)
    tag_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True)


class Chapter(Base):
    __tablename__ = "chapters"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    story_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stories.id", ondelete="CASCADE"), index=True)
    number: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(120), default="Bab baru")
    status: Mapped[str] = mapped_column(String(10), default="draf")  # draf | terbit
    published_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now, onupdate=now)

    story = relationship("Story", back_populates="chapters")
    scenes = relationship("Scene", back_populates="chapter", order_by="Scene.position", cascade="all, delete-orphan")


class Scene(Base):
    __tablename__ = "scenes"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    chapter_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("chapters.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    background_type: Mapped[str] = mapped_column(String(10), default="polos")  # bawaan | unggahan | polos
    background_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("backgrounds.id", ondelete="SET NULL"), nullable=True)
    background_media_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media.id", ondelete="SET NULL"), nullable=True)
    dim_percent: Mapped[int] = mapped_column(Integer, default=20)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    chapter = relationship("Chapter", back_populates="scenes")
    background = relationship("Background")
    background_media = relationship("Media", foreign_keys=[background_media_id])
    elements = relationship("SceneElement", back_populates="scene", order_by="SceneElement.layer", cascade="all, delete-orphan")


class SceneElement(Base):
    __tablename__ = "scene_elements"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    scene_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("scenes.id", ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(10))  # teks | gambar | stiker | suara | video
    layer: Mapped[int] = mapped_column(Integer, default=0)
    x_percent: Mapped[float] = mapped_column(default=50)
    y_percent: Mapped[float] = mapped_column(default=50)
    rotation: Mapped[int] = mapped_column(Integer, default=0)
    flip_x: Mapped[bool] = mapped_column(Boolean, default=False)
    flip_y: Mapped[bool] = mapped_column(Boolean, default=False)
    scale_percent: Mapped[int] = mapped_column(Integer, default=100)
    opacity_percent: Mapped[int] = mapped_column(Integer, default=100)
    text_content: Mapped[str | None] = mapped_column(Text, nullable=True)
    media_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media.id", ondelete="SET NULL"), nullable=True)
    sticker_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("stickers.id", ondelete="SET NULL"), nullable=True)
    style: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    scene = relationship("Scene", back_populates="elements")
    media = relationship("Media", foreign_keys=[media_id])
    sticker = relationship("Sticker")


# ---------------------------------------------------------------- 3. Media dan aset
class Media(Base):
    __tablename__ = "media"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    owner_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    # avatar | banner_profil | sampul | banner_cerita | gambar | suara | video | latar | stiker | foto_member | foto_email
    kind: Mapped[str] = mapped_column(String(20))
    original_path: Mapped[str] = mapped_column(String(300))
    processed_path: Mapped[str | None] = mapped_column(String(300), nullable=True)
    mime_type: Mapped[str] = mapped_column(String(100))
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    duration_sec: Mapped[float | None] = mapped_column(nullable=True)
    has_alpha: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(10), default="diunggah")  # diunggah | diproses | siap | gagal
    error: Mapped[str | None] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)


class Background(Base):
    __tablename__ = "backgrounds"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(40))
    media_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("media.id", ondelete="SET NULL"), nullable=True)
    css: Mapped[str | None] = mapped_column(String(400), nullable=True)  # latar bawaan berupa gradasi CSS
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    media = relationship("Media")


class StickerSet(Base):
    __tablename__ = "sticker_sets"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    name: Mapped[str] = mapped_column(String(60))
    owner_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    is_official: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(10), default="aktif")  # aktif | nonaktif
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    stickers = relationship("Sticker", back_populates="set", order_by="Sticker.created_at", cascade="all, delete-orphan")


class Sticker(Base):
    __tablename__ = "stickers"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    set_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sticker_sets.id", ondelete="CASCADE"), index=True)
    media_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("media.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(40))
    review_status: Mapped[str] = mapped_column(String(10), default="menunggu")  # menunggu | disetujui | ditolak
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    set = relationship("StickerSet", back_populates="stickers")
    media = relationship("Media")


class MemberPhoto(Base):
    __tablename__ = "member_photos"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    media_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("media.id", ondelete="CASCADE"))
    member_name: Mapped[str] = mapped_column(String(60))
    # tempat tayang: "beranda" (2 foto/minggu di beranda tamu) atau "email" (1 foto/minggu di email konfirmasi)
    slot: Mapped[str] = mapped_column(String(10), default="beranda", server_default="beranda", index=True)
    queue_position: Mapped[int] = mapped_column(Integer, default=0)
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    media = relationship("Media")


# ---------------------------------------------------------------- 4. Interaksi
class StoryLike(Base):
    __tablename__ = "story_likes"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    story_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)


class Comment(Base):
    __tablename__ = "comments"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    chapter_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("chapters.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    parent_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("comments.id", ondelete="CASCADE"), nullable=True)
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(15), default="tampil")  # tampil | disembunyikan
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    user = relationship("User")


class Share(Base):
    __tablename__ = "shares"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    story_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stories.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    channel: Mapped[str] = mapped_column(String(20), default="salin_tautan")
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)


class ReadingProgress(Base):
    __tablename__ = "reading_progress"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    story_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stories.id", ondelete="CASCADE"), primary_key=True)
    last_chapter_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("chapters.id", ondelete="SET NULL"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now, onupdate=now)


# ---------------------------------------------------------------- 5. Moderasi, peringkat, pengaturan
class Report(Base):
    __tablename__ = "reports"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uid)
    reporter_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    story_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("stories.id", ondelete="CASCADE"), index=True)
    reason: Mapped[str] = mapped_column(String(80))
    note: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(15), default="menunggu")  # menunggu | disembunyikan | diabaikan
    handled_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    handled_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    story = relationship("Story")


class AuthorRanking(Base):
    __tablename__ = "author_rankings"
    period: Mapped[str] = mapped_column(String(20), primary_key=True)  # minggu | bulan | sepanjang_waktu
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    like_total: Mapped[int] = mapped_column(Integer, default=0)
    comment_total: Mapped[int] = mapped_column(Integer, default=0)
    share_total: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[int] = mapped_column(Integer, default=0)
    rank: Mapped[int] = mapped_column(Integer, default=0)
    computed_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)

    user = relationship("User")


class AppSetting(Base):
    __tablename__ = "app_settings"
    key: Mapped[str] = mapped_column(String(60), primary_key=True)
    value: Mapped[dict] = mapped_column(JSON, default=dict)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now, onupdate=now)


__all__ = [n for n in dir() if n[0].isupper()]
_ = UniqueConstraint  # dipakai jika nanti butuh unique gabungan
