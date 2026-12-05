const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const mealFeedbackSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    meal_date: { type: String, required: true },
    meal_type: { type: String, required: true, enum: ['lunch', 'dinner'] },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
  },
  schemaOptions
);

module.exports = mongoose.model('MealFeedback', mealFeedbackSchema);
