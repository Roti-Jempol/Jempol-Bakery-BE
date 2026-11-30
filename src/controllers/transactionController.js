const supabase = require('../config/supabase');

/**
 * Controller Pencatatan Transaksi Penjualan Jempol Bakery
 * Mengacu pada PRD Bab 6.6: TRX-1, TRX-2, TRX-3, TRX-4, TRX-5, TRX-6
 */

// 1. Catat Transaksi Baru (Admin)
// POST /api/v1/transactions
const createTransaction = async (req, res, next) => {
  try {
    const { jalur, tanggal, items } = req.body;
    const adminId = req.admin ? req.admin.id : null;

    // 1. Ekstrak semua produk_id yang dibeli
    const productIds = items.map((item) => item.produk_id);

    // 2. Ambil data harga produk langsung dari database Supabase (TRX-5: Keamanan kalkulasi)
    const { data: dbProducts, error: prodError } = await supabase
      .from('produk')
      .select('id, nama, harga')
      .in('id', productIds);

    if (prodError) throw prodError;

    // Pastikan semua produk_id yang dikirim valid dan ada di database
    if (!dbProducts || dbProducts.length !== productIds.length) {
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

    // 3. Hitung subtotal tiap item dan akumulasi total nominal secara otomatis (TRX-5)
    let totalNominal = 0;
    const transactionDetails = items.map((item) => {
      const product = productMap[item.produk_id];
      const hargaSatuan = product.harga;
      const subtotal = hargaSatuan * item.jumlah;
      totalNominal += subtotal;

      return {
        produk_id: item.produk_id,
        nama_produk: product.nama,
        jumlah: item.jumlah,
        harga_satuan: hargaSatuan,
        subtotal: subtotal,
      };
    });

    // 4. Simpan ke tabel induk: 'transaksi'
    const transactionData = {
      jalur,
      total_nominal: totalNominal,
      created_by: adminId,
      ...(tanggal && { tanggal }), // Gunakan tanggal yang dipilih atau default CURRENT_DATE di DB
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
      query = query.eq('tanggal', tanggal);
    }

    if (jalur && ['toko', 'mobil', 'online'].includes(jalur)) {
      query = query.eq('jalur', jalur);
    }

    if (month && month !== 'all') {
      // Format YYYY-MM
      const startOfMonth = `${month}-01`;
      const [year, m] = month.split('-').map(Number);
      const nextMonth = m === 12 ? `${year + 1}-01-01` : `${year}-${String(m + 1).padStart(2, '0')}-01`;
      query = query.gte('tanggal', startOfMonth).lt('tanggal', nextMonth);
    }

    // Pagination
    const from = (page - 1) * limit;
    const to = from + limit - 1;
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
    let newDetailsToInsert = [];

    // Jika admin mengubah item roti yang dibeli, hitung ulang total nominal (TRX-6)
    if (items && items.length > 0) {
      const productIds = items.map((item) => item.produk_id);
      const { data: dbProducts, error: prodError } = await supabase
        .from('produk')
        .select('id, nama, harga')
        .in('id', productIds);

      if (prodError) throw prodError;

      const productMap = {};
      dbProducts.forEach((p) => {
        productMap[p.id] = p;
      });

      let calculatedTotal = 0;
      newDetailsToInsert = items.map((item) => {
        const product = productMap[item.produk_id];
        const hargaSatuan = product.harga;
        const subtotal = hargaSatuan * item.jumlah;
        calculatedTotal += subtotal;

        return {
          transaksi_id: id,
          produk_id: item.produk_id,
          jumlah: item.jumlah,
          harga_satuan: hargaSatuan,
          subtotal: subtotal,
        };
      });

      updatedTotalNominal = calculatedTotal;

      // Hapus detail transaksi lama lalu pasang yang baru
      await supabase.from('detail_transaksi').delete().eq('transaksi_id', id);
      await supabase.from('detail_transaksi').insert(newDetailsToInsert);
    }

    // Perbarui tabel induk 'transaksi'
    const updatePayload = {
      ...(jalur && { jalur }),
      ...(tanggal && { tanggal }),
      ...(updatedTotalNominal !== undefined && { total_nominal: updatedTotalNominal }),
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
