const MonthlyBill = require('../models/MonthlyBill');
const {
  getRazorpayConfig,
  getRazorpayClient,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  buildReceiptNumber,
} = require('../services/paymentService');

async function createRazorpayOrder(req, res) {
  const bill = await MonthlyBill.findById(req.params.id);
  if (!bill) {
    return res.status(404).json({ message: 'Bill not found' });
  }
  if (String(bill.user_id) !== String(req.user.id)) {
    return res.status(403).json({ message: 'You can only pay your own mess bill' });
  }
  if (bill.payment_status === 'paid') {
    return res.status(400).json({ message: 'This bill is already paid' });
  }
  if (Number(bill.final_amount) <= 0) {
    return res.status(400).json({ message: 'Bill amount must be greater than zero for online payment' });
  }

  // Always compute order amount from the DB bill — never trust any frontend amount
  const amountInPaise = Math.round(Number(bill.final_amount) * 100);
  const receipt = buildReceiptNumber(bill);

  const client = getRazorpayClient();
  const { keyId } = getRazorpayConfig();

  const order = await client.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt,
    notes: {
      billId: String(bill._id),
      userId: String(req.user.id),
      billingMonth: bill.billing_month,
    },
  });

  bill.razorpay_order_id = order.id;
  bill.failure_reason = null;
  await bill.save();

  res.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency || 'INR',
    keyId,
    billId: String(bill._id),
    receipt,
    student: {
      name: req.user.name,
      email: req.user.email,
    },
  });
}

async function verifyRazorpayPayment(req, res) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ message: 'Missing Razorpay payment verification fields' });
  }

  const bill = await MonthlyBill.findById(req.params.id);
  if (!bill) {
    return res.status(404).json({ message: 'Bill not found' });
  }
  if (String(bill.user_id) !== String(req.user.id)) {
    return res.status(403).json({ message: 'You can only verify payment for your own bill' });
  }
  if (bill.payment_status === 'paid') {
    return res.status(400).json({ message: 'This bill is already paid' });
  }
  if (!bill.razorpay_order_id || bill.razorpay_order_id !== razorpay_order_id) {
    return res.status(400).json({ message: 'Order ID does not match this bill' });
  }

  const { keySecret } = getRazorpayConfig();
  const isValid = verifyRazorpayPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    secret: keySecret,
  });

  if (!isValid) {
    bill.failure_reason = 'Payment signature verification failed';
    await bill.save();
    return res.status(400).json({ message: 'Invalid payment signature. Bill was not marked paid.' });
  }

  bill.payment_status = 'paid';
  bill.payment_method = 'razorpay';
  bill.razorpay_payment_id = razorpay_payment_id;
  bill.razorpay_signature = razorpay_signature;
  bill.payment_ref = razorpay_payment_id;
  bill.failure_reason = null;
  bill.receipt_number = bill.receipt_number || buildReceiptNumber(bill);
  bill.paid_at = new Date();
  await bill.save();

  const updated = bill.toJSON();
  res.json({
    message: 'Payment verified successfully!',
    bill: { ...updated, payment_reference: updated.payment_ref },
  });
}

async function recordRazorpayFailure(req, res) {
  const bill = await MonthlyBill.findById(req.params.id);
  if (!bill) {
    return res.status(404).json({ message: 'Bill not found' });
  }
  if (String(bill.user_id) !== String(req.user.id)) {
    return res.status(403).json({ message: 'Not authorized' });
  }
  if (bill.payment_status === 'paid') {
    return res.status(400).json({ message: 'Bill is already paid' });
  }

  bill.failure_reason = String(req.body.reason || 'Payment failed').slice(0, 300);
  await bill.save();
  res.json({ message: 'Failure recorded', failure_reason: bill.failure_reason });
}

async function handleRazorpayWebhook(req, res) {
  const signature = req.headers['x-razorpay-signature'];
  const { webhookSecret } = getRazorpayConfig();
  const rawBody = req.body;

  if (!verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret })) {
    return res.status(400).json({ message: 'Invalid webhook signature' });
  }

  let eventPayload;
  try {
    eventPayload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
  } catch {
    return res.status(400).json({ message: 'Invalid webhook JSON payload' });
  }

  const eventType = eventPayload.event;
  const paymentEntity = eventPayload.payload?.payment?.entity;
  const orderEntity = eventPayload.payload?.order?.entity;
  const orderId = paymentEntity?.order_id || orderEntity?.id;
  const paymentId = paymentEntity?.id || null;
  const noteBillId = paymentEntity?.notes?.billId || orderEntity?.notes?.billId;

  let bill = null;
  if (orderId) {
    bill = await MonthlyBill.findOne({ razorpay_order_id: orderId });
  }
  if (!bill && noteBillId) {
    bill = await MonthlyBill.findById(noteBillId);
  }

  if (!bill) {
    return res.status(200).json({ received: true, ignored: 'No matching bill found' });
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    if (bill.payment_status !== 'paid') {
      const expectedPaise = Math.round(Number(bill.final_amount) * 100);
      const capturedPaise = paymentEntity?.amount ?? orderEntity?.amount_paid ?? expectedPaise;
      if (Number(capturedPaise) !== expectedPaise) {
        return res.status(400).json({ message: 'Captured amount mismatch' });
      }

      bill.payment_status = 'paid';
      bill.payment_method = 'razorpay';
      if (orderId && !bill.razorpay_order_id) bill.razorpay_order_id = orderId;
      if (paymentId) {
        bill.razorpay_payment_id = paymentId;
        bill.payment_ref = paymentId;
      }
      bill.failure_reason = null;
      bill.receipt_number = bill.receipt_number || buildReceiptNumber(bill);
      bill.paid_at = new Date();
      await bill.save();
    }
  } else if (eventType === 'payment.failed') {
    if (bill.payment_status !== 'paid') {
      bill.failure_reason =
        paymentEntity?.error_description || paymentEntity?.error_reason || 'Payment failed';
      await bill.save();
    }
  }

  res.status(200).json({ received: true });
}

module.exports = {
  createRazorpayOrder,
  verifyRazorpayPayment,
  recordRazorpayFailure,
  handleRazorpayWebhook,
};
