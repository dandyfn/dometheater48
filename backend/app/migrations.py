"""Penyesuaian struktur tabel yang sudah ada (migrasi sederhana).

create_all() hanya membuat tabel yang BELUM ada; kolom baru di tabel lama tidak ikut dibuat.
Daftar di bawah berisi kolom yang ditambahkan setelah versi pertama. Saat backend, worker,
atau seed dijalankan, kolom yang belum ada akan ditambahkan otomatis (ALTER TABLE ... ADD COLUMN).
"""
from sqlalchemy import inspect, text

# (nama tabel, nama kolom, definisi kolom)
ADDED_COLUMNS = [
    ("member_photos", "slot", "VARCHAR(10) NOT NULL DEFAULT 'beranda'"),
]


def ensure_schema(engine) -> list[str]:
    done = []
    insp = inspect(engine)
    tables = set(insp.get_table_names())
    with engine.begin() as conn:
        for table, column, ddl in ADDED_COLUMNS:
            if table not in tables:
                continue
            if column in {c["name"] for c in insp.get_columns(table)}:
                continue
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
            done.append(f"{table}.{column}")
    return done
