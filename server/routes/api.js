const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const auth = require('../controllers/authController');
const plans = require('../controllers/planController');
const holidays = require('../controllers/holidayController');
const menu = require('../controllers/menuController');
const bills = require('../controllers/billController');
const admin = require('../controllers/adminController');
const mealOffs = require('../controllers/mealOffController');
const payments = require('../controllers/paymentController');

const router = express.Router();

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Health
router.get('/health', (_req, res) => res.json({ ok: true, service: 'mess-management-api', db: 'mongodb' }));

// Auth
router.post('/auth/register', asyncHandler(auth.register));
router.post('/auth/login', asyncHandler(auth.login));
router.get('/auth/me', protect, asyncHandler(auth.me));

// Meal Plans & Subscriptions
router.get('/plans', asyncHandler(plans.getPlans));
router.post('/plans', protect, authorize('admin'), asyncHandler(plans.createPlan));
router.post('/subscriptions', protect, authorize('student'), asyncHandler(plans.subscribePlan));
router.post('/plans/subscribe', protect, authorize('student'), asyncHandler(plans.subscribePlan));

// Student Holidays / Leave
router.post('/holidays', protect, authorize('student'), asyncHandler(holidays.createHoliday));
router.get('/holidays/my', protect, authorize('student'), asyncHandler(holidays.getMyHolidays));
router.patch('/holidays/:id/cancel', protect, authorize('student'), asyncHandler(holidays.cancelHoliday));
router.get('/holidays', protect, authorize('manager', 'admin'), asyncHandler(holidays.getAllHolidays));
router.patch('/holidays/:id/status', protect, authorize('manager', 'admin'), asyncHandler(holidays.updateHolidayStatus));

// Student Single-Meal "Today Off"
router.get('/meal-offs/my', protect, authorize('student'), asyncHandler(mealOffs.getMyMealOffs));
router.post('/meal-offs', protect, authorize('student'), asyncHandler(mealOffs.markMealOff));
router.patch('/meal-offs/:id/undo', protect, authorize('student'), asyncHandler(mealOffs.undoMealOff));

// Weekly Menu & Meal Feedback
router.get('/menu', protect, asyncHandler(menu.getMenu));
router.put('/menu', protect, authorize('manager', 'admin'), asyncHandler(menu.updateMenuItem));
router.post('/feedback', protect, authorize('student'), asyncHandler(menu.submitFeedback));
router.post('/menu/feedback', protect, authorize('student'), asyncHandler(menu.submitFeedback));
router.get('/feedback/summary', protect, authorize('manager', 'admin'), asyncHandler(menu.getFeedbackSummary));
router.get('/menu/feedback/summary', protect, authorize('manager', 'admin'), asyncHandler(menu.getFeedbackSummary));

// Billing & Payments
router.post('/bills/generate', protect, authorize('admin'), asyncHandler(bills.generateBills));
router.get('/bills/my', protect, authorize('student'), asyncHandler(bills.getMyBills));
router.get('/bills', protect, authorize('admin'), asyncHandler(bills.getAllBills));
router.patch('/bills/:id/pay', protect, authorize('student', 'admin'), asyncHandler(bills.updateBillPayment));
router.post('/bills/:id/razorpay/order', protect, authorize('student'), asyncHandler(payments.createRazorpayOrder));
router.post('/bills/:id/razorpay/verify', protect, authorize('student'), asyncHandler(payments.verifyRazorpayPayment));
router.post('/bills/:id/razorpay/failed', protect, authorize('student'), asyncHandler(payments.recordRazorpayFailure));

// Admin & Manager Settings / Stats
router.get('/settings', protect, asyncHandler(admin.getSettings));
router.get('/admin/settings', protect, asyncHandler(admin.getSettings));
router.put('/settings', protect, authorize('admin'), asyncHandler(admin.updateSettings));
router.put('/admin/settings', protect, authorize('admin'), asyncHandler(admin.updateSettings));
router.get('/students', protect, authorize('admin', 'manager'), asyncHandler(admin.getStudents));
router.get('/admin/students', protect, authorize('admin', 'manager'), asyncHandler(admin.getStudents));
router.patch('/students/:id/toggle', protect, authorize('admin'), asyncHandler(admin.toggleStudentStatus));
router.patch('/admin/students/:id/toggle', protect, authorize('admin'), asyncHandler(admin.toggleStudentStatus));
router.get('/dashboard/stats', protect, authorize('admin', 'manager'), asyncHandler(admin.getDashboardStats));
router.get('/admin/dashboard', protect, authorize('admin', 'manager'), asyncHandler(admin.getDashboardStats));
router.get('/admin/food-count', protect, authorize('admin'), asyncHandler(admin.getFoodCount));

module.exports = router;
