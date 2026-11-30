const rateLimit = require('express-rate-limit');

/**
 * Middleware Rate Limiter untuk Chatbot
 * Mengacu pada PRD CHAT-7:
 * - Backend membatasi jumlah permintaan per pengguna
 * - Mencegah spam atau penyalahgunaan kuota API AI
 */
const chatRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // Durasi 1 menit
  max: 15, // Maksimal 15 pesan per menit per IP address
  standardHeaders: true, // Mengembalikan info limit di header `RateLimit-*`
  legacyHeaders: false, // Menonaktifkan header lama `X-RateLimit-*`
  message: {
    status: 'fail',
    message: 'Terlalu banyak permintaan chat. Mohon tunggu sebentar sebelum mengirim pertanyaan lagi.',
  },
});

module.exports = chatRateLimiter;
