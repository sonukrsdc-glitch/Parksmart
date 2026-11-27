require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB, explain } = require('../db');
(async () => {
  if (!process.env.MONGO_URI) { console.error('MONGO_URI missing in backend/.env'); process.exit(1); }
  const c = await connectDB();
  await c.db.admin().ping();
  console.log('OK - connected to ' + c.host + ', database "' + c.name + '"');
  process.exit(0);
})().catch((e) => { console.error('FAILED:', e.message); explain(e); process.exit(1); });
