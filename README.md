# Dokumentasi Backend API Jempol Bakery v1

Sistem Pencatatan Penjualan dan Keuangan Harian Berbasis Digital Jempol Bakery  
Disusun berdasarkan **Product Requirements Document (PRD) v0.1 - Tim A26-CS083**.

---

## 🚀 Cara Menjalankan Server

1. **Pastikan Dependensi Terinstall:**
   ```powershell
   npm.cmd install
   ```

2. **Pastikan File `.env` Sudah Terisi:**
   Pastikan variabel `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, serta konfigurasi layanan AI (`CHATBOT_API_URL`, `CHATBOT_SERVICE_SECRET`, `CHATBOT_TIMEOUT_MS`) sudah terisi.

3. **Buat Akun Admin Awal (Jika belum pernah dijalankan):**
   ```powershell
   node scripts/seedAdmin.js
   ```
   *Kredensial Default:*
   - Username: `admin`
   - Password: `adminJempol2026!`

4. **Jalankan Server Development:**
   ```powershell
   npm.cmd run dev
   ```
   Server aktif di `http://localhost:5000`.

---

## 📚 Ringkasan Endpoint API (`/api/v1`)

### 1. Autentikasi Admin (`/api/v1/auth`)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Publik | Login admin (body: `identifier`, `password`), menghasilkan token JWT |
| `GET` | `/api/v1/auth/me` | Admin (Bearer) | Memverifikasi sesi login admin saat ini |
| `POST` | `/api/v1/auth/logout`| Publik | Logout sesi admin |

### 2. Katalog Produk (`/api/v1/products`)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/products` | Publik | Mengambil katalog roti (filter: `?kategori=...`, `?q=...`) |
| `GET` | `/api/v1/products/:id` | Publik | Detail satu jenis roti |
| `POST` | `/api/v1/products` | Admin (Bearer) | Tambah roti baru (Mendukung upload foto JPG/PNG max 5MB) |
| `PUT` | `/api/v1/products/:id` | Admin (Bearer) | Perbarui informasi roti |
| `DELETE`| `/api/v1/products/:id`| Admin (Bearer) | Hapus roti dari katalog |

### 3. Pencatatan Transaksi Penjualan (`/api/v1/transactions`)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/transactions` | Admin (Bearer) | Catat transaksi baru 3 jalur (toko, mobil, online) + auto-kalkulasi harga |
| `GET` | `/api/v1/transactions` | Admin (Bearer) | Riwayat transaksi (filter: `?tanggal=...`, `?jalur=...`, `?month=...`) |
| `GET` | `/api/v1/transactions/:id` | Admin (Bearer) | Detail rincian transaksi |
| `PUT` | `/api/v1/transactions/:id` | Admin (Bearer) | Ubah data transaksi (otomatis update rekap) |
| `DELETE`| `/api/v1/transactions/:id`| Admin (Bearer) | Hapus transaksi |

### 4. Rekap Penjualan Harian (`/api/v1/recap`)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/recap` | Admin (Bearer) | Daftar rekap per hari (filter: `?month=YYYY-MM` atau `?month=all`) |
| `GET` | `/api/v1/recap/:date` | Admin (Bearer) | Layar detail rekap harian (3 kartu summary, pendapatan 3 jalur, ranking roti terjual, filter: `?jalur=all/toko/mobil/online`) |

### 5. Form Ulasan Pelanggan (`/api/v1/reviews`)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/reviews` | Publik | Pelanggan mengirim ulasan & rating bintang 1-5 (nama & email opsional) |
| `GET` | `/api/v1/reviews` | Admin (Bearer) | Khusus admin membaca ulasan internal & rata-rata rating |

### 6. FAQ Accordion (`/api/v1/faq`)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/faq` | Publik | Mengambil daftar pertanyaan dan jawaban umum |

### 7. Chatbot AI Widget (`/api/v1/chat`)
| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/chat` | Publik | Mengirim pesan `{ "message": "..." }` ke layanan Python AI Chatbot (Rate Limiter 15 pesan/menit, validasi 1–500 karakter, fallback kontak IG & WA) |
| `GET` | `/api/v1/chat/health` | Publik | Mengecek konektivitas backend ke endpoint `/health` layanan Python AI Chatbot |
| `GET` | `/api/v1/chat/history` | Admin (Bearer) | Riwayat inferensi chat pelanggan untuk evaluasi model AI |

---

*Backend Jempol Bakery telah siap dihubungkan dengan Frontend React!*
