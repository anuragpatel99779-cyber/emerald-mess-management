const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateInclusiveDays,
  getIndiaDateString,
  checkMealOffWindow,
  calculateSingleMealRebate,
  computeFoodCountsForDate,
  validateHolidayRequest,
  countHolidayDaysInMonth,
  computeMonthlyBill,
} = require('../services/rebateService');

test('calculateInclusiveDays counts start and end dates inclusively', () => {
  assert.equal(calculateInclusiveDays('2026-12-10', '2026-12-10'), 1);
  assert.equal(calculateInclusiveDays('2026-12-10', '2026-12-13'), 4);
  assert.throws(() => calculateInclusiveDays('2026-12-15', '2026-12-10'));
});

test('getIndiaDateString uses Asia/Kolkata timezone and supports offsets', () => {
  // 2026-12-04T19:00:00Z is 2026-12-05T00:30:00+05:30 in India
  const utcLateEvening = new Date('2026-12-04T19:00:00Z');
  assert.equal(getIndiaDateString(0, utcLateEvening), '2026-12-05');
  assert.equal(getIndiaDateString(1, utcLateEvening), '2026-12-06');
});

test('checkMealOffWindow enforces 2h cutoff and served end times', () => {
  const morning = new Date(2026, 11, 4, 9, 30);
  assert.equal(checkMealOffWindow('lunch', morning).allowed, true);
  assert.equal(checkMealOffWindow('dinner', morning).allowed, true);

  const noon = new Date(2026, 11, 4, 11, 0);
  assert.equal(checkMealOffWindow('lunch', noon).allowed, false);
  assert.equal(checkMealOffWindow('lunch', noon).status, 'cutoff_passed');
  assert.equal(checkMealOffWindow('dinner', noon).allowed, true);

  const evening = new Date(2026, 11, 4, 18, 0);
  assert.equal(checkMealOffWindow('lunch', evening).status, 'served');
  assert.equal(checkMealOffWindow('dinner', evening).status, 'cutoff_passed');

  const lateNight = new Date(2026, 11, 4, 22, 0);
  assert.equal(checkMealOffWindow('dinner', lateNight).status, 'served');
});

test('calculateSingleMealRebate computes 50% of daily rebate rate', () => {
  assert.equal(calculateSingleMealRebate(110), 55);
  assert.equal(calculateSingleMealRebate(95), 47.5);
});

test('computeFoodCountsForDate counts 3 students, 1 off for lunch only -> Lunch 2, Dinner 3, and handles undo & dedup', () => {
  const students = [
    { _id: 's1', name: 'Anurag', email: 's1@mess.edu', is_active: true },
    { _id: 's2', name: 'Priya', email: 's2@mess.edu', is_active: true },
    { _id: 's3', name: 'Rohan', email: 's3@mess.edu', is_active: true },
  ];
  const plan = { included_meals: 'lunch,dinner' };
  const subscriptionsByUserId = new Map([
    ['s1', plan],
    ['s2', plan],
    ['s3', plan],
  ]);

  // 1) Mark s1 off for lunch only
  const mealOffs = [{ user_id: 's1', date: '2026-12-05', meal_type: 'lunch', status: 'off' }];
  const res1 = computeFoodCountsForDate({
    students,
    subscriptionsByUserId,
    mealOffs,
    approvedHolidays: [],
    targetDate: '2026-12-05',
  });
  assert.equal(res1.lunch.total_active, 3);
  assert.equal(res1.lunch.off_count, 1);
  assert.equal(res1.lunch.to_prepare, 2);
  assert.equal(res1.lunch.off_students[0].email, 's1@mess.edu');
  assert.equal(res1.dinner.total_active, 3);
  assert.equal(res1.dinner.off_count, 0);
  assert.equal(res1.dinner.to_prepare, 3);

  // 2) Undo restores lunch count back to 3
  const undone = [{ user_id: 's1', date: '2026-12-05', meal_type: 'lunch', status: 'undone' }];
  const resUndo = computeFoodCountsForDate({
    students,
    subscriptionsByUserId,
    mealOffs: undone,
    approvedHolidays: [],
    targetDate: '2026-12-05',
  });
  assert.equal(resUndo.lunch.to_prepare, 3);
  assert.equal(resUndo.lunch.off_count, 0);

  // 3) Deduplication: s1 has BOTH MealOff and approved HolidayRequest covering the same date -> counted once
  const approvedHolidays = [
    { user_id: 's1', start_date: '2026-12-04', end_date: '2026-12-06', status: 'approved' },
  ];
  const resDedup = computeFoodCountsForDate({
    students,
    subscriptionsByUserId,
    mealOffs,
    approvedHolidays,
    targetDate: '2026-12-05',
  });
  assert.equal(resDedup.lunch.off_count, 1);
  assert.equal(resDedup.lunch.to_prepare, 2);
  assert.equal(resDedup.dinner.off_count, 1);
  assert.equal(resDedup.dinner.to_prepare, 2);
});

test('validateHolidayRequest enforces minRebateDays and cutoffHours', () => {
  const now = new Date('2026-12-04T12:00:00Z');

  const shortRes = validateHolidayRequest({
    startDate: '2026-12-10',
    endDate: '2026-12-10',
    cutoffHours: 24,
    minRebateDays: 2,
    now,
  });
  assert.equal(shortRes.valid, false);

  const lateRes = validateHolidayRequest({
    startDate: '2026-12-05',
    endDate: '2026-12-07',
    cutoffHours: 24,
    minRebateDays: 2,
    now,
  });
  assert.equal(lateRes.valid, false);

  const okRes = validateHolidayRequest({
    startDate: '2026-12-07',
    endDate: '2026-12-10',
    cutoffHours: 24,
    minRebateDays: 2,
    now,
  });
  assert.equal(okRes.valid, true);
  assert.equal(okRes.totalDays, 4);
});

test('countHolidayDaysInMonth clips cross-month holidays accurately', () => {
  const holidays = [
    { start_date: '2026-11-28', end_date: '2026-12-03', status: 'approved' },
    { start_date: '2026-12-15', end_date: '2026-12-16', status: 'pending' },
    { start_date: '2026-12-20', end_date: '2026-12-21', status: 'approved' },
  ];

  assert.equal(countHolidayDaysInMonth(holidays, '2026-11'), 3);
  assert.equal(countHolidayDaysInMonth(holidays, '2026-12'), 5);
});

test('computeMonthlyBill deducts holiday & meal-off rebates without going negative', () => {
  const bill = computeMonthlyBill({
    baseAmount: 3600,
    dailyRebateRate: 110,
    holidayDays: 5,
    mealOffRebate: 110,
  });
  assert.equal(bill.rebateDeduction, 660);
  assert.equal(bill.finalAmount, 2940);

  const capped = computeMonthlyBill({
    baseAmount: 1000,
    dailyRebateRate: 200,
    holidayDays: 10,
  });
  assert.equal(capped.rebateDeduction, 1000);
  assert.equal(capped.finalAmount, 0);
});
