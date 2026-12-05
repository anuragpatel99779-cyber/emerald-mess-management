const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    roll_number: { type: String, unique: true, sparse: true, trim: true },
    room_number: { type: String, default: null, trim: true },
    phone: { type: String, default: null, trim: true },
    password_hash: { type: String, required: true },
    role: { type: String, enum: ['student', 'manager', 'admin'], default: 'student' },
    is_active: { type: Boolean, default: true },
  },
  schemaOptions
);

module.exports = mongoose.model('User', userSchema);
