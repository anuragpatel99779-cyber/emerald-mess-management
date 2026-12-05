const HolidayRequest = require('../models/HolidayRequest');
const MessSettings = require('../models/MessSettings');
const { getActiveSubscription } = require('./authController');
const { validateHolidayRequest } = require('../services/rebateService');

async function createHoliday(req, res) {
  const startDate = req.body.startDate || req.body.start_date;
  const endDate = req.body.endDate || req.body.end_date;
  const { reason } = req.body;

  const settings = (await MessSettings.findOne({ key: 'default' })) || {
    cutoff_hours: 24,
    min_rebate_days: 2,
    auto_approve_holidays: false,
  };

  const validation = validateHolidayRequest({
    startDate,
    endDate,
    cutoffHours: settings.cutoff_hours,
    minRebateDays: settings.min_rebate_days,
  });

  if (!validation.valid) {
    return res.status(400).json({ message: validation.error });
  }

  const overlap = await HolidayRequest.findOne({
    user_id: req.user.id,
    status: { $in: ['pending', 'approved'] },
    start_date: { $lte: endDate },
    end_date: { $gte: startDate },
  });

  if (overlap) {
    return res.status(409).json({
      message: `Overlaps with an existing ${overlap.status} holiday (${overlap.start_date} to ${overlap.end_date}).`,
    });
  }

  const sub = await getActiveSubscription(req.user.id);
  const dailyRate = sub ? sub.daily_rebate_rate : 0;
  const rebateAmount = validation.totalDays * dailyRate;
  const initialStatus = settings.auto_approve_holidays ? 'approved' : 'pending';

  const holiday = await HolidayRequest.create({
    user_id: req.user.id,
    start_date: startDate,
    end_date: endDate,
    total_days: validation.totalDays,
    reason: (reason || '').trim(),
    status: initialStatus,
    rebate_amount: rebateAmount,
  });

  res.status(201).json({
    message:
      initialStatus === 'approved'
        ? 'Holiday auto-approved and rebate scheduled.'
        : 'Holiday request submitted for Mess Manager approval.',
    holiday: holiday.toJSON(),
  });
}

async function getMyHolidays(req, res) {
  const holidays = await HolidayRequest.find({ user_id: req.user.id }).sort({
    start_date: -1,
    created_at: -1,
  });
  const settingsDoc = await MessSettings.findOne({ key: 'default' });
  const rules = settingsDoc
    ? {
        cutoff_hours: settingsDoc.cutoff_hours,
        min_rebate_days: settingsDoc.min_rebate_days,
        auto_approve_holidays: settingsDoc.auto_approve_holidays,
      }
    : { cutoff_hours: 24, min_rebate_days: 2, auto_approve_holidays: false };

  res.json({
    holidays: holidays.map((h) => h.toJSON()),
    settings: rules,
    rules,
  });
}

async function cancelHoliday(req, res) {
  const holiday = await HolidayRequest.findOne({ _id: req.params.id, user_id: req.user.id });

  if (!holiday) {
    return res.status(404).json({ message: 'Holiday request not found' });
  }
  if (!['pending', 'approved'].includes(holiday.status)) {
    return res.status(400).json({ message: `Cannot cancel a ${holiday.status} holiday` });
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  if (holiday.start_date <= todayStr) {
    return res.status(400).json({ message: 'Cannot cancel a holiday that has already started or passed' });
  }

  holiday.status = 'cancelled';
  await holiday.save();
  res.json({ message: 'Holiday request cancelled' });
}

async function getAllHolidays(req, res) {
  const { status } = req.query;
  const filter = {};
  if (status && status !== 'all') {
    filter.status = status;
  }

  const rows = await HolidayRequest.find(filter)
    .populate('user_id', 'name roll_number room_number email')
    .sort({ created_at: -1 });

  const holidays = rows.map((doc) => {
    const obj = doc.toJSON();
    const u = doc.user_id || {};
    return {
      ...obj,
      user_id: u._id ? String(u._id) : obj.user_id,
      student_name: u.name || 'Unknown',
      roll_number: u.roll_number || null,
      room_number: u.room_number || null,
      email: u.email || null,
    };
  });

  res.json({ holidays });
}

async function updateHolidayStatus(req, res) {
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be approved or rejected' });
  }

  const holiday = await HolidayRequest.findById(req.params.id);
  if (!holiday) {
    return res.status(404).json({ message: 'Holiday request not found' });
  }

  holiday.status = status;
  holiday.reviewed_by = req.user.id;
  await holiday.save();

  res.json({ message: `Holiday ${status}`, holiday: holiday.toJSON() });
}

module.exports = {
  createHoliday,
  getMyHolidays,
  cancelHoliday,
  getAllHolidays,
  updateHolidayStatus,
};
