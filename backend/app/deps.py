"""Dependensi FastAPI: pengguna yang sedang login dan pengecekan admin."""
import uuid

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from .db import get_db
from .models import User
from .security import decode_access_token


def _user_from_header(authorization: str | None, db: Session) -> User | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    sub = decode_access_token(authorization.split(" ", 1)[1])
    if not sub:
        return None
    try:
        user = db.get(User, uuid.UUID(sub))
    except ValueError:
        return None
    if user is None or user.status == "diblokir":
        return None
    return user


def optional_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> User | None:
    return _user_from_header(authorization, db)


def current_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> User:
    user = _user_from_header(authorization, db)
    if user is None:
        raise HTTPException(401, "Silakan masuk terlebih dahulu")
    return user


def admin_user(user: User = Depends(current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Khusus admin")
    return user


def parse_uuid(value: str) -> uuid.UUID:
    try:
        return uuid.UUID(str(value))
    except ValueError:
        raise HTTPException(404, "Data tidak ditemukan")
