import React from 'react';
import Car, { colorFor } from './Car.jsx';

const TAG = { ev: '⚡', accessible: '♿', motorcycle: 'MC' };

// Top-down parking-lot view: bays on both sides of a drive lane, grouped by floor.
export default function SlotMap({ slots, selectedId, onSelect, fits = () => true, readOnly = false }) {
  const floors = [...new Set(slots.map((s) => s.floor || 'G'))].sort();
  const free = slots.filter((s) => s.available).length;

  const bay = (s, i, dir) => {
    const oos = s.status !== 'available';
    const busy = !oos && !s.available;
    const ok = s.available && fits(s);
    const sel = selectedId === s._id;
    const state = oos ? 'oos' : busy ? 'busy' : ok ? 'free' : 'dim';
    return (
      <button type="button" key={s._id} className={`bay ${dir} ${state}${sel ? ' sel' : ''}`} style={{ '--i': i }}
        disabled={readOnly || !ok} aria-pressed={sel} onClick={() => onSelect && onSelect(sel ? '' : s._id)}
        title={`${s.slotCode} · ${s.category}${oos ? ' · out of service' : busy ? ' · taken' : ''}`}>
        <span className="bay-code">{s.slotCode}</span>
        {TAG[s.category] && <span className="bay-tag">{TAG[s.category]}</span>}
        {busy && <span className="carwrap"><Car color={colorFor(s.slotCode)} /></span>}
        {sel && <span className="carwrap ghost"><Car color="#f2c200" /></span>}
        {oos && <span className="cone" aria-label="out of service">⚠</span>}
      </button>
    );
  };

  return (
    <div className="slotmap">
      <div className="sm-head">
        <div><b className="sm-count">{free}</b> of {slots.length} bays free</div>
        <div className="meter"><i style={{ width: slots.length ? (free / slots.length) * 100 + '%' : 0 }} /></div>
      </div>
      {slots.length === 0 && <p className="muted">No bays configured for this facility yet.</p>}
      {floors.map((fl) => {
        const list = slots.filter((s) => (s.floor || 'G') === fl);
        const half = Math.ceil(list.length / 2);
        return (
          <section className="deck" key={fl}>
            <h4 className="deck-name">{fl === 'G' ? 'Ground floor' : 'Level ' + fl}</h4>
            <div className="deck-scroll"><div className="deck-inner">
              <div className="bay-row">{list.slice(0, half).map((s, i) => bay(s, i, 'down'))}</div>
              <div className="drive-lane"><span>◂ drive lane ▸</span></div>
              <div className="bay-row">{list.slice(half).map((s, i) => bay(s, i + half, 'up'))}</div>
            </div></div>
          </section>
        );
      })}
      <div className="legend">
        <span><i className="sw free" />Free</span><span><i className="sw busy" />Taken</span>
        <span><i className="sw sel" />Your pick</span><span><i className="sw oos" />Out of service</span>
        <span>⚡ EV · ♿ accessible · MC motorcycle</span>
      </div>
    </div>
  );
}
