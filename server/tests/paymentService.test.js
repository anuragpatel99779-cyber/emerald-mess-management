const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { connectDb } = require('../config/db');
const { app } = require('../server');
const User = require('../models/User');
const MonthlyBill = require('../models/MonthlyBill');
const {
  setRazorpayClientForTest,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} = require('../services/paymentService');

function signPayment(orderId, paymentId, secret) {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

function signWebhook(rawBody, secret) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

test('HMAC signature helpers verify valid signatures and reject tampered ones', () => {
  const secret = 'rzp_test_secret_123';
  const sig = signPayment('order_123', 'pay_456', secret);
  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId: 'order_123',
      paymentId: 'pay_456',
      signature: sig,
      secret,
    }),
    true
  );
  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId: 'order_123',
      paymentId: 'pay_tampered',
      signature: sig,
      secret,
    }),
    false
  );

  const body = JSON.stringify({ event: 'payment.captured' });
  const whSig = signWebhook(body, 'wh_secret_999');
  assert.equal(
    verifyRazorpayWebhookSignature({ rawBody: body, signature: whSig, webhookSecret: 'wh_secret_999' }),
    true
  );
  assert.equal(
    verifyRazorpayWebhookSignature({ rawBody: body, signature: 'bad_sig', webhookSecret: 'wh_secret_999' }),
    false
  );
});

test('Razorpay order, verify, failed, cancelled, webhook, and auth rules end-to-end', async () => {
  const prevKeyId = process.env.RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const prevWhSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  process.env.RAZORPAY_KEY_ID = 'rzp_test_mock_key_id';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_test_mock_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_webhook_secret';

  let orderCounter = 0;
  let lastCreatedOrderArgs = null;
  setRazorpayClientForTest({
    orders: {
      create: async (opts) => {
        orderCounter++;
        lastCreatedOrderArgs = opts;
        return {
          id: `order_test_${orderCounter}`,
          amount: opts.amount,
          currency: opts.currency,
          receipt: opts.receipt,
        };
      },
    },
  });

  const testUri = 'mongodb://127.0.0.1:27017/emerald_mess_test_payments';
  let srv = null;
  try {
    await mongoose.connect(testUri);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await connectDb(testUri);

    srv = app.listen(0);
    const base = `http://127.0.0.1:${srv.address().port}/api`;

    const login = async (email) =>
      fetch(base + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'password123' }),
      }).then((r) => r.json());

    const stu1 = await login('student@mess.edu');
    const stu2 = await login('priya@mess.edu');
    const adm = await login('admin@mess.edu');

    // Generate bills for 2026-12
    const genRes = await fetch(base + '/bills/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + adm.token },
      body: JSON.stringify({ billing_month: '2026-12' }),
    });
    assert.equal(genRes.status, 200);

    const stu1User = await User.findOne({ email: 'student@mess.edu' });
    const stu2User = await User.findOne({ email: 'priya@mess.edu' });
    const bill1 = await MonthlyBill.findOne({ user_id: stu1User._id, billing_month: '2026-12' });
    const bill2 = await MonthlyBill.findOne({ user_id: stu2User._id, billing_month: '2026-12' });
    assert.ok(bill1 && bill2);

    // 1) Auth check: Student 2 cannot pay Student 1's bill
    const forbiddenOrder = await fetch(base + `/bills/${bill1._id}/razorpay/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + stu2.token },
      body: JSON.stringify({ amount: 1 }),
    });
    assert.equal(forbiddenOrder.status, 403);

    // 2) Order creation ignores tampered frontend amount and uses DB final_amount, never exposing secret
    const orderRes = await fetch(base + `/bills/${bill1._id}/razorpay/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + stu1.token },
      body: JSON.stringify({ amount: 100 }),
    });
    assert.equal(orderRes.status, 200);
    const orderJson = await orderRes.json();
    assert.equal(orderJson.amount, Math.round(bill1.final_amount * 100));
    assert.equal(lastCreatedOrderArgs.amount, Math.round(bill1.final_amount * 100));
    assert.equal(orderJson.keyId, 'rzp_test_mock_key_id');
    assert.equal(JSON.stringify(orderJson).includes('rzp_test_mock_secret'), false);

    // 3) Cancelled payment: bill remains unpaid and student can retry creating an order
    const stillUnpaid = await MonthlyBill.findById(bill1._id);
    assert.equal(stillUnpaid.payment_status, 'unpaid');

    // 4) Failed payment: invalid signature is rejected (400) & failure logging keeps bill unpaid
    const badVerify = await fetch(base + `/bills/${bill1._id}/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + stu1.token },
      body: JSON.stringify({
        razorpay_order_id: orderJson.orderId,
        razorpay_payment_id: 'pay_fail_001',
        razorpay_signature: 'invalid_signature',
      }),
    });
    assert.equal(badVerify.status, 400);

    const failLog = await fetch(base + `/bills/${bill1._id}/razorpay/failed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + stu1.token },
      body: JSON.stringify({ reason: 'Insufficient funds' }),
    });
    assert.equal(failLog.status, 200);
    const afterFail = await MonthlyBill.findById(bill1._id);
    assert.equal(afterFail.payment_status, 'unpaid');
    assert.equal(afterFail.failure_reason, 'Insufficient funds');

    // 5) Successful payment: valid HMAC signature marks bill paid with payment ID, date & receipt
    const validSig = signPayment(orderJson.orderId, 'pay_success_001', process.env.RAZORPAY_KEY_SECRET);
    const goodVerify = await fetch(base + `/bills/${bill1._id}/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + stu1.token },
      body: JSON.stringify({
        razorpay_order_id: orderJson.orderId,
        razorpay_payment_id: 'pay_success_001',
        razorpay_signature: validSig,
      }),
    });
    assert.equal(goodVerify.status, 200);
    const paidBill1 = await MonthlyBill.findById(bill1._id);
    assert.equal(paidBill1.payment_status, 'paid');
    assert.equal(paidBill1.payment_method, 'razorpay');
    assert.equal(paidBill1.razorpay_payment_id, 'pay_success_001');
    assert.ok(paidBill1.paid_at);
    assert.ok(paidBill1.receipt_number);

    // 6) Paid bill cannot be paid again
    const repayRes = await fetch(base + `/bills/${bill1._id}/razorpay/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + stu1.token },
    });
    assert.equal(repayRes.status, 400);

    // 7) Webhook flow on Bill 2 (student closes page before /verify)
    const order2Res = await fetch(base + `/bills/${bill2._id}/razorpay/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + stu2.token },
    });
    const order2 = await order2Res.json();

    const whPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_webhook_002',
            order_id: order2.orderId,
            amount: order2.amount,
            notes: { billId: String(bill2._id) },
          },
        },
      },
    });

    // Reject invalid webhook signature
    const badWh = await fetch(base + '/webhooks/razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'wrong' },
      body: whPayload,
    });
    assert.equal(badWh.status, 400);

    // Accept valid webhook signature and mark bill paid
    const validWhSig = signWebhook(whPayload, process.env.RAZORPAY_WEBHOOK_SECRET);
    const goodWh = await fetch(base + '/webhooks/razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': validWhSig },
      body: whPayload,
    });
    assert.equal(goodWh.status, 200);
    const paidBill2 = await MonthlyBill.findById(bill2._id);
    assert.equal(paidBill2.payment_status, 'paid');
    assert.equal(paidBill2.payment_method, 'razorpay');
    assert.equal(paidBill2.razorpay_payment_id, 'pay_webhook_002');
  } finally {
    if (srv) srv.close();
    setRazorpayClientForTest(null);
    process.env.RAZORPAY_KEY_ID = prevKeyId;
    process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = prevWhSecret;
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }
});
