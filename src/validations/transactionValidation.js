const Joi = require('joi');

/**
 * Validasi untuk Pencatatan Transaksi Penjualan
 * Mengacu pada PRD Bab 6.6:
 * - TRX-2: Bisa berisi lebih dari satu item roti
 * - TRX-3: Pilihan jalur 'toko', 'mobil', 'online'
 * - TRX-4: Menolak jumlah kosong, nol, negatif, atau berisi huruf
 */

const itemSchema = Joi.object({
  produk_id: Joi.string().trim().min(1).max(50).required().messages({
    'string.empty': 'ID produk tidak boleh kosong.',
    'any.required': 'ID produk wajib diisi.',
  }),
  jumlah: Joi.number().integer().min(1).required().messages({
    'number.base': 'Jumlah roti harus berupa angka.',
    'number.min': 'Jumlah roti minimal 1 buah (tidak boleh nol atau negatif).',
    'any.required': 'Jumlah roti wajib diisi.',
  }),
});

const createTransactionSchema = Joi.object({
  jalur: Joi.string().valid('toko', 'mobil', 'online').required().messages({
    'any.only': "Jalur penjualan hanya boleh salah satu dari: 'toko', 'mobil', atau 'online'.",
    'any.required': 'Jalur penjualan wajib dipilih.',
  }),
  tanggal: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Format tanggal harus YYYY-MM-DD.',
    }),
  items: Joi.array().items(itemSchema).min(1).required().messages({
    'array.min': 'Transaksi minimal harus memiliki 1 jenis roti.',
    'any.required': 'Daftar item roti wajib diisi.',
  }),
});

const updateTransactionSchema = Joi.object({
  jalur: Joi.string().valid('toko', 'mobil', 'online'),
  tanggal: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
  items: Joi.array().items(itemSchema).min(1),
}).min(1).messages({
  'object.min': 'Setidaknya harus ada satu data transaksi yang diperbarui.',
});

module.exports = {
  createTransactionSchema,
  updateTransactionSchema,
};
