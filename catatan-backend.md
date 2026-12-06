# Catatan Perbaikan & Kelengkapan Backend (`Jempol-Bakery-BE`)

Dokumen ini berisi hasil pengecekan kesesuaian antara Frontend (`jempol-bakery-frontend`), koleksi Postman (`jempol-bakery-api.postman_collection.json`), dan implementasi Backend (`Jempol-Bakery-BE`).

---

## 1. Prioritas Tinggi (Berdampak Langsung ke Fitur FE ↔ BE)

### 1.1 Upload foto pada `PUT /api/v1/products/:id` belum diproses

- **Lokasi:**
  - `src/routes/productRoutes.js` (baris 26–32)
  - `src/controllers/productController.js` (`updateProduct`, baris 136–168)
  - `src/validations/productValidation.js` (`updateProductSchema`, baris 34–44)
- **Masalah:**
  1. Middleware `uploadProductPhoto.single('foto')` sudah dipasang di rute `PUT /:id`, tetapi fungsi `updateProduct` belum membaca `req.file` dan belum mengunggahnya ke Supabase Storage (berbeda dengan `createProduct` pada baris 85–103). Akibatnya, ganti foto saat **Ubah Produk** tidak tersimpan.
  2. `updateProductSchema` mewajibkan `.min(1)` pada `req.body`. Jika admin hanya mengganti foto (hanya mengirim file `foto` tanpa mengubah field teks), `req.body` kosong sehingga langsung ditolak `400 Bad Request`.
  3. Di `createProduct` (baris 97–102), jika upload ke Supabase Storage gagal (`uploadError` ada), error diabaikan diam-diam sehingga produk tetap terbuat dengan `foto_url: null`.
- **Saran Perbaikan:**
  - Tambahkan logika upload `req.file` ke bucket Supabase Storage `'produk'` di dalam `updateProduct` (sama seperti `createProduct`), lalu masukkan `foto_url` hasil upload ke objek `updates`.
  - Pastikan jika `req.file` ada, validasi tidak gagal hanya karena `req.body` tidak berisi perubahan field teks.
  - Jika `uploadError` terjadi di `createProduct` atau `updateProduct`, kembalikan error yang jelas ke client (jangan diabaikan diam-diam).

### 1.2 Bug Pagination `GET /api/v1/transactions` pada halaman ke-2 ke atas

- **Lokasi:** `src/controllers/transactionController.js` (`getAllTransactions`, baris 111 & 155–157)
- **Masalah:**
  - Parameter `limit` dan `page` dari `req.query` bertipe `string`.
  - Pada baris `const to = from + limit - 1;`, saat `page=2` dan `limit="20"`:
    - `from = (2 - 1) * "20"` → `20` (number)
    - `from + limit` → `20 + "20"` → `"2020"` (string concatenation!)
    - `"2020" - 1` → `2019` (bukan `39`).
- **Saran Perbaikan:**
  - Konversi ke angka terlebih dahulu:
    ```js
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Number(limit) || 50);
    const from = (pageNum - 1) * limitNum;
    const to = from + limitNum - 1;
    ```

### 1.3 Error Multer (`LIMIT_FILE_SIZE`) mengembalikan status `500`

- **Lokasi:** `src/middlewares/errorHandler.js` (baris 6–19)
- **Masalah:**
  - Saat user mengupload foto lebih dari 5 MB, Multer melempar `MulterError` (`err.code === 'LIMIT_FILE_SIZE'`) tanpa properti `statusCode`.
  - `errorHandler` menjadikannya `500 Internal Server Error` dengan pesan mentah `"File too large"`.
- **Saran Perbaikan:**
  - Tambahkan penanganan khusus di `errorHandler.js`:
    ```js
    if (err.name === "MulterError") {
      const msg =
        err.code === "LIMIT_FILE_SIZE"
          ? "Ukuran file foto maksimal 5 MB."
          : err.message;
      return res.status(400).json({ status: "fail", message: msg });
    }
    ```

### 1.4 `DELETE /api/v1/products/:id` mengembalikan `500` jika produk sudah pernah terjual

- **Lokasi:**
  - `database/schema.sql` (baris 48: `ON DELETE RESTRICT`)
  - `src/controllers/productController.js` (`deleteProduct`, baris 190–197)
- **Masalah:**
  - Jika produk sudah pernah tercatat di `detail_transaksi`, penghapusan ditolak Postgres dengan kode foreign key `23503` dan dilempar sebagai `500 Internal Server Error`.
- **Saran Perbaikan:**
  - Tangkap error `error.code === '23503'` dan kembalikan `409 Conflict` (atau `400`) dengan pesan ramah, misalnya: `"Produk tidak dapat dihapus karena sudah tercatat pada riwayat transaksi."`
  - Alternatif lebih baik untuk jangka panjang: terapkan _soft delete_ (kolom `is_active BOOLEAN DEFAULT TRUE`) agar produk bisa disembunyikan dari katalog tanpa merusak riwayat transaksi lama.

### 1.5 Ketidaksamaan nama kategori antara seed database dan Frontend

- **Lokasi:** `database/schema.sql` (baris 86–90)
- **Masalah:**
  - Data seed memakai `'Roti Asin/Gurih'` dan `'Roti Keluarga'`.
  - Frontend (filter chip Katalog, Kelola Produk, dan dropdown Form Produk) menggunakan:
    - `Roti Manis`
    - `Roti Gurih`
    - `Roti Tawar`
- **Saran Perbaikan:**
  - Samakan daftar kategori di seed SQL dan tambahkan validasi `.valid('Roti Manis', 'Roti Gurih', 'Roti Tawar')` di `productValidation.js` (atau sepakati ulang daftar kategori resminya bersama tim FE).

---

## 2. Prioritas Menengah (Validasi, Keamanan, & Edge Case)

### 2.1 Validasi item transaksi pada `POST` dan `PUT /api/v1/transactions`

- **Lokasi:** `src/controllers/transactionController.js` (baris 27 & baris 250–266)
- **Masalah:**
  1. Di `createTransaction` baris 27: `dbProducts.length !== productIds.length` akan gagal jika payload memiliki 2 item dengan `produk_id` yang sama. Sebaiknya bandingkan terhadap jumlah ID unik: `new Set(productIds).size`.
  2. Di `updateTransaction` baris 250–266: tidak ada validasi apakah semua `produk_id` ditemukan di database. Jika ada `produk_id` yang tidak valid, akses `product.harga` akan melempar `TypeError` (`500`).

### 2.2 Validasi format query/param tanggal di Rekap & Transaksi

- **Lokasi:**
  - `src/controllers/recapController.js` (`getRecapSummary` & `getDailyDetailRecap`)
  - `src/controllers/transactionController.js` (`getAllTransactions`)
- **Masalah:**
  - Jika param `:date` bukan format `YYYY-MM-DD` atau query `?month=` bukan `YYYY-MM` / `all`, query Supabase menghasilkan error Postgres `22P02` (`500`) alih-alih `400 Bad Request`.
- **Saran Perbaikan:**
  - Validasi regex `/^\d{4}-\d{2}-\d{2}$/` untuk `:date` & `?tanggal=` serta `/^\d{4}-\d{2}$/` untuk `?month=` sebelum melakukan query ke database.

### 2.3 Potensi manipulasi filter `.or()` saat Login

- **Lokasi:** `src/controllers/authController.js` (baris 20)
- **Masalah:**
  - Query `.or(\`email.eq.${identifier},username.eq.${identifier}\`)`langsung menyisipkan input pengguna ke string filter PostgREST. Karakter khusus seperti koma`,` atau tanda kurung dapat merusak query.
- **Saran Perbaikan:**
  - Pisahkan query berdasarkan format input (jika mengandung `@` cari dengan `.eq('email', identifier)`, selain itu `.eq('username', identifier)`), atau lakukan escaping/validasi karakter pada `identifier`.

### 2.4 Timezone default `tanggal` & `waktu` transaksi (UTC vs WITA)

- **Lokasi:** `database/schema.sql` (baris 36–37) & `src/controllers/transactionController.js`
- **Masalah:**
  - `DEFAULT CURRENT_DATE` dan `DEFAULT CURRENT_TIME` di Supabase berjalan pada zona waktu **UTC**, sedangkan operasional Jempol Bakery di Samarinda menggunakan **WITA (UTC+8)**.
  - Jika transaksi dicatat pukul 00:00–07:59 WITA tanpa field `tanggal`, tanggal yang tersimpan bisa mundur 1 hari dan jam (`waktu`) berbeda 8 jam.
- **Saran Perbaikan:**
  - Set nilai default tanggal & waktu menggunakan zona waktu `Asia/Makassar` (WITA), baik di level controller maupun default Postgres (`(NOW() AT TIME ZONE 'Asia/Makassar')::DATE` dan `::TIME`).

---

## 3. Opsional / Peningkatan Lanjutan

### 3.1 Endpoint Ekspor PDF Rekap (`GET /api/v1/recap/export`)

- Saat ini tombol **Ekspor PDF** di frontend sudah menghasilkan file PDF ringkas secara lokal di browser.
- Jika ingin file PDF resmi dengan tabel rincian transaksi lengkap dari server, tambahkan rute `GET /api/v1/recap/export` di `src/routes/recapRoutes.js` **sebelum** `router.get('/:date', ...)` agar tidak tertangkap sebagai parameter `:date`.

### 3.2 Penanda Produk Favorit (`is_favorite`)

- Halaman Beranda frontend menampilkan bagian **Roti Favorit**. Jika admin ingin bisa memilih produk favorit dari database, pertimbangkan menambahkan kolom `is_favorite BOOLEAN DEFAULT FALSE` di tabel `produk`.

### 3.3 Integrasi kartu rekomendasi produk dari AI di `POST /api/v1/chat`

- Di `src/controllers/chatController.js` (baris 97), kondisi `aiServiceUrl !== 'http://localhost:8000/api/predict'` akan mencegah pemanggilan service AI lokal saat development jika URL-nya memang di port `8000`. Sebaiknya cek keberadaan env `AI_SERVICE_URL` saja (tanpa hardcode pengecualian localhost).
- Jika model AI tim mengembalikan daftar produk rekomendasi terstruktur, backend bisa meneruskannya pada field `data.recommendations` agar langsung tampil sebagai kartu roti di widget chatbot frontend.
