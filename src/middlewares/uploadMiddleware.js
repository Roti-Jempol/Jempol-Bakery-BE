const multer = require('multer');

/**
 * Middleware Upload Foto Produk menggunakan Multer.
 * Sesuai ketentuan PRD PROD-3:
 * - Format foto: JPG atau PNG saja
 * - Ukuran maksimal: 5 MB
 * - File yang tidak sesuai ditolak dengan pesan kesalahan yang jelas
 */

// Simpan file sementara di memori buffer sebelum diunggah ke Supabase Storage
const storage = multer.memoryStorage();

// Filter validasi tipe file (MIME type)
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const error = new Error('Format file tidak didukung! Hanya file berformat JPG dan PNG yang diperbolehkan.');
    error.statusCode = 400;
    cb(error, false);
  }
};

const uploadProductPhoto = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // Maksimal 5 MB (sesuai PROD-3)
  },
  fileFilter,
});

module.exports = uploadProductPhoto;
