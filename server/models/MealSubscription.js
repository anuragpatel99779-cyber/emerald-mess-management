const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const mealSubscriptionSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    plan_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MealPlan', required: true },
    start_date: { type: String, required: true },
    status: { type: String, enum: ['active', 'paused', 'cancelled'], default: 'active' },
  },
  schemaOptions
);

mealSubscriptionSchema.index({ user_id: 1, status: 1 });

module.exports = mongoose.model('MealSubscription', mealSubscriptionSchema);
