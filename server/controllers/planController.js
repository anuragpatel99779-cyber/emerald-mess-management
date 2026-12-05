const MealPlan = require('../models/MealPlan');
const MealSubscription = require('../models/MealSubscription');
const { getActiveSubscription } = require('./authController');

async function getPlans(_req, res) {
  const plans = await MealPlan.find({ is_active: true }).sort({ monthly_base_fee: -1 });
  res.json({ plans: plans.map((p) => p.toJSON()) });
}

async function createPlan(req, res) {
  const { name, description, monthlyBaseFee, dailyRebateRate, includedMeals } = req.body;
  if (!name || monthlyBaseFee == null || dailyRebateRate == null || !includedMeals) {
    return res.status(400).json({ message: 'Missing required meal plan fields' });
  }

  const plan = await MealPlan.create({
    name: name.trim(),
    description: description || '',
    monthly_base_fee: Number(monthlyBaseFee),
    daily_rebate_rate: Number(dailyRebateRate),
    included_meals: includedMeals,
  });

  res.status(201).json({ plan: plan.toJSON() });
}

async function subscribePlan(req, res) {
  const planId = req.body.planId || req.body.plan_id;
  if (!planId) {
    return res.status(400).json({ message: 'planId is required' });
  }

  const plan = await MealPlan.findOne({ _id: planId, is_active: true });
  if (!plan) {
    return res.status(404).json({ message: 'Meal plan not found' });
  }

  await MealSubscription.updateMany(
    { user_id: req.user.id, status: 'active' },
    { $set: { status: 'cancelled' } }
  );

  await MealSubscription.create({
    user_id: req.user.id,
    plan_id: plan._id,
    start_date: new Date().toISOString().slice(0, 10),
    status: 'active',
  });

  const subscription = await getActiveSubscription(req.user.id);
  res.json({ message: `Switched to ${plan.name}`, subscription });
}

module.exports = { getPlans, createPlan, subscribePlan };
