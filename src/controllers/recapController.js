const supabase = require('../config/supabase');
const {
  isValidDateFormat,
  isValidMonthFormat,
  getMonthRange,
} = require('../utils/dateValidator');
const { createPdfDocument } = require('../utils/pdfReportBuilder');

/**
 * Controller Rekap Transaksi Penjualan Jempol Bakery
 * Mengacu pada PRD Bab 6.7: REK-1 s/d REK-6
 */

/**
 * Helper untuk mengambil seluruh baris query tanpa terpotong batas 1.000 baris default Supabase.
 */
const fetchAllRows = async (buildQuery) => {
  const pageSize = 1000;
  let allData = [];
  let from = 0;

  while (true) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    allData = allData.concat(data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return allData;
};

// 1. Rekap Transaksi Harian (Daftar Rekap per Hari dengan Filter Bulan)
// GET /api/v1/recap?month=YYYY-MM atau ?month=all (REK-1, REK-2, REK-3)
const getRecapSummary = async (req, res, next) => {
  try {
    const { month } = req.query;

    // Filter bulan jika bukan 'all' dan parameter diberikan (misal: 2026-11)
    let monthRange = null;
    if (month && month !== 'all') {
      if (!isValidMonthFormat(month)) {
        return res.status(400).json({
          status: 'fail',
          message: "Format parameter 'month' harus YYYY-MM (contoh: 2026-11) atau 'all'.",
        });
      }
      monthRange = getMonthRange(month);
    }

    const transactions = await fetchAllRows(() => {
      let query = supabase
        .from('transaksi')
        .select('id_transaksi, tanggal, total_nominal, jumlah_item')
        .order('id_transaksi', { ascending: false });

      if (monthRange) {
        query = query.gte('tanggal', monthRange.startOfMonth).lt('tanggal', monthRange.nextMonth);
      }
      return query;
    });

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
      dailyMap[date].roti_terjual += trx.jumlah_item || 0;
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

    if (!isValidDateFormat(date)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Format tanggal pada URL harus YYYY-MM-DD (contoh: 2026-11-25).',
      });
    }

    // 1. Ambil seluruh transaksi pada tanggal tersebut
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
          const prodId = item.produk ? item.produk.id_produk : item.id_produk || 'unknown';
          const prodName = item.produk ? item.produk.nama_produk : 'Produk Dihapus';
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

    const normalizedTransactions = filteredTransactions.map((trx) => ({
      ...trx,
      id: trx.id_transaksi,
      detail_transaksi: (trx.detail_transaksi || []).map((d) => ({
        ...d,
        produk_id: d.id_produk,
        ...(d.produk && {
          produk: {
            ...d.produk,
            id: d.produk.id_produk,
            nama: d.produk.nama_produk,
          },
        }),
      })),
    }));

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
        transaksi: normalizedTransactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

const formatRupiah = (amount) => `Rp${Number(amount || 0).toLocaleString('id-ID')}`;

const getWitaTimestampLabel = () =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());

// 3. Ekspor Rekap Transaksi ke PDF Tabel Rapi (REK-7 & REK-9)
// GET /api/v1/recap/export?bulan=YYYY-MM|all&tanggal=YYYY-MM-DD&dari=YYYY-MM-DD&sampai=YYYY-MM-DD
const exportRecapPdf = async (req, res, next) => {
  try {
    const { bulan, tanggal, dari, sampai } = req.query;
    const printedAt = `${getWitaTimestampLabel()} WITA`;

    if (tanggal) {
      if (!isValidDateFormat(tanggal)) {
        return res.status(400).json({ status: 'fail', message: "Format 'tanggal' harus YYYY-MM-DD." });
      }

      const { data: trxs, error } = await supabase
        .from('transaksi')
        .select('id_transaksi, waktu, jalur, total_nominal, detail_transaksi(jumlah, harga_satuan, subtotal, produk(nama_produk))')
        .eq('tanggal', tanggal)
        .order('waktu', { ascending: true });
      if (error) throw error;

      let totalPendapatan = 0;
      let totalRoti = 0;
      const perJalur = { toko: 0, mobil: 0, online: 0 };
      const produkMap = {};

      (trxs || []).forEach((t) => {
        totalPendapatan += t.total_nominal;
        if (perJalur[t.jalur] !== undefined) perJalur[t.jalur] += t.total_nominal;
        (t.detail_transaksi || []).forEach((d) => {
          totalRoti += d.jumlah;
          const nama = d.produk?.nama_produk || 'Produk';
          if (!produkMap[nama]) produkMap[nama] = { qty: 0, harga: d.harga_satuan, subtotal: 0 };
          produkMap[nama].qty += d.jumlah;
          produkMap[nama].subtotal += d.subtotal;
        });
      });

      const rotiRows = Object.entries(produkMap)
        .sort((a, b) => b[1].qty - a[1].qty)
        .map(([nama, info], idx) => [
          String(idx + 1),
          nama,
          formatRupiah(info.harga),
          `${info.qty} pcs`,
          formatRupiah(info.subtotal),
        ]);

      const trxRows = (trxs || []).map((t, idx) => {
        const itemListText = (t.detail_transaksi || [])
          .map((d) => `${d.jumlah}x ${d.produk?.nama_produk || 'Produk'}`)
          .join(', ') || '-';
        return [
          String(idx + 1),
          t.id_transaksi,
          String(t.waktu).slice(0, 5),
          t.jalur.toUpperCase(),
          itemListText,
          formatRupiah(t.total_nominal),
        ];
      });

      const pdfBuffer = createPdfDocument({
        title: 'LAPORAN PENJUALAN JEMPOL BAKERY',
        subtitleLines: [
          `Jenis Laporan : Detail Rekap Harian (${tanggal})`,
          `Dicetak pada  : ${printedAt}`,
        ],
        sections: [
          {
            type: 'summary',
            heading: 'Ringkasan Harian',
            rows: [
              ['Total Pendapatan', formatRupiah(totalPendapatan)],
              ['Jumlah Transaksi', `${(trxs || []).length} transaksi`],
              ['Total Roti Terjual', `${totalRoti} pcs`],
              ['Pendapatan per Jalur', `Toko: ${formatRupiah(perJalur.toko)} | Mobil: ${formatRupiah(perJalur.mobil)} | Online: ${formatRupiah(perJalur.online)}`],
            ],
          },
          {
            type: 'table',
            heading: 'Tabel Roti Terjual',
            columns: [
              { label: 'No', width: 35, align: 'center' },
              { label: 'Nama Roti', width: 200, align: 'left' },
              { label: 'Harga Satuan', width: 95, align: 'right' },
              { label: 'Terjual', width: 80, align: 'right' },
              { label: 'Subtotal', width: 105, align: 'right' },
            ],
            rows: rotiRows,
            footerRow: ['', 'TOTAL ROTI TERJUAL', '', `${totalRoti} pcs`, formatRupiah(totalPendapatan)],
          },
          {
            type: 'table',
            heading: 'Detail Transaksi',
            columns: [
              { label: 'No', width: 25, align: 'center' },
              { label: 'ID Transaksi', width: 105, align: 'left' },
              { label: 'Waktu', width: 40, align: 'center' },
              { label: 'Jalur', width: 45, align: 'center' },
              { label: 'Item Roti', width: 210, align: 'left' },
              { label: 'Total', width: 90, align: 'right' },
            ],
            rows: trxRows,
            footerRow: ['', 'TOTAL PENDAPATAN', '', `${(trxs || []).length} trx`, `${totalRoti} pcs`, formatRupiah(totalPendapatan)],
          },
        ],
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="laporan-jempol-bakery-${tanggal}.pdf"`);
      return res.status(200).send(pdfBuffer);
    }

    // Rekap daftar per hari (filter bulan, rentang tanggal, atau semua)
    let filterLabel = 'Semua Periode';
    let dateRangeFilter = null;
    if (dari && sampai) {
      if (isValidDateFormat(dari) && isValidDateFormat(sampai)) {
        filterLabel = `${dari} s/d ${sampai}`;
        dateRangeFilter = { gte: dari, lte: sampai };
      } else if (isValidMonthFormat(dari) && isValidMonthFormat(sampai)) {
        filterLabel = `Bulan ${dari} s/d ${sampai}`;
        const { startOfMonth } = getMonthRange(dari);
        const { nextMonth } = getMonthRange(sampai);
        dateRangeFilter = { gte: startOfMonth, lt: nextMonth };
      } else {
        return res.status(400).json({
          status: 'fail',
          message: "Format 'dari' dan 'sampai' harus YYYY-MM atau YYYY-MM-DD.",
        });
      }
    } else if (bulan && bulan !== 'all') {
      if (!isValidMonthFormat(bulan)) {
        return res.status(400).json({ status: 'fail', message: "Format 'bulan' harus YYYY-MM atau 'all'." });
      }
      filterLabel = `Bulan ${bulan}`;
      const { startOfMonth, nextMonth } = getMonthRange(bulan);
      dateRangeFilter = { gte: startOfMonth, lt: nextMonth };
    }

    let totalTrx = 0;
    let totalRoti = 0;
    let grandTotal = 0;
    let perJalur = { toko: 0, mobil: 0, online: 0 };
    let tableRows = [];
    let rotiRows = [];

    // Upayakan pakai PostgreSQL RPC 'get_recap_export_data' agar ekspor 6 bulan selesai < 0.5 detik
    let pStartDate = dateRangeFilter?.gte || null;
    let pEndExclusive = dateRangeFilter?.lt || null;
    if (!pEndExclusive && dateRangeFilter?.lte) {
      const d = new Date(`${dateRangeFilter.lte}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 1);
      pEndExclusive = d.toISOString().slice(0, 10);
    }

    const { data: rpcData, error: rpcError } = await supabase.rpc('get_recap_export_data', {
      p_start_date: pStartDate,
      p_end_exclusive: pEndExclusive,
    });

    if (!rpcError && rpcData) {
      perJalur = rpcData.per_jalur || perJalur;
      const dailyList = Array.isArray(rpcData.daily) ? rpcData.daily : [];
      tableRows = dailyList.map((d, idx) => {
        totalTrx += Number(d.trx || 0);
        totalRoti += Number(d.roti || 0);
        grandTotal += Number(d.omzet || 0);
        return [
          String(idx + 1),
          d.tanggal,
          `${d.trx} transaksi`,
          `${d.roti} pcs`,
          formatRupiah(d.omzet),
        ];
      });

      const prodList = Array.isArray(rpcData.products) ? rpcData.products : [];
      rotiRows = prodList.map((p, idx) => [
        String(idx + 1),
        p.nama,
        formatRupiah(p.harga),
        `${p.qty} pcs`,
        formatRupiah(p.subtotal),
      ]);
    } else {
      if (rpcError) {
        console.warn('[Export RPC Fallback]:', rpcError.message);
      }

      // Fallback JS bila fungsi RPC belum dibuat di Supabase
      const trxs = await fetchAllRows(() => {
        let query = supabase
          .from('transaksi')
          .select('id_transaksi, tanggal, jalur, total_nominal, jumlah_item')
          .order('id_transaksi', { ascending: false });

        if (dateRangeFilter?.gte) query = query.gte('tanggal', dateRangeFilter.gte);
        if (dateRangeFilter?.lte) query = query.lte('tanggal', dateRangeFilter.lte);
        if (dateRangeFilter?.lt) query = query.lt('tanggal', dateRangeFilter.lt);
        return query;
      });

      const { data: allProducts } = await supabase
        .from('produk')
        .select('id_produk, nama_produk');
      const productNameMap = {};
      (allProducts || []).forEach((p) => {
        productNameMap[p.id_produk] = p.nama_produk;
      });

      const trxIds = trxs.map((t) => t.id_transaksi);
      const chunkSize = 250;
      const chunks = [];
      for (let i = 0; i < trxIds.length; i += chunkSize) {
        chunks.push(trxIds.slice(i, i + chunkSize));
      }

      const allDetails = [];
      const batchConcurrency = 6;
      for (let i = 0; i < chunks.length; i += batchConcurrency) {
        const batch = chunks.slice(i, i + batchConcurrency);
        const batchResults = await Promise.all(
          batch.map((chunk) =>
            fetchAllRows(() =>
              supabase
                .from('detail_transaksi')
                .select('id_transaksi, id_produk, jumlah, harga_satuan, subtotal')
                .in('id_transaksi', chunk)
                .order('id', { ascending: true })
            )
          )
        );
        batchResults.forEach((rows) => allDetails.push(...rows));
      }

      const dailyMap = {};
      const produkMap = {};

      trxs.forEach((t) => {
        if (perJalur[t.jalur] !== undefined) perJalur[t.jalur] += t.total_nominal;
        if (!dailyMap[t.tanggal]) dailyMap[t.tanggal] = { trx: 0, roti: 0, omzet: 0 };
        dailyMap[t.tanggal].trx += 1;
        dailyMap[t.tanggal].omzet += t.total_nominal;
        dailyMap[t.tanggal].roti += t.jumlah_item || 0;
      });

      allDetails.forEach((d) => {
        const qty = d.jumlah || 0;
        const nama = productNameMap[d.id_produk] || d.id_produk || 'Produk';
        if (!produkMap[nama]) produkMap[nama] = { qty: 0, harga: d.harga_satuan, subtotal: 0 };
        produkMap[nama].qty += qty;
        produkMap[nama].subtotal += d.subtotal || 0;
      });

      tableRows = Object.keys(dailyMap)
        .sort((a, b) => (b > a ? 1 : -1))
        .map((tgl, idx) => {
          const d = dailyMap[tgl];
          totalTrx += d.trx;
          totalRoti += d.roti;
          grandTotal += d.omzet;
          return [
            String(idx + 1),
            tgl,
            `${d.trx} transaksi`,
            `${d.roti} pcs`,
            formatRupiah(d.omzet),
          ];
        });

      rotiRows = Object.entries(produkMap)
        .sort((a, b) => b[1].qty - a[1].qty)
        .map(([nama, info], idx) => [
          String(idx + 1),
          nama,
          formatRupiah(info.harga),
          `${info.qty} pcs`,
          formatRupiah(info.subtotal),
        ]);
    }

    const pdfBuffer = createPdfDocument({
      title: 'LAPORAN PENJUALAN JEMPOL BAKERY',
      subtitleLines: [
        `Periode Laporan : ${filterLabel}`,
        `Dicetak pada    : ${printedAt}`,
      ],
      sections: [
        {
          type: 'summary',
          heading: 'Ringkasan Periode',
          rows: [
            ['Total Pendapatan', formatRupiah(grandTotal)],
            ['Jumlah Transaksi', `${totalTrx} transaksi`],
            ['Total Roti Terjual', `${totalRoti} pcs`],
            ['Pendapatan per Jalur', `Toko: ${formatRupiah(perJalur.toko)} | Mobil: ${formatRupiah(perJalur.mobil)} | Online: ${formatRupiah(perJalur.online)}`],
          ],
        },
        {
          type: 'table',
          heading: 'Tabel Roti Terjual',
          columns: [
            { label: 'No', width: 35, align: 'center' },
            { label: 'Nama Roti', width: 200, align: 'left' },
            { label: 'Harga Satuan', width: 95, align: 'right' },
            { label: 'Terjual', width: 80, align: 'right' },
            { label: 'Subtotal', width: 105, align: 'right' },
          ],
          rows: rotiRows,
          footerRow: ['', 'TOTAL ROTI TERJUAL', '', `${totalRoti} pcs`, formatRupiah(grandTotal)],
        },
        {
          type: 'table',
          heading: 'Rekap Penjualan Harian',
          columns: [
            { label: 'No', width: 40, align: 'center' },
            { label: 'Tanggal', width: 120, align: 'center' },
            { label: 'Jumlah Transaksi', width: 115, align: 'right' },
            { label: 'Roti Terjual', width: 105, align: 'right' },
            { label: 'Pendapatan', width: 135, align: 'right' },
          ],
          rows: tableRows,
          footerRow: ['', 'TOTAL KESELURUHAN', `${totalTrx} transaksi`, `${totalRoti} pcs`, formatRupiah(grandTotal)],
        },
      ],
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-penjualan-jempol-bakery.pdf"');
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRecapSummary,
  getDailyDetailRecap,
  exportRecapPdf,
};
