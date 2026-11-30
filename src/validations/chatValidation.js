const Joi = require('joi');

/**
 * Validasi untuk Pesan Chatbot AI
 * Mengacu pada PRD Bab 6.2:
 * - CHAT-4: Pesan kosong ditolak
 * - CHAT-7: Pembatasan panjang pesan per pengguna
 */
const chatMessageSchema = Joi.object({
  pesan: Joi.string().trim().min(1).max(500).required().messages({
    'string.empty': 'Pesan chat tidak boleh kosong.',
    'string.min': 'Pesan chat minimal 1 karakter.',
    'string.max': 'Pesan chat maksimal 500 karakter.',
    'any.required': 'Pesan chat wajib diisi.',
  }),
});

module.exports = {
  chatMessageSchema,
};
