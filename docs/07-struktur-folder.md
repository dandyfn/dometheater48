# 7. Struktur folder dan fungsi setiap file

Dokumen ini menjelaskan isi setiap folder dan file di proyek, supaya kamu tahu file mana yang harus dibuka untuk setiap perubahan. Setiap tabel punya kolom **Ubah file ini jika...** sebagai petunjuk cepat.

## 7.1 Pohon folder

Gambar pohon berikut memperlihatkan seluruh isi `D:\dometheater`. File dan folder bertanda `(dibuat sendiri)` tidak ada di GitHub; mereka muncul di laptop saat skrip dijalankan dan sengaja diabaikan oleh `.gitignore`.

```text
D:\dometheater
├── README.md                    ringkasan proyek + cara menjalankan
├── AGENTS.md                    panduan untuk asisten AI yang mengedit proyek ini
├── CLAUDE.md                    penunjuk ke AGENTS.md (dibaca Claude Code)
├── .gitignore                   daftar file yang tidak ikut ke GitHub
├── .gitattributes               aturan akhir baris (file .bat wajib CRLF)
├── 1-siapkan-backend.bat … 7-perbarui-isi-contoh.bat   skrip Windows
├── docs/                        dokumentasi (folder ini)
├── backend/                     server API + worker (Python)
│   ├── .env.example             contoh pengaturan
│   ├── .env                     pengaturan asli, berisi sandi   (dibuat sendiri)
│   ├── requirements.txt         daftar pustaka Python
│   ├── app/                     kode backend
│   │   └── routers/             alamat-alamat API, per kelompok
│   ├── tests/                   uji cepat
│   ├── .venv/                   Python + pustaka terpasang    (dibuat sendiri)
│   ├── storage_data/            file unggahan mode local      (dibuat sendiri)
│   └── dev_emails.log           email yang tidak dikirim      (dibuat sendiri)
└── frontend/                    website (Next.js)
    ├── app/                     halaman, satu folder = satu alamat
    ├── components/              potongan tampilan yang dipakai ulang
    ├── lib/                     fungsi bantu (API, login, validasi)
    ├── public/                  file statis (favicon)
    ├── .env.local               alamat backend                (dibuat sendiri)
    ├── node_modules/            pustaka JavaScript terpasang  (dibuat sendiri)
    └── .next/                   hasil build Next.js            (dibuat sendiri)
```

## 7.2 File di folder utama

File di folder utama mengatur proyek secara keseluruhan: dokumentasi, aturan Git, dan skrip untuk Windows.

| File | Fungsi | Ubah file ini jika... |
| --- | --- | --- |
| `README.md` | Halaman depan proyek di GitHub: ringkasan, cara menjalankan, daftar dokumentasi | Ada perubahan besar pada cara menjalankan atau fitur utama |
| `AGENTS.md` | Aturan dan konteks untuk asisten AI (ChatGPT, Copilot, Cursor, Claude, dan lain-lain) | Ada aturan kerja baru yang harus diikuti |
| `CLAUDE.md` | File yang otomatis dibaca Claude Code; isinya hanya menunjuk ke `AGENTS.md` | Jarang perlu diubah |
| `.gitignore` | Mencegah `.env`, `.venv`, `node_modules`, `.next`, `storage_data`, log, dan database lokal ikut ke GitHub | Ada file rahasia atau file hasil generate baru |
| `.gitattributes` | Memastikan file `.bat` selalu memakai akhir baris Windows (CRLF), karena file `.bat` bisa gagal jalan jika akhir barisnya gaya Linux | Jarang perlu diubah |

Skrip `.bat` dijalankan dengan klik dua kali di File Explorer. Setiap skrip pindah ke folder yang benar sendiri, jadi tidak perlu membuka terminal lebih dulu.

| Skrip | Apa yang dikerjakan | Kapan dijalankan |
| --- | --- | --- |
| `1-siapkan-backend.bat` | Masuk ke `backend`, membuat `.venv` dengan Python 3.12, memasang `requirements.txt`, menyalin `.env.example` menjadi `.env` (jika belum ada) | Sekali di awal, dan setiap `requirements.txt` berubah |
| `2-isi-database.bat` | `python -m app.seed --demo`: membuat tabel, data awal, dan data contoh | Sekali setelah database `dometheater48` dibuat |
| `3-jalankan-backend.bat` | `uvicorn app.main:app --reload --port 8000`. `--reload` membuat backend memuat ulang sendiri saat file Python diubah | **Setiap kali** mau membuka website (jendela 1) |
| `4-jalankan-worker.bat` | `python -m app.worker` | **Setiap kali** (jendela 2) |
| `5-siapkan-frontend.bat` | Menyalin `.env.local.example` menjadi `.env.local` (jika belum ada), lalu `npm install` | Sekali di awal, dan setiap `package.json` berubah |
| `6-jalankan-frontend.bat` | `npm run dev` (website di port 3000) | **Setiap kali** (jendela 3) |
| `7-perbarui-isi-contoh.bat` | `python -m app.seed --perbarui-contoh` | Hanya jika isi cerita contoh diperbarui di kode |

## 7.3 Backend – `backend/`

Folder backend berisi server API dan worker yang ditulis dengan Python. Semua perintah Python dijalankan dari folder `backend` dengan *virtual environment* aktif. Virtual environment (`.venv`) adalah folder berisi Python dan pustaka khusus proyek ini, supaya tidak bercampur dengan proyek Python lain di laptop.

### File di `backend/`

| File | Fungsi | Ubah file ini jika... |
| --- | --- | --- |
| `requirements.txt` | Daftar pustaka Python (rincian di bawah) | Menambah pustaka baru, lalu jalankan ulang `1-siapkan-backend.bat` |
| `.env.example` | Contoh isi `.env` beserta penjelasan setiap baris | Menambah pengaturan baru di `config.py` |
| `.env` | Pengaturan asli (alamat database, kunci JWT, sandi email). **Rahasia, tidak di-push** | Mengganti database, email, atau mode penyimpanan |

Pustaka di `requirements.txt` dipasang sekaligus oleh skrip 1. Tabel berikut menjelaskan tugas masing-masing pustaka.

| Pustaka | Tugas |
| --- | --- |
| `fastapi` | Kerangka pembuat API |
| `uvicorn[standard]` | Server yang menjalankan aplikasi FastAPI |
| `SQLAlchemy` | Penghubung Python dengan database (tabel menjadi kelas Python) |
| `PyMySQL`, `cryptography` | Driver MySQL; `cryptography` dibutuhkan untuk cara login MySQL 8 |
| `psycopg[binary]` | Driver PostgreSQL (jika suatu saat memakai PostgreSQL) |
| `pydantic`, `pydantic-settings` | Pemeriksa bentuk data permintaan dan pembaca `.env` |
| `email-validator` | Memeriksa format email |
| `python-multipart` | Menerima unggahan file berbentuk form |
| `PyJWT` | Membuat dan memeriksa token login |
| `bcrypt` | Hash kata sandi |
| `Pillow` | Mengolah gambar (potong, kecilkan, WebP, cek transparansi) |
| `azure-storage-blob`, `azure-storage-queue` | Penyimpanan file dan antrean di Azure (mode `azure`) |
| `google-auth`, `requests` | Memeriksa token login Google |

### Kode inti – `backend/app/`

File-file berikut membentuk kerangka backend. Urutannya kira-kira dari yang paling dasar ke yang paling atas.

| File | Fungsi | Ubah file ini jika... |
| --- | --- | --- |
| `__init__.py` | Kosong; penanda bahwa folder `app` adalah paket Python | – |
| `config.py` | Membaca `.env` menjadi objek `settings` (lihat [04-arsitektur.md](04-arsitektur.md#44-pengaturan-lewat-file-env)) | Menambah pengaturan baru |
| `db.py` | Membuat koneksi database (`engine`), pembuat sesi (`SessionLocal`), induk semua tabel (`Base`), dan `get_db()` yang membuka lalu menutup sesi database untuk setiap permintaan | Mengatur koneksi database |
| `models.py` | 22 tabel sebagai kelas Python, plus tipe waktu `UTCDateTime` | Menambah tabel atau kolom (kolom baru di tabel lama juga dicatat di `migrations.py`) |
| `migrations.py` | Daftar `ADDED_COLUMNS` dan fungsi `ensure_schema()` yang menambahkan kolom baru ke tabel yang sudah ada | Menambah kolom ke tabel lama |
| `security.py` | Hash dan cek sandi (bcrypt), buat dan baca token login (JWT), token sekali pakai | Mengubah masa berlaku atau cara token |
| `deps.py` | Penentu akses: `optional_user`, `current_user`, `admin_user`, dan `parse_uuid` (id salah → 404) | Menambah jenis akses baru |
| `serializers.py` | Mengubah baris database menjadi JSON untuk frontend: `media_out`, `user_brief`, `user_me`, `story_card`, `chapter_brief`, `element_out`, `scene_out` | Frontend butuh data tambahan di jawaban API |
| `storage.py` | Penyimpanan file: `LocalStorage`, `AzureBlobStorage`, `get_storage()`, `media_url()` | Menambah penyimpanan S3 |
| `media_processing.py` | Aturan ukuran gambar (`IMAGE_RULES`), jenis yang wajib transparan (`NEEDS_ALPHA`), batas ukuran file, dan `process_media()` | Mengubah ukuran potongan, menambah jenis file, mengubah batas MB |
| `jobqueue.py` | `enqueue_media()` (proses langsung atau titip ke antrean) dan `drain_queue()` (worker mengambil antrean) | Menambah antrean SQS |
| `jobs.py` | Tugas terjadwal: `compute_rankings()`, rotasi foto (`SLOTS`, `cycle_length`, `pair_indices`, `current_photos`, `advance_photos`), `cleanup()` | Mengubah rumus peringkat, jumlah foto per minggu, aturan bersih-bersih |
| `worker.py` | Putaran worker setiap 3 detik dan jadwal tugasnya | Mengubah jadwal |
| `emailer.py` | `send_email()`: kirim lewat SMTP, atau catat ke `dev_emails.log` jika SMTP kosong/gagal | Mengganti cara kirim email |
| `mail.py` | Template HTML email, pengambil foto email minggu ini, dan `send_account_email()` | Mengubah desain atau kalimat email |
| `seed.py` | Data awal dan data contoh, termasuk isi bab contoh (`DEMO_CONTENT`) yang ditulis dengan fungsi singkat `N` (narasi), `B` (gelembung), `H` (tulisan tangan), `BIG` (judul besar), `S` (stiker) | Mengubah genre/latar/stiker bawaan atau cerita contoh |
| `main.py` | Titik masuk: membuat aplikasi, mengatur CORS, mendaftarkan semua router, membuat tabel dan migrasi saat mulai, melayani `/files/media`, `/api/health` | Menambah router baru atau mengubah izin CORS |

### Alamat API – `backend/app/routers/`

Setiap file di folder ini berisi sekelompok alamat API. Daftar alamat lengkapnya ada di [06-api.md](06-api.md).

| File | Kelompok | Ubah file ini jika... |
| --- | --- | --- |
| `auth.py` | Daftar, masuk, Google, konfirmasi email, kirim ulang, lupa dan reset sandi. Juga berisi aturan bersama: `field_error()`, `validate_username()`, `validate_password()`, `RESERVED` | Mengubah aturan nama pengguna, sandi, umur, atau isi email akun |
| `users.py` | Profil, edit profil dan akun, ganti sandi, ikuti penulis | Menambah isian profil |
| `stories.py` | Daftar, cari, buat, ubah, terbitkan, suka, bagikan, laporkan cerita. Juga `REPORT_REASONS` | Mengubah aturan cerita atau alasan laporan |
| `chapters.py` | Baca dan simpan bab (adegan + elemen), terbitkan, hapus, komentar. Juga `ALLOWED_STYLE` dan batas adegan/elemen | Menambah jenis elemen atau gaya teks baru |
| `media.py` | Unggah file dan cek statusnya. Juga `ADMIN_ONLY` | Menambah jenis file khusus admin |
| `assets.py` | Genre, latar, set stiker, Stikerku, foto member beranda, peringkat | Mengubah data publik pendukung |
| `admin.py` | Semua fitur dashboard admin | Menambah fitur admin |

### Uji – `backend/tests/`

| File | Fungsi |
| --- | --- |
| `__init__.py` | Kosong; penanda paket Python |
| `uji_cepat.py` | Uji cepat 16 langkah alur utama (daftar, konfirmasi email, cerita, unggah, editor, admin, foto, bersih-bersih) di database SQLite sementara. Tidak menyentuh MySQL, `storage_data`, maupun email sungguhan. Cara menjalankan ada di [08-menjalankan-lokal.md](08-menjalankan-lokal.md#86-menjalankan-uji-cepat) |

### Folder dan file yang dibuat sendiri (tidak di GitHub)

Folder berikut muncul setelah aplikasi dipakai. Isinya bisa dibuat ulang, kecuali `.env` (pengaturanmu) dan `storage_data` (file unggahan).

| Nama | Isi | Boleh dihapus? |
| --- | --- | --- |
| `backend/.venv/` | Python dan pustaka terpasang | Boleh; buat ulang dengan skrip 1 |
| `backend/storage_data/` | `uploads-raw/` (file mentah), `media/` (file siap tampil), `backup/` | **Jangan** jika ingin menyimpan unggahan; gambar di database akan rusak tanpa file ini |
| `backend/dev_emails.log` | Email yang dicatat saat SMTP kosong atau gagal | Boleh |
| `backend/dev_email_terakhir.html` | Sisa versi percobaan lama (tidak dipakai kode sekarang) | Boleh |
| `**/__pycache__/` | Hasil terjemahan Python agar lebih cepat dimuat | Boleh |

## 7.4 Frontend – `frontend/`

Folder frontend berisi website Next.js. Next.js memakai aturan *App Router*: setiap folder di dalam `app/` menjadi alamat website, dan file `page.js` di dalamnya adalah isi halamannya.

### File pengaturan

| File | Fungsi | Ubah file ini jika... |
| --- | --- | --- |
| `package.json` | Daftar pustaka (`next`, `react`, `react-dom`), perintah `dev` / `build` / `start`, dan `overrides` yang memaksa versi `postcss` yang sudah aman dari celah keamanan | Menambah pustaka JavaScript, lalu jalankan ulang skrip 5 |
| `package-lock.json` | Versi pasti semua pustaka, dibuat otomatis oleh npm | Jangan diedit manual |
| `next.config.mjs` | Pengaturan Next.js: pemeriksaan gaya kode tidak menghentikan build, tombol bulat "N" milik Next.js disembunyikan saat pengembangan | Mengubah perilaku Next.js |
| `jsconfig.json` | Alias `@/` = folder `frontend`, sehingga bisa menulis `import { api } from '@/lib/api'` dari folder mana pun | – |
| `.env.local.example` / `.env.local` | `NEXT_PUBLIC_API_URL`, alamat backend | Backend pindah alamat |
| `public/favicon.svg` | Ikon tab browser | Mengganti ikon |

### Halaman – `frontend/app/`

| File | Fungsi |
| --- | --- |
| `layout.js` | Kerangka semua halaman: bahasa `id`, judul tab, memuat 4 huruf dari Google Fonts, favicon, dan membungkus semua halaman dengan `AuthProvider` |
| `globals.css` | Semua gaya: variabel warna/huruf, tombol, kartu, kolom isian, pesan kesalahan, header, panggung adegan, toast |
| `not-found.js` | Halaman "tidak ditemukan" |
| `page.js` | Beranda tamu |
| `masuk/page.js` | Masuk dan daftar, termasuk validasi per kolom, ringkasan kesalahan, cek nama pengguna langsung, layar "Cek email kamu", tombol Google |
| `lupa-sandi/page.js`, `reset-sandi/page.js`, `verifikasi-email/page.js` | Halaman akun yang dibuka dari email; memakai `SimpleCard` |
| `beranda/page.js` | Beranda pengguna |
| `cari/page.js` | Hasil pencarian |
| `cerita/[id]/page.js` | Halaman cerita |
| `baca/[id]/page.js` | Halaman baca (latar aktif/mati, lebar normal/penuh, komentar) |
| `profil/[username]/page.js` | Profil penulis |
| `tulis/page.js` | Ceritaku |
| `tulis/[id]/page.js` | Detail cerita milik sendiri dan kelola bab |
| `editor/[id]/page.js` | Editor bab (berkas terbesar; fungsi `fromApi` / `toApi` mengubah data API ke bentuk editor dan sebaliknya) |
| `pengaturan/page.js` | Edit profil, akun, dan kata sandi |
| `admin/page.js` | Dashboard admin dengan 8 tab; tiap tab adalah fungsi komponen di file yang sama (`Reports`, `Genres`, `Stickers`, `Backgrounds`, `MemberPhotos`, dan seterusnya) |

### Komponen – `frontend/components/`

Komponen adalah potongan tampilan yang dipakai di beberapa halaman. Mengubah satu komponen berarti mengubah semua halaman yang memakainya.

| File | Isi | Dipakai di |
| --- | --- | --- |
| `ui.js` | `Logo`, `Avatar`, `Footer`, `Loading`, `ErrorBox`, `FieldError`, `FieldOk`, `Empty`, dan ikon `HeartIcon`, `CommentIcon`, `ShareIcon`, `SearchIcon`, `PlusIcon` | Hampir semua halaman |
| `Header.js` | Header situs + menu akun | Beranda, cari, cerita, profil, Ceritaku, detail cerita, pengaturan (beranda tamu, halaman baca, editor, dan admin punya header sendiri) |
| `SearchBox.js` | Kotak cari dengan saran langsung | Header, beranda tamu |
| `StoryCard.js` | Kartu cerita dan `Cover` (sampul atau judul di atas gradasi jika belum ada sampul) | Beranda, profil, cari |
| `StoryHeader.js` | Header cerita (banner, sampul, judul, penulis, aksi, genre, tag, sinopsis) | Halaman cerita dan baca |
| `StoryActions.js` | `ActionBar` (suka, komentar, bagikan), `ReportButton`, `FollowButton` | Header cerita, halaman cerita, halaman baca, profil |
| `SceneView.js` | Penggambar satu adegan, dipakai bersama editor dan halaman baca: `FONTS`, `backgroundStyle`, `ElementContent`, `elementTransform` | Editor, halaman baca |
| `UploadButton.js` | Tombol pilih file → unggah → tunggu diproses → kirim hasil ke halaman | Editor, detail cerita, pengaturan, admin |
| `SimpleCard.js` | Kartu sederhana di tengah layar | Lupa sandi, reset sandi, verifikasi email |

### Fungsi bantu – `frontend/lib/`

| File | Isi |
| --- | --- |
| `api.js` | `API_URL`, simpan/ambil token (`dt48_token`), `api()` untuk memanggil backend dan menerjemahkan kesalahan menjadi `ApiError`, `uploadMedia()`, serta format angka (`fmt`: 1,2 rb), waktu (`timeAgo`: 3 jam lalu), dan inisial nama |
| `auth.js` | `AuthProvider` dan `useAuth()`: menyimpan data pengguna yang sedang masuk, memuat `/api/auth/me` saat halaman dibuka, `signIn`, `signOut` |
| `hooks.js` | `useQuery()` (membaca `?genre=...` dari alamat), `useRequireAuth()` (wajib masuk/admin), `useToast()` (pesan singkat yang hilang sendiri setelah 2,6 detik) |
| `validate.js` | `explainUsername()` dan `explainPassword()`: aturan yang **sama** dengan backend, supaya kesalahan langsung terlihat sebelum dikirim |
