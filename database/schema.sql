-- ==========================================================
-- SKEMA DATABASE SUPABASE / POSTGRESQL - JEMPOL BAKERY
-- Disusun berdasarkan PRD v0.1 (Tim A26-CS083)
-- Disesuaikan untuk ID Produk (P01..) & ID Transaksi (TRX-YYYYMMDD-nnnn)
-- ==========================================================
-- CATATAN MIGRASI:
-- Jika tabel produk, transaksi, dan detail_transaksi sebelumnya sudah terbuat
-- dengan tipe UUID dan masih berisi data uji lama, jalankan dulu:
--   DROP TABLE IF EXISTS detail_transaksi, transaksi, produk CASCADE;
-- sebelum menjalankan skrip ini di Supabase SQL Editor.

-- 1. Tipe ENUM untuk 3 Jalur Penjualan (PRD Bab 1 & 8)
DO $$ BEGIN
    CREATE TYPE jalur_penjualan AS ENUM ('toko', 'mobil', 'online');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. TABEL ADMIN (PRD Bab 8: Entitas admin)
CREATE TABLE IF NOT EXISTS admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. TABEL PRODUK (PRD Bab 8 & PROD-1 s/d PROD-5)
-- ID memakai VARCHAR(50) agar mendukung format P01..P33 dari Data Science
CREATE TABLE IF NOT EXISTS produk (
    id VARCHAR(50) PRIMARY KEY,
    nama VARCHAR(150) NOT NULL,
    kategori VARCHAR(50) NOT NULL,
    harga INT NOT NULL CHECK (harga >= 0),
    daya_tahan_hari INT NOT NULL DEFAULT 2 CHECK (daya_tahan_hari > 0),
    foto_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABEL TRANSAKSI (PRD Bab 8 & TRX-1 s/d TRX-6)
-- ID memakai VARCHAR(50) agar mendukung format TRX-YYYYMMDD-nnnn
-- Default tanggal & waktu menggunakan zona waktu WITA (Asia/Makassar, UTC+8)
CREATE TABLE IF NOT EXISTS transaksi (
    id VARCHAR(50) PRIMARY KEY,
    tanggal DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Makassar')::DATE,
    waktu TIME NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Makassar')::TIME,
    jalur jalur_penjualan NOT NULL,
    total_nominal INT NOT NULL DEFAULT 0 CHECK (total_nominal >= 0),
    jumlah_item INT NOT NULL DEFAULT 0 CHECK (jumlah_item >= 0),
    created_by UUID REFERENCES admins(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. TABEL DETAIL TRANSAKSI (PRD Bab 8: detail_transaksi)
CREATE TABLE IF NOT EXISTS detail_transaksi (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaksi_id VARCHAR(50) NOT NULL REFERENCES transaksi(id) ON DELETE CASCADE,
    produk_id VARCHAR(50) NOT NULL REFERENCES produk(id) ON DELETE RESTRICT,
    jumlah INT NOT NULL CHECK (jumlah > 0),
    harga_satuan INT NOT NULL CHECK (harga_satuan >= 0),
    subtotal INT NOT NULL CHECK (subtotal >= 0)
);

-- 6. TABEL ULASAN (PRD Bab 8 & ULS-1 s/d ULS-4)
CREATE TABLE IF NOT EXISTS ulasan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nama VARCHAR(100), -- Opsional
    email VARCHAR(100), -- Opsional
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    isi_ulasan TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. TABEL FAQ (PRD Bab 8 & FAQ-1)
CREATE TABLE IF NOT EXISTS faq (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pertanyaan TEXT NOT NULL,
    jawaban TEXT NOT NULL,
    urutan INT DEFAULT 0
);

-- 8. TABEL RIWAYAT CHATBOT (PRD Bab 8: riwayat_chat)
CREATE TABLE IF NOT EXISTS riwayat_chat (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pesan_pengguna TEXT NOT NULL,
    intent VARCHAR(50),
    respons_ai TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================================
-- DATA CONTOH (DUMMY SEED DATA) UNTUK PENGUJIAN AWAL
-- ==========================================================

INSERT INTO produk (id, nama, kategori, harga, daya_tahan_hari, foto_url) VALUES
('P01', 'Abon Saos Tomat', 'Roti Gurih', 7000, 2, 'https://placehold.co/400x300?text=Abon+Saos+Tomat'),
('P02', 'Boy', 'Roti Manis', 7000, 2, 'https://placehold.co/400x300?text=Boy'),
('P03', 'Butter Mesis', 'Roti Manis', 6000, 2, 'https://placehold.co/400x300?text=Butter+Mesis'),
('P04', 'Coklat', 'Roti Manis', 5000, 2, 'https://placehold.co/400x300?text=Coklat')
ON CONFLICT (id) DO NOTHING;

INSERT INTO faq (pertanyaan, jawaban, urutan) VALUES
('Apakah roti Jempol Bakery tahan berapa lama?', 'Roti kami tahan sekitar 2-4 hari di suhu ruangan karena tidak memakai bahan pengawet buatan.', 1),
('Bagaimana cara memesan untuk acara besar/konsumsi?', 'Pemesanan acara besar dapat langsung menghubungi WhatsApp kami minimal H-2 sebelum acara.', 2)
ON CONFLICT DO NOTHING;
