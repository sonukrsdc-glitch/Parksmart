require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { connectDB, explain } = require('./db');
const { errorHandler } = require('./middleware/auth');
const { Reservation } = require('./models');

const app = express();
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',') }));
app.use(express.json({ limit: '100kb' }));

// basic in-memory rate limit for auth endpoints
const hits = new Map();
app.use('/api/auth', (req, res, next) => {
  const k = req.ip, n = (hits.get(k) || 0) + 1; hits.set(k, n); setTimeout(() => hits.delete(k), 60000).unref();
  n > 30 ? res.status(429).json({ message: 'Too many requests, try again later' }) : next();
});
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', require('./routes/auth'), require('./routes/facilities'), require('./routes/reservations'), require('./routes/dashboard'));
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);

const sweep = () => Reservation.updateMany({ status: 'confirmed', startTime: { $lt: new Date(Date.now() - (+process.env.NOSHOW_GRACE_MIN || 30) * 60000) } }, { status: 'no_show' }).catch(console.error);
if (require.main === module) {
  if (!process.env.JWT_SECRET || !process.env.MONGO_URI) { console.error('Set MONGO_URI and JWT_SECRET in backend/.env'); process.exit(1); }
  connectDB().then((c) => {
    console.log('MongoDB connected: ' + c.host + ' / db "' + c.name + '"');
    setInterval(sweep, 60000).unref(); sweep();
    app.listen(process.env.PORT || 5000, () => console.log('ParkSmart API on port ' + (process.env.PORT || 5000)));
  }).catch((e) => { console.error('MongoDB connection failed:', e.message); explain(e); process.exit(1); });
}
module.exports = app;
