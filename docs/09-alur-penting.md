# 9. Alur dan mekanisme penting

Dokumen ini menjelaskan cara kerja bagian-bagian aplikasi yang paling sering perlu dipahami sebelum diubah. Setiap bagian disusun dengan urutan yang sama: **tujuan** (kenapa ada), **cara kerja** (apa yang terjadi di kode), **hasil** (apa yang terlihat), dan **selanjutnya** (apa yang terjadi berikutnya atau apa yang bisa dikembangkan).

## 9.1 Daftar dan konfirmasi email

**Tujuan.** Memastikan setiap akun memakai email yang benar-benar dimiliki pendaftarnya, supaya Lupa sandi bisa dipakai dan akun palsu berkurang.

**Cara kerja.** Diagram berikut mengikuti satu pendaftaran dari awal sampai bisa masuk.

```mermaid
sequenceDiagram
    participant P as Pendaftar
    participant W as Website
    participant B as Backend
    participant D as Database
    participant E as Email
    P->>W: isi formulir daftar
    W->>W: cek aturan di browser (validate.js)
    W->>B: POST /api/auth/register
    B->>B: cek semua kolom sekaligus
    alt ada yang salah
        B-->>W: 400 + pesan per kolom
        W-->>P: pesan merah di bawah kolom yang salah
    else semua benar
        B->>D: simpan akun (email_verified_at kosong)
        B->>D: simpan hash token, berlaku 48 jam
        B->>E: email berisi tautan /verifikasi-email?token=...
        B-->>W: ok (tanpa token login)
        W-->>P: layar "Cek email kamu"
    end
    P->>W: klik tautan di email
    W->>B: POST /api/auth/verify-email
    B->>D: isi email_verified_at, tandai token terpakai
    P->>W: masuk
    W->>B: POST /api/auth/login
    B-->>W: token login
```

Beberapa aturan tambahan di `routers/auth.py` melengkapi alur di atas:

- Mendaftar ulang dengan email yang **belum** dikonfirmasi tidak menghasilkan error; backend cukup mengirim tautan baru.
- Masuk sebelum konfirmasi dijawab 403 dengan `code: "EMAIL_BELUM_DIKONFIRMASI"`. Halaman masuk mengenali kode itu dan menampilkan tombol **Kirim ulang tautan konfirmasi** (memanggil `POST /api/auth/resend`).
- Admin dikecualikan dari kewajiban konfirmasi, supaya akun admin bawaan tetap bisa masuk.
- Akun Google langsung dianggap terkonfirmasi.
- Ganti email memakai alur yang sama dengan jenis token `ganti_email`; email baru baru berlaku setelah tautannya diklik.

**Hasil.** Akun baru hanya bisa masuk setelah tautan diklik, dan tautan hanya bisa dipakai sekali.

**Selanjutnya.** Akun yang 7 hari tidak dikonfirmasi dihapus oleh bersih-bersih harian (9.8). Untuk keamanan tambahan, bisa ditambahkan pembatasan jumlah permintaan kirim ulang per jam.

## 9.2 Masuk dan token login

**Tujuan.** Mengenali siapa yang sedang memakai website tanpa harus mengetik sandi di setiap halaman.

**Cara kerja.**

1. `POST /api/auth/login` mencocokkan sandi dengan hash bcrypt di database. Jika cocok, backend membuat **JWT** (lihat [04-arsitektur.md](04-arsitektur.md#45-keamanan-dasar)) yang berlaku 14 hari.
2. Frontend menyimpan token di `localStorage` dengan nama `dt48_token` (fungsi `setToken` di `lib/api.js`).
3. Setiap kali website dibuka, `AuthProvider` (`lib/auth.js`) memanggil `GET /api/auth/me` dengan token itu untuk mengambil data pengguna. Jika jawabannya 401 (token kedaluwarsa atau akun diblokir), token dihapus.
4. Setiap permintaan ke backend otomatis membawa header `Authorization: Bearer <token>` (fungsi `api()`).
5. Di backend, `deps.py` membaca header itu dan menentukan pengguna (`current_user`), atau menolak dengan 401/403.

**Hasil.** Pengguna tetap masuk selama 14 hari di browser yang sama. Tombol Keluar hanya menghapus token dari browser.

**Selanjutnya.** Server tidak mencatat token yang beredar, jadi tidak bisa "mengeluarkan" satu perangkat dari jauh. Cara darurat untuk mengeluarkan semua orang adalah mengganti `JWT_SECRET`. Rencana perbaikannya (token di cookie httpOnly dan pembatasan percobaan masuk) ada di dokumen 10.

## 9.3 Unggah dan olah media

**Tujuan.** Setiap gambar yang diunggah, sebesar apa pun, disimpan dalam ukuran dan format yang seragam supaya halaman cepat dimuat dan tampilannya rapi.

**Cara kerja.** Unggahan berjalan dalam dua tahap: file mentah disimpan dulu, lalu diolah. Diagram berikut memperlihatkan mode `inline` (bawaan).

```mermaid
sequenceDiagram
    participant W as Website (uploadMedia)
    participant B as Backend
    participant S as Penyimpanan
    participant D as Database
    W->>B: POST /api/media (kind + file)
    B->>B: cek jenis, hak admin, ukuran, tipe file
    B->>S: simpan mentah ke uploads-raw
    B->>D: catat media, status diunggah
    B-->>W: id media
    B->>B: process_media() berjalan setelah menjawab
    B->>S: simpan hasil WebP ke wadah media
    B->>D: status siap (atau gagal + alasan)
    B->>S: hapus file mentah
    loop tiap 1 detik, maks. 90 kali
        W->>B: GET /api/media/{id}
        B-->>W: status
    end
    W->>W: pakai url hasil olahan
```

Dalam mode `azure`, langkah "process_media() berjalan setelah menjawab" diganti: backend menitipkan pesan ke antrean, lalu worker yang memprosesnya.

Ukuran hasil olahan ditentukan `IMAGE_RULES` di `media_processing.py`. Mode **crop** berarti gambar dipotong pas ke ukuran itu (bagian pinggir terbuang); mode **fit** berarti gambar hanya dikecilkan sampai muat tanpa dipotong.

| Jenis (`kind`) | Mode | Ukuran | Wajib transparan | Siapa |
| --- | --- | --- | --- | --- |
| `avatar` | crop | 400×400 | – | Semua |
| `banner_profil` | crop | 1600×400 | – | Semua |
| `sampul` | crop | 512×800 | – | Semua |
| `banner_cerita` | crop | 1600×400 | – | Semua |
| `gambar` | fit | maks. 1600×1600 | – | Semua |
| `latar` | crop | 1080×1440 (3:4) | – | Semua |
| `stiker` | fit | maks. 512×512 | **Ya** | Semua |
| `foto_member` | fit | maks. 1200×1600 | **Ya** | Admin |
| `foto_email` | fit | maks. 800×800 | – | Admin |
| `suara` | disalin apa adanya | maks. 10 MB | – | Semua |
| `video` | disalin apa adanya | maks. 50 MB | – | Semua |

Batas ukuran file gambar adalah 5 MB. Sebuah gambar dianggap transparan jika ada piksel yang tingkat kepekatannya di bawah 250 dari 255.

**Hasil.** File siap tampil di `media/<jenis>/<id>.webp`, dan baris `media` berstatus `siap` dengan `url`. Jika gagal, pesan alasannya (misalnya "Gambar wajib berlatar transparan") ditampilkan di halaman.

**Selanjutnya.** Konversi suara dan video (misalnya dengan ffmpeg) belum dibuat. File mentah yang tertinggal lebih dari 24 jam dihapus oleh bersih-bersih harian.

## 9.4 Model adegan dan editor

**Tujuan.** Penulis bisa menaruh elemen di mana saja dalam adegan, dan pembaca melihat susunan yang **persis sama** di layar apa pun.

**Cara kerja.** Kuncinya ada tiga.

1. **Satu penggambar untuk dua halaman.** Editor dan halaman baca sama-sama memakai `components/SceneView.js`. Bedanya hanya `mode="edit"` (elemen bisa diklik dan digeser) atau `mode="read"`.
2. **Posisi dalam persen, ukuran dalam `cqw`.** Panggung adalah kotak 3:4 dengan `container-type: inline-size`, sehingga satuan `cqw` (1% lebar panggung) bisa dipakai di dalamnya. Posisi elemen disimpan sebagai persen titik tengah (`x`, `y`), dan ukuran desain dalam piksel (dari kanvas 720×960) diubah dengan rumus `px / 7,2` menjadi `cqw`. Karena semuanya relatif terhadap lebar panggung, adegan bisa diperkecil di HP tanpa posisi bergeser.
3. **Simpan dengan cara "ganti semua".** Editor menyimpan seluruh isi bab sekaligus lewat `PUT /api/chapters/{id}`. Backend menghapus semua adegan dan elemen lama bab itu, lalu menulis ulang dari isi yang dikirim.

Perjalanan data di editor (`app/editor/[id]/page.js`) berjalan begini:

- Saat dibuka, editor memanggil `GET /api/chapters/{id}?edit=true`. Fungsi `fromApi()` memberi setiap adegan dan elemen kunci sementara (`key`) supaya React bisa melacaknya.
- Menggeser elemen dengan mouse atau jari: saat ditekan, editor mencatat posisi awal; saat bergerak, selisih piksel dibagi lebar/tinggi panggung lalu dikali 100 untuk mendapat selisih persen; nilainya dibatasi 0–100.
- Tombol panah menggeser 1% (Shift + panah 5%), Delete/Backspace menghapus elemen terpilih.
- Setiap perubahan menandai "belum disimpan". Simpan otomatis berjalan **20 detik setelah perubahan terakhir**; browser juga memperingatkan jika halaman ditutup sebelum tersimpan.
- Saat menyimpan, `toApi()` merapikan data: membulatkan `x`/`y` ke 1 angka di belakang koma, membatasi `rotation`, dan hanya mengirim id media/stiker.
- Backend memeriksa batas (60 adegan, 40 elemen, rentang angka), membuang kunci gaya yang tidak dikenal (`ALLOWED_STYLE`), memastikan file adegan milik penulis cerita itu, dan memastikan stiker resmi sudah disetujui.

**Hasil.** Isi database selalu sama persis dengan tampilan terakhir di editor, dan halaman baca menampilkannya dengan susunan yang sama.

**Selanjutnya.** Jenis elemen baru atau gaya teks baru ditambahkan di empat tempat sekaligus; resepnya ada di [11-panduan-mengubah.md](11-panduan-mengubah.md#118-menambah-jenis-elemen-atau-gaya-teks).

## 9.5 Menerbitkan dan siapa yang bisa melihat apa

**Tujuan.** Penulis bisa menyiapkan cerita diam-diam sebagai draf, lalu membukanya untuk umum saat siap.

**Cara kerja.** Cerita dan bab masing-masing punya status sendiri. Aturan yang berlaku:

- Cerita baru berstatus `draf` dan otomatis punya Bab 1 berstatus `draf`.
- Bab hanya bisa diterbitkan jika punya minimal 1 adegan. Menerbitkan bab saat ceritanya masih `draf` otomatis ikut menerbitkan cerita.
- Tombol "Terbitkan cerita" mensyaratkan minimal 1 bab terbit.
- Orang lain hanya bisa melihat cerita berstatus `terbit` dan bab berstatus `terbit`. Pemilik dan admin bisa melihat semuanya, termasuk draf.
- Cerita berstatus `disembunyikan` (keputusan admin) tidak bisa diterbitkan ulang oleh penulisnya; hanya admin yang bisa memulihkan.
- `published_at` hanya diisi saat pertama kali terbit, sehingga urutan "baru" tidak berubah jika cerita diturunkan lalu diterbitkan lagi.

**Hasil.** Halaman publik tidak pernah menampilkan draf, dan cerita yang dilaporkan bisa ditutup admin tanpa dihapus.

**Selanjutnya.** Jika nanti ada penyaringan umur, aturannya ditambahkan di tempat yang sama (`visible()` di `stories.py` dan pemeriksaan di `chapters.py`).

## 9.6 Giliran foto member

**Tujuan.** Beranda tamu menampilkan 2 foto member yang berganti setiap minggu, dan email konfirmasi menampilkan 1 foto yang juga berganti setiap minggu, tanpa admin harus menggantinya manual.

**Cara kerja.** Ada dua *slot* dengan stok foto terpisah, diatur `SLOTS` di `jobs.py`:

| Slot | Kunci di `app_settings` | Foto per minggu | Jenis file |
| --- | --- | --- | --- |
| `beranda` | `foto_beranda` | 2 | `foto_member` (wajib transparan) |
| `email` | `foto_email` | 1 | `foto_email`, atau `foto_member` |

Foto di setiap slot diurutkan menurut `queue_position` (bisa digeser admin), lalu dianggap sebagai **antrean melingkar**: setelah foto terakhir, kembali ke foto pertama. Setiap minggu, penunjuk maju sebanyak jumlah foto per minggu. Untuk slot beranda dengan 5 foto (A–E), jadwalnya menjadi:

| Minggu ke- | Foto tayang |
| --- | --- |
| 0 | A, B |
| 1 | C, D |
| 2 | E, A |
| 3 | B, C |
| 4 | D, E |
| 5 | kembali ke A, B |

Dari pola itu, panjang satu putaran dihitung `cycle_length()`: untuk 2 foto per minggu, jumlah foto **genap** butuh n/2 minggu (pasangan tetap: 1-2, 3-4, ...), jumlah **ganjil** butuh n minggu (pasangan bergeser dan setiap foto tampil 2 kali). Untuk 1 foto per minggu, putarannya n minggu.

Posisi sekarang disimpan di tabel `app_settings` sebagai `{"pair": k, "week": "2026-W49"}`. Worker memeriksa setiap 3 detik: jika minggu (kalender ISO, zona WIB) sudah berganti dari yang tercatat, `pair` dinaikkan 1. Admin juga bisa menekan **Majukan giliran** (maju sekarang) atau **Ulang dari awal** (`pair` = 0). Tab admin menampilkan jadwal satu putaran penuh dan kapan setiap foto tampil.

**Hasil.** `GET /api/home/member-photos` selalu mengembalikan 2 foto minggu ini untuk beranda, dan `email_photo()` di `mail.py` mengambil 1 foto minggu ini untuk email.

**Selanjutnya.** Jika worker mati beberapa minggu, giliran hanya maju satu langkah saat worker menyala lagi (tidak mengejar minggu yang terlewat). Jika stok foto ditambah atau dikurangi, panjang putaran ikut berubah dan posisi dihitung ulang dengan sisa bagi. Mode "semua kombinasi pasangan" pernah dibahas tetapi belum diputuskan.

## 9.7 Peringkat penulis

**Tujuan.** Menampilkan penulis yang karyanya paling banyak mendapat tanggapan, sebagai penyemangat menulis.

**Cara kerja.** `compute_rankings()` di `jobs.py` menghitung untuk tiga periode: `minggu` (7 hari terakhir), `bulan` (30 hari terakhir), dan `sepanjang_waktu`. Untuk setiap penulis, dihitung jumlah suka, komentar yang tampil, dan bagikan **yang terjadi dalam periode itu** pada cerita-ceritanya yang berstatus terbit. Skornya adalah jumlah ketiganya. Isi tabel `author_rankings` dihapus lalu diisi ulang dengan 50 penulis teratas per periode.

**Hasil.** Beranda menampilkan 10 teratas lewat `GET /api/rankings?period=...`, lengkap dengan tombol Ikuti.

**Selanjutnya.** Worker menghitung saat mulai lalu setiap jam; admin bisa memaksa lewat **Hitung ulang peringkat**. Bobot skor (misalnya komentar dihitung 2) bisa diubah di satu baris di `compute_rankings()`.

## 9.8 Bersih-bersih harian

**Tujuan.** Mencegah database dan penyimpanan terisi sampah yang tidak dipakai.

**Cara kerja.** `cleanup()` di `jobs.py` dijalankan worker setiap hari pukul 03.00 WIB dan mengerjakan tiga hal:

1. menghapus token email yang sudah kedaluwarsa;
2. menghapus akun yang lebih dari 7 hari belum dikonfirmasi (kecuali akun Google dan admin), beserta data miliknya;
3. menghapus file mentah di `uploads-raw` yang lebih tua dari 24 jam (biasanya sisa unggahan yang gagal diproses).

**Hasil.** Jendela worker mencetak ringkasan seperti `bersih-bersih: {'tokens': 3, 'unconfirmed_users': 1, 'files': 0}`.

**Selanjutnya.** File hasil olahan yang tidak lagi dipakai (misalnya foto profil lama setelah diganti) belum ikut dibersihkan; ini ada di daftar pekerjaan berikutnya.

## 9.9 Email berdesain dengan foto

**Tujuan.** Email akun terlihat rapi dan khas dometheater48, lengkap dengan foto member minggu ini, dan tetap terbaca di program email mana pun.

**Cara kerja.** `send_account_email()` di `mail.py` menyusun satu email berisi dua versi: teks biasa (untuk program email sederhana) dan HTML berdesain. Foto tidak dipanggil lewat alamat internet, karena saat website masih di laptop, Gmail tidak bisa membuka `http://localhost`. Sebagai gantinya, foto **ditempel di dalam email** sebagai lampiran tersembunyi dengan *Content-ID* `foto-member@dometheater48`, lalu HTML memanggilnya dengan `src="cid:foto-member@dometheater48"`. Struktur emailnya:

```text
multipart/alternative
├── text/plain              versi teks biasa
└── multipart/related
    ├── text/html           versi berdesain
    └── image/png|jpeg      foto member (Content-ID)
```

Foto diambil dari slot `email` yang sedang tayang, diubah ke PNG (jika transparan) atau JPEG, dengan tinggi tampilan 220 px dan resolusi 2× supaya tajam di HP. Nama member tidak ditulis di email.

**Hasil.** Email konfirmasi, ganti email, dan reset sandi tampil dengan logo, foto, tombol merah, tautan cadangan, dan catatan proyek fan. Jika stok foto email kosong, email tetap terkirim tanpa foto.

**Selanjutnya.** Desain email diubah di fungsi `_html()` di `mail.py`. Untuk mencoba tanpa membuat akun, pakai **Kirim contoh email** di tab admin Foto email konfirmasi.

## 9.10 Pesan kesalahan per kolom

**Tujuan.** Pengguna langsung tahu kolom mana yang salah dan cara memperbaikinya. Aturan ini lahir dari pengalaman nyata: pendaftaran pernah gagal tanpa penjelasan yang jelas.

**Cara kerja.** Pesan kesalahan dibuat di dua tempat yang aturannya sama, lalu ditampilkan dengan komponen yang sama.

1. **Di browser, sebelum dikirim.** `lib/validate.js` berisi `explainUsername()` dan `explainPassword()` dengan aturan yang sama persis dengan backend. Halaman masuk/daftar juga memeriksa tanggal lahir, umur, dan centang persetujuan.
2. **Di backend, sebagai penentu akhir.** `field_error(field, message, errors=...)` di `routers/auth.py` membuat jawaban 400 dengan nama kolom. Pendaftaran mengumpulkan **semua** kesalahan dulu baru menjawab, jadi pengguna tidak perlu mencoba berkali-kali.
3. **Penerjemah.** `api()` di `lib/api.js` mengubah jawaban backend menjadi `ApiError` dengan `field` dan `errors`. Kesalahan format dari FastAPI (422) juga diterjemahkan ke pesan Bahasa Indonesia lewat `FIELD_HINT`.
4. **Tampilan.** Kolom yang salah diberi kelas `input-invalid` (garis merah), pesan ditampilkan dengan `FieldError` tepat di bawah kolom, ringkasan `error-summary` di atas tombol berisi tombol-tombol untuk melompat ke kolom yang salah, dan `ErrorBox` untuk kesalahan umum otomatis digulir ke tengah layar.

**Hasil.** Contoh: mengetik nama pengguna `dandy fn!` dengan sandi `123` langsung memunculkan dua pesan, masing-masing di bawah kolomnya: "Tidak boleh ada spasi (...); karakter "!" tidak boleh dipakai. Yang boleh: ..." dan "Kata sandi minimal 8 karakter (sekarang 3)."

**Selanjutnya.** Setiap formulir baru wajib mengikuti pola ini. Jika aturan diubah, ubah **dua-duanya**: `routers/auth.py` dan `lib/validate.js`.

## 9.11 Migrasi kolom sederhana

**Tujuan.** Menambah kolom baru ke tabel yang sudah berisi data, tanpa menghapus database.

**Cara kerja.** `Base.metadata.create_all()` hanya membuat tabel yang belum ada; kolom baru di tabel lama tidak ikut dibuat. Karena itu ada `migrations.py` dengan daftar `ADDED_COLUMNS`, berisi pasangan (tabel, kolom, definisi SQL). Fungsi `ensure_schema()` memeriksa kolom mana yang belum ada lalu menjalankan `ALTER TABLE ... ADD COLUMN ...`. Fungsi ini dipanggil saat backend, worker, dan seed dimulai, dan aman dijalankan berulang kali. Saat ini isinya satu: kolom `slot` di `member_photos`.

**Hasil.** Jendela backend mencetak `Kolom baru ditambahkan: member_photos.slot` sekali, lalu diam pada kesempatan berikutnya.

**Selanjutnya.** Cara ini hanya bisa **menambah** kolom. Mengganti nama, mengubah tipe, atau menghapus kolom butuh alat migrasi sungguhan seperti Alembic, yang direncanakan sebelum aplikasi dipakai banyak orang.

## 9.12 Moderasi laporan

**Tujuan.** Cerita yang melanggar Aturan Komunitas bisa ditutup cepat oleh admin berdasarkan laporan pembaca.

**Cara kerja.** Pembaca memilih salah satu dari 4 alasan (`REPORT_REASONS` di `stories.py`) dan boleh menambah catatan. Di tab Moderasi laporan, laporan dikelompokkan per pasangan (cerita, alasan) supaya laporan kembar tidak menumpuk. Admin memilih salah satu aksi:

| Aksi | Status laporan | Status cerita |
| --- | --- | --- |
| Sembunyikan | `disembunyikan` | `disembunyikan` (hilang dari publik, penulis tidak bisa menerbitkan ulang) |
| Abaikan | `diabaikan` | tidak berubah |
| Pulihkan | `diabaikan` | `terbit` |

**Hasil.** Admin dan waktu penanganan dicatat di laporan (`handled_by`, `handled_at`). Jumlah laporan menunggu tampil sebagai angka merah di tab.

**Selanjutnya.** Penulis belum mendapat pemberitahuan saat ceritanya disembunyikan; ini bagian dari rencana fitur notifikasi.
