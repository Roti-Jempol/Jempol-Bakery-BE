const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const productRoutes = require('./productRoutes');
const transactionRoutes = require('./transactionRoutes');
const recapRoutes = require('./recapRoutes');
const reviewRoutes = require('./reviewRoutes');
const faqRoutes = require('./faqRoutes');
const chatRoutes = require('./chatRoutes');

/**
 * Route Health Check
 * GET /api/v1/health
 */
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'API Jempol Bakery aktif dan berjalan normal.',
    timestamp: new Date().toISOString(),
  });
});

// Pendaftaran Rute Seluruh Modul Jempol Bakery:
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/transactions', transactionRoutes);
router.use('/recap', recapRoutes);
router.use('/reviews', reviewRoutes);
router.use('/faq', faqRoutes);
router.use('/chat', chatRoutes);

module.exports = router;
