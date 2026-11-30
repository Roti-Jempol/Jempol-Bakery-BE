const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const apiRoutes = require('./routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// 1. Middleware Global
// Mengizinkan CORS agar frontend React di domain lain (misal localhost:3000 / Vercel) bisa memanggil API
app.use(cors());

// Membaca body request dengan format JSON (misal saat frontend mengirim JSON lewat axios/fetch)
app.use(express.json());

// Membaca data form encoded
app.use(express.urlencoded({ extended: true }));

// Menampilkan log setiap request di terminal (berguna saat development)
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 2. Root Endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Backend Jempol Bakery API v1 is running!',
  });
});

// 3. Daftarkan Semua Rute API Utama dengan Prefiks /api/v1 (Sesuai Asumsi PRD Bab 5)
app.use('/api/v1', apiRoutes);

// 4. Penanganan Rute Tidak Ditemukan / 404 (Sesuai PRD ERR-1)
app.use((req, res, next) => {
  res.status(404).json({
    status: 'fail',
    message: `Rute '${req.originalUrl}' tidak ditemukan di server ini.`,
  });
});

// 5. Global Error Handling Middleware (Menangkap error dari seluruh controller/middleware)
app.use(errorHandler);

module.exports = app;
