import React, { useEffect, useState } from 'react';
import api, { errMsg, fmt } from '../api.js';

export default function Staff() {
  const [ref, setRef] = useState(''); const [booking, setBooking] = useState(null); const [open, setOpen] = useState([]);
  const [msg, setMsg] = useState({ t: '', ok: false }); const [receipt, setReceipt] = useState(null); const [pay, setPay] = useState('cash');
  const load = () => api.get('/sessions/open').then((r) => setOpen(r.data));
  useEffect(() => { load(); }, []);
  const lookup = async (e) => { e.preventDefault(); setMsg({ t: '' }); setBooking(null); try { setBooking((await api.get('/reservations/ref/' + ref.trim())).data); } catch (er) { setMsg({ t: errMsg(er) }); } };
  const checkIn = async () => { try { await api.post(`/reservations/${booking._id}/check-in`); setMsg({ t: 'Checked in', ok: true }); setBooking(null); setRef(''); load(); } catch (e) { setMsg({ t: errMsg(e) }); } };
  const checkOut = async (resId) => { try { const s = (await api.post(`/reservations/${resId}/check-out`, { paymentMethod: pay, paymentStatus: 'paid' })).data; setReceipt(s); load(); } catch (e) { setMsg({ t: errMsg(e) }); } };
  return (
    <>
      <h2>Vehicle entry & exit</h2>
      <form className="card row" onSubmit={lookup}><input placeholder="Booking reference (e.g. PS-1A2B3C4D)" value={ref} onChange={(e) => setRef(e.target.value)} required /><button>Find booking</button></form>
      {msg.t && <p className={msg.ok ? 'ok' : 'err'}>{msg.t}</p>}
      {booking && <div className="card"><p><b>{booking.bookingReference}</b> · {booking.facilityId?.name} · Slot {booking.slotId?.slotCode} · {booking.vehicleId?.registrationNumber}</p>
        <p>{fmt(booking.startTime)} → {fmt(booking.endTime)} · {booking.status}</p>{booking.status === 'confirmed' && <button onClick={checkIn}>Check in</button>}</div>}
      <h3>Active sessions</h3>
      <label>Payment method <select value={pay} onChange={(e) => setPay(e.target.value)}><option value="cash">Cash</option><option value="demo">Demo</option></select></label>
      {open.length === 0 && <p>No vehicles inside.</p>}
      {open.map((s) => <div className="card row" key={s._id}><span>{s.reservationId?.vehicleId?.registrationNumber} · Slot {s.reservationId?.slotId?.slotCode} · in {fmt(s.actualEntryAt)}</span><button onClick={() => checkOut(s.reservationId._id)}>Check out & bill</button></div>)}
      {receipt && <div className="card receipt"><h3>Receipt</h3><p>Duration {receipt.durationMinutes} min (billable {receipt.billableMinutes})</p>
        {receipt.breakdown.map((b, i) => <div key={i}>{b.label}: ₹{b.amount}</div>)}<h3>Total ₹{receipt.finalFee} ({receipt.paymentStatus}, {receipt.paymentMethod})</h3><button onClick={() => setReceipt(null)}>Close</button></div>}
    </>
  );
}
