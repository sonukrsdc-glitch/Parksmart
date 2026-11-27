import React from 'react';
import Car, { CAR_COLORS } from './Car.jsx';
// Hero animation: a car drives along the lane and parks in the empty bay, then leaves and repeats.
export default function Scene() {
  const parked = { 0: CAR_COLORS[1], 1: CAR_COLORS[0], 3: CAR_COLORS[2], 4: CAR_COLORS[5] };
  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-lane" />
      <div className="scene-bays">
        {[0, 1, 2, 3, 4].map((i) => (
          <div className={'sbay' + (i === 2 ? ' target' : '')} key={i}>{parked[i] && <Car className="parked" color={parked[i]} />}</div>
        ))}
      </div>
      <div className="scene-car"><Car color="#f2c200" /></div>
    </div>
  );
}
