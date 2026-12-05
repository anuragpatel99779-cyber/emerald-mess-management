const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const weeklyMenuSchema = new mongoose.Schema(
  {
    day_of_week: {
      type: String,
      required: true,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    },
    meal_type: { type: String, required: true, enum: ['lunch', 'dinner'] },
    items_text: { type: String, required: true },
    timing: { type: String, required: true },
  },
  schemaOptions
);

weeklyMenuSchema.index({ day_of_week: 1, meal_type: 1 }, { unique: true });

module.exports = mongoose.model('WeeklyMenu', weeklyMenuSchema);
