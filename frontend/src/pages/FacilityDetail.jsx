import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../App.jsx';
import SlotMap from '../components/SlotMap.jsx';

const pad = (n) => String(n).padStart(2, '0');
const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export default function FacilityDetail() {
  const { id } = useParams(); const { user } = useAuth(); const nav = useNavigate();
  const [fac, setFac] = useState(null); const [vehicles, setVehicles] = useState([]); const [slots, setSlots] = useState([]);
  const soon = new Date(Date.now() + 3600e3); soon.setMinutes(0);
  const [start, setStart] = useState(local(soon)); const [end, setEnd] = useState(local(new Date(soon.getTime() + 2 * 3600e3)));
  const [gen, setGen] = useState(0); const [vehicleId, setVehicleId] = useState(''); const [slotId, setSlotId] = useState('');
  const [msg, setMsg] = useState({ t: '', ok: false }); const [newV, setNewV] = useState({ registrationNumber: '', vehicleType: 'car' });

  useEffect(() => { api.get('/facilities/' + id).then((r) => setFac(r.data)); }, [id]);
  useEffect(() => { if (user?.role === 'customer') api.get('/vehicles').then((r) => { setVehicles(r.data); if (r.data[0]) setVehicleId(r.data[0]._id); }); }, [user]);
  const check = async () => {
    setSlotId(''); setMsg({ t: '' });
    try { setSlots((await api.get(`/facilities/${id}/availability`, { params: { start: new Date(start).toISOString(), end: new Date(end).toISOString() } })).data.slots); setGen((g) => g + 1); }
    catch (e) { setMsg({ t: errMsg(e) }); }
  };
  useEffect(() => { check(); /* eslint-disable-next-line */ }, [id]);
  const vehicle = vehicles.find((v) => v._id === vehicleId);
  const fits = (s) => vehicle ? (vehicle.vehicleType === 'motorcycle' ? s.category === 'motorcycle' : s.category !== 'motorcycle') : true;
  const picked = slots.find((s) => s._id === slotId);
  const book = async () => {
    try {
      const r = await api.post('/reservations', { facilityId: id, vehicleId, slotId: slotId || undefined, category: vehicle?.vehicleType === 'motorcycle' ? 'motorcycle' : 'car', startTime: new Date(start).toISOString(), endTime: new Date(end).toISOString() });
      setMsg({ t: 'Booked! Reference ' + r.data.bookingReference, ok: true }); setTimeout(() => nav('/bookings'), 1200);
    } catch (e) { setMsg({ t: errMsg(e) }); check(); }
  };
  const addVehicle = async (e) => { e.preventDefault(); try { const r = await api.post('/vehicles', newV); setVehicles([...vehicles, r.data]); setVehicleId(r.data._id); setNewV({ ...newV, registrationNumber: '' }); } catch (er) { setMsg({ t: errMsg(er) }); } };
  if (!fac) return <p>Loading…</p>;
  return (
    <>
      <div className="fhead"><div className="psign">P</div><h2>{fac.name}</h2></div>
      <div className="chips"><span className="chip">{fac.address}{fac.area ? ', ' + fac.area : ''}</span><span className="chip">Open {fac.openTime}–{fac.closeTime}</span>{fac.contact && <span className="chip">{fac.contact}</span>}</div>
      {fac.description && <p className="muted">{fac.description}</p>}
      <div className="rates">{fac.rates.map((r) => (
        <div className="rate" key={r._id}><b>{r.category}</b><span>₹{r.firstHourRate} first hour · ₹{r.extraHourRate}/extra hour</span><span>{r.graceMinutes}-min grace{r.dailyCap ? ` · daily cap ₹${r.dailyCap}` : ''}</span></div>))}</div>

      <div className="split">
        <div>
          <div className="card row">
            <label>From<input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label>To<input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
            <button onClick={check}>Show bays</button>
          </div>
          <SlotMap key={gen} slots={slots} selectedId={slotId} onSelect={setSlotId} fits={fits} />
          <p className="muted">Tap a green bay to choose it, or leave it unselected and we’ll assign one.</p>
        </div>

        <aside className="card ticket">
          {user?.role === 'customer' ? (
            <>
              <h3>Your ticket</h3>
              <div className={'pick' + (picked ? '' : ' none')}>{picked ? <><span>Bay {picked.slotCode}</span><small>{picked.category}</small></> : 'Auto-assign a bay'}</div>
              {vehicles.length > 0 && <label>Vehicle<select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>{vehicles.map((v) => <option key={v._id} value={v._id}>{v.registrationNumber} ({v.vehicleType})</option>)}</select></label>}
              <hr className="sep" />
              <form className="row" onSubmit={addVehicle}>
                <input style={{ flex: 1, minWidth: 0 }} placeholder="Add vehicle reg. no." value={newV.registrationNumber} onChange={(e) => setNewV({ ...newV, registrationNumber: e.target.value })} required />
                <select value={newV.vehicleType} onChange={(e) => setNewV({ ...newV, vehicleType: e.target.value })}><option value="car">Car</option><option value="motorcycle">Bike</option></select>
                <button style={{ width: 'auto' }}>Add</button>
              </form>
              <hr className="sep" />
              <button disabled={!vehicleId} onClick={book}>Reserve this bay</button>
            </>
          ) : <p><i>{user ? 'Only customers can book.' : 'Login as a customer to reserve.'}</i></p>}
          {msg.t && <p className={msg.ok ? 'ok' : 'err'}>{msg.t}</p>}
        </aside>
      </div>
    </>
  );
}
