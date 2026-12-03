# 8. Menjalankan di laptop

Dokumen ini adalah panduan memasang dan menjalankan dometheater48 di laptop Windows, dari nol sampai website terbuka di browser, ditambah cara mengaktifkan email sungguhan, menjalankan uji, dan mengatasi masalah yang pernah muncul. Semua contoh memakai folder proyek `D:\dometheater`.

## 8.1 Yang perlu terpasang

Aplikasi ini butuh empat program di laptop. Setelah dipasang, cek versinya dengan membuka Command Prompt (tekan tombol Windows, ketik `cmd`, Enter) lalu ketik perintah di kolom "Cek".

| Program | Untuk apa | Cek |
| --- | --- | --- |
| Python 3.12 (dari python.org, centang **Add python.exe to PATH** saat memasang) | Menjalankan backend dan worker | `py -3.12 --version` |
| Node.js versi LTS (dari nodejs.org) | Menjalankan frontend | `node -v` dan `npm -v` |
| Laragon | Menyediakan MySQL dan phpMyAdmin | Buka Laragon, klik **Start All** |
| Git (dari git-scm.com) | Menyimpan kode ke GitHub | `git --version` |

## 8.2 Persiapan pertama kali (sekali saja)

Persiapan ini menyiapkan database, backend, dan frontend. Cukup dilakukan sekali; setelahnya langsung ke bagian 8.3 setiap kali ingin membuka website.

**Langkah 1 – Buat database kosong.** Buka Laragon dan klik **Start All** sampai MySQL menyala. Buka phpMyAdmin di browser (biasanya http://localhost/phpmyadmin) dan masuk dengan user `root` tanpa sandi. Klik **New** (Baru) di kolom kiri, isi nama database `dometheater48`, pilih collation `utf8mb4_unicode_ci` supaya emoji dan huruf khusus tersimpan benar, lalu klik **Create**. Hasilnya: database kosong bernama `dometheater48` muncul di kolom kiri.

**Langkah 2 – Siapkan backend dan isi database.** Buka folder `D:\dometheater` di File Explorer, klik dua kali `1-siapkan-backend.bat`, dan tunggu sampai muncul tulisan "Selesai" (beberapa menit, karena memasang pustaka Python). Skrip ini membuat folder `backend\.venv` dan file `backend\.env`. Buka `D:\dometheater\backend\.env` dengan Notepad atau VS Code, lalu periksa dua baris ini:

```ini
DATABASE_URL=mysql+pymysql://root:@localhost:3306/dometheater48?charset=utf8mb4
JWT_SECRET=ganti-dengan-teks-acak-yang-panjang-sekali
```

Baris pertama sudah benar untuk Laragon bawaan (user `root`, tanpa sandi). Jika MySQL-mu bersandi, tulis sandinya setelah `root:`. Ganti `JWT_SECRET` dengan teks acak yang panjang, lalu simpan. Setelah itu klik dua kali `2-isi-database.bat`. Hasilnya: jendela menampilkan "Tabel dan data awal siap" dan "Data demo dibuat", dan phpMyAdmin menampilkan 22 tabel di database `dometheater48`.

**Langkah 3 – Siapkan frontend.** Masih di `D:\dometheater`, klik dua kali `5-siapkan-frontend.bat` dan tunggu `npm install` selesai. Skrip ini membuat `frontend\.env.local` (berisi alamat backend) dan folder `frontend\node_modules`. Hasilnya: semua bahan sudah siap. Selanjutnya jalankan aplikasinya seperti di bagian 8.3.

## 8.3 Menjalankan setiap hari (3 jendela)

Setiap kali ingin membuka website, ada tiga program yang dijalankan di tiga jendela terpisah. Ketiga jendela harus tetap terbuka selama website dipakai.

**Langkah 1 – Nyalakan MySQL.** Buka Laragon dan klik **Start All**. Tanpa ini, backend tidak bisa membaca database.

**Langkah 2 – Buka tiga jendela.** Di folder `D:\dometheater`, klik dua kali ketiga skrip ini satu per satu:

| Jendela | Skrip | Tanda berhasil |
| --- | --- | --- |
| 1 – Backend | `3-jalankan-backend.bat` | `Application startup complete.` dan `Uvicorn running on http://127.0.0.1:8000` |
| 2 – Worker | `4-jalankan-worker.bat` | `[worker 10:15:00] mulai (antrean: inline, penyimpanan: local)` lalu `peringkat dihitung ulang` |
| 3 – Frontend | `6-jalankan-frontend.bat` | `Ready` dan `Local: http://localhost:3000` |

Backend dan frontend **wajib** jalan. Worker boleh tidak dijalankan sebentar, tetapi tanpa worker peringkat penulis tidak diperbarui, foto member tidak berganti tiap minggu, dan data kedaluwarsa tidak dibersihkan.

**Langkah 3 – Buka website.** Buka http://localhost:3000 di browser. Untuk berhenti, tekan `Ctrl + C` di setiap jendela (jawab `Y` jika ditanya) atau tutup jendelanya. Selanjutnya, saat mengubah kode: perubahan file Python langsung dimuat ulang oleh backend (berkat `--reload`), perubahan file frontend langsung tampil di browser, tetapi perubahan `.env` dan `worker.py` baru berlaku setelah jendela yang bersangkutan ditutup dan skripnya dijalankan lagi.

## 8.4 Akun untuk mencoba

Data contoh menyediakan akun-akun berikut. Akun ini hanya ada di database laptop.

| Peran | Nama pengguna | Sandi |
| --- | --- | --- |
| Admin | `admin` | `admin12345` (dari `ADMIN_PASSWORD` di `.env` saat database diisi) |
| Penulis contoh | `rindu.oshi`, `malam.jumat48`, `ketawa.dulu`, `senja.biru` | `demo12345` |

Akun admin memakai email `admin@dometheater48.local`, yang tidak bisa menerima email. Untuk mencoba fitur email, ganti dulu email admin ke email sungguhan lewat `/pengaturan` (tautan konfirmasi dikirim ke email baru itu).

## 8.5 Mengaktifkan email sungguhan (Gmail)

Tanpa pengaturan email, semua email hanya dicatat di `backend\dev_emails.log` dan tautannya bisa disalin dari sana. Supaya email benar-benar terkirim lewat Gmail, ikuti tiga langkah berikut.

**Langkah 1 – Aktifkan Verifikasi 2 Langkah.** Buka https://myaccount.google.com/security dengan akun Gmail yang akan dipakai mengirim, lalu aktifkan **Verifikasi 2 Langkah**. Google mewajibkan ini sebelum mengizinkan Sandi Aplikasi.

**Langkah 2 – Buat Sandi Aplikasi.** Buka https://myaccount.google.com/apppasswords, isi nama aplikasi (misalnya `dometheater48`), klik **Buat**, lalu salin 16 huruf yang muncul. Sandi Aplikasi adalah sandi khusus untuk satu program; Gmail biasa tidak bisa dipakai langsung oleh aplikasi. Jangan bagikan sandi ini ke siapa pun, karena siapa saja yang memegangnya bisa mengirim email atas namamu.

**Langkah 3 – Isi `.env` lalu jalankan ulang.** Buka `D:\dometheater\backend\.env`, cari baris `SMTP_HOST=` di bagian bawah, dan ganti menjadi:

```ini
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=emailkamu@gmail.com
SMTP_PASSWORD=abcdefghijklmnop
EMAIL_FROM=dometheater48 <emailkamu@gmail.com>
```

`SMTP_PASSWORD` diisi 16 huruf Sandi Aplikasi tanpa spasi. Simpan file, tutup jendela backend dan worker, lalu jalankan lagi `3-jalankan-backend.bat` dan `4-jalankan-worker.bat`. Untuk menguji, masuk sebagai admin, buka `/admin` → **Foto email konfirmasi** → **Kirim contoh email**. Jika email tidak sampai, cek folder Spam/Promosi, lalu baca `backend\dev_emails.log`: kegagalan dicatat dengan tulisan `GAGAL DIKIRIM` beserta alasannya.

## 8.6 Menjalankan uji cepat

Uji cepat memeriksa 16 alur utama backend dalam beberapa detik, memakai database sementara, sehingga data dan email sungguhan tidak tersentuh. Jalankan setiap selesai mengubah kode backend, sebelum push ke GitHub.

**Langkah 1 – Buka terminal di folder backend.** Buka `D:\dometheater\backend` di File Explorer, klik kolom alamat di atas, ketik `cmd`, lalu Enter. Command Prompt terbuka langsung di folder itu.

**Langkah 2 – Aktifkan virtual environment dan pasang httpx (sekali saja).**

```bat
.venv\Scripts\activate
pip install httpx
```

Setelah perintah pertama, awal baris berubah menjadi `(.venv)`, tanda Python proyek sudah aktif. `httpx` adalah pustaka yang dipakai alat uji FastAPI untuk "berpura-pura" menjadi browser.

**Langkah 3 – Jalankan uji.**

```bat
python -m tests.uji_cepat
```

Hasil yang diharapkan adalah daftar 16 langkah lalu `SEMUA UJI LULUS (16 langkah).` Jika ada yang rusak, muncul `GAGAL di langkah ...` beserta alamat API dan jawaban server, sehingga jelas bagian mana yang harus diperiksa. Untuk frontend, cara mengujinya adalah build: hentikan dulu jendela frontend (`Ctrl + C`), lalu di folder `D:\dometheater\frontend` jalankan `npm run build`. Build yang berhasil diakhiri daftar halaman (`Route (app)`); setelah itu jalankan lagi `6-jalankan-frontend.bat`. Build sebaiknya tidak dijalankan bersamaan dengan `npm run dev`, karena keduanya menulis ke folder `.next` yang sama dan bisa membuat halaman error.

## 8.7 Mengulang database dari nol

Kadang database perlu dikosongkan, misalnya setelah banyak percobaan. Cara ini **menghapus semua data** (akun, cerita, komentar), jadi pastikan memang tidak ada yang perlu disimpan.

1. Tutup jendela backend dan worker.
2. Di phpMyAdmin, pilih database `dometheater48` → tab **Operations** → **Drop the database**. Buat lagi database kosong seperti langkah 1 bagian 8.2. Jika ingin membuang file unggahan juga, hapus folder `D:\dometheater\backend\storage_data`.
3. Klik dua kali `2-isi-database.bat`, lalu jalankan lagi ketiga jendela.

## 8.8 Masalah yang pernah muncul dan solusinya

Tabel ini mengumpulkan pesan kesalahan yang pernah muncul selama pengerjaan, ditambah beberapa yang mungkin muncul, beserta penyebab dan solusinya.

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| `'npm' is not recognized as an internal or external command` | Node.js belum terpasang, atau jendela dibuka sebelum Node.js dipasang | Pasang Node.js LTS, tutup semua jendela Command Prompt, jalankan lagi skripnya |
| `'py' is not recognized` atau Python tidak ditemukan | Python 3.12 belum terpasang | Pasang Python 3.12 dari python.org dengan centang **Add python.exe to PATH** |
| `ModuleNotFoundError: No module named 'pymysql'` (atau pustaka lain) | Pustaka baru belum terpasang | Jalankan lagi `1-siapkan-backend.bat` |
| `Can't connect to MySQL server on 'localhost'` | MySQL Laragon belum dinyalakan | Laragon → **Start All** |
| `Unknown database 'dometheater48'` | Database belum dibuat | Ikuti langkah 1 bagian 8.2 |
| Website menampilkan "Tidak bisa terhubung ke server. Pastikan backend sudah berjalan." | Jendela backend tertutup atau error | Lihat jendela 1; jalankan lagi `3-jalankan-backend.bat` |
| Halaman error 400, `ChunkLoadError`, atau `Port 3000 is in use` | Ada server frontend lama yang masih berjalan | Tutup semua jendela frontend. Jika masih, jalankan `netstat -ano \| findstr :3000`, catat angka PID di ujung baris, lalu `taskkill /PID angka /F` |
| `[Errno 10048]` atau port 8000 sudah dipakai | Ada backend lama yang masih berjalan | Sama seperti di atas dengan `:8000` |
| Unggahan berhenti di "Memproses…" lalu muncul "File terlalu lama diproses. Pastikan worker berjalan." | Mode `QUEUE_BACKEND=azure` tanpa worker, atau pemrosesan error | Jalankan worker; lihat pesan error di jendela backend/worker |
| "Gambar wajib berlatar transparan (PNG/WebP tanpa latar)" | Stiker dan foto member beranda harus punya latar transparan | Hapus latar gambar dulu (misalnya dengan alat penghapus latar), simpan sebagai PNG |
| Email tidak sampai | Sandi Aplikasi salah, `.env` belum dimuat ulang, atau masuk Spam | Cek `GAGAL DIKIRIM` di `backend\dev_emails.log`; ulangi bagian 8.5; jalankan ulang backend |
| "Email ini sudah terdaftar" saat daftar | Email sudah dipakai akun yang sudah dikonfirmasi | Masuk, atau pakai **Lupa kata sandi**. Jika akunnya belum dikonfirmasi, mendaftar ulang otomatis mengirim tautan baru |
| "Email kamu belum dikonfirmasi" saat masuk | Tautan konfirmasi belum diklik | Klik **Kirim ulang tautan konfirmasi**, atau admin menekan **Konfirmasi manual** di tab Kelola pengguna |
| "Tautan tidak valid atau sudah dipakai" / "Tautan sudah kedaluwarsa" | Tautan sudah pernah diklik atau lewat batas waktu | Minta tautan baru (kirim ulang konfirmasi atau Lupa sandi lagi) |
| Foto member di beranda tidak berganti | Worker tidak berjalan saat pergantian minggu | Jalankan worker, atau admin menekan **Majukan giliran** |
| Penulis terpopuler kosong | Peringkat belum dihitung | Jalankan worker, atau admin menekan **Hitung ulang peringkat** |
| Lupa sandi admin | – | Lihat resep "Mengganti sandi lewat terminal" di [11-panduan-mengubah.md](11-panduan-mengubah.md#1113-mengganti-sandi-akun-lewat-terminal) |

## 8.9 Memakai PostgreSQL (opsional)

Kode juga mendukung PostgreSQL tanpa perubahan apa pun selain alamat database. Buat database `dometheater48` di PostgreSQL, lalu ganti baris di `backend\.env` menjadi:

```ini
DATABASE_URL=postgresql+psycopg://postgres:SANDI@localhost:5432/dometheater48
```

Setelah itu jalankan `2-isi-database.bat` seperti biasa.
