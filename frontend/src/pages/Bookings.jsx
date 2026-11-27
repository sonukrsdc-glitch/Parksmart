import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import api, { errMsg, fmt } from '../api.js';

export default function Bookings() {
  const [list, setList] = useState([]); const [error, setError] = useState('');
  const load = () => api.get('/reservations/my').then((r) => setList(r.data)).catch((e) => setError(errMsg(e)));
  useEffect(() => { load(); }, []);
  const cancel = async (id) => { try { await api.patch('/reservations/' + id, { status: 'cancelled' }); load(); } catch (e) { setError(errMsg(e)); } };
  return (
    <>
      <h2>My bookings</h2>{error && <p className="err">{error}</p>}
      {list.length === 0 && <p>No bookings yet.</p>}
      <div className="grid">{list.map((r) => (
        <div className="card" key={r._id} style={{ borderTop: "5px solid var(--sign)" }}>
          <h3>{r.facilityId?.name}</h3>
          <p>Slot <b>{r.slotId?.slotCode}</b> · {r.vehicleId?.registrationNumber}</p>
          <p>{fmt(r.startTime)} → {fmt(r.endTime)}</p>
          <p>Status: <span className={'badge ' + r.status}>{r.status.replace('_', ' ')}</span></p>
          <p>Ref: <b>{r.bookingReference}</b></p>
          {['confirmed', 'checked_in'].includes(r.status) && <QRCodeSVG value={r.bookingReference} size={110} />}
          {r.status === 'confirmed' && new Date(r.startTime) > new Date() && <p><button onClick={() => cancel(r._id)}>Cancel</button></p>}
        </div>))}</div>
    </>
  );
}
