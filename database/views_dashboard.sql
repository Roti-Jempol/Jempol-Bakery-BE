-- ==========================================================
-- SQL VIEW REAL-TIME UNTUK DASHBOARD (LOOKER STUDIO / DS)
-- Menggabungkan tabel transaksi, detail_transaksi, produk, dan kalender
-- sehingga setiap transaksi baru dari Web Admin otomatis tampil di Dashboard.
-- ==========================================================

CREATE OR REPLACE VIEW v_data_flat_bersih AS
SELECT
    t.tanggal,
    t.waktu,
    COALESCE(
        k.hari,
        CASE EXTRACT(DOW FROM t.tanggal)
            WHEN 0 THEN 'Minggu'
            WHEN 1 THEN 'Senin'
            WHEN 2 THEN 'Selasa'
            WHEN 3 THEN 'Rabu'
            WHEN 4 THEN 'Kamis'
            WHEN 5 THEN 'Jumat'
            WHEN 6 THEN 'Sabtu'
        END
    ) AS hari,
    t.id_transaksi,
    t.jalur::TEXT AS jalur,
    p.id_produk,
    p.nama_produk,
    p.kategori,
    dt.jumlah,
    dt.harga_satuan,
    dt.subtotal,
    COALESCE(k.libur_nasional, 0) AS libur_nasional,
    COALESCE(k.hujan_simulasi, 0) AS hujan_simulasi,
    COALESCE(k.mobil_kendala_simulasi, 0) AS mobil_kendala_simulasi,
    COALESCE(k.pesanan_besar, 0) AS pesanan_besar
FROM detail_transaksi dt
INNER JOIN transaksi t ON dt.id_transaksi = t.id_transaksi
INNER JOIN produk p ON dt.id_produk = p.id_produk
LEFT JOIN kalender k ON t.tanggal = k.tanggal;
