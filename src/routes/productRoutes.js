const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const validate = require('../middlewares/validationMiddleware');
const uploadProductPhoto = require('../middlewares/uploadMiddleware');
const authenticateAdmin = require('../middlewares/authMiddleware');
const {
  createProductSchema,
  updateProductSchema,
} = require('../validations/productValidation');

// Endpoint Publik (Pelanggan dapat melihat katalog tanpa login)
router.get('/', productController.getAllProducts);
router.get('/:id', productController.getProductById);

// Endpoint Terproteksi Khusus Admin (Wajib menyertakan Header Authorization: Bearer <token>)
// Sesuai PRD Bab 3 & AUTH-3
router.post(
  '/',
  authenticateAdmin,
  uploadProductPhoto.single('foto'),
  validate(createProductSchema),
  productController.createProduct
);

router.put(
  '/:id',
  authenticateAdmin,
  uploadProductPhoto.single('foto'),
  validate(updateProductSchema),
  productController.updateProduct
);

router.delete('/:id', authenticateAdmin, productController.deleteProduct);

module.exports = router;
