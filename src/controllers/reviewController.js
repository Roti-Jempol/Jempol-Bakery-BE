const supabase = require('../config/supabase');

/**
 * Controller Pengelolaan Ulasan Pelanggan Jempol Bakery
 * Mengacu pada PRD:
 * - ULS-1: Disimpan ke database internal dan TIDAK tampil ke publik
 * - ULS-2: Menolak ulasan kosong & menampilkan notifikasi berhasil
 * - ULS-3: Nama & email opsional
 * - ULS-4: Rating 1-5 bintang, tidak dikaitkan ke produk tertentu
 * - RVW-1: Admin dapat membaca daftar ulasan yang masuk
 */

// 1. Kirim Ulasan (Publik / Pelanggan)
// POST /api/v1/reviews
const createReview = async (req, res, next) => {
  try {
    const { nama, email, rating, isi_ulasan } = req.body;

    const { data: newReview, error } = await supabase
      .from('ulasan')
      .insert([
        {
          nama: nama ? nama.trim() : null,
          email: email ? email.trim() : null,
          rating,
          isi_ulasan: isi_ulasan.trim(),
        },
      ])
      .select('id, rating, created_at')
      .single();

    if (error) throw error;

    // Sesuai ULS-1 & ULS-2: Hanya kembalikan notifikasi sukses, tidak mengekspos ulasan ke publik
    res.status(201).json({
      status: 'success',
      message: 'Terima kasih! Ulasan dan masukan Anda berhasil dikirim ke tim Jempol Bakery.',
      data: {
        id: newReview.id,
        created_at: newReview.created_at,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 2. Baca Seluruh Ulasan (Khusus Admin)
// GET /api/v1/reviews (RVW-1)
const getAllReviews = async (req, res, next) => {
  try {
    const { rating } = req.query;

    let query = supabase
      .from('ulasan')
      .select('*')
      .order('created_at', { ascending: false });

    // Filter jika admin ingin melihat ulasan dengan rating tertentu (misal rating bintang 5 atau bintang 1)
    if (rating && Number(rating) >= 1 && Number(rating) <= 5) {
      query = query.eq('rating', Number(rating));
    }

    const { data: reviews, error } = await query;
    if (error) throw error;

    // Hitung rata-rata rating untuk ringkasan admin
    const totalReviews = reviews.length;
    const avgRating =
      totalReviews > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1)
        : 0;

    res.status(200).json({
      status: 'success',
      total_ulasan: totalReviews,
      rata_rata_rating: Number(avgRating),
      data: {
        reviews,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createReview,
  getAllReviews,
};
