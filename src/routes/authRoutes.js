const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const validate = require('../middlewares/validationMiddleware');
const authenticateAdmin = require('../middlewares/authMiddleware');
const { loginSchema } = require('../validations/authValidation');

// Endpoint Publik: Login
router.post('/login', validate(loginSchema), authController.login);

// Endpoint Terproteksi: Cek profil admin saat ini & logout
router.get('/me', authenticateAdmin, authController.getMe);
router.post('/logout', authController.logout);

module.exports = router;
