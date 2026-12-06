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
 * Helper untuk membuat ID transaksi otomatis berformat TRX-YYYYMMDD-nnnn.
 */
const generateTransactionId = async (tanggal) => {
  const compactDate = tanggal.replace(/-/g, '');
  const prefix = `TRX-${compactDate}-`;

  const { data: latestRows, error } = await supabase
    .from('transaksi')
    .select('id')
    .like('id', `${prefix}%`)
    .order('id', { ascending: false })
    .limit(1);

  if (error) throw error;

  let nextSeq = 1;
  if (latestRows && latestRows.length > 0) {
    const lastId = latestRows[0].id;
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
      .select('id, nama, harga')
      .in('id', uniqueProductIds);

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
      productMap[p.id] = p;
    });

    // 3. Hitung subtotal tiap item, total item, dan total nominal secara otomatis (TRX-5)
    let totalNominal = 0;
    let jumlahItem = 0;
    const transactionDetails = items.map((item) => {
      const product = productMap[item.produk_id];
      const hargaSatuan = product.harga;
      const subtotal = hargaSatuan * item.jumlah;
      totalNominal += subtotal;
      jumlahItem += item.jumlah;

      return {
        produk_id: item.produk_id,
        nama_produk: product.nama,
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
      id: trxId,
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
      transaksi_id: newTrx.id,
      produk_id: detail.produk_id,
      jumlah: detail.jumlah,
      harga_satuan: detail.harga_satuan,
      subtotal: detail.subtotal,
    }));

    const { error: detailInsertError } = await supabase
      .from('detail_transaksi')
      .insert(detailsToInsert);

    if (detailInsertError) {
      // Rollback transaksi jika detail gagal disimpan
      await supabase.from('transaksi').delete().eq('id', newTrx.id);
      throw detailInsertError;
    }

    res.status(201).json({
      status: 'success',
      message: 'Transaksi penjualan berhasil dicatat.',
      data: {
        transaction: {
          ...newTrx,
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
        id,
        tanggal,
        waktu,
        jalur,
        total_nominal,
        created_at,
        detail_transaksi (
          id,
          jumlah,
          harga_satuan,
          subtotal,
          produk (
            id,
            nama,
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

    res.status(200).json({
      status: 'success',
      total: transactions.length,
      data: {
        transactions,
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
        id,
        tanggal,
        waktu,
        jalur,
        total_nominal,
        created_at,
        detail_transaksi (
          id,
          jumlah,
          harga_satuan,
          subtotal,
          produk (
            id,
            nama,
            kategori,
            harga,
            foto_url
          )
        )
      `)
      .eq('id', id)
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
        transaction,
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
      .select('id')
      .eq('id', id)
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
        .select('id, nama, harga')
        .in('id', uniqueProductIds);

      if (prodError) throw prodError;

      if (!dbProducts || dbProducts.length !== uniqueProductIds.length) {
        return res.status(400).json({
          status: 'fail',
          message: 'Satu atau lebih produk yang dipilih tidak ditemukan di katalog.',
        });
      }

      const productMap = {};
      dbProducts.forEach((p) => {
        productMap[p.id] = p;
      });

      let calculatedTotal = 0;
      let calculatedQty = 0;
      newDetailsToInsert = items.map((item) => {
        const product = productMap[item.produk_id];
        const hargaSatuan = product.harga;
        const subtotal = hargaSatuan * item.jumlah;
        calculatedTotal += subtotal;
        calculatedQty += item.jumlah;

        return {
          transaksi_id: id,
          produk_id: item.produk_id,
          jumlah: item.jumlah,
          harga_satuan: hargaSatuan,
          subtotal: subtotal,
        };
      });

      updatedTotalNominal = calculatedTotal;
      updatedJumlahItem = calculatedQty;

      // Hapus detail transaksi lama lalu pasang yang baru
      await supabase.from('detail_transaksi').delete().eq('transaksi_id', id);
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
      .eq('id', id)
      .select()
      .single();

    if (updateError) throw updateError;

    res.status(200).json({
      status: 'success',
      message: 'Transaksi berhasil diperbarui.',
      data: {
        transaction: updatedTrx,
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
      .select('id')
      .eq('id', id)
      .single();

    if (!existingTrx) {
      return res.status(404).json({
        status: 'fail',
        message: `Transaksi dengan ID '${id}' tidak ditemukan.`,
      });
    }

    // Karena relasi detail_transaksi memiliki ON DELETE CASCADE,
    // menghapus baris di tabel 'transaksi' otomatis menghapus detailnya di database.
    const { error } = await supabase.from('transaksi').delete().eq('id', id);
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
