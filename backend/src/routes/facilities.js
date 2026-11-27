const router = require('express').Router();
const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const { Facility, Slot, RatePlan } = require('../models');
const { protect, allow, canManageFacility } = require('../middleware/auth');
const { h, err, audit } = require('../util');
const { slotsWithAvailability, parseWindow } = require('../services/availability');

// Search: ?q&area&category&maxPrice&sort&page&limit (public)
router.get('/facilities', h(async (req, res) => {
  const { q, area, category, maxPrice, sort = 'name' } = req.query;
  const page = Math.max(1, +req.query.page || 1), limit = Math.min(50, +req.query.limit || 9);
  const f = { status: 'active' };
  if (q) f.$or = [{ name: new RegExp(esc(q), 'i') }, { address: new RegExp(esc(q), 'i') }, { area: new RegExp(esc(q), 'i') }];
  if (area) f.area = new RegExp(esc(area), 'i');
  if (category) f._id = { $in: await Slot.distinct('facilityId', { category, status: 'available' }) };
  if (maxPrice) {
    const ok = (await RatePlan.distinct('facilityId', { firstHourRate: { $lte: +maxPrice } })).map(String);
    f._id = f._id ? { $in: f._id.$in.filter((i) => ok.includes(String(i))) } : { $in: ok };
  }
  const [total, items] = await Promise.all([
    Facility.countDocuments(f),
    Facility.find(f).sort(sort === 'name' ? 'name' : '-createdAt').skip((page - 1) * limit).limit(limit).lean(),
  ]);
  for (const it of items) {
    it.capacity = await Slot.countDocuments({ facilityId: it._id });
    const rp = await RatePlan.find({ facilityId: it._id }).sort('firstHourRate').limit(1).lean();
    it.fromRate = rp[0]?.firstHourRate;
  }
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
}));
router.get('/facilities/:id', h(async (req, res) => {
  const fac = await Facility.findById(req.params.id).lean();
  if (!fac) throw err(404, 'Facility not found');
  fac.rates = await RatePlan.find({ facilityId: fac._id }).sort('-effectiveFrom').lean();
  res.json(fac);
}));
router.post('/facilities', protect, allow('admin'), h(async (req, res) => {
  const f = await Facility.create(req.body); await audit(req.user._id, 'Facility', f._id, 'create', null, f.toObject());
  res.status(201).json(f);
}));
router.patch('/facilities/:id', protect, allow('admin', 'staff'), h(async (req, res) => {
  if (!canManageFacility(req.user, req.params.id)) throw err(403, 'Not assigned to this facility');
  const allowed = req.user.role === 'admin' ? req.body : { status: req.body.status, rules: req.body.rules };
  const prev = await Facility.findById(req.params.id); if (!prev) throw err(404, 'Facility not found');
  const f = await Facility.findByIdAndUpdate(req.params.id, allowed, { new: true, runValidators: true });
  await audit(req.user._id, 'Facility', f._id, 'update', prev.toObject(), f.toObject()); res.json(f);
}));

// Slots. POST accepts one slot, or bulk {prefix, count, category, floor}
router.get('/facilities/:id/slots', protect, allow('admin', 'staff'), h(async (req, res) => res.json(await Slot.find({ facilityId: req.params.id }).sort('slotCode'))));
router.post('/facilities/:id/slots', protect, allow('admin'), h(async (req, res) => {
  const { prefix, count, category, floor, slotCode } = req.body;
  const docs = slotCode ? [{ slotCode }] : Array.from({ length: +count || 0 }, (_, i) => ({ slotCode: `${prefix || 'A'}-${String(i + 1).padStart(2, '0')}` }));
  if (!docs.length) throw err(400, 'Provide slotCode or prefix+count');
  res.status(201).json(await Slot.insertMany(docs.map((d) => ({ ...d, facilityId: req.params.id, category, floor }))));
}));
router.patch('/slots/:id/status', protect, allow('admin', 'staff'), h(async (req, res) => {
  const slot = await Slot.findById(req.params.id); if (!slot) throw err(404, 'Slot not found');
  if (!canManageFacility(req.user, slot.facilityId)) throw err(403, 'Not assigned to this facility');
  if (!['available', 'out_of_service', 'blocked'].includes(req.body.status)) throw err(400, 'Invalid status');
  if (!req.body.reason) throw err(400, 'A reason is required');
  const prev = slot.status; slot.status = req.body.status; await slot.save();
  await audit(req.user._id, 'Slot', slot._id, 'status', prev, slot.status, req.body.reason); res.json(slot);
}));

// Time-window availability (public)
router.get('/facilities/:id/availability', h(async (req, res) => {
  const { start, end } = parseWindow(req.query.start, req.query.end);
  res.json({ slots: await slotsWithAvailability(req.params.id, start, end, req.query.category) });
}));

// Rate plans (new row = new version; old plans retained)
router.get('/rate-plans', h(async (req, res) => res.json(await RatePlan.find(req.query.facilityId ? { facilityId: req.query.facilityId } : {}).sort('-effectiveFrom'))));
router.post('/rate-plans', protect, allow('admin'), h(async (req, res) => {
  const rp = await RatePlan.create(req.body); await audit(req.user._id, 'RatePlan', rp._id, 'create', null, rp.toObject(), req.body.reason || 'rate change');
  res.status(201).json(rp);
}));
module.exports = router;
