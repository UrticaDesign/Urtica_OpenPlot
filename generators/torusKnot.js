// generators/torusKnot.js
// Matematiske knuter: torusknuter (p, q) og noen kjente knuter (kløverblad, åttetallsknute,
// Lissajous-knute), tegnet ovenfra med luke der tråden går under, eller som et rør.

export const meta = {
  id: 'torusKnot',
  name: 'Matematiske knuter',
  category: 'Matematikk',
  seedless: true,
  params: [
    { key: 'knot', label: 'Knute', type: 'select', options: ['torus', 'figure8', 'lissajous'], labels: { torus: 'Torusknute (p, q)', figure8: 'Åttetallsknute', lissajous: 'Lissajous-knute' }, default: 'torus' },
    { key: 'p', label: 'p (runder rundt hullet)', type: 'range', min: 1, max: 15, step: 1, default: 3, showIf: { knot: 'torus' } },
    { key: 'q', label: 'q (runder gjennom hullet)', type: 'range', min: 1, max: 15, step: 1, default: 7, showIf: { knot: 'torus' } },
    { key: 'innerRatio', label: 'Hullets størrelse', type: 'range', min: 0.1, max: 0.9, step: 0.01, default: 0.45, showIf: { knot: 'torus' } },
    { key: 'lx', label: 'Frekvens x', type: 'range', min: 1, max: 9, step: 1, default: 3, showIf: { knot: 'lissajous' } },
    { key: 'ly', label: 'Frekvens y', type: 'range', min: 1, max: 9, step: 1, default: 2, showIf: { knot: 'lissajous' } },
    { key: 'lz', label: 'Frekvens z', type: 'range', min: 1, max: 9, step: 1, default: 7, showIf: { knot: 'lissajous' } },
    { key: 'style', label: 'Tegnes som', type: 'select', options: ['gaps', 'tube', 'line'], labels: { gaps: 'Linje med luke under kryss', tube: 'Rør (to kanter) med over og under', line: 'Bare linjen' }, default: 'gaps' },
    { key: 'gapMm', label: 'Luke / rørbredde (mm)', type: 'range', min: 0.5, max: 12, step: 0.1, default: 3, showIf: { style: ['gaps', 'tube'] } },
    { key: 'tubeLines', label: 'Linjer i røret', type: 'range', min: 2, max: 9, step: 1, default: 2, showIf: { style: 'tube' } },
    { key: 'sizePct', label: 'Størrelse (%)', type: 'range', min: 10, max: 100, step: 1, default: 88 },
  ],
};

const TAU = Math.PI * 2;

export function generate({ boundsMm: b, params: p }) {
  const N = 2400;
  const pts3 = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * TAU;
    pts3.push(knotPoint(p, t));
  }
  // Skaler til tegneområdet (projeksjon ovenfra: x, y; z avgjør over/under)
  let m = 1e-9;
  for (const [x, y] of pts3) m = Math.max(m, Math.abs(x), Math.abs(y));
  const R = (Math.min(b.w, b.h) / 2) * ((p.sizePct ?? 88) / 100);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const P = pts3.map(([x, y, z]) => [cx + (x / m) * R, cy + (y / m) * R, z]);
  P.push(P[0]);
  const style = p.style || 'gaps';
  if (style === 'line') return [{ layerIndex: 0, name: 'Knute', polylines: [P.map(([x, y]) => [x, y])] }];
  const gap = p.gapMm ?? 3;
  // Finn kryssinger mellom segmentene og hvilken del som er under
  const under = new Uint8Array(P.length);
  const segs = P.length - 1;
  const cell = Math.max(gap * 2, 4);
  const grid = new Map();
  for (let i = 0; i < segs; i++) {
    const k = `${Math.floor(P[i][0] / cell)},${Math.floor(P[i][1] / cell)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  }
  const marks = []; // [segmentIndex, t] der tråden er under
  for (let i = 0; i < segs; i++) {
    const gx = Math.floor(P[i][0] / cell), gy = Math.floor(P[i][1] / cell);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const j of grid.get(`${gx + dx},${gy + dy}`) || []) {
          if (j <= i + 1 || (i === 0 && j === segs - 1)) continue;
          const x = intersect(P[i], P[i + 1], P[j], P[j + 1]);
          if (!x) continue;
          const zi = P[i][2] + (P[i + 1][2] - P[i][2]) * x.t;
          const zj = P[j][2] + (P[j + 1][2] - P[j][2]) * x.u;
          if (zi < zj) marks.push([i, x.t]);
          else marks.push([j, x.u]);
        }
  }
  // Arclengde for hvert punkt, så lukene kan måles i mm
  const s = [0];
  for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = s[s.length - 1];
  const holes = marks.map(([i, t]) => s[i] + (s[i + 1] - s[i]) * t).sort((a, c) => a - c);
  const isHole = (d) => holes.some((h) => Math.abs(h - d) < gap / 2 || Math.abs(h - d) > total - gap / 2);
  if (style === 'gaps') {
    const out = [];
    let cur = [];
    for (let i = 0; i < P.length; i++) {
      if (isHole(s[i])) {
        if (cur.length >= 2) out.push(cur);
        cur = [];
      } else cur.push([P[i][0], P[i][1]]);
    }
    if (cur.length >= 2) out.push(cur);
    return [{ layerIndex: 0, name: 'Knute', polylines: out }];
  }
  // Rør: parallelle linjer; der røret går under, brytes alle linjene litt bredere
  const L = Math.max(2, Math.round(p.tubeLines ?? 2));
  const out = [];
  const holeW = gap * 1.6;
  const isTubeHole = (d) => holes.some((h) => Math.abs(h - d) < holeW / 2 || Math.abs(h - d) > total - holeW / 2);
  for (let k = 0; k < L; k++) {
    const off = (k / (L - 1) - 0.5) * gap;
    let cur = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)];
      const dx = c[0] - a[0], dy = c[1] - a[1];
      const Ln = Math.hypot(dx, dy) || 1;
      if (isTubeHole(s[i])) {
        if (cur.length >= 2) out.push(cur);
        cur = [];
        continue;
      }
      cur.push([P[i][0] - (dy / Ln) * off, P[i][1] + (dx / Ln) * off]);
    }
    if (cur.length >= 2) out.push(cur);
  }
  return [{ layerIndex: 0, name: 'Knute', polylines: out }];
}

function knotPoint(p, t) {
  if (p.knot === 'figure8') {
    return [(2 + Math.cos(2 * t)) * Math.cos(3 * t), (2 + Math.cos(2 * t)) * Math.sin(3 * t), Math.sin(4 * t)];
  }
  if (p.knot === 'lissajous') {
    return [Math.cos((p.lx ?? 3) * t + 0.7), Math.cos((p.ly ?? 2) * t + 0.2), Math.cos((p.lz ?? 7) * t)];
  }
  const P = Math.round(p.p ?? 3), Q = Math.round(p.q ?? 7);
  const r = p.innerRatio ?? 0.45;
  const rr = 1 + r * Math.cos(Q * t);
  return [rr * Math.cos(P * t), rr * Math.sin(P * t), r * Math.sin(Q * t)];
}

function intersect(a, b, c, d) {
  const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1];
  const den = r0 * s1 - r1 * s0;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den;
  const u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u };
}
