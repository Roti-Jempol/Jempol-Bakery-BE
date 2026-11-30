const express = require('express');
const router = express.Router();
const faqController = require('../controllers/faqController');

// Endpoint Publik: Daftar FAQ untuk accordion website (FAQ-1)
router.get('/', faqController.getAllFaq);

module.exports = router;
