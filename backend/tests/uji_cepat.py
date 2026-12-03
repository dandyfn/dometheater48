"""Uji cepat backend dometheater48.

Tujuan    : memastikan alur utama backend masih berjalan setelah kode diubah.
Cara kerja: membuat database SQLite SEMENTARA dan folder file sementara, mengisi data awal dan
            data contoh, lalu memanggil API persis seperti yang dilakukan website. Email TIDAK
            dikirim; isinya ditangkap supaya bisa diperiksa.
Hasil     : tulisan "SEMUA UJI LULUS" jika aman. Jika ada yang rusak, muncul tulisan GAGAL
            beserta langkah yang gagal dan jawaban server.
Database MySQL-mu, folder storage_data, dan dev_emails.log TIDAK disentuh sama sekali.

Cara menjalankan (di folder backend, virtual environment aktif):
    pip install httpx          <- sekali saja, dipakai oleh TestClient
    python -m tests.uji_cepat
"""
import io
import os
import shutil
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

# 1) Arahkan aplikasi ke database & folder sementara SEBELUM modul app di-import.
#    Environment variable lebih kuat daripada isi backend/.env, jadi .env-mu tidak dipakai di sini.
TMP = tempfile.mkdtemp(prefix="dt48_uji_")
os.environ.update({
    "DATABASE_URL": f"sqlite:///{Path(TMP, 'uji.db').as_posix()}",
    "LOCAL_STORAGE_DIR": str(Path(TMP, "storage")),
    "STORAGE_BACKEND": "local",
    "QUEUE_BACKEND": "inline",
    "SMTP_HOST": "",
    "ADMIN_USERNAME": "admin",
    "ADMIN_PASSWORD": "admin12345",
    "ADMIN_EMAIL": "admin@contoh.id",
})

try:
    from fastapi.testclient import TestClient
except (ImportError, RuntimeError):
    print("Paket httpx belum terpasang. Jalankan dulu:  pip install httpx")
    sys.exit(1)

from PIL import Image  # noqa: E402

from app import mail, seed  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.jobs import cleanup, cycle_length, pair_indices  # noqa: E402
from app.main import app  # noqa: E402
from app.migrations import ensure_schema  # noqa: E402
from app.models import User  # noqa: E402

# 2) Tangkap email: tidak ada yang benar-benar dikirim.
SENT: list[dict] = []


def _fake_send(to, subject, body, html=None, images=None):
    SENT.append({"to": to, "subject": subject, "body": body, "html": html or "", "images": images or []})


mail.send_email = _fake_send

STEP = {"name": "persiapan", "n": 0}


def langkah(name: str) -> None:
    STEP["name"] = name
    STEP["n"] += 1
    print(f"  {STEP['n']:>2}. {name}")


def ok(r, code: int = 200):
    assert r.status_code == code, f"{r.request.method} {r.request.url.path} -> {r.status_code} (harusnya {code}): {r.text[:300]}"
    return r.json() if r.content else None


def png(transparan: bool) -> bytes:
    im = Image.new("RGBA" if transparan else "RGB", (300, 300), (225, 29, 72, 0) if transparan else (225, 29, 72))
    if transparan:
        im.paste((225, 29, 72, 255), (60, 60, 240, 240))
    out = io.BytesIO()
    im.save(out, "PNG")
    return out.getvalue()


def token_dari_email(email: dict) -> str:
    return email["body"].split("token=", 1)[1].split()[0]


def main() -> None:
    print("Uji cepat dometheater48 (database sementara:", TMP, ")")
    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)
    db = SessionLocal()
    seed.seed_base(db)
    seed.seed_demo(db)
    db.close()

    with TestClient(app) as c:
        langkah("server hidup")
        assert ok(c.get("/api/health"))["ok"] is True

        langkah("daftar dengan isian salah: setiap kolom dapat pesannya sendiri")
        r = c.post("/api/auth/register", json={"username": "dandy fn!", "email": "baru@contoh.id", "password": "123",
                                               "birth_date": "2020-01-01", "agree": False})
        err = ok(r, 400)["detail"]["errors"]
        assert {"username", "password", "birth_date", "agree"} <= set(err), err

        langkah("daftar dengan benar: akun dibuat, email konfirmasi berisi foto member")
        SENT.clear()
        res = ok(c.post("/api/auth/register", json={"username": "dandy.fn", "email": "dandy@contoh.id",
                                                     "password": "rahasia123", "birth_date": "2000-05-05", "agree": True}))
        assert "token" not in res, "pendaftar baru tidak boleh langsung mendapat token login"
        assert len(SENT) == 1 and "verifikasi-email?token=" in SENT[0]["body"]
        assert len(SENT[0]["images"]) == 1 and "cid:foto-member@dometheater48" in SENT[0]["html"]

        langkah("masuk sebelum konfirmasi email ditolak dengan kode khusus")
        detail = ok(c.post("/api/auth/login", json={"identifier": "dandy.fn", "password": "rahasia123"}), 403)["detail"]
        assert detail["code"] == "EMAIL_BELUM_DIKONFIRMASI"

        langkah("klik tautan konfirmasi; tautan yang sama tidak bisa dipakai dua kali")
        tok = token_dari_email(SENT[0])
        ok(c.post("/api/auth/verify-email", json={"token": tok}))
        ok(c.post("/api/auth/verify-email", json={"token": tok}), 400)

        langkah("masuk setelah konfirmasi")
        H = {"Authorization": "Bearer " + ok(c.post("/api/auth/login",
                                                     json={"identifier": "dandy.fn", "password": "rahasia123"}))["token"]}
        assert ok(c.get("/api/auth/me", headers=H))["email_verified"] is True
        assert ok(c.get("/api/users/check-username?u=admin"))["ok"] is False

        langkah("buat cerita: Bab 1 otomatis dibuat")
        genres = ok(c.get("/api/genres"))
        sid = ok(c.post("/api/stories", json={"title": "Cerita Uji", "genre_id": genres[0]["id"], "tags": ["#teater"]},
                        headers=H))["id"]
        chid = ok(c.get(f"/api/stories/{sid}", headers=H))["chapters"][0]["id"]

        langkah("unggah latar dan stiker; stiker tanpa latar transparan ditolak")
        lat = ok(c.post("/api/media", data={"kind": "latar"}, files={"file": ("l.png", png(False), "image/png")}, headers=H))
        assert ok(c.get(f"/api/media/{lat['id']}", headers=H))["status"] == "siap"
        bad = ok(c.post("/api/media", data={"kind": "stiker"}, files={"file": ("b.png", png(False), "image/png")}, headers=H))
        assert ok(c.get(f"/api/media/{bad['id']}", headers=H))["status"] == "gagal"
        stk = ok(c.post("/api/media", data={"kind": "stiker"}, files={"file": ("s.png", png(True), "image/png")}, headers=H))
        assert ok(c.get(f"/api/media/{stk['id']}", headers=H))["status"] == "siap"
        mine = ok(c.post("/api/stickers/mine", json={"media_id": stk["id"], "name": "Lightstick"}, headers=H))
        ok(c.post("/api/media", data={"kind": "foto_member"}, files={"file": ("f.png", png(True), "image/png")},
                  headers=H), 403)

        langkah("simpan isi bab (2 adegan, teks + stiker) lalu terbitkan")
        bgs = ok(c.get("/api/backgrounds"))
        saved = ok(c.put(f"/api/chapters/{chid}", headers=H, json={"title": "Bab 1: Awal", "scenes": [
            {"background_type": "bawaan", "background_id": bgs[0]["id"], "dim_percent": 20, "elements": [
                {"type": "teks", "x": 30, "y": 20, "rotation": 350, "opacity": 80, "text": "Halo",
                 "style": {"box": "putih", "size": 24, "jahat": 1}},
                {"type": "stiker", "x": 70, "y": 70, "rotation": 15, "flip_x": True, "sticker_id": mine["id"]}]},
            {"background_type": "unggahan", "background_media_id": lat["id"], "elements": []}]}))
        assert len(saved["scenes"]) == 2
        assert "jahat" not in saved["scenes"][0]["elements"][0]["style"], "style asing harus dibuang"
        ok(c.post(f"/api/chapters/{chid}/publish", headers=H))
        assert ok(c.get(f"/api/stories/{sid}", headers=H))["status"] == "terbit"

        langkah("tamu membaca; suka, bagikan, komentar, laporkan")
        before = ok(c.get(f"/api/stories/{sid}"))["read_count"]
        ok(c.get(f"/api/chapters/{chid}"))
        assert ok(c.get(f"/api/stories/{sid}"))["read_count"] == before + 1
        assert ok(c.post(f"/api/stories/{sid}/like", headers=H))["like_count"] == 1
        ok(c.post(f"/api/stories/{sid}/share", json={"channel": "whatsapp"}))
        ok(c.post(f"/api/chapters/{chid}/comments", json={"body": "Keren!"}, headers=H))
        reasons = ok(c.get("/api/report-reasons"))
        ok(c.post(f"/api/stories/{sid}/report", json={"reason": reasons[0]}, headers=H))

        langkah("aturan akun: ganti nama pengguna 1x per 30 hari, sandi lama wajib benar")
        ok(c.patch("/api/me/account", json={"username": "dandy48"}, headers=H))
        assert ok(c.patch("/api/me/account", json={"username": "dandy49"}, headers=H), 400)["detail"]["field"] == "username"
        r = c.post("/api/me/password", json={"current": "salah", "new": "rahasia456"}, headers=H)
        assert ok(r, 400)["detail"]["field"] == "current"

        langkah("admin: masuk tanpa konfirmasi email, statistik, moderasi laporan")
        A = {"Authorization": "Bearer " + ok(c.post("/api/auth/login",
                                                     json={"identifier": "admin", "password": "admin12345"}))["token"]}
        assert ok(c.get("/api/admin/stats", headers=A))["pending_reports"] >= 1
        reps = ok(c.get("/api/admin/reports", headers=A))
        ok(c.post("/api/admin/reports/action", json={"ids": reps[0]["ids"], "action": "abaikan"}, headers=A))
        ok(c.get("/api/admin/stats", headers=H), 403)

        langkah("admin: giliran foto beranda (2/minggu) dan foto email (1/minggu)")
        home = ok(c.get("/api/admin/member-photos?slot=beranda", headers=A))
        assert home["per_week"] == 2 and len(ok(c.get("/api/home/member-photos"))) == 2
        mail_slot = ok(c.get("/api/admin/member-photos?slot=email", headers=A))
        assert mail_slot["per_week"] == 1 and len(mail_slot["items"]) >= 2
        first = mail_slot["schedule"][0]["names"]
        nxt = ok(c.post("/api/admin/member-photos/next?slot=email", headers=A))
        assert nxt["schedule"][0]["names"] != first, "giliran foto email harus maju"
        SENT.clear()
        ok(c.post("/api/admin/email-test", headers=A))
        assert SENT and SENT[0]["to"] == "admin@contoh.id" and len(SENT[0]["images"]) == 1

        langkah("rumus putaran foto")
        assert cycle_length(6, 2) == 3 and cycle_length(5, 2) == 5 and cycle_length(4, 1) == 4
        assert pair_indices(5, 2) == [4, 0]

        langkah("bersih-bersih harian menghapus akun yang 7 hari tidak dikonfirmasi")
        db = SessionLocal()
        db.add(User(username="lupa.konfirmasi", display_name="x", email="lupa@contoh.id", password_hash="x",
                    created_at=datetime.now(timezone.utc) - timedelta(days=8)))
        db.commit()
        db.close()
        assert cleanup()["unconfirmed_users"] >= 1

        langkah("migrasi kolom aman dijalankan berulang kali")
        assert ensure_schema(engine) == []

    print(f"\nSEMUA UJI LULUS ({STEP['n']} langkah).")


if __name__ == "__main__":
    try:
        main()
    except AssertionError as e:
        print(f"\nGAGAL di langkah {STEP['n']} ({STEP['name']}):\n  {e}")
        sys.exit(1)
    finally:
        engine.dispose()
        shutil.rmtree(TMP, ignore_errors=True)
