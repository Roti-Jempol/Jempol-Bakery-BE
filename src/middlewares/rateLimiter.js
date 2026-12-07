const rateLimit = require('express-rate-limit');

/**
 * Helper pembuat rate limiter agar konfigurasi seragam di seluruh endpoint publik.
 */
const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true, // Mengembalikan info limit di header `RateLimit-*`
    legacyHeaders: false, // Menonaktifkan header lama `X-RateLimit-*`
    message: {
      status: 'fail',
      message,
    },
  });

// 1. Rate Limiter Chatbot (PRD CHAT-7): maks 15 pesan / menit per IP
const chatRateLimiter = createLimiter({
  windowMs: 1 * 60 * 1000,
  max: 15,
  message: 'Terlalu banyak permintaan chat. Mohon tunggu sebentar sebelum mengirim pertanyaan lagi.',
});

// 2. Rate Limiter Form Ulasan: maks 5 ulasan / 10 menit per IP (mencegah spam DB)
const reviewRateLimiter = createLimiter({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: 'Terlalu banyak pengiriman ulasan dari perangkat ini. Silakan coba lagi beberapa menit lagi.',
});

// 3. Rate Limiter Login Admin: maks 10 percobaan / 15 menit per IP (mencegah brute-force & DDoS bcrypt)
const loginRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Terlalu banyak percobaan login. Demi keamanan, silakan tunggu 15 menit sebelum mencoba lagi.',
});

module.exports = {
  chatRateLimiter,
  reviewRateLimiter,
  loginRateLimiter,
};
