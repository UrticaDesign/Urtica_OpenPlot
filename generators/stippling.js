// generators/stippling.js
// Punktering / stippling (Kategori 5C): vektet Voronoi-stippling. Mange små punkter, tettest der
// bildet er mørkt. Hvert punkt tegnes som en liten sirkel, et kryss eller en kort strek, så pennen
// faktisk setter et merke.

import { sampleGrid } from '../core/edgeTrace.js';
import { weightedStipple } from '../core/stipple.js';
import { TONE_PARAMS, makeTone } from '../core/toneControls.js';

export const meta = {
  id: 'stippling',
  name: 'Punktering (stippling)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'pointCount', label: 'Antall punkter', type: 'range', min: 200, max: 30000, step: 100, default: 6000 },
    { key: 'iterations', label: 'Utjevning (Lloyd-runder)', type: 'range', min: 0, max: 60, step: 1, default: 20 },
    { key: 'densityResolutionMm', label: 'Detalj i tonen (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.25, max: 3, step: 0.05, default: 0.6 },
    { key: 'toneCurve', label: 'Tonekurve (høyere = mer kontrast)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.4 },
    { key: 'whiteThreshold', label: 'Ingen punkter der mørkhet er under', type: 'range', min: 0, max: 0.5, step: 0.005, default: 0.04 },
    ...TONE_PARAMS,
    { type: 'heading', label: 'Punktene' },
    { key: 'dotStyle', label: 'Punktform', type: 'select', options: ['circle', 'spiral', 'spiralCircle', 'loop', 'point', 'tick', 'cross', 'star', 'flower', 'square', 'triangle', 'zigzag'], labels: { circle: 'Liten sirkel', spiral: 'Liten spiral (fyller som en prikk, fin med blyant)', spiralCircle: 'Spiral med sirkel rundt, i ett strøk', loop: 'Dobbel sirkel (tettere prikk)', point: 'Bare et trykk (pennen ned og opp)', tick: 'Kort strek', cross: 'Kryss', star: 'Stjerne (ett strøk)', flower: 'Blomst med fem blader (ett strøk)', square: 'Lite kvadrat', triangle: 'Liten trekant', zigzag: 'Sikksakk som fyller prikken' }, default: 'circle' },
    { key: 'dotSizeMinMm', label: 'Minste punkt (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0.15 },
    { key: 'dotSizeMaxMm', label: 'Største punkt (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.5 },
    { key: 'spiralTurns', label: 'Spiral: antall runder', type: 'range', min: 1, max: 6, step: 0.5, default: 2.5, showIf: { dotStyle: ['spiral', 'spiralCircle'] } },
    { key: 'spiralHolePct', label: 'Spiral: åpning i midten (%)', type: 'range', min: 0, max: 80, step: 1, default: 0, showIf: { dotStyle: ['spiral', 'spiralCircle'] } },
    { key: 'tickAngleDeg', label: 'Strekvinkel (°)', type: 'range', min: 0, max: 180, step: 1, default: 45, showIf: { dotStyle: ['tick', 'cross', 'star', 'square', 'triangle', 'zigzag'] } },
    { key: 'angleJitterDeg', label: 'Vinkelvariasjon (°)', type: 'range', min: 0, max: 90, step: 1, default: 20, showIf: { dotStyle: ['tick', 'cross', 'star', 'flower', 'square', 'triangle', 'zigzag'] } },
    { type: 'heading', label: 'Rens bakgrunnen' },
    { key: 'cleanBackground', label: 'Fjern løse prikker i lyse områder (støv, urenheter)', type: 'checkbox', default: true },
    { key: 'cleanLightness', label: 'Fjern prikker der omgivelsen er lysere enn (mørkhet under)', type: 'range', min: 0, max: 0.4, step: 0.005, default: 0.08, showIf: { cleanBackground: true } },
    { key: 'cleanRadiusMm', label: 'Nabo-radius (mm, minst; øker av seg selv når punktene er glisne)', type: 'range', min: 0.5, max: 8, step: 0.1, default: 2.5, showIf: { cleanBackground: true } },
    { key: 'cleanMinNeighbors', label: 'Fjern prikker med færre naboer enn', type: 'range', min: 0, max: 8, step: 1, default: 2, showIf: { cleanBackground: true } },
  ],
};

/** Fjerner ensomme prikker og prikker i lyse omgivelser. Brukes også av TSP-kunst. */
export function cleanPoints(pts, p, img, grid = null) {
  if (!p.cleanBackground || pts.length < 3) return pts;
  // Radius minst ~2,2 × typisk punktavstand, så glisne men ekte områder ikke forsvinner
  let spacing = 0;
  if (grid) {
    let w = 0;
    for (const v of grid.data) w += v;
    spacing = Math.sqrt((w * grid.cellMm * grid.cellMm) / pts.length);
  }
  const R = Math.max(p.cleanRadiusMm ?? 2.5, spacing * 2.2);
  const R2 = R * R;
  const cell = new Map();
  const key = (x, y) => `${Math.floor(x / R)},${Math.floor(y / R)}`;
  for (const q of pts) { const k = key(q[0], q[1]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); }
  const need = Math.round(p.cleanMinNeighbors ?? 2);
  const lim = p.cleanLightness ?? 0.08;
  return pts.filter(([x, y]) => {
    // Omgivelsens mørkhet (snitt av 9 prøver i radius R)
    let s = 0;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) s += img.sampleDarkness(x + a * R * 0.7, y + c * R * 0.7);
    if (s / 9 < lim) return false;
    if (need <= 0) return true;
    let n = 0;
    const gx = Math.floor(x / R), gy = Math.floor(y / R);
    for (let a = gx - 1; a <= gx + 1; a++)
      for (let c = gy - 1; c <= gy + 1; c++)
        for (const q of cell.get(`${a},${c}`) || []) {
          if ((q[0] - x) ** 2 + (q[1] - y) ** 2 <= R2 && (q[0] !== x || q[1] !== y)) n++;
          if (n >= need) return true;
        }
    return false;
  });
}

/** Tonen som punktene fordeles etter (0..1, 0 = ingen punkter). */
export function densityGrid(boundsMm, img, p) {
  const tone = makeTone(p);
  const grid = sampleGrid(boundsMm, p.densityResolutionMm, (x, y) => img.sampleDarkness(x, y));
  const d = grid.data;
  for (let i = 0; i < d.length; i++) {
    const v = tone(d[i]);
    d[i] = v < p.whiteThreshold ? 0 : Math.pow(v, p.toneCurve);
  }
  return grid;
}

function dotShape(style, x, y, r, angle, turns = 2.5, hole = 0) {
  if (style === 'point') return [[[x, y], [x + 0.05, y]]];
  if (style === 'spiral') {
    // Liten spiral innenfra og ut: dekker som en fylt prikk
    const rr = Math.max(r, 0.12);
    const n = Math.max(12, Math.ceil(turns * 14));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = angle + t * turns * Math.PI * 2;
      const rt = rr * (hole + (1 - hole) * t);
      pts.push([x + rt * Math.cos(a), y + rt * Math.sin(a)]);
    }
    return [pts];
  }
  if (style === 'spiralCircle') {
    // Spiral innenfra og ut, som fortsetter i en hel sirkel ytterst: én strek uten løft (Urtica 25. des.)
    const rr = Math.max(r, 0.15);
    const n = Math.max(12, Math.ceil(turns * 14));
    const pts = [];
    let a = angle;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      a = angle + t * turns * Math.PI * 2;
      const rt = rr * (hole + (1 - hole) * t);
      pts.push([x + rt * Math.cos(a), y + rt * Math.sin(a)]);
    }
    const m = Math.max(12, Math.ceil(rr * 30));
    for (let i = 1; i <= m; i++) {
      const b2 = a + (i / m) * Math.PI * 2;
      pts.push([x + rr * Math.cos(b2), y + rr * Math.sin(b2)]);
    }
    return [pts];
  }
  if (style === 'star' || style === 'square' || style === 'triangle') {
    const rr = Math.max(r, 0.1);
    const k = style === 'star' ? 5 : style === 'square' ? 4 : 3;
    const step = style === 'star' ? 2 : 1; // stjerne: hvert andre hjørne (pentagram i ett strøk)
    const pts = [];
    for (let i = 0; i <= k; i++) {
      const a = angle - Math.PI / 2 + (i * step * 2 * Math.PI) / k;
      pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]);
    }
    return [pts];
  }
  if (style === 'flower') {
    // Rose-kurve r = cos(5θ): fem blader i ett strøk
    const rr = Math.max(r, 0.12);
    const n = Math.max(40, Math.ceil(rr * 80));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI;
      const q = rr * Math.cos(5 * t);
      pts.push([x + q * Math.cos(t + angle), y + q * Math.sin(t + angle)]);
    }
    return [pts];
  }
  if (style === 'zigzag') {
    // Sikksakk innenfor sirkelen: fyller prikken med én strek
    const rr = Math.max(r, 0.1);
    const rows = Math.max(2, Math.round(rr / 0.12));
    const c = Math.cos(angle), sn = Math.sin(angle);
    const pts = [];
    for (let i = 0; i <= rows; i++) {
      const v = -rr + (2 * rr * i) / rows;
      const u = Math.sqrt(Math.max(0, rr * rr - v * v)) * (i % 2 ? 1 : -1);
      pts.push([x + u * c - v * sn, y + u * sn + v * c]);
    }
    return [pts];
  }
  if (style === 'loop') {
    const rr = Math.max(r, 0.1);
    const n = Math.max(14, Math.ceil(rr * 40));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = angle + t * Math.PI * 4;
      const q = rr * (t < 0.5 ? 1 : 0.55);
      pts.push([x + q * Math.cos(a), y + q * Math.sin(a)]);
    }
    return [pts];
  }
  if (style === 'tick') {
    const c = Math.cos(angle) * Math.max(r, 0.08);
    const s = Math.sin(angle) * Math.max(r, 0.08);
    return [[[x - c, y - s], [x + c, y + s]]];
  }
  if (style === 'cross') {
    const rr = Math.max(r, 0.08);
    const c = Math.cos(angle) * rr;
    const s = Math.sin(angle) * rr;
    return [[[x - c, y - s], [x + c, y + s]], [[x + s, y - c], [x - s, y + c]]];
  }
  if (r < 0.06) return [[[x, y], [x + 0.05, y]]];
  const n = Math.max(8, Math.ceil(r * 20));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = angle + (i / n) * Math.PI * 2;
    pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return [pts];
}

export function generate({ boundsMm, params: p, imageSampler: img, rng, progress }) {
  progress?.(0.02);
  const grid = densityGrid(boundsMm, img, p);
  const pts = cleanPoints(weightedStipple(grid, Math.round(p.pointCount), Math.round(p.iterations), rng, (f) => progress?.(0.05 + 0.85 * f)), p, img, grid);
  const lo = Math.min(p.dotSizeMinMm, p.dotSizeMaxMm);
  const hi = Math.max(p.dotSizeMinMm, p.dotSizeMaxMm);
  const out = [];
  const base = (p.tickAngleDeg * Math.PI) / 180;
  const jit = (p.angleJitterDeg * Math.PI) / 180;
  for (const [x, y, d] of pts) {
    const r = (lo + (hi - lo) * Math.max(0, Math.min(1, d))) / 2;
    out.push(...dotShape(p.dotStyle, x, y, r, base + rng.range(-1, 1) * jit, p.spiralTurns, (p.spiralHolePct ?? 0) / 100));
  }
  progress?.(1);
  return [{ layerIndex: 0, color: '#000000', name: 'Punkter', polylines: out }];
}
