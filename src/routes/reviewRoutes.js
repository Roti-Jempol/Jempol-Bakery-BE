const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const validate = require('../middlewares/validationMiddleware');
const { reviewRateLimiter } = require('../middlewares/rateLimiter');
const authenticateAdmin = require('../middlewares/authMiddleware');
const { createReviewSchema } = require('../validations/reviewValidation');

// Endpoint Publik: Pelanggan mengirim ulasan (ULS-1 s/d ULS-4) + Rate Limiter anti-spam
router.post('/', reviewRateLimiter, validate(createReviewSchema), reviewController.createReview);

// Endpoint Terproteksi: Khusus Admin membaca daftar ulasan (RVW-1)
router.get('/', authenticateAdmin, reviewController.getAllReviews);

module.exports = router;
