const Joi = require('joi');

// Daftar kategori resmi yang disepakati dengan Frontend & Data Science
const VALID_CATEGORIES = ['Roti Manis', 'Roti Gurih', 'Roti Tawar', 'manis', 'asin'];

const kategoriField = Joi.string()
  .trim()
  .valid(...VALID_CATEGORIES)
  .messages({
    'string.empty': 'Kategori tidak boleh kosong.',
    'any.only': `Kategori harus salah satu dari: ${VALID_CATEGORIES.join(', ')}.`,
  });

/**
 * Skema validasi untuk menambah produk baru (POST /api/v1/products)
 * Sesuai aturan PRD PROD-4:
 * - Nama tidak boleh kosong
 * - Harga tidak boleh negatif atau berupa huruf
 * - Kategori wajib diisi & sesuai daftar kategori resmi
 */
const createProductSchema = Joi.object({
  nama: Joi.string().trim().min(3).max(150).required().messages({
    'string.empty': 'Nama produk tidak boleh kosong.',
    'string.min': 'Nama produk minimal 3 karakter.',
    'any.required': 'Nama produk wajib diisi.',
  }),
  kategori: kategoriField.required().messages({
    'any.required': 'Kategori produk wajib diisi.',
  }),
  harga: Joi.number().integer().min(0).required().messages({
    'number.base': 'Harga harus berupa angka.',
    'number.min': 'Harga tidak boleh negatif.',
    'any.required': 'Harga produk wajib diisi.',
  }),
  foto_url: Joi.string().uri().allow('', null).messages({
    'string.uri': 'Format URL foto tidak valid.',
  }),
});

/**
 * Skema validasi untuk memperbarui produk (PUT /api/v1/products/:id)
 * Field bersifat opsional karena admin bisa saja hanya mengubah harga atau fotonya saja.
 * Pengecekan minimal 1 field atau 1 file foto dilakukan di controller.
 */
const updateProductSchema = Joi.object({
  nama: Joi.string().trim().min(3).max(150),
  kategori: kategoriField,
  harga: Joi.number().integer().min(0).messages({
    'number.base': 'Harga harus berupa angka.',
    'number.min': 'Harga tidak boleh negatif.',
  }),
  foto_url: Joi.string().uri().allow('', null),
});

module.exports = {
  createProductSchema,
  updateProductSchema,
};
