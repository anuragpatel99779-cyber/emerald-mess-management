const express = require('express');
const {
  getMenu,
  updateMenuItem,
  submitFeedback,
  getFeedbackSummary,
} = require('../controllers/menuController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, getMenu);
router.put('/', protect, authorize('manager', 'admin'), updateMenuItem);
router.post('/feedback', protect, authorize('student'), submitFeedback);
router.get('/feedback/summary', protect, getFeedbackSummary);

module.exports = router;
