# 11. Panduan mengubah aplikasi

Dokumen ini berisi resep untuk perubahan yang paling mungkin dilakukan: mengganti tampilan, menambah kolom atau tabel, menambah alamat API atau halaman, menambah jenis elemen adegan, sampai menyiapkan penyimpanan Amazon S3. Setiap resep menyebut file mana saja yang harus disentuh, karena banyak perubahan perlu dilakukan di lebih dari satu tempat agar tetap konsisten.

## 11.1 Aturan sebelum mengubah apa pun

Aturan berikut menjaga aplikasi tetap rapi walau diubah oleh orang atau asisten AI yang berbeda.

1. **Baca dokumen terkait dulu.** Untuk tampilan baca [03-desain-ui.md](03-desain-ui.md), untuk data baca [05-database.md](05-database.md), untuk alur baca [09-alur-penting.md](09-alur-penting.md).
2. **Backend adalah penentu aturan.** Batas karakter, hak akses, dan validasi file wajib ada di backend. Pemeriksaan di frontend hanya untuk kenyamanan, dan aturannya harus sama.
3. **Pesan kesalahan wajib menunjuk kolom** dan ditulis dalam Bahasa Indonesia yang menjelaskan cara memperbaikinya (lihat [09-alur-penting.md](09-alur-penting.md#910-pesan-kesalahan-per-kolom)).
4. **Uji setelah mengubah**: `python -m tests.uji_cepat` di folder `backend` dan `npm run build` di folder `frontend` (cara lengkapnya di [08-menjalankan-lokal.md](08-menjalankan-lokal.md#86-menjalankan-uji-cepat)).
5. **Perbarui dokumentasi** yang terdampak, terutama daftar fitur (02), database (05), API (06), dan riwayat (10).
6. **Jangan pernah meng-commit `backend/.env`.**

## 11.2 Mengubah warna, huruf, atau logo

Tampilan diatur dari beberapa tempat, tergantung bagian yang ingin diubah:

- **Warna website**: ubah nilai variabel di bagian `:root` di `frontend/app/globals.css`. Semua tombol, label, dan teks yang memakai variabel itu ikut berubah. Beberapa warna khusus ditulis langsung di halaman; cari kodenya (misalnya `#FDECEF`) di folder `frontend/app`.
- **Warna email**: ditulis langsung di fungsi `_html()` di `backend/app/mail.py`, karena program email tidak membaca file CSS website.
- **Huruf**: ganti tautan Google Fonts di `frontend/app/layout.js`, lalu ganti variabel `--sans`, `--serif`, `--hand`, atau `--logo` di `globals.css`. Pilihan huruf di editor diatur oleh `FONTS` di `frontend/components/SceneView.js` dan tombol pilihan huruf di `frontend/app/editor/[id]/page.js`.
- **Logo**: komponen `Logo` di `frontend/components/ui.js` dan kelas `.logo` di `globals.css`. Logo di email ada di `_html()` di `mail.py`. Ikon tab ada di `frontend/public/favicon.svg`.
- **Kalimat di halaman** (judul, tagline, tombol): langsung di file `page.js` halaman itu. Contohnya tagline beranda tamu ada di `frontend/app/page.js`.

## 11.3 Menambah kolom ke tabel yang sudah ada

Contoh: menambah kolom `lokasi` ke tabel `users`. Kolom baru harus dicatat di dua tempat, karena database yang sudah berisi data tidak otomatis mendapat kolom baru.

1. **Tambahkan di model.** Di `backend/app/models.py`, kelas `User`, tambahkan baris `lokasi: Mapped[str] = mapped_column(String(60), default="")`.
2. **Catat di migrasi.** Di `backend/app/migrations.py`, tambahkan ke `ADDED_COLUMNS`: `("users", "lokasi", "VARCHAR(60) NOT NULL DEFAULT ''")`. Pakai `VARCHAR` dengan nilai bawaan, atau izinkan kosong dengan `NULL`; kolom `TEXT` di MySQL tidak selalu bisa diberi nilai bawaan.
3. **Pakai kolomnya.** Tambahkan ke jawaban API di `backend/app/serializers.py` (misalnya di `user_me` dan profil), terima perubahannya di router yang sesuai (misalnya `ProfileIn` di `routers/users.py`), lalu tampilkan di halaman frontend.
4. **Jalankan ulang backend.** Jendela backend akan mencetak `Kolom baru ditambahkan: users.lokasi` sekali.
5. **Perbarui** [05-database.md](05-database.md).

## 11.4 Menambah tabel baru

Contoh: tabel `notifications`. Tabel baru lebih mudah daripada kolom baru, karena `create_all()` otomatis membuat tabel yang belum ada.

1. Tulis kelas baru di `backend/app/models.py` dengan `__tablename__ = "notifications"`, mengikuti pola kelas lain: id UUID, kolom waktu memakai `UTCDateTime`, foreign key dengan `ondelete="CASCADE"` atau `"SET NULL"`.
2. Jalankan ulang backend; tabel langsung dibuat.
3. Buat alamat API untuknya (11.5), lalu catat tabelnya di [05-database.md](05-database.md), termasuk di diagram hubungan.

## 11.5 Menambah alamat API

Alamat baru ditaruh di file router yang paling sesuai kelompoknya. Jika kelompoknya benar-benar baru, buat file baru di `backend/app/routers/` lalu daftarkan di `main.py` (baris `for r in (auth.router, ...)`).

Pola dasarnya seperti ini (contoh di `routers/stories.py`):

```python
class ContohIn(BaseModel):
    judul: str


@router.post("/stories/{story_id}/contoh")
def contoh(story_id: str, body: ContohIn, me: User = Depends(current_user), db: Session = Depends(get_db)):
    s = _own_story(db, story_id, me)           # wajib pemilik (admin juga boleh)
    judul = body.judul.strip()
    if not 1 <= len(judul) <= 120:
        raise field_error("judul", f"Judul 1–120 karakter (sekarang {len(judul)}).")
    ...
    db.commit()
    return {"ok": True}
```

`field_error` diimpor dari `.auth`. Pilih penentu akses sesuai kebutuhan: `optional_user` (boleh tamu), `current_user` (wajib masuk), `admin_user` (khusus admin). Setelah itu coba alamatnya di http://localhost:8000/docs, tambahkan pemeriksaannya ke `backend/tests/uji_cepat.py` jika alamat itu penting, dan catat di [06-api.md](06-api.md).

## 11.6 Menambah halaman website

Contoh: halaman Aturan Komunitas di alamat `/aturan`.

1. Buat folder `frontend/app/aturan/` berisi `page.js`. Baris pertamanya `'use client';` seperti halaman lain.
2. Pakai komponen yang sudah ada supaya tampilannya seragam: `Header` dari `@/components/Header` dan `Footer` dari `@/components/ui`. Jika halaman wajib masuk, panggil `const user = useRequireAuth();` dari `@/lib/hooks` (tambahkan `{ admin: true }` untuk halaman admin). Ambil data dengan `api('/api/...')` dari `@/lib/api`.
3. Tambahkan tautan ke halaman itu dari tempat yang masuk akal (misalnya footer), lalu catat di peta halaman [03-desain-ui.md](03-desain-ui.md#35-peta-halaman).

## 11.7 Menambah isian formulir dengan pesan per kolom

Setiap formulir baru mengikuti pola halaman masuk/daftar (`frontend/app/masuk/page.js`) dan pengaturan (`frontend/app/pengaturan/page.js`):

1. Di backend, setiap kesalahan dijawab dengan `field_error("nama_kolom", "pesan")`. Jika ada beberapa kolom, kumpulkan dulu semuanya di `errors` lalu kirim sekaligus.
2. Di frontend, tangkap `ApiError`; pakai `e.errors` (atau `e.field` dan `e.message`) untuk menampilkan `<FieldError>` di bawah kolom yang salah dan memberi kelas `input-invalid` pada kolomnya.
3. Jika aturan yang sama bisa diperiksa di browser, taruh fungsinya di `frontend/lib/validate.js` dengan pesan yang sama persis dengan backend.

## 11.8 Menambah jenis elemen atau gaya teks

Elemen adegan disentuh oleh backend, penggambar adegan, dan editor sekaligus, jadi perubahan harus dilakukan di semua tempat berikut.

**Gaya teks baru** (contoh: bayangan tulisan `shadow`):

1. `backend/app/routers/chapters.py`: tambahkan `"shadow"` ke `ALLOWED_STYLE`. Tanpa ini, backend membuang gaya tersebut saat menyimpan.
2. `frontend/components/SceneView.js`: di `ElementContent`, baca `st.shadow` dan terapkan ke gaya teks.
3. `frontend/app/editor/[id]/page.js`: tambahkan kontrolnya di panel Elemen, dengan `updateEl({ style: { shadow: ... } })`.
4. Catat di [05-database.md](05-database.md) bagian `scene_elements.style`.

**Jenis elemen baru** (contoh: `gif`):

1. `backend/app/routers/chapters.py`: tambahkan ke `Literal[...]` di `ElementIn` dan ke pemetaan jenis media di `save_chapter` (`{"gambar": ("gambar",), ...}`).
2. Jika perlu unggahan dengan aturan sendiri: tambahkan ke `IMAGE_RULES` atau `MAX_BYTES` di `media_processing.py` (daftar jenis di `media.py` ikut otomatis).
3. `frontend/components/SceneView.js`: cara menggambarnya di `ElementContent`.
4. `frontend/app/editor/[id]/page.js`: tombol tambah di panel kiri, nama di `TYPE_NAME`, dan pastikan `toApi()` mengirim id medianya.
5. Perbarui komentar daftar jenis di `models.py` (`SceneElement.type`, `Media.kind`) dan dokumen 05.

## 11.9 Mengubah ukuran gambar atau batas ukuran file

Semua aturan gambar ada di `backend/app/media_processing.py`: `IMAGE_RULES` (mode, lebar, tinggi), `NEEDS_ALPHA` (wajib transparan), `MAX_BYTES` dan `DEFAULT_MAX` (batas MB). Jika batas berubah, ubah juga keterangan "Gambar maks 5 MB, suara 10 MB, video 50 MB" di editor (`frontend/app/editor/[id]/page.js`) dan tabel di [09-alur-penting.md](09-alur-penting.md#93-unggah-dan-olah-media). Gambar yang sudah tersimpan tidak diolah ulang; aturan baru hanya berlaku untuk unggahan berikutnya.

## 11.10 Mengubah aturan akun

Aturan akun ada di dua sisi yang harus selalu sama:

| Aturan | Backend | Frontend |
| --- | --- | --- |
| Nama pengguna (karakter, panjang) | `USERNAME_ALLOWED`, `validate_username()` di `routers/auth.py` | `ALLOWED`, `explainUsername()` di `lib/validate.js`, dan teks petunjuk di `app/masuk/page.js` |
| Nama yang dicadangkan | `RESERVED` di `routers/auth.py` | – (dicek lewat `/api/users/check-username`) |
| Panjang sandi | `validate_password()` | `explainPassword()` |
| Usia minimal 13 | `register()` | fungsi pemeriksa di `app/masuk/page.js` |
| Ganti nama 1×/30 hari | `update_account()` di `routers/users.py` | teks petunjuk di `app/pengaturan/page.js` |
| Masa berlaku tautan email (48 jam / 2 jam) | `send_verification()` dan `forgot()` | kalimat di isi email (`routers/auth.py`) |

## 11.11 Mengubah giliran foto member

Pengaturan giliran ada di `SLOTS` di `backend/app/jobs.py`. Mengubah jumlah foto per minggu cukup mengganti `per_week`, dengan catatan rumus saat ini hanya mendukung 1 atau 2 foto per minggu (`pair_indices()` selalu memilih 2). Untuk 3 foto atau lebih, `pair_indices()` dan `cycle_length()` perlu diperumum.

Menambah slot baru (misalnya foto di halaman masuk) melibatkan beberapa file:

1. `jobs.py`: tambahkan slot di `SLOTS` dengan kunci `app_settings` sendiri.
2. `routers/admin.py`: tambahkan jenis file yang boleh di `SLOT_KINDS`.
3. `routers/assets.py`: alamat publik untuk mengambil foto slot itu (meniru `member_photos`).
4. `frontend/app/admin/page.js`: tambahkan tab di `TABS` yang memakai `<MemberPhotos slot="..."/>`.
5. Tampilkan di halaman tujuannya.

## 11.12 Menambah penyimpanan Amazon S3

Ini pekerjaan wajib sebelum pindah ke AWS (lihat [10-riwayat-dan-tahap-selanjutnya.md](10-riwayat-dan-tahap-selanjutnya.md#106-rencana-pindah-ke-aws)). Idenya: buat kelas ketiga di `storage.py` dengan lima fungsi yang sama seperti `LocalStorage`, sehingga kode lain tidak perlu diubah. Kode di bawah adalah **titik awal yang belum diuji**; uji dulu dengan bucket percobaan.

1. Tambahkan `boto3` ke `backend/requirements.txt`, lalu jalankan ulang `1-siapkan-backend.bat`.
2. Di `backend/app/config.py`, tambahkan pengaturan:

```python
    s3_bucket: str = ""
    s3_region: str = "ap-southeast-3"
    media_base_url: str = ""  # alamat CloudFront yang menunjuk ke awalan media/ di bucket
```

3. Di `backend/app/storage.py`, tambahkan kelas ini dan cabang baru di `get_storage()`:

```python
class S3Storage:
    """Amazon S3. Wadah (uploads-raw, media, backup) menjadi awalan nama file di satu bucket."""

    def __init__(self, bucket: str, region: str, public_base_url: str):
        import boto3

        self.bucket = bucket
        self.s3 = boto3.client("s3", region_name=region)
        self.public_base_url = public_base_url.rstrip("/")

    def save(self, container, path, data, content_type="application/octet-stream"):
        self.s3.put_object(Bucket=self.bucket, Key=f"{container}/{path}", Body=data,
                           ContentType=content_type, CacheControl="public, max-age=31536000")

    def read(self, container, path):
        return self.s3.get_object(Bucket=self.bucket, Key=f"{container}/{path}")["Body"].read()

    def delete(self, container, path):
        self.s3.delete_object(Bucket=self.bucket, Key=f"{container}/{path}")

    def list(self, container):
        pages = self.s3.get_paginator("list_objects_v2").paginate(Bucket=self.bucket, Prefix=f"{container}/")
        for page in pages:
            for obj in page.get("Contents", []):
                yield obj["Key"][len(container) + 1:], obj["LastModified"].timestamp()

    def public_url(self, path):
        return f"{self.public_base_url}/{path}"


# di dalam get_storage():
#     elif settings.storage_backend == "s3":
#         _storage = S3Storage(settings.s3_bucket, settings.s3_region, settings.media_base_url)
```

4. Di `backend/app/main.py`, ubah syarat `if settings.storage_backend != "azure":` menjadi `if settings.storage_backend == "local":`, supaya folder lokal hanya dilayani dalam mode `local`.
5. Di `.env` server: `STORAGE_BACKEND=s3`, `S3_BUCKET=...`, `S3_REGION=...`, `MEDIA_BASE_URL=https://xxxx.cloudfront.net`. Izin akses S3 sebaiknya diberikan lewat *IAM role* milik layanan ECS, bukan kunci akses yang ditulis di `.env`.

## 11.13 Mengganti sandi akun lewat terminal

Resep ini berguna jika sandi admin terlupa dan email admin belum bisa menerima email.

**Langkah 1.** Buka folder `D:\dometheater\backend` di File Explorer, ketik `cmd` di kolom alamat, lalu Enter.

**Langkah 2.** Aktifkan virtual environment:

```bat
.venv\Scripts\activate
```

**Langkah 3.** Jalankan perintah berikut dalam satu baris, setelah mengganti `admin` dengan nama pengguna yang dituju dan `SandiBaru123` dengan sandi baru (minimal 8 karakter):

```bat
python -c "from app.db import SessionLocal; from app.models import User; from app.security import hash_password; db = SessionLocal(); u = db.query(User).filter_by(username='admin').one(); u.password_hash = hash_password('SandiBaru123'); db.commit(); print('Sandi diganti untuk', u.username)"
```

Jika berhasil, muncul `Sandi diganti untuk admin`, dan akun itu bisa langsung masuk dengan sandi baru.

## 11.14 Mengubah isi email

Kalimat email ditulis di `backend/app/routers/auth.py`: fungsi `send_verification()` untuk konfirmasi dan ganti email, fungsi `forgot()` untuk reset sandi. Setiap pemanggilan `send_account_email()` berisi judul email, baris-baris paragraf, tulisan tombol, tautan, dan catatan kecil. Desain (warna, logo, letak foto, footer) ada di `_html()` di `backend/app/mail.py`. Setelah mengubah, coba dengan tombol **Kirim contoh email** di tab admin Foto email konfirmasi.

## 11.15 Mengubah cerita contoh

Isi cerita contoh ada di `DEMO_CONTENT` di `backend/app/seed.py`. Setiap cerita berisi daftar bab, setiap bab berisi daftar adegan, dan setiap adegan ditulis dengan fungsi singkat: `N(...)` narasi kotak putih, `B(...)` gelembung dialog, `H(...)` tulisan tangan, `BIG(...)` judul besar tanpa kotak, `S(...)` stiker. Setelah mengubah, jalankan `7-perbarui-isi-contoh.bat`; cerita buatan pengguna tidak akan disentuh.

## 11.16 Menyimpan perubahan ke GitHub

Setelah perubahan selesai dan uji lulus, simpan ke GitHub dari folder `D:\dometheater`:

```bat
git status
git add .
git commit -m "Jelaskan perubahan singkat di sini"
git push
```

`git status` dijalankan pertama untuk memeriksa daftar file yang berubah. Pastikan `backend/.env`, `.venv`, `node_modules`, `.next`, dan `storage_data` **tidak** muncul di daftar; kalau muncul, periksa `.gitignore` sebelum melanjutkan.
