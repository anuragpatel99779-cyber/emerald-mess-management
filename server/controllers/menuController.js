const WeeklyMenu = require('../models/WeeklyMenu');
const MealFeedback = require('../models/MealFeedback');

const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

async function getMenu(_req, res) {
  const rows = await WeeklyMenu.find({});
  const sorted = rows
    .map((r) => r.toJSON())
    .sort((a, b) => {
      const dayDiff = DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week);
      if (dayDiff !== 0) return dayDiff;
      return a.meal_type === 'lunch' ? -1 : 1;
    });
  res.json({ menu: sorted });
}

async function updateMenuItem(req, res) {
  const dayOfWeek = req.body.dayOfWeek || req.body.day_of_week;
  const mealType = req.body.mealType || req.body.meal_type;
  const itemsText = req.body.itemsText || req.body.items_text;
  const { timing } = req.body;
  const validMeals = ['lunch', 'dinner'];

  if (!DAY_ORDER.includes(dayOfWeek) || !validMeals.includes(mealType) || !itemsText) {
    return res.status(400).json({ message: 'Valid dayOfWeek, mealType, and itemsText are required' });
  }

  await WeeklyMenu.findOneAndUpdate(
    { day_of_week: dayOfWeek, meal_type: mealType },
    {
      $set: {
        items_text: itemsText.trim(),
        ...(timing ? { timing } : {}),
      },
      $setOnInsert: {
        timing: timing || (mealType === 'lunch' ? '12:30 PM – 2:30 PM' : '7:45 PM – 9:45 PM'),
      },
    },
    { upsert: true, new: true }
  );

  res.json({ message: `Updated ${dayOfWeek} ${mealType}` });
}

async function submitFeedback(req, res) {
  const mealDate = req.body.mealDate || req.body.meal_date;
  const mealType = req.body.mealType || req.body.meal_type;
  const { rating, comment } = req.body;
  const validMeals = ['lunch', 'dinner'];
  const numRating = Number(rating);

  if (!mealDate || !validMeals.includes(mealType) || !(numRating >= 1 && numRating <= 5)) {
    return res.status(400).json({ message: 'Valid mealDate, mealType, and rating (1-5) are required' });
  }

  const feedback = await MealFeedback.create({
    user_id: req.user.id,
    meal_date: mealDate,
    meal_type: mealType,
    rating: numRating,
    comment: (comment || '').trim(),
  });

  res.status(201).json({ message: 'Thank you for your meal feedback!', feedback: feedback.toJSON() });
}

async function getFeedbackSummary(_req, res) {
  const averages = await MealFeedback.aggregate([
    {
      $group: {
        _id: '$meal_type',
        avg_rating: { $avg: '$rating' },
        total_reviews: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        meal_type: '$_id',
        avg_rating: { $round: ['$avg_rating', 2] },
        total_reviews: 1,
      },
    },
  ]);

  const recentDocs = await MealFeedback.find({})
    .populate('user_id', 'name roll_number')
    .sort({ created_at: -1 })
    .limit(25);

  const recent = recentDocs.map((doc) => {
    const obj = doc.toJSON();
    const u = doc.user_id || {};
    return {
      ...obj,
      user_id: u._id ? String(u._id) : obj.user_id,
      student_name: u.name || 'Student',
      roll_number: u.roll_number || null,
    };
  });

  res.json({ averages, recent });
}

module.exports = { getMenu, updateMenuItem, submitFeedback, getFeedbackSummary };
