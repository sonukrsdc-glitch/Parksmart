import React from 'react';
export const CAR_COLORS = ['#c0392b', '#2c6fd1', '#e8e8ea', '#3a4150', '#8a949f', '#e08a1e', '#0f8f6f'];
export const colorFor = (key = '') => CAR_COLORS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % CAR_COLORS.length];
// Top-down car, facing right (front = right side).
export default function Car({ color = '#2c6fd1', className = '' }) {
  return (
    <svg className={'car-svg ' + className} viewBox="0 0 56 28" aria-hidden="true">
      <rect x="1" y="2" width="54" height="24" rx="8" fill={color} />
      <rect x="21" y="5" width="13" height="18" rx="2" fill="#000" opacity=".14" />
      <rect x="35" y="5" width="10" height="18" rx="3" fill="#0d1218" opacity=".78" />
      <rect x="10" y="6" width="9" height="16" rx="2.5" fill="#0d1218" opacity=".5" />
      <rect x="51" y="5" width="3.5" height="5" rx="1.5" fill="#fff6c8" /><rect x="51" y="18" width="3.5" height="5" rx="1.5" fill="#fff6c8" />
      <rect x="1" y="5" width="2.5" height="5" rx="1" fill="#ff5a4e" /><rect x="1" y="18" width="2.5" height="5" rx="1" fill="#ff5a4e" />
    </svg>
  );
}
