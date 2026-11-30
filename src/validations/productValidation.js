const Joi = require('joi');

/**
 * Skema validasi untuk menambah produk baru (POST /api/v1/products)
 * Sesuai aturan PRD PROD-4:
 * - Nama tidak boleh kosong
 * - Harga tidak boleh negatif atau berupa huruf
 * - Kategori wajib diisi
 */
const createProductSchema = Joi.object({
  nama: Joi.string().trim().min(3).max(150).required().messages({
    'string.empty': 'Nama produk tidak boleh kosong.',
    'string.min': 'Nama produk minimal 3 karakter.',
    'any.required': 'Nama produk wajib diisi.',
  }),
  kategori: Joi.string().trim().min(3).max(50).required().messages({
    'string.empty': 'Kategori tidak boleh kosong.',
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
 * Field bersifat opsional karena admin bisa saja hanya mengubah harganya saja.
 */
const updateProductSchema = Joi.object({
  nama: Joi.string().trim().min(3).max(150),
  kategori: Joi.string().trim().min(3).max(50),
  harga: Joi.number().integer().min(0).messages({
    'number.base': 'Harga harus berupa angka.',
    'number.min': 'Harga tidak boleh negatif.',
  }),
  foto_url: Joi.string().uri().allow('', null),
}).min(1).messages({
  'object.min': 'Setidaknya harus ada satu kolom yang diperbarui.',
});

module.exports = {
  createProductSchema,
  updateProductSchema,
};
