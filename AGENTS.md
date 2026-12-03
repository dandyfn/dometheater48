# AGENTS.md – panduan untuk asisten AI

File ini untuk asisten AI (Claude, ChatGPT, Copilot, Cursor, dan lainnya) yang membantu mengedit proyek dometheater48. Baca seluruhnya sebelum mengubah kode, lalu baca dokumen di `docs/` yang berkaitan dengan tugasmu.

## Konteks singkat

dometheater48 adalah platform cerita fandom JKT48 bergaya webtoon (bab = rangkaian adegan 3:4 berisi elemen bebas posisi), dibuat untuk belajar cloud computing. Backend FastAPI + SQLAlchemy 2 di `backend/app/`, worker di `backend/app/worker.py`, frontend Next.js 15 (App Router, semua halaman client component) di `frontend/`. Database di laptop: MySQL Laragon. Rencana hosting: AWS (lihat `docs/10-riwayat-dan-tahap-selanjutnya.md`).

Peta dokumen:

| Butuh tahu tentang | Baca |
| --- | --- |
| Tujuan, istilah, keputusan yang sudah diambil | `docs/01-tujuan-dan-konsep.md` |
| Fitur yang ada / belum ada | `docs/02-fitur.md` |
| Warna, huruf, halaman, model adegan | `docs/03-desain-ui.md` |
| Bagian aplikasi dan isi `.env` | `docs/04-arsitektur.md` |
| Tabel dan kolom | `docs/05-database.md` |
| Alamat API dan bentuk kesalahan | `docs/06-api.md` |
| File mana untuk apa | `docs/07-struktur-folder.md` |
| Cara menjalankan dan menguji | `docs/08-menjalankan-lokal.md` |
| Cara kerja alur penting | `docs/09-alur-penting.md` |
| Resep perubahan | `docs/11-panduan-mengubah.md` |

## Aturan wajib saat mengubah kode

1. **Pesan kesalahan wajib menunjuk kolom yang salah** dan menjelaskan cara memperbaikinya. Backend memakai `field_error(field, message, errors=...)` (`backend/app/routers/auth.py`); frontend menampilkan `FieldError` di bawah kolom dan kelas `input-invalid`. Ini aturan dari pemilik proyek, bukan saran.
2. **Backend adalah penentu aturan.** Validasi di frontend (`frontend/lib/validate.js`) harus memakai aturan dan kalimat yang sama dengan backend. Jika satu diubah, ubah keduanya.
3. **Semua teks antarmuka dan email dalam Bahasa Indonesia**, sopan dan santai dengan sapaan "kamu".
4. **Kolom baru di tabel lama** wajib dicatat di `ADDED_COLUMNS` (`backend/app/migrations.py`), selain di `models.py`.
5. **Kolom waktu** memakai `UTCDateTime`; jangan memakai `DateTime` biasa.
6. **Elemen adegan** dipakai bersama editor dan halaman baca lewat `frontend/components/SceneView.js`. Jenis elemen atau gaya teks baru harus ditambahkan di backend (`ElementIn`, `ALLOWED_STYLE` di `routers/chapters.py`), `SceneView.js`, dan editor sekaligus.
7. **Jangan menyimpan rahasia di kode.** `backend/.env` tidak boleh di-commit; pengaturan baru ditambahkan ke `config.py` dan `.env.example`.
8. **Jangan membuat konten karangan yang tampil seolah asli** di halaman publik (komentar, testimoni, jumlah suka buatan). Data contoh hanya lewat `seed.py --demo` dan hanya untuk laptop.
9. **Pertahankan aturan komunitas**: tanpa konten seksual tentang member, tanpa romance yang melibatkan member di bawah 18 tahun, usia minimal 13 tahun, nama member tidak ditulis di email, keterangan "proyek fan" di footer dan email.
10. **File `.bat` memakai akhir baris CRLF.** Pemilik proyek memilih membuka 3 jendela (backend, worker, frontend) sendiri-sendiri; jangan membuat skrip gabungan.

## Cara menguji

Jalankan keduanya sebelum menyatakan pekerjaan selesai. Uji backend harus berakhir dengan `SEMUA UJI LULUS`, dan `npm run dev` perlu dihentikan dulu sebelum build karena keduanya memakai folder `.next` yang sama.

```bat
cd backend
.venv\Scripts\activate
python -m tests.uji_cepat

cd ..\frontend
npm run build
```

`tests/uji_cepat.py` memakai database SQLite sementara dan menangkap email, jadi aman dijalankan kapan saja. Tambahkan langkah uji baru di file itu untuk fitur backend yang penting.

## Setelah selesai mengubah

- Perbarui dokumen yang terdampak (minimal `docs/02-fitur.md` dan bagian riwayat di `docs/10-riwayat-dan-tahap-selanjutnya.md`; juga 05/06 jika tabel atau API berubah).
- Jika memberikan perubahan dalam bentuk file untuk diekstrak pemilik, **gabungkan semua file yang berubah dalam satu paket zip** dengan struktur folder yang sama seperti proyek, dan sebutkan file yang perlu dihapus (jika ada).

## Cara berkomunikasi dengan pemilik proyek

Pemilik proyek sedang belajar sambil membangun. Saat menjelaskan atau memberi arahan:

- Pakai Bahasa Indonesia yang mudah dibayangkan; setiap istilah teknis disertai kalimat penjelasnya.
- Susun penjelasan berurutan: **tujuan → cara kerja → hasil → selanjutnya apa**. Jangan memunculkan daftar atau rincian tanpa kalimat pengantar.
- Arahan pengerjaan dibuat dalam **3 langkah**, setiap langkah dijelaskan rinci, termasuk **di folder mana** perintah dijalankan.
- Jika arahan memakai file yang kamu buat, **kirimkan filenya bersama arahan itu**, bukan hanya menyebut namanya.
