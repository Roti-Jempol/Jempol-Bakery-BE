/**
 * Middleware untuk menangani error global.
 * Setiap kali ada controller atau fungsi yang memanggil next(err),
 * error akan ditangkap di sini dan dikembalikan ke client dalam format JSON yang seragam.
 */
const errorHandler = (err, req, res, next) => {
  console.error('[Error Logger]:', err.stack || err.message);

  // Tangani error upload file dari Multer (PRD PROD-3: maks 5 MB)
  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file foto maksimal 5 MB.'
        : err.message;
    return res.status(400).json({
      status: 'fail',
      message,
    });
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Terjadi kesalahan internal pada server.';

  res.status(statusCode).json({
    status: statusCode >= 500 ? 'error' : 'fail',
    statusCode,
    message,
    // Sembunyikan stack trace jika sudah di mode production agar aman
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
