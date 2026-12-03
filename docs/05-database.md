# 5. Database

Dokumen ini menjelaskan isi database dometheater48: 22 tabel, kolom-kolomnya, hubungan antartabel, dan data awal. Acuan utamanya adalah file `backend/app/models.py`; jika dokumen ini dan kode berbeda, **kode yang benar** dan dokumen ini perlu diperbarui.

## 5.1 Aturan umum

Sebelum melihat tabel satu per satu, ada beberapa aturan yang berlaku untuk semua tabel. Aturan ini menjelaskan kenapa isi database terlihat seperti apa adanya saat dibuka di phpMyAdmin.

- **Id berupa UUID.** UUID adalah kode acak 128-bit yang praktis tidak mungkin kembar, misalnya `9f1c2b7e-...`. Di MySQL, UUID disimpan sebagai 32 huruf tanpa tanda hubung (tipe `CHAR(32)`). UUID dipakai supaya id tidak bisa ditebak berurutan dan aman saat data digabung dari beberapa server.
- **Waktu selalu UTC.** Semua kolom waktu memakai tipe khusus `UTCDateTime` (di `models.py`). MySQL tidak menyimpan zona waktu, jadi kode mengubah waktu ke UTC sebelum disimpan dan menempelkan zona UTC lagi saat dibaca. Tampilan di website mengubahnya ke waktu setempat. WIB = UTC + 7 jam.
- **Pilihan disimpan sebagai teks biasa**, misalnya status `draf` / `terbit`. Tujuannya supaya mudah dibaca di phpMyAdmin dan pilihan baru bisa ditambah tanpa mengubah struktur tabel.
- **Angka ringkasan.** Tabel `stories` menyimpan `like_count`, `comment_count`, `share_count`, dan `read_count`. Angka ini ikut diperbarui setiap ada suka, komentar, bagikan, atau baca, supaya daftar cerita bisa diurutkan cepat tanpa menghitung ulang dari tabel lain.
- **Hapus berantai.** Hubungan antartabel memakai *foreign key* (kolom yang menunjuk ke baris di tabel lain). Jika baris induk dihapus, anaknya ikut terhapus (`CASCADE`) atau kolom penunjuknya dikosongkan (`SET NULL`). Contoh: menghapus cerita ikut menghapus bab, adegan, elemen, suka, bagikan, dan laporannya.
- **Tabel dibuat otomatis** saat backend, worker, atau seed dijalankan. Kolom yang ditambahkan setelah tabel ada dipasang oleh `backend/app/migrations.py` (lihat [09-alur-penting.md](09-alur-penting.md#911-migrasi-kolom-sederhana)).

## 5.2 Peta hubungan tabel

Diagram berikut menunjukkan tabel mana yang terhubung ke tabel mana. Garis `||--o{` dibaca "satu ke banyak", misalnya satu cerita punya banyak bab; garis `|o--o{` berarti hubungannya boleh kosong.

```mermaid
erDiagram
    users ||--o{ stories : "menulis"
    users ||--o{ follows : "mengikuti"
    users ||--o{ account_tokens : "punya token"
    users |o--o{ media : "mengunggah"
    media |o--o{ users : "avatar dan banner"
    genres |o--o{ stories : "mengelompokkan"
    media |o--o{ stories : "sampul dan banner"
    stories ||--o{ story_tags : "diberi"
    tags ||--o{ story_tags : "dipakai"
    stories ||--o{ chapters : "terdiri dari"
    chapters ||--o{ scenes : "berisi"
    scenes ||--o{ scene_elements : "berisi"
    backgrounds |o--o{ scenes : "latar bawaan"
    media |o--o{ scenes : "latar unggahan"
    media |o--o{ scene_elements : "gambar suara video"
    stickers |o--o{ scene_elements : "stiker"
    sticker_sets ||--o{ stickers : "berisi"
    users |o--o{ sticker_sets : "Stikerku"
    media ||--o{ stickers : "file stiker"
    media |o--o{ backgrounds : "gambar latar"
    media ||--o{ member_photos : "file foto"
    users ||--o{ story_likes : "menyukai"
    stories ||--o{ story_likes : "disukai"
    chapters ||--o{ comments : "punya"
    users ||--o{ comments : "menulis"
    comments |o--o{ comments : "balasan"
    stories ||--o{ shares : "dibagikan"
    users ||--o{ reading_progress : "membaca"
    stories ||--o{ reading_progress : "dibaca"
    stories ||--o{ reports : "dilaporkan"
    users ||--o{ author_rankings : "diperingkat"
```

Tabel `app_settings` tidak terhubung ke tabel mana pun; isinya pengaturan bebas berbentuk JSON.

## 5.3 Kelompok 1 – Akun (3 tabel)

Kelompok ini menyimpan siapa saja pengguna aplikasi, siapa mengikuti siapa, dan token sekali pakai untuk email.

### `users` – akun pengguna dan admin

| Kolom | Isi |
| --- | --- |
| `id` | UUID |
| `username` | Nama pengguna, unik, huruf kecil, 3–20 karakter (a–z, 0–9, `.`, `_`). Dipakai di alamat profil |
| `display_name` | Nama tampilan, maks. 60 karakter |
| `email` | Email, unik |
| `password_hash` | Hasil hash bcrypt dari kata sandi. Kosong untuk akun Google yang belum membuat sandi |
| `google_id` | Id akun Google (jika pernah masuk dengan Google) |
| `birth_date` | Tanggal lahir (untuk aturan usia minimal 13 dan penyaringan umur nanti) |
| `bio` | Bio profil, maks. 500 karakter |
| `avatar_media_id`, `banner_media_id` | Penunjuk ke `media` untuk foto profil dan banner profil |
| `role` | `pengguna` atau `admin` |
| `status` | `aktif` atau `diblokir` (akun diblokir tidak bisa masuk dan tokennya ditolak) |
| `email_verified_at` | Waktu email dikonfirmasi. **Kosong = belum dikonfirmasi** (tidak bisa masuk, kecuali admin) |
| `username_changed_at` | Waktu terakhir ganti nama pengguna (untuk aturan 1 kali per 30 hari) |
| `created_at`, `updated_at` | Waktu dibuat dan terakhir diubah |

### `follows` – siapa mengikuti siapa

| Kolom | Isi |
| --- | --- |
| `follower_id` | Pengguna yang mengikuti |
| `followed_id` | Pengguna yang diikuti |
| `created_at` | Waktu mulai mengikuti |

Kedua id bersama-sama menjadi kunci utama, jadi satu orang tidak bisa mengikuti orang yang sama dua kali.

### `account_tokens` – token sekali pakai di email

| Kolom | Isi |
| --- | --- |
| `id`, `user_id` | Id token dan pemiliknya |
| `type` | `verifikasi_email`, `ganti_email`, atau `reset_sandi` |
| `token_hash` | Hash SHA-256 dari token. Token aslinya hanya ada di email |
| `new_email` | Email baru (khusus `ganti_email`) |
| `expires_at` | Batas berlaku: 48 jam untuk konfirmasi email, 2 jam untuk reset sandi |
| `used_at` | Waktu dipakai. Terisi = tidak bisa dipakai lagi |
| `created_at` | Waktu dibuat |

## 5.4 Kelompok 2 – Cerita (7 tabel)

Kelompok ini menyimpan isi karya, dari tingkat cerita sampai elemen terkecil di dalam adegan. Urutannya bertingkat: cerita → bab → adegan → elemen.

### `genres`

| Kolom | Isi |
| --- | --- |
| `id`, `name` | Id dan nama genre (unik) |
| `slug` | Versi nama untuk alamat, misalnya `horor` di `/beranda?genre=horor` |
| `color` | Warna label genre |
| `sort_order` | Urutan tampil |
| `created_at` | Waktu dibuat |

### `stories` – cerita

| Kolom | Isi |
| --- | --- |
| `id`, `author_id` | Id cerita dan penulisnya |
| `genre_id` | Genre (dikosongkan jika genre dihapus, walau admin sebenarnya tidak bisa menghapus genre yang masih dipakai) |
| `title` | Judul, 1–120 karakter |
| `synopsis` | Sinopsis, maks. 2000 karakter |
| `cover_media_id`, `banner_media_id` | Sampul (512×800) dan banner cerita (1600×400) |
| `status` | `draf`, `terbit`, atau `disembunyikan` (oleh admin karena laporan) |
| `is_completed` | Tamat atau masih berlanjut |
| `published_at` | Waktu **pertama kali** terbit |
| `like_count`, `comment_count`, `share_count`, `read_count` | Angka ringkasan (lihat 5.1) |
| `created_at`, `updated_at` | Waktu dibuat dan terakhir diubah |

### `tags` dan `story_tags` – tag cerita

`tags` berisi daftar tag unik (`id`, `name` huruf kecil tanpa `#`, `created_at`). `story_tags` menghubungkan cerita dengan tagnya (`story_id`, `tag_id`). Satu cerita maksimal 10 tag. Tag baru dibuat otomatis saat penulis mengetiknya.

### `chapters` – bab

| Kolom | Isi |
| --- | --- |
| `id`, `story_id` | Id bab dan ceritanya |
| `number` | Nomor bab (1, 2, 3, ...). Diurutkan ulang saat ada bab yang dihapus |
| `title` | Judul bab, maks. 120 karakter |
| `status` | `draf` atau `terbit` |
| `published_at`, `created_at`, `updated_at` | Waktu terbit pertama, dibuat, diubah |

### `scenes` – adegan

| Kolom | Isi |
| --- | --- |
| `id`, `chapter_id` | Id adegan dan babnya |
| `position` | Urutan adegan di dalam bab (0, 1, 2, ...) |
| `background_type` | `polos`, `bawaan`, atau `unggahan` |
| `background_id` | Penunjuk ke `backgrounds` (jika `bawaan`) |
| `background_media_id` | Penunjuk ke `media` berjenis `latar` (jika `unggahan`) |
| `dim_percent` | Kegelapan lapisan di atas latar, 0–60 |
| `created_at` | Waktu dibuat |

### `scene_elements` – elemen di dalam adegan

| Kolom | Isi |
| --- | --- |
| `id`, `scene_id` | Id elemen dan adegannya |
| `type` | `teks`, `gambar`, `stiker`, `suara`, atau `video` |
| `layer` | Urutan tumpukan; angka lebih besar tampil lebih depan |
| `x_percent`, `y_percent` | Letak titik tengah elemen, 0–100 dari kiri dan dari atas |
| `rotation` | Kemiringan 0–360 derajat |
| `flip_x`, `flip_y` | Dibalik kiri-kanan / atas-bawah |
| `scale_percent` | Ukuran 20–300% |
| `opacity_percent` | Ketebalan 10–100% (hanya berpengaruh untuk teks) |
| `text_content` | Isi teks, maks. 3000 karakter |
| `media_id` | File untuk gambar, suara, atau video |
| `sticker_id` | Stiker yang dipakai |
| `style` | JSON gaya: `font` (`sans`/`serif`/`tulisan`), `size`, `color`, `box` (`putih`/`gelembung`/`tanpa`), `width`, `align`, `bold`, `italic` |
| `created_at` | Waktu dibuat |

Setiap kali bab disimpan dari editor, **semua** adegan dan elemen lama di bab itu dihapus lalu ditulis ulang dari isi editor. Cara ini sederhana dan menjamin isi database sama persis dengan yang terlihat di editor.

## 5.5 Kelompok 3 – Media dan aset (5 tabel)

Kelompok ini menyimpan catatan semua file unggahan beserta aset yang dikelola admin: latar bawaan, stiker, dan foto member. File-nya sendiri ada di penyimpanan file; database hanya menyimpan alamat dan keterangannya.

### `media` – catatan setiap file unggahan

| Kolom | Isi |
| --- | --- |
| `id`, `owner_id` | Id file dan pengunggahnya |
| `kind` | Jenis: `avatar`, `banner_profil`, `sampul`, `banner_cerita`, `gambar`, `latar`, `stiker`, `foto_member`, `foto_email`, `suara`, `video` |
| `original_path` | Letak file mentah di wadah `uploads-raw`, misalnya `stiker/<id>.png` |
| `processed_path` | Letak file hasil olahan di wadah `media`, misalnya `stiker/<id>.webp` |
| `mime_type`, `size_bytes` | Jenis file (misalnya `image/webp`) dan ukurannya |
| `width`, `height`, `has_alpha` | Ukuran gambar hasil olahan dan apakah punya bagian transparan |
| `duration_sec` | Disiapkan untuk durasi suara/video (belum diisi) |
| `status` | `diunggah` → `diproses` → `siap`, atau `gagal` |
| `error` | Alasan gagal, misalnya "Gambar wajib berlatar transparan" |
| `created_at` | Waktu unggah |

### `backgrounds` – latar bawaan

| Kolom | Isi |
| --- | --- |
| `id`, `name` | Id dan nama latar |
| `media_id` | Gambar latar (untuk latar yang diunggah admin) |
| `css` | Latar berupa gradasi warna CSS (untuk 6 latar bawaan dari seed) |
| `is_active` | Tampil di editor atau tidak |
| `sort_order`, `created_at` | Urutan dan waktu dibuat |

### `sticker_sets` dan `stickers` – stiker

`sticker_sets` adalah kumpulan stiker: `name`, `owner_id` (kosong untuk set resmi), `is_official`, `status` (`aktif`/`nonaktif`). Setiap pengguna otomatis punya satu set tidak resmi bernama "Stikerku" saat pertama kali mengunggah stiker.

`stickers` adalah stiker satuan: `set_id`, `media_id`, `name`, `review_status` (`menunggu`/`disetujui`/`ditolak`), `reviewed_by`. Stiker yang ditambahkan admin ke set resmi langsung berstatus `disetujui`.

### `member_photos` – foto member bergiliran

| Kolom | Isi |
| --- | --- |
| `id`, `media_id` | Id foto dan filenya (`foto_member` atau `foto_email`) |
| `member_name` | Nama member, untuk catatan admin saja (tidak ditampilkan di email) |
| `slot` | Tempat tayang: `beranda` (2 foto/minggu) atau `email` (1 foto/minggu). Kolom ini ditambahkan belakangan lewat `migrations.py` |
| `queue_position` | Urutan antrean di dalam slotnya |
| `uploaded_by`, `created_at` | Admin pengunggah dan waktunya |

## 5.6 Kelompok 4 – Interaksi (4 tabel)

Kelompok ini mencatat apa yang dilakukan pembaca terhadap cerita.

| Tabel | Kolom | Keterangan |
| --- | --- | --- |
| `story_likes` | `user_id`, `story_id`, `created_at` | Satu orang hanya bisa menyukai satu cerita satu kali |
| `comments` | `id`, `chapter_id`, `user_id`, `parent_id`, `body`, `status`, `created_at` | Komentar per bab, 1–1000 karakter. `parent_id` untuk balasan (tampilannya belum ada). Menghapus komentar hanya mengubah `status` menjadi `disembunyikan` |
| `shares` | `id`, `story_id`, `user_id`, `channel`, `created_at` | Catatan bagikan. `channel`: `salin_tautan`, `whatsapp`, `x`, `lainnya`. `user_id` kosong jika tamu |
| `reading_progress` | `user_id`, `story_id`, `last_chapter_id`, `updated_at` | Bab terakhir yang dibuka seorang pengguna, untuk tombol "lanjutkan membaca" |

## 5.7 Kelompok 5 – Moderasi, peringkat, pengaturan (3 tabel)

Kelompok terakhir berisi data yang dikelola admin dan worker.

### `reports` – laporan cerita

| Kolom | Isi |
| --- | --- |
| `id`, `reporter_id`, `story_id` | Id laporan, pelapor, cerita yang dilaporkan |
| `reason` | Salah satu dari 4 alasan: konten seksual tentang member; melibatkan member di bawah 18 tahun secara tidak pantas; ujaran kebencian atau perundungan; plagiat atau spam |
| `note` | Catatan pelapor, maks. 1000 karakter |
| `status` | `menunggu`, `disembunyikan`, atau `diabaikan` |
| `handled_by`, `handled_at` | Admin yang menangani dan waktunya |
| `created_at` | Waktu dilaporkan |

### `author_rankings` – peringkat penulis

| Kolom | Isi |
| --- | --- |
| `period` | `minggu` (7 hari), `bulan` (30 hari), atau `sepanjang_waktu` |
| `user_id` | Penulis |
| `like_total`, `comment_total`, `share_total` | Jumlah suka, komentar (yang tampil), dan bagikan untuk cerita terbitnya dalam periode itu |
| `score`, `rank` | Skor (jumlah ketiganya) dan peringkat |
| `computed_at` | Waktu dihitung |

Isi tabel ini dihapus dan dihitung ulang setiap jam oleh worker; maksimal 50 penulis per periode yang disimpan, 10 teratas yang ditampilkan.

### `app_settings` – pengaturan bebas

| Kolom | Isi |
| --- | --- |
| `key` | Nama pengaturan |
| `value` | Isi berbentuk JSON |
| `updated_at` | Waktu diubah |

Saat ini ada dua kunci, keduanya untuk giliran foto member: `foto_beranda` dan `foto_email`. Isinya seperti `{"pair": 3, "week": "2026-W49"}`, artinya sedang di langkah ke-3 putaran dan terakhir diperbarui pada minggu ke-49 tahun 2026.

## 5.8 Data awal (seed)

Database kosong diisi lewat `backend/app/seed.py`. Ada tiga cara menjalankannya, masing-masing untuk keperluan berbeda.

| Perintah (di folder `backend`, venv aktif) | Isi yang dibuat | Kapan dipakai |
| --- | --- | --- |
| `python -m app.seed` | Semua tabel; 5 genre (Horor, Drama, Komedi, Romance, Fiksi); 6 latar bawaan (Teater, Ponsel, Hujan, Senja, Gelap, Krem); set stiker resmi "Ekspresi" berisi 8 stiker (Senang, Kaget, Sedih, Marah, Malu, Takut, Hore, Ngantuk); akun admin dari `.env` | Server sungguhan, atau laptop tanpa data contoh |
| `python -m app.seed --demo` (`2-isi-database.bat`) | Semua di atas, ditambah 4 penulis contoh (`rindu.oshi`, `malam.jumat48`, `ketawa.dulu`, `senja.biru`, sandi `demo12345`), 5 cerita contoh lengkap dengan bab, adegan, suka, komentar, dan bagikan, 4 foto member contoh (siluet), 2 foto email contoh | **Hanya di laptop**, untuk mencoba |
| `python -m app.seed --perbarui-contoh` (`7-perbarui-isi-contoh.bat`) | Menulis ulang isi bab dan komentar cerita contoh; menambah 2 foto email contoh jika stok email kosong. Cerita buatanmu tidak disentuh | Setelah isi contoh diperbarui di kode |

Seed aman dijalankan berulang kali: data yang sudah ada tidak dibuat dua kali. Perlu diingat bahwa akun admin hanya dibuat sekali; mengubah `ADMIN_*` di `.env` setelahnya tidak mengubah akun admin yang sudah ada.
