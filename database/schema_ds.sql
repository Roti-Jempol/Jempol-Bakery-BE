-- ==========================================================
-- SKEMA TABEL DATA SCIENCE (DATA DUMMY) - JEMPOL BAKERY
-- Sumber: back-end/data_dari_ds/*.csv
-- Nama kolom dibuat persis sama dengan header CSV agar mudah di-import.
-- ==========================================================

-- 1. TABEL KALENDER (kalender.csv)
CREATE TABLE IF NOT EXISTS kalender (
    tanggal DATE PRIMARY KEY,
    hari VARCHAR(20) NOT NULL,
    libur_nasional INT NOT NULL DEFAULT 0,
    nama_libur TEXT,
    hujan_simulasi INT NOT NULL DEFAULT 0,
    mobil_kendala_simulasi INT NOT NULL DEFAULT 0,
    pesanan_besar INT NOT NULL DEFAULT 0,
    ada_promo INT NOT NULL DEFAULT 0,
    hari_tercatat INT NOT NULL DEFAULT 1
);

-- 2. TABEL OMZET HARIAN BERSIH (omzet_harian_bersih.csv)
-- Kolom omzet & unit memakai NUMERIC dan boleh NULL untuk hari dengan hari_tercatat = 0
CREATE TABLE IF NOT EXISTS omzet_harian_bersih (
    tanggal DATE PRIMARY KEY,
    hari VARCHAR(20) NOT NULL,
    libur_nasional INT NOT NULL DEFAULT 0,
    nama_libur TEXT,
    hujan_simulasi INT NOT NULL DEFAULT 0,
    mobil_kendala_simulasi INT NOT NULL DEFAULT 0,
    pesanan_besar INT NOT NULL DEFAULT 0,
    ada_promo INT NOT NULL DEFAULT 0,
    hari_tercatat INT NOT NULL DEFAULT 1,
    omzet_toko NUMERIC,
    omzet_mobil NUMERIC,
    omzet_online NUMERIC,
    omzet_total NUMERIC,
    unit_terjual NUMERIC,
    jumlah_transaksi NUMERIC
);

-- 3. TABEL SISA HARIAN (sisa_harian.csv)
CREATE TABLE IF NOT EXISTS sisa_harian (
    id BIGSERIAL PRIMARY KEY,
    tanggal DATE NOT NULL,
    jalur VARCHAR(20) NOT NULL,
    id_produk VARCHAR(50) NOT NULL,
    jumlah_dibawa INT NOT NULL,
    jumlah_terjual INT NOT NULL,
    jumlah_sisa INT NOT NULL
);

-- 4. TABEL DATA FLAT BERSIH (data_flat_bersih.csv)
CREATE TABLE IF NOT EXISTS data_flat_bersih (
    id BIGSERIAL PRIMARY KEY,
    tanggal DATE NOT NULL,
    waktu TIME NOT NULL,
    hari VARCHAR(20) NOT NULL,
    id_transaksi VARCHAR(50) NOT NULL,
    jalur VARCHAR(20) NOT NULL,
    id_produk VARCHAR(50) NOT NULL,
    nama_produk VARCHAR(150) NOT NULL,
    kategori VARCHAR(50) NOT NULL,
    jumlah INT NOT NULL,
    harga_satuan INT NOT NULL,
    subtotal INT NOT NULL,
    libur_nasional INT NOT NULL DEFAULT 0,
    hujan_simulasi INT NOT NULL DEFAULT 0,
    mobil_kendala_simulasi INT NOT NULL DEFAULT 0,
    pesanan_besar INT NOT NULL DEFAULT 0
);
