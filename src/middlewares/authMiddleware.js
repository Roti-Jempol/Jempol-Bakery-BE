const jwt = require('jsonwebtoken');

/**
 * Middleware untuk memverifikasi token JWT Admin.
 * Sesuai PRD AUTH-3: Akses ke rute admin tanpa login wajib ditolak (401 Unauthorized).
 */
const authenticateAdmin = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // 1. Cek apakah ada header Authorization dengan format 'Bearer <token>'
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        status: 'fail',
        message: 'Akses ditolak. Anda belum login atau token autentikasi tidak ditemukan.',
      });
    }

    const token = authHeader.split(' ')[1];

    // 2. Verifikasi token menggunakan JWT_SECRET
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Simpan data admin yang ter-decode ke req.admin agar bisa diakses di controller berikutnya
    req.admin = decoded;

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'fail',
        message: 'Sesi Anda telah kedaluwarsa. Silakan login kembali.',
      });
    }

    return res.status(401).json({
      status: 'fail',
      message: 'Token tidak valid. Akses ditolak.',
    });
  }
};

module.exports = authenticateAdmin;
