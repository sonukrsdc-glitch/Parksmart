const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Vehicle } = require('../models');
const { protect } = require('../middleware/auth');
const { h, err } = require('../util');

const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, facilities: u.facilities });

router.post('/auth/register', h(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) throw err(400, 'Name, email and a password of 6+ characters are required');
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'customer' });
  res.status(201).json({ token: sign(user), user: pub(user) });
}));
router.post('/auth/login', h(async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(req.body.password || '', user.passwordHash))) throw err(401, 'Invalid email or password');
  if (user.status !== 'active') throw err(403, `Account is ${user.status}`);
  res.json({ token: sign(user), user: pub(user) });
}));
router.get('/users/me', protect, (req, res) => res.json(pub(req.user)));
router.patch('/users/me', protect, h(async (req, res) => {
  if (req.body.name) req.user.name = req.body.name;
  await req.user.save(); res.json(pub(req.user));
}));

// Vehicles (owner only)
router.get('/vehicles', protect, h(async (req, res) => res.json(await Vehicle.find({ userId: req.user._id }))));
router.post('/vehicles', protect, h(async (req, res) => {
  const { registrationNumber, vehicleType, make, model } = req.body;
  res.status(201).json(await Vehicle.create({ userId: req.user._id, registrationNumber: String(registrationNumber || '').replace(/\s+/g, ''), vehicleType, make, model }));
}));
router.delete('/vehicles/:id', protect, h(async (req, res) => {
  const v = await Vehicle.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!v) throw err(404, 'Vehicle not found'); res.json({ ok: true });
}));
module.exports = router;
