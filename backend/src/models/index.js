const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const ref = (r, extra = {}) => ({ type: Schema.Types.ObjectId, ref: r, ...extra });
const T = { timestamps: true };

const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'staff', 'admin'], default: 'customer' },
  status: { type: String, enum: ['active', 'blocked', 'suspended'], default: 'active' },
  facilities: [ref('Facility')], // assigned facilities (staff)
}, T));

const Vehicle = model('Vehicle', new Schema({
  userId: ref('User', { required: true, index: true }),
  registrationNumber: { type: String, required: true, uppercase: true, trim: true },
  vehicleType: { type: String, enum: ['car', 'motorcycle'], default: 'car' },
  make: String, model: String,
}, T));

const Facility = model('Facility', new Schema({
  name: { type: String, required: true, trim: true },
  address: String, area: { type: String, index: true },
  location: { lat: Number, lng: Number },
  contact: String, description: String, rules: String,
  openTime: { type: String, default: '06:00' }, closeTime: { type: String, default: '23:00' }, // HH:mm facility local
  tzOffsetMin: { type: Number, default: 330 }, // facility timezone offset from UTC (IST)
  status: { type: String, enum: ['active', 'inactive', 'closed'], default: 'active' },
}, T));

const slotSchema = new Schema({
  facilityId: ref('Facility', { required: true }),
  slotCode: { type: String, required: true, trim: true },
  category: { type: String, enum: ['car', 'motorcycle', 'accessible', 'ev'], default: 'car' },
  floor: { type: String, default: 'G' },
  status: { type: String, enum: ['available', 'out_of_service', 'blocked'], default: 'available' },
}, T);
slotSchema.index({ facilityId: 1, slotCode: 1 }, { unique: true });
const Slot = model('Slot', slotSchema);

const RatePlan = model('RatePlan', new Schema({
  facilityId: ref('Facility', { required: true, index: true }),
  category: { type: String, enum: ['car', 'motorcycle', 'accessible', 'ev'], default: 'car' },
  firstHourRate: { type: Number, required: true, min: 0 },
  extraHourRate: { type: Number, required: true, min: 0 },
  graceMinutes: { type: Number, default: 10, min: 0 },
  minCharge: { type: Number, default: 0 },
  dailyCap: { type: Number, default: 0 }, // 0 = no cap
  effectiveFrom: { type: Date, default: Date.now },
}, T));

const resSchema = new Schema({
  userId: ref('User', { required: true, index: true }),
  facilityId: ref('Facility', { required: true }),
  slotId: ref('Slot', { required: true }),
  vehicleId: ref('Vehicle', { required: true }),
  startTime: { type: Date, required: true }, endTime: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show'], default: 'confirmed' },
  bookingReference: { type: String, unique: true, required: true },
}, T);
resSchema.index({ slotId: 1, status: 1, startTime: 1, endTime: 1 });
resSchema.index({ facilityId: 1, startTime: 1 });
const Reservation = model('Reservation', resSchema);

const ParkingSession = model('ParkingSession', new Schema({
  reservationId: ref('Reservation', { required: true, unique: true }),
  facilityId: ref('Facility', { required: true, index: true }),
  actualEntryAt: { type: Date, required: true }, actualExitAt: Date,
  rateSnapshot: Object, durationMinutes: Number, billableMinutes: Number,
  breakdown: [{ label: String, amount: Number }],
  finalFee: { type: Number, default: 0 },
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
  paymentStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  paymentMethod: { type: String, enum: ['cash', 'demo'], default: 'cash' },
}, T));

const AuditLog = model('AuditLog', new Schema({
  actorId: ref('User'), entityType: String, entityId: Schema.Types.ObjectId, action: String,
  previousValue: Schema.Types.Mixed, newValue: Schema.Types.Mixed, reason: String,
}, T));

module.exports = { User, Vehicle, Facility, Slot, RatePlan, Reservation, ParkingSession, AuditLog };
