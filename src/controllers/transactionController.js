const supabase = require('../config/supabase');
const {
  isValidDateFormat,
  isValidMonthFormat,
  getMonthRange,
} = require('../utils/dateValidator');

/**
 * Controller Pencatatan Transaksi Penjualan Jempol Bakery
 * Mengacu pada PRD Bab 6.6: TRX-1, TRX-2, TRX-3, TRX-4, TRX-5, TRX-6
 */

/**
 * Helper untuk mendapatkan tanggal (YYYY-MM-DD) dan waktu (HH:MM:SS) zona WITA (Asia/Makassar).
 */
const getWitaDateTime = () => {
  const now = new Date();
  const tanggal = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const waktu = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
  return { tanggal, waktu };
};

/**
 * Helper untuk menormalkan baris transaksi dari kolom DB (id_transaksi, id_produk, nama_produk, harga_jual)
 * agar tetap kompatibel dengan Frontend (id, produk.id, produk.nama, produk.harga).
 */
const normalizeTransaction = (trx) => {
  if (!trx) return null;
  const details = Array.isArray(trx.detail_transaksi)
    ? trx.detail_transaksi.map((d) => ({
        ...d,
        produk_id: d.id_produk,
        ...(d.produk && {
          produk: {
            ...d.produk,
            id: d.produk.id_produk,
            nama: d.produk.nama_produk,
            ...(d.produk.harga_jual !== undefined && { harga: d.produk.harga_jual }),
          },
        }),
      }))
    : undefined;

  return {
    ...trx,
    id: trx.id_transaksi,
    ...(details !== undefined && { detail_transaksi: details }),
  };
};

/**
 * Helper untuk membuat ID transaksi otomatis berformat TRX-YYYYMMDD-nnnn.
 */
const generateTransactionId = async (tanggal) => {
  const compactDate = tanggal.replace(/-/g, '');
  const prefix = `TRX-${compactDate}-`;

  const { data: latestRows, error } = await supabase
    .from('transaksi')
    .select('id_transaksi')
    .like('id_transaksi', `${prefix}%`)
    .order('id_transaksi', { ascending: false })
    .limit(1);

  if (error) throw error;

  let nextSeq = 1;
  if (latestRows && latestRows.length > 0) {
    const lastId = latestRows[0].id_transaksi;
    const seqPart = lastId.slice(prefix.length);
    const parsed = parseInt(seqPart, 10);
    if (!Number.isNaN(parsed)) {
      nextSeq = parsed + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
};

// 1. Catat Transaksi Baru (Admin)
// POST /api/v1/transactions
const createTransaction = async (req, res, next) => {
  try {
    const { jalur, tanggal, items } = req.body;
    const adminId = req.admin ? req.admin.id : null;

    // 1. Ekstrak semua produk_id unik yang dibeli
    const uniqueProductIds = [...new Set(items.map((item) => item.produk_id))];

    // 2. Ambil data harga produk langsung dari database Supabase (TRX-5: Keamanan kalkulasi)
    const { data: dbProducts, error: prodError } = await supabase
      .from('produk')
      .select('id_produk, nama_produk, harga_jual')
      .in('id_produk', uniqueProductIds);

    if (prodError) throw prodError;

    // Pastikan semua produk_id yang dikirim valid dan ada di database
    if (!dbProducts || dbProducts.length !== uniqueProductIds.length) {
      return res.status(400).json({
        status: 'fail',
        message: 'Satu atau lebih produk yang dipilih tidak ditemukan di katalog.',
      });
    }

    // Buat map pencarian produk cepat berdasarkan ID
    const productMap = {};
    dbProducts.forEach((p) => {
      productMap[p.id_produk] = p;
    });

    // 3. Hitung subtotal tiap item, total item, dan total nominal secara otomatis (TRX-5)
    let totalNominal = 0;
    let jumlahItem = 0;
    const transactionDetails = items.map((item) => {
      const product = productMap[item.produk_id];
      const hargaSatuan = product.harga_jual;
      const subtotal = hargaSatuan * item.jumlah;
      totalNominal += subtotal;
      jumlahItem += item.jumlah;

      return {
        produk_id: item.produk_id,
        nama_produk: product.nama_produk,
        jumlah: item.jumlah,
        harga_satuan: hargaSatuan,
        subtotal: subtotal,
      };
    });

    // 4. Siapkan tanggal/waktu WITA & ID TRX-YYYYMMDD-nnnn, lalu simpan ke tabel 'transaksi'
    const wita = getWitaDateTime();
    const trxTanggal = tanggal || wita.tanggal;
    const trxId = await generateTransactionId(trxTanggal);

    const transactionData = {
      id_transaksi: trxId,
      tanggal: trxTanggal,
      waktu: wita.waktu,
      jalur,
      total_nominal: totalNominal,
      jumlah_item: jumlahItem,
      created_by: adminId,
    };

    const { data: newTrx, error: trxError } = await supabase
      .from('transaksi')
      .insert([transactionData])
      .select()
      .single();

    if (trxError) throw trxError;

    // 5. Simpan ke tabel anak: 'detail_transaksi'
    const detailsToInsert = transactionDetails.map((detail) => ({
      id_transaksi: newTrx.id_transaksi,
      id_produk: detail.produk_id,
      jumlah: detail.jumlah,
      harga_satuan: detail.harga_satuan,
      subtotal: detail.subtotal,
    }));

    const { error: detailInsertError } = await supabase
      .from('detail_transaksi')
      .insert(detailsToInsert);

    if (detailInsertError) {
      // Rollback transaksi jika detail gagal disimpan
      await supabase.from('transaksi').delete().eq('id_transaksi', newTrx.id_transaksi);
      throw detailInsertError;
    }

    res.status(201).json({
      status: 'success',
      message: 'Transaksi penjualan berhasil dicatat.',
      data: {
        transaction: {
          ...normalizeTransaction(newTrx),
          items: transactionDetails,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// 2. Ambil Riwayat Transaksi (Admin)
// GET /api/v1/transactions
const getAllTransactions = async (req, res, next) => {
  try {
    const { tanggal, jalur, month, limit = 50, page = 1 } = req.query;

    let query = supabase
      .from('transaksi')
      .select(`
        id_transaksi,
        tanggal,
        waktu,
        jalur,
        total_nominal,
        jumlah_item,
        created_at,
        detail_transaksi (
          id,
          id_produk,
          jumlah,
          harga_satuan,
          subtotal,
          produk (
            id_produk,
            nama_produk,
            kategori,
            foto_url
          )
        )
      `)
      .order('tanggal', { ascending: false })
      .order('waktu', { ascending: false });

    if (tanggal) {
      if (!isValidDateFormat(tanggal)) {
        return res.status(400).json({
          status: 'fail',
          message: "Format parameter 'tanggal' harus YYYY-MM-DD.",
        });
      }
      query = query.eq('tanggal', tanggal);
    }

    if (jalur && ['toko', 'mobil', 'online'].includes(jalur)) {
      query = query.eq('jalur', jalur);
    }

    if (month && month !== 'all') {
      if (!isValidMonthFormat(month)) {
        return res.status(400).json({
          status: 'fail',
          message: "Format parameter 'month' harus YYYY-MM atau 'all'.",
        });
      }
      const { startOfMonth, nextMonth } = getMonthRange(month);
      query = query.gte('tanggal', startOfMonth).lt('tanggal', nextMonth);
    }

    // Pagination (konversi ke angka agar tidak terjadi penggabungan string seperti 20 + "20" = "2020")
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Number(limit) || 50);
    const from = (pageNum - 1) * limitNum;
    const to = from + limitNum - 1;
    query = query.range(from, to);

    const { data: transactions, error } = await query;
    if (error) throw error;

    const normalizedTransactions = (transactions || []).map(normalizeTransaction);

    res.status(200).json({
      status: 'success',
      total: normalizedTransactions.length,
      data: {
        transactions: normalizedTransactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 3. Ambil Detail Satu Transaksi Berdasarkan ID
// GET /api/v1/transactions/:id
const getTransactionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data: transaction, error } = await supabase
      .from('transaksi')
      .select(`
        id_transaksi,
        tanggal,
        waktu,
        jalur,
        total_nominal,
        jumlah_item,
        created_at,
        detail_transaksi (
          id,
          id_produk,
          jumlah,
          harga_satuan,
          subtotal,
          produk (
            id_produk,
            nama_produk,
            kategori,
            harga_jual,
            foto_url
          )
        )
      `)
      .eq('id_transaksi', id)
      .single();

    if (error || !transaction) {
      return res.status(404).json({
        status: 'fail',
        message: `Transaksi dengan ID '${id}' tidak ditemukan.`,
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        transaction: normalizeTransaction(transaction),
      },
    });
  } catch (error) {
    next(error);
  }
};

// 4. Ubah Data Transaksi (TRX-6)
// PUT /api/v1/transactions/:id
const updateTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { jalur, tanggal, items } = req.body;

    // Cek apakah transaksi ada
    const { data: existingTrx, error: findError } = await supabase
      .from('transaksi')
      .select('id_transaksi')
      .eq('id_transaksi', id)
      .single();

    if (findError || !existingTrx) {
      return res.status(404).json({
        status: 'fail',
        message: `Transaksi dengan ID '${id}' tidak ditemukan.`,
      });
    }

    let updatedTotalNominal;
    let updatedJumlahItem;
    let newDetailsToInsert = [];

    // Jika admin mengubah item roti yang dibeli, hitung ulang total nominal (TRX-6)
    if (items && items.length > 0) {
      const uniqueProductIds = [...new Set(items.map((item) => item.produk_id))];
      const { data: dbProducts, error: prodError } = await supabase
        .from('produk')
        .select('id_produk, nama_produk, harga_jual')
        .in('id_produk', uniqueProductIds);

      if (prodError) throw prodError;

      if (!dbProducts || dbProducts.length !== uniqueProductIds.length) {
        return res.status(400).json({
          status: 'fail',
          message: 'Satu atau lebih produk yang dipilih tidak ditemukan di katalog.',
        });
      }

      const productMap = {};
      dbProducts.forEach((p) => {
        productMap[p.id_produk] = p;
      });

      let calculatedTotal = 0;
      let calculatedQty = 0;
      newDetailsToInsert = items.map((item) => {
        const product = productMap[item.produk_id];
        const hargaSatuan = product.harga_jual;
        const subtotal = hargaSatuan * item.jumlah;
        calculatedTotal += subtotal;
        calculatedQty += item.jumlah;

        return {
          id_transaksi: id,
          id_produk: item.produk_id,
          jumlah: item.jumlah,
          harga_satuan: hargaSatuan,
          subtotal: subtotal,
        };
      });

      updatedTotalNominal = calculatedTotal;
      updatedJumlahItem = calculatedQty;

      // Hapus detail transaksi lama lalu pasang yang baru
      await supabase.from('detail_transaksi').delete().eq('id_transaksi', id);
      await supabase.from('detail_transaksi').insert(newDetailsToInsert);
    }

    // Perbarui tabel induk 'transaksi'
    const updatePayload = {
      ...(jalur && { jalur }),
      ...(tanggal && { tanggal }),
      ...(updatedTotalNominal !== undefined && { total_nominal: updatedTotalNominal }),
      ...(updatedJumlahItem !== undefined && { jumlah_item: updatedJumlahItem }),
    };

    const { data: updatedTrx, error: updateError } = await supabase
      .from('transaksi')
      .update(updatePayload)
      .eq('id_transaksi', id)
      .select()
      .single();

    if (updateError) throw updateError;

    res.status(200).json({
      status: 'success',
      message: 'Transaksi berhasil diperbarui.',
      data: {
        transaction: normalizeTransaction(updatedTrx),
      },
    });
  } catch (error) {
    next(error);
  }
};

// 5. Hapus Transaksi (TRX-6)
// DELETE /api/v1/transactions/:id
const deleteTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data: existingTrx } = await supabase
      .from('transaksi')
      .select('id_transaksi')
      .eq('id_transaksi', id)
      .single();

    if (!existingTrx) {
      return res.status(404).json({
        status: 'fail',
        message: `Transaksi dengan ID '${id}' tidak ditemukan.`,
      });
    }

    // Karena relasi detail_transaksi memiliki ON DELETE CASCADE,
    // menghapus baris di tabel 'transaksi' otomatis menghapus detailnya di database.
    const { error } = await supabase.from('transaksi').delete().eq('id_transaksi', id);
    if (error) throw error;

    res.status(200).json({
      status: 'success',
      message: 'Transaksi berhasil dihapus. Rekap penjualan ikut diperbarui.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTransaction,
  getAllTransactions,
  getTransactionById,
  updateTransaction,
  deleteTransaction,
};
