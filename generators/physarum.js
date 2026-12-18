// generators/physarum.js
// Slimsopp (Physarum polycephalum) etter Jeff Jones' agentmodell (2010): tusenvis av små
// «agenter» legger igjen et duftspor, kjenner etter sporet foran seg (venstre, rett fram, høyre)
// og svinger mot det sterkeste. Sporet sprer seg og dunster bort. Etter en stund danner sporene
// et nettverk av årer, som tegnes som sporlinjer (agentenes veier) eller som koter rundt årene.

import { isolines } from '../core/marchingSquares.js';
import { chaikin, simplify, length } from '../core/polyline.js';

const PRESETS = {
  network: { sensorAngleDeg: 30, turnAngleDeg: 45, sensorDistMm: 3, decay: 0.1, startMode: 'random', foodCount: 0, drawMode: 'contours' },
  veins: { sensorAngleDeg: 22, turnAngleDeg: 45, sensorDistMm: 4, decay: 0.1, startMode: 'disc', foodCount: 0, drawMode: 'trails' },
  food: { sensorAngleDeg: 35, turnAngleDeg: 30, sensorDistMm: 5, decay: 0.08, startMode: 'random', foodCount: 9, drawMode: 'contours' },
  cells: { sensorAngleDeg: 60, turnAngleDeg: 30, sensorDistMm: 2.5, decay: 0.15, startMode: 'random', foodCount: 0, drawMode: 'contours' },
  ring: { sensorAngleDeg: 28, turnAngleDeg: 45, sensorDistMm: 4, decay: 0.1, startMode: 'ring', foodCount: 0, drawMode: 'trails' },
};
const PRESET_LABELS = {
  network: 'Nettverk',
  veins: 'Årer fra midten',
  food: 'Mellom matkilder',
  cells: 'Celler og bobler',
  ring: 'Fra en ring',
};

export const meta = {
  id: 'physarum',
  name: 'Slimsopp (Physarum)',
  category: 'Organisk vekst',
  presets: PRESETS,
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'network', preset: true },
    { key: 'agents', label: 'Antall agenter', type: 'range', min: 500, max: 40000, step: 500, default: 15000 },
    { key: 'iterations', label: 'Iterasjoner', type: 'range', min: 20, max: 1500, step: 10, default: 300 },
    { key: 'startMode', label: 'Start', type: 'select', options: ['random', 'disc', 'ring', 'center'], labels: { random: 'Spredt over arket', disc: 'Skive i midten', ring: 'Ring', center: 'Ett punkt' }, default: 'random' },
    { key: 'foodCount', label: 'Matkilder', type: 'range', min: 0, max: 30, step: 1, default: 0, help: 'Punkter som hele tiden gir duft. Slimsoppen lager stier mellom dem.' },
    { key: 'drawFood', label: 'Tegn matkildene', type: 'checkbox', default: true, showIf: (p) => p.foodCount > 0 },
    { key: 'sensorAngleDeg', label: 'Følervinkel (°)', type: 'range', min: 5, max: 90, step: 1, default: 30 },
    { key: 'turnAngleDeg', label: 'Svingvinkel (°)', type: 'range', min: 5, max: 90, step: 1, default: 45 },
    { key: 'sensorDistMm', label: 'Følerlengde (mm)', type: 'range', min: 1, max: 25, step: 0.5, default: 3 },
    { key: 'stepMm', label: 'Steglengde (mm)', type: 'range', min: 0.2, max: 3, step: 0.05, default: 0.5, advanced: true },
    { key: 'decay', label: 'Hvor fort sporet dunster bort', type: 'range', min: 0.01, max: 0.5, step: 0.005, default: 0.1 },
    { key: 'cellMm', label: 'Rutenett (fin ← → grov; mm)', type: 'range', min: 0.5, max: 3, step: 0.05, default: 0.8, reverse: true, advanced: true },
    { type: 'heading', label: 'Tegning' },
    { key: 'drawMode', label: 'Tegnes som', type: 'select', options: ['trails', 'contours', 'both'], labels: { trails: 'Sporlinjer (agentenes veier)', contours: 'Koter rundt årene', both: 'Begge' }, default: 'contours' },
    { key: 'drawnAgents', label: 'Sporlinjer: antall', type: 'range', min: 50, max: 6000, step: 50, default: 900, showIf: (p) => p.drawMode !== 'contours' },
    { key: 'trailSteps', label: 'Sporlinjer: lengde (steg)', type: 'range', min: 10, max: 600, step: 5, default: 120, showIf: (p) => p.drawMode !== 'contours' },
    { key: 'contourLevels', label: 'Koter: antall', type: 'range', min: 1, max: 6, step: 1, default: 2, showIf: (p) => p.drawMode !== 'trails' },
    { key: 'contourLevel', label: 'Koter: nivå (tynne ← → tykke årer)', type: 'range', min: 0.05, max: 0.9, step: 0.01, default: 0.3, reverse: true, showIf: (p) => p.drawMode !== 'trails' },
    { key: 'smoothing', label: 'Glatting', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'minLengthMm', label: 'Min. linjelengde (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 2 },
  ],
};

export function generate({ boundsMm: b, params: p, rng, progress, shapeWall }) {
  const cell = p.cellMm;
  const W = Math.max(8, Math.floor(b.w / cell));
  const H = Math.max(8, Math.floor(b.h / cell));
  const gw = W * cell;
  const gh = H * cell;
  const ox = b.x + (b.w - gw) / 2;
  const oy = b.y + (b.h - gh) / 2;
  const T = new Float32Array(W * H);
  const T2 = new Float32Array(W * H);
  // Vegg: celler utenfor formen er stengt
  const open = new Uint8Array(W * H).fill(1);
  if (shapeWall)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const inn = shapeWall.inside(ox + (i + 0.5) * cell, oy + (j + 0.5) * cell);
        open[j * W + i] = (shapeWall.mode === 'inside' ? inn : !inn) ? 1 : 0;
      }

  const N = Math.min(Math.round(p.agents), Math.floor(W * H * 0.6));
  // Hver rute rommer helst én agent (som i Jones' modell); det hindrer at alt samler seg i tykke tau
  const occ = new Uint16Array(W * H);
  const ax = new Float32Array(N);
  const ay = new Float32Array(N);
  const aa = new Float32Array(N);
  const cx = gw / 2;
  const cy = gh / 2;
  const R = Math.min(gw, gh) / 2;
  // Startskiven må være stor nok til at agentene får plass (omtrent halvfulle ruter)
  const discR = Math.min(R * 0.9, Math.max(R * 0.3, Math.sqrt((N * cell * cell) / (0.5 * Math.PI))));
  for (let k = 0; k < N; k++) {
    let x, y, a;
    for (let t = 0; t < 20; t++) {
      if (p.startMode === 'disc') {
        const r = discR * Math.sqrt(rng.random());
        const th = rng.range(0, Math.PI * 2);
        x = cx + r * Math.cos(th);
        y = cy + r * Math.sin(th);
        a = th;
      } else if (p.startMode === 'ring') {
        const th = rng.range(0, Math.PI * 2);
        const r = R * 0.75 + rng.range(-1, 1) * Math.min(R * 0.2, (N * cell * cell) / (2 * Math.PI * R * 0.75));
        x = cx + r * Math.cos(th);
        y = cy + r * Math.sin(th);
        a = th + Math.PI + rng.range(-0.6, 0.6);
      } else if (p.startMode === 'center') {
        const r = discR * 0.5 * Math.sqrt(rng.random());
        const th = rng.range(0, Math.PI * 2);
        x = cx + r * Math.cos(th);
        y = cy + r * Math.sin(th);
        a = th;
      } else {
        x = rng.range(0, gw);
        y = rng.range(0, gh);
        a = rng.range(0, Math.PI * 2);
      }
      const i = Math.floor(x / cell);
      const j = Math.floor(y / cell);
      if (i >= 0 && j >= 0 && i < W && j < H && open[j * W + i] && (t > 14 || !occ[j * W + i])) break;
    }
    ax[k] = Math.min(gw - 1e-3, Math.max(0, x));
    ay[k] = Math.min(gh - 1e-3, Math.max(0, y));
    aa[k] = a;
    occ[Math.floor(ay[k] / cell) * W + Math.floor(ax[k] / cell)]++;
  }
  const food = [];
  for (let k = 0; k < p.foodCount; k++)
    for (let t = 0; t < 30; t++) {
      const x = rng.range(0.08, 0.92) * gw;
      const y = rng.range(0.08, 0.92) * gh;
      const i = Math.floor(x / cell);
      const j = Math.floor(y / cell);
      if (!open[j * W + i]) continue;
      food.push([x, y, i, j]);
      break;
    }

  const SA = (p.sensorAngleDeg * Math.PI) / 180;
  const RA = (p.turnAngleDeg * Math.PI) / 180;
  const SO = p.sensorDistMm;
  const step = p.stepMm;
  const dep = 1;
  const keep = 1 - p.decay;
  const sense = (x, y) => {
    const i = Math.floor(x / cell);
    const j = Math.floor(y / cell);
    if (i < 0 || j < 0 || i >= W || j >= H || !open[j * W + i]) return -1;
    return T[j * W + i];
  };
  const its = Math.round(p.iterations);
  const drawTrails = p.drawMode !== 'contours';
  const trailSteps = Math.min(its, Math.round(p.trailSteps));
  const nd = Math.min(N, Math.round(p.drawnAgents));
  const tracks = drawTrails ? Array.from({ length: nd }, () => []) : [];
  const segs = [];
  let tx = null;
  let ty = null;
  let ta = null;
  for (let it = 0; it < its; it++) {
    const record = drawTrails && it >= its - trailSteps;
    for (let k = 0; k < N; k++) {
      const x = ax[k];
      const y = ay[k];
      const a = aa[k];
      const f = sense(x + Math.cos(a) * SO, y + Math.sin(a) * SO);
      const l = sense(x + Math.cos(a - SA) * SO, y + Math.sin(a - SA) * SO);
      const r = sense(x + Math.cos(a + SA) * SO, y + Math.sin(a + SA) * SO);
      let na = a;
      if (f >= l && f >= r) {
        // rett fram
      } else if (f < l && f < r) na += rng.bool() ? RA : -RA;
      else if (l > r) na -= RA;
      else na += RA;
      let nx = x + Math.cos(na) * step;
      let ny = y + Math.sin(na) * step;
      const i = Math.floor(nx / cell);
      const j = Math.floor(ny / cell);
      const ci = Math.floor(y / cell) * W + Math.floor(x / cell);
      const ni = j * W + i;
      const outside = i < 0 || j < 0 || i >= W || j >= H || !open[ni];
      if (outside || (ni !== ci && occ[ni] > 0)) {
        // Snu ved kanten, formveggen eller en opptatt rute
        na = rng.range(0, Math.PI * 2);
        nx = x;
        ny = y;
      } else {
        T[ni] += dep;
        if (ni !== ci) {
          occ[ci]--;
          occ[ni]++;
        }
      }
      ax[k] = nx;
      ay[k] = ny;
      aa[k] = na;
    }
    if (record) {
      // Sporlinjer: egne «sporere» som følger årene uten å legge spor eller ta plass
      if (!tx) {
        tx = new Float32Array(nd);
        ty = new Float32Array(nd);
        ta = new Float32Array(nd);
        for (let q = 0; q < nd; q++) {
          const k = Math.floor(rng.random() * N);
          tx[q] = ax[k];
          ty[q] = ay[k];
          ta[q] = aa[k];
        }
      }
      for (let q = 0; q < nd; q++) {
        const x = tx[q];
        const y = ty[q];
        const a = ta[q];
        const f = sense(x + Math.cos(a) * SO, y + Math.sin(a) * SO);
        const l = sense(x + Math.cos(a - SA) * SO, y + Math.sin(a - SA) * SO);
        const r = sense(x + Math.cos(a + SA) * SO, y + Math.sin(a + SA) * SO);
        let na = a;
        const turn = RA * 0.35;
        if (f >= l && f >= r) na += rng.range(-0.05, 0.05);
        else if (f < l && f < r) na += rng.bool() ? turn : -turn;
        else if (l > r) na -= turn;
        else na += turn;
        const nx = x + Math.cos(na) * step;
        const ny = y + Math.sin(na) * step;
        if (sense(nx, ny) < 0) {
          ta[q] = na + Math.PI;
          breakTrack(tracks, segs, q);
          continue;
        }
        tx[q] = nx;
        ty[q] = ny;
        ta[q] = na;
        tracks[q].push([ox + nx, oy + ny]);
      }
    }
    for (const [, , i, j] of food) T[j * W + i] += 40;
    // Spredning (3x3-snitt, delt i to retninger) og fordamping
    for (let j = 0; j < H; j++) {
      const r = j * W;
      for (let i = 0; i < W; i++) T2[r + i] = T[r + (i > 0 ? i - 1 : i)] + T[r + i] + T[r + (i < W - 1 ? i + 1 : i)];
    }
    for (let j = 0; j < H; j++) {
      const a = (j > 0 ? j - 1 : j) * W;
      const c = (j < H - 1 ? j + 1 : j) * W;
      const r = j * W;
      for (let i = 0; i < W; i++) T[r + i] = open[r + i] ? ((T2[a + i] + T2[r + i] + T2[c + i]) / 9) * keep : 0;
    }
    if ((it & 7) === 0) progress?.((0.9 * it) / its);
  }

  const sm = Math.round(p.smoothing);
  const finish = (pl, tol) => {
    const s = simplify(sm > 0 && pl.length > 3 ? chaikin(pl, sm) : pl, tol);
    return s.length >= 2 && length(s) >= p.minLengthMm ? s : null;
  };
  const layers = [];
  if (drawTrails) {
    for (let k = 0; k < nd; k++) breakTrack(tracks, segs, k);
    const out = [];
    for (const pl of segs) {
      const s = finish(pl, step * 0.15);
      if (s) out.push(s);
    }
    layers.push({ layerIndex: 0, name: 'Spor', polylines: out });
  }
  if (p.drawMode !== 'trails') {
    // Normaliser til [0, 1] med en høy persentil, så nivåene virker likt uansett tetthet
    const vals = Array.from(T).filter((v) => v > 0).sort((a, c) => a - c);
    const top = vals.length ? vals[Math.floor(vals.length * 0.98)] || 1 : 1;
    const data = new Float32Array(W * H);
    for (let k = 0; k < W * H; k++) data[k] = Math.min(1.5, T[k] / top);
    const grid = { cols: W, rows: H, cellMm: cell, x0: ox, y0: oy, data };
    const n = Math.round(p.contourLevels);
    const out = [];
    for (let l = 0; l < n; l++) {
      const t = p.contourLevel * (1 + l * 0.6);
      for (const pl of isolines(grid, Math.min(1.2, t), { padValue: 0 })) {
        const s = finish(pl, cell * 0.1);
        if (s) out.push(s);
      }
    }
    layers.push({ layerIndex: drawTrails ? 1 : 0, name: 'Årer', polylines: out });
  }
  if (food.length && p.drawFood) {
    const circles = food.map(([x, y]) => Array.from({ length: 25 }, (_, q) => [ox + x + 1.5 * Math.cos((q / 24) * Math.PI * 2), oy + y + 1.5 * Math.sin((q / 24) * Math.PI * 2)]));
    layers.push({ layerIndex: layers.length, name: 'Matkilder', polylines: circles });
  }
  return layers;
}

function breakTrack(tracks, segs, k) {
  if (tracks[k].length >= 2) segs.push(tracks[k]);
  tracks[k] = [];
}
