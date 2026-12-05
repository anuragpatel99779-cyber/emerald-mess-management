const crypto = require('node:crypto');
const Razorpay = require('razorpay');

let customClientOverride = null;

function setRazorpayClientForTest(client) {
  customClientOverride = client;
}

function getRazorpayConfig() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  return { keyId, keySecret, webhookSecret };
}

function getRazorpayClient() {
  if (customClientOverride) return customClientOverride;

  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    const err = new Error(
      'Razorpay test keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env.'
    );
    err.status = 503;
    throw err;
  }

  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function safeCompareHex(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies Razorpay Checkout payment signature:
 * HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
function verifyRazorpayPaymentSignature({ orderId, paymentId, signature, secret }) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeCompareHex(expected, signature);
}

/**
 * Verifies Razorpay Webhook signature against the raw JSON body buffer/string.
 */
function verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret }) {
  if (!rawBody || !signature || !webhookSecret) return false;
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(payload)
    .digest('hex');
  return safeCompareHex(expected, signature);
}

function buildReceiptNumber(bill) {
  const monthPart = String(bill.billing_month || '').replace('-', '') || 'MESS';
  const idPart = String(bill._id || bill.id || '').slice(-6).toUpperCase() || '000000';
  return `RCPT-${monthPart}-${idPart}`;
}

module.exports = {
  setRazorpayClientForTest,
  getRazorpayConfig,
  getRazorpayClient,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  buildReceiptNumber,
};
