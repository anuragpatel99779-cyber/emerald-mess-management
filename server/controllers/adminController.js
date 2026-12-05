const User = require('../models/User');
const MealSubscription = require('../models/MealSubscription');
const HolidayRequest = require('../models/HolidayRequest');
const MealOff = require('../models/MealOff');
const MealFeedback = require('../models/MealFeedback');
const MonthlyBill = require('../models/MonthlyBill');
const MessSettings = require('../models/MessSettings');
const { getIndiaDateString, computeFoodCountsForDate } = require('../services/rebateService');

async function getSettings(_req, res) {
  const settingsDoc = await MessSettings.findOne({ key: 'default' });
  const s = settingsDoc
    ? settingsDoc.toJSON()
    : { cutoff_hours: 24, min_rebate_days: 2, auto_approve_holidays: false, mess_name: 'Emerald Hostel Mess' };

  res.json({
    settings: {
      ...s,
      auto_approve_holidays: s.auto_approve_holidays ? 'true' : 'false',
    },
  });
}

async function updateSettings(req, res) {
  const cutoffHours = req.body.cutoffHours ?? req.body.cutoff_hours;
  const minRebateDays = req.body.minRebateDays ?? req.body.min_rebate_days;
  const autoApproveRaw = req.body.autoApproveHolidays ?? req.body.auto_approve_holidays;
  const messName = req.body.messName ?? req.body.mess_name;

  const autoApproveBool =
    autoApproveRaw === true || autoApproveRaw === 'true' || autoApproveRaw === 1 || autoApproveRaw === '1';

  const update = {};
  if (cutoffHours != null) update.cutoff_hours = Number(cutoffHours);
  if (minRebateDays != null) update.min_rebate_days = Number(minRebateDays);
  if (autoApproveRaw != null) update.auto_approve_holidays = autoApproveBool;
  if (messName) update.mess_name = messName;

  const updated = await MessSettings.findOneAndUpdate(
    { key: 'default' },
    { $set: update },
    { upsert: true, new: true }
  );

  const s = updated.toJSON();
  res.json({
    message: 'Mess settings updated',
    settings: {
      ...s,
      auto_approve_holidays: s.auto_approve_holidays ? 'true' : 'false',
    },
  });
}

async function getStudents(_req, res) {
  const studentDocs = await User.find({ role: 'student' }).select('-password_hash').sort({ name: 1 });
  const activeSubs = await MealSubscription.find({ status: 'active' }).populate('plan_id');

  const subByUser = new Map();
  for (const sub of activeSubs) {
    if (sub.plan_id) {
      subByUser.set(String(sub.user_id), sub.plan_id);
    }
  }

  const students = studentDocs.map((doc) => {
    const u = doc.toJSON();
    const plan = subByUser.get(u.id);
    return {
      ...u,
      plan_name: plan ? plan.name : null,
      monthly_base_fee: plan ? plan.monthly_base_fee : null,
    };
  });

  res.json({ students });
}

async function toggleStudentStatus(req, res) {
  const student = await User.findOne({ _id: req.params.id, role: 'student' });
  if (!student) {
    return res.status(404).json({ message: 'Student not found' });
  }
  student.is_active = !student.is_active;
  await student.save();
  res.json({
    message: `Student ${student.is_active ? 'activated' : 'deactivated'}`,
    isActive: student.is_active,
  });
}

async function getDashboardStats(req, res) {
  const targetDate = req.query.date || getIndiaDateString(0);

  const totalActiveStudents = await User.countDocuments({ role: 'student', is_active: true });

  const holidayUserIds = await HolidayRequest.distinct('user_id', {
    status: 'approved',
    start_date: { $lte: targetDate },
    end_date: { $gte: targetDate },
  });
  const onHolidayToday = holidayUserIds.length;

  const pendingHolidays = await HolidayRequest.countDocuments({ status: 'pending' });

  const ratingAgg = await MealFeedback.aggregate([
    { $group: { _id: null, avg_rating: { $avg: '$rating' } } },
  ]);
  const avgRating = ratingAgg[0] ? Math.round(ratingAgg[0].avg_rating * 10) / 10 : 0;

  const billAgg = await MonthlyBill.aggregate([
    {
      $group: {
        _id: null,
        total_collected: {
          $sum: { $cond: [{ $eq: ['$payment_status', 'paid'] }, '$final_amount', 0] },
        },
        total_pending: {
          $sum: { $cond: [{ $ne: ['$payment_status', 'paid'] }, '$final_amount', 0] },
        },
        total_rebates: { $sum: '$rebate_deduction' },
      },
    },
  ]);

  const billing = billAgg[0]
    ? {
        total_collected: billAgg[0].total_collected,
        total_pending: billAgg[0].total_pending,
        total_rebates: billAgg[0].total_rebates,
      }
    : { total_collected: 0, total_pending: 0, total_rebates: 0 };

  res.json({
    date: targetDate,
    headcount: {
      total_students: totalActiveStudents,
      on_holiday: onHolidayToday,
      expected_diners: Math.max(0, totalActiveStudents - onHolidayToday),
    },
    pending_holidays: pendingHolidays,
    avg_rating: avgRating,
    billing,
  });
}

/**
 * Admin-only endpoint: computes Lunch & Dinner food preparation counts
 * for Today and Tomorrow using India time (Asia/Kolkata).
 */
async function getFoodCount(_req, res) {
  const todayDate = getIndiaDateString(0);
  const tomorrowDate = getIndiaDateString(1);

  const [students, activeSubs, mealOffs, approvedHolidays] = await Promise.all([
    User.find({ role: 'student', is_active: true })
      .select('name email roll_number room_number is_active')
      .lean(),
    MealSubscription.find({ status: 'active' })
      .sort({ created_at: -1 })
      .populate('plan_id')
      .lean(),
    MealOff.find({ date: { $in: [todayDate, tomorrowDate] }, status: 'off' }).lean(),
    HolidayRequest.find({
      status: 'approved',
      start_date: { $lte: tomorrowDate },
      end_date: { $gte: todayDate },
    }).lean(),
  ]);

  // Keep latest active subscription plan per student
  const subscriptionsByUserId = new Map();
  for (const sub of activeSubs) {
    const uid = String(sub.user_id);
    if (!subscriptionsByUserId.has(uid) && sub.plan_id) {
      subscriptionsByUserId.set(uid, sub.plan_id);
    }
  }

  const today = computeFoodCountsForDate({
    students,
    subscriptionsByUserId,
    mealOffs,
    approvedHolidays,
    targetDate: todayDate,
  });

  const tomorrow = computeFoodCountsForDate({
    students,
    subscriptionsByUserId,
    mealOffs,
    approvedHolidays,
    targetDate: tomorrowDate,
  });

  res.json({
    timezone: 'Asia/Kolkata',
    generated_at: new Date().toISOString(),
    today,
    tomorrow,
  });
}

module.exports = {
  getSettings,
  updateSettings,
  getStudents,
  toggleStudentStatus,
  getDashboardStats,
  getFoodCount,
};
