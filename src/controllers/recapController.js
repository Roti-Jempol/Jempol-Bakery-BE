const supabase = require('../config/supabase');

/**
 * Controller Rekap Transaksi Penjualan Jempol Bakery
 * Mengacu pada PRD Bab 6.7: REK-1 s/d REK-6
 */

// 1. Rekap Transaksi Harian (Daftar Rekap per Hari dengan Filter Bulan)
// GET /api/v1/recap?month=YYYY-MM atau ?month=all (REK-1, REK-2, REK-3)
const getRecapSummary = async (req, res, next) => {
  try {
    const { month } = req.query;

    let query = supabase
      .from('transaksi')
      .select(`
        id,
        tanggal,
        total_nominal,
        detail_transaksi (
          jumlah
        )
      `)
      .order('tanggal', { ascending: false });

    // Filter bulan jika bukan 'all' dan parameter diberikan (misal: 2026-11)
    if (month && month !== 'all') {
      const startOfMonth = `${month}-01`;
      const [year, m] = month.split('-').map(Number);
      const nextMonth = m === 12 ? `${year + 1}-01-01` : `${year}-${String(m + 1).padStart(2, '0')}-01`;
      query = query.gte('tanggal', startOfMonth).lt('tanggal', nextMonth);
    }

    const { data: transactions, error } = await query;
    if (error) throw error;

    // Sesuai PRD REK-3: Jika tidak ada data pada bulan yang dipilih,
    // tampilkan pesan "Belum ada data transaksi pada bulan ini" tanpa error
    if (!transactions || transactions.length === 0) {
      return res.status(200).json({
        status: 'success',
        message: 'Belum ada data transaksi pada bulan ini.',
        data: {
          recap: [],
        },
      });
    }

    // Kelompokkan transaksi per tanggal (REK-2: satu baris per hari)
    const dailyMap = {};

    transactions.forEach((trx) => {
      const date = trx.tanggal;
      if (!dailyMap[date]) {
        dailyMap[date] = {
          tanggal: date,
          jumlah_transaksi: 0,
          roti_terjual: 0,
          pendapatan: 0,
        };
      }

      dailyMap[date].jumlah_transaksi += 1;
      dailyMap[date].pendapatan += trx.total_nominal;

      if (trx.detail_transaksi) {
        trx.detail_transaksi.forEach((item) => {
          dailyMap[date].roti_terjual += item.jumlah || 0;
        });
      }
    });

    // Ubah map menjadi array terurut tanggal terbaru
    const recap = Object.values(dailyMap).sort((a, b) => (b.tanggal > a.tanggal ? 1 : -1));

    res.status(200).json({
      status: 'success',
      total_hari: recap.length,
      data: {
        recap,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 2. Detail Rekap Harian (Layar Detail Rekap Harian)
// GET /api/v1/recap/:date?jalur=all|toko|mobil|online
// Sesuai PRD REK-4, REK-5, REK-6
const getDailyDetailRecap = async (req, res, next) => {
  try {
    const { date } = req.params;
    const { jalur } = req.query; // 'all', 'toko', 'mobil', 'online'

    // 1. Ambil seluruh transaksi pada tanggal tersebut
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
            kategori
          )
        )
      `)
      .eq('tanggal', date)
      .order('waktu', { ascending: false });

    const { data: allTransactionsOnDate, error } = await query;
    if (error) throw error;

    // Jika pada tanggal tersebut tidak ada transaksi sama sekali
    if (!allTransactionsOnDate || allTransactionsOnDate.length === 0) {
      return res.status(200).json({
        status: 'success',
        message: `Tidak ada data transaksi pada tanggal ${date}.`,
        data: {
          tanggal: date,
          summary: {
            pendapatan_hari_ini: 0,
            jumlah_transaksi: 0,
            total_roti_terjual: 0,
            pendapatan_per_jalur: {
              toko: 0,
              mobil: 0,
              online: 0,
            },
          },
          roti_terjual: [],
          transaksi: [],
        },
      });
    }

    // 2. Hitung Kartu Ringkasan Hari Itu (Sebelum difilter jalur) (REK-5)
    let totalPendapatanHariIni = 0;
    let totalRotiTerjualHariIni = 0;
    const pendapatanPerJalur = {
      toko: 0,
      mobil: 0,
      online: 0,
    };

    allTransactionsOnDate.forEach((trx) => {
      totalPendapatanHariIni += trx.total_nominal;
      if (pendapatanPerJalur[trx.jalur] !== undefined) {
        pendapatanPerJalur[trx.jalur] += trx.total_nominal;
      }
      if (trx.detail_transaksi) {
        trx.detail_transaksi.forEach((item) => {
          totalRotiTerjualHariIni += item.jumlah || 0;
        });
      }
    });

    // 3. Terapkan Filter Jalur jika admin memilih filter tertentu (REK-6)
    let filteredTransactions = allTransactionsOnDate;
    if (jalur && ['toko', 'mobil', 'online'].includes(jalur)) {
      filteredTransactions = allTransactionsOnDate.filter((trx) => trx.jalur === jalur);
    }

    // 4. Hitung Agregasi Tabel "Roti Terjual" mengikuti filter jalur (REK-6)
    const productSoldMap = {};
    filteredTransactions.forEach((trx) => {
      if (trx.detail_transaksi) {
        trx.detail_transaksi.forEach((item) => {
          const prodId = item.produk ? item.produk.id : 'unknown';
          const prodName = item.produk ? item.produk.nama : 'Produk Dihapus';
          const prodCategory = item.produk ? item.produk.kategori : '-';

          if (!productSoldMap[prodId]) {
            productSoldMap[prodId] = {
              produk_id: prodId,
              nama_roti: prodName,
              kategori: prodCategory,
              harga_satuan: item.harga_satuan,
              jumlah_terjual: 0,
              subtotal: 0,
            };
          }

          productSoldMap[prodId].jumlah_terjual += item.jumlah;
          productSoldMap[prodId].subtotal += item.subtotal;
        });
      }
    });

    const rotiTerjual = Object.values(productSoldMap).sort(
      (a, b) => b.jumlah_terjual - a.jumlah_terjual
    );

    res.status(200).json({
      status: 'success',
      data: {
        tanggal: date,
        filter_jalur: jalur || 'semua',
        // Tiga kartu ringkasan & pendapatan per jalur (REK-5)
        summary: {
          pendapatan_hari_ini: totalPendapatanHariIni,
          jumlah_transaksi: allTransactionsOnDate.length,
          total_roti_terjual: totalRotiTerjualHariIni,
          pendapatan_per_jalur: pendapatanPerJalur,
        },
        // Tabel Roti Terjual (REK-6)
        roti_terjual: rotiTerjual,
        // Tabel Detail Transaksi (REK-6)
        transaksi: filteredTransactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRecapSummary,
  getDailyDetailRecap,
};
