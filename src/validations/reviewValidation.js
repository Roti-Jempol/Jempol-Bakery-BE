const Joi = require('joi');

/**
 * Validasi untuk Pengiriman Ulasan Pelanggan
 * Mengacu pada PRD Bab 6.4:
 * - ULS-2: Menolak ulasan kosong
 * - ULS-3: Nama dan Email bersifat opsional; jika email diisi, formatnya divalidasi
 * - ULS-4: Rating bintang 1 sampai 5
 */
const createReviewSchema = Joi.object({
  nama: Joi.string().trim().max(100).allow('', null).messages({
    'string.max': 'Nama pengirim maksimal 100 karakter.',
  }),
  email: Joi.string().trim().email().allow('', null).messages({
    'string.email': 'Format email tidak valid.',
  }),
  rating: Joi.number().integer().min(1).max(5).required().messages({
    'number.base': 'Rating harus berupa angka.',
    'number.min': 'Rating bintang minimal 1.',
    'number.max': 'Rating bintang maksimal 5.',
    'any.required': 'Rating bintang wajib dipilih (1-5).',
  }),
  isi_ulasan: Joi.string().trim().min(3).max(1000).required().messages({
    'string.empty': 'Isi ulasan tidak boleh kosong.',
    'string.min': 'Isi ulasan minimal 3 karakter.',
    'string.max': 'Isi ulasan maksimal 1000 karakter.',
    'any.required': 'Isi ulasan wajib diisi.',
  }),
});

module.exports = {
  createReviewSchema,
};
