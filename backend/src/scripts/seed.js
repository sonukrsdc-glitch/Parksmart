require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const M = require('../models');
(async () => {
  await require('../db').connectDB();
  await Promise.all(Object.values(M).map((m) => m.deleteMany({})));
  const hash = await bcrypt.hash('Password@123', 10);
  const f1 = await M.Facility.create({ name: 'City Mall Parking', area: 'Downtown', address: '12 MG Road', location: { lat: 12.97, lng: 77.59 }, contact: '080-1111111', openTime: '06:00', closeTime: '23:00', description: 'Covered parking next to City Mall' });
  const f2 = await M.Facility.create({ name: 'Metro Hospital Parking', area: 'Uptown', address: '5 Health Ave', location: { lat: 12.99, lng: 77.61 }, contact: '080-2222222', openTime: '00:00', closeTime: '23:59', description: '24x7 hospital parking' });
  const mk = (f, prefix, count, category, floor) => Array.from({ length: count }, (_, i) => ({ facilityId: f._id, slotCode: `${prefix}-${String(i + 1).padStart(2, '0')}`, category, floor }));
  await M.Slot.insertMany([...mk(f1, 'A', 8, 'car', 'G'), ...mk(f1, 'B', 4, 'motorcycle', 'G'), ...mk(f1, 'E', 2, 'ev', '1'), ...mk(f2, 'A', 6, 'car', 'G'), ...mk(f2, 'H', 2, 'accessible', 'G'), ...mk(f2, 'M', 4, 'motorcycle', 'G')]);
  for (const f of [f1, f2]) {
    await M.RatePlan.create({ facilityId: f._id, category: 'car', firstHourRate: 30, extraHourRate: 20, graceMinutes: 10, minCharge: 30, dailyCap: 300 });
    await M.RatePlan.create({ facilityId: f._id, category: 'motorcycle', firstHourRate: 10, extraHourRate: 5, graceMinutes: 10, dailyCap: 100 });
  }
  await M.RatePlan.create({ facilityId: f1._id, category: 'ev', firstHourRate: 50, extraHourRate: 30, graceMinutes: 10, dailyCap: 400 });
  await M.RatePlan.create({ facilityId: f2._id, category: 'accessible', firstHourRate: 20, extraHourRate: 10, graceMinutes: 10, dailyCap: 200 });
  await M.User.create([
    { name: 'Admin', email: 'admin@parksmart.com', passwordHash: hash, role: 'admin' },
    { name: 'Staff One', email: 'staff@parksmart.com', passwordHash: hash, role: 'staff', facilities: [f1._id] },
    { name: 'Demo Customer', email: 'customer@parksmart.com', passwordHash: hash, role: 'customer' },
  ]);
  const c = await M.User.findOne({ email: 'customer@parksmart.com' });
  await M.Vehicle.create([{ userId: c._id, registrationNumber: 'KA01AB1234', vehicleType: 'car', make: 'Honda', model: 'City' }, { userId: c._id, registrationNumber: 'KA01XY9999', vehicleType: 'motorcycle', make: 'TVS', model: 'Apache' }]);
  console.log('Seeded. Logins (password Password@123): admin@parksmart.com, staff@parksmart.com, customer@parksmart.com');
  process.exit(0);
})().catch((e) => { console.error('Seed failed:', e.message); require('../db').explain(e); process.exit(1); });
