# 2. Daftar fitur

Dokumen ini mendaftar semua fitur yang ada di aplikasi, dikelompokkan menurut siapa yang memakainya. Setiap fitur diberi tanda status supaya jelas mana yang sudah bisa dipakai dan mana yang belum.

| Tanda | Arti |
| --- | --- |
| ✅ | Sudah dibuat dan sudah diuji |
| 🟡 | Sudah ada di kode, tetapi belum lengkap atau belum diuji dengan layanan sungguhan |
| ⬜ | Belum dibuat (rencananya ada di [10-riwayat-dan-tahap-selanjutnya.md](10-riwayat-dan-tahap-selanjutnya.md)) |

Angka-angka batas (misalnya "maksimal 60 adegan") di bawah ini diambil langsung dari kode, jadi bisa dipakai sebagai acuan saat menguji.

## 2.1 Tamu (belum masuk)

Tamu adalah pengunjung yang belum masuk. Mereka sudah bisa membaca semua cerita yang terbit, sehingga orang bisa mencoba dulu sebelum mendaftar.

| Status | Fitur | Keterangan |
| --- | --- | --- |
| ✅ | Beranda tamu `/` | Judul "Datang karena oshi. Bertahan karena cerita.", tombol Mulai, 2 foto member minggu ini (miring, bergiliran tiap minggu), 2 kartu cerita tren dari database, bagian "Sedang tren" (7 sampul, bisa digeser), bagian genre "Semua genre. Semua setlist. Semua kamu.", ajakan menulis, footer. Pengunjung yang sudah masuk otomatis diarahkan ke `/beranda` |
| ✅ | Menu Jelajahi | Daftar genre di header beranda tamu, membuka `/beranda?genre=<slug>` |
| ✅ | Kotak cari dengan saran langsung | Saran muncul 0,25 detik setelah mengetik: cerita (dicocokkan dari judul) dan penulis (dari nama pengguna atau nama tampilan). Enter membuka `/cari?q=...` |
| ✅ | Membaca cerita terbit | `/cerita/[id]` dan `/baca/[id]` bisa dibuka tanpa masuk |
| ✅ | Profil penulis | `/profil/[username]`: banner, avatar, bio, jumlah cerita, total dibaca, pengikut, mengikuti, daftar cerita |
| ✅ | Bagikan cerita | Salin tautan, WhatsApp, X. Setiap bagikan dicatat (juga dari tamu) |

## 2.2 Akun

Fitur akun mengatur cara orang mendaftar, masuk, dan mengelola identitasnya. Bagian ini paling banyak diperbaiki setelah dicoba, terutama soal pesan kesalahan dan konfirmasi email.

| Status | Fitur | Keterangan |
| --- | --- | --- |
| ✅ | Daftar dengan email `/masuk?mode=daftar` | Isian: nama pengguna, email, kata sandi, tanggal lahir, centang Aturan Komunitas. **Semua kesalahan ditampilkan sekaligus di bawah kolomnya masing-masing**, ditambah ringkasan di atas tombol yang bisa diklik untuk melompat ke kolom itu |
| ✅ | Aturan nama pengguna | 3–20 karakter; hanya huruf a–z, angka 0–9, titik, garis bawah; huruf besar otomatis jadi kecil; tidak boleh nama yang dicadangkan atau sudah dipakai. Pesan menjelaskan semua masalah sekaligus, misalnya spasi dan karakter terlarang |
| ✅ | Cek nama pengguna langsung | Saat mengetik muncul "Tersedia: dometheater48.id/@nama" atau alasan penolakannya |
| ✅ | Aturan lain | Kata sandi minimal 8 karakter; usia minimal 13 tahun; tanggal lahir tidak boleh di masa depan |
| ✅ | Konfirmasi email wajib | Setelah daftar muncul layar "Cek email kamu". Tautan berlaku 48 jam dan hanya bisa dipakai sekali. Bisa kirim ulang dari layar itu, dari pesan saat gagal masuk, atau dengan mendaftar ulang memakai email yang sama |
| ✅ | Email berdesain | Email konfirmasi, ganti email, dan reset sandi memakai template HTML berwarna dometheater48 dengan 1 foto member minggu ini (tanpa nama member). Foto ditempel di dalam email, jadi tetap tampil walau website masih di laptop |
| ✅ | Masuk `/masuk` | Pakai email **atau** nama pengguna. Jika email belum dikonfirmasi, muncul penjelasan dan tombol kirim ulang tautan |
| 🟡 | Masuk dengan Google | Kode sudah ada (tombol Google muncul jika `GOOGLE_CLIENT_ID` diisi). Belum dicoba dengan Client ID sungguhan |
| ✅ | Lupa sandi `/lupa-sandi` dan `/reset-sandi` | Tautan reset berlaku 2 jam. Jawaban selalu "ok" supaya orang lain tidak bisa menebak email mana yang terdaftar |
| ✅ | Edit profil `/pengaturan` | Nama tampilan (maks. 60), bio (maks. 500), foto profil (dipotong 400×400), banner profil (1600×400). Dibuka dari tombol "Edit profil" di halaman profil sendiri |
| ✅ | Ganti nama pengguna | Hanya 1 kali tiap 30 hari; pesan menyebut tanggal kapan boleh mengganti lagi |
| ✅ | Ganti email | Tautan konfirmasi dikirim ke email baru; email baru berlaku setelah tautan diklik |
| ✅ | Ganti kata sandi | Sandi lama wajib benar (akun Google tanpa sandi boleh langsung membuat sandi) |
| ✅ | Ikuti penulis | Dari profil atau daftar penulis terpopuler |
| ✅ | Tab profil | Cerita (yang terbit), Disukai, Draf (hanya terlihat oleh pemiliknya) |
| ✅ | Keluar | Dari menu akun di header |

## 2.3 Membaca

Pengalaman membaca adalah inti produk. Halaman baca dibuat seperti webtoon: adegan tersusun dari atas ke bawah dan pembaca cukup menggulir.

| Status | Fitur | Keterangan |
| --- | --- | --- |
| ✅ | Beranda pengguna `/beranda` | Cerita pilihan minggu ini (skor suka×2 + dibaca), ajakan "Punya ide cerita?", chip genre, daftar "Cerita populer" atau "Cerita <genre>", "Penulis terpopuler" dengan pilihan Minggu ini / Bulan ini / Sepanjang waktu |
| ✅ | Halaman cerita `/cerita/[id]` | Header cerita (banner, sampul, judul, @penulis, tombol suka/komentar/bagikan, genre, tag, sinopsis), daftar bab, tombol lanjutkan membaca dari bab terakhir yang dibuka |
| ✅ | Halaman baca `/baca/[id]` | Header gelap yang menempel di atas dengan judul cerita dan bab, garis kemajuan baca, daftar bab yang bisa dibuka-tutup, tombol bab sebelumnya/berikutnya |
| ✅ | Latar aktif/mati | Tombol "Latar: aktif" / "Latar: mati (hemat kuota)". Pilihan disimpan di browser (`dt48_bg`) |
| ✅ | Layar normal/penuh | Lebar normal 760 px atau selebar layar. Pilihan disimpan di browser (`dt48_lebar`) dan posisi baca dijaga saat berpindah mode. Tombol ini disembunyikan di HP |
| ✅ | Adegan menyesuaikan layar | Ukuran desain 720×960 diperkecil atau diperbesar rata, sehingga posisi elemen sama di HP maupun laptop |
| ✅ | Suka, komentar, bagikan | Suka per cerita; komentar per bab (1–1000 karakter); komentar bisa dihapus pemiliknya atau admin |
| ✅ | Laporkan cerita | 4 alasan tetap + catatan (maks. 1000 karakter) |
| ✅ | Catatan baca | Setiap bab dibuka, jumlah dibaca cerita bertambah 1 dan bab terakhir yang dibuka pengguna disimpan |
| ⬜ | Balasan komentar | Database dan API sudah mendukung `parent_id`, tetapi tampilan balasan belum dibuat |
| ⬜ | Penyaringan cerita sesuai umur | Tanggal lahir sudah disimpan, aturannya belum dibuat |

## 2.4 Menulis

Penulis bekerja di tiga halaman: daftar ceritanya, detail satu cerita, dan editor bab. Editor adalah halaman paling rumit di aplikasi ini; cara kerjanya dijelaskan di [09-alur-penting.md](09-alur-penting.md#94-model-adegan-dan-editor).

| Status | Fitur | Keterangan |
| --- | --- | --- |
| ✅ | Ceritaku `/tulis` | Semua cerita milik sendiri (draf dan terbit), tombol buat cerita baru |
| ✅ | Buat cerita | Cerita baru otomatis mendapat "Bab 1" dan genre pertama |
| ✅ | Detail cerita `/tulis/[id]` | Judul (1–120 karakter), sinopsis (maks. 2000), genre, tag (maks. 10, boleh diawali `#`), sampul (512×800), banner cerita (1600×400), centang "Cerita sudah tamat", terbitkan atau sembunyikan cerita, hapus cerita |
| ✅ | Kelola bab | Tambah bab, terbitkan bab, kembalikan ke draf, hapus bab (minimal tersisa 1; nomor bab diurutkan ulang) |
| ✅ | Aturan terbit | Bab kosong tidak bisa diterbitkan. Menerbitkan bab pertama otomatis menerbitkan ceritanya. Cerita yang disembunyikan admin tidak bisa diterbitkan ulang oleh penulis |
| ✅ | Editor bab `/editor/[id]` – adegan | Tambah, salin, naikkan/turunkan, hapus adegan; maksimal 60 adegan per bab |
| ✅ | Editor – latar | Polos (krem), latar bawaan dari admin, atau unggah sendiri (dipotong 3:4 menjadi 1080×1440); gelapkan latar 0–60% |
| ✅ | Editor – elemen | Teks kotak putih, gelembung dialog, teks tanpa kotak, gambar, stiker, suara, video; maksimal 40 elemen per adegan |
| ✅ | Editor – posisi bebas | Geser dengan mouse atau jari; tombol panah menggeser 1% (tahan Shift untuk 5%); 9 tombol posisi cepat |
| ✅ | Editor – bentuk elemen | Miring 0–360°, balik kiri-kanan dan atas-bawah, ukuran 20–300%, ke depan/ke belakang (urutan lapisan), salin elemen, hapus (tombol Delete) |
| ✅ | Editor – gaya teks | Font sans / serif / tulisan tangan, ukuran, 8 warna + warna lain, tebal, miring, perataan, lebar kotak, bentuk kotak, transparansi 10–100% (khusus teks) |
| ✅ | Editor – simpan | Tombol Simpan draf, simpan otomatis 20 detik setelah perubahan terakhir, peringatan jika menutup halaman sebelum tersimpan, tombol Pratinjau dan Terbitkan |
| ✅ | Stikerku | Pengguna mengunggah stiker sendiri (wajib PNG/WebP transparan) dan langsung bisa memakainya di ceritanya sendiri. Stiker masuk daftar tinjauan admin dan statusnya tampil di editor |
| ✅ | Batas ukuran file | Gambar 5 MB, suara 10 MB, video 50 MB |
| 🟡 | Suara dan video | Bisa diunggah dan diputar, tetapi disimpan apa adanya (belum dikonversi atau dikompres) |

## 2.5 Admin

Dashboard admin ada di `/admin` dan hanya bisa dibuka akun berperan admin. Halaman ini punya 8 tab di sisi kiri; angka merah di tab menunjukkan pekerjaan yang menunggu.

| Status | Tab | Isi |
| --- | --- | --- |
| ✅ | Moderasi laporan | Laporan dikelompokkan per cerita dan alasan, beserta jumlah pelapor dan catatannya. Aksi: Sembunyikan cerita, Abaikan, Pulihkan. Saring menurut status |
| ✅ | Kelola genre | Tambah, ubah nama/warna/urutan, hapus (ditolak jika genre masih dipakai cerita) |
| ✅ | Kelola stiker | Set resmi: buat, aktifkan/nonaktifkan, tambah stiker. Tinjau stiker pengguna: setujui (boleh dipindah ke set resmi) atau tolak; hapus stiker |
| ✅ | Latar bawaan | Tambah latar dari gambar, aktifkan/nonaktifkan. 6 latar berupa gradasi warna sudah disediakan saat database diisi |
| ✅ | Foto member beranda | Unggah PNG transparan + nama member, atur urutan antrean, lihat jadwal satu putaran penuh, majukan giliran, ulang dari awal. Tampil 2 foto per minggu |
| ✅ | Foto email konfirmasi | Stok terpisah, tampil 1 foto per minggu, boleh tidak transparan. Ada pratinjau email dan tombol "Kirim contoh email" ke email admin |
| ✅ | Kelola pengguna | Cari nama/email, blokir dan buka blokir, jadikan admin atau pengguna, konfirmasi email secara manual |
| ✅ | Statistik | Jumlah pengguna (total dan 7 hari terakhir), cerita terbit, laporan menunggu, stiker menunggu, penyimpanan terpakai, cerita terbit per genre 30 hari terakhir |
| ✅ | Hitung ulang peringkat | Memaksa peringkat penulis dihitung saat itu juga |

## 2.6 Pekerjaan otomatis (worker)

Sebagian pekerjaan tidak dipicu oleh klik pengguna, melainkan berjalan sendiri sesuai jadwal. Semua itu dikerjakan oleh *worker*, program terpisah yang dijalankan lewat `4-jalankan-worker.bat`.

| Status | Pekerjaan | Jadwal (WIB) |
| --- | --- | --- |
| ✅ | Hitung peringkat penulis (skor = suka + komentar + bagikan untuk cerita terbit) | Saat worker mulai, lalu setiap 1 jam |
| ✅ | Majukan giliran foto member beranda dan email | Setiap pergantian minggu (Senin 00.00) |
| ✅ | Bersih-bersih: token kedaluwarsa, file unggahan mentah lebih dari 24 jam, akun belum dikonfirmasi lebih dari 7 hari | Setiap hari pukul 03.00 |
| 🟡 | Memproses antrean media | Setiap 3 detik, **hanya** jika `QUEUE_BACKEND=azure`. Dalam mode `inline` (bawaan), file diproses langsung oleh backend |

## 2.7 Keterbatasan yang sudah diketahui

Beberapa perilaku aplikasi masih sederhana dan perlu dipertimbangkan sebelum dipakai banyak orang. Daftar ini bukan kerusakan, tetapi hal yang sengaja ditunda.

- Jumlah dibaca bertambah setiap kali bab dibuka, termasuk jika orang yang sama memuat ulang halaman.
- Stiker milik pengguna yang **ditolak** admin masih bisa dipakai pemiliknya di ceritanya sendiri; penolakan hanya mencegah stiker itu masuk set resmi.
- Kotak cari di header menulis "Cari judul, penulis, atau tag…", tetapi pencarian tag belum dibuat.
- Aturan Komunitas, Privasi, dan Bantuan baru berupa tulisan (belum bisa diklik) di footer beranda tamu; halamannya belum dibuat.
- Token login disimpan di `localStorage` browser dan belum ada pembatasan jumlah percobaan masuk (*rate limit*).
- Akun admin bawaan memakai email `admin@dometheater48.local`. Alamat berakhiran `.local` ditolak oleh pemeriksa email, jadi admin perlu mengganti emailnya ke alamat sungguhan di `/pengaturan` agar bisa menerima "Kirim contoh email" dan memakai Lupa sandi.
