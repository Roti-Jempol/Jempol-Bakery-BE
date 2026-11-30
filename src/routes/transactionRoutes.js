const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transactionController');
const validate = require('../middlewares/validationMiddleware');
const authenticateAdmin = require('../middlewares/authMiddleware');
const {
  createTransactionSchema,
  updateTransactionSchema,
} = require('../validations/transactionValidation');

// Seluruh rute transaksi wajib diautentikasi sebagai Admin (PRD Bab 3 & AUTH-3)
router.use(authenticateAdmin);

// POST /api/v1/transactions - Catat transaksi baru
router.post('/', validate(createTransactionSchema), transactionController.createTransaction);

// GET /api/v1/transactions - Ambil daftar transaksi (filter tanggal/jalur/bulan)
router.get('/', transactionController.getAllTransactions);

// GET /api/v1/transactions/:id - Ambil detail satu transaksi
router.get('/:id', transactionController.getTransactionById);

// PUT /api/v1/transactions/:id - Ubah transaksi
router.put('/:id', validate(updateTransactionSchema), transactionController.updateTransaction);

// DELETE /api/v1/transactions/:id - Hapus transaksi
router.delete('/:id', transactionController.deleteTransaction);

module.exports = router;
