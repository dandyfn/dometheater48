"""Membuat semua tabel dan mengisi data awal.

    python -m app.seed          -> tabel + genre + latar bawaan + stiker resmi + akun admin
    python -m app.seed --demo   -> ditambah penulis, cerita, komentar contoh, dan foto member contoh
    python -m app.seed --perbarui-contoh -> perbarui isi bab contoh supaya sesuai ceritanya
"""
import io
import random
import sys
from datetime import date, datetime, timedelta, timezone

from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import func, select

from . import models  # noqa: F401
from .config import settings
from .db import Base, SessionLocal, engine
from .jobs import compute_rankings
from .migrations import ensure_schema
from .models import (Background, Chapter, Comment, Genre, Media, MemberPhoto, Scene, SceneElement, Share,
                     Sticker, StickerSet, Story, StoryLike, Tag, User)
from .security import hash_password
from .storage import get_storage

GENRES = [("Horor", "#7C3AED"), ("Drama", "#E11D48"), ("Komedi", "#F59E0B"), ("Romance", "#DB2777"), ("Fiksi", "#0EA5E9")]
BACKGROUNDS = [
    ("Teater", "radial-gradient(ellipse at 50% 0%,rgba(255,220,160,0.55),transparent 55%),linear-gradient(#2A0A14,#5B0F24 60%,#1C0710)"),
    ("Ponsel", "linear-gradient(160deg,#0F172A,#1E3A5F)"),
    ("Hujan", "repeating-linear-gradient(100deg,rgba(255,255,255,0.08) 0 2px,transparent 2px 18px),linear-gradient(#334155,#1E293B)"),
    ("Senja", "linear-gradient(#FDBA74,#FB7185 50%,#7C3AED)"),
    ("Gelap", "linear-gradient(#000000,#140008)"),
    ("Krem", "#FFFBF5"),
]
STICKERS = ["Senang", "Kaget", "Sedih", "Marah", "Malu", "Takut", "Hore", "Ngantuk"]


def font(size: int):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # Pillow lama
        return ImageFont.load_default()


def save_generated(db, img: Image.Image, kind: str, owner_id=None) -> Media:
    """Simpan gambar buatan seed langsung sebagai media yang sudah siap."""
    m = Media(owner_id=owner_id, kind=kind, original_path="seed", mime_type="image/webp", status="siap")
    db.add(m)
    db.flush()
    out = io.BytesIO()
    img.save(out, "WEBP", quality=88)
    path = f"{kind.replace('_', '-')}/{m.id}.webp"
    get_storage().save("media", path, out.getvalue(), "image/webp")
    m.processed_path, m.size_bytes = path, len(out.getvalue())
    m.width, m.height, m.has_alpha = img.width, img.height, img.mode == "RGBA"
    return m


def sticker_image(label: str, hue: tuple[int, int, int]) -> Image.Image:
    img = Image.new("RGBA", (360, 360), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((20, 30, 340, 330), fill=(255, 255, 255, 255))
    d.ellipse((34, 44, 326, 316), fill=hue + (255,))
    d.ellipse((90, 90, 170, 150), fill=(255, 255, 255, 90))
    f = font(54)
    w = d.textlength(label, font=f)
    d.text(((360 - w) / 2, 150), label, font=f, fill=(255, 255, 255, 255), stroke_width=4, stroke_fill=(127, 18, 56, 255))
    return img


def gradient(w: int, h: int, top: tuple, bottom: tuple) -> Image.Image:
    img = Image.new("RGB", (w, h), top)
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return img


def cover_image(title: str, top: tuple, bottom: tuple) -> Image.Image:
    img = gradient(512, 800, top, bottom)
    d = ImageDraw.Draw(img)
    f = font(46)
    words, lines, line = title.split(), [], ""
    for wd in words:
        if d.textlength((line + " " + wd).strip(), font=f) > 430:
            lines.append(line)
            line = wd
        else:
            line = (line + " " + wd).strip()
    lines.append(line)
    y = 90
    for ln in lines:
        d.text((40, y), ln, font=f, fill=(255, 240, 245))
        y += 58
    d.text((40, 720), "dometheater48", font=font(28), fill=(255, 200, 215))
    return img


def silhouette(label: str, color: tuple) -> Image.Image:
    img = Image.new("RGBA", (600, 1200), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((180, 60, 420, 300), fill=color + (255,))
    d.rounded_rectangle((80, 300, 520, 1200), radius=220, fill=color + (255,))
    f = font(40)
    w = d.textlength(label, font=f)
    d.text(((600 - w) / 2, 700), label, font=f, fill=(255, 255, 255, 255))
    return img


def seed_base(db) -> None:
    if not db.scalar(select(Genre)):
        for i, (n, c) in enumerate(GENRES):
            db.add(Genre(name=n, slug=n.lower(), color=c, sort_order=i))
    if not db.scalar(select(Background)):
        for i, (n, css) in enumerate(BACKGROUNDS):
            db.add(Background(name=n, css=css, sort_order=i))
    if not db.scalar(select(StickerSet).where(StickerSet.is_official.is_(True))):
        s = StickerSet(name="Ekspresi", is_official=True)
        db.add(s)
        db.flush()
        palette = [(251, 113, 153), (245, 158, 11), (59, 130, 246), (225, 29, 72), (236, 72, 153), (124, 58, 237),
                   (34, 197, 94), (100, 116, 139)]
        for name, hue in zip(STICKERS, palette):
            m = save_generated(db, sticker_image(name, hue), "stiker")
            db.add(Sticker(set_id=s.id, media_id=m.id, name=name, review_status="disetujui"))
    if not db.scalar(select(User).where(User.role == "admin")):
        db.add(User(username=settings.admin_username, display_name="Admin dometheater48", email=settings.admin_email,
                    password_hash=hash_password(settings.admin_password), role="admin",
                    email_verified_at=datetime.now(timezone.utc)))
    db.commit()


DEMO_AUTHORS = [("rindu.oshi", "Rindu Oshi"), ("malam.jumat48", "Malam Jumat"), ("ketawa.dulu", "Ketawa Dulu"),
                ("senja.biru", "Senja Biru")]
DEMO_STORIES = [
    ("Setlist Terakhir di Lantai Empat", "Drama", 0, ((91, 15, 36), (28, 7, 16)),
     "Tiga sahabat berjanji menonton setlist terakhir bersama, sampai salah satu dari mereka menghilang.",
     ["persahabatan", "teater"]),
    ("Lampu Teater yang Tak Pernah Padam", "Horor", 1, ((30, 27, 75), (10, 5, 20)),
     "Setiap malam Jumat, satu lampu sorot menyala sendiri di teater yang sudah kosong.", ["misteri"]),
    ("Salah Antre Handshake", "Komedi", 2, ((245, 158, 11), (234, 88, 12)),
     "Gara-gara salah baca nomor tiket, Bima malah ikut antre acara yang sama sekali berbeda.", ["kocak"]),
    ("Surat untuk Penggemar Nomor Satu", "Romance", 3, ((236, 72, 153), (124, 58, 237)),
     "Dua penggemar yang selalu duduk bersebelahan mulai bertukar surat lewat buku setlist.", ["surat"]),
    ("Panggung di Tahun 2099", "Fiksi", 0, ((14, 165, 233), (30, 58, 95)),
     "Di masa depan, pertunjukan digelar di stasiun luar angkasa dan penontonnya datang dari tiga planet.",
     ["masa-depan"]),
]


# ---------------------------------------------------------------- isi bab contoh (sesuai tiap cerita)
def N(text, x=50, y=25, w=520):
    """Kotak narasi putih berhuruf serif."""
    return ("teks", text, x, y, 0, {"box": "putih", "font": "serif", "size": 22, "width": w}, None)


def B(text, x=45, y=60, w=380, rot=0):
    """Gelembung dialog."""
    return ("teks", text, x, y, rot, {"box": "gelembung", "font": "sans", "size": 22, "width": w}, None)


def H(text, x=50, y=40, w=470, rot=-3):
    """Tulisan tangan (misalnya catatan di buku)."""
    return ("teks", text, x, y, rot, {"box": "putih", "font": "tulisan", "size": 30, "width": w}, None)


def BIG(text, x=42, y=40, rot=348, color="#FB7199"):
    """Tulisan besar tanpa kotak, untuk efek suara."""
    return ("teks", text, x, y, rot, {"box": "tanpa", "size": 72, "color": color, "bold": True}, None)


def S(name, x=72, y=66, rot=12, w=180):
    """Stiker resmi berdasarkan namanya."""
    return ("stiker", None, x, y, rot, {"width": w}, name)


DEMO_CONTENT = {
    "Setlist Terakhir di Lantai Empat": {
        "chapters": [
            ("Bab 1: Janji di Antrean", [
                ("Senja", [N("Nara, Sekar, dan Tio pertama kali bertemu di antrean tiket teater, tiga tahun lalu.", y=22),
                           B("Setlist terakhir nanti, kita nonton bertiga ya. Janji!", x=44, y=62), S("Senang", 76, 82)]),
                ("Teater", [N("Sejak hari itu mereka selalu datang bersama, duduk di baris yang sama, menyanyikan chant yang sama.", y=30),
                            B("Kursi 46, 47, 48. Jangan sampai ada yang telat!", x=55, y=72, w=400)]),
            ]),
            ("Bab 2: Kursi Nomor 48", [
                ("Teater", [N("Malam setlist terakhir. Teater sudah hampir penuh. Di barisan tengah, satu kursi tetap kosong: nomor 48.", y=22),
                            B("Sekar ke mana?", x=38, y=68, w=260)]),
                ("Ponsel", [B("Kalau aku telat, jangan tunggu. Nyanyikan saja chant-nya lebih keras.", x=58, y=30, w=440),
                            S("Sedih", 72, 62, 14), N("Pesan terakhir Sekar, tiga hari sebelum pertunjukan.", x=45, y=86, w=460)]),
                ("Gelap", [BIG("DEG."), N("Di atas kursi kosong itu tergeletak sebuah tiket, dilipat dua.", y=72)]),
            ]),
        ],
        "comments": ["Adegan kursi nomor 48 bikin merinding.", "Sekar ke mana?? Cepat update!", "Persahabatannya relate banget sama geng nontonku."],
    },
    "Lampu Teater yang Tak Pernah Padam": {
        "chapters": [
            ("Bab 1: Malam Jumat", [
                ("Gelap", [N("Pukul 23.48. Teater sudah kosong sejak dua jam lalu. Raka, penjaga malam, mematikan lampu terakhir.", y=30)]),
                ("Teater", [BIG("KLIK.", x=40, y=24, rot=352, color="#FDE68A"),
                            N("Satu lampu sorot menyala sendiri, mengarah ke tengah panggung yang kosong.", y=62), S("Takut", 78, 86, -10)]),
            ]),
            ("Bab 2: Penonton Terakhir", [
                ("Gelap", [B("Siapa di sana?", x=40, y=30, w=260),
                           N("Tidak ada jawaban. Hanya suara kursi penonton yang terlipat pelan, satu per satu.", y=66)]),
                ("Hujan", [N("Esok paginya, Raka menemukan selembar tiket lama di kursi barisan depan. Tanggalnya: dua puluh tahun lalu.", y=40),
                           S("Kaget", 74, 78, 10)]),
            ]),
        ],
        "comments": ["Baca ini jam 12 malam, nyesel.", "Lampu sorotnya nyala sendiri, merinding!", "Tiket dua puluh tahun lalu itu punya siapa?"],
    },
    "Salah Antre Handshake": {
        "chapters": [
            ("Bab 1: Nomor Tiket", [
                ("Senja", [N("Bima sudah berlatih kalimat perkenalan selama seminggu. Tiket di tangan, nomor antrean B-48.", y=24),
                           S("Hore", 74, 70, 12)]),
                ("Krem", [B("Mas, ini antrean apa ya?", x=40, y=30, w=320),
                          N("Ibu di depannya menoleh: \"Antre sembako murah, Dik.\"", y=58, w=480), S("Kaget", 76, 84, -12)]),
            ]),
            ("Bab 2: Antrean yang Benar", [
                ("Krem", [N("Bima lari ke gedung sebelah. Antrean B-48 sudah dipanggil sejak sepuluh menit lalu.", y=26),
                          BIG("HAH?!", x=46, y=62, rot=6, color="#E11D48")]),
                ("Teater", [B("Masih ada satu slot terakhir, Mas. Silakan.", x=44, y=26, w=400),
                            N("Kalimat perkenalan yang dilatih seminggu hilang semua. Yang keluar cuma: \"Halo... saya Bima... dari antrean sembako.\"", y=62),
                            S("Malu", 78, 88, 10)]),
            ]),
        ],
        "comments": ["Aku ketawa di adegan antre sembako, sumpah.", "Bima itu aku banget kalau gugup.", "\"Dari antrean sembako\" wkwkwk."],
    },
    "Surat untuk Penggemar Nomor Satu": {
        "chapters": [
            ("Bab 1: Buku Setlist", [
                ("Senja", [N("Laras selalu duduk di kursi C-12. Di sebelahnya, kursi C-13 selalu diisi orang yang sama: cowok berkacamata yang tidak pernah bicara.", y=30)]),
                ("Krem", [H("Kamu juga suka lagu ketiga, ya? Kamu ikut nyanyi paling keras.", y=36),
                          N("Laras menyelipkan catatan itu di buku setlist milik cowok itu.", y=70, w=480), S("Malu", 78, 88, 12)]),
            ]),
            ("Bab 2: Balasan", [
                ("Krem", [H("Iya. Lagu itu yang bikin aku pertama kali datang ke sini. Namaku Dimas.", y=34, rot=2),
                          N("Laras membaca balasan itu tiga kali sebelum pertunjukan dimulai.", y=70, w=480)]),
                ("Teater", [B("Hai, Dimas.", x=40, y=40, w=220), S("Senang", 72, 66, 10)]),
            ]),
        ],
        "comments": ["Manis banget surat-suratannya.", "Dimas, jangan diam terus dong!", "Aku juga suka lagu ketiga!"],
    },
    "Panggung di Tahun 2099": {
        "chapters": [
            ("Bab 1: Stasiun Orbit 48", [
                ("Gelap", [N("Tahun 2099. Teater pindah ke Stasiun Orbit 48, tiga ratus kilometer di atas Bumi.", y=30)]),
                ("Ponsel", [B("Penonton dari Mars sudah mendarat, penonton dari Bulan antre di dok tiga.", x=52, y=36, w=440),
                            S("Hore", 74, 72, 10)]),
            ]),
            ("Bab 2: Gangguan Gravitasi", [
                ("Gelap", [BIG("WUSSS.", x=44, y=26, rot=10, color="#7DD3FC"),
                           N("Gravitasi buatan mati di tengah lagu kedua. Lightstick melayang ke mana-mana.", y=62)]),
                ("Senja", [N("Tapi tidak ada yang berhenti menyanyi. Malam itu, chant terdengar sampai ke tiga planet.", y=36),
                           S("Senang", 72, 74, -8)]),
            ]),
        ],
        "comments": ["Konsep teater di luar angkasa keren!", "Lightstick melayang, bayanginnya lucu.", "Penonton dari Mars wkwk."],
    },
}


def build_chapter_content(db, chapter: Chapter, scenes: list, bgs: dict, stickers: dict) -> None:
    """Isi satu bab dengan adegan contoh (adegan lama dihapus dulu)."""
    for old in list(chapter.scenes):
        db.delete(old)
    db.flush()
    for pos, (bgname, elements) in enumerate(scenes):
        sc = Scene(chapter_id=chapter.id, position=pos, background_type="bawaan", background_id=bgs[bgname].id,
                   dim_percent=10)
        db.add(sc)
        db.flush()
        for layer, (etype, text, x, y, rot, style, sticker_name) in enumerate(elements):
            e = SceneElement(scene_id=sc.id, type=etype, layer=layer, x_percent=x, y_percent=y, rotation=rot,
                             style=style, text_content=text)
            if etype == "stiker":
                e.sticker_id = (stickers.get(sticker_name) or next(iter(stickers.values()))).id
            db.add(e)


def _demo_lookups(db):
    bgs = {b.name: b for b in db.scalars(select(Background)).all()}
    stickers = {s.name: s for s in db.scalars(select(Sticker).join(StickerSet).where(StickerSet.is_official.is_(True))).all()}
    return bgs, stickers


def seed_demo(db) -> None:
    if db.scalar(select(User).where(User.username == "rindu.oshi")):
        print("Data demo sudah ada, dilewati. Untuk memperbarui isi bab contoh: python -m app.seed --perbarui-contoh")
        return
    genres = {g.name: g for g in db.scalars(select(Genre)).all()}
    bgs, stickers = _demo_lookups(db)
    authors = []
    for uname, name in DEMO_AUTHORS:
        u = User(username=uname, display_name=name, email=f"{uname.replace('.', '')}@contoh.local",
                 password_hash=hash_password("demo12345"), bio="Akun contoh untuk mencoba dometheater48.",
                 birth_date=date(2000, 1, 1), email_verified_at=datetime.now(timezone.utc))
        db.add(u)
        authors.append(u)
    db.flush()
    now = datetime.now(timezone.utc)
    all_stories = []
    for idx, (title, gname, a, (top, bottom), synopsis, tags) in enumerate(DEMO_STORIES):
        author = authors[a]
        cover = save_generated(db, cover_image(title, top, bottom), "sampul", author.id)
        banner = save_generated(db, gradient(1600, 400, top, bottom), "banner_cerita", author.id)
        s = Story(author_id=author.id, genre_id=genres[gname].id, title=title, synopsis=synopsis,
                  cover_media_id=cover.id, banner_media_id=banner.id, status="terbit",
                  published_at=now - timedelta(days=idx * 3 + 1), read_count=random.randint(200, 3000))
        for t in tags:
            tag = db.scalar(select(Tag).where(Tag.name == t)) or Tag(name=t)
            s.tags.append(tag)
        db.add(s)
        db.flush()
        for n, (ch_title, scenes) in enumerate(DEMO_CONTENT[title]["chapters"], start=1):
            c = Chapter(story_id=s.id, number=n, title=ch_title, status="terbit",
                        published_at=now - timedelta(days=idx * 3 + 1 - n))
            db.add(c)
            db.flush()
            build_chapter_content(db, c, scenes, bgs, stickers)
        all_stories.append(s)
    db.flush()
    readers = authors
    for s in all_stories:
        for r in readers:
            if r.id != s.author_id and random.random() < 0.8:
                db.add(StoryLike(user_id=r.id, story_id=s.id, created_at=now - timedelta(days=random.randint(0, 40))))
                s.like_count += 1
        first = db.scalar(select(Chapter).where(Chapter.story_id == s.id, Chapter.number == 1))
        others = [r for r in readers if r.id != s.author_id]
        for r, text in zip(others, DEMO_CONTENT[s.title]["comments"]):
            db.add(Comment(chapter_id=first.id, user_id=r.id, body=text,
                           created_at=now - timedelta(days=random.randint(0, 40))))
            s.comment_count += 1
        for _ in range(random.randint(1, 6)):
            db.add(Share(story_id=s.id, channel="salin_tautan", created_at=now - timedelta(days=random.randint(0, 40))))
            s.share_count += 1
    admin = db.scalar(select(User).where(User.role == "admin"))
    colors = [(190, 18, 60), (124, 58, 237), (14, 165, 233), (245, 158, 11)]
    for i, col in enumerate(colors):
        m = save_generated(db, silhouette(f"Contoh {chr(65 + i)}", col), "foto_member", admin.id)
        db.add(MemberPhoto(media_id=m.id, member_name=f"Contoh Member {chr(65 + i)}", queue_position=i,
                           uploaded_by=admin.id))
    for i, col in enumerate([(225, 29, 72), (124, 58, 237)]):
        m = save_generated(db, silhouette(f"Email {chr(65 + i)}", col), "foto_email", admin.id)
        db.add(MemberPhoto(media_id=m.id, member_name=f"Contoh Email {chr(65 + i)}", slot="email",
                           queue_position=i, uploaded_by=admin.id))
    db.commit()
    compute_rankings(db)
    print("Data demo dibuat. Akun contoh: rindu.oshi / demo12345")


def refresh_demo(db) -> None:
    """Perbarui isi bab & komentar contoh supaya sesuai ceritanya. Cerita buatanmu sendiri tidak disentuh."""
    demo_ids = {u.id: u for u in db.scalars(select(User).where(User.username.in_([u for u, _ in DEMO_AUTHORS]))).all()}
    if not demo_ids:
        print("Belum ada data contoh. Jalankan dulu: python -m app.seed --demo")
        return
    bgs, stickers = _demo_lookups(db)
    now = datetime.now(timezone.utc)
    done = 0
    for title, content in DEMO_CONTENT.items():
        s = db.scalar(select(Story).where(Story.title == title, Story.author_id.in_(list(demo_ids))))
        if s is None:
            continue
        chapters = {c.number: c for c in db.scalars(select(Chapter).where(Chapter.story_id == s.id)).all()}
        for n, (ch_title, scenes) in enumerate(content["chapters"], start=1):
            c = chapters.get(n)
            if c is None:
                c = Chapter(story_id=s.id, number=n, status="terbit", published_at=now)
                db.add(c)
                db.flush()
            db.refresh(c)  # muat adegan lama dari database
            c.title = ch_title
            build_chapter_content(db, c, scenes, bgs, stickers)
        # ganti komentar contoh (dari akun contoh) dengan yang sesuai cerita
        first = chapters.get(1) or db.scalar(select(Chapter).where(Chapter.story_id == s.id, Chapter.number == 1))
        old = db.scalars(select(Comment).join(Chapter).where(Chapter.story_id == s.id,
                                                             Comment.user_id.in_(list(demo_ids)))).all()
        for cm in old:
            db.delete(cm)
        db.flush()
        others = [uid for uid in demo_ids if uid != s.author_id]
        for uid, text in zip(others, content["comments"]):
            db.add(Comment(chapter_id=first.id, user_id=uid, body=text,
                           created_at=now - timedelta(days=random.randint(0, 20))))
        db.flush()
        s.comment_count = db.scalar(select(func.count()).select_from(Comment).join(Chapter)
                                    .where(Chapter.story_id == s.id, Comment.status == "tampil"))
        done += 1
    # foto contoh untuk email konfirmasi (jika stok email masih kosong)
    if not db.scalar(select(MemberPhoto).where(MemberPhoto.slot == "email")):
        admin = db.scalar(select(User).where(User.role == "admin"))
        for i, col in enumerate([(225, 29, 72), (124, 58, 237)]):
            m = save_generated(db, silhouette(f"Email {chr(65 + i)}", col), "foto_email", admin.id if admin else None)
            db.add(MemberPhoto(media_id=m.id, member_name=f"Contoh Email {chr(65 + i)}", slot="email",
                               queue_position=i, uploaded_by=admin.id if admin else None))
    db.commit()
    compute_rankings(db)
    print(f"Isi bab contoh diperbarui untuk {done} cerita.")


def main() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)
    db = SessionLocal()
    try:
        seed_base(db)
        print("Tabel dan data awal siap. Admin:", settings.admin_username, "/", settings.admin_password)
        if "--demo" in sys.argv:
            seed_demo(db)
        if "--perbarui-contoh" in sys.argv:
            refresh_demo(db)
    finally:
        db.close()


if __name__ == "__main__":
    main()
