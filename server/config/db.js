const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const MealPlan = require('../models/MealPlan');
const MealSubscription = require('../models/MealSubscription');
const MessSettings = require('../models/MessSettings');
const HolidayRequest = require('../models/HolidayRequest');
const WeeklyMenu = require('../models/WeeklyMenu');

let isConnected = false;

function dateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function connectDb(customUri) {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const uri = customUri || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/emerald_mess';
  await mongoose.connect(uri);
  isConnected = true;

  await seedInitialData();
  return mongoose.connection;
}

async function seedInitialData() {
  const settings = await MessSettings.findOne({ key: 'default' });
  if (!settings) {
    await MessSettings.create({
      key: 'default',
      cutoff_hours: 24,
      min_rebate_days: 2,
      auto_approve_holidays: false,
      mess_name: 'Emerald Hostel Mess',
    });
  }

  let fullPlan = await MealPlan.findOne({ name: 'Full Mess (Lunch + Dinner)' });
  let vegPlan = await MealPlan.findOne({ name: 'Veg Standard (Lunch + Dinner)' });

  const planCount = await MealPlan.countDocuments();
  if (planCount === 0) {
    fullPlan = await MealPlan.create({
      name: 'Full Mess (Lunch + Dinner)',
      description: 'Lunch & Dinner — daily special veg & non-veg curries, roti, rice & desserts',
      monthly_base_fee: 3600,
      daily_rebate_rate: 110,
      included_meals: 'lunch,dinner',
      is_active: true,
    });
    vegPlan = await MealPlan.create({
      name: 'Veg Standard (Lunch + Dinner)',
      description: 'Lunch & Dinner (Pure Veg)',
      monthly_base_fee: 3000,
      daily_rebate_rate: 95,
      included_meals: 'lunch,dinner',
      is_active: true,
    });
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const password_hash = bcrypt.hashSync('password123', 10);
    await User.create([
      { name: 'Dr. Rajesh Verma', email: 'admin@mess.edu', roll_number: 'ADM-001', room_number: 'Office-1', password_hash, role: 'admin' },
      { name: 'Suresh Kumar', email: 'manager@mess.edu', roll_number: 'MGR-001', room_number: 'Staff-2', password_hash, role: 'manager' },
    ]);

    const s1 = await User.create({ name: 'Anurag Sharma', email: 'student@mess.edu', roll_number: 'CS2401', room_number: 'B-204', password_hash, role: 'student' });
    const s2 = await User.create({ name: 'Priya Patel', email: 'priya@mess.edu', roll_number: 'EC2412', room_number: 'G-108', password_hash, role: 'student' });
    const s3 = await User.create({ name: 'Rohan Das', email: 'rohan@mess.edu', roll_number: 'ME2405', room_number: 'A-311', password_hash, role: 'student' });

    const startDate = dateOffset(-30);
    await MealSubscription.create([
      { user_id: s1._id, plan_id: fullPlan._id, start_date: startDate, status: 'active' },
      { user_id: s2._id, plan_id: vegPlan._id, start_date: startDate, status: 'active' },
      { user_id: s3._id, plan_id: fullPlan._id, start_date: startDate, status: 'active' },
    ]);

    await HolidayRequest.create([
      {
        user_id: s1._id,
        start_date: dateOffset(3),
        end_date: dateOffset(6),
        total_days: 4,
        reason: 'Going home for family function',
        status: 'approved',
        rebate_amount: 440,
      },
      {
        user_id: s2._id,
        start_date: dateOffset(5),
        end_date: dateOffset(8),
        total_days: 4,
        reason: 'College tech fest travel',
        status: 'pending',
        rebate_amount: 380,
      },
    ]);
  }

  const menuCount = await WeeklyMenu.countDocuments();
  if (menuCount === 0) {
    const sampleMenu = {
      Monday: {
        lunch: 'Rajma Chawal, Jeera Aloo, Roti, Boondi Raita, Salad',
        dinner: 'Mix Veg, Dal Tadka, Tandoori Roti, Rice, Gulab Jamun',
      },
      Tuesday: {
        lunch: 'Kadhi Pakora, Bhindi Fry, Roti, Steamed Rice',
        dinner: 'Paneer Butter Masala, Dal Fry, Naan/Roti, Pulao',
      },
      Wednesday: {
        lunch: 'Chole, Bhature / Roti, Jeera Rice, Onion Salad',
        dinner: 'Egg Curry / Malai Kofta, Yellow Dal, Roti, Rice',
      },
      Thursday: {
        lunch: 'Dal Makhani, Aloo Gobhi, Roti, Rice, Papad',
        dinner: 'Kadhai Paneer, Masoor Dal, Roti, Rice, Kheer',
      },
      Friday: {
        lunch: 'Kala Chana, Baingan Bharta, Roti, Rice, Raita',
        dinner: 'Veg Biryani / Chicken Biryani, Mirchi Ka Salan, Raita',
      },
      Saturday: {
        lunch: 'Khichdi, Aloo Chokha, Curd, Papad, Pickle',
        dinner: 'Matar Paneer, Dal Tadka, Roti, Rice, Ice Cream',
      },
      Sunday: {
        lunch: 'Special Veg Thali: Shahi Paneer, Dal, Pulao, Naan, Raita',
        dinner: 'Light Dinner: Dal Khichdi, Methi Aloo, Roti, Fruit Custard',
      },
    };
    const timings = {
      lunch: '12:30 PM – 2:30 PM',
      dinner: '7:45 PM – 9:45 PM',
    };

    const docs = [];
    for (const [day_of_week, meals] of Object.entries(sampleMenu)) {
      for (const meal_type of ['lunch', 'dinner']) {
        docs.push({
          day_of_week,
          meal_type,
          items_text: meals[meal_type],
          timing: timings[meal_type],
        });
      }
    }
    await WeeklyMenu.insertMany(docs);
  }
}

module.exports = { connectDb };
