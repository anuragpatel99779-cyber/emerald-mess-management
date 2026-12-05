const express = require('express');
const {
  generateBills,
  getMyBills,
  getAllBills,
  updateBillPayment,
} = require('../controllers/billController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/generate', protect, authorize('admin'), generateBills);
router.get('/my', protect, authorize('student'), getMyBills);
router.get('/', protect, authorize('admin'), getAllBills);
router.patch('/:id/pay', protect, authorize('student', 'admin'), updateBillPayment);

module.exports = router;
