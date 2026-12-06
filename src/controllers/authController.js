const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');

/**
 * Controller Autentikasi Admin Jempol Bakery
 * Mengacu pada PRD: AUTH-1, AUTH-2, AUTH-3
 */

// 1. Login Admin
// POST /api/v1/auth/login
const login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;

    // Cari admin berdasarkan email (jika mengandung '@') atau username tanpa string .or() mentah
    const filterColumn = identifier.includes('@') ? 'email' : 'username';
    const { data: admin, error } = await supabase
      .from('admins')
      .select('*')
      .eq(filterColumn, identifier)
      .single();

    // Jika admin tidak ditemukan (AUTH-2)
    if (error || !admin) {
      return res.status(401).json({
        status: 'fail',
        message: 'Email/Username atau password salah.',
      });
    }

    // Verifikasi password dengan bcrypt (password hash di database)
    const isPasswordValid = await bcrypt.compare(password, admin.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        status: 'fail',
        message: 'Email/Username atau password salah.',
      });
    }

    // Buat JWT Token
    const payload = {
      id: admin.id,
      username: admin.username,
      email: admin.email,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    });

    res.status(200).json({
      status: 'success',
      message: 'Login berhasil.',
      data: {
        token,
        admin: {
          id: admin.id,
          username: admin.username,
          email: admin.email,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// 2. Ambil Profil Admin yang Sedang Login (Verifikasi status token di frontend)
// GET /api/v1/auth/me
const getMe = async (req, res, next) => {
  try {
    // req.admin diisi oleh authenticateAdmin middleware
    const { id } = req.admin;

    const { data: admin, error } = await supabase
      .from('admins')
      .select('id, username, email, created_at')
      .eq('id', id)
      .single();

    if (error || !admin) {
      return res.status(404).json({
        status: 'fail',
        message: 'Data admin tidak ditemukan.',
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        admin,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 3. Logout Admin
// POST /api/v1/auth/logout
const logout = async (req, res) => {
  // Karena JWT bersifat stateless, logout di sisi client cukup dengan menghapus token dari localStorage/cookies.
  // Respon ini memberikan konfirmasi standar ke frontend.
  res.status(200).json({
    status: 'success',
    message: 'Logout berhasil.',
  });
};

module.exports = {
  login,
  getMe,
  logout,
};
