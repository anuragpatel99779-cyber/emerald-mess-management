const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const mealPlanSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    monthly_base_fee: { type: Number, required: true },
    daily_rebate_rate: { type: Number, required: true },
    included_meals: { type: String, default: 'lunch,dinner' },
    is_active: { type: Boolean, default: true },
  },
  schemaOptions
);

module.exports = mongoose.model('MealPlan', mealPlanSchema);
