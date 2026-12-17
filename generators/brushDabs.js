// generators/brushDabs.js
// Duppmaling: korte trykk med pensel eller penselpenn i mønstre: spiral (som i en
// solsikke), ringer, rader og bølger. Hvert dupp er bare et lite strøk, så det passer
// for dypping: mange dupp per dypp, og fargene kan veksle ring for ring.

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export const meta = {
  id: 'brushDabs',
  name: 'Duppmaling',
  category: 'Pensel og maling',
  params: [
    { key: 'pattern', label: 'Mønster', type: 'select', options: ['sunflower', 'rings', 'rows', 'waves', 'scatter'], labels: { sunflower: 'Solsikkespiral (fyllotaksis)', rings: 'Ringer', rows: 'Rader', waves: 'Bølger', scatter: 'Spredt' }, default: 'sunflower' },
    { key: 'centerX', label: 'Midtpunkt, vannrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { pattern: ['sunflower', 'rings'] } },
    { key: 'centerY', label: 'Midtpunkt, loddrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { pattern: ['sunflower', 'rings'] } },
    { key: 'holeMm', label: 'Åpning i midten (mm)', type: 'range', min: 0, max: 100, step: 0.5, default: 0, showIf: { pattern: ['sunflower', 'rings'] } },
    { key: 'count', label: 'Antall dupp', type: 'range', min: 20, max: 6000, step: 10, default: 900 },
    { key: 'spacingMm', label: 'Avstand (mm)', type: 'range', min: 1, max: 20, step: 0.1, default: 4.2, showIf: (p) => p.pattern === 'rings' || p.pattern === 'rows' || p.pattern === 'waves' },
    { key: 'sizePct', label: 'Utstrekning (%)', type: 'range', min: 10, max: 100, step: 1, default: 90 },
    { key: 'dabShape', label: 'Duppets form', type: 'select', options: ['press', 'stroke', 'comma', 'circle', 'cross'], labels: { press: 'Bare trykk (ned og opp)', stroke: 'Kort strøk', comma: 'Komma (bue)', circle: 'Liten sirkel', cross: 'Lite kryss' }, default: 'stroke' },
    { key: 'dabLengthMm', label: 'Duppets lengde (mm)', type: 'range', min: 0.3, max: 15, step: 0.1, default: 2.5, showIf: (p) => p.dabShape !== 'press' },
    { key: 'grow', label: 'Større utover', type: 'range', min: -1, max: 1, step: 0.01, default: 0.4, showIf: (p) => p.dabShape !== 'press' },
    { key: 'orientation', label: 'Retning', type: 'select', options: ['tangent', 'radial', 'fixed', 'random'], labels: { tangent: 'Rundt midten', radial: 'Ut fra midten', fixed: 'Fast vinkel', random: 'Tilfeldig' }, default: 'tangent', showIf: (p) => p.dabShape === 'stroke' || p.dabShape === 'comma' },
    { key: 'angleDeg', label: 'Vinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { orientation: 'fixed' } },
    { key: 'jitterMm', label: 'Uro i plasseringen (mm)', type: 'range', min: 0, max: 5, step: 0.05, default: 0.3 },
    { key: 'colorMode', label: 'Farger (lag)', type: 'select', options: ['rings', 'spiral-arms', 'random', 'one'], labels: { rings: 'Skifter utover (ringer)', 'spiral-arms': 'Spiralarmer', random: 'Tilfeldig', one: 'Én farge' }, default: 'rings' },
    { key: 'colorBands', label: 'Antall fargebånd', type: 'range', min: 2, max: 30, step: 1, default: 6, showIf: { colorMode: 'rings' } },
  ],
};

export function generate({ boundsMm: b, params: p, rng, layerCount = 1 }) {
  const lc = Math.max(1, p.layerCount || layerCount || 1);
  const layers = Array.from({ length: lc }, (_, i) => ({ layerIndex: i, name: lc > 1 ? `Farge ${i + 1}` : 'Dupp', polylines: [] }));
  const cx = b.x + b.w * (p.centerX ?? 0.5), cy = b.y + b.h * (p.centerY ?? 0.5);
  const hole = Math.max(0, p.holeMm ?? 0);
  const size = (p.sizePct ?? 90) / 100;
  const R = (Math.min(b.w, b.h) / 2) * size;
  const n = Math.round(p.count ?? 900);
  const sp = p.spacingMm ?? 4.2;
  const pts = []; // [x, y, t (0..1 utover), arm]
  if (p.pattern === 'sunflower') {
    for (let i = 0; i < n; i++) {
      const r = hole + (R - hole) * Math.sqrt((i + 0.5) / n);
      const a = i * GOLDEN;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, r / R, i % 13]);
    }
  } else if (p.pattern === 'rings') {
    for (let r = Math.max(sp * 0.5, hole), k = 0; r <= R && pts.length < n; r += sp, k++) {
      const m = Math.max(1, Math.round((2 * Math.PI * r) / sp));
      const off = rng.random() * Math.PI * 2;
      for (let j = 0; j < m && pts.length < n; j++) {
        const a = off + (j / m) * Math.PI * 2;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, r / R, k]);
      }
    }
  } else if (p.pattern === 'rows' || p.pattern === 'waves') {
    const w = b.w * size, h = b.h * size;
    const x0 = cx - w / 2, y0 = cy - h / 2;
    for (let y = y0, k = 0; y <= y0 + h && pts.length < n; y += sp * 0.87, k++)
      for (let x = x0 + (k % 2 ? sp / 2 : 0); x <= x0 + w && pts.length < n; x += sp) {
        const yy = p.pattern === 'waves' ? y + Math.sin((x - x0) / (w / 4)) * sp * 1.5 : y;
        pts.push([x, yy, (y - y0) / h, k]);
      }
  } else {
    for (let t = 0; t < n * 20 && pts.length < n; t++) {
      const x = cx + (rng.random() * 2 - 1) * b.w * size * 0.5, y = cy + (rng.random() * 2 - 1) * b.h * size * 0.5;
      pts.push([x, y, Math.min(1, Math.hypot(x - cx, y - cy) / R), 0]);
    }
  }
  const jit = p.jitterMm ?? 0.3;
  for (const [x0, y0, t, arm] of pts) {
    const x = x0 + rng.gaussian(0, jit), y = y0 + rng.gaussian(0, jit);
    const len = Math.max(0.2, (p.dabLengthMm ?? 2.5) * (1 + (p.grow ?? 0.4) * (t - 0.5) * 2));
    let a;
    const rad = Math.atan2(y - cy, x - cx);
    if (p.orientation === 'radial') a = rad;
    else if (p.orientation === 'fixed') a = ((p.angleDeg ?? 45) * Math.PI) / 180;
    else if (p.orientation === 'random') a = rng.random() * Math.PI * 2;
    else a = rad + Math.PI / 2;
    const dab = makeDab(p.dabShape || 'stroke', x, y, len, a);
    let li = 0;
    if (lc > 1) {
      if (p.colorMode === 'rings') li = Math.min(Math.round(p.colorBands ?? 6) - 1, Math.floor(t * (p.colorBands ?? 6))) % lc;
      else if (p.colorMode === 'spiral-arms') li = arm % lc;
      else if (p.colorMode === 'random') li = Math.floor(rng.random() * lc);
    }
    layers[li].polylines.push(...dab);
  }
  return layers.filter((l) => l.polylines.length);
}

function makeDab(shape, x, y, len, a) {
  const c = Math.cos(a), s = Math.sin(a);
  if (shape === 'press') return [[[x, y], [x + 0.1, y]]];
  if (shape === 'circle') {
    const r = len / 2, out = [];
    for (let i = 0; i <= 14; i++) {
      const t = (i / 14) * Math.PI * 2;
      out.push([x + Math.cos(t) * r, y + Math.sin(t) * r]);
    }
    return [out];
  }
  if (shape === 'cross') {
    const h = len / 2;
    return [[[x - c * h, y - s * h], [x + c * h, y + s * h]], [[x + s * h, y - c * h], [x - s * h, y + c * h]]];
  }
  if (shape === 'comma') {
    const out = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const bend = Math.sin(t * Math.PI) * len * 0.25;
      out.push([x + c * (t - 0.5) * len - s * bend, y + s * (t - 0.5) * len + c * bend]);
    }
    return [out];
  }
  const h = len / 2;
  return [[[x - c * h, y - s * h], [x + c * h, y + s * h]]];
}
