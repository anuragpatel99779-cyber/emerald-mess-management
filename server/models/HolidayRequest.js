const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const holidayRequestSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    start_date: { type: String, required: true },
    end_date: { type: String, required: true },
    total_days: { type: Number, required: true },
    reason: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending' },
    rebate_amount: { type: Number, default: 0 },
    reviewed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  schemaOptions
);

holidayRequestSchema.index({ user_id: 1, start_date: 1 });

module.exports = mongoose.model('HolidayRequest', holidayRequestSchema);
