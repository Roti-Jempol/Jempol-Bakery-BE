-- ==========================================================
-- POSTGRESQL RPC UNTUK EKSPOR PDF REKAP CEPAT (< 0.5 DETIK)
-- Menghitung rekap harian, per jalur, dan produk terjual langsung di database
-- sehingga rentang 6 bulan (18.000+ transaksi) tidak mengalami timeout.
-- ==========================================================

CREATE OR REPLACE FUNCTION get_recap_export_data(
    p_start_date DATE DEFAULT NULL,
    p_end_exclusive DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_daily JSONB;
    v_per_jalur JSONB;
    v_products JSONB;
BEGIN
    -- 1. Agregasi per tanggal
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'tanggal', d.tanggal,
                'trx', d.trx,
                'roti', d.roti,
                'omzet', d.omzet
            )
            ORDER BY d.tanggal DESC
        ),
        '[]'::JSONB
    )
    INTO v_daily
    FROM (
        SELECT
            t.tanggal,
            COUNT(*)::INT AS trx,
            COALESCE(SUM(t.jumlah_item), 0)::INT AS roti,
            COALESCE(SUM(t.total_nominal), 0)::BIGINT AS omzet
        FROM transaksi t
        WHERE (p_start_date IS NULL OR t.tanggal >= p_start_date)
          AND (p_end_exclusive IS NULL OR t.tanggal < p_end_exclusive)
        GROUP BY t.tanggal
    ) d;

    -- 2. Agregasi per jalur (toko, mobil, online)
    SELECT jsonb_build_object(
        'toko', COALESCE(SUM(CASE WHEN t.jalur = 'toko' THEN t.total_nominal ELSE 0 END), 0)::BIGINT,
        'mobil', COALESCE(SUM(CASE WHEN t.jalur = 'mobil' THEN t.total_nominal ELSE 0 END), 0)::BIGINT,
        'online', COALESCE(SUM(CASE WHEN t.jalur = 'online' THEN t.total_nominal ELSE 0 END), 0)::BIGINT
    )
    INTO v_per_jalur
    FROM transaksi t
    WHERE (p_start_date IS NULL OR t.tanggal >= p_start_date)
      AND (p_end_exclusive IS NULL OR t.tanggal < p_end_exclusive);

    -- 3. Agregasi ranking roti terjual
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'nama', p_agg.nama,
                'harga', p_agg.harga,
                'qty', p_agg.qty,
                'subtotal', p_agg.subtotal
            )
            ORDER BY p_agg.qty DESC
        ),
        '[]'::JSONB
    )
    INTO v_products
    FROM (
        SELECT
            COALESCE(p.nama_produk, dt.id_produk, 'Produk') AS nama,
            MAX(dt.harga_satuan)::INT AS harga,
            COALESCE(SUM(dt.jumlah), 0)::INT AS qty,
            COALESCE(SUM(dt.subtotal), 0)::BIGINT AS subtotal
        FROM detail_transaksi dt
        INNER JOIN transaksi t ON dt.id_transaksi = t.id_transaksi
        LEFT JOIN produk p ON dt.id_produk = p.id_produk
        WHERE (p_start_date IS NULL OR t.tanggal >= p_start_date)
          AND (p_end_exclusive IS NULL OR t.tanggal < p_end_exclusive)
        GROUP BY COALESCE(p.nama_produk, dt.id_produk, 'Produk')
    ) p_agg;

    RETURN jsonb_build_object(
        'daily', v_daily,
        'per_jalur', v_per_jalur,
        'products', v_products
    );
END;
$$;
