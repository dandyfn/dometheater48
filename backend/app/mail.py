"""Isi email akun (konfirmasi, ganti email, reset sandi) beserta foto member minggu ini.

Foto disisipkan langsung di dalam email (gambar "inline" dengan Content-ID), bukan lewat alamat
http://localhost/... Dengan begitu foto tetap tampil di Gmail walaupun website masih berjalan di
laptop dan belum bisa diakses dari internet.
"""
import html
import io

from PIL import Image
from sqlalchemy.orm import Session

from .emailer import send_email
from .jobs import current_photos
from .storage import get_storage

PHOTO_HEIGHT = 220  # tinggi foto di email (piksel)


def email_photo(db: Session) -> dict | None:
    """Ambil foto slot "email" yang sedang tayang lalu siapkan sebagai PNG/JPEG kecil untuk email."""
    photos = current_photos(db, "email")
    if not photos:
        return None
    p = photos[0]
    m = p.media
    if m is None or m.status != "siap" or not m.processed_path:
        return None
    try:
        img = Image.open(io.BytesIO(get_storage().read("media", m.processed_path)))
        alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
        img = img.convert("RGBA" if alpha else "RGB")
        img.thumbnail((PHOTO_HEIGHT * 2 * 2, PHOTO_HEIGHT * 2))  # 2x supaya tajam di layar HP
        out = io.BytesIO()
        if alpha:
            img.save(out, "PNG", optimize=True)
            subtype = "png"
        else:
            img.save(out, "JPEG", quality=85)
            subtype = "jpeg"
    except Exception:  # noqa: BLE001 - email tetap dikirim walau foto gagal dibaca
        return None
    width = min(500, round(PHOTO_HEIGHT * img.width / img.height))
    height = round(width * img.height / img.width)
    return {"data": out.getvalue(), "subtype": subtype, "width": width, "height": height, "name": p.member_name}


def _html(name: str, lines: list[str], button: str, link: str, note: str, photo: dict | None) -> str:
    esc = html.escape
    photo_row = ""
    if photo:
        photo_row = (
            '<tr><td align="center" style="background:#FDECEF;padding:4px 28px 0;">'
            f'<img src="cid:foto-member@dometheater48" alt="" width="{photo["width"]}" height="{photo["height"]}" '
            f'style="display:block;width:{photo["width"]}px;height:{photo["height"]}px;max-width:100%;border:0;">'
            '</td></tr>'
        )
    paragraphs = "".join(f'<p style="margin:0 0 12px;">{esc(t)}</p>' for t in lines)
    return f"""<!doctype html>
<html lang="id"><body style="margin:0;padding:0;background:#FFF7F9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF7F9;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#1C1220;">
<tr><td style="background:#FDECEF;padding:20px 28px 8px;"><span style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:bold;font-size:26px;color:#E11D48;">dometheater48</span></td></tr>
{photo_row}
<tr><td style="padding:24px 28px 4px;font-size:16px;line-height:1.6;">
<p style="margin:0 0 12px;font-size:20px;font-weight:bold;">Halo {esc(name)},</p>
{paragraphs}
</td></tr>
<tr><td align="center" style="padding:8px 28px;"><a href="{esc(link)}" style="display:inline-block;background:#E11D48;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:999px;">{esc(button)}</a></td></tr>
<tr><td style="padding:12px 28px 24px;font-size:13px;line-height:1.6;color:#6B5563;">Jika tombol tidak bisa diklik, salin tautan ini ke browser:<br><a href="{esc(link)}" style="color:#BE123C;word-break:break-all;">{esc(link)}</a><br><br>{esc(note)}</td></tr>
<tr><td style="background:#1C1220;color:#C9AFBD;padding:16px 28px;font-size:12px;line-height:1.5;">dometheater48 adalah proyek fan, tidak berafiliasi dengan JKT48 maupun manajemennya.</td></tr>
</table>
</td></tr></table>
</body></html>"""


def send_account_email(db: Session, to: str, subject: str, name: str, lines: list[str],
                       button: str, link: str, note: str) -> None:
    photo = email_photo(db)
    text = f"Halo {name},\n\n" + "\n".join(lines) + f"\n\n{button}:\n{link}\n\n{note}"
    images = [{"cid": "foto-member@dometheater48", "data": photo["data"], "subtype": photo["subtype"], "name": photo["name"]}] if photo else []
    send_email(to, subject, text, html=_html(name, lines, button, link, note, photo), images=images)
