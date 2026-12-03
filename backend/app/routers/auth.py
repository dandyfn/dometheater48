"""Daftar, masuk (email / Google), verifikasi email, lupa kata sandi."""
import re
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..deps import current_user
from ..mail import send_account_email
from ..models import AccountToken, User
from ..security import create_access_token, hash_password, hash_token, new_one_time_token, verify_password
from ..serializers import user_me

router = APIRouter(prefix="/api/auth", tags=["auth"])

USERNAME_ALLOWED = set("abcdefghijklmnopqrstuvwxyz0123456789._")
RESERVED = {"admin", "jkt48", "dometheater48", "api", "masuk", "daftar"}


def field_error(field: str, message: str, status: int = 400, errors: dict | None = None) -> HTTPException:
    """Error yang menyebut kolom mana yang salah, supaya frontend bisa menampilkannya tepat di bawah kolom itu."""
    return HTTPException(status, {"field": field, "message": message, "errors": errors or {field: message}})


def validate_username(db: Session, username: str, exclude_id=None) -> str | None:
    """Kembalikan alasan spesifik kenapa nama pengguna ditolak, atau None jika boleh dipakai."""
    if not username:
        return "Isi nama pengguna."
    problems = []
    if any(ch.isspace() for ch in username):
        problems.append("tidak boleh ada spasi (ganti dengan titik atau garis bawah, misalnya dandy.fn)")
    bad = sorted({ch for ch in username if ch not in USERNAME_ALLOWED and not ch.isspace()})
    if bad:
        problems.append("karakter " + " ".join(f'"{c}"' for c in bad) + " tidak boleh dipakai")
    if len(username) < 3:
        problems.append(f"terlalu pendek: minimal 3 karakter (sekarang {len(username)})")
    if len(username) > 20:
        problems.append(f"terlalu panjang: maksimal 20 karakter (sekarang {len(username)})")
    if problems:
        text = "; ".join(problems)
        return f"{text[0].upper()}{text[1:]}. Yang boleh: huruf a–z, angka 0–9, titik (.), dan garis bawah (_)."
    if username in RESERVED:
        return "Nama ini dicadangkan sistem, pilih nama lain."
    existing = db.scalar(select(User).where(func.lower(User.username) == username))
    if existing is not None and existing.id != exclude_id:
        return "Sudah dipakai orang lain, coba nama lain."
    return None


def validate_password(pw: str) -> str | None:
    if len(pw) < 8:
        return f"Kata sandi minimal 8 karakter (sekarang {len(pw)})."
    return None


def age_on(birth: date, today: date | None = None) -> int:
    today = today or date.today()
    return today.year - birth.year - ((today.month, today.day) < (birth.month, birth.day))


def issue_token(db: Session, user: User, kind: str, hours: int, new_email: str | None = None) -> str:
    raw, hashed = new_one_time_token()
    db.add(AccountToken(user_id=user.id, type=kind, token_hash=hashed, new_email=new_email,
                        expires_at=datetime.now(timezone.utc) + timedelta(hours=hours)))
    db.commit()
    return raw


def send_verification(db: Session, user: User, new_email: str | None = None) -> None:
    kind = "ganti_email" if new_email else "verifikasi_email"
    raw = issue_token(db, user, kind, 48, new_email)
    link = f"{settings.frontend_url}/verifikasi-email?token={raw}"
    if new_email:
        lines = ["Kamu meminta mengganti email akun dometheater48 ke alamat ini.",
                 "Klik tombol di bawah untuk mengonfirmasi email barumu."]
    else:
        lines = ["Terima kasih sudah mendaftar di dometheater48.",
                 "Klik tombol di bawah untuk mengonfirmasi email kamu, lalu akunmu langsung aktif."]
    send_account_email(db, new_email or user.email, "Konfirmasi email dometheater48", user.display_name, lines,
                       "Konfirmasi email", link,
                       "Tautan berlaku 48 jam. Jika kamu tidak merasa mendaftar, abaikan email ini.")


def auth_response(user: User) -> dict:
    return {"token": create_access_token(str(user.id)), "user": user_me(user)}


class RegisterIn(BaseModel):
    username: str
    email: EmailStr
    password: str
    birth_date: date
    agree: bool


REGISTER_MSG = ("Akun dibuat. Kami sudah mengirim tautan konfirmasi ke {email}. "
                "Buka email itu dan klik tautannya, lalu kamu bisa masuk.")


@router.post("/register")
def register(body: RegisterIn, db: Session = Depends(get_db)):
    """Daftar dengan email: akun dibuat tapi BELUM bisa masuk sebelum email dikonfirmasi.

    Semua kolom diperiksa sekaligus, lalu setiap kesalahan dikirim bersama nama kolomnya.
    """
    username = body.username.strip().lower()
    email = body.email.lower()
    errors: dict[str, str] = {}
    existing = db.scalar(select(User).where(func.lower(User.email) == email))
    if existing is not None and existing.email_verified_at is None and existing.password_hash:
        send_verification(db, existing)  # daftar ulang dengan email yang belum dikonfirmasi = kirim ulang tautan
        return {"ok": True, "email": email, "message": REGISTER_MSG.format(email=email)}
    if (err := validate_username(db, username)):
        errors["username"] = err
    if existing is not None:
        errors["email"] = "Email ini sudah terdaftar. Silakan masuk, atau pakai Lupa kata sandi."
    if (err := validate_password(body.password)):
        errors["password"] = err
    if body.birth_date > date.today():
        errors["birth_date"] = "Tanggal lahir tidak boleh di masa depan."
    elif age_on(body.birth_date) < 13:
        errors["birth_date"] = f"Usia minimal 13 tahun untuk membuat akun (usiamu {age_on(body.birth_date)} tahun)."
    if not body.agree:
        errors["agree"] = "Centang persetujuan Aturan Komunitas untuk melanjutkan."
    if errors:
        first = next(iter(errors))
        raise field_error(first, errors[first], errors=errors)
    user = User(username=username, display_name=username, email=email,
                password_hash=hash_password(body.password), birth_date=body.birth_date)
    db.add(user)
    db.commit()
    send_verification(db, user)
    return {"ok": True, "email": email, "message": REGISTER_MSG.format(email=email)}


class LoginIn(BaseModel):
    identifier: str
    password: str


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    ident = body.identifier.strip().lower()
    user = db.scalar(select(User).where(or_(func.lower(User.email) == ident, func.lower(User.username) == ident)))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(400, "Email/nama pengguna atau kata sandi salah")
    if user.status == "diblokir":
        raise HTTPException(403, "Akun ini diblokir admin")
    if user.email_verified_at is None and user.role != "admin":
        raise HTTPException(403, {"code": "EMAIL_BELUM_DIKONFIRMASI", "email": user.email,
                                  "message": "Email kamu belum dikonfirmasi. Buka email dari dometheater48 "
                                             "dan klik tautan konfirmasinya, lalu masuk lagi."})
    return auth_response(user)


class GoogleIn(BaseModel):
    credential: str


@router.post("/google")
def google_login(body: GoogleIn, db: Session = Depends(get_db)):
    if not settings.google_client_id:
        raise HTTPException(400, "Login Google belum diaktifkan (GOOGLE_CLIENT_ID kosong)")
    from google.auth.transport import requests as grequests
    from google.oauth2 import id_token

    try:
        info = id_token.verify_oauth2_token(body.credential, grequests.Request(), settings.google_client_id)
    except ValueError:
        raise HTTPException(400, "Token Google tidak valid")
    gid, email = info["sub"], info.get("email", "").lower()
    user = db.scalar(select(User).where(User.google_id == gid)) or \
        db.scalar(select(User).where(func.lower(User.email) == email))
    if user is None:
        base = re.sub(r"[^a-z0-9._]", "", email.split("@")[0].lower())[:14] or "pembaca"
        base = base if len(base) >= 3 else base + "48"
        username, i = base, 1
        while validate_username(db, username):
            i += 1
            username = f"{base}{i}"
        user = User(username=username, display_name=info.get("name") or username, email=email,
                    google_id=gid, email_verified_at=datetime.now(timezone.utc))
        db.add(user)
    else:
        user.google_id = user.google_id or gid
        if user.email_verified_at is None and info.get("email_verified"):
            user.email_verified_at = datetime.now(timezone.utc)
    if user.status == "diblokir":
        raise HTTPException(403, "Akun ini diblokir admin")
    db.commit()
    return auth_response(user)


@router.get("/config")
def auth_config():
    return {"google_client_id": settings.google_client_id or None}


@router.get("/me")
def me(user: User = Depends(current_user)):
    return user_me(user)


class TokenIn(BaseModel):
    token: str


def _use_token(db: Session, raw: str, kinds: tuple[str, ...]) -> AccountToken:
    tok = db.scalar(select(AccountToken).where(AccountToken.token_hash == hash_token(raw)))
    if tok is None or tok.type not in kinds or tok.used_at is not None:
        raise HTTPException(400, "Tautan tidak valid atau sudah dipakai")
    exp = tok.expires_at if tok.expires_at.tzinfo else tok.expires_at.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(400, "Tautan sudah kedaluwarsa")
    tok.used_at = datetime.now(timezone.utc)
    return tok


@router.post("/verify-email")
def verify_email(body: TokenIn, db: Session = Depends(get_db)):
    tok = _use_token(db, body.token, ("verifikasi_email", "ganti_email"))
    user = db.get(User, tok.user_id)
    if tok.type == "ganti_email":
        if db.scalar(select(User).where(func.lower(User.email) == tok.new_email, User.id != user.id)):
            raise HTTPException(400, "Email itu sudah dipakai akun lain")
        user.email = tok.new_email
    user.email_verified_at = datetime.now(timezone.utc)
    db.commit()
    return {"ok": True, "email": user.email}


class ResendIn(BaseModel):
    email: EmailStr


@router.post("/resend")
def resend_public(body: ResendIn, db: Session = Depends(get_db)):
    """Kirim ulang tautan konfirmasi tanpa perlu login (untuk akun yang belum dikonfirmasi)."""
    user = db.scalar(select(User).where(func.lower(User.email) == body.email.lower()))
    if user is not None and user.email_verified_at is None:
        send_verification(db, user)
    return {"ok": True}


@router.post("/resend-verification")
def resend_verification(user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.email_verified_at:
        return {"ok": True}
    send_verification(db, user)
    return {"ok": True}


class ForgotIn(BaseModel):
    email: EmailStr


@router.post("/forgot")
def forgot(body: ForgotIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(func.lower(User.email) == body.email.lower()))
    if user is not None:
        raw = issue_token(db, user, "reset_sandi", 2)
        link = f"{settings.frontend_url}/reset-sandi?token={raw}"
        send_account_email(db, user.email, "Atur ulang kata sandi dometheater48", user.display_name,
                           ["Ada permintaan untuk membuat kata sandi baru di akun dometheater48 milikmu."],
                           "Buat kata sandi baru", link,
                           "Tautan berlaku 2 jam. Jika kamu tidak memintanya, abaikan email ini; kata sandimu tetap aman.")
    return {"ok": True}  # selalu ok supaya orang lain tidak bisa menebak email terdaftar


class ResetIn(BaseModel):
    token: str
    password: str


@router.post("/reset")
def reset(body: ResetIn, db: Session = Depends(get_db)):
    if err := validate_password(body.password):
        raise field_error("password", err)
    tok = _use_token(db, body.token, ("reset_sandi",))
    user = db.get(User, tok.user_id)
    user.password_hash = hash_password(body.password)
    db.commit()
    return {"ok": True}
