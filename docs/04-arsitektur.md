# 4. Arsitektur

Dokumen ini menjelaskan bagian-bagian aplikasi dan cara mereka saling berbicara. Arsitektur di sini berarti "denah" aplikasi: program apa saja yang berjalan, data disimpan di mana, dan siapa memanggil siapa. Denah ini penting karena setiap kotaknya nanti dipindahkan ke layanan cloud yang berbeda.

## 4.1 Gambaran besar

Saat dijalankan di laptop, ada tiga program yang hidup bersamaan (karena itu dibuka 3 jendela): **frontend**, **backend**, dan **worker**. Ketiganya memakai satu database MySQL dan satu folder penyimpanan file. Diagram berikut menunjukkan hubungannya.

```mermaid
flowchart LR
    B["Browser pengguna"] -->|"1. ambil halaman (port 3000)"| F["Frontend<br/>Next.js"]
    B -->|"2. minta & kirim data JSON (port 8000, /api/...)"| A["Backend API<br/>FastAPI"]
    B -->|"3. ambil gambar, suara, video"| S[("Penyimpanan file<br/>folder storage_data / Azure Blob")]
    A --> D[("Database<br/>MySQL")]
    A --> S
    A -->|"kirim email"| E["Email<br/>SMTP Gmail atau dev_emails.log"]
    A -->|"mode azure: titip pekerjaan"| Q[["Antrean<br/>Azure Queue"]]
    W["Worker<br/>tugas terjadwal"] --> D
    W --> S
    Q --> W
```

Cara membaca diagram di atas, dari kiri ke kanan:

1. Browser mengambil *kerangka* halaman dari frontend (Next.js) di port 3000. Kerangka itu berisi kode JavaScript yang menggambar tampilan.
2. Kode JavaScript di browser lalu meminta *isi* halaman (cerita, bab, komentar) langsung ke backend di port 8000. Backend menjawab dalam format **JSON**, yaitu teks terstruktur seperti `{"title": "Setlist Terakhir"}` yang mudah dibaca program.
3. Gambar, suara, dan video diambil browser langsung dari penyimpanan file. Di laptop, file itu dilayani backend lewat alamat `http://localhost:8000/files/media/...`.

Worker tidak dipanggil oleh browser sama sekali. Ia berjalan sendiri, membaca jam, lalu mengerjakan tugas terjadwal ke database dan penyimpanan file.

## 4.2 Bagian-bagian aplikasi

Setiap bagian di bawah ini dijelaskan dengan urutan yang sama: tujuannya, cara kerjanya, hasilnya, dan apa yang akan terjadi padanya saat pindah ke cloud.

### Frontend (Next.js) – folder `frontend/`

- **Tujuan**: menampilkan semua halaman website dan menerima klik serta ketikan pengguna.
- **Cara kerja**: Next.js 15 dengan React 19. Semua halaman ditulis sebagai *client component* (diawali `'use client'`), artinya tampilan dibuat di browser, lalu data diambil dari backend memakai fungsi `api()` di `frontend/lib/api.js`. Alamat backend dibaca dari `NEXT_PUBLIC_API_URL` di `frontend/.env.local`.
- **Hasil**: website di `http://localhost:3000`.
- **Selanjutnya**: di cloud, frontend di-*build* (`npm run build`) lalu dijalankan di layanan hosting web, misalnya AWS Amplify Hosting. Nilai `NEXT_PUBLIC_API_URL` diganti dengan alamat backend online.

### Backend API (FastAPI) – folder `backend/app/`

- **Tujuan**: satu-satunya pintu ke data. Semua aturan (siapa boleh apa, batas karakter, validasi file) diperiksa di sini, bukan hanya di tampilan, supaya tidak bisa dilewati.
- **Cara kerja**: FastAPI menerima permintaan HTTP di alamat `/api/...`. Setiap alamat diarahkan ke sebuah fungsi di folder `routers/` (misalnya `routers/stories.py`). Fungsi itu membaca atau menulis database lewat **SQLAlchemy**, yaitu pustaka yang membuat tabel database bisa dipakai sebagai objek Python (`Story`, `Chapter`, dan seterusnya, di `models.py`). Pengguna yang sedang masuk dikenali dari *token login* di header `Authorization` (lihat bagian 4.5).
- **Hasil**: API di `http://localhost:8000`, dengan halaman dokumentasi otomatis di `http://localhost:8000/docs`. Daftar lengkap alamatnya ada di [06-api.md](06-api.md).
- **Selanjutnya**: di cloud, backend dijalankan sebagai *container* (paket aplikasi beserta Python dan pustakanya), misalnya di AWS App Runner atau ECS Fargate.

### Database (MySQL) – data teks dan angka

- **Tujuan**: menyimpan semua data selain file: akun, cerita, bab, adegan, komentar, laporan, pengaturan.
- **Cara kerja**: 22 tabel yang didefinisikan di `backend/app/models.py`. Tabel dibuat otomatis saat backend, worker, atau seed dijalankan (`create_all`). Kolom yang ditambahkan belakangan dipasang oleh `migrations.py` (lihat [09-alur-penting.md](09-alur-penting.md#911-migrasi-kolom-sederhana)).
- **Hasil**: database `dometheater48` di MySQL Laragon, bisa dilihat lewat phpMyAdmin. Rincian tabel ada di [05-database.md](05-database.md).
- **Selanjutnya**: di cloud memakai Amazon RDS for MySQL. Cukup ganti `DATABASE_URL` di `.env`.

### Penyimpanan file – `backend/app/storage.py`

- **Tujuan**: menyimpan file unggahan (foto profil, sampul, latar, stiker, gambar, suara, video, foto member).
- **Cara kerja**: ada tiga "wadah" (*container*): `uploads-raw` untuk file mentah yang baru diunggah (privat), `media` untuk file yang sudah diolah dan boleh dilihat publik, dan `backup` (disiapkan, belum dipakai). Kode punya dua kelas dengan fungsi yang sama (`save`, `read`, `delete`, `list`, `public_url`): `LocalStorage` (folder `backend/storage_data/`) dan `AzureBlobStorage`. Mana yang dipakai ditentukan `STORAGE_BACKEND`.
- **Hasil**: file siap tampil dengan alamat publik, misalnya `http://localhost:8000/files/media/sampul/<id>.webp`.
- **Selanjutnya**: untuk AWS perlu ditambah kelas ketiga, `S3Storage`, dengan lima fungsi yang sama memakai pustaka `boto3`. Ditambah Amazon CloudFront supaya file cepat diakses.

### Pengolah media dan antrean – `media_processing.py`, `jobqueue.py`

- **Tujuan**: merapikan setiap gambar yang diunggah supaya ukurannya seragam dan ringan.
- **Cara kerja**: gambar dibuka dengan Pillow, diputar sesuai data kamera, dicek transparansinya (stiker dan foto member beranda wajib transparan), dipotong atau dikecilkan sesuai jenisnya, lalu disimpan ulang sebagai **WebP** (format gambar yang lebih kecil dari PNG/JPEG). Penyimpanan ulang ini juga membuang data tersembunyi foto seperti lokasi GPS. Suara dan video disalin apa adanya. Pemrosesan bisa dijalankan dengan dua cara, ditentukan `QUEUE_BACKEND`:
  - `inline` (bawaan): backend memproses file sendiri sesaat setelah menjawab unggahan.
  - `azure`: backend hanya menitipkan pesan "tolong proses file X" ke **antrean** (Azure Queue Storage), lalu worker mengambil dan memprosesnya. Antrean berguna supaya backend tidak berat saat banyak orang mengunggah sekaligus.
- **Hasil**: baris di tabel `media` berstatus `siap` dan berisi alamat file hasil olahan, atau `gagal` beserta alasannya.
- **Selanjutnya**: untuk AWS perlu adapter antrean Amazon SQS di `jobqueue.py`. Alur lengkapnya ada di [09-alur-penting.md](09-alur-penting.md#93-unggah-dan-olah-media).

### Worker – `backend/app/worker.py`

- **Tujuan**: mengerjakan tugas yang tidak dipicu oleh klik pengguna.
- **Cara kerja**: program yang terus berputar setiap 3 detik. Di setiap putaran ia memeriksa jam (WIB) dan menjalankan tugas yang sudah waktunya: peringkat penulis (tiap jam), giliran foto member (tiap pergantian minggu), bersih-bersih (tiap hari pukul 03.00), dan pemrosesan antrean (hanya mode `azure`). Jika satu tugas error, worker mencatat errornya dan tetap berjalan.
- **Hasil**: data peringkat selalu segar, foto member berganti tiap Senin, sampah data terhapus.
- **Selanjutnya**: di cloud, tugas terjadwal bisa dipisah menjadi fungsi kecil yang dipanggil Amazon EventBridge Scheduler, atau worker dijalankan sebagai container sendiri.

### Email – `emailer.py` dan `mail.py`

- **Tujuan**: mengirim email konfirmasi akun, konfirmasi ganti email, dan reset sandi.
- **Cara kerja**: `mail.py` menyusun isi email (versi teks biasa dan versi HTML berdesain, ditambah foto member minggu ini yang ditempel di dalam email). `emailer.py` mengirimnya lewat **SMTP**, yaitu protokol standar pengiriman email, ke server email seperti Gmail. Jika `SMTP_HOST` kosong, email tidak dikirim, tetapi dicetak di jendela backend dan disimpan di `backend/dev_emails.log` supaya tautannya tetap bisa diklik. Jika pengiriman gagal, pendaftaran tetap berhasil dan kegagalannya dicatat di log dengan tanda "GAGAL DIKIRIM".
- **Hasil**: email sampai ke kotak masuk pengguna, atau tercatat di log.
- **Selanjutnya**: di cloud bisa tetap memakai Gmail, atau pindah ke Amazon SES (cukup ganti isi `SMTP_*` di `.env`, karena SES juga menyediakan SMTP).

## 4.3 Contoh perjalanan satu permintaan

Supaya gambaran di atas lebih nyata, diagram berikut mengikuti apa yang terjadi ketika seseorang membuka halaman baca sebuah bab.

```mermaid
sequenceDiagram
    participant Br as Browser
    participant Fe as Frontend (Next.js)
    participant Be as Backend (FastAPI)
    participant Db as MySQL
    participant Fs as Penyimpanan file
    Br->>Fe: buka /baca/123
    Fe-->>Br: kode halaman baca
    Br->>Be: GET /api/chapters/123 (+ token jika sudah masuk)
    Be->>Db: ambil bab, adegan, elemen, latar, stiker
    Be->>Db: tambah jumlah dibaca, simpan bab terakhir pembaca
    Be-->>Br: JSON berisi adegan + alamat file
    Br->>Fs: ambil gambar latar, stiker, suara, video
    Br->>Be: GET /api/chapters/123/comments
    Be-->>Br: daftar komentar
```

## 4.4 Pengaturan lewat file `.env`

File `backend/.env` adalah tempat semua pengaturan backend dan worker. File ini dibuat dari `backend/.env.example` oleh `1-siapkan-backend.bat` dan **tidak boleh di-push ke GitHub** karena berisi sandi. Tabel berikut menjelaskan setiap baris yang bisa diisi; jika sebuah baris tidak ada, nilai bawaan yang dipakai.

| Nama | Nilai bawaan | Fungsi |
| --- | --- | --- |
| `DATABASE_URL` | contoh: `mysql+pymysql://root:@localhost:3306/dometheater48?charset=utf8mb4` | Alamat database. Format: `jenis+driver://user:sandi@host:port/nama_database`. PostgreSQL juga bisa: `postgresql+psycopg://...` |
| `JWT_SECRET` | `dev-secret-ganti-saya` | Kunci rahasia untuk menandatangani token login. **Wajib diganti** dengan teks acak panjang di server sungguhan |
| `JWT_DAYS` | `14` | Berapa hari token login berlaku |
| `STORAGE_BACKEND` | `local` | `local` = folder `backend/storage_data`; `azure` = Azure Blob Storage / Azurite |
| `STORAGE_CONNECTION_STRING` | `UseDevelopmentStorage=true` | Alamat dan kunci Azure Storage (hanya untuk mode `azure`; nilai bawaan ini menunjuk ke Azurite) |
| `LOCAL_STORAGE_DIR` | `backend/storage_data` | Folder penyimpanan untuk mode `local` |
| `QUEUE_BACKEND` | `inline` | `inline` = media diproses backend langsung; `azure` = lewat antrean, diproses worker |
| `QUEUE_NAME` | `media-jobs` | Nama antrean untuk mode `azure` |
| `API_URL` | `http://localhost:8000` | Alamat publik backend; dipakai untuk membuat alamat file di mode `local` |
| `FRONTEND_URL` | `http://localhost:3000` | Alamat publik website; dipakai untuk tautan di email dan izin CORS |
| `GOOGLE_CLIENT_ID` | kosong | Client ID Google untuk tombol "Masuk dengan Google". Kosong = tombol tidak muncul |
| `SMTP_HOST` | kosong | Server email, misalnya `smtp.gmail.com`. Kosong = email hanya dicatat di `dev_emails.log` |
| `SMTP_PORT` | `587` | Port SMTP (587 = STARTTLS, koneksi dienkripsi) |
| `SMTP_USER` / `SMTP_PASSWORD` | kosong | Akun pengirim. Untuk Gmail, sandinya adalah **Sandi Aplikasi** 16 huruf, bukan sandi Gmail biasa |
| `EMAIL_FROM` | kosong (memakai `SMTP_USER`) | Nama dan alamat pengirim, misalnya `dometheater48 <emailkamu@gmail.com>` |
| `ADMIN_EMAIL` / `ADMIN_USERNAME` / `ADMIN_PASSWORD` | `admin@dometheater48.local` / `admin` / `admin12345` | Akun admin pertama, dibuat **sekali** saat database diisi. Mengubah baris ini setelahnya tidak mengubah akun yang sudah ada |

Frontend hanya punya satu pengaturan, di `frontend/.env.local`: `NEXT_PUBLIC_API_URL` (bawaan `http://localhost:8000`). Awalan `NEXT_PUBLIC_` berarti nilai ini ikut dikirim ke browser, jadi jangan pernah menaruh rahasia di sana.

## 4.5 Keamanan dasar

Bagian ini merangkum cara aplikasi melindungi akun dan data. Semua pemeriksaan dilakukan di backend, karena tampilan di browser bisa diubah oleh siapa saja.

- **Kata sandi** tidak pernah disimpan apa adanya. Yang disimpan adalah hasil *hash* bcrypt: sandi diacak satu arah sehingga tidak bisa dikembalikan, hanya bisa dicocokkan (`security.py`).
- **Token login** berbentuk **JWT** (*JSON Web Token*): teks berisi id pengguna dan tanggal kedaluwarsa (14 hari) yang ditandatangani dengan `JWT_SECRET`. Browser menyimpannya di `localStorage` dengan nama `dt48_token` dan mengirimnya di setiap permintaan sebagai `Authorization: Bearer <token>`. Backend menolak token yang tanda tangannya salah, sudah kedaluwarsa, atau milik akun yang diblokir.
- **Token sekali pakai** untuk konfirmasi email dan reset sandi: yang dikirim ke email adalah token asli, yang disimpan di database hanya hash SHA-256-nya. Token punya batas waktu dan ditandai sudah dipakai setelah diklik.
- **Hak akses** diperiksa per alamat API memakai `deps.py`: `optional_user` (boleh tamu), `current_user` (wajib masuk), `admin_user` (wajib admin). Fungsi pengubah data juga memeriksa kepemilikan, misalnya "Ini bukan ceritamu".
- **CORS** (*Cross-Origin Resource Sharing*) adalah aturan browser tentang website mana yang boleh memanggil API ini. Backend hanya mengizinkan `FRONTEND_URL`, `http://localhost:3000`, dan `http://127.0.0.1:3000` (`main.py`).
- **File unggahan** diperiksa jenis dan ukurannya, lalu gambar disimpan ulang sebagai WebP. File mentah dihapus setelah diproses.
- **Isi adegan** dibersihkan: hanya kunci gaya yang dikenal (`font`, `size`, `color`, `box`, `width`, `align`, `bold`, `italic`) yang disimpan, dan file di adegan harus milik penulis cerita itu.

## 4.6 Alamat saat berjalan di laptop

Saat ketiga program berjalan, alamat-alamat berikut bisa dibuka di browser:

| Alamat | Isi |
| --- | --- |
| http://localhost:3000 | Website dometheater48 |
| http://localhost:8000/docs | Dokumentasi API otomatis; setiap alamat API bisa dicoba langsung dari sini |
| http://localhost:8000/api/health | Cek cepat backend hidup: `{"ok": true, "storage": "local", "queue": "inline"}` |
| http://localhost:8000/files/media/... | File hasil olahan (mode `local`) |
| http://localhost/phpmyadmin (dari Laragon) | Melihat isi database |

## 4.7 Pemetaan ke cloud

Tabel ini merangkum setiap bagian aplikasi di tiga tempat: di laptop sekarang, di Azure (sudah didukung kode karena rancangan awal memakai Azure), dan di AWS (rencana). Langkah pindahnya dibahas di [10-riwayat-dan-tahap-selanjutnya.md](10-riwayat-dan-tahap-selanjutnya.md#106-rencana-pindah-ke-aws).

| Bagian | Laptop (sekarang) | Azure (kode sudah ada) | AWS (rencana) |
| --- | --- | --- | --- |
| Frontend | `npm run dev` | Azure Static Web Apps / App Service | AWS Amplify Hosting |
| Backend | `uvicorn` | Azure App Service / Container Apps | AWS App Runner atau ECS Fargate |
| Database | MySQL Laragon | Azure Database for MySQL/PostgreSQL | Amazon RDS for MySQL |
| File | `backend/storage_data` | Azure Blob Storage ✅ | Amazon S3 + CloudFront (perlu `S3Storage`) |
| Antrean media | `inline` | Azure Queue Storage ✅ | Amazon SQS (perlu adapter) |
| Worker | `python -m app.worker` | Container Apps job | EventBridge Scheduler + Lambda, atau container ECS |
| Email | Gmail SMTP | Gmail / layanan email | Amazon SES (SMTP) |
| Rahasia (.env) | file `.env` | App Settings / Key Vault | AWS Secrets Manager / Parameter Store |
| Pemantauan | jendela terminal | Application Insights | Amazon CloudWatch |
