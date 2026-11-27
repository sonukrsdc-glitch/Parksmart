const router = require('express').Router();
const { Reservation, ParkingSession, RatePlan, Slot } = require('../models');
const { protect, allow, canManageFacility } = require('../middleware/auth');
const { h, err, audit } = require('../util');
const { createReservation } = require('../services/reservation');
const { calculateFee } = require('../services/pricing');

const populate = (q) => q.populate('facilityId', 'name address').populate('slotId', 'slotCode category floor').populate('vehicleId', 'registrationNumber vehicleType');
const isStaff = (u) => u.role === 'staff' || u.role === 'admin';

router.post('/reservations', protect, allow('customer'), h(async (req, res) => {
  const r = await createReservation(req.user, req.body);
  await audit(req.user._id, 'Reservation', r._id, 'create', null, { status: r.status });
  res.status(201).json(await populate(Reservation.findById(r._id)));
}));
router.get('/reservations/my', protect, h(async (req, res) => res.json(await populate(Reservation.find({ userId: req.user._id }).sort('-startTime')))));

// Staff: facility reservations + lookup by booking reference
router.get('/reservations', protect, allow('staff', 'admin'), h(async (req, res) => {
  const f = req.user.role === 'admin' ? {} : { facilityId: { $in: req.user.facilities } };
  if (req.query.status) f.status = req.query.status;
  res.json(await populate(Reservation.find(f).sort('-startTime').limit(100)));
}));
router.get('/reservations/ref/:ref', protect, allow('staff', 'admin'), h(async (req, res) => {
  const r = await populate(Reservation.findOne({ bookingReference: req.params.ref.trim().toUpperCase() }));
  if (!r) throw err(404, 'Booking not found');
  if (!canManageFacility(req.user, r.facilityId._id)) throw err(403, 'Booking belongs to another facility');
  res.json(r);
}));
router.get('/reservations/:id', protect, h(async (req, res) => {
  const r = await populate(Reservation.findById(req.params.id)); if (!r) throw err(404, 'Booking not found');
  if (String(r.userId) !== String(req.user._id) && !(isStaff(req.user) && canManageFacility(req.user, r.facilityId._id))) throw err(403, 'Not your booking');
  res.json(r);
}));
// Cancel: owner only, before start time (atomic status transition)
router.patch('/reservations/:id', protect, h(async (req, res) => {
  if (req.body.status !== 'cancelled') throw err(400, 'Only cancellation is supported');
  const r = await Reservation.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id, status: { $in: ['pending', 'confirmed'] }, startTime: { $gt: new Date() } },
    { status: 'cancelled' }, { new: true });
  if (!r) throw err(400, 'Cannot cancel: not your booking, already started, or not cancellable');
  await audit(req.user._id, 'Reservation', r._id, 'cancel', 'confirmed', 'cancelled'); res.json(r);
}));

router.post('/reservations/:id/check-in', protect, allow('staff', 'admin'), h(async (req, res) => {
  const r = await Reservation.findById(req.params.id); if (!r) throw err(404, 'Booking not found');
  if (!canManageFacility(req.user, r.facilityId)) throw err(403, 'Not assigned to this facility');
  const now = new Date(), early = new Date(r.startTime.getTime() - 30 * 60000);
  if (now < early) throw err(400, 'Too early: check-in opens 30 minutes before start');
  if (now > r.endTime) throw err(400, 'Booking window has ended');
  const slot = await Slot.findById(r.slotId); if (slot.status !== 'available') throw err(409, 'Slot is out of service');
  const upd = await Reservation.findOneAndUpdate({ _id: r._id, status: 'confirmed' }, { status: 'checked_in' }, { new: true }); // blocks duplicate check-in
  if (!upd) throw err(409, `Cannot check in: booking is ${r.status}`);
  const rp = await RatePlan.findOne({ facilityId: r.facilityId, category: slot.category, effectiveFrom: { $lte: now } }).sort('-effectiveFrom')
    || await RatePlan.findOne({ facilityId: r.facilityId, category: 'car' }).sort('-effectiveFrom');
  if (!rp) { await Reservation.updateOne({ _id: r._id }, { status: 'confirmed' }); throw err(400, 'No rate plan configured for this facility'); }
  const s = await ParkingSession.create({ reservationId: r._id, facilityId: r.facilityId, actualEntryAt: now, rateSnapshot: rp.toObject() });
  await audit(req.user._id, 'Reservation', r._id, 'check-in', 'confirmed', 'checked_in');
  res.json(s);
}));
router.post('/reservations/:id/check-out', protect, allow('staff', 'admin'), h(async (req, res) => {
  const s = await ParkingSession.findOne({ reservationId: req.params.id, status: 'open' }); if (!s) throw err(400, 'No open session for this booking');
  if (!canManageFacility(req.user, s.facilityId)) throw err(403, 'Not assigned to this facility');
  const exit = new Date(), calc = calculateFee(s.rateSnapshot, s.actualEntryAt, exit); // server timestamps only
  let { finalFee } = calc, breakdown = calc.breakdown;
  if (req.body.overrideFee != null) {
    if (!req.body.reason) throw err(400, 'A reason is required for a fee override');
    await audit(req.user._id, 'ParkingSession', s._id, 'fee-override', finalFee, +req.body.overrideFee, req.body.reason);
    breakdown = [...breakdown, { label: `Manual override (${req.body.reason})`, amount: +req.body.overrideFee - finalFee }]; finalFee = +req.body.overrideFee;
  }
  Object.assign(s, { actualExitAt: exit, durationMinutes: calc.durationMinutes, billableMinutes: calc.billableMinutes, breakdown, finalFee, status: 'closed',
    paymentMethod: req.body.paymentMethod === 'demo' ? 'demo' : 'cash', paymentStatus: req.body.paymentStatus === 'pending' ? 'pending' : 'paid' });
  await s.save(); await Reservation.updateOne({ _id: req.params.id }, { status: 'completed' });
  await audit(req.user._id, 'Reservation', s.reservationId, 'check-out', 'checked_in', 'completed'); res.json(s);
}));
router.get('/sessions/open', protect, allow('staff', 'admin'), h(async (req, res) => {
  const f = { status: 'open' }; if (req.user.role === 'staff') f.facilityId = { $in: req.user.facilities };
  res.json(await ParkingSession.find(f).populate({ path: 'reservationId', populate: [{ path: 'vehicleId', select: 'registrationNumber' }, { path: 'slotId', select: 'slotCode' }] }));
}));
router.get('/sessions/:id/receipt', protect, h(async (req, res) => {
  const s = await ParkingSession.findById(req.params.id).populate({ path: 'reservationId', populate: [{ path: 'vehicleId', select: 'registrationNumber' }, { path: 'facilityId', select: 'name address' }, { path: 'slotId', select: 'slotCode' }] });
  if (!s) throw err(404, 'Session not found');
  const r = s.reservationId;
  if (String(r.userId) !== String(req.user._id) && !(isStaff(req.user) && canManageFacility(req.user, s.facilityId))) throw err(403, 'Not allowed');
  res.json(s);
}));
module.exports = router;
