const mongoose = require('mongoose');
const { schemaOptions } = require('./schemaOptions');

const monthlyBillSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    billing_month: { type: String, required: true },
    plan_name: { type: String, required: true },
    base_amount: { type: Number, required: true },
    holiday_days: { type: Number, default: 0 },
    rebate_deduction: { type: Number, default: 0 },
    extra_charges: { type: Number, default: 0 },
    final_amount: { type: Number, required: true },
    payment_status: {
      type: String,
      enum: ['unpaid', 'pending_verification', 'paid'],
      default: 'unpaid',
    },
    payment_method: {
      type: String,
      enum: ['razorpay', 'cash', null],
      default: null,
    },
    payment_ref: { type: String, default: null },
    razorpay_order_id: { type: String, default: null },
    razorpay_payment_id: { type: String, default: null },
    razorpay_signature: { type: String, default: null },
    failure_reason: { type: String, default: null },
    receipt_number: { type: String, default: null },
    paid_at: { type: Date, default: null },
  },
  schemaOptions
);

monthlyBillSchema.index({ user_id: 1, billing_month: 1 }, { unique: true });

module.exports = mongoose.model('MonthlyBill', monthlyBillSchema);
