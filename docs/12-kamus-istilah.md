# 12. Kamus istilah

Dokumen ini menjelaskan istilah teknis yang muncul di dokumentasi dan kode, dengan bahasa sehari-hari. Istilahnya dikelompokkan menurut bidang supaya mudah dicari; istilah khusus produk (adegan, elemen, slot, dan seterusnya) ada di [01-tujuan-dan-konsep.md](01-tujuan-dan-konsep.md#14-istilah-dalam-aplikasi).

## Web secara umum

| Istilah | Arti |
| --- | --- |
| Frontend | Bagian aplikasi yang dilihat dan disentuh pengguna di browser (folder `frontend/`) |
| Backend | Bagian aplikasi di server yang menyimpan data dan menjalankan aturan (folder `backend/`) |
| API | Daftar "pintu" yang bisa dipanggil frontend untuk meminta atau mengubah data, misalnya `GET /api/stories` |
| HTTP, metode GET/POST/PATCH/PUT/DELETE | Bahasa percakapan browser dengan server. Metode menunjukkan maksudnya: ambil, buat, ubah sebagian, ganti semua, hapus |
| JSON | Format teks terstruktur untuk bertukar data, contohnya `{"title": "Bab 1"}` |
| localhost, port | `localhost` berarti "komputer ini sendiri". Port adalah nomor pintu di komputer itu: frontend di 3000, backend di 8000 |
| Kode status | Angka jawaban server: 200 berhasil, 400 isian salah, 401 belum masuk, 403 tidak berhak, 404 tidak ditemukan, 422 format salah |
| localStorage | Tempat penyimpanan kecil di browser; dipakai untuk token login (`dt48_token`) dan pilihan tampilan baca |

## Backend dan data

| Istilah | Arti |
| --- | --- |
| Python, virtual environment (`.venv`) | Bahasa pemrograman backend. Virtual environment adalah folder berisi Python dan pustaka khusus proyek ini, supaya tidak bercampur dengan proyek lain |
| Pustaka (library, package) | Kode siap pakai buatan orang lain, dipasang lewat `pip` (Python) atau `npm` (JavaScript) |
| FastAPI | Kerangka Python untuk membuat API |
| Uvicorn | Program yang menjalankan aplikasi FastAPI dan menerima permintaan di port 8000 |
| Router | File yang mengelompokkan alamat-alamat API sejenis (folder `routers/`) |
| Pydantic | Pemeriksa bentuk data: memastikan isian yang dikirim punya tipe yang benar sebelum diproses |
| Database, tabel, baris, kolom | Database adalah tempat data tersusun; tabel seperti lembar Excel, baris adalah satu data, kolom adalah jenis isiannya |
| Foreign key | Kolom yang menunjuk ke baris di tabel lain, misalnya `stories.author_id` menunjuk ke `users.id` |
| UUID | Kode acak 128-bit sebagai id, praktis tidak mungkin kembar |
| SQLAlchemy (ORM) | Pustaka yang membuat tabel database bisa dipakai sebagai kelas Python, sehingga tidak perlu menulis SQL manual |
| Migrasi | Perubahan struktur database yang sudah berisi data, misalnya menambah kolom |
| Seed | Mengisi database kosong dengan data awal atau data contoh |
| Worker | Program latar belakang yang mengerjakan tugas terjadwal tanpa dipicu pengguna |
| Antrean (queue) | Daftar tunggu pekerjaan; backend menitipkan pekerjaan, worker mengambilnya satu per satu |
| Mode inline | Pekerjaan dikerjakan backend sendiri saat itu juga, tanpa antrean |
| Swagger UI (`/docs`) | Halaman dokumentasi API otomatis dari FastAPI, sekaligus tempat mencoba API |

## Frontend

| Istilah | Arti |
| --- | --- |
| Node.js, npm | Node.js menjalankan JavaScript di luar browser; npm memasang pustaka JavaScript |
| React | Pustaka untuk menyusun tampilan dari potongan-potongan (komponen) |
| Next.js, App Router | Kerangka di atas React. Dengan App Router, setiap folder di `app/` menjadi alamat halaman |
| Client component (`'use client'`) | Komponen yang dijalankan di browser; semua halaman proyek ini memakai jenis ini |
| Komponen | Potongan tampilan yang bisa dipakai ulang, misalnya `Header` atau `SceneView` |
| Build | Proses mengubah kode frontend menjadi versi siap pakai (`npm run build`); juga cara memeriksa ada tidaknya kesalahan |
| Variabel CSS | Nama yang mewakili nilai gaya, misalnya `--red` untuk `#E11D48` |
| `cqw` (container query width) | Satuan ukuran CSS: 1 cqw = 1% lebar wadahnya. Dipakai supaya isi adegan membesar dan mengecil bersama panggung |
| WebP | Format gambar yang lebih kecil dari PNG/JPEG dengan mutu hampir sama |
| Transparan (kanal alfa) | Bagian gambar yang tembus pandang, seperti latar kosong pada PNG stiker |

## Keamanan

| Istilah | Arti |
| --- | --- |
| Hash, bcrypt, SHA-256 | Hash mengacak data satu arah sehingga tidak bisa dikembalikan, hanya bisa dicocokkan. bcrypt dipakai untuk sandi, SHA-256 untuk token email |
| Token login, JWT | Bukti sudah masuk yang dibawa setiap permintaan. JWT berisi id pengguna dan tanggal kedaluwarsa, ditandatangani dengan `JWT_SECRET` |
| Token sekali pakai | Kode acak di tautan email yang hanya bisa dipakai satu kali dan punya batas waktu |
| CORS | Aturan browser tentang website mana yang boleh memanggil API kita |
| Rate limit | Pembatasan jumlah percobaan dalam waktu tertentu, untuk mencegah tebak sandi atau spam |
| Cookie httpOnly | Tempat menyimpan token yang tidak bisa dibaca skrip di halaman, lebih aman dari `localStorage` |
| `.env`, environment variable | Pengaturan dan rahasia yang dibaca aplikasi saat mulai. Tidak disimpan di GitHub |

## Email

| Istilah | Arti |
| --- | --- |
| SMTP | Protokol standar untuk mengirim email lewat server email seperti Gmail |
| STARTTLS (port 587) | Cara SMTP mengenkripsi koneksi supaya sandi dan isi email tidak terbaca di jalan |
| Sandi Aplikasi (App Password) | Sandi 16 huruf khusus untuk satu aplikasi, dibuat di akun Google; butuh Verifikasi 2 Langkah |
| Multipart, Content-ID (CID) | Email bisa berisi beberapa bagian (teks, HTML, gambar). Gambar yang ditempel diberi Content-ID, lalu HTML memanggilnya dengan `cid:...` |

## Git dan GitHub

| Istilah | Arti |
| --- | --- |
| Git, repositori | Git mencatat riwayat perubahan kode; repositori adalah folder proyek beserta riwayatnya |
| Commit | Satu titik simpan berisi perubahan dan pesannya |
| Push, clone | Push mengirim commit ke GitHub; clone mengambil salinan repositori dari GitHub |
| `.gitignore` | Daftar file yang tidak boleh ikut dicatat Git |
| CRLF / LF | Cara menandai akhir baris: CRLF gaya Windows, LF gaya Linux. File `.bat` butuh CRLF |
| CI (Continuous Integration) | Uji otomatis yang berjalan setiap kali kode di-push |

## Cloud

| Istilah | Arti |
| --- | --- |
| Cloud computing | Memakai komputer, database, dan penyimpanan milik penyedia (misalnya AWS) lewat internet, dibayar sesuai pemakaian |
| Region | Lokasi pusat data penyedia cloud, misalnya Jakarta atau Singapore |
| Container, image, Docker | Image adalah paket berisi aplikasi beserta semua kebutuhannya; container adalah image yang sedang berjalan; Docker adalah alat pembuatnya |
| Amazon ECR | Tempat menyimpan image container di AWS |
| Amazon ECS, Fargate, ECS Express Mode | ECS menjalankan container; Fargate menjalankannya tanpa perlu mengurus server; Express Mode menyiapkan load balancer, HTTPS, dan penskalaan otomatis untuk aplikasi web/API |
| Load balancer | Pembagi lalu lintas ke satu atau beberapa container |
| Amazon RDS | Database terkelola (MySQL, PostgreSQL) di AWS |
| Amazon S3, CloudFront | S3 menyimpan file; CloudFront menyebarkan file ke lokasi terdekat pengguna supaya cepat |
| Amazon SQS | Layanan antrean di AWS |
| Amazon SES | Layanan pengiriman email di AWS |
| AWS Amplify Hosting | Layanan untuk menjalankan website (termasuk Next.js) langsung dari repositori GitHub |
| EventBridge Scheduler | Penjadwal di AWS, misalnya "jalankan tugas ini setiap jam" |
| Secrets Manager | Tempat menyimpan rahasia (pengganti `.env`) di AWS |
| CloudWatch | Tempat melihat log dan memasang alarm di AWS |
| IAM, IAM role, MFA | IAM mengatur siapa boleh apa di akun AWS; role adalah izin yang diberikan ke layanan; MFA adalah verifikasi dua langkah |
| AWS Budgets | Alarm biaya yang mengirim peringatan jika tagihan mendekati batas |
| Azure Blob Storage, Azure Queue, Azurite | Penyimpanan file dan antrean di Microsoft Azure; Azurite adalah tiruannya untuk dicoba di laptop |
| Laragon, phpMyAdmin | Laragon menyediakan MySQL di Windows; phpMyAdmin adalah halaman web untuk melihat dan mengelola isi MySQL |
