// generators/metroMap.js
// Fiktive T-banekart (Kategori 12 #5): oktilineære linjer (0°, 45°, 90°, 135°) på et rutenett med
// avrundede hjørner, valgfri ringlinje og elv, stasjoner (sirkler eller streker), knutepunkter der
// linjer møtes, og fiktive stasjonsnavn i strekfont. Hver linje får sin egen penn (opptil fire).

import { resample } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';
import { textPolylines, textWidth } from '../core/strokeFont.js';

export const meta = {
  id: 'metroMap',
  name: 'T-banekart',
  category: 'Prosedyrelle verdener',
  params: [
    { key: 'lineCount', label: 'Antall linjer', type: 'range', min: 2, max: 8, step: 1, default: 4 },
    { key: 'stationsPerLine', label: 'Stasjoner per linje', type: 'range', min: 4, max: 24, step: 1, default: 11 },
    { key: 'gridStepMm', label: 'Rutenett (mm)', type: 'range', min: 4, max: 16, step: 0.5, default: 8 },
    { key: 'cornerRadiusMm', label: 'Hjørneradius (mm)', type: 'range', min: 0, max: 8, step: 0.25, default: 3 },
    { key: 'lineStrokes', label: 'Strektykkelse (parallelle streker)', type: 'range', min: 1, max: 4, step: 1, default: 2 },
    { key: 'includeRingLine', label: 'Ringlinje', type: 'checkbox', default: true },
    { key: 'includeRiver', label: 'Elv', type: 'checkbox', default: true },
    { key: 'stationStyle', label: 'Stasjoner', type: 'select', options: ['circles', 'ticks'], labels: { circles: 'Sirkler', ticks: 'Korte streker' }, default: 'ticks' },
    { key: 'stationRadiusMm', label: 'Stasjonsstørrelse (mm)', type: 'range', min: 0.6, max: 3, step: 0.05, default: 1.2 },
    { key: 'showStationLabels', label: 'Stasjonsnavn', type: 'checkbox', default: true },
    { key: 'labelSizeMm', label: 'Tekststørrelse (mm)', type: 'range', min: 1, max: 4, step: 0.1, default: 1.7, showIf: (p) => p.showStationLabels || p.showLegend },
    { key: 'showLegend', label: 'Tegnforklaring', type: 'checkbox', default: true },
  ],
};

const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const COLORS = ['#d62828', '#1d4ed8', '#15803d', '#e07b00'];
const COLOR_NAMES = ['rød', 'blå', 'grønn', 'oransje'];
const A = ['NOR', 'SKOG', 'BRO', 'BERG', 'LIA', 'HOLM', 'VIK', 'MYR', 'ÅS', 'TORG', 'KIRKE', 'STRAND', 'MØLLE', 'ELVE', 'BAKKE', 'SAG', 'LUND', 'HAGE', 'SJØ', 'RINGE'];
const B = ['VEIEN', 'PARKEN', 'TORGET', 'BYEN', 'DALEN', 'HAVNA', 'SENTER', 'STASJON', 'SLETTA', 'KRYSSET', 'LØKKA', 'HAUGEN', 'GATA', 'BRUA', ''];
const octile = (di, dj) => {
  const a = Math.abs(di);
  const b = Math.abs(dj);
  return Math.max(a, b) + (Math.SQRT2 - 1) * Math.min(a, b);
};

/** Avrunder hjørnene i en hjørneliste med sirkelbuer (radius r). */
function fillet(pts, r, closed = false) {
  const n = pts.length;
  if (r <= 0 || n < 3) return closed ? [...pts, pts[0]] : pts.slice();
  const out = [];
  for (let i = 0; i < n; i++) {
    const P = pts[i];
    if (!closed && (i === 0 || i === n - 1)) {
      out.push(P);
      continue;
    }
    const Aa = pts[(i - 1 + n) % n];
    const Bb = pts[(i + 1) % n];
    const la = Math.hypot(Aa[0] - P[0], Aa[1] - P[1]);
    const lb = Math.hypot(Bb[0] - P[0], Bb[1] - P[1]);
    if (la < 1e-6 || lb < 1e-6) continue;
    const u = [(Aa[0] - P[0]) / la, (Aa[1] - P[1]) / la];
    const v = [(Bb[0] - P[0]) / lb, (Bb[1] - P[1]) / lb];
    const phi = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    if (phi > Math.PI - 1e-3) {
      out.push(P);
      continue;
    }
    const t = Math.tan(phi / 2);
    const d = Math.min(r / t, la * 0.48, lb * 0.48);
    const rr = d * t;
    const bis = [u[0] + v[0], u[1] + v[1]];
    const bl = Math.hypot(bis[0], bis[1]);
    const c = [P[0] + (bis[0] / bl) * (rr / Math.sin(phi / 2)), P[1] + (bis[1] / bl) * (rr / Math.sin(phi / 2))];
    const T1 = [P[0] + u[0] * d, P[1] + u[1] * d];
    const T2 = [P[0] + v[0] * d, P[1] + v[1] * d];
    const a1 = Math.atan2(T1[1] - c[1], T1[0] - c[0]);
    let da = Math.atan2(T2[1] - c[1], T2[0] - c[0]) - a1;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const k = Math.max(2, Math.ceil(Math.abs(da) / 0.2));
    for (let s = 0; s <= k; s++) out.push([c[0] + rr * Math.cos(a1 + (da * s) / k), c[1] + rr * Math.sin(a1 + (da * s) / k)]);
  }
  if (closed) out.push(out[0]);
  return out;
}

/** Parallell forskyvning av en tett polylinje (normal fra naboene). */
function offset(pl, o) {
  if (!o) return pl;
  return pl.map((pt, i) => {
    const a = pl[Math.max(0, i - 1)];
    const c = pl[Math.min(pl.length - 1, i + 1)];
    const dx = c[0] - a[0];
    const dy = c[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [pt[0] - (dy / l) * o, pt[1] + (dx / l) * o];
  });
}

/** Hjørnene i en nodesti (fjerner punkter på rette strekk). */
function corners(nodes) {
  const out = [nodes[0]];
  for (let i = 1; i < nodes.length - 1; i++) {
    const [a, b, c] = [nodes[i - 1], nodes[i], nodes[i + 1]];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0 || (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) out.push(b);
  }
  out.push(nodes[nodes.length - 1]);
  return out;
}

export function generate({ boundsMm: b, params: p, rng }) {
  const g = p.gridStepMm;
  const margin = Math.max(6, g);
  const legendH = p.showLegend ? 6 + 4.5 * Math.ceil((p.lineCount + (p.includeRingLine ? 1 : 0)) / 2) : 0;
  const nx = Math.max(4, Math.floor((b.w - 2 * margin) / g));
  const ny = Math.max(4, Math.floor((b.h - 2 * margin - legendH) / g));
  const ox = b.x + (b.w - nx * g) / 2;
  const oy = b.y + (b.h - legendH - ny * g) / 2;
  const toMm = ([i, j]) => [ox + i * g, oy + j * g];
  const ci = Math.round(nx / 2);
  const cj = Math.round(ny / 2);
  const inGrid = (i, j) => i >= 0 && j >= 0 && i <= nx && j <= ny;
  const usedEdge = new Map();
  const ek = (a, b2) => (a[0] < b2[0] || (a[0] === b2[0] && a[1] < b2[1]) ? `${a}|${b2}` : `${b2}|${a}`);
  const nodeLines = new Map();

  // Én linje: tilfeldig gange mot målet med få knekk og høyst 45° per knekk
  const walk = (start, target, seen = new Set()) => {
    const path = [start];
    seen.add(`${start}`);
    let cur = start;
    let best = 0;
    let bd = Infinity;
    DIRS.forEach(([di, dj], k) => {
      const d = octile(target[0] - cur[0] - di, target[1] - cur[1] - dj);
      if (d < bd) [bd, best] = [d, k];
    });
    let dir = best;
    let runLeft = rng.int(1, 3);
    for (let step = 0; step < 400; step++) {
      if (cur[0] === target[0] && cur[1] === target[1]) break;
      const options = runLeft > 0 ? [dir, (dir + 1) % 8, (dir + 7) % 8] : [dir, (dir + 1) % 8, (dir + 7) % 8];
      let pick = -1;
      let ps = Infinity;
      const here = octile(target[0] - cur[0], target[1] - cur[1]);
      for (const k of options) {
        const nxt = [cur[0] + DIRS[k][0], cur[1] + DIRS[k][1]];
        if (!inGrid(nxt[0], nxt[1]) || seen.has(`${nxt}`)) continue;
        const dist = octile(target[0] - nxt[0], target[1] - nxt[1]);
        let s = dist - here; // fremgang (negativ er bra)
        if (k !== dir) s += runLeft > 0 ? 1.2 : 0.35;
        s += (usedEdge.get(ek(cur, nxt)) || 0) * 1.5;
        s += rng.range(0, 0.5);
        if (s < ps) [ps, pick] = [s, k];
      }
      if (pick < 0) break;
      if (pick !== dir) runLeft = rng.int(2, 5);
      else runLeft--;
      dir = pick;
      const nxt = [cur[0] + DIRS[dir][0], cur[1] + DIRS[dir][1]];
      usedEdge.set(ek(cur, nxt), (usedEdge.get(ek(cur, nxt)) || 0) + 1);
      path.push(nxt);
      seen.add(`${nxt}`);
      cur = nxt;
    }
    return path;
  };

  const lines = [];
  const nL = Math.round(p.lineCount);
  for (let l = 0; l < nL; l++) {
    const a = (l / nL) * Math.PI + rng.range(-0.25, 0.25);
    const rx = nx / 2;
    const ry = ny / 2;
    const off = [rng.int(-2, 2), rng.int(-2, 2)];
    const clampN = ([i, j]) => [Math.max(0, Math.min(nx, i)), Math.max(0, Math.min(ny, j))];
    const s = clampN([Math.round(ci + Math.cos(a) * rx * rng.range(0.75, 1)) + off[0], Math.round(cj + Math.sin(a) * ry * rng.range(0.75, 1)) + off[1]]);
    const t = clampN([Math.round(ci - Math.cos(a) * rx * rng.range(0.75, 1)) - off[0], Math.round(cj - Math.sin(a) * ry * rng.range(0.75, 1)) - off[1]]);
    // Via et tilfeldig punkt nær sentrum, så linjene får knekk og karakter
    const w = clampN([ci + rng.int(-Math.round(nx * 0.25), Math.round(nx * 0.25)), cj + rng.int(-Math.round(ny * 0.25), Math.round(ny * 0.25))]);
    const seen = new Set();
    const first = walk(s, w, seen);
    const last = first[first.length - 1];
    const nodes = last[0] === w[0] && last[1] === w[1] ? [...first, ...walk(w, t, seen).slice(1)] : first;
    lines.push({ nodes, closed: false, name: `Linje ${l + 1}` });
  }
  if (p.includeRingLine) {
    const Ai = Math.max(2, Math.round(Math.min(nx, ny) * 0.3));
    const C = Math.max(1, Math.round(Ai * 0.45));
    const oct = [[Ai, -Ai + C], [Ai, Ai - C], [Ai - C, Ai], [-Ai + C, Ai], [-Ai, Ai - C], [-Ai, -Ai + C], [-Ai + C, -Ai], [Ai - C, -Ai]].map(([i, j]) => [ci + i, cj + j]);
    const nodes = [];
    for (let k = 0; k < 8; k++) {
      const [a0, a1] = [oct[k], oct[(k + 1) % 8]];
      const steps = Math.max(Math.abs(a1[0] - a0[0]), Math.abs(a1[1] - a0[1]));
      for (let s = 0; s < steps; s++) nodes.push([a0[0] + Math.sign(a1[0] - a0[0]) * s, a0[1] + Math.sign(a1[1] - a0[1]) * s]);
    }
    lines.push({ nodes, closed: true, name: 'Ringen' });
  }
  lines.forEach((ln, li) => {
    for (const nd of ln.nodes) {
      const k = `${nd}`;
      if (!nodeLines.has(k)) nodeLines.set(k, new Set());
      nodeLines.get(k).add(li);
    }
  });

  // Stasjoner: jevnt fordelt + alle knutepunkter
  const stations = new Map(); // nøkkel -> {pt, tangent, interchange}
  lines.forEach((ln) => {
    const N = ln.nodes.length;
    const every = Math.max(1, Math.round(N / Math.max(2, p.stationsPerLine - 1)));
    ln.nodes.forEach((nd, i) => {
      const k = `${nd}`;
      const inter = nodeLines.get(k).size > 1;
      const end = !ln.closed && (i === 0 || i === N - 1);
      if (!(inter || end || i % every === 0)) return;
      const a = ln.nodes[ln.closed ? (i - 1 + N) % N : Math.max(0, i - 1)];
      const c = ln.nodes[ln.closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
      const tl = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      if (!stations.has(k)) stations.set(k, { pt: toMm(nd), tangent: [(c[0] - a[0]) / tl, (c[1] - a[1]) / tl], interchange: inter });
    });
  });

  const r = p.stationRadiusMm;
  const holes = [...stations.values()].filter((s) => s.interchange || p.stationStyle === 'circles');
  const holeR = (s) => (s.interchange ? r * 1.35 : r);
  const cutHoles = (pl) => {
    const res = [];
    let cur = [];
    for (const pt of resample(pl, 0.25)) {
      const inside = holes.some((s) => Math.hypot(pt[0] - s.pt[0], pt[1] - s.pt[1]) < holeR(s) + 0.05);
      if (!inside) cur.push(pt);
      else {
        if (cur.length > 1) res.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) res.push(cur);
    return res;
  };

  const lineLayerCount = Math.min(4, lines.length);
  const lineLayers = Array.from({ length: lineLayerCount }, () => []);
  const linePts = [];
  lines.forEach((ln, li) => {
    const pts = corners(ln.closed ? [...ln.nodes] : ln.nodes).map(toMm);
    const dense = resample(fillet(ln.closed ? corners([...ln.nodes, ln.nodes[0], ln.nodes[1]]).slice(1, -1).map(toMm) : pts, p.cornerRadiusMm, ln.closed), 0.4);
    linePts.push(...dense);
    const nS = Math.round(p.lineStrokes);
    for (let s = 0; s < nS; s++) {
      const o = (s - (nS - 1) / 2) * 0.32;
      for (const q of cutHoles(offset(dense, o))) lineLayers[li % lineLayerCount].push(q);
    }
  });

  // Elv: bred, myk og oktilineær bue fra kant til kant, tegnet som to bredder
  const river = [];
  if (p.includeRiver) {
    const horizontal = rng.random() < 0.5;
    const nodes = [];
    let i = horizontal ? 0 : rng.int(Math.round(nx * 0.2), Math.round(nx * 0.8));
    let j = horizontal ? rng.int(Math.round(ny * 0.25), Math.round(ny * 0.75)) : 0;
    nodes.push([i, j]);
    let drift = 0;
    while (horizontal ? i < nx : j < ny) {
      const run = rng.int(2, 4);
      drift = drift === 0 ? (rng.random() < 0.5 ? 1 : -1) : rng.random() < 0.6 ? 0 : drift;
      for (let s = 0; s < run && (horizontal ? i < nx : j < ny); s++) {
        if (horizontal) {
          i++;
          j = Math.max(1, Math.min(ny - 1, j + drift));
        } else {
          j++;
          i = Math.max(1, Math.min(nx - 1, i + drift));
        }
        nodes.push([i, j]);
      }
    }
    const dense = resample(fillet(corners(nodes).map(toMm), g * 1.2), 0.4);
    const half = Math.max(1.2, g * 0.28);
    for (const s of [-half, half]) river.push(...clipPolyline(offset(dense, s), b));
  }

  // Stasjonssymboler og navn
  const marks = [];
  const boxes = [];
  const size = p.labelSizeMm;
  const bucket = new Map();
  const bk = (x, y) => `${Math.floor(x / 2)},${Math.floor(y / 2)}`;
  for (const pt of linePts) {
    const k = bk(pt[0], pt[1]);
    if (!bucket.has(k)) bucket.set(k, []);
    bucket.get(k).push(pt);
  }
  const hitsLine = (x0, y0, x1, y1) => {
    for (let gx = Math.floor(x0 / 2); gx <= Math.floor(x1 / 2); gx++)
      for (let gy = Math.floor(y0 / 2); gy <= Math.floor(y1 / 2); gy++)
        for (const q of bucket.get(`${gx},${gy}`) || []) if (q[0] > x0 && q[0] < x1 && q[1] > y0 && q[1] < y1) return true;
    return false;
  };
  const usedNames = new Set();
  const newName = () => {
    for (let t = 0; t < 20; t++) {
      const n = rng.pick(A) + rng.pick(B);
      if (!usedNames.has(n)) {
        usedNames.add(n);
        return n;
      }
    }
    return rng.pick(A);
  };
  for (const st of stations.values()) {
    const [x, y] = st.pt;
    const [tx, ty] = st.tangent;
    const nrm = [-ty, tx];
    if (st.interchange) {
      for (const rad of [r * 1.35, r * 0.8]) marks.push(Array.from({ length: 25 }, (_, k) => [x + rad * Math.cos((k / 24) * 2 * Math.PI), y + rad * Math.sin((k / 24) * 2 * Math.PI)]));
    } else if (p.stationStyle === 'circles') {
      marks.push(Array.from({ length: 21 }, (_, k) => [x + r * Math.cos((k / 20) * 2 * Math.PI), y + r * Math.sin((k / 20) * 2 * Math.PI)]));
    }
    if (!p.showStationLabels) {
      if (!st.interchange && p.stationStyle === 'ticks') marks.push([[x + nrm[0] * 0.4, y + nrm[1] * 0.4], [x + nrm[0] * (r * 1.5), y + nrm[1] * (r * 1.5)]]);
      continue;
    }
    const label = newName();
    const w = textWidth(label, size);
    const pad = r * 1.6 + 0.8;
    // Kandidatplasser: på normalen først, så diagonalt
    const cands = [nrm, [-nrm[0], -nrm[1]], [1, -0.6], [-1, -0.6], [1, 0.9], [-1, 0.9]];
    let placed = null;
    for (const [cx, cy] of cands) {
      const ax = x + cx * pad;
      const ay = y + cy * pad;
      const left = cx >= -0.2 ? ax : ax - w;
      const base = ay + (cy > 0.2 ? size : cy < -0.2 ? 0 : size / 2);
      const box = [left - 0.4, base - size - 0.4, left + w + 0.4, base + 0.4];
      if (box[0] < b.x || box[2] > b.x + b.w || box[1] < b.y || box[3] > b.y + b.h) continue;
      if (boxes.some((o) => !(box[2] < o[0] || box[0] > o[2] || box[3] < o[1] || box[1] > o[3]))) continue;
      if (hitsLine(...box)) continue;
      placed = { left, base, box, side: [cx, cy] };
      break;
    }
    if (!st.interchange && p.stationStyle === 'ticks') {
      const sgn = placed && placed.side[0] * nrm[0] + placed.side[1] * nrm[1] < 0 ? -1 : 1;
      marks.push([[x + sgn * nrm[0] * 0.4, y + sgn * nrm[1] * 0.4], [x + sgn * nrm[0] * (r * 1.5), y + sgn * nrm[1] * (r * 1.5)]]);
    }
    if (!placed) continue;
    boxes.push(placed.box);
    marks.push(...textPolylines(label, placed.left, placed.base, size));
  }

  // Tegnforklaring
  if (p.showLegend) {
    const ly = b.y + b.h - legendH + 4;
    const colW = b.w / 2;
    lines.forEach((ln, li) => {
      const x = b.x + 2 + (li % 2) * colW;
      const y = ly + Math.floor(li / 2) * 4.5;
      const layer = lineLayers[li % lineLayerCount];
      for (let s = 0; s < Math.round(p.lineStrokes); s++) layer.push([[x, y + (s - (p.lineStrokes - 1) / 2) * 0.32], [x + 10, y + (s - (p.lineStrokes - 1) / 2) * 0.32]]);
      marks.push(...textPolylines(ln.name.toUpperCase(), x + 13, y + size / 2, size));
    });
  }

  const clip = (arr) => arr.flatMap((pl) => clipPolyline(pl, b));
  return [
    ...lineLayers.map((pls, k) => ({ layerIndex: k, name: `Linje ${k + 1} (${COLOR_NAMES[k]})`, color: COLORS[k], polylines: clip(pls) })),
    { layerIndex: 4, name: 'Elv', color: '#38bdf8', polylines: river },
    { layerIndex: 5, name: 'Stasjoner og navn', polylines: clip(marks) },
  ].filter((l) => l.polylines.length);
}
