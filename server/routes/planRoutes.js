const express = require('express');
const { getPlans, createPlan, subscribePlan } = require('../controllers/planController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', getPlans);
router.post('/', protect, authorize('admin'), createPlan);
router.post('/subscribe', protect, authorize('student'), subscribePlan);

module.exports = router;
