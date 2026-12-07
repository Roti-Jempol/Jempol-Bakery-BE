# Catatan Audit Keamanan & Kelengkapan Backend (`Jempol-Bakery-BE`)

Dokumen ini berisi hasil audit keamanan (*vulnerability*) serta pengecekan kode yang kurang/bug pada `Jempol-Bakery-BE` terhadap kebutuhan di `PRODUCT REQUIREMENTS DOCUMENT (PRD).md`.

---

## Ringkasan Status Catatan Sebelumnya

Pada commit `788e7a8`, seluruh temuan lama **1.1 – 2.4** dan **3.1** (upload foto pada `PUT /products/:id`, bug pagination string concatenation, `MulterError` handler, error FK `23503` saat hapus produk, keselarasan kategori, validasi item transaksi, validator tanggal, pemisahan filter login, default timezone WITA, dan endpoint `GET /api/v1/recap/export`) sudah diperbaiki.

Dua item opsional lama yang **masih terbuka** hingga saat ini:
- **Penanda produk favorit (`is_favorite`)** belum ada di skema/API produk.
- **Integrasi AI di `chatController.js`** masih memiliki pengecualian `http://localhost:8000/api/predict` dan belum meneruskan `data.recommendations`.

---

## 1. Temuan Keamanan (*Vulnerabilities*)

### Prioritas Tinggi

#### 1.1 Tidak ada Row Level Security (RLS) di `database/schema.sql`
- **Lokasi:** `database/schema.sql` (baris 20–90: tabel `admins`, `produk`, `transaksi`, `detail_transaksi`, `ulasan`, `faq`, `riwayat_chat`).
- **Risiko:** Seluruh tabel dibuat tanpa `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`. Jika RLS tidak diaktifkan manual di dashboard Supabase, siapa pun yang memiliki `SUPABASE_ANON_KEY` dapat mengakses API PostgREST Supabase secara langsung untuk membaca `admins.password_hash`, membaca data pribadi pengirim di tabel `ulasan` (melanggar PRD `ULS-1` & privasi), maupun memodifikasi data transaksi dan produk tanpa melalui backend.
- **Saran Perbaikan:** Aktifkan RLS (`ENABLE ROW LEVEL SECURITY`) pada seluruh tabel di `database/schema.sql` dan buat policy publik *read-only* seperlunya saja (misal `produk` dan `faq` untuk `anon`), karena backend sudah menggunakan `SUPABASE_SERVICE_ROLE_KEY` yang otomatis melewati RLS.

#### 1.2 Tidak ada Rate Limiting pada Login & Form Ulasan, serta `trust proxy` belum diaktifkan
- **Lokasi:**
  - `src/routes/authRoutes.js` (baris 9: `POST /api/v1/auth/login`)
  - `src/routes/reviewRoutes.js` (baris 9: `POST /api/v1/reviews`)
  - `src/app.js` (belum ada `app.set('trust proxy', 1)`)
  - `scripts/seedAdmin.js` (baris 11–13), `README.md` (baris 22–24), `jempol-bakery-api.postman_collection.json` (baris 71)
- **Risiko:**
  1. Endpoint login admin tidak memiliki pembatasan percobaan sehingga rentan terhadap *brute-force* password—diperparah karena kredensial default (`admin` / `adminJempol2026!`) tertulis eksplisit di `scripts/seedAdmin.js`, `README.md`, dan koleksi Postman.
  2. Endpoint publik `POST /api/v1/reviews` tanpa rate limiter rawan spam pengisian tabel `ulasan`.
  3. Di lingkungan reverse proxy seperti Vercel (sesuai target deploy PRD Bab 5 & 10), tanpa `app.set('trust proxy', 1)`, `express-rate-limit` pada `src/middlewares/rateLimiter.js` akan membaca IP proxy sebagai satu identitas yang sama sehingga seluruh pengguna berbagi 1 kuota limit.
- **Saran Perbaikan:** Pasang rate limiter khusus pada `/auth/login` dan `/reviews`, aktifkan `app.set('trust proxy', 1)` di `src/app.js`, dan ganti password default `seedAdmin.js` agar dibaca dari environment variable (serta hapus password asli dari dokumentasi).

#### 1.3 `JWT_SECRET` tidak divalidasi saat startup & algoritma JWT tidak dikunci
- **Lokasi:**
  - `src/controllers/authController.js` (baris 48)
  - `src/middlewares/authMiddleware.js` (baris 22)
  - `.env.example` (baris 12)
- **Risiko:** Jika `JWT_SECRET` kosong/tidak diset di environment, server tetap menyala dan baru gagal saat proses login/verifikasi. Selain itu `jwt.verify(token, process.env.JWT_SECRET)` belum membatasi opsi `algorithms`, dan nilai contoh di `.env.example` terlalu mudah ditebak bila dipakai apa adanya di production.
- **Saran Perbaikan:** Lakukan validasi fail-fast saat startup (tolak jika `JWT_SECRET` kosong atau terlalu pendek di production) dan kunci opsi `{ algorithms: ['HS256'] }` saat `jwt.sign` dan `jwt.verify`.

---

### Prioritas Menengah

#### 1.4 CORS terbuka untuk semua origin & belum ada security headers
- **Lokasi:** `src/app.js` (baris 11: `app.use(cors());`)
- **Risiko:** Semua domain diizinkan memanggil API, dan header default `X-Powered-By: Express` masih terekspos tanpa header keamanan HTTP standar (`helmet`).
- **Saran Perbaikan:** Batasi `origin` CORS melalui environment variable `CORS_ORIGIN` (whitelist domain frontend) dan pasang `helmet()` (atau minimal `app.disable('x-powered-by')`).

#### 1.5 Validasi tipe file upload hanya mengandalkan `file.mimetype`
- **Lokasi:** `src/middlewares/uploadMiddleware.js` (baris 15–25) & `src/controllers/productController.js` (baris 81–90)
- **Risiko:** `file.mimetype` berasal dari header HTTP client dan mudah dimanipulasi, sehingga file non-gambar (misal HTML/SVG/skrip) berpotensi terunggah ke bucket publik Supabase Storage dengan ekstensi `.jpg`/`.png` atau tipe konten tertentu.
- **Saran Perbaikan:** Periksa *magic bytes* pada `file.buffer` sebelum upload ke Storage (JPEG: `FF D8 FF`, PNG: `89 50 4E 47 0D 0A 1A 0A`).

#### 1.6 Validasi `foto_url` terlalu longgar & penghapusan file Storage kurang ketat
- **Lokasi:**
  - `src/validations/productValidation.js` (baris 35 & 52: `Joi.string().uri()`)
  - `src/controllers/productController.js` (`deleteProductImageByUrl`, baris 109–122)
- **Risiko:**
  1. `Joi.string().uri()` tanpa batasan skema meloloskan skema berbahaya seperti `javascript:` atau `data:`.
  2. `deleteProductImageByUrl` hanya mengecek substring `'/storage/v1/object/public/produk/'` tanpa memverifikasi bahwa domain URL berasal dari `SUPABASE_URL` proyek ini dan tanpa memvalidasi karakter path aman (seperti `..`).
- **Saran Perbaikan:** Gunakan `.uri({ scheme: ['http', 'https'] })` pada Joi, serta verifikasi origin URL terhadap `process.env.SUPABASE_URL` dan pastikan nama file tidak mengandung path traversal sebelum memanggil `storage.from('produk').remove()`.

#### 1.7 Kebocoran detail error internal di mode production
- **Lokasi:** `src/middlewares/errorHandler.js` (baris 21–30) & `src/controllers/productController.js` (baris 93)
- **Risiko:** Walau `stack` sudah disembunyikan saat `NODE_ENV !== 'development'`, properti `err.message` dari Postgres/Supabase/Storage tetap dikirim mentah ke client pada error `500`/`502`, yang dapat membocorkan nama kolom, constraint, atau konfigurasi internal.
- **Saran Perbaikan:** Di mode `production`, kembalikan pesan generik untuk status `>= 500` dan simpan detail error hanya di log server.

#### 1.8 Query `limit` tanpa batas atas & kurang validasi angka
- **Lokasi:**
  - `src/controllers/transactionController.js` (`getAllTransactions`, baris 229)
  - `src/controllers/chatController.js` (`getChatHistory`, baris 171)
- **Risiko:**
  - Pada `getAllTransactions`, `?limit=9999999` diizinkan tanpa batas maksimum sehingga berisiko membebani memori/DB.
  - Pada `getChatHistory`, `.limit(Number(limit))` akan mengirim `NaN` ke Supabase jika `?limit=abc`, memicu error `500`.
- **Saran Perbaikan:** Clamp nilai `limit` di kedua controller, misalnya `Math.min(Math.max(1, parseInt(limit, 10) || 50), 100)`.

---

### Prioritas Rendah

#### 1.9 Pencarian `?q=` tidak meng-escape wildcard `ilike` & tanpa batas panjang
- **Lokasi:** `src/controllers/productController.js` (baris 25–27: `query.ilike('nama', \`%\${q}%\`)`)
- **Risiko:** Karakter wildcard SQL `%` dan `_` serta panjang string tidak dibatasi, berisiko memicu pencarian berat atau perilaku wildcard tak terduga.
- **Saran Perbaikan:** Batasi panjang `q` dan escape karakter `%`, `_`, serta `\` sebelum masuk ke `.ilike()`.

#### 1.10 Logout bersifat stateless tanpa pencabutan token
- **Lokasi:** `src/routes/authRoutes.js` (baris 13) & `src/controllers/authController.js` (baris 102–109)
- **Risiko:** Endpoint `POST /api/v1/auth/logout` publik hanya mengembalikan pesan sukses tanpa autentikasi maupun invalidasi token. Token JWT yang sudah bocor tetap berlaku hingga masa `JWT_EXPIRES_IN` habis.
- **Saran Perbaikan:** Untuk MVP masih wajar, namun pastikan masa berlaku JWT tidak terlalu panjang (atau tambahkan blacklist/versi token di tabel `admins` jika dibutuhkan).

#### 1.11 Dependensi nyasar & laporan `npm audit`
- **Lokasi:** `package.json` (baris 22: `"install": "^0.13.0"`)
- **Hasil `npm audit`:** Ditemukan 2 kerentanan tingkat **moderate** pada `minimatch` (7.0.0–11.0.7, via `nodemon` di `devDependencies` — tidak berdampak langsung ke runtime production). Selain itu paket `"install"` di `dependencies` tidak dipakai di mana pun dan sebaiknya dihapus.

---

## 2. Kode yang Kurang, Bug Logika, & Ketidaksesuaian

### Prioritas Tinggi

#### 2.1 `updateTransaction` tidak atomik & mengabaikan error hapus/insert detail
- **Lokasi:** `src/controllers/transactionController.js` (baris 367–395)
- **Masalah:**
  1. Baris 368–369 menjalankan `delete` lalu `insert` pada `detail_transaksi` tanpa memeriksa `error` keduanya dan tanpa transaksi database (RPC). Jika `delete` berhasil lalu `insert` gagal, detail item transaksi hilang permanen sementara header `transaksi` tidak ikut rollback.
  2. Respons `PUT /api/v1/transactions/:id` hanya mengembalikan baris `transaksi` tanpa daftar `items` terbaru (berbeda dengan `POST` dan `GET /:id`).
- **Saran Perbaikan:** Cek `error` pada kedua query (atau pindahkan ke fungsi RPC Postgres agar atomik) dan sertakan `items` pada respons `PUT`.

#### 2.2 Batas default 1.000 baris Supabase memotong data `getRecapSummary` & `exportRecapPdf`
- **Lokasi:** `src/controllers/recapController.js` (baris 20–45 & baris 366–397)
- **Masalah:** Supabase PostgREST secara default membatasi hasil query `SELECT` maksimal **1.000 baris**. Pada fungsi `getRecapSummary` (`?month=all`) dan `exportRecapPdf`, seluruh agregasi dihitung di Node.js dari hasil `SELECT` tanpa pagination. Jika jumlah transaksi > 1.000 (dataset dummy proyek memiliki ~18.350 transaksi), angka rekap dan PDF akan **kurang/terpotong secara diam-diam**.
- **Saran Perbaikan:** Pindahkan agregasi ke fungsi RPC/View PostgreSQL atau ambil data secara bertahap dengan pagination loop.

#### 2.3 Validasi `tanggal` transaksi hanya memakai regex (meloloskan tanggal invalid)
- **Lokasi:** `src/validations/transactionValidation.js` (baris 28–30 & 42)
- **Masalah:** Pola `/^\d{4}-\d{2}-\d{2}$/` meloloskan tanggal seperti `2026-02-31` atau `2026-13-45`, yang kemudian ditolak PostgreSQL dan memicu error `500`.
- **Saran Perbaikan:** Gunakan helper `isValidDateFormat` dari `src/utils/dateValidator.js` di dalam validator `.custom()` Joi.

#### 2.4 Race condition pembuat ID (`Pxx` & `TRX-...`) dan foto yatim saat `createProduct` gagal
- **Lokasi:**
  - `src/controllers/productController.js` (`generateNextProductId` baris 127–141; `createProduct` baris 151–173)
  - `src/controllers/transactionController.js` (`generateTransactionId` baris 37–61)
- **Masalah:**
  1. Dua request bersamaan bisa menghasilkan ID yang sama dan bentrok primary key (`23505`). Selain itu pada `generateTransactionId`, `.order('id', { ascending: false }).limit(1)` mengurutkan secara leksikografis sehingga jika urutan mencapai `10000`, `'TRX-...-9999'` dianggap lebih besar daripada `'TRX-...-10000'`.
  2. Pada `createProduct`, jika upload foto berhasil lalu insert ke tabel `produk` gagal, file foto di Supabase Storage tidak dihapus (berbeda dengan `updateProduct` yang sudah punya rollback).
- **Saran Perbaikan:** Gunakan sequence Postgres atau mekanisme retry saat `23505`, dan tambahkan rollback `deleteProductImageByUrl` di blok error `createProduct`.

---

### Prioritas Menengah

#### 2.5 Path `.env` keliru di `src/config/supabase.js`
- **Lokasi:** `src/config/supabase.js` (baris 5: `path.resolve(__dirname, '../../../back-end/.env')`)
- **Masalah:** Mengarah ke folder `back-end` yang sudah tidak ada, sehingga hanya terselamatkan oleh fallback baris 6 apabila command dijalankan dari root repo. Seharusnya `path.resolve(__dirname, '../../.env')`.

#### 2.6 Celah pada `exportRecapPdf` & ketidakakuratan harga saat produk berubah harga
- **Lokasi:** `src/controllers/recapController.js` (baris 205, 255–394, 413)
- **Masalah:**
  1. `exportRecapPdf` tidak mendukung filter `?jalur=` untuk ekspor detail harian (padahal PRD `REK-4`/`REK-6`/`REK-9` membahas filter jalur pada detail).
  2. Jika hanya `dari` atau hanya `sampai` yang dikirim, filter diabaikan diam-diam; jika `dari > sampai`, tidak ada validasi `400`.
  3. Pada agregasi `rotiTerjual` / `produkMap`, `harga_satuan` hanya diambil dari item transaksi pertama yang terbaca. Jika harga produk pernah berubah, kolom `Harga Satuan` di tabel rekap tidak konsisten dengan `subtotal / jumlah_terjual`.

#### 2.7 Beberapa kekurangan di `src/controllers/chatController.js`
- **Lokasi:** `src/controllers/chatController.js` (baris 24–156)
- **Masalah:**
  1. Error query `produk` (baris 88) dan error insert `riwayat_chat` (baris 140) diabaikan tanpa pengecekan/logging.
  2. Kondisi `aiServiceUrl !== 'http://localhost:8000/api/predict'` (baris 97) masih memblokir pemanggilan AI service lokal di port 8000.
  3. `clearTimeout(timeoutId)` (baris 111) tidak diletakkan di blok `finally`, sehingga timer tetap menggantung sampai 4,5 detik jika `fetch` melempar exception.
  4. Pada pesan `pemesanan` (baris 70) dan `keluhan` (baris 75), WhatsApp disebut lebih dulu sebelum Instagram—berbeda dari arahan PRD `CHAT-6` yang mengutamakan Instagram `@jempolbakery.smd` terlebih dahulu.
  5. `classifyIntent` (baris 24–50) menggunakan `.includes()` mentah sehingga rentan *false positive* (contoh: kata `"masalah"` cocok dengan keyword `"salah"` → diklasifikasikan sebagai `keluhan`) dan belum menangani pertanyaan umum toko (jam buka/alamat).

#### 2.8 Kolom `daya_tahan_hari` di skema DB tidak terhubung ke validasi/API produk
- **Lokasi:** `database/schema.sql` (baris 35) & `src/validations/productValidation.js`
- **Masalah:** Tabel `produk` memiliki `daya_tahan_hari INT NOT NULL DEFAULT 2`, namun skema Joi tidak menerimanya sehingga field tersebut selalu dibuang oleh `stripUnknown: true` saat `POST`/`PUT /products`.

#### 2.9 Validasi query `?rating=` di `reviewController.js` & kelengkapan metadata `getAllTransactions`
- **Lokasi:**
  - `src/controllers/reviewController.js` (baris 60)
  - `src/controllers/transactionController.js` (baris 179–186 & 237–243)
- **Masalah:**
  1. `?rating=3.5` lolos pengecekan `Number(rating) >= 1 && Number(rating) <= 5` lalu memicu error Postgres `500` karena kolom `rating` bertipe `INT`.
  2. `getAllTransactions` tidak mengambil kolom `jumlah_item` (padahal ada di `schema.sql` baris 50) dan tidak mengembalikan total keseluruhan / metadata halaman (`page`, `limit`, `total_data`, `total_pages`) sehingga frontend tidak tahu apakah masih ada halaman berikutnya.

---

### Prioritas Rendah

#### 2.10 Belum ada konfigurasi deployment Vercel & `main` di `package.json` keliru
- **Lokasi:** `package.json` (baris 5: `"main": "index.js"`) dan root proyek (belum ada `vercel.json` / adapter export `app`).
- **Masalah:** PRD Bab 5 & Bab 10 menargetkan hosting backend di **Vercel**, namun saat ini belum ada konfigurasi serverless entry point Vercel, dan `"main"` di `package.json` menunjuk file `index.js` yang tidak ada (seharusnya `server.js`).

#### 2.11 Kesiapan operasional: Health check statis, belum ada unit/integration test, dan dokumentasi `README.md` belum lengkap
- **Lokasi:** `src/routes/index.js` (baris 16–22), `package.json` (baris 9), `README.md` (baris 61–66).
- **Masalah:**
  - `GET /api/v1/health` tidak mengecek konektivitas ke Supabase.
  - Belum ada automated test (`npm test` masih placeholder).
  - `README.md` belum mencantumkan endpoint `GET /api/v1/recap/export` yang sudah diimplementasikan.
