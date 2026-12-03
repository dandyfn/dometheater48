"""Worker dometheater48: memproses antrean media dan menjalankan tugas terjadwal.

Jalankan di terminal terpisah (dari folder backend):  python -m app.worker

Jadwal (WIB):
- setiap 1 jam         : hitung penulis terpopuler
- setiap Senin 00.00   : ganti giliran foto member (beranda tamu & email konfirmasi)
- setiap hari 03.00    : bersihkan file yatim dan token kedaluwarsa
- setiap 3 detik       : ambil pekerjaan media dari antrean (jika QUEUE_BACKEND=azure)
"""
import time
from datetime import datetime, timedelta, timezone

from .config import settings
from .db import Base, engine
from .jobs import advance_photos, cleanup, compute_rankings
from .migrations import ensure_schema

WIB = timezone(timedelta(hours=7))


def log(msg: str) -> None:
    print(f"[worker {datetime.now(WIB):%H:%M:%S}] {msg}", flush=True)


def main() -> None:
    log(f"mulai (antrean: {settings.queue_backend}, penyimpanan: {settings.storage_backend})")
    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)
    last_rank = 0.0
    last_cleanup_day = None
    while True:
        now = datetime.now(WIB)
        try:
            if time.time() - last_rank >= 3600:
                log(f"peringkat dihitung ulang: {compute_rankings()} baris")
                last_rank = time.time()
            if advance_photos():
                log("giliran foto member (beranda & email) diganti untuk minggu baru")
            if now.hour == 3 and last_cleanup_day != now.date():
                log(f"bersih-bersih: {cleanup()}")
                last_cleanup_day = now.date()
            if settings.queue_backend == "azure":
                from .jobqueue import drain_queue

                n = drain_queue()
                if n:
                    log(f"{n} file media diproses")
        except Exception as e:  # noqa: BLE001 - worker tidak boleh berhenti karena satu error
            log(f"ERROR: {e}")
        time.sleep(3)


if __name__ == "__main__":
    main()
