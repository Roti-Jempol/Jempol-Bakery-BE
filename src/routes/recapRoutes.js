const express = require('express');
const router = express.Router();
const recapController = require('../controllers/recapController');
const authenticateAdmin = require('../middlewares/authMiddleware');

// Seluruh rute rekap wajib diautentikasi sebagai Admin (PRD Bab 3 & REK-1 s/d REK-6)
router.use(authenticateAdmin);

// GET /api/v1/recap - Daftar rekap per hari dengan filter bulan (?month=YYYY-MM atau ?month=all)
router.get('/', recapController.getRecapSummary);

// GET /api/v1/recap/:date - Detail rekap satu hari (kartu summary, pendapatan per jalur, roti terjual, detail transaksi)
router.get('/:date', recapController.getDailyDetailRecap);

module.exports = router;
