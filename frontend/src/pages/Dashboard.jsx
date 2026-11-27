import React, { useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';
import { useAuth } from '../App.jsx';
import SlotMap from '../components/SlotMap.jsx';

function LiveMap() {
  const { user } = useAuth();
  const [facs, setFacs] = useState([]); const [fid, setFid] = useState(''); const [slots, setSlots] = useState([]);
  useEffect(() => {
    api.get('/facilities', { params: { limit: 50 } }).then((r) => {
      const mine = (user.facilities || []).map(String);
      const items = user.role === 'admin' ? r.data.items : r.data.items.filter((f) => mine.includes(String(f._id)));
      setFacs(items); if (items[0]) setFid(items[0]._id);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!fid) return;
    const load = () => { const s = new Date(); api.get(`/facilities/${fid}/availability`, { params: { start: s.toISOString(), end: new Date(s.getTime() + 3600e3).toISOString() } }).then((r) => setSlots(r.data.slots)).catch(() => {}); };
    load(); const t = setInterval(load, 15000); return () => clearInterval(t);
  }, [fid]);
  if (!facs.length) return null;
  return (
    <>
      <div className="row" style={{ marginTop: 22 }}><h3 style={{ margin: 0 }}>Live bay view</h3>
        <select value={fid} onChange={(e) => setFid(e.target.value)}>{facs.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}</select>
        <small>taken = occupied or reserved in the next 60 min</small></div>
      <SlotMap slots={slots} readOnly />
    </>
  );
}

export default function Dashboard() {
  const [d, setD] = useState(null); const [error, setError] = useState('');
  const load = () => api.get('/dashboard/summary').then((r) => setD(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  if (error) return <p className="err">{error}</p>; if (!d) return <p>Loading…</p>;
  const cards = [['Total slots', d.slots.total], ['Available', d.slots.available], ['Reserved now', d.slots.reserved], ['Occupied', d.slots.occupied], ['Out of service', d.slots.outOfService],
    ['Occupancy', d.occupancyRate + '%'], ['Active sessions', d.activeSessions], ['Upcoming bookings', d.upcomingBookings], ['Cancellations (30d)', d.cancellations], ['No-shows (30d)', d.noShows], ['Avg duration', d.avgDurationMinutes + ' min'], ['Revenue (30d)', '₹' + d.revenueTotal]];
  return (
    <>
      <h2>Operations dashboard</h2>
      <div className="grid4">{cards.map(([k, v]) => (
        <div className="card stat" key={k}><small>{k}</small><h2>{v}</h2>{k === 'Occupancy' && <div className="occ"><i style={{ width: d.occupancyRate + '%' }} /></div>}</div>))}</div>
      <LiveMap />
      <h3 style={{ marginTop: 22 }}>Revenue by day</h3>
      <div className="card"><table><thead><tr><th>Date</th><th>Payment</th><th>Sessions</th><th>Amount</th></tr></thead><tbody>
        {d.revenue.map((r, i) => <tr key={i}><td>{r.day}</td><td>{r.paymentStatus}</td><td>{r.sessions}</td><td>₹{r.total}</td></tr>)}</tbody></table></div>
    </>
  );
}
