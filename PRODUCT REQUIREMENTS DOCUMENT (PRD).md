# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## Sistem Pencatatan Penjualan dan Keuangan Harian Jempol Bakery

**STATUS: DRAFT SEMENTARA**

|  |  |
| --- | --- |
| **Nama Produk** | Sistem Pencatatan Penjualan dan Keuangan Harian Berbasis Digital Jempol Bakery |
| **Versi Dokumen** | v0.1 (Draft Sementara) |
| **Disusun oleh** | Tim A26-CS083 (Dwi, Adel, Dani, Loren, Jen, Shafa) (Pengembang) |
| **Untuk** | Jempol Bakery (Klien) |
| **Tanggal** | 24 November 2026 |
| **Dokumen Terkait** | Project Plan Asah 2026 – A26-CS083; Daftar Halaman Web Jempol; Wireframe Website Jempol Bakery |

---

# 1. Ringkasan Produk (Overview)

Jempol Bakery adalah UMKM bidang makanan dan minuman (FnB) yang menjual roti melalui tiga jalur: toko, mobil (penjualan keliling), dan online. Saat ini UMKM belum memakai aplikasi pencatatan, sehingga data penjualan dan keuangan harian belum terpusat dan pendapatan sulit dipantau per jalur. Selain itu, pelanggan belum memiliki kanal digital resmi untuk melihat katalog roti dan bertanya mengenai produk.

Solusi yang akan dibangun adalah aplikasi web dengan dua sisi: **panel publik** (profil, katalog produk, chatbot AI rekomendasi, FAQ, dan form ulasan) serta **panel admin** (login, pencatatan transaksi, rekap transaksi per jalur, dashboard pendapatan berbasis Looker Studio, pengelolaan produk, dan pembacaan ulasan). Cakupan siklus yang ditangani adalah pencatatan setiap transaksi, pemantauan pendapatan, serta pelayanan informasi produk kepada pelanggan. Tujuan besarnya adalah membantu pemilik memantau pendapatan Jempol Bakery secara lebih rapi dan berbasis data.

# 2. Tujuan & Sasaran (Goals)

- Memusatkan pencatatan setiap transaksi dari tiga jalur penjualan (toko, mobil, online) dalam satu sistem.
- Memberikan transparansi pendapatan harian melalui rekap per jalur dan dashboard visual.
- Menyediakan data tren penjualan dan produk terlaris untuk mendukung keputusan produksi dan penjualan.
- Menyediakan katalog digital yang mudah diperbarui sendiri oleh admin UMKM.
- Membantu pelanggan menemukan roti yang sesuai melalui chatbot AI yang menjawab berdasarkan data katalog.
- Mengumpulkan umpan balik pelanggan secara internal untuk bahan evaluasi UMKM.

# 3. Pengguna & Peran (Users & Roles)

- **Admin :** pengelola internal Jempol Bakery dengan satu akun admin tanpa pembedaan hak akses. Wajib login. Mencatat transaksi, melihat rekap dan dashboard, mengelola produk (tambah, ubah, hapus, unggah foto), serta membaca ulasan yang masuk.
- **Pelanggan / Pengunjung Publik :** tidak perlu login. Melihat profil dan katalog, berinteraksi dengan chatbot AI, membaca FAQ, dan mengirim ulasan.

# 4. Ruang Lingkup (Scope)

## 4.1 Termasuk (MVP)

- Beranda/landing dan katalog produk (nama, kategori, harga, foto).
- Chatbot AI rekomendasi roti sebagai widget melayang di seluruh halaman publik.
- Autentikasi admin dengan pengalihan otomatis untuk akses tanpa login.
- Pencatatan transaksi per jalur dengan validasi nominal.
- Rekap transaksi per hari dengan detail harian per tiga jalur penjualan, filter bulan/jalur, dan ekspor PDF.
- Dashboard pendapatan, tren penjualan per jalur, dan produk terlaris (embed Looker Studio) dengan filter tanggal.
- Pengelolaan produk (CRUD) beserta unggah foto.
- Halaman FAQ (accordion) dan form ulasan produk (disimpan internal, tidak ditampilkan ke publik) beserta daftar ulasan untuk admin. Kelompok ini berstatus fitur tambahan (Penting).
- Halaman 404 / Akses Ditolak.

## 4.2 Di Luar Lingkup Awal / Fase Lanjutan

Payment gateway, manajemen stok bahan baku, dan pencatatan pengeluaran tidak dikerjakan pada tahap ini (lihat Bab 11).

# 5. Asumsi & Batasan (Assumptions & Constraints)

- **Teknologi (sesuai Project Plan) :** frontend React, backend Express JS, database Supabase, hosting Vercel, dashboard Looker Studio, repository GitHub, dan model AI buatan AI engineer tim yang dilengkapi API AI eksternal (penyedia belum ditentukan).
- **Asumsi pengembang :** arsitektur *decoupled* (frontend dan backend terpisah) dengan RESTful API berpola `/api/v1/resource`; frontend tidak memanggil layanan AI secara langsung, hanya melalui backend agar API key aman.
- **Asumsi pengembang :** pendekatan desain *Desktop First*: antarmuka dikembangkan untuk desktop terlebih dahulu, lalu disesuaikan agar responsif di tablet dan mobile.
- **Batasan data :** UMKM hanya mengizinkan akses data katalog; data transaksi dan bahan produksi tidak boleh diakses. Pengujian memakai data *dummy* berlabel "dummy" yang disusun dari estimasi wawancara.
- **Batasan layanan :** seluruh layanan memakai free tier sehingga ada batas kuota; penggunaan melebihi batas dapat menimbulkan biaya tambahan.
- **Asumsi pengembang :** Looker Studio membaca data dari database transaksi dan ditampilkan lewat embed pada halaman admin.
- **Batasan waktu :** MVP dikerjakan 4 minggu (20 Nov – 20 Des 2026); alur utama terhubung pada akhir minggu ke-3, minggu ke-4 untuk pengujian, perbaikan, dan dokumentasi.
- **Privasi :** sistem tidak menyimpan data identitas pelanggan pada transaksi maupun chatbot; nama dan email hanya disimpan jika diisi sukarela pada form ulasan dan tidak ditampilkan ke publik.
- **Batasan program (model AI) :** model AI utama dikembangkan sendiri oleh tim, bukan memakai model siap pakai atau API generatif langsung sebagai penggantinya, dan disajikan sebagai REST API terpisah (FastAPI atau Flask) yang diakses oleh backend Express.
- **Batasan program (data) :** data dummy atau data publik wajib diberi label jelas beserta sumber atau cara pembuatannya, dan tidak disajikan seolah-olah data operasional nyata UMKM.

# 6. Kebutuhan Fungsional (Functional Requirements)

## 6.1 Publik — Beranda & Katalog Produk

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **PUB-1** | Sistem menampilkan halaman beranda berisi profil singkat Jempol Bakery dan produk unggulan. | **Wajib** |
| **PUB-2** | Beranda menyediakan tombol menuju katalog dan chatbot. | **Wajib** |
| **PUB-3** | Sistem menampilkan daftar roti pada katalog lengkap dengan nama, kategori, harga, dan foto. | **Wajib** |

## 6.2 Publik — Chatbot AI

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **CHAT-1** | Chatbot tampil sebagai widget melayang di semua halaman publik. | **Wajib** |
| **CHAT-2** | Pelanggan dapat bertanya soal produk dan meminta rekomendasi roti (contoh: roti manis untuk acara keluarga di bawah Rp20.000). | **Wajib** |
| **CHAT-3** | Chatbot menjawab hanya berdasarkan data katalog dan harga, dengan waktu respons target kurang dari 5 detik. | **Wajib** |
| **CHAT-4** | Tombol kirim nonaktif untuk pesan kosong. | **Wajib** |
| **CHAT-5** | Untuk pertanyaan di luar topik toko roti, chatbot menolak dengan sopan dan mengarahkan kembali ke produk Jempol Bakery. | **Wajib** |
| **CHAT-6** | Saat chatbot tidak yakin atau layanan AI gagal, sistem menampilkan pesan pengaman dengan arahan ke Instagram UMKM (@jempolbakery.smd) terlebih dahulu; WhatsApp UMKM (082323625549) sebagai kontak alternatif. | **Penting** |
| **CHAT-7** | Backend membatasi panjang pesan dan jumlah permintaan per pengguna. | **Penting** |
| **CHAT-8** | Sistem mengklasifikasikan intent (maksud) pertanyaan pelanggan, minimal 4 jenis intent (misalnya tanya produk, pemesanan, keluhan, lainnya), lalu mengarahkan pertanyaan ke alur jawaban yang sesuai. | **Penting** |

## 6.3 Publik — FAQ

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **FAQ-1** | Sistem menampilkan daftar pertanyaan umum dalam bentuk accordion yang terbaca jelas di berbagai ukuran layar. | **Penting** |

## 6.4 Customer — Form Ulasan

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **ULS-1** | Pelanggan mengirim ulasan melalui form; ulasan tersimpan ke database internal dan tidak tampil ke publik. | **Penting** |
| **ULS-2** | Sistem menolak ulasan kosong dengan pesan validasi dan menampilkan notifikasi berhasil saat ulasan terkirim. | **Penting** |
| **ULS-3** | Form ulasan menyediakan kolom nama dan email yang bersifat opsional; ulasan tetap dapat dikirim tanpa keduanya, dan jika email diisi, sistem memvalidasi formatnya. | **Penting** |
| **ULS-4** | Pelanggan dapat memberi rating bintang pada ulasan; ulasan tidak dikaitkan ke produk tertentu. | **Penting** |

## 6.5 Admin — Autentikasi

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **AUTH-1** | Admin dapat login dan logout melalui halaman Login. | **Wajib** |
| **AUTH-2** | Sistem menolak password salah atau kolom kosong dan menampilkan pesan kesalahan kredensial. | **Wajib** |
| **AUTH-3** | Akses langsung ke URL halaman admin tanpa login dialihkan ke halaman Login. | **Wajib** |

## 6.6 Admin — Pencatatan Transaksi

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **TRX-1** | Admin mencatat setiap transaksi pembelian yang terjadi melalui form, misalnya satu pelanggan membeli satu roti. | **Wajib** |
| **TRX-2** | Admin dapat menambahkan lebih dari satu jenis roti dari katalog beserta jumlah masing-masing pada satu transaksi. | **Wajib** |
| **TRX-3** | Admin memilih jalur transaksi: toko, mobil, atau online. | **Wajib** |
| **TRX-4** | Sistem memvalidasi input dan menolak jumlah yang kosong, nol, negatif, atau berisi huruf dengan pesan peringatan. | **Wajib** |
| **TRX-5** | Sistem menghitung nominal transaksi secara otomatis dari harga produk dikali jumlah, lalu menyimpannya ke database beserta tanggal dan waktu pencatatan. | **Wajib** |
| **TRX-6** | Admin dapat mengubah atau menghapus transaksi yang sudah tersimpan; total transaksi dan rekap ikut diperbarui. | **Penting** |

## 6.7 Admin — Rekap Transaksi

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **REK-1** | Sistem menyediakan halaman Rekap Transaksi yang terpisah dari halaman pencatatan, dengan filter bulan di bagian atas termasuk opsi Semua. | **Wajib** |
| **REK-2** | Daftar rekap menampilkan satu baris per hari berisi tanggal, jumlah transaksi, roti terjual, pendapatan, dan tombol Lihat Detail; hari tanpa transaksi tidak ditampilkan. | **Wajib** |
| **REK-3** | Jika tidak ada data pada bulan yang dipilih, sistem menampilkan status “Belum ada data transaksi pada bulan ini” tanpa error. | **Wajib** |
| **REK-4** | Tombol Lihat Detail membuka layar Detail Rekap Harian yang memuat tombol Kembali, judul tanggal, filter jalur, dan tombol Ekspor PDF. | **Wajib** |
| **REK-5** | Layar detail menampilkan tiga kartu ringkasan (pendapatan hari itu, jumlah transaksi, total roti terjual) serta pendapatan per jalur (toko, mobil, online). | **Wajib** |
| **REK-6** | Layar detail menampilkan tabel Roti Terjual dan tabel Detail Transaksi untuk hari tersebut, mengikuti filter jalur. | **Wajib** |
| **REK-7** | Layar daftar menyediakan tombol Ekspor PDF di header, di samping filter bulan; PDF berisi rekap per hari (tanggal, jumlah transaksi, roti terjual, pendapatan) sesuai filter bulan, atau seluruh rekap jika memilih Semua. | **Penting** |
| **REK-8** | Tombol Ekspor PDF pada layar daftar nonaktif jika tidak ada data pada filter yang dipilih. | **Penting** |
| **REK-9** | Tombol Ekspor PDF pada layar detail menghasilkan PDF satu hari lengkap, berisi roti terjual dan detail transaksi. | **Penting** |

## 6.8 Admin — Dashboard

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **DASH-1** | Halaman dashboard menampilkan embed Looker Studio berisi grafik pendapatan. | **Wajib** |
| **DASH-2** | Dashboard menampilkan tren penjualan per jalur dan produk terlaris. | **Wajib** |
| **DASH-3** | Dashboard menyediakan filter tanggal dan grafik berubah mengikuti filter. | **Wajib** |
| **DASH-4** | Angka pada dashboard sesuai dengan data transaksi di database. | **Wajib** |

## 6.9 Admin — Kelola Produk

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **PROD-1** | Admin dapat menambah produk dengan nama, kategori, harga, dan foto. | **Wajib** |
| **PROD-2** | Admin dapat mengubah dan menghapus produk. | **Wajib** |
| **PROD-3** | Admin dapat mengunggah foto produk berformat JPG atau PNG dengan ukuran maksimal 5 MB; file dengan format atau ukuran yang tidak sesuai ditolak dengan pesan yang jelas. | **Wajib** |
| **PROD-4** | Sistem menolak penyimpanan produk dengan nama kosong atau harga negatif/berisi huruf, disertai pesan validasi pada kolom terkait. | **Wajib** |
| **PROD-5** | Perubahan produk langsung tercermin di katalog publik. | **Wajib** |

## 6.10 Admin — Daftar Ulasan

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **RVW-1** | Admin dapat membaca daftar ulasan pelanggan yang masuk, beserta nama dan email pengirim jika diisi. | **Penting** |

## 6.11 Sistem — Halaman Error

| **ID** | **Kebutuhan Fungsional** | **Prioritas** |
| --- | --- | --- |
| **ERR-1** | Sistem menampilkan halaman 404 untuk alamat yang tidak ditemukan dan halaman Akses Ditolak untuk akses tidak berwenang. | **Penting** |

# 7. Alur Pengguna Utama (Key User Flows)

## 7.1 Admin Login dan Mencatat Transaksi (Happy Path)

1. Admin membuka halaman Login dan memasukkan kredensial yang benar.
2. Sistem memverifikasi dan membuka halaman admin.
3. Admin membuka form Pencatatan Transaksi.
4. Admin menambahkan satu atau lebih jenis roti beserta jumlahnya (misalnya 1 roti), serta memilih jalur (toko/mobil/online).
5. Admin menyimpan; sistem memvalidasi input, menghitung nominal otomatis dari harga produk, menyimpan transaksi, lalu menampilkan notifikasi berhasil.
6. Admin melihat transaksi tersebut pada halaman Rekap Transaksi.

## 7.2 Pengecualian: Login Gagal atau Akses Tanpa Login

1. Admin memasukkan password salah atau mengosongkan kolom.
2. Sistem menolak dan menampilkan pesan kesalahan kredensial.
3. Jika pengguna membuka URL admin langsung tanpa login, sistem mengalihkan ke halaman Login.

## 7.3 Pelanggan Meminta Rekomendasi Roti via Chatbot

1. Pelanggan membuka halaman publik dan membuka widget chatbot.
2. Pelanggan mengetik pertanyaan atau permintaan rekomendasi lalu mengirim.
3. Sistem mengklasifikasikan intent pertanyaan, lalu mengarahkan ke alur jawaban yang sesuai.
4. Backend meneruskan pesan ke layanan AI dengan konteks data katalog.
5. Chatbot menampilkan rekomendasi roti dan harga sesuai katalog.
6. Pengecualian: untuk pertanyaan di luar topik, chatbot menolak sopan dan mengarahkan kembali ke produk; jika layanan AI gagal atau tidak yakin, sistem menampilkan pesan pengaman dan arahan ke kontak UMKM (Instagram terlebih dahulu, WhatsApp sebagai alternatif).

## 7.4 Admin Memantau Rekap dan Dashboard

1. Admin membuka halaman Rekap Transaksi dan memilih bulan (atau Semua).
2. Sistem menampilkan satu baris per hari yang memiliki transaksi; jika kosong, tampil status “Belum ada data transaksi pada bulan ini”.
3. Admin menekan Lihat Detail pada satu hari; sistem membuka layar Detail Rekap Harian berisi pendapatan hari itu, jumlah transaksi, roti terjual, pendapatan per jalur, dan detail transaksi, dengan filter jalur.
4. Admin dapat mengekspor PDF, baik rekap per hari dari layar daftar maupun satu hari lengkap dari layar detail.
5. Admin membuka halaman Dashboard dan memilih rentang tanggal.
6. Grafik pendapatan, tren penjualan per jalur, dan produk terlaris menyesuaikan filter.

## 7.5 Admin Mengelola Produk

1. Admin membuka halaman Kelola Produk.
2. Admin menambah produk (nama, kategori, harga, foto) lalu menyimpan.
3. Jika data tidak valid, sistem menolak dan menampilkan pesan validasi.
4. Produk yang tersimpan, diubah, atau dihapus langsung tampil di katalog publik.

## 7.6 Pelanggan Mengirim Ulasan

1. Pelanggan membuka Form Ulasan dan mengisi ulasan; nama dan email bersifat opsional.
2. Sistem menolak ulasan kosong dengan pesan validasi.
3. Ulasan lengkap tersimpan ke database internal dengan notifikasi berhasil, dan tidak tampil ke publik.
4. Admin membaca ulasan pada halaman Daftar Ulasan.

# 8. Model Data (High-Level)

| **Entitas** | **Field Utama** | **Keterangan** |
| --- | --- | --- |
| **admin** | id, username/email, password\_hash, created\_at | Akun admin; password disimpan dalam bentuk hash. |
| **produk** | id, nama, kategori, harga, foto\_url, created\_at, updated\_at | Data katalog; dikelola lewat CRUD admin. |
| **transaksi** | id, tanggal, waktu, jalur (toko/mobil/online), total\_nominal, created\_by | Satu catatan per transaksi pembelian; total dihitung otomatis dari seluruh item. Pengeluaran tidak dicatat. |
| **detail\_transaksi** | id, transaksi\_id, produk\_id, jumlah, harga\_satuan, subtotal | Item roti pada setiap transaksi (bisa lebih dari satu jenis); dasar total transaksi, Rekap Transaksi, dan produk terlaris. |
| **ulasan** | id, nama (opsional), email (opsional), rating, isi\_ulasan, created\_at | Bersifat internal dan tidak tampil ke publik; nama dan email opsional. Tidak dikaitkan ke produk dan tanpa fitur balasan. |
| **faq** | id, pertanyaan, jawaban | Asumsi pengembang: dapat disimpan di database atau statis. |
| **riwayat\_chat** | id, pesan\_pengguna, intent, respons\_ai, created\_at | Asumsi pengembang: menyimpan riwayat inferensi Gen AI ke database. |

**Catatan:** field dalam \[tanda kurung siku\] merupakan bagian dari fitur usulan/Fase Lanjutan (Bab 11). Pada versi ini belum ada field Fase Lanjutan.

# 9. Kebutuhan Non-Fungsional (Non-Functional Requirements)

- **Responsivitas :** antarmuka dikembangkan untuk desktop terlebih dahulu (Desktop First), kemudian disesuaikan agar responsif di tablet dan mobile.
- **Keamanan & hak akses :** halaman admin hanya dapat diakses setelah login; password disimpan ter-hash; API key layanan AI disimpan di environment variable sisi server.
- **Validasi data :** seluruh input divalidasi di backend menggunakan schema validation (misal Joi) dan di frontend dengan pesan yang jelas.
- **Performa :** respons chatbot ditargetkan kurang dari 5 detik.
- **Ketahanan :** kegagalan server, koneksi, atau layanan AI ditangani dengan pesan jelas sehingga aplikasi tetap dapat dipakai.
- **Privasi data :** sistem tidak menyimpan identitas pelanggan pada transaksi maupun chatbot; nama dan email di form ulasan bersifat opsional, hanya disimpan internal, dan tidak ditampilkan ke publik.
- **Arsitektur & API :** RESTful API Express dengan URL berstandar `/api/v1/resource`; frontend dan backend terhubung via Fetch/Axios.
- **Kualitas & distribusi :** pengujian blackbox dengan pencatatan Pass/Fail; kode dikelola di Git/GitHub; aplikasi dideploy ke layanan free tier dan dapat diakses lewat URL aktif.

# 10. Integrasi Pihak Ketiga

| **Layanan** | **Fungsi** | **Catatan** |
| --- | --- | --- |
| **Supabase** | Database dan penyimpanan data (produk, transaksi, ulasan). | Free tier; foto produk kemungkinan memakai storage (TBD). |
| **Looker Studio** | Visualisasi pendapatan, tren penjualan, dan produk terlaris. | Gratis; di-embed pada halaman admin dan hanya dapat dilihat admin. Cara koneksi data dari Supabase masih TBD. |
| **Model AI (Gen AI)** | Mesin chatbot rekomendasi roti. | Model buatan AI engineer tim, disajikan sebagai REST API (FastAPI atau Flask); API eksternal dibutuhkan, penyedia belum ditentukan. Diakses hanya lewat backend. |
| **Vercel** | Hosting aplikasi. | Free tier; direncanakan untuk hosting frontend dan backend aplikasi. |
| **GitHub** | Repository kode dan pelacakan bug (GitHub Issues). | – |
| **Instagram & WhatsApp** | Arahan kontak ke UMKM saat chatbot tidak yakin. | Hanya tautan arahan; Instagram @jempolbakery.smd diutamakan, WhatsApp 082323625549 sebagai alternatif. |

# 11. Fitur Usulan / Fase Lanjutan

- **Payment Gateway.** Pembayaran digital untuk pesanan online. Disepakati tidak dikerjakan pada tahap ini.
- **Manajemen Stok Bahan Baku.** Pencatatan penggunaan dan persediaan bahan produksi. Disepakati tidak dikerjakan pada tahap ini; data bahan hanya berupa estimasi dummy untuk keperluan pengujian.
- **Pencatatan Pengeluaran.** Pencatatan belanja bahan dan biaya operasional agar laporan keuangan memperhitungkan pengeluaran. Disepakati tidak dicatat pada tahap ini; dashboard hanya memakai data pendapatan dari transaksi penjualan.

# 12. Pertanyaan Terbuka / TBD

- Penyedia API AI eksternal yang dipakai beserta batas kuota free tier-nya, serta endpoint dan tempat hosting layanan model buatan tim.
- Isi profil singkat, daftar produk unggulan, dan konten FAQ dari klien.
- Cara Looker Studio terhubung ke Supabase.
- Nama domain aplikasi (deployment direncanakan di Vercel).
- Panduan identitas visual (warna dan gaya desain); logo Jempol Bakery sudah tersedia, berwarna kuning dan cokelat tua.
- Estimasi angka penjualan harian per jalur untuk data dummy.
- Siapa PIC UMKM untuk persetujuan dan evaluasi bersama di Minggu 4.
- Format dan isi PDF hasil ekspor (judul/logo, urutan kolom, ukuran kertas), serta apakah ekspor seluruh rekap (opsi Semua) perlu dibatasi untuk data yang besar.
- Fitur Data Science di luar dashboard Looker Studio (misalnya prediksi permintaan produk), dan apakah dashboard cukup memakai Looker Studio saja.
- Daftar intent final (minimal 4) beserta penanganannya, misalnya pemesanan dan keluhan diarahkan ke kontak UMKM.

# 13. Glosarium

- **Jalur penjualan :** saluran penjualan Jempol Bakery, yaitu toko, mobil (penjualan keliling), dan online.
- **Pendapatan :** total uang yang diterima dari penjualan dalam periode tertentu; pengeluaran tidak dicatat pada tahap ini.
- **Rekap transaksi :** halaman terpisah berisi daftar rekap per hari (dengan filter bulan) dan layar detail harian per jalur penjualan, serta ekspor PDF.
- **Looker Studio :** alat visualisasi data gratis dari Google untuk membuat dashboard.
- **Chatbot AI :** asisten percakapan berbasis kecerdasan buatan untuk menjawab dan merekomendasikan produk.
- **Knowledge base :** kumpulan data katalog dan harga yang menjadi batas jawaban chatbot.
- **Intent :** maksud atau tujuan di balik pertanyaan pelanggan, misalnya bertanya produk, memesan, atau menyampaikan keluhan.
- **CRUD :** Create, Read, Update, Delete; operasi dasar pengelolaan data.
- **MVP :** Minimum Viable Product; versi awal dengan fitur utama yang dapat digunakan.
- **Data dummy :** data contoh buatan berdasarkan estimasi wawancara, bukan data transaksi asli.
- **Free tier :** paket layanan gratis dengan batas pemakaian.

---

*Dokumen ini merupakan draft sementara dan dapat berubah seiring pembahasan lebih lanjut dengan klien.*
