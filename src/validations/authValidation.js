const Joi = require('joi');

/**
 * Validasi untuk endpoint Login Admin (POST /api/v1/auth/login)
 * Sesuai PRD AUTH-2:
 * - Menolak kolom kosong
 * - Menolak kredensial yang tidak memenuhi format
 */
const loginSchema = Joi.object({
  identifier: Joi.string().trim().required().messages({
    'string.empty': 'Username atau Email tidak boleh kosong.',
    'any.required': 'Username atau Email wajib diisi.',
  }),
  password: Joi.string().required().messages({
    'string.empty': 'Password tidak boleh kosong.',
    'any.required': 'Password wajib diisi.',
  }),
});

module.exports = {
  loginSchema,
};
