const Joi = require('joi');

/**
 * Validasi untuk Pesan Chatbot AI
 * Mengacu pada PRD Bab 6.2:
 * - CHAT-4: Pesan kosong ditolak
 * - CHAT-7: Pembatasan panjang pesan per pengguna
 */
const messageField = Joi.string().trim().min(1).max(500).messages({
  'string.base': 'Pesan chat harus berupa teks.',
  'string.empty': 'Pesan chat tidak boleh kosong.',
  'string.min': 'Pesan chat minimal 1 karakter.',
  'string.max': 'Pesan chat maksimal 500 karakter.',
});

const chatMessageSchema = Joi.object({
  message: messageField,
  pesan: messageField,
})
  .or('message', 'pesan')
  .required()
  .messages({
    'object.missing': 'Pesan chat (message) wajib diisi.',
  });

module.exports = {
  chatMessageSchema,
};
