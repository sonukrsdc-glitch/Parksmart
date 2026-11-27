const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const err = (status, message) => Object.assign(new Error(message), { status });
const { AuditLog } = require('./models');
const audit = (actorId, entityType, entityId, action, previousValue, newValue, reason) =>
  AuditLog.create({ actorId, entityType, entityId, action, previousValue, newValue, reason });
const locks = new Map(); // simple per-key async mutex (single server instance)
async function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  let release; const next = new Promise((r) => (release = r));
  locks.set(key, prev.then(() => next));
  await prev;
  try { return await fn(); } finally { release(); if (locks.get(key) === next) locks.delete(key); }
}
module.exports = { h, err, audit, withLock };
