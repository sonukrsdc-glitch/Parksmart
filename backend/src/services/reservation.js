const crypto = require('crypto');
const { Slot, Reservation, Facility, Vehicle } = require('../models');
const { err, withLock } = require('../util');
const { busySlotIds, slotsWithAvailability, assertOpen, parseWindow } = require('./availability');

const okCategories = { car: ['car', 'accessible', 'ev'], motorcycle: ['motorcycle'] };

async function createReservation(user, { facilityId, vehicleId, slotId, category, startTime, endTime }) {
  const { start, end } = parseWindow(startTime, endTime);
  if (start < new Date(Date.now() - 5 * 60000)) throw err(400, 'Start time is in the past');
  const [facility, vehicle] = await Promise.all([Facility.findById(facilityId), Vehicle.findOne({ _id: vehicleId, userId: user._id })]);
  if (!facility) throw err(404, 'Facility not found');
  if (!vehicle) throw err(400, 'Select one of your own vehicles');
  assertOpen(facility, start, end);
  const allowed = okCategories[vehicle.vehicleType];
  if (!allowed.includes(category || allowed[0])) throw err(400, `A ${vehicle.vehicleType} cannot use ${category} slots`);

  // Per-facility lock + conflict re-check immediately before insert (check and create are serialized)
  return withLock('fac:' + facilityId, async () => {
    let slot;
    if (slotId) {
      slot = await Slot.findOne({ _id: slotId, facilityId });
      if (!slot || !allowed.includes(slot.category)) throw err(400, 'Slot not valid for this vehicle');
      if (slot.status !== 'available') throw err(409, 'Slot is not in service');
      const busy = (await busySlotIds(facilityId, start, end)).map(String);
      if (busy.includes(String(slot._id))) throw err(409, 'Slot is already reserved for that time window');
    } else {
      const free = (await slotsWithAvailability(facilityId, start, end, category || allowed[0])).filter((s) => s.available);
      if (!free.length) throw err(409, 'No slots available for that time window');
      slot = free[0];
    }
    return Reservation.create({
      userId: user._id, facilityId, slotId: slot._id, vehicleId, startTime: start, endTime: end,
      status: 'confirmed', bookingReference: 'PS-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
    });
  });
}
module.exports = { createReservation };
