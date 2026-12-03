# 10. Riwayat pengerjaan dan tahap selanjutnya

Dokumen ini mencatat apa saja yang sudah dikerjakan, apa yang belum, keputusan yang masih terbuka, dan rencana memindahkan aplikasi ke AWS. Tujuannya supaya pekerjaan bisa dilanjutkan kapan saja, oleh siapa saja, tanpa harus mengingat percakapan sebelumnya.

## 10.1 Posisi sekarang (Desember 2026)

Versi 1 aplikasi sudah lengkap dan berjalan di laptop Windows dengan MySQL Laragon. Semua fitur di [02-fitur.md](02-fitur.md) yang bertanda ✅ sudah bisa dipakai dan sudah diuji, baik lewat uji cepat backend maupun dengan membuka halamannya di browser. Gambaran ukurannya:

| Bagian | Jumlah |
| --- | --- |
| Tabel database | 22 |
| Alamat API | 79 |
| Halaman website | 15 (ditambah halaman "tidak ditemukan") |
| Kode backend (Python) | sekitar 3.500 baris |
| Kode frontend (JavaScript + CSS) | sekitar 3.000 baris |
| Uji cepat backend | 16 langkah |

Tahap berikutnya yang paling besar adalah **pindah ke AWS** (bagian 10.6). Sebelum itu, ada beberapa pekerjaan wajib yang ditandai prioritas A di bagian 10.3.

## 10.2 Riwayat pengerjaan

Pengerjaan berjalan dalam beberapa tahap. Daftar ini berguna untuk memahami kenapa sebuah bagian dibuat seperti sekarang.

1. **Ide dan riset.** Berawal dari keinginan belajar cloud computing lewat proyek web. Ide yang dipilih: platform cerita fandom JKT48 mirip Wattpad dengan tampilan baca seperti webtoon, dibuat terpisah dari proyek fansite JKT48 (FastAPI). Situs-situs sejenis (terutama Wattpad) dijadikan referensi, misalnya halaman depan untuk tamu dan header cerita berisi banner, sampul, judul, penulis, dan genre.
2. **Desain tampilan.** Kanvas desain dibuat dan diperbaiki beberapa kali: halaman depan tamu bergaya Wattpad, latar adegan yang bisa dipilih dari bawaan atau diunggah sendiri, stiker unggahan pengguna yang bebas posisi dan bisa dimiringkan 0–360°, teks yang bisa diatur transparansinya (stiker wajib transparan), fitur foto profil, sampul, banner cerita, banner profil, suka, bagikan, komentar, dan penulis terpopuler. Logo dipilih dari beberapa putaran alternatif; yang dipakai adalah nomor 20 (Lobster Two Bold Italic). Ditambah 2 foto member PNG di beranda tamu yang bergiliran tiap minggu dan dikelola admin.
3. **Rancangan database dan lingkungan.** Rancangan 22 tabel dan daftar program yang perlu disiapkan, ditulis sebelum kode dibuat.
4. **Pembangunan versi 1.** Seluruh backend, worker, frontend, data contoh, dan skrip `.bat` dibuat sekaligus, lalu diekstrak ke `D:\dometheater`.
5. **Menjalankan di laptop.** Database diganti ke MySQL Laragon (ditambah driver PyMySQL dan tipe waktu `UTCDateTime` supaya zona waktu benar di MySQL). Node.js LTS dipasang supaya `npm` dikenali.
6. **Perbaikan setelah dicoba** (dikirim sebagai update-1 sampai update-3):
   - tautan "Beranda · Genre · Populer" di header dan item "Edit profil" di menu akun dihapus;
   - tagline beranda tamu diganti;
   - pendaftaran wajib konfirmasi email, dengan pengiriman lewat Gmail (SMTP + Sandi Aplikasi);
   - **semua formulir menampilkan kesalahan tepat di bawah kolom yang salah**, karena pendaftaran sempat gagal tanpa penjelasan;
   - foto member di email konfirmasi (1 foto, bergilir mingguan, stok terpisah dari beranda, dikelola admin, ada tombol kirim contoh email);
   - tombol layar penuh di halaman baca, header baca dibuat solid;
   - tombol bulat "N" milik Next.js disembunyikan;
   - isi bab cerita contoh disesuaikan dengan judulnya (`7-perbarui-isi-contoh.bat`).
7. **Dokumentasi dan persiapan GitHub** (tahap ini): folder `docs/`, `AGENTS.md`, uji cepat `backend/tests/uji_cepat.py`, `.gitattributes`, dan perbaikan kecil: kartu yang melayang di beranda tamu sebelumnya berisi komentar karangan (nama pengguna dan jumlah suka buatan) yang akan terlihat seperti komentar asli saat situs online; sekarang kartunya menampilkan 2 cerita tren sungguhan dari database. Skrip `mulai-semua.bat` tidak dipakai; ketiga jendela dibuka satu per satu.

## 10.3 Daftar pekerjaan berikutnya

Pekerjaan berikut belum dibuat. Prioritas **A** sebaiknya selesai sebelum aplikasi dibuka untuk umum; **B** adalah pengembangan fitur; **C** adalah peningkatan mutu yang bisa dikerjakan bertahap.

| Prioritas | Pekerjaan | Kenapa perlu | File utama yang disentuh |
| --- | --- | --- | --- |
| A | Penyimpanan Amazon S3 (`S3Storage`) | Di cloud, isi container bisa hilang setiap kali dijalankan ulang, jadi mode `local` tidak bisa dipakai | `storage.py`, `config.py`, `requirements.txt` (`boto3`) |
| A | Dockerfile untuk backend dan worker | Cara standar menjalankan aplikasi Python di layanan container AWS | file baru `backend/Dockerfile` |
| A | Halaman Aturan Komunitas, Privasi, Bantuan | Pendaftar diminta menyetujui aturan yang halamannya belum ada | halaman baru di `frontend/app/` |
| A | Pembatasan jumlah percobaan (*rate limit*) untuk masuk, daftar, kirim ulang, lupa sandi | Mencegah tebak-tebakan sandi dan spam email | `routers/auth.py` |
| A | Rahasia produksi | `JWT_SECRET` acak, sandi admin kuat, `FRONTEND_URL`/`API_URL` sesuai domain, **tanpa** `--demo` | `.env` di server |
| A | Izin foto member | Pastikan foto yang diunggah boleh dipakai, karena website akan bisa dilihat publik | konten admin |
| B | Penyaringan cerita sesuai umur | Tanggal lahir sudah disimpan; perlu label umur cerita dan aturan tampilnya | `models.py`, `stories.py`, `chapters.py`, halaman tulis |
| B | Tampilan balasan komentar | API sudah menerima `parent_id` | `baca/[id]/page.js` |
| B | Notifikasi | Pemberitahuan komentar baru, pengikut baru, cerita disembunyikan | tabel dan router baru |
| B | Pencarian tag | Kotak cari sudah menyebut tag | `stories.py` (`search`) |
| B | Konversi suara/video (ffmpeg) dan durasi | Ukuran file lebih kecil dan format seragam | `media_processing.py` |
| B | Bersihkan file media yang tidak dipakai lagi | Foto profil lama dan sejenisnya masih tersimpan | `jobs.py` (`cleanup`) |
| B | Jumlah dibaca yang unik | Sekarang muat ulang halaman ikut dihitung | `chapters.py` |
| B | Antrean Amazon SQS (opsional) | Pengganti Azure Queue jika pemrosesan media dipisah ke worker | `jobqueue.py` |
| C | Migrasi database dengan Alembic | `migrations.py` hanya bisa menambah kolom | folder baru `backend/alembic/` |
| C | Uji otomatis di GitHub (CI) | Uji cepat dan `npm run build` berjalan sendiri setiap push | `.github/workflows/` |
| C | Token login di cookie httpOnly | Lebih aman dari pencurian lewat skrip jahat dibanding `localStorage` | `security.py`, `deps.py`, `lib/api.js` |
| C | Pemantauan dan cadangan | Log terpusat, alarm error, cadangan database otomatis | pengaturan AWS |

## 10.4 Keputusan yang masih terbuka

Beberapa hal pernah dibahas tetapi belum diputuskan. Catat keputusannya di dokumen ini setelah dipilih.

| Pertanyaan | Pilihan | Keadaan sekarang |
| --- | --- | --- |
| Layanan AWS untuk backend | ECS Express Mode, ECS Fargate biasa, atau EC2 | Belum dipilih (lihat 10.6) |
| Suka per cerita atau per bab? | Per cerita / per bab | Per cerita |
| Rotasi foto beranda | Antrean melingkar / semua kombinasi pasangan | Antrean melingkar |
| Stiker pengguna | Boleh langsung dipakai pemiliknya / harus disetujui admin dulu | Boleh langsung dipakai pemiliknya, termasuk yang ditolak |
| Aturan umur | Label umur per cerita (misalnya 13+, 17+) dan siapa boleh membaca | Belum dirancang |
| Nama domain | – | Belum ada |

## 10.5 Cara melanjutkan di tempat lain

Bagian ini ditujukan untuk siapa pun yang melanjutkan proyek ini di laptop lain, dengan asisten AI lain, atau setelah lama tidak dibuka.

1. **Ambil kodenya.** `git clone` repositori GitHub proyek ini, lalu ikuti [08-menjalankan-lokal.md](08-menjalankan-lokal.md). File `backend/.env` tidak ada di GitHub, jadi buat ulang dari `backend/.env.example` (skrip 1 melakukannya otomatis) dan isi lagi sandi-sandinya.
2. **Baca konteksnya.** Mulai dari `README.md`, lalu dokumen 01, 02, dan dokumen ini. Asisten AI sebaiknya diminta membaca `AGENTS.md` lebih dulu.
3. **Ubah, uji, catat.** Ikuti resep di [11-panduan-mengubah.md](11-panduan-mengubah.md), jalankan uji cepat dan `npm run build`, lalu perbarui dokumen yang terkait (terutama 02, 05, 06, dan bagian 10.2–10.4 di dokumen ini) sebelum push.

## 10.6 Rencana pindah ke AWS

Rencana ini menjelaskan urutan memindahkan setiap bagian aplikasi ke AWS. Urutannya dibuat dari bagian yang paling sedikit perubahannya, supaya setiap fase bisa dicoba sendiri-sendiri. Layanan AWS cepat berubah, jadi periksa lagi dokumentasi resmi dan harga terbaru sebelum mulai.

Satu catatan penting tentang layanan: **AWS App Runner sudah tidak menerima pelanggan baru sejak 30 April 2026**, dan AWS menyarankan **Amazon ECS Express Mode** sebagai penggantinya untuk menjalankan container web dan API ([pengumuman App Runner](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html), [ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html)). Untuk frontend, AWS Amplify Hosting mendukung Next.js sampai versi 15 ([dukungan Next.js di Amplify](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html)), sesuai versi yang dipakai proyek ini.

```mermaid
flowchart LR
    U["Pengguna"] --> AMP["AWS Amplify Hosting<br/>frontend Next.js"]
    U --> ECS["ECS Express Mode<br/>backend FastAPI"]
    U --> CF["CloudFront<br/>file media"]
    CF --> S3[("Amazon S3")]
    ECS --> RDS[("Amazon RDS for MySQL")]
    ECS --> S3
    ECS --> MAIL["Gmail SMTP atau Amazon SES"]
    WK["Worker<br/>ECS Fargate atau tugas terjadwal"] --> RDS
    WK --> S3
    SEC["Secrets Manager<br/>isi .env"] -.-> ECS
    SEC -.-> WK
```

| Fase | Tujuan | Yang dikerjakan | Hasil |
| --- | --- | --- | --- |
| 0. Persiapan akun | Akun aman dan biaya terkendali | Buat akun AWS, aktifkan MFA untuk akun root, buat user IAM untuk sehari-hari, pasang **AWS Budgets** dengan batas biaya dan alarm email, pilih region (misalnya Asia Pacific Jakarta atau Singapore) | Akun siap dan ada peringatan sebelum biaya membengkak |
| 1. Database | Data pindah ke database terkelola | Buat Amazon RDS for MySQL ukuran kecil, buat database `dometheater48` (utf8mb4), batasi akses hanya dari backend/worker | `DATABASE_URL` baru; jalankan `python -m app.seed` **tanpa** `--demo` |
| 2. Penyimpanan file | File tidak hilang saat container dijalankan ulang | Tulis kelas `S3Storage` (lihat [11-panduan-mengubah.md](11-panduan-mengubah.md#1112-menambah-penyimpanan-amazon-s3)), buat bucket S3 privat, pasang CloudFront untuk wadah `media` | `STORAGE_BACKEND=s3`; gambar tampil dari alamat CloudFront |
| 3. Backend | API bisa diakses dari internet | Tulis `backend/Dockerfile`, unggah image ke Amazon ECR, buat layanan ECS Express Mode dengan health check `/api/health`, simpan isi `.env` di Secrets Manager | Alamat HTTPS backend; isi `API_URL` |
| 4. Worker | Tugas terjadwal tetap berjalan | Jalankan image yang sama dengan perintah `python -m app.worker` sebagai layanan ECS Fargate tanpa load balancer, atau pecah tugasnya menjadi tugas terjadwal EventBridge Scheduler | Peringkat, giliran foto, bersih-bersih berjalan |
| 5. Frontend | Website bisa dibuka publik | Hubungkan repositori GitHub ke AWS Amplify Hosting dengan folder aplikasi `frontend`, isi `NEXT_PUBLIC_API_URL` dengan alamat backend | Alamat website publik; isi `FRONTEND_URL` di backend supaya CORS dan tautan email benar |
| 6. Email | Email terkirim dengan andal | Tetap memakai Gmail SMTP, atau pindah ke Amazon SES (verifikasi domain dan minta akses produksi) | Email konfirmasi sampai ke pengguna |
| 7. Domain dan HTTPS | Alamat yang mudah diingat | Beli domain, arahkan lewat Route 53 atau pengelola domain, pasang sertifikat lewat ACM | `dometheater48.<domain>` |
| 8. Pemantauan | Tahu jika ada masalah | Periksa log di CloudWatch, pasang alarm error, aktifkan cadangan otomatis RDS | Aplikasi siap dipakai orang lain |

Selama pindah, aplikasi di laptop tetap bisa dipakai seperti biasa, karena semua perbedaan diatur lewat `.env`.
