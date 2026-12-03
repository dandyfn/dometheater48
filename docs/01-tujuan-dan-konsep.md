# 1. Tujuan dan konsep

Dokumen ini menjawab *kenapa* dometheater48 dibuat dan *apa* produknya, sebelum masuk ke rincian teknis di dokumen lain. Bacalah ini dulu kalau kamu, orang lain, atau asisten AI baru pertama kali membuka proyek ini.

## 1.1 Tujuan proyek

Proyek ini punya dua tujuan yang saling menguatkan. Tujuan pertama menentukan *cara* aplikasinya dibangun, tujuan kedua menentukan *apa* yang dibangun.

1. **Belajar cloud computing lewat aplikasi yang utuh.** Aplikasi ini sengaja dibuat lengkap: ada website (frontend), server API (backend), database, tempat menyimpan file, antrean pekerjaan, pekerja latar belakang (worker) dengan jadwal, dan pengiriman email. Setiap bagian dipisah supaya nanti bisa dipindahkan ke layanan cloud satu per satu, misalnya database ke layanan database terkelola dan file ke penyimpanan objek. Kode sudah memakai "saklar" di file `backend/.env` (contohnya `STORAGE_BACKEND=local` atau `azure`), jadi pindah tempat cukup dengan mengganti pengaturan, bukan menulis ulang aplikasi.
2. **Membuat platform cerita fandom JKT48.** Fans bisa menulis dan membaca cerita bertema JKT48 (horor, drama, komedi, romance, fiksi), mirip Wattpad, tetapi tampilannya hidup seperti webtoon: setiap adegan punya latar, teks, gelembung dialog, gambar, stiker, suara, dan video.

Hasil akhir yang dituju adalah aplikasi yang berjalan di AWS dan bisa dipakai orang lain. Saat ini aplikasinya sudah lengkap dan berjalan di laptop (Windows + Laragon); langkah menuju AWS ada di [10-riwayat-dan-tahap-selanjutnya.md](10-riwayat-dan-tahap-selanjutnya.md).

## 1.2 Konsep produk dalam satu paragraf

dometheater48 menggabungkan cara kerja Wattpad (penulis menerbitkan cerita per bab, pembaca menyukai, berkomentar, dan mengikuti penulis) dengan cara baca webtoon (pembaca cukup menggulir layar ke bawah). Bedanya, satu bab tidak berupa halaman teks panjang, melainkan rangkaian **adegan**. Satu adegan adalah "panggung" berukuran 3:4 yang berisi latar dan elemen-elemen yang bisa ditaruh di mana saja, diputar 0–360°, dibalik, dan diperbesar. Pembaca yang ingin hemat kuota bisa mematikan gambar latar.

## 1.3 Siapa penggunanya

Aplikasi mengenal tiga peran. Satu orang bisa berganti peran: tamu menjadi pengguna setelah mendaftar, dan pengguna biasa bisa diangkat menjadi admin.

| Peran | Bisa apa | Halaman utama |
| --- | --- | --- |
| Tamu (belum masuk) | Melihat beranda tamu, mencari, membaca cerita yang sudah terbit, membuka profil penulis, membagikan tautan | `/`, `/cerita/[id]`, `/baca/[id]`, `/cari` |
| Pengguna (sudah masuk) | Semua yang bisa dilakukan tamu, ditambah menyukai, berkomentar, melaporkan, mengikuti penulis, menulis cerita, mengunggah stiker sendiri, mengedit profil | `/beranda`, `/tulis`, `/editor/[id]`, `/profil/[username]`, `/pengaturan` |
| Admin | Semua yang bisa dilakukan pengguna, ditambah moderasi laporan, kelola genre, stiker, latar, foto member, pengguna, dan melihat statistik | `/admin` |

## 1.4 Istilah dalam aplikasi

Beberapa kata punya arti khusus di proyek ini. Tabel berikut menyamakan arti kata-kata itu, lengkap dengan tabel database tempat datanya disimpan (penjelasan tabel ada di [05-database.md](05-database.md)).

| Istilah | Artinya | Tabel |
| --- | --- | --- |
| Cerita | Karya milik satu penulis: judul, sinopsis, genre, tag, sampul, banner | `stories` |
| Bab | Bagian dari cerita. Setiap cerita minimal punya 1 bab | `chapters` |
| Adegan | Satu panggung 3:4 di dalam bab (maksimal 60 adegan per bab) | `scenes` |
| Elemen | Isi adegan: teks, gambar, stiker, suara, atau video (maksimal 40 per adegan) | `scene_elements` |
| Latar | Gambar belakang adegan: polos, latar bawaan dari admin, atau unggahan penulis | `backgrounds`, `media` |
| Gelap (dim) | Lapisan hitam tipis 0–60% di atas latar supaya tulisan tetap terbaca | kolom `scenes.dim_percent` |
| Set stiker | Kumpulan stiker. Set resmi dibuat admin; set "Stikerku" milik masing-masing pengguna | `sticker_sets`, `stickers` |
| Foto member | Foto PNG transparan yang tampil bergiliran di beranda tamu, atau foto di email konfirmasi | `member_photos` |
| Slot / tempat tayang | Tempat sebuah foto member tampil: `beranda` (2 foto/minggu) atau `email` (1 foto/minggu) | kolom `member_photos.slot` |
| Peringkat penulis | Daftar penulis terpopuler per minggu, bulan, dan sepanjang waktu | `author_rankings` |
| Laporan | Aduan pengguna tentang cerita yang melanggar aturan | `reports` |
| Status cerita | `draf` (belum terbit), `terbit` (bisa dibaca semua orang), `disembunyikan` (ditutup admin karena laporan) | kolom `stories.status` |

## 1.5 Aturan dan batasan yang sengaja dibuat

Ada aturan yang tidak muncul dari kebutuhan teknis, tetapi dari pertimbangan komunitas dan keamanan. Aturan-aturan ini sebaiknya dipertahankan kalau aplikasi diubah.

- **Aturan Komunitas**: tanpa konten seksual tentang member dan tanpa romance yang melibatkan member di bawah 18 tahun. Aturan ini tampil di footer, wajib disetujui saat mendaftar, dan menjadi pilihan alasan laporan.
- **Usia minimal 13 tahun** untuk membuat akun. Tanggal lahir disimpan untuk penyaringan cerita sesuai umur di masa depan (fitur penyaringannya belum dibuat) dan tidak ditampilkan di profil.
- **Konfirmasi email wajib**: akun email baru tidak bisa masuk sebelum tautan konfirmasi diklik. Akun yang 7 hari tidak dikonfirmasi dihapus otomatis.
- **Nama member tidak ditulis di email.** Foto member di email tampil tanpa nama supaya email tidak terkesan dikirim atau didukung oleh member.
- **Proyek fan.** Footer dan email selalu menyebut bahwa dometheater48 tidak berafiliasi dengan JKT48 maupun manajemennya.
- **Nama pengguna yang dicadangkan**: `admin`, `jkt48`, `dometheater48`, `api`, `masuk`, `daftar` tidak bisa dipakai pengguna.
- **Data contoh hanya untuk laptop.** Perintah `python -m app.seed --demo` membuat akun, cerita, dan komentar contoh untuk mencoba aplikasi. Jangan jalankan `--demo` di server sungguhan, karena komentar contoh akan terlihat seperti komentar asli.

## 1.6 Keputusan penting yang sudah diambil

Selama pengerjaan, ada beberapa pilihan yang sudah diputuskan. Tabel ini mencatatnya beserta alasannya, supaya keputusan yang sama tidak perlu dibahas ulang (kecuali memang ingin diubah).

| Hal | Keputusan | Alasan |
| --- | --- | --- |
| Hubungan dengan fansite JKT48 (FastAPI) | Aplikasi **terpisah**: backend, database, dan frontend sendiri | Supaya bisa dipelajari, di-deploy, dan diubah tanpa mengganggu fansite |
| Database di laptop | **MySQL dari Laragon** (dibuka lewat phpMyAdmin). Kode juga mendukung PostgreSQL | Laragon sudah terpasang dan biasa dipakai |
| Tempat hosting | **AWS** (rencana). Rancangan awal memakai Azure, jadi kode sudah punya mode `azure` untuk file dan antrean | Pilihan pengguna setelah versi lokal jalan |
| Logo | Tulisan **dometheater48** dengan huruf Lobster Two Bold Italic, merah `#E11D48` (alternatif nomor 20) | Dipilih dari beberapa alternatif logo yang dicari dengan acuan huruf sambung tebal miring seperti tulisan logo Vidio |
| Tagline beranda tamu | Judul "Datang karena oshi. Bertahan karena cerita." dan kalimat "Baca dan tulis cerita fandom yang hidup di tiap adegannya: latar, stiker, suara, dan video, dibaca sambil scroll seperti webtoon." | Tagline lama dinilai kurang jelas |
| Bentuk bacaan | Adegan 3:4 digulir ke bawah (gaya webtoon) dengan teks sebagai isi utama | Tampilan blog biasa terasa datar |
| Latar adegan | Bisa memilih latar bawaan dari admin atau mengunggah latar sendiri | Permintaan fitur kustomisasi latar |
| Stiker | Pengguna boleh mengunggah stiker sendiri; stiker **wajib** PNG/WebP transparan; teks boleh diatur transparansinya | Permintaan fitur stiker bebas posisi dan miring 0–360° |
| Foto member | Dua stok terpisah yang dikelola admin: beranda (2 foto/minggu, wajib transparan) dan email (1 foto/minggu) | Permintaan rotasi foto mingguan |
| Header situs | Tanpa tautan "Beranda · Genre · Populer"; menu akun berisi Profil saya, Ceritaku, Dashboard admin, Keluar | Tautan itu dianggap tidak perlu; edit profil dibuka dari halaman profil |
| Pesan kesalahan | **Selalu menunjuk kolom yang salah** dan menjelaskan cara memperbaikinya | Pengguna sempat tidak bisa daftar karena pesan error tidak jelas |

## 1.7 Dokumen rancangan sebelumnya

Sebelum kode ditulis, ada dua dokumen rancangan yang dibuat sebagai artifact di Claude (hanya bisa dibuka dari akun Claude pemilik proyek):

- Kanvas desain tampilan dan alternatif logo: https://claude.ai/artifact/DPsNoc3ZUKYxbwXm74S63T
- Dokumen rancangan database: https://claude.ai/artifact/VkYiqJEeZzm3DCYQaPuy1K

Dokumen rancangan database itu masih menyebut PostgreSQL dan Azure, karena ditulis sebelum keputusan memakai MySQL dan AWS. **Sekarang yang menjadi acuan adalah kode dan dokumentasi di folder `docs/` ini.** Kalau ada perbedaan, ikuti dokumentasi ini.
