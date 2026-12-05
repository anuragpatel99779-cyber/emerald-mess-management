const express = require('express');
const {
  getSettings,
  updateSettings,
  getStudents,
  toggleStudentStatus,
  getDashboardStats,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/settings', protect, getSettings);
router.put('/settings', protect, authorize('admin'), updateSettings);
router.get('/students', protect, authorize('admin', 'manager'), getStudents);
router.patch('/students/:id/toggle', protect, authorize('admin'), toggleStudentStatus);
router.get('/stats', protect, authorize('admin', 'manager'), getDashboardStats);

module.exports = router;
