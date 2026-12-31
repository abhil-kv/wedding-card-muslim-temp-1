import React, { useEffect, useRef } from 'react';
import { ButterflyShape } from './art.jsx';

/* Each butterfly loops through resting spots near the flowers (percent of the card). */
const flights = [
  { color: '#e2913f', edge: '#5a2f18', size: 1, speed: 0.085, path: [[14, 82], [34, 58], [88, 50], [80, 12], [46, 28], [10, 48]] },
  { color: '#6f9bb0', edge: '#27465a', size: 0.8, speed: 0.07, path: [[82, 14], [60, 40], [20, 70], [28, 90], [72, 72], [92, 46]] },
  { color: '#c9697b', edge: '#5e2533', size: 0.68, speed: 0.1, path: [[72, 80], [90, 55], [50, 66], [8, 88], [12, 30], [55, 8], [90, 28]] },
];

const spline = (p, t) => {
  const n = p.length, i = Math.floor(t) % n, u = t - Math.floor(t);
  const [a, b, c, d] = [p[(i - 1 + n) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
  return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u));
};

export default function Butterflies() {
  const layer = useRef(null);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame;
    const tick = (ms) => {
      const el = layer.current;
      const w = el.clientWidth, h = el.clientHeight, s = ms / 1000;
      flights.forEach((f, i) => {
        const t = (still ? 0 : s * f.speed * 2.4) + i * 1.3;
        const [x, y] = spline(f.path, t), [nx] = spline(f.path, t + 0.05);
        const px = (x / 100) * w + Math.sin(s * 3 + i) * 7;
        const py = (y / 100) * h + Math.sin(s * 5.3 + i * 2) * 9;
        const tilt = Math.max(-30, Math.min(30, (nx - x) * 14));
        const lift = 16 + Math.sin(s * 1.7 + i) * 8; // height above the card
        const [shadow, body] = [el.children[i * 2], el.children[i * 2 + 1]];
        body.style.transform = `translate(${px}px, ${py}px) rotate(${tilt}deg)`;
        shadow.style.transform = `translate(${px + lift * 0.7}px, ${py + lift}px) rotate(${tilt}deg)`;
      });
      if (!still) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="butterflies" ref={layer} aria-hidden="true">
      {flights.map((f) =>
        ['shadow', 'body'].map((kind) => (
          <div key={f.color + kind} className={`fly ${kind}`} style={{ '--size': f.size }}>
            <ButterflyShape color={f.color} edge={f.edge} />
          </div>
        )),
      )}
    </div>
  );
}
