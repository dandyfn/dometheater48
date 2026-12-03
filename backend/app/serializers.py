"""Mengubah baris database menjadi JSON untuk frontend."""
from .models import Chapter, Media, Scene, SceneElement, Story, User
from .storage import media_url


def media_out(m: Media | None) -> dict | None:
    if m is None:
        return None
    return {"id": str(m.id), "kind": m.kind, "status": m.status, "error": m.error, "url": media_url(m),
            "mime_type": m.mime_type, "width": m.width, "height": m.height}


def user_brief(u: User | None) -> dict | None:
    if u is None:
        return None
    return {"id": str(u.id), "username": u.username, "display_name": u.display_name,
            "avatar_url": media_url(u.avatar)}


def user_me(u: User) -> dict:
    return {**user_brief(u), "email": u.email, "bio": u.bio, "role": u.role, "status": u.status,
            "banner_url": media_url(u.banner), "avatar_media_id": str(u.avatar_media_id) if u.avatar_media_id else None,
            "banner_media_id": str(u.banner_media_id) if u.banner_media_id else None,
            "email_verified": u.email_verified_at is not None, "has_password": bool(u.password_hash),
            "username_changed_at": u.username_changed_at.isoformat() if u.username_changed_at else None,
            "birth_date": u.birth_date.isoformat() if u.birth_date else None}


def story_card(s: Story) -> dict:
    published = [c for c in s.chapters if c.status == "terbit"]
    return {
        "id": str(s.id), "title": s.title, "synopsis": s.synopsis, "status": s.status,
        "is_completed": s.is_completed,
        "genre": {"id": str(s.genre.id), "name": s.genre.name, "color": s.genre.color} if s.genre else None,
        "author": user_brief(s.author), "cover_url": media_url(s.cover), "banner_url": media_url(s.banner),
        "like_count": s.like_count, "comment_count": s.comment_count, "share_count": s.share_count,
        "read_count": s.read_count, "chapter_count": len(published),
        "tags": [t.name for t in s.tags],
        "published_at": s.published_at.isoformat() if s.published_at else None,
        "updated_at": s.updated_at.isoformat() if s.updated_at else None,
    }


def chapter_brief(c: Chapter) -> dict:
    return {"id": str(c.id), "number": c.number, "title": c.title, "status": c.status,
            "published_at": c.published_at.isoformat() if c.published_at else None,
            "updated_at": c.updated_at.isoformat() if c.updated_at else None}


def element_out(e: SceneElement) -> dict:
    sticker = None
    if e.sticker is not None:
        sticker = {"id": str(e.sticker.id), "name": e.sticker.name, "url": media_url(e.sticker.media)}
    return {
        "id": str(e.id), "type": e.type, "layer": e.layer, "x": e.x_percent, "y": e.y_percent,
        "rotation": e.rotation, "flip_x": e.flip_x, "flip_y": e.flip_y, "scale": e.scale_percent,
        "opacity": e.opacity_percent, "text": e.text_content or "", "style": e.style or {},
        "media": media_out(e.media), "sticker": sticker,
    }


def scene_out(s: Scene) -> dict:
    bg = None
    if s.background_type == "bawaan" and s.background is not None:
        bg = {"type": "bawaan", "id": str(s.background.id), "name": s.background.name,
              "css": s.background.css, "url": media_url(s.background.media)}
    elif s.background_type == "unggahan" and s.background_media is not None:
        bg = {"type": "unggahan", "media": media_out(s.background_media), "url": media_url(s.background_media)}
    return {"id": str(s.id), "position": s.position, "background_type": s.background_type,
            "background": bg, "dim_percent": s.dim_percent,
            "elements": [element_out(e) for e in s.elements]}
