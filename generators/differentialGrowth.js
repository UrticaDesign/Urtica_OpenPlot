// generators/differentialGrowth.js
// Differensiell vekst (Kategori 6 #1): en lukket kurve der nodene frastøter hverandre, holdes
// sammen av fjærer og får nye noder når kantene blir lange. Kurven bretter seg som korall eller
// hjernemasse. Valgfrie «vekstringer» tegner mellomtrinn.

import { fitToBounds } from '../core/machine.js';
import { chaikin } from '../core/polyline.js';

export const meta = {
  id: 'differentialGrowth',
  name: 'Differensiell vekst',
  category: 'Organisk vekst',
  params: [
    { key: 'startShape', label: 'Startform', type: 'select', options: ['circle', 'line', 'polygon', 'multi-ring'], labels: { circle: 'Sirkel', line: 'Linje', polygon: 'Mangekant', 'multi-ring': 'Flere ringer' }, default: 'circle' },
    { key: 'initialNodes', label: 'Startnoder', type: 'range', min: 8, max: 80, step: 1, default: 30 },
    { key: 'initialRadiusMm', label: 'Startradius (mm)', type: 'range', min: 3, max: 40, step: 0.5, default: 10 },
    { key: 'iterations', label: 'Iterasjoner', type: 'range', min: 20, max: 1200, step: 10, default: 500 },
    { key: 'maxNodes', label: 'Maks noder', type: 'range', min: 200, max: 8000, step: 100, default: 3000 },
    { key: 'repulsionRadiusMm', label: 'Frastøtningsradius (mm)', type: 'range', min: 1, max: 12, step: 0.1, default: 3 },
    { key: 'repulsionStrength', label: 'Frastøtning', type: 'range', min: 0.05, max: 2, step: 0.01, default: 0.5 },
    { key: 'springStrength', label: 'Fjærkraft', type: 'range', min: 0.05, max: 1.5, step: 0.01, default: 0.4 },
    { key: 'maxEdgeLengthMm', label: 'Lengste kant før deling (mm)', type: 'range', min: 0.6, max: 5, step: 0.05, default: 1.6 },
    { key: 'noiseInfluence', label: 'Støy i veksten', type: 'range', min: 0, max: 1.5, step: 0.01, default: 0.4 },
    { key: 'brownianJitter', label: 'Tilfeldig rykk', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0.05 },
    { key: 'scaleToFit', label: 'Skaler til arket', type: 'checkbox', default: true },
    { key: 'recordHistoryEvery', label: 'Vekstringer hver n-te iterasjon (0 = bare sluttform)', type: 'range', min: 0, max: 200, step: 5, default: 0 },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise, progress }) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const R = p.initialRadiusMm;
  const n0 = Math.round(p.initialNodes);
  const curves = []; // { pts: [[x,y]], closed }
  const ring = (r, n, ox = 0, oy = 0, sides = 0) =>
    Array.from({ length: n }, (_, k) => {
      const a = (k / n) * 2 * Math.PI;
      let rr = r;
      if (sides) {
        const seg = (2 * Math.PI) / sides;
        rr = (r * Math.cos(seg / 2)) / Math.cos(((a % seg) + seg) % seg - seg / 2);
      }
      return [cx + ox + rr * Math.cos(a), cy + oy + rr * Math.sin(a)];
    });
  if (p.startShape === 'line') curves.push({ pts: Array.from({ length: n0 }, (_, k) => [cx - R * 2 + (4 * R * k) / (n0 - 1), cy]), closed: false });
  else if (p.startShape === 'polygon') curves.push({ pts: ring(R, n0, 0, 0, rng.int(3, 6)), closed: true });
  else if (p.startShape === 'multi-ring') for (let k = 0; k < 3; k++) curves.push({ pts: ring(R * 0.6, Math.max(8, Math.round(n0 / 2)), (k - 1) * R * 2.4, rng.range(-R, R)), closed: true });
  else curves.push({ pts: ring(R, n0), closed: true });

  const rr = p.repulsionRadiusMm;
  const maxE = p.maxEdgeLengthMm;
  const margin = 1.5;
  const history = [];
  const total = () => curves.reduce((s, c) => s + c.pts.length, 0);
  // Arbeidsbudsjett (antall naboparsjekker): ytterverdier som pakker nodene tett mot kanten, stopper
  // i tide i stedet for å henge. Telles, ikke tidsmåles, så samme seed alltid gir samme tegning.
  const BUDGET = 2.5e8;
  let work = 0;
  for (let it = 0; it < p.iterations && work < BUDGET; it++) {
    // Romlig rutenett for frastøtning: flate tabeller (tellesortering) i stedet for tekstnøkler
    const N = total();
    const px = new Float64Array(N);
    const py = new Float64Array(N);
    let k0 = 0;
    for (const c of curves)
      for (const pt of c.pts) {
        px[k0] = pt[0];
        py[k0] = pt[1];
        k0++;
      }
    const gx0 = b.x - rr;
    const gy0 = b.y - rr;
    const gc = Math.max(1, Math.ceil((b.w + 2 * rr) / rr) + 1);
    const gr = Math.max(1, Math.ceil((b.h + 2 * rr) / rr) + 1);
    const cellOf = (x, y) => {
      const ci = Math.min(gc - 1, Math.max(0, Math.floor((x - gx0) / rr)));
      const cj = Math.min(gr - 1, Math.max(0, Math.floor((y - gy0) / rr)));
      return cj * gc + ci;
    };
    const start = new Int32Array(gc * gr + 1);
    const cellIdx = new Int32Array(N);
    for (let q = 0; q < N; q++) {
      cellIdx[q] = cellOf(px[q], py[q]);
      start[cellIdx[q] + 1]++;
    }
    for (let q = 0; q < gc * gr; q++) start[q + 1] += start[q];
    const fillPos = start.slice(0, gc * gr);
    const items = new Int32Array(N);
    for (let q = 0; q < N; q++) items[fillPos[cellIdx[q]]++] = q;
    const rr2 = rr * rr;
    for (const c of curves) {
      const n = c.pts.length;
      const next = c.pts.map((pt) => pt.slice());
      for (let i = 0; i < n; i++) {
        const [x, y] = c.pts[i];
        let fx = 0;
        let fy = 0;
        const gi = Math.min(gc - 1, Math.max(0, Math.floor((x - gx0) / rr)));
        const gj = Math.min(gr - 1, Math.max(0, Math.floor((y - gy0) / rr)));
        for (let bb = Math.max(0, gj - 1); bb <= Math.min(gr - 1, gj + 1); bb++)
          for (let a = Math.max(0, gi - 1); a <= Math.min(gc - 1, gi + 1); a++) {
            const cell = bb * gc + a;
            work += start[cell + 1] - start[cell];
            for (let t = start[cell]; t < start[cell + 1]; t++) {
              const q = items[t];
              const dx = x - px[q];
              const dy = y - py[q];
              const d2 = dx * dx + dy * dy;
              if (d2 > 1e-12 && d2 < rr2) {
                const d = Math.sqrt(d2);
                const f = ((rr - d) / rr) * p.repulsionStrength;
                fx += (dx / d) * f;
                fy += (dy / d) * f;
              }
            }
          }
        // Fjær mot midtpunktet av naboene
        const hasPrev = c.closed || i > 0;
        const hasNext = c.closed || i < n - 1;
        if (hasPrev && hasNext) {
          const A = c.pts[(i - 1 + n) % n];
          const B = c.pts[(i + 1) % n];
          fx += ((A[0] + B[0]) / 2 - x) * p.springStrength;
          fy += ((A[1] + B[1]) / 2 - y) * p.springStrength;
        }
        if (p.noiseInfluence > 0) {
          const a = noise.simplex2(x * 0.05, y * 0.05) * Math.PI * 2;
          fx += Math.cos(a) * p.noiseInfluence * 0.1;
          fy += Math.sin(a) * p.noiseInfluence * 0.1;
        }
        fx += rng.range(-p.brownianJitter, p.brownianJitter);
        fy += rng.range(-p.brownianJitter, p.brownianJitter);
        const fl = Math.hypot(fx, fy);
        if (fl > 0.6) {
          fx *= 0.6 / fl;
          fy *= 0.6 / fl;
        }
        next[i] = [Math.max(b.x + margin, Math.min(b.x + b.w - margin, x + fx)), Math.max(b.y + margin, Math.min(b.y + b.h - margin, y + fy))];
      }
      // Del lange kanter
      const out = [];
      for (let i = 0; i < n; i++) {
        out.push(next[i]);
        if (!c.closed && i === n - 1) break;
        const B = next[(i + 1) % n];
        if (total() + out.length - n < p.maxNodes && Math.hypot(B[0] - next[i][0], B[1] - next[i][1]) > maxE) out.push([(B[0] + next[i][0]) / 2, (B[1] + next[i][1]) / 2]);
      }
      c.pts = out;
    }
    if (p.recordHistoryEvery > 0 && it > 0 && it % Math.round(p.recordHistoryEvery) === 0) for (const c of curves) history.push(c.closed ? [...c.pts, c.pts[0]] : c.pts.slice());
    if ((it & 15) === 0) progress?.(it / p.iterations);
  }
  let final = curves.map((c) => chaikin(c.closed ? [...c.pts, c.pts[0]] : c.pts, 2));
  for (let i = 0; i < history.length; i++) history[i] = chaikin(history[i], 1);
  if (p.scaleToFit) {
    const all = fitToBounds([...final, ...history], b, 0.95);
    final = all.slice(0, final.length);
    history.splice(0, history.length, ...all.slice(final.length));
  }
  return [
    { layerIndex: 0, name: 'Vekst', polylines: final },
    { layerIndex: 1, name: 'Vekstringer', polylines: history },
  ].filter((l) => l.polylines.length);
}
