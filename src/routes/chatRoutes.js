const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const validate = require('../middlewares/validationMiddleware');
const { chatRateLimiter } = require('../middlewares/rateLimiter');
const authenticateAdmin = require('../middlewares/authMiddleware');
const { chatMessageSchema } = require('../validations/chatValidation');

// Endpoint Publik: Widget Chatbot di website (CHAT-1 s/d CHAT-8)
// Dilengkapi Rate Limiter & Validasi Pesan
router.post(
  '/',
  chatRateLimiter,
  validate(chatMessageSchema),
  chatController.handleChat
);

// Endpoint Publik: Cek status koneksi ke layanan Python AI Chatbot
router.get('/health', chatController.checkHealth);

// Endpoint Admin: Riwayat inferensi chat untuk evaluasi model AI (PRD Bab 8 & 10)
router.get('/history', authenticateAdmin, chatController.getChatHistory);

module.exports = router;
