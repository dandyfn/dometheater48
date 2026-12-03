"""Pengiriman email.

- Jika SMTP_HOST diisi di .env  -> email benar-benar dikirim (misalnya lewat Gmail).
- Jika kosong (mode lokal)      -> isi email dicetak ke terminal backend dan disimpan
  di backend/dev_emails.log supaya tautannya tetap bisa diklik.

Email bisa berisi versi teks biasa + versi HTML + gambar inline (foto member).
"""
import smtplib
from datetime import datetime
from email.message import EmailMessage

from .config import BASE_DIR, settings


def _log(to: str, subject: str, body: str, note: str = "", images=None) -> None:
    pics = "".join(f"\n[Foto di email: {img.get('name', 'foto')}]" for img in (images or []))
    text = f"\n===== EMAIL {datetime.now():%Y-%m-%d %H:%M:%S} {note}=====\nKepada : {to}\nJudul  : {subject}\n{pics}\n\n{body}\n"
    print(text, flush=True)
    with open(BASE_DIR / "dev_emails.log", "a", encoding="utf-8") as f:
        f.write(text)


def send_email(to: str, subject: str, body: str, html: str | None = None, images: list | None = None) -> None:
    if not settings.smtp_host:
        _log(to, subject, body, images=images)
        return
    msg = EmailMessage()
    msg["From"] = settings.email_from or settings.smtp_user
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")
        html_part = msg.get_payload()[-1]
        for img in images or []:
            # gambar ditempel di dalam email dan dipanggil di HTML lewat src="cid:..."
            html_part.add_related(img["data"], maintype="image", subtype=img["subtype"], cid=f"<{img['cid']}>")
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as s:
            s.starttls()
            if settings.smtp_user:
                s.login(settings.smtp_user, settings.smtp_password)
            s.send_message(msg)
    except Exception as e:  # noqa: BLE001 - jangan gagalkan pendaftaran karena email
        _log(to, subject, body, note=f"(GAGAL DIKIRIM: {e}) ", images=images)
