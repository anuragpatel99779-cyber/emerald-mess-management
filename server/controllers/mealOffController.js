const MealOff = require('../models/MealOff');
const HolidayRequest = require('../models/HolidayRequest');
const { getActiveSubscription } = require('./authController');
const {
  getLocalDateString,
  checkMealOffWindow,
  calculateSingleMealRebate,
} = require('../services/rebateService');

async function getMyMealOffs(req, res) {
  const todayStr = getLocalDateString();
  const offs = await MealOff.find({ user_id: req.user.id, date: todayStr, status: 'off' });

  const approvedHolidayToday = await HolidayRequest.findOne({
    user_id: req.user.id,
    status: 'approved',
    start_date: { $lte: todayStr },
    end_date: { $gte: todayStr },
  });

  const sub = await getActiveSubscription(req.user.id);
  const mealRebateAmount = calculateSingleMealRebate(sub ? sub.daily_rebate_rate : 0);

  res.json({
    date: todayStr,
    mealOffs: offs.map((o) => o.toJSON()),
    mealRebateAmount,
    onApprovedHolidayToday: Boolean(approvedHolidayToday),
    windows: {
      lunch: checkMealOffWindow('lunch'),
      dinner: checkMealOffWindow('dinner'),
    },
  });
}

async function markMealOff(req, res) {
  const mealType = req.body.mealType || req.body.meal_type;
  if (!['lunch', 'dinner'].includes(mealType)) {
    return res.status(400).json({ message: 'meal_type must be lunch or dinner' });
  }

  const windowCheck = checkMealOffWindow(mealType);
  if (!windowCheck.allowed) {
    return res.status(400).json({ message: windowCheck.reason });
  }

  const todayStr = getLocalDateString();
  const approvedHolidayToday = await HolidayRequest.findOne({
    user_id: req.user.id,
    status: 'approved',
    start_date: { $lte: todayStr },
    end_date: { $gte: todayStr },
  });
  if (approvedHolidayToday) {
    return res.status(409).json({
      message: `Today (${todayStr}) is already covered by your approved holiday leave.`,
    });
  }

  const sub = await getActiveSubscription(req.user.id);
  const rebateAmount = calculateSingleMealRebate(sub ? sub.daily_rebate_rate : 0);

  const mealOff = await MealOff.findOneAndUpdate(
    { user_id: req.user.id, date: todayStr, meal_type: mealType },
    { $set: { status: 'off', rebate_amount: rebateAmount } },
    { upsert: true, new: true }
  );

  res.status(201).json({
    message: `Marked today's ${mealType} off (₹${rebateAmount} rebate).`,
    mealOff: mealOff.toJSON(),
  });
}

async function undoMealOff(req, res) {
  const mealOff = await MealOff.findOne({ _id: req.params.id, user_id: req.user.id });
  if (!mealOff) {
    return res.status(404).json({ message: 'Meal off record not found' });
  }
  if (mealOff.status !== 'off') {
    return res.status(400).json({ message: 'Meal off is already undone' });
  }

  const todayStr = getLocalDateString();
  if (mealOff.date !== todayStr) {
    return res.status(400).json({ message: 'Cannot undo a past day meal off' });
  }

  const windowCheck = checkMealOffWindow(mealOff.meal_type);
  if (!windowCheck.allowed) {
    return res.status(400).json({ message: `Cannot undo: ${windowCheck.reason}` });
  }

  mealOff.status = 'undone';
  mealOff.rebate_amount = 0;
  await mealOff.save();

  res.json({
    message: `Restored today's ${mealOff.meal_type}.`,
    mealOff: mealOff.toJSON(),
  });
}

module.exports = { getMyMealOffs, markMealOff, undoMealOff };
