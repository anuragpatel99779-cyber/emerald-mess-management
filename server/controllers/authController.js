const bcrypt = require('bcryptjs');
const User = require('../models/User');
const MealPlan = require('../models/MealPlan');
const MealSubscription = require('../models/MealSubscription');
const { signToken } = require('../middleware/auth');

async function getActiveSubscription(userId) {
  const sub = await MealSubscription.findOne({ user_id: userId, status: 'active' })
    .sort({ created_at: -1 })
    .populate('plan_id');

  if (!sub || !sub.plan_id) return null;

  return {
    id: String(sub._id),
    plan_id: String(sub.plan_id._id),
    start_date: sub.start_date,
    status: sub.status,
    plan_name: sub.plan_id.name,
    monthly_base_fee: sub.plan_id.monthly_base_fee,
    daily_rebate_rate: sub.plan_id.daily_rebate_rate,
    included_meals: sub.plan_id.included_meals,
  };
}

async function register(req, res) {
  const { name, email, password, phone } = req.body;
  const rollNumber = req.body.rollNumber || req.body.roll_number;
  const roomNumber = req.body.roomNumber || req.body.room_number;
  const planId = req.body.planId || req.body.plan_id;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  if (rollNumber) {
    const existingRoll = await User.findOne({ roll_number: rollNumber.trim() });
    if (existingRoll) {
      return res.status(409).json({ message: 'This roll number is already registered' });
    }
  }

  const password_hash = bcrypt.hashSync(password, 10);
  const createdUser = await User.create({
    name: name.trim(),
    email: cleanEmail,
    roll_number: rollNumber ? rollNumber.trim() : undefined,
    room_number: roomNumber || null,
    phone: phone || null,
    password_hash,
    role: 'student',
  });

  let plan = null;
  if (planId) {
    plan = await MealPlan.findOne({ _id: planId, is_active: true });
  }
  if (!plan) {
    plan = await MealPlan.findOne({ is_active: true }).sort({ monthly_base_fee: -1 });
  }

  if (plan) {
    await MealSubscription.create({
      user_id: createdUser._id,
      plan_id: plan._id,
      start_date: new Date().toISOString().slice(0, 10),
      status: 'active',
    });
  }

  const safeUser = {
    id: String(createdUser._id),
    name: createdUser.name,
    email: createdUser.email,
    roll_number: createdUser.roll_number || null,
    room_number: createdUser.room_number || null,
    role: createdUser.role,
    is_active: createdUser.is_active,
  };

  res.status(201).json({
    token: signToken(safeUser),
    user: safeUser,
    subscription: await getActiveSubscription(createdUser._id),
  });
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  if (!user.is_active) {
    return res.status(403).json({ message: 'Account is deactivated. Contact Mess Admin.' });
  }

  const safeUser = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    roll_number: user.roll_number || null,
    room_number: user.room_number || null,
    role: user.role,
  };

  res.json({
    token: signToken(safeUser),
    user: safeUser,
    subscription: await getActiveSubscription(user._id),
  });
}

async function me(req, res) {
  res.json({
    user: req.user,
    subscription: await getActiveSubscription(req.user.id),
  });
}

module.exports = { register, login, me, getActiveSubscription };
