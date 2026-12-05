/**
 * Pure date, cutoff, food-count, and rebate calculation helpers for the Mess Management System.
 */

function parseIsoDateUtc(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) {
    return null;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

function calculateInclusiveDays(startDateStr, endDateStr) {
  const start = parseIsoDateUtc(startDateStr);
  const end = parseIsoDateUtc(endDateStr);
  if (!start || !end) return 0;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) {
    throw new Error('End date cannot be earlier than start date.');
  }
  return Math.floor(diffMs / 86400000) + 1;
}

/**
 * Returns YYYY-MM-DD in India Standard Time (Asia/Kolkata), with optional day offset.
 */
function getIndiaDateString(offsetDays = 0, now = new Date()) {
  const istTodayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  if (!offsetDays) return istTodayStr;

  const base = parseIsoDateUtc(istTodayStr);
  base.setUTCDate(base.getUTCDate() + offsetDays);
  return base.toISOString().slice(0, 10);
}

function getLocalDateString(now = new Date()) {
  return getIndiaDateString(0, now);
}

/**
 * Checks whether a student can mark or undo "Today Off" for a single meal.
 * Cutoff is 2 hours before meal starts:
 * - Lunch (12:30 PM – 2:30 PM): cutoff 10:30 AM
 * - Dinner (7:45 PM – 9:45 PM): cutoff 5:45 PM
 */
function checkMealOffWindow(mealType, now = new Date()) {
  const mins = now.getHours() * 60 + now.getMinutes();

  const schedules = {
    lunch: {
      cutoffMins: 10 * 60 + 30, // 10:30 AM
      endMins: 14 * 60 + 30, // 2:30 PM
      cutoffLabel: '10:30 AM',
    },
    dinner: {
      cutoffMins: 17 * 60 + 45, // 5:45 PM
      endMins: 21 * 60 + 45, // 9:45 PM
      cutoffLabel: '5:45 PM',
    },
  };

  const cfg = schedules[mealType];
  if (!cfg) {
    return { allowed: false, status: 'invalid', reason: 'Invalid meal type' };
  }

  if (mins > cfg.endMins) {
    return { allowed: false, status: 'served', reason: 'Meal already served' };
  }
  if (mins >= cfg.cutoffMins) {
    return {
      allowed: false,
      status: 'cutoff_passed',
      reason: `Cutoff passed (${cfg.cutoffLabel})`,
    };
  }
  return {
    allowed: true,
    status: 'open',
    reason: null,
    cutoffLabel: cfg.cutoffLabel,
  };
}

function calculateSingleMealRebate(dailyRebateRate) {
  return Math.round((Number(dailyRebateRate || 0) / 2) * 100) / 100;
}

/**
 * Computes separate Lunch and Dinner kitchen preparation counts for a given YYYY-MM-DD date.
 * Each student is counted at most once even if both MealOff and an approved HolidayRequest apply.
 */
function computeFoodCountsForDate({
  students,
  subscriptionsByUserId,
  mealOffs,
  approvedHolidays,
  targetDate,
}) {
  const result = {};

  for (const meal of ['lunch', 'dinner']) {
    const activeForMeal = new Map();

    for (const stu of students) {
      if (stu.is_active === false) continue;
      const stuId = String(stu._id || stu.id);
      const plan = subscriptionsByUserId.get(stuId);
      if (!plan || !plan.included_meals) continue;

      const meals = String(plan.included_meals)
        .split(',')
        .map((m) => m.trim().toLowerCase());
      if (meals.includes(meal)) {
        activeForMeal.set(stuId, {
          id: stuId,
          name: stu.name,
          email: stu.email,
          roll_number: stu.roll_number || null,
          room_number: stu.room_number || null,
        });
      }
    }

    const offMap = new Map();

    const addOffStudent = (stuId, sourceLabel) => {
      const stu = activeForMeal.get(stuId);
      if (!stu) return;
      if (!offMap.has(stuId)) {
        offMap.set(stuId, { ...stu, reasons: [sourceLabel] });
      } else {
        const entry = offMap.get(stuId);
        if (!entry.reasons.includes(sourceLabel)) {
          entry.reasons.push(sourceLabel);
        }
      }
    };

    for (const off of mealOffs) {
      if (off.status === 'off' && off.date === targetDate && off.meal_type === meal) {
        addOffStudent(String(off.user_id), 'Today Off');
      }
    }

    for (const h of approvedHolidays) {
      if (
        h.status === 'approved' &&
        h.start_date <= targetDate &&
        h.end_date >= targetDate
      ) {
        addOffStudent(String(h.user_id), 'Approved Holiday');
      }
    }

    const total_active = activeForMeal.size;
    const off_count = offMap.size;
    const to_prepare = Math.max(0, total_active - off_count);
    const off_students = Array.from(offMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    result[meal] = {
      total_active,
      off_count,
      to_prepare,
      off_students,
    };
  }

  return {
    date: targetDate,
    ...result,
  };
}

/**
 * Validates a student's holiday request against mess cutoff and minimum-days rules.
 */
function validateHolidayRequest({
  startDate,
  endDate,
  cutoffHours = 24,
  minRebateDays = 2,
  now = new Date(),
}) {
  const start = parseIsoDateUtc(startDate);
  const end = parseIsoDateUtc(endDate);

  if (!start || !end) {
    return { valid: false, error: 'Invalid start or end date. Expected YYYY-MM-DD.' };
  }
  if (end < start) {
    return { valid: false, error: 'End date cannot be before start date.' };
  }

  const totalDays = calculateInclusiveDays(startDate, endDate);
  if (totalDays < minRebateDays) {
    return {
      valid: false,
      error: `Holiday must be at least ${minRebateDays} consecutive day(s) to qualify for a mess rebate.`,
    };
  }

  const cutoffDeadlineMs = start.getTime() - cutoffHours * 3600 * 1000;
  if (now.getTime() > cutoffDeadlineMs) {
    return {
      valid: false,
      error: `Holiday requests must be submitted at least ${cutoffHours} hours before the start date.`,
    };
  }

  return { valid: true, totalDays };
}

/**
 * Counts how many approved holiday days fall inside a specific `YYYY-MM` billing month,
 * accurately clipping holidays that span across month boundaries.
 */
function countHolidayDaysInMonth(approvedHolidays, billingMonth) {
  if (!/^\d{4}-\d{2}$/.test(String(billingMonth || ''))) {
    throw new Error('billingMonth must be in YYYY-MM format');
  }
  const [year, month] = billingMonth.split('-').map(Number);
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd = new Date(Date.UTC(year, month, 0));

  let totalDays = 0;
  for (const h of approvedHolidays) {
    if (h.status !== 'approved') continue;
    const hStart = parseIsoDateUtc(h.start_date);
    const hEnd = parseIsoDateUtc(h.end_date);
    if (!hStart || !hEnd) continue;

    const overlapStart = hStart > monthStart ? hStart : monthStart;
    const overlapEnd = hEnd < monthEnd ? hEnd : monthEnd;

    if (overlapEnd >= overlapStart) {
      totalDays += Math.floor((overlapEnd.getTime() - overlapStart.getTime()) / 86400000) + 1;
    }
  }
  return totalDays;
}

function computeMonthlyBill({
  baseAmount,
  dailyRebateRate,
  holidayDays,
  mealOffRebate = 0,
  extraCharges = 0,
}) {
  const rebateDeduction = Math.min(baseAmount, holidayDays * dailyRebateRate + mealOffRebate);
  const finalAmount = Math.max(0, baseAmount - rebateDeduction + extraCharges);
  return {
    baseAmount,
    holidayDays,
    rebateDeduction,
    extraCharges,
    finalAmount,
  };
}

module.exports = {
  parseIsoDateUtc,
  calculateInclusiveDays,
  getIndiaDateString,
  getLocalDateString,
  checkMealOffWindow,
  calculateSingleMealRebate,
  computeFoodCountsForDate,
  validateHolidayRequest,
  countHolidayDaysInMonth,
  computeMonthlyBill,
};
