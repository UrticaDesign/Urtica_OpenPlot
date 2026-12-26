// core/longGrain.js
// Fyllet «Treårer» for store og mange felt: linjene følges én for én i stedet for å letes fram i et fint rutenett.
// Samme uttrykk som i core/fillEngine.js, men raskt også når feltene dekker hele arket. DOM-fri.

import { simplify } from './polyline.js';
import { clipToShape } from './shapes.js';

export function longGrain(rings, { spacing, angle, noise }) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of rings) for (const [x, y] of r) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  if (!(x1 > x0 && y1 > y0)) return [];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [cx, cy, far] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + spacing * 2];
  const [amp, f] = [spacing * 0.45, 1 / Math.max(1, spacing * 4)];
  const step = Math.max(0.4, spacing * 0.6);
  const lines = [];
  // Støyen leses i faste punkter på arket, så linjene i ett felt fortsetter i det neste
  const mid = Math.round((-cx * s + cy * c) / spacing) * spacing;
  for (let v = mid - Math.ceil(far / spacing) * spacing; v < mid + far; v += spacing) {
    const pl = [];
    for (let u = -far; u <= far; u += step) {
      const l = cx * c + cy * s + u;
      const [x, y] = [l * c - v * s, l * s + v * c];
      const d = amp * noise.fbm2(x * f, y * f, { octaves: 2 });
      pl.push([x + d * s, y - d * c]);
    }
    lines.push(simplify(pl, 0.03));
  }
  return clipToShape(lines, rings, 'inside');
}
