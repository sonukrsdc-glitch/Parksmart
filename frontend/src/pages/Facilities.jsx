import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import Scene from '../components/Scene.jsx';

export default function Facilities() {
  const [q, setQ] = useState({ q: '', category: '', maxPrice: '', page: 1 });
  const [data, setData] = useState({ items: [], pages: 1 }); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  useEffect(() => {
    setLoading(true);
    api.get('/facilities', { params: Object.fromEntries(Object.entries(q).filter(([, v]) => v)) })
      .then((r) => { setData(r.data); setError(''); }).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, [q]);
  const set = (k) => (e) => setQ({ ...q, [k]: e.target.value, page: 1 });
  return (
    <>
      <section className="hero">
        <div><h1>Your bay is waiting.</h1><p>Pick a time, see every bay in the lot, and reserve the one you like. Pay when you leave.</p></div>
        <Scene />
      </section>
      <div className="card row">
        <input placeholder="Search name / area" value={q.q} onChange={set('q')} />
        <select value={q.category} onChange={set('category')}><option value="">All slot types</option><option value="car">Car</option><option value="motorcycle">Motorcycle</option><option value="ev">EV charging</option><option value="accessible">Accessible</option></select>
        <input type="number" placeholder="Max ₹ first hour" value={q.maxPrice} onChange={set('maxPrice')} />
      </div>
      {error && <p className="err">{error}</p>}
      {loading ? <p>Loading…</p> : data.items.length === 0 ? <p>No facilities match your search.</p> : (
        <div className="grid">{data.items.map((f) => (
          <article className="card fac" key={f._id}>
            <div className="psign">P</div>
            <div><h3>{f.name}</h3><p className="muted">{f.address}{f.area ? ', ' + f.area : ''}</p></div>
            <div className="fac-meta"><span>{f.capacity} bays</span><span>Open {f.openTime}–{f.closeTime}</span></div>
            <div className="fac-foot">
              <span className="price">{f.fromRate != null ? <>₹{f.fromRate}<small>/hr</small></> : <small>No rate yet</small>}</span>
              <Link to={'/facility/' + f._id}><button>View bays</button></Link>
            </div>
          </article>))}</div>
      )}
      <div className="row" style={{ marginTop: 18 }}>
        <button disabled={q.page <= 1} onClick={() => setQ({ ...q, page: q.page - 1 })}>Prev</button>
        <span>Page {data.page || 1} / {data.pages || 1}</span>
        <button disabled={q.page >= data.pages} onClick={() => setQ({ ...q, page: q.page + 1 })}>Next</button>
      </div>
    </>
  );
}
