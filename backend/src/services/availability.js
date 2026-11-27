const { Slot, Reservation } = require('../models');
const { err } = require('../util');
const ACTIVE = ['pending', 'confirmed', 'checked_in'];

// Intervals are [start, end). Conflict: existing.start < req.end AND existing.end > req.start
const busySlotIds = (facilityId, start, end) =>
  Reservation.find({ facilityId, status: { $in: ACTIVE }, startTime: { $lt: end }, endTime: { $gt: start } }).distinct('slotId');

async function slotsWithAvailability(facilityId, start, end, category) {
  const busy = new Set((await busySlotIds(facilityId, start, end)).map(String));
  const q = { facilityId }; if (category) q.category = category;
  const slots = await Slot.find(q).sort('slotCode').lean();
  return slots.map((s) => ({ ...s, available: s.status === 'available' && !busy.has(String(s._id)) }));
}
const toMin = (hhmm) => { const [a, b] = hhmm.split(':').map(Number); return a * 60 + b; };
function assertOpen(facility, start, end) {
  if (facility.status !== 'active') throw err(400, `Facility is ${facility.status}`);
  const loc = (d) => { const x = new Date(d.getTime() + facility.tzOffsetMin * 60000); return { day: x.toISOString().slice(0, 10), min: x.getUTCHours() * 60 + x.getUTCMinutes() }; };
  const s = loc(start), e = loc(end);
  if (s.day !== e.day) throw err(400, 'Booking must be within a single day (facility local time)');
  if (s.min < toMin(facility.openTime) || e.min > toMin(facility.closeTime))
    throw err(400, `Facility is open ${facility.openTime}-${facility.closeTime}`);
}
function parseWindow(startStr, endStr) {
  const start = new Date(startStr), end = new Date(endStr);
  if (isNaN(start) || isNaN(end)) throw err(400, 'Valid start and end times are required');
  if (end <= start) throw err(400, 'End time must be after start time');
  return { start, end };
}
module.exports = { busySlotIds, slotsWithAvailability, assertOpen, parseWindow, ACTIVE };
