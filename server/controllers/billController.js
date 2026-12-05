const User = require('../models/User');
const MealSubscription = require('../models/MealSubscription');
const HolidayRequest = require('../models/HolidayRequest');
const MealOff = require('../models/MealOff');
const MonthlyBill = require('../models/MonthlyBill');
const { getActiveSubscription } = require('./authController');
const { countHolidayDaysInMonth, computeMonthlyBill } = require('../services/rebateService');
const { buildReceiptNumber } = require('../services/paymentService');

async function sumMealOffRebateForMonth(userId, billingMonth) {
  const offs = await MealOff.find({
    user_id: userId,
    status: 'off',
    date: { $regex: `^${billingMonth}-` },
  }).lean();
  return offs.reduce((sum, o) => sum + Number(o.rebate_amount || 0), 0);
}

async function generateBills(req, res) {
  const billingMonth = req.body.billingMonth || req.body.billing_month;
  if (!/^\d{4}-\d{2}$/.test(String(billingMonth || ''))) {
    return res.status(400).json({ message: 'billingMonth must be in YYYY-MM format' });
  }

  const activeStudents = await User.find({ role: 'student', is_active: true });
  let generatedCount = 0;

  for (const student of activeStudents) {
    const sub = await MealSubscription.findOne({ user_id: student._id, status: 'active' })
      .sort({ created_at: -1 })
      .populate('plan_id');

    if (!sub || !sub.plan_id) continue;

    const holidays = await HolidayRequest.find({ user_id: student._id, status: 'approved' }).lean();
    const holidayDays = countHolidayDaysInMonth(holidays, billingMonth);
    const mealOffRebate = await sumMealOffRebateForMonth(student._id, billingMonth);

    const calc = computeMonthlyBill({
      baseAmount: sub.plan_id.monthly_base_fee,
      dailyRebateRate: sub.plan_id.daily_rebate_rate,
      holidayDays,
      mealOffRebate,
    });

    const existingBill = await MonthlyBill.findOne({ user_id: student._id, billing_month: billingMonth });
    if (existingBill && existingBill.payment_status === 'paid') {
      continue;
    }

    await MonthlyBill.findOneAndUpdate(
      { user_id: student._id, billing_month: billingMonth },
      {
        $set: {
          plan_name: sub.plan_id.name,
          base_amount: calc.baseAmount,
          holiday_days: calc.holidayDays,
          rebate_deduction: calc.rebateDeduction,
          extra_charges: 0,
          final_amount: calc.finalAmount,
        },
      },
      { upsert: true, new: true }
    );
    generatedCount++;
  }

  res.json({ message: `Generated/updated bills for ${generatedCount} active students for ${billingMonth}` });
}

async function getMyBills(req, res) {
  const billDocs = await MonthlyBill.find({ user_id: req.user.id }).sort({ billing_month: -1 });
  const bills = billDocs.map((doc) => {
    const obj = doc.toJSON();
    return { ...obj, payment_reference: obj.payment_ref };
  });

  const currentMonth = new Date().toISOString().slice(0, 7);
  const sub = await getActiveSubscription(req.user.id);

  let currentEstimate = null;
  if (sub) {
    const approvedHolidays = await HolidayRequest.find({ user_id: req.user.id, status: 'approved' }).lean();
    const holidayDays = countHolidayDaysInMonth(approvedHolidays, currentMonth);
    const mealOffRebate = await sumMealOffRebateForMonth(req.user.id, currentMonth);

    const calc = computeMonthlyBill({
      baseAmount: sub.monthly_base_fee,
      dailyRebateRate: sub.daily_rebate_rate,
      holidayDays,
      mealOffRebate,
    });
    currentEstimate = {
      billing_month: currentMonth,
      plan_name: sub.plan_name,
      base_amount: calc.baseAmount,
      holiday_days: calc.holidayDays,
      meal_off_rebate: mealOffRebate,
      rebate_deduction: calc.rebateDeduction,
      estimated_final: calc.finalAmount,
    };
  }

  res.json({ bills, currentEstimate });
}

async function getAllBills(req, res) {
  const { month, status } = req.query;
  const filter = {};
  if (month) filter.billing_month = month;
  if (status && status !== 'all') filter.payment_status = status;

  const docs = await MonthlyBill.find(filter)
    .populate('user_id', 'name roll_number room_number email')
    .sort({ billing_month: -1 });

  const bills = docs.map((doc) => {
    const obj = doc.toJSON();
    const u = doc.user_id || {};
    return {
      ...obj,
      user_id: u._id ? String(u._id) : obj.user_id,
      payment_reference: obj.payment_ref,
      student_name: u.name || 'Student',
      roll_number: u.roll_number || null,
      room_number: u.room_number || null,
      email: u.email || null,
    };
  });

  res.json({ bills });
}

async function updateBillPayment(req, res) {
  const paymentStatus = req.body.paymentStatus || req.body.payment_status;
  const paymentRef = req.body.paymentRef || req.body.payment_reference;
  const requestedMethod = req.body.paymentMethod || req.body.payment_method;

  const bill = await MonthlyBill.findById(req.params.id);
  if (!bill) {
    return res.status(404).json({ message: 'Bill not found' });
  }

  if (req.user.role === 'student') {
    if (String(bill.user_id) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (bill.payment_status === 'paid') {
      return res.status(400).json({ message: 'This bill is already paid' });
    }
    bill.payment_status = 'pending_verification';
    bill.payment_ref = paymentRef || 'UPI/Online';
    await bill.save();
    return res.json({ message: 'Payment reference submitted for Admin verification' });
  }

  if (!['unpaid', 'pending_verification', 'paid'].includes(paymentStatus)) {
    return res.status(400).json({ message: 'Invalid payment status' });
  }

  bill.payment_status = paymentStatus;
  if (paymentStatus === 'paid') {
    bill.payment_method = requestedMethod === 'razorpay' ? 'razorpay' : 'cash';
    bill.receipt_number = bill.receipt_number || buildReceiptNumber(bill);
    bill.payment_ref = paymentRef || bill.payment_ref || `CASH-${bill.receipt_number}`;
    bill.failure_reason = null;
    bill.paid_at = new Date();
  } else {
    bill.payment_method = null;
    bill.paid_at = null;
  }
  await bill.save();

  res.json({ message: `Bill marked as ${paymentStatus}` });
}

module.exports = { generateBills, getMyBills, getAllBills, updateBillPayment };
