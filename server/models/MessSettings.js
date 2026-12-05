const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const messSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'default' },
    cutoff_hours: { type: Number, default: 24 },
    min_rebate_days: { type: Number, default: 2 },
    auto_approve_holidays: { type: Boolean, default: false },
    mess_name: { type: String, default: 'Emerald Hostel Mess' },
  },
  schemaOptions
);

module.exports = mongoose.model('MessSettings', messSettingsSchema);
