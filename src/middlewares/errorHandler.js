/**
 * Middleware untuk menangani error global.
 * Setiap kali ada controller atau fungsi yang memanggil next(err),
 * error akan ditangkap di sini dan dikembalikan ke client dalam format JSON yang seragam.
 */
const errorHandler = (err, req, res, next) => {
  console.error('[Error Logger]:', err.stack || err.message);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Terjadi kesalahan internal pada server.';

  res.status(statusCode).json({
    status: 'error',
    statusCode,
    message,
    // Sembunyikan stack trace jika sudah di mode production agar aman
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
