// generators/stringArt.js
// Strengkunst (Kategori 5C): spiker langs en sirkel eller et rektangel, og én tråd som går fra
// spiker til spiker. For hvert steg velges den neste spikeren som gir linjen gjennom mest
// gjenværende mørke (grådig), og mørket trekkes fra langs linjen. Tynn penn anbefales. Resultatet er én sammenhengende
// linje: plotteren tegner hele bildet uten pennløft.

import { sampleGrid } from '../core/edgeTrace.js';

export const meta = {
  id: 'stringArt',
  name: 'Strengkunst',
  category: 'Bilde til plotter',
  usesImage: true,
  seedless: true,
  params: [
    { key: 'shape', label: 'Spikerne står i', type: 'select', options: ['circle', 'rectangle'], labels: { circle: 'Sirkel', rectangle: 'Rektangel (kanten av tegneområdet)' }, default: 'circle' },
    { key: 'pinCount', label: 'Antall spiker', type: 'range', min: 40, max: 600, step: 2, default: 240 },
    { key: 'lineCount', label: 'Maks. antall trådstrekk', type: 'range', min: 100, max: 8000, step: 50, default: 2500 },
    { key: 'lineWeight', label: 'Hvor mye mørke hver tråd tar', type: 'range', min: 0.02, max: 1, step: 0.01, default: 0.08 },
    { key: 'minPinGap', label: 'Min. spikre mellom to nabotråder', type: 'range', min: 1, max: 60, step: 1, default: 15 },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.4, max: 3, step: 0.05, default: 0.8 },
    { key: 'toneCurve', label: 'Tonekurve', type: 'range', min: 0.3, max: 4, step: 0.05, default: 2 },
    { key: 'autoContrast', label: 'Strekk kontrasten automatisk', type: 'checkbox', default: true },
    { key: 'drawPins', label: 'Tegn spikerne (eget lag)', type: 'checkbox', default: false },
  ],
};

function pinPositions(b, p) {
  const n = Math.max(3, Math.round(p.pinCount));
  const pins = [];
  if (p.shape === 'rectangle') {
    const per = 2 * (b.w + b.h);
    for (let k = 0; k < n; k++) {
      let s = (k / n) * per;
      if (s < b.w) pins.push([b.x + s, b.y]);
      else if ((s -= b.w) < b.h) pins.push([b.x + b.w, b.y + s]);
      else if ((s -= b.h) < b.w) pins.push([b.x + b.w - s, b.y + b.h]);
      else pins.push([b.x, b.y + b.h - (s - b.w)]);
    }
  } else {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const r = Math.min(b.w, b.h) / 2;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2;
      pins.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return pins;
}

export function generate({ boundsMm: b, params: p, imageSampler: img, progress }) {
  const res = p.resolutionMm;
  const pins = pinPositions(b, p);
  const n = pins.length;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const r = Math.min(b.w, b.h) / 2;
  const grid = sampleGrid(b, res, (x, y) => {
    if (p.shape === 'circle' && (x - cx) ** 2 + (y - cy) ** 2 > r * r) return 0;
    return Math.max(0, Math.min(1, img.sampleDarkness(x, y)));
  });
  const W = grid.cols;
  const H = grid.rows;
  const res2 = grid.data;
  // Kontrast: lyseste 5 % blir 0 og mørkeste 1 % blir 1 (innenfor spikerformen)
  let lo = 0;
  let hi = 1;
  if (p.autoContrast) {
    const inside = [];
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = b.x + (i + 0.5) * res;
        const y = b.y + (j + 0.5) * res;
        if (p.shape !== 'circle' || (x - cx) ** 2 + (y - cy) ** 2 <= r * r) inside.push(res2[j * W + i]);
      }
    inside.sort((a, c) => a - c);
    if (inside.length) {
      lo = inside[Math.floor((inside.length - 1) * 0.05)];
      hi = Math.max(lo + 0.05, inside[Math.floor((inside.length - 1) * 0.99)]);
    }
  }
  for (let i = 0; i < res2.length; i++) res2[i] = Math.pow(Math.max(0, Math.min(1, (res2[i] - lo) / (hi - lo))), p.toneCurve);
  const P = pins.map(([x, y]) => [(x - b.x) / res, (y - b.y) / res]);

  // Gjennomsnittlig gjenværende mørke langs linjen a → c (og valgfritt trekk fra)
  const walk = (a, c, sub) => {
    const [x0, y0] = P[a];
    const [x1, y1] = P[c];
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    let sum = 0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const ix = Math.min(W - 1, Math.max(0, (x0 + (x1 - x0) * t) | 0));
      const iy = Math.min(H - 1, Math.max(0, (y0 + (y1 - y0) * t) | 0));
      const i = iy * W + ix;
      // Ikke klemt til 0: tråder gjennom lyse partier gjør dem negative, så nye tråder unngår dem
      if (sub) res2[i] -= sub;
      else sum += res2[i];
    }
    return sum / (steps + 1);
  };

  const gap = Math.min(Math.floor(n / 2) - 1, Math.max(1, Math.round(p.minPinGap)));
  const used = new Set();
  const key = (a, c) => (a < c ? a * 4096 + c : c * 4096 + a);
  let cur = 0;
  const seq = [cur];
  const total = Math.round(p.lineCount);
  for (let l = 0; l < total; l++) {
    let best = -1;
    let bestScore = 0;
    for (let d = gap; d <= n - gap; d++) {
      const c = (cur + d) % n;
      if (used.has(key(cur, c))) continue;
      // Spiker på samme side av rektangelet gir en linje langs kanten: hopp over
      if (p.shape === 'rectangle' && (P[cur][0] === P[c][0] || P[cur][1] === P[c][1])) continue;
      const s = walk(cur, c, 0);
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    if (best < 0) break;
    walk(cur, best, p.lineWeight);
    used.add(key(cur, best));
    seq.push(best);
    cur = best;
    if (l % 100 === 0) progress?.(l / total);
  }
  const layers = [{ layerIndex: 0, color: '#000000', name: 'Tråd', polylines: seq.length > 1 ? [seq.map((k) => pins[k])] : [] }];
  if (p.drawPins) {
    const dots = pins.map(([x, y]) => {
      const pts = [];
      for (let i = 0; i <= 10; i++) pts.push([x + 0.6 * Math.cos((i / 10) * Math.PI * 2), y + 0.6 * Math.sin((i / 10) * Math.PI * 2)]);
      return pts;
    });
    layers.push({ layerIndex: 1, color: '#000000', name: 'Spiker', polylines: dots });
  }
  progress?.(1);
  return layers;
}
