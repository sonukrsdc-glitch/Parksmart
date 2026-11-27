const dns = require('dns');
const mongoose = require('mongoose');

// Some routers/ISPs/networks refuse the DNS SRV lookup that mongodb+srv:// needs (querySrv ECONNREFUSED).
// 1) Try public DNS for Node's lookups (override with DNS_SERVERS in .env, or DNS_SERVERS=system to disable).
const servers = (process.env.DNS_SERVERS || '8.8.8.8,1.1.1.1').trim();
if (servers.toLowerCase() !== 'system') dns.setServers(servers.split(',').map((s) => s.trim()).filter(Boolean));

// 2) If that still fails, resolve the SRV/TXT records over HTTPS (port 443, DNS-over-HTTPS) and connect
//    with the equivalent standard mongodb:// string.
const DOH = ['https://dns.google/resolve', 'https://cloudflare-dns.com/dns-query'];
async function doh(name, type) {
  let last;
  for (const base of DOH) {
    try {
      const r = await fetch(`${base}?name=${encodeURIComponent(name)}&type=${type}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(8000) });
      const j = await r.json();
      if (j.Answer && j.Answer.length) return j.Answer.map((a) => a.data);
      last = new Error(`No ${type} records for ${name}`);
    } catch (e) { last = e; }
  }
  throw last;
}
async function srvToStandardUri(uri) {
  const u = new URL(uri);
  const srv = await doh(`_mongodb._tcp.${u.hostname}`, 'SRV');
  const hosts = srv.map((d) => { const [, , port, host] = d.trim().split(/\s+/); return `${host.replace(/\.$/, '')}:${port}`; }).join(',');
  const params = new URLSearchParams();
  try { // TXT record carries authSource / replicaSet
    const txt = (await doh(u.hostname, 'TXT')).join('&').replace(/"\s*"/g, '').replace(/"/g, '');
    new URLSearchParams(txt).forEach((v, k) => params.set(k, v));
  } catch { /* optional */ }
  u.searchParams.forEach((v, k) => params.set(k, v));
  if (!params.has('tls') && !params.has('ssl')) params.set('tls', 'true');
  const auth = u.username ? `${u.username}${u.password ? ':' + u.password : ''}@` : '';
  return `mongodb://${auth}${hosts}${u.pathname || '/'}?${params.toString()}`;
}

async function connectDB() {
  const opts = { serverSelectionTimeoutMS: 15000 };
  try {
    await mongoose.connect(process.env.MONGO_URI, opts);
  } catch (e) {
    if (!/^mongodb\+srv:/i.test(process.env.MONGO_URI) || !/querySrv|querytxt|ECONNREFUSED|ENOTFOUND|ETIMEOUT|ESERVFAIL/i.test(e.message)) throw e;
    console.warn('SRV DNS lookup failed (' + e.message + '). Retrying via DNS-over-HTTPS...');
    await mongoose.disconnect().catch(() => {});
    await mongoose.connect(await srvToStandardUri(process.env.MONGO_URI), opts);
  }
  return mongoose.connection;
}
function explain(e) {
  const m = e.message || '';
  if (/querySrv|ENOTFOUND|ECONNREFUSED|No SRV/i.test(m)) console.error('Hint: DNS is being blocked on this network. Try a phone hotspot, or use the standard (non-SRV) connection string from Atlas (see README).');
  else if (/auth/i.test(m)) console.error('Hint: wrong username/password (URL-encode special characters, e.g. @ -> %40), or the user lacks permissions.');
  else if (/timed out|ReplicaSetNoPrimary|Server selection/i.test(m)) console.error('Hint: in Atlas > Network Access, add your current IP address (or 0.0.0.0/0 for testing). If you are on a restricted network, port 27017 may be blocked - try a hotspot.');
}
module.exports = { connectDB, explain, srvToStandardUri };
