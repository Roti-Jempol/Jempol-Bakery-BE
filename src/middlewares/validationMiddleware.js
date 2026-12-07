/**
 * Middleware pembantu untuk validasi skema Joi.
 * Jika validasi gagal, fungsi ini langsung memotong request dan
 * mengembalikan respon 400 Bad Request dengan pesan yang jelas ke frontend.
 */
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body || {}, {
      abortEarly: false, // Menangkap semua error sekaligus, bukan cuma error pertama
      stripUnknown: true, // Membuang field yang tidak terdaftar di skema demi keamanan
    });

    if (error) {
      const errorDetails = error.details.map((detail) => detail.message);
      return res.status(400).json({
        status: 'fail',
        message: 'Validasi data gagal.',
        errors: errorDetails,
      });
    }

    // Mengganti req.body dengan value yang sudah dibersihkan/dikonversi (sanitized)
    req.body = value;
    next();
  };
};

module.exports = validate;
