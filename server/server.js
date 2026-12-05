require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDb } = require('./config/db');
const apiRoutes = require('./routes/api');
const { handleRazorpayWebhook } = require('./controllers/paymentController');

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());

// Mount Razorpay webhook BEFORE express.json() so raw body bytes remain intact for HMAC verification
app.post(
  '/api/webhooks/razorpay',
  express.raw({ type: 'application/json' }),
  (req, res, next) => Promise.resolve(handleRazorpayWebhook(req, res, next)).catch(next)
);

app.use(express.json());

app.use('/api', apiRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID format' });
  }
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

async function startServer() {
  await connectDb();
  app.listen(PORT, () => {
    console.log(`Mess Management API (MongoDB) running on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
