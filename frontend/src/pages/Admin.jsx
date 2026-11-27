import React, { useEffect, useState } from 'react';
import api, { errMsg, fmt } from '../api.js';

export default function Admin() {
  const [facs, setFacs] = useState([]); const [msg, setMsg] = useState('');
  const [f, setF] = useState({ name: '', address: '', area: '', openTime: '06:00', closeTime: '23:00', contact: '' });
  const [s, setS] = useState({ facilityId: '', prefix: 'A', count: 5, category: 'car', floor: 'G' });
  const [r, setR] = useState({ facilityId: '', category: 'car', firstHourRate: 30, extraHourRate: 20, graceMinutes: 10, minCharge: 0, dailyCap: 0 });
  const [logs, setLogs] = useState([]);
  const load = () => api.get('/facilities', { params: { limit: 50 } }).then((x) => { setFacs(x.data.items); if (!s.facilityId && x.data.items[0]) { setS((o) => ({ ...o, facilityId: x.data.items[0]._id })); setR((o) => ({ ...o, facilityId: x.data.items[0]._id })); } });
  useEffect(() => { load(); api.get('/admin/audit-logs').then((x) => setLogs(x.data)); }, []);
  const run = (fn) => async (e) => { e.preventDefault(); try { await fn(); setMsg('Saved'); load(); } catch (er) { setMsg(errMsg(er)); } };
  const inp = (st, set, k, type = 'text') => <input type={type} value={st[k]} onChange={(e) => set({ ...st, [k]: type === 'number' ? +e.target.value : e.target.value })} placeholder={k} />;
  const sel = (st, set) => <select value={st.facilityId} onChange={(e) => set({ ...st, facilityId: e.target.value })}>{facs.map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}</select>;
  return (
    <>
      <h2>Admin</h2>{msg && <p className="ok">{msg}</p>}
      <form className="card row" onSubmit={run(() => api.post('/facilities', f))}><b>New facility</b>{['name', 'address', 'area', 'contact', 'openTime', 'closeTime'].map((k) => <span key={k}>{inp(f, setF, k)}</span>)}<button>Create</button></form>
      <form className="card row" onSubmit={run(() => api.post(`/facilities/${s.facilityId}/slots`, s))}><b>Add slots</b>{sel(s, setS)}{inp(s, setS, 'prefix')}{inp(s, setS, 'count', 'number')}
        <select value={s.category} onChange={(e) => setS({ ...s, category: e.target.value })}>{['car', 'motorcycle', 'accessible', 'ev'].map((c) => <option key={c}>{c}</option>)}</select>{inp(s, setS, 'floor')}<button>Add</button></form>
      <form className="card row" onSubmit={run(() => api.post('/rate-plans', r))}><b>Rate plan</b>{sel(r, setR)}
        <select value={r.category} onChange={(e) => setR({ ...r, category: e.target.value })}>{['car', 'motorcycle', 'accessible', 'ev'].map((c) => <option key={c}>{c}</option>)}</select>
        {['firstHourRate', 'extraHourRate', 'graceMinutes', 'minCharge', 'dailyCap'].map((k) => <span key={k}>{inp(r, setR, k, 'number')}</span>)}<button>Save</button></form>
      <h3>Audit log</h3><div className="card"><table><tbody>{logs.map((l) => <tr key={l._id}><td>{fmt(l.createdAt)}</td><td>{l.actorId?.name}</td><td>{l.entityType}</td><td>{l.action}</td><td>{l.reason}</td></tr>)}</tbody></table></div>
    </>
  );
}
