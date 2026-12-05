const express = require('express');
const {
  createHoliday,
  getMyHolidays,
  cancelHoliday,
  getAllHolidays,
  updateHolidayStatus,
} = require('../controllers/holidayController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', protect, authorize('student'), createHoliday);
router.get('/my', protect, authorize('student'), getMyHolidays);
router.patch('/:id/cancel', protect, authorize('student'), cancelHoliday);

router.get('/', protect, authorize('manager', 'admin'), getAllHolidays);
router.patch('/:id/status', protect, authorize('manager', 'admin'), updateHolidayStatus);

module.exports = router;
