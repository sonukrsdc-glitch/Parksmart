const router = require('express').Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { Slot, Reservation, ParkingSession, AuditLog, User } = require('../models');
const { protect, allow } = require('../middleware/auth');
const { h, err } = require('../util');

router.get('/dashboard/summary', protect, allow('staff', 'admin'), h(async (req, res) => {
  const ids = req.user.role === 'admin'
    ? (req.query.facilityId ? [req.query.facilityId] : null) : req.user.facilities.map(String).filter((f) => !req.query.facilityId || f === req.query.facilityId);
  const oid = ids && ids.map((i) => new mongoose.Types.ObjectId(i));
  const fF = oid ? { facilityId: { $in: oid } } : {};
  const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 864e5), to = req.query.to ? new Date(req.query.to) : new Date();
  const now = new Date();
  const [slotAgg, active, upcoming, cancelled, noShows, revenue, avg] = await Promise.all([
    Slot.aggregate([{ $match: fF }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    ParkingSession.countDocuments({ ...fF, status: 'open' }),
    Reservation.countDocuments({ ...fF, status: 'confirmed', startTime: { $gt: now } }),
    Reservation.countDocuments({ ...fF, status: 'cancelled', updatedAt: { $gte: from, $lte: to } }),
    Reservation.countDocuments({ ...fF, status: 'no_show', updatedAt: { $gte: from, $lte: to } }),
    ParkingSession.aggregate([{ $match: { ...fF, status: 'closed', actualExitAt: { $gte: from, $lte: to } } },
      { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$actualExitAt' } }, payment: '$paymentStatus' }, total: { $sum: '$finalFee' }, sessions: { $sum: 1 } } }, { $sort: { '_id.day': -1 } }]),
    ParkingSession.aggregate([{ $match: { ...fF, status: 'closed' } }, { $group: { _id: null, avg: { $avg: '$durationMinutes' } } }]),
  ]);
  const by = Object.fromEntries(slotAgg.map((x) => [x._id, x.n]));
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  const reservedNow = (await Reservation.distinct('slotId', { ...fF, status: { $in: ['confirmed', 'checked_in'] }, startTime: { $lte: now }, endTime: { $gt: now } })).length;
  res.json({ slots: { total, outOfService: (by.out_of_service || 0) + (by.blocked || 0), occupied: active, reserved: Math.max(0, reservedNow - active),
      available: Math.max(0, (by.available || 0) - reservedNow) }, occupancyRate: total ? Math.round((active / total) * 100) : 0,
    activeSessions: active, upcomingBookings: upcoming, cancellations: cancelled, noShows, avgDurationMinutes: Math.round(avg[0]?.avg || 0),
    revenue: revenue.map((r) => ({ day: r._id.day, paymentStatus: r._id.payment, total: r.total, sessions: r.sessions })),
    revenueTotal: revenue.reduce((a, r) => a + r.total, 0) });
}));
router.get('/admin/audit-logs', protect, allow('admin'), h(async (req, res) =>
  res.json(await AuditLog.find().sort('-createdAt').limit(200).populate('actorId', 'name role'))));
router.post('/admin/staff', protect, allow('admin'), h(async (req, res) => {
  const { name, email, password, facilities = [] } = req.body;
  if (!name || !email || !password) throw err(400, 'name, email, password required');
  const u = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), role: 'staff', facilities });
  res.status(201).json({ id: u._id, email: u.email, role: u.role, facilities: u.facilities });
}));
router.patch('/admin/users/:id', protect, allow('admin'), h(async (req, res) => {
  const u = await User.findByIdAndUpdate(req.params.id, { status: req.body.status, facilities: req.body.facilities }, { new: true, omitUndefined: true });
  if (!u) throw err(404, 'User not found'); res.json({ id: u._id, status: u.status, facilities: u.facilities });
}));
module.exports = router;
