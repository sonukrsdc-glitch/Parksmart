const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { h, err } = require('../util');

const protect = h(async (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) throw err(401, 'Authentication required');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); } catch { throw err(401, 'Invalid or expired token'); }
  const user = await User.findById(payload.id);
  if (!user) throw err(401, 'User not found');
  if (user.status !== 'active') throw err(403, `Account is ${user.status}`);
  req.user = user; next();
});
const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(err(403, 'You are not allowed to do this'));
// admin: any facility; staff: only assigned facilities
const canManageFacility = (user, facilityId) =>
  user.role === 'admin' || (user.role === 'staff' && user.facilities.some((f) => String(f) === String(facilityId)));
const errorHandler = (e, req, res, next) => {
  if (e.name === 'ValidationError') e.status = 400;
  if (e.code === 11000) { e.status = 409; e.message = 'Duplicate value: ' + Object.keys(e.keyPattern || {}).join(', '); }
  if (e.name === 'CastError') { e.status = 400; e.message = 'Invalid id'; }
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ message: e.status ? e.message : 'Server error' });
};
module.exports = { protect, allow, canManageFacility, errorHandler };
