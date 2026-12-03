# 6. Daftar API

Dokumen ini mendaftar semua alamat API backend (79 alamat) beserta siapa yang boleh memakainya. **API** (*Application Programming Interface*) di sini artinya daftar alamat yang bisa dipanggil frontend untuk meminta atau mengubah data, misalnya `GET /api/stories` untuk mengambil daftar cerita.

Daftar ini diambil langsung dari kode (`app.routes` FastAPI). Versi yang selalu paling baru, lengkap dengan bentuk data dan tombol untuk mencobanya, ada di http://localhost:8000/docs saat backend berjalan.

## 6.1 Cara membaca daftar

Setiap baris di tabel berisi metode, alamat, akses, dan kegunaan. Metode HTTP menunjukkan jenis permintaan: `GET` mengambil data, `POST` membuat atau menjalankan sesuatu, `PATCH` mengubah sebagian, `PUT` mengganti seluruh isi, `DELETE` menghapus.

Kolom **Akses** memakai istilah berikut:

| Akses | Artinya |
| --- | --- |
| Publik | Boleh dipanggil tanpa masuk |
| Masuk | Wajib mengirim token login (`Authorization: Bearer <token>`); tanpa token dijawab 401 |
| Pemilik | Wajib masuk **dan** pemilik data itu (admin juga boleh) |
| Admin | Wajib masuk dengan akun berperan admin; selain itu dijawab 403 |

Bagian alamat yang ditulis `{nama}` diganti nilai sebenarnya, misalnya `{story_id}` menjadi id sebuah cerita.

## 6.2 Akun – `routers/auth.py`

| Metode | Alamat | Akses | Kegunaan |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Publik | Daftar. Badan: `username`, `email`, `password`, `birth_date`, `agree`. Tidak mengembalikan token; mengirim email konfirmasi. Mendaftar ulang dengan email yang belum dikonfirmasi = kirim ulang tautan |
| POST | `/api/auth/login` | Publik | Masuk. Badan: `identifier` (email atau nama pengguna), `password`. Jawaban: `token` dan `user` |
| POST | `/api/auth/google` | Publik | Masuk dengan Google. Badan: `credential` dari tombol Google |
| GET | `/api/auth/config` | Publik | Memberi tahu frontend apakah login Google aktif (`google_client_id`) |
| GET | `/api/auth/me` | Masuk | Data akun yang sedang masuk |
| POST | `/api/auth/verify-email` | Publik | Konfirmasi email atau ganti email. Badan: `token` dari tautan email |
| POST | `/api/auth/resend` | Publik | Kirim ulang tautan konfirmasi. Badan: `email` |
| POST | `/api/auth/resend-verification` | Masuk | Kirim ulang tautan konfirmasi untuk akun yang sedang masuk |
| POST | `/api/auth/forgot` | Publik | Minta tautan reset sandi. Selalu menjawab `ok` |
| POST | `/api/auth/reset` | Publik | Buat sandi baru. Badan: `token`, `password` |

## 6.3 Pengguna dan profil – `routers/users.py`

| Metode | Alamat | Akses | Kegunaan |
| --- | --- | --- | --- |
| GET | `/api/users/check-username?u=nama` | Publik | Cek nama pengguna: `{ok, message}` |
| PATCH | `/api/me/profile` | Masuk | Ubah `display_name`, `bio`, `avatar_media_id`, `banner_media_id`, `clear_avatar`, `clear_banner` |
| PATCH | `/api/me/account` | Masuk | Ganti `username` (1×/30 hari) dan/atau `email` (kirim konfirmasi ke email baru) |
| POST | `/api/me/password` | Masuk | Ganti sandi. Badan: `current`, `new` |
| GET | `/api/users/{username}` | Publik | Profil: bio, banner, jumlah cerita, total dibaca, pengikut, mengikuti, `is_following`, `is_me` |
| GET | `/api/users/{username}/stories?tab=cerita` | Publik | Cerita di profil. `tab`: `cerita`, `disukai`, atau `draf` (khusus pemilik) |
| POST | `/api/users/{username}/follow` | Masuk | Ikuti penulis |
| DELETE | `/api/users/{username}/follow` | Masuk | Berhenti mengikuti |
| GET | `/api/me/following` | Masuk | Daftar id penulis yang diikuti |

## 6.4 Cerita – `routers/stories.py`

| Metode | Alamat | Akses | Kegunaan |
| --- | --- | --- | --- |
| GET | `/api/stories?genre=&sort=populer&q=&limit=24` | Publik | Daftar cerita terbit. `sort`: `populer` (suka+komentar+bagikan) atau `baru`. `limit` maks. 60 |
| GET | `/api/stories/featured` | Publik | Satu cerita pilihan (skor suka×2 + dibaca tertinggi) |
| GET | `/api/search?q=` | Publik | Saran pencarian: maks. 8 cerita dan 6 penulis |
| GET | `/api/me/stories` | Masuk | Semua cerita milik sendiri |
| POST | `/api/stories` | Masuk | Buat cerita (otomatis membuat Bab 1). Jawaban: `{id}` |
| GET | `/api/stories/{story_id}` | Publik | Detail cerita + daftar bab. Draf hanya untuk pemilik. Termasuk `progress` dan `liked` jika masuk |
| PATCH | `/api/stories/{story_id}` | Pemilik | Ubah `title`, `synopsis`, `genre_id`, `tags`, `cover_media_id`, `banner_media_id`, `clear_cover`, `clear_banner`, `is_completed` |
| DELETE | `/api/stories/{story_id}` | Pemilik | Hapus cerita beserta semua babnya |
| POST | `/api/stories/{story_id}/publish` | Pemilik | Terbitkan cerita (minimal 1 bab terbit) |
| POST | `/api/stories/{story_id}/unpublish` | Pemilik | Kembalikan cerita ke draf |
| POST | `/api/stories/{story_id}/chapters` | Pemilik | Tambah bab baru |
| POST | `/api/stories/{story_id}/like` | Masuk | Suka |
| DELETE | `/api/stories/{story_id}/like` | Masuk | Batal suka |
| POST | `/api/stories/{story_id}/share` | Publik | Catat bagikan. Badan: `channel` |
| GET | `/api/report-reasons` | Publik | 4 alasan laporan |
| POST | `/api/stories/{story_id}/report` | Masuk | Laporkan. Badan: `reason`, `note` |

## 6.5 Bab dan komentar – `routers/chapters.py`

| Metode | Alamat | Akses | Kegunaan |
| --- | --- | --- | --- |
| GET | `/api/chapters/{chapter_id}` | Publik | Isi bab untuk dibaca: `chapter`, `story`, `scenes`, `prev`, `next`. Menambah jumlah dibaca dan menyimpan bab terakhir pembaca. Dengan `?edit=true` (khusus pemilik) dipakai editor dan tidak menambah jumlah dibaca |
| PUT | `/api/chapters/{chapter_id}` | Pemilik | Simpan seluruh isi bab: `title` dan `scenes` (contoh di 6.10) |
| POST | `/api/chapters/{chapter_id}/publish` | Pemilik | Terbitkan bab (bab kosong ditolak). Cerita berstatus draf ikut terbit |
| POST | `/api/chapters/{chapter_id}/unpublish` | Pemilik | Kembalikan bab ke draf |
| DELETE | `/api/chapters/{chapter_id}` | Pemilik | Hapus bab (minimal tersisa 1) |
| GET | `/api/chapters/{chapter_id}/comments` | Publik | 200 komentar terbaru |
| POST | `/api/chapters/{chapter_id}/comments` | Masuk | Tulis komentar. Badan: `body`, `parent_id` (opsional) |
| DELETE | `/api/comments/{comment_id}` | Pemilik komentar / admin | Sembunyikan komentar |

## 6.6 Unggah file – `routers/media.py`

| Metode | Alamat | Akses | Kegunaan |
| --- | --- | --- | --- |
| POST | `/api/media` | Masuk | Unggah file. Dikirim sebagai *form* (`multipart/form-data`) berisi `kind` dan `file`. `kind` `foto_member` dan `foto_email` khusus admin. Jawaban: data media dengan `status` |
| GET | `/api/media/{media_id}` | Pemilik | Cek status olahan: `diunggah`, `diproses`, `siap` (ada `url`), atau `gagal` (ada `error`) |

Frontend memakai fungsi `uploadMedia()` di `frontend/lib/api.js`, yang mengunggah lalu menanyakan status setiap 1 detik (maks. 90 kali) sampai `siap` atau `gagal`.

## 6.7 Aset umum – `routers/assets.py`

| Metode | Alamat | Akses | Kegunaan |
| --- | --- | --- | --- |
| GET | `/api/genres` | Publik | Semua genre, urut |
| GET | `/api/backgrounds` | Publik | Latar bawaan yang aktif |
| GET | `/api/sticker-sets` | Publik | Set stiker resmi yang aktif (hanya stiker disetujui). Jika masuk, ditambah set "Stikerku" |
| POST | `/api/stickers/mine` | Masuk | Tambah stiker ke Stikerku. Badan: `media_id` (jenis `stiker`), `name` |
| DELETE | `/api/stickers/mine/{sticker_id}` | Pemilik | Hapus stiker sendiri |
| GET | `/api/home/member-photos` | Publik | Foto member beranda yang tayang minggu ini (2 foto) |
| GET | `/api/rankings?period=bulan` | Publik | 10 penulis teratas. `period`: `minggu`, `bulan`, `sepanjang_waktu` |

## 6.8 Admin – `routers/admin.py`

Semua alamat di bagian ini berawalan `/api/admin` dan berakses **Admin**.

| Metode | Alamat | Kegunaan |
| --- | --- | --- |
| GET | `/api/admin/stats` | Angka statistik dashboard |
| GET | `/api/admin/reports?status=menunggu` | Laporan dikelompokkan per cerita + alasan. `status`: `menunggu`, `disembunyikan`, `diabaikan`, `semua` |
| POST | `/api/admin/reports/action` | Badan: `ids` (daftar id laporan), `action`: `sembunyikan`, `abaikan`, `pulihkan` |
| GET | `/api/admin/genres` | Genre + jumlah cerita |
| POST | `/api/admin/genres` | Tambah genre: `name`, `color`, `sort_order` |
| PATCH | `/api/admin/genres/{genre_id}` | Ubah genre |
| DELETE | `/api/admin/genres/{genre_id}` | Hapus genre (ditolak jika masih dipakai) |
| GET | `/api/admin/stickers` | Set resmi + stiker pengguna yang menunggu tinjauan |
| POST | `/api/admin/sticker-sets` | Buat set resmi: `name` |
| POST | `/api/admin/sticker-sets/{set_id}/toggle` | Aktifkan/nonaktifkan set |
| POST | `/api/admin/sticker-sets/{set_id}/stickers` | Tambah stiker resmi: `media_id`, `name` |
| POST | `/api/admin/stickers/{sticker_id}/review` | Tinjau: `decision` (`disetujui`/`ditolak`), `to_set_id` (opsional, pindahkan ke set resmi) |
| DELETE | `/api/admin/stickers/{sticker_id}` | Hapus stiker |
| GET | `/api/admin/backgrounds` | Semua latar bawaan |
| POST | `/api/admin/backgrounds` | Tambah latar: `name`, `media_id` (jenis `latar`) |
| POST | `/api/admin/backgrounds/{bg_id}/toggle` | Aktifkan/nonaktifkan latar |
| GET | `/api/admin/member-photos?slot=beranda` | Stok foto + jadwal satu putaran. `slot`: `beranda` atau `email` |
| POST | `/api/admin/member-photos?slot=beranda` | Tambah foto: `media_id`, `member_name` |
| POST | `/api/admin/member-photos/{photo_id}/move?direction=1&slot=beranda` | Geser urutan (1 = turun, -1 = naik) |
| DELETE | `/api/admin/member-photos/{photo_id}?slot=beranda` | Hapus foto dari stok |
| POST | `/api/admin/member-photos/next?slot=beranda` | Majukan giliran sekarang juga |
| POST | `/api/admin/member-photos/reset?slot=beranda` | Ulang giliran dari awal |
| POST | `/api/admin/email-test` | Kirim contoh email konfirmasi (dengan foto email minggu ini) ke email admin |
| GET | `/api/admin/users?q=` | 100 pengguna terbaru, bisa dicari nama/email |
| PATCH | `/api/admin/users/{user_id}` | Ubah `status` (`aktif`/`diblokir`), `role` (`pengguna`/`admin`), atau `verify_email: true`. Tidak bisa mengubah akun sendiri |
| POST | `/api/admin/rankings/recompute` | Hitung ulang peringkat penulis sekarang |

## 6.9 Lainnya

| Metode | Alamat | Akses | Kegunaan |
| --- | --- | --- | --- |
| GET | `/api/health` | Publik | Cek backend hidup: `{"ok": true, "storage": "...", "queue": "..."}` |
| GET | `/files/media/...` | Publik | File hasil olahan (hanya mode penyimpanan `local`) |

## 6.10 Contoh bentuk data

Contoh berikut memperlihatkan bentuk permintaan untuk alamat yang paling sering dipakai, supaya mudah ditiru saat membuat fitur baru.

**Daftar** – `POST /api/auth/register`

```json
{ "username": "dandy.fn", "email": "nama@gmail.com", "password": "rahasia123",
  "birth_date": "2000-05-05", "agree": true }
```

**Masuk** – `POST /api/auth/login`, lalu `token` dari jawabannya dikirim di permintaan berikutnya:

```json
{ "identifier": "dandy.fn", "password": "rahasia123" }
```

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Simpan isi bab** – `PUT /api/chapters/{chapter_id}`

```json
{
  "title": "Bab 1: Awal",
  "scenes": [
    {
      "background_type": "bawaan", "background_id": "<id latar>", "dim_percent": 20,
      "elements": [
        { "type": "teks", "x": 30, "y": 20, "rotation": 350, "opacity": 80, "text": "Halo",
          "style": { "box": "putih", "font": "serif", "size": 24, "width": 420 } },
        { "type": "stiker", "x": 70, "y": 70, "rotation": 15, "flip_x": true, "scale": 100,
          "sticker_id": "<id stiker>" }
      ]
    },
    { "background_type": "unggahan", "background_media_id": "<id media latar>", "elements": [] }
  ]
}
```

Batas yang diperiksa: maks. 60 adegan, maks. 40 elemen per adegan, `x`/`y` 0–100, `rotation` 0–360, `scale` 20–300, `opacity` 10–100, `dim_percent` 0–60.

## 6.11 Bentuk pesan kesalahan

Semua kesalahan dijawab dengan kode status HTTP dan isi `detail`. Bentuk `detail` ada empat, dan frontend (`api()` di `frontend/lib/api.js`) mengubah semuanya menjadi `ApiError` yang berisi `message`, `field`, `errors`, dan `code`.

| Bentuk | Contoh | Kapan |
| --- | --- | --- |
| Teks biasa | `{"detail": "Cerita tidak ditemukan"}` | Kesalahan umum |
| Per kolom | `{"detail": {"field": "username", "message": "...", "errors": {"username": "...", "password": "..."}}}` | Isian formulir salah. `field` = kolom pertama yang salah, `errors` = semua kolom yang salah |
| Kode khusus | `{"detail": {"code": "EMAIL_BELUM_DIKONFIRMASI", "email": "...", "message": "..."}}` | Masuk sebelum konfirmasi email (status 403) |
| Format dari FastAPI | `{"detail": [{"loc": ["body", "email"], "msg": "..."}]}` | Tipe data salah, misalnya format email (status 422). Frontend menerjemahkannya ke pesan Bahasa Indonesia per kolom |

Arti kode status yang dipakai: **400** isian tidak sesuai aturan, **401** belum masuk atau token tidak berlaku, **403** tidak berhak (bukan pemilik, bukan admin, akun diblokir, email belum dikonfirmasi), **404** data tidak ditemukan, **422** format data salah.

## 6.12 Mencoba API dari browser

Halaman http://localhost:8000/docs (Swagger UI) bisa dipakai untuk mencoba setiap alamat tanpa frontend. Caranya:

1. Buka `POST /api/auth/login`, klik **Try it out**, isi `identifier` dan `password`, klik **Execute**, lalu salin nilai `token` dari jawabannya.
2. Buka alamat lain yang perlu masuk, klik **Try it out**, dan isi kolom `authorization` dengan `Bearer ` diikuti token tadi (ada spasi setelah kata Bearer).
3. Klik **Execute** dan lihat jawabannya di bawah tombol.
