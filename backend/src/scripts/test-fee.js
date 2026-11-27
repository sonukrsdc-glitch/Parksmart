const assert = require('assert');
const { calculateFee } = require('../services/pricing');
const plan = { firstHourRate: 30, extraHourRate: 20, graceMinutes: 10, minCharge: 0, dailyCap: 0 };
const t = (h, m) => new Date(Date.UTC(2026, 0, 1, h, m));
let r = calculateFee(plan, t(10, 5), t(12, 20)); assert.strictEqual(r.finalFee, 70); assert.strictEqual(r.billableMinutes, 125); // spec example
r = calculateFee(plan, t(10, 0), t(10, 8)); assert.strictEqual(r.finalFee, 0);               // inside grace
r = calculateFee(plan, t(10, 0), t(11, 0)); assert.strictEqual(r.finalFee, 30);              // exactly 1h
r = calculateFee({ ...plan, dailyCap: 100 }, t(0, 0), t(23, 0)); assert.strictEqual(r.finalFee, 100); // cap
const ex = { startTime: 10, endTime: 12 }, conflict = (s, e) => ex.startTime < e && ex.endTime > s;
assert.strictEqual(conflict(12, 14), false); // back-to-back allowed [start,end)
assert.strictEqual(conflict(11, 13), true);
console.log('All fee/interval tests passed');
