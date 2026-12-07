const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const validate = require('../middlewares/validationMiddleware');
const { loginRateLimiter } = require('../middlewares/rateLimiter');
const authenticateAdmin = require('../middlewares/authMiddleware');
const { loginSchema } = require('../validations/authValidation');

// Endpoint Publik: Login + Rate Limiter anti brute-force & DDoS
router.post('/login', loginRateLimiter, validate(loginSchema), authController.login);

// Endpoint Terproteksi: Cek profil admin saat ini & logout
router.get('/me', authenticateAdmin, authController.getMe);
router.post('/logout', authController.logout);

module.exports = router;
