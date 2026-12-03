# 3. Desain tampilan

Dokumen ini mencatat aturan tampilan dometheater48: logo, warna, huruf, komponen, peta halaman, dan model adegan. Tujuannya supaya perubahan desain berikutnya tetap konsisten, dan supaya kamu tahu file mana yang harus diubah untuk setiap bagian tampilan.

Hampir semua gaya tampilan diatur di satu file, `frontend/app/globals.css`. Sebagian halaman juga menulis gaya langsung di elemennya (atribut `style={{ ... }}` di file `page.js`), terutama untuk tata letak yang hanya dipakai sekali.

## 3.1 Logo dan ikon

Logo dometheater48 hanya berupa tulisan, tanpa gambar.

- **Tulisan**: `dometheater48`, huruf kecil semua.
- **Huruf**: Lobster Two, tebal (700), miring (*italic*). Ini alternatif logo nomor 20 yang dipilih dari kanvas desain.
- **Warna**: merah `#E11D48`. Di header gelap halaman baca, logo memakai merah muda `#FB7199` supaya tetap terbaca.
- **Di kode**: komponen `Logo` di `frontend/components/ui.js` dan kelas `.logo` di `globals.css`. Huruf Lobster Two dimuat dari Google Fonts di `frontend/app/layout.js`.
- **Di email**: program email (Gmail dan lain-lain) tidak bisa memuat huruf dari Google Fonts, jadi logo di email memakai Georgia tebal miring dengan warna yang sama. Templatenya ada di `backend/app/mail.py`.
- **Ikon tab browser (favicon)**: kotak merah bersudut bulat bertuliskan "48" putih, file `frontend/public/favicon.svg`.

## 3.2 Warna

Warna disimpan sebagai *variabel CSS*, yaitu nama yang mewakili satu kode warna (misalnya `var(--red)`). Jika satu variabel diubah di `globals.css`, semua bagian yang memakainya ikut berubah. Tabel berikut berisi semua variabel warna beserta kegunaannya.

| Variabel | Kode | Dipakai untuk |
| --- | --- | --- |
| `--red` | `#E11D48` | Warna utama: logo, tombol utama, pilihan aktif, label genre |
| `--red-deep` | `#BE123C` | Tautan, tombol utama saat disentuh mouse |
| `--red-dark` | `#9F1239` | Teks merah gelap, pesan kesalahan |
| `--pink` | `#FB7199` | Aksen: garis kemajuan baca, garis fokus, garis elemen terpilih di editor |
| `--pink-soft` | `#FFE4EC` | Latar label tag dan pilihan aktif |
| `--pink-bg` | `#FFF7F9` | Latar halaman |
| `--line` | `#F3D9E1` | Garis tepi kartu, kolom isian, pemisah |
| `--ink` | `#1C1220` | Teks utama, header halaman baca, tombol gelap |
| `--ink-2` | `#4A3B47` | Teks kedua |
| `--muted` / `--muted-2` | `#8A6B7A` / `#6B5563` | Teks redup (keterangan, waktu) |
| `--paper` | `#FFFBF5` | Latar adegan polos dan kolom baca (krem) |
| `--green` / `--green-bg` | `#15803D` / `#DCFCE7` | Status berhasil, misalnya label "terbit" |
| `--amber` / `--amber-bg` | `#B45309` / `#FEF3C7` | Status menunggu |

Beberapa warna lain ditulis langsung di halaman: latar bagian atas beranda tamu `#FDECEF`, latar editor `#F6EEF2`, dan garis header baca `#3B2633`.

## 3.3 Huruf

Ada empat jenis huruf, masing-masing dengan tugas berbeda. Semuanya dimuat dari Google Fonts di `frontend/app/layout.js` dan punya variabel CSS sendiri.

| Variabel | Huruf | Dipakai untuk |
| --- | --- | --- |
| `--sans` | Plus Jakarta Sans (400–800) | Semua tulisan antarmuka; pilihan font "Sans" di editor |
| `--serif` | Lora (400, 600, miring) | Pilihan font "Serif" di editor; bawaan teks kotak putih (narasi) |
| `--hand` | Caveat (600) | Pilihan font "Tulisan tangan" di editor |
| `--logo` | Lobster Two (700 miring) | Logo |

## 3.4 Komponen dasar

Komponen dasar adalah potongan tampilan yang dipakai berulang. Kelas-kelas di bawah ini didefinisikan di `globals.css`, sedangkan komponen React (misalnya `Avatar`, `ErrorBox`) ada di `frontend/components/ui.js`.

| Kelas / komponen | Bentuk |
| --- | --- |
| `.btn` | Tombol berbentuk pil (sudut sangat bulat), tinggi minimal 44 px supaya mudah disentuh di HP |
| `.btn-primary`, `.btn-dark`, `.btn-outline-red`, `.btn-ghost`, `.btn-sm`, `.btn-danger` | Variasi tombol: merah, gelap, garis merah, transparan, kecil, bahaya |
| `.card` | Kartu putih bersudut 20 px dengan garis tepi tipis |
| `.pill`, `.pill-red`, `.pill-pink`, `.pill-green`, `.pill-amber`, `.pill-gray` | Label kecil untuk genre, tag, dan status |
| `.input`, `.textarea`, `.select` | Kolom isian tinggi 48 px |
| `.seg` | Pilihan berderet seperti saklar (contoh: Normal / Layar penuh, Minggu ini / Bulan ini) |
| `.dropdown` | Menu yang muncul di bawah tombol (menu akun, menu Jelajahi) |
| `.avatar` | Foto profil bulat; jika tidak ada foto, tampil inisial nama |
| `.cover` | Sampul cerita rasio 2:3 |
| `.field-error`, `.input-invalid`, `.error-summary`, `.field-ok` | Pesan kesalahan di bawah kolom, kolom bergaris merah, ringkasan kesalahan, pesan berhasil hijau |
| `ErrorBox` | Kotak kesalahan halaman yang otomatis digulir ke tengah layar supaya tidak terlewat |
| `Footer` | Aturan Komunitas singkat dan keterangan proyek fan |

## 3.5 Peta halaman

Setiap alamat di website sama dengan satu folder di `frontend/app/` (cara kerja Next.js App Router). Bagian dalam kurung siku seperti `[id]` berarti bagian alamat yang berubah-ubah, misalnya nomor cerita. Tabel berikut adalah daftar lengkapnya.

| Alamat | Halaman | Perlu masuk? | File |
| --- | --- | --- | --- |
| `/` | Beranda tamu | Tidak (yang sudah masuk diarahkan ke `/beranda`) | `app/page.js` |
| `/masuk` | Masuk dan daftar (`?mode=daftar`), layar "Cek email kamu" | Tidak | `app/masuk/page.js` |
| `/lupa-sandi` | Minta tautan reset sandi | Tidak | `app/lupa-sandi/page.js` |
| `/reset-sandi?token=...` | Buat sandi baru (dibuka dari email) | Tidak | `app/reset-sandi/page.js` |
| `/verifikasi-email?token=...` | Konfirmasi email (dibuka dari email) | Tidak | `app/verifikasi-email/page.js` |
| `/beranda` | Beranda: cerita pilihan, genre, populer, penulis terpopuler | Tidak | `app/beranda/page.js` |
| `/cari?q=...` | Hasil pencarian cerita dan penulis | Tidak | `app/cari/page.js` |
| `/cerita/[id]` | Header cerita dan daftar bab | Tidak | `app/cerita/[id]/page.js` |
| `/baca/[id]` | Halaman baca satu bab (`[id]` = id bab) | Tidak | `app/baca/[id]/page.js` |
| `/profil/[username]` | Profil penulis | Tidak | `app/profil/[username]/page.js` |
| `/tulis` | Ceritaku | Ya | `app/tulis/page.js` |
| `/tulis/[id]` | Detail cerita milik sendiri | Ya | `app/tulis/[id]/page.js` |
| `/editor/[id]` | Editor bab (`[id]` = id bab) | Ya | `app/editor/[id]/page.js` |
| `/pengaturan` | Edit profil, akun, kata sandi | Ya | `app/pengaturan/page.js` |
| `/admin` | Dashboard admin | Ya, khusus admin | `app/admin/page.js` |
| alamat lain | Halaman "tidak ditemukan" | – | `app/not-found.js` |

Halaman yang perlu masuk memakai `useRequireAuth()` dari `frontend/lib/hooks.js`. Jika belum masuk, pengunjung diarahkan ke `/masuk?next=<alamat asal>` dan kembali ke alamat itu setelah berhasil masuk.

## 3.6 Tata letak halaman utama

Bagian ini menggambarkan susunan halaman-halaman yang paling sering dilihat, dari atas ke bawah, supaya mudah dicocokkan dengan kodenya.

**Beranda tamu (`/`).** Header putih berisi logo, menu Jelajahi, kotak cari, lalu tautan Tulis, Masuk, Daftar. Di bawahnya bagian merah muda (`#FDECEF`): kiri berisi judul besar, tagline, tombol "Mulai" dan "Sudah punya akun? Masuk"; kanan berisi 2 foto member minggu ini (miring -4° dan 5°) dengan 2 kartu cerita tren yang melayang di depannya. Setelah itu bagian "Sedang tren", bagian genre berlatar gelap, ajakan "Tulis cerita oshi-mu sendiri", dan footer.

**Header situs (halaman lain).** Logo, kotak cari, tombol merah "Tulis cerita", dan foto profil. Foto profil membuka menu: @nama, Profil saya, Ceritaku, Dashboard admin (khusus admin), Keluar. Tamu melihat tombol Masuk dan Daftar. Header ini sengaja tidak memuat tautan navigasi tambahan.

**Header cerita.** Dipakai di `/cerita/[id]` dan `/baca/[id]` (komponen `StoryHeader`). Banner setinggi 210 px, sampul 132×190 px yang menimpa bagian bawah banner, jumlah bab, jumlah dibaca, status tamat/berlanjut, judul berhuruf kapital, @penulis, baris aksi (suka, komentar, bagikan, laporkan), label genre dan tag, lalu sinopsis.

**Halaman baca.** Latar seluruh halaman gelap (`--ink`). Header gelap menempel di atas: logo merah muda, judul cerita dan bab, tombol Layar penuh, Bab sebelumnya, Bab berikutnya, dan garis kemajuan baca merah muda. Kolom baca berwarna krem, lebar 760 px (mode normal) atau selebar layar (mode penuh). Isinya header cerita, baris pilihan Normal/Layar penuh dan Latar aktif/mati, adegan-adegan, lalu komentar.

**Editor.** Latar `#F6EEF2`. Bar atas: logo, tautan kembali ke cerita, kolom judul bab, status simpan, label status bab, tombol Simpan draf, Pratinjau, dan Terbitkan bab (berubah menjadi "Simpan & perbarui" jika bab sudah terbit). Bagian bawah dibagi tiga: daftar adegan dan tombol tambah elemen di kiri, panggung adegan di tengah, panel bertab **Elemen / Latar / Stiker** di kanan.

**Dashboard admin.** Kolom kiri gelap berisi 8 tab; area kanan berisi isi tab yang dipilih.

## 3.7 Model adegan (panggung)

Adegan adalah bagian paling khas dari desain ini, jadi aturannya dicatat lengkap di sini. Aturan ini dipakai bersama oleh editor dan halaman baca melalui komponen `frontend/components/SceneView.js`, sehingga apa yang dilihat penulis sama persis dengan yang dilihat pembaca.

- **Ukuran desain** 720 × 960 piksel (rasio 3:4). Di layar sebenarnya panggung selalu selebar kolomnya, dan tingginya mengikuti rasio 3:4.
- **Satuan `cqw`.** Ukuran teks, lebar kotak, dan sudut bulat diubah dari piksel desain ke satuan `cqw` (*container query width*: 1 cqw = 1% lebar panggung). Rumusnya `ukuran_px / 7,2` cqw. Akibatnya seluruh isi adegan membesar dan mengecil bersama, sehingga posisi teks terhadap gambar tidak bergeser di HP.
- **Posisi dalam persen.** `x` dan `y` (0–100) adalah letak *titik tengah* elemen dari kiri dan atas panggung.
- **Urutan transformasi**: geser ke tengah (`translate(-50%, -50%)`), putar (`rotate`), lalu perbesar/balik (`scale`, nilai negatif berarti dibalik).
- **Lapisan**: elemen yang lebih belakang di daftar tampil lebih depan. Tombol "Ke depan/Ke belakang" memindahkan elemen ke ujung daftar.
- **Bentuk teks**: kotak putih (`putih`, bawaan untuk narasi, huruf serif), gelembung dialog (`gelembung`, tebal, sudut kiri bawah lancip), atau tanpa kotak (`tanpa`, tulisan putih berbayang untuk judul besar).
- **Latar**: polos (krem `--paper`), bawaan (gradasi CSS atau gambar dari admin), unggahan (gambar 1080×1440). Lapisan gelap 0–60% hanya dipasang jika latarnya bukan polos.
- **Transparansi** hanya berlaku untuk teks (10–100%). Stiker selalu tampil penuh, karena kesan transparannya didapat dari latar PNG yang kosong.

## 3.8 Bahasa dan nada tulisan

Semua teks antarmuka memakai Bahasa Indonesia yang santai tetapi sopan, dengan sapaan "kamu". Pesan kesalahan selalu menjelaskan **apa yang salah**, **di kolom mana**, dan **cara memperbaikinya**; contohnya "Kata sandi minimal 8 karakter (sekarang 5)." Ini aturan tetap proyek, bukan sekadar gaya.

## 3.9 Kemudahan akses

Beberapa kebiasaan kecil sudah dipakai supaya aplikasi nyaman untuk semua orang, dan sebaiknya diteruskan di halaman baru:

- target sentuh minimal 44 px (tombol, item menu);
- garis fokus merah muda saat menavigasi dengan keyboard (`:focus-visible`);
- `aria-label` untuk tombol yang hanya berisi ikon, `aria-pressed` untuk tombol saklar, `aria-expanded` untuk menu;
- gambar hiasan memakai `alt=""` supaya dilewati pembaca layar.
