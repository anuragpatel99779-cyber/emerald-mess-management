const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const mealOffSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD (local date)
    meal_type: { type: String, required: true, enum: ['lunch', 'dinner'] },
    status: { type: String, enum: ['off', 'undone'], default: 'off' },
    rebate_amount: { type: Number, default: 0 },
  },
  schemaOptions
);

mealOffSchema.index({ user_id: 1, date: 1, meal_type: 1 }, { unique: true });

module.exports = mongoose.model('MealOff', mealOffSchema);
