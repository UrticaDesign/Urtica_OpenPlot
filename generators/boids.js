// generators/boids.js
// Fugleflokk (Craig Reynolds' «boids», 1987): hver fugl følger tre enkle regler – hold avstand
// til de nærmeste, fly samme vei som naboene og hold deg nær flokken. Sammen gir det
// stæreflokker og fiskestimer. Tegnes som sporene etter fuglene (myke, flytende linjer),
// som små fugler eller fisker der de er til slutt, eller som flere «øyeblikksbilder» etter hverandre.

import { simplify, chaikin, length } from '../core/polyline.js';

const PRESETS = {
  flock: { separationMm: 3, viewMm: 10, wind: 0.3, count: 140, steps: 420, separation: 1.4, alignment: 1, cohesion: 0.8, drawMode: 'trails', startMode: 'random' },
  murmuration: { count: 420, steps: 320, separation: 1.8, separationMm: 4.5, viewMm: 14, alignment: 1.4, cohesion: 0.5, wind: 0.9, drawMode: 'snapshots', startMode: 'cluster', birdSizeMm: 1.6, snapshotCount: 4 },
  school: { count: 120, steps: 300, separation: 2, separationMm: 8, viewMm: 18, alignment: 1.8, cohesion: 0.5, wind: 0.2, drawMode: 'birds', startMode: 'cluster', birdShape: 'fish', birdSizeMm: 4 },
  river: { separationMm: 3, viewMm: 10, wind: 0.3, count: 200, steps: 500, separation: 1.2, alignment: 1.8, cohesion: 0.4, drawMode: 'trails', startMode: 'stream' },
  swirl: { separationMm: 3, viewMm: 10, wind: 0.3, count: 120, steps: 600, separation: 1.5, alignment: 0.8, cohesion: 1.6, drawMode: 'trails', startMode: 'cluster' },
};
const PRESET_LABELS = {
  flock: 'Flokk (spor)',
  murmuration: 'Stæreflokk (øyeblikksbilder)',
  school: 'Fiskestim',
  river: 'Strøm av spor',
  swirl: 'Virvel',
};

export const meta = {
  id: 'boids',
  name: 'Fugleflokk og fiskestim (boids)',
  category: 'Fysikk og dynamiske systemer',
  presets: PRESETS,
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'flock', preset: true },
    { key: 'count', label: 'Antall fugler', type: 'range', min: 5, max: 800, step: 5, default: 140 },
    { key: 'steps', label: 'Antall steg', type: 'range', min: 20, max: 2000, step: 10, default: 420 },
    { key: 'startMode', label: 'Start', type: 'select', options: ['random', 'cluster', 'stream'], labels: { random: 'Spredt', cluster: 'Samlet i midten', stream: 'Fra venstre kant' }, default: 'random' },
    { key: 'speedMm', label: 'Fart (mm per steg)', type: 'range', min: 0.2, max: 4, step: 0.05, default: 1 },
    { key: 'viewMm', label: 'Synsvidde (mm)', type: 'range', min: 2, max: 40, step: 0.5, default: 10 },
    { key: 'separation', label: 'Hold avstand', type: 'range', min: 0, max: 4, step: 0.05, default: 1.4 },
    { key: 'separationMm', label: 'Ønsket avstand (mm)', type: 'range', min: 0.5, max: 15, step: 0.1, default: 3 },
    { key: 'alignment', label: 'Fly samme vei', type: 'range', min: 0, max: 4, step: 0.05, default: 1 },
    { key: 'cohesion', label: 'Hold sammen', type: 'range', min: 0, max: 4, step: 0.05, default: 0.8 },
    { key: 'turnDeg', label: 'Største sving per steg (°)', type: 'range', min: 1, max: 45, step: 1, default: 8 },
    { key: 'wind', label: 'Vind og uro', type: 'range', min: 0, max: 2, step: 0.01, default: 0.3 },
    { key: 'edgeMm', label: 'Snur før kanten (mm)', type: 'range', min: 0, max: 60, step: 1, default: 20 },
    { type: 'heading', label: 'Tegning' },
    { key: 'drawMode', label: 'Tegnes som', type: 'select', options: ['trails', 'birds', 'snapshots', 'both'], labels: { trails: 'Spor', birds: 'Fugler der de er til slutt', snapshots: 'Øyeblikksbilder', both: 'Spor og fugler' }, default: 'trails' },
    { key: 'trailSteps', label: 'Sporlengde (steg)', type: 'range', min: 5, max: 2000, step: 5, default: 260, showIf: (p) => p.drawMode === 'trails' || p.drawMode === 'both' },
    { key: 'snapshotCount', label: 'Antall øyeblikksbilder', type: 'range', min: 2, max: 20, step: 1, default: 6, showIf: { drawMode: 'snapshots' } },
    { key: 'birdShape', label: 'Figur', type: 'select', options: ['chevron', 'bird', 'fish', 'arrow', 'dot'], labels: { chevron: 'Vinkel (V)', bird: 'Fugl (m-form)', fish: 'Fisk', arrow: 'Pil', dot: 'Prikk' }, default: 'bird', showIf: (p) => p.drawMode !== 'trails' },
    { key: 'birdSizeMm', label: 'Figurstørrelse (mm)', type: 'range', min: 0.5, max: 12, step: 0.1, default: 2.5, showIf: (p) => p.drawMode !== 'trails' },
    { key: 'smoothing', label: 'Glatting av spor', type: 'range', min: 0, max: 3, step: 1, default: 1, showIf: (p) => p.drawMode === 'trails' || p.drawMode === 'both' },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise, progress, shapeWall }) {
  const N = Math.round(p.count);
  const speed = p.speedMm;
  const view = p.viewMm;
  const sepD = p.separationMm;
  const maxTurn = (p.turnDeg * Math.PI) / 180;
  const edge = Math.min(p.edgeMm, Math.min(b.w, b.h) / 3);
  const x = new Float64Array(N);
  const y = new Float64Array(N);
  const a = new Float64Array(N);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const s0 = rng.range(0, Math.PI * 2);
  for (let i = 0; i < N; i++) {
    if (p.startMode === 'cluster') {
      const r = Math.min(b.w, b.h) * 0.12 * Math.sqrt(rng.random());
      const t = rng.range(0, Math.PI * 2);
      x[i] = cx + r * Math.cos(t);
      y[i] = cy + r * Math.sin(t);
      a[i] = s0 + rng.gaussian(0, 0.5);
    } else if (p.startMode === 'stream') {
      x[i] = b.x + edge + rng.range(0, b.w * 0.15);
      y[i] = b.y + b.h * (0.25 + 0.5 * rng.random());
      a[i] = rng.gaussian(0, 0.3);
    } else {
      x[i] = b.x + edge + rng.random() * Math.max(1, b.w - 2 * edge);
      y[i] = b.y + edge + rng.random() * Math.max(1, b.h - 2 * edge);
      a[i] = rng.range(0, Math.PI * 2);
    }
  }
  const outside = (px, py) => {
    if (!shapeWall) return false;
    const inn = shapeWall.inside(px, py);
    return shapeWall.mode === 'inside' ? !inn : inn;
  };

  const steps = Math.round(p.steps);
  const trails = p.drawMode === 'trails' || p.drawMode === 'both';
  const trailFrom = steps - Math.min(steps, Math.round(p.trailSteps));
  const tracks = Array.from({ length: N }, () => []);
  const snaps = [];
  const nSnap = Math.round(p.snapshotCount);
  const snapAt = new Set();
  if (p.drawMode === 'snapshots') for (let k = 0; k < nSnap; k++) snapAt.add(Math.round(steps * (0.3 + (0.7 * k) / Math.max(1, nSnap - 1))) - 1);

  const cell = Math.max(view, 1);
  const GW = Math.ceil(b.w / cell) + 2;
  const GH = Math.ceil(b.h / cell) + 2;
  const head = new Int32Array(GW * GH);
  const nxt = new Int32Array(N);
  const ci = (px, py) => {
    const i = Math.min(GW - 1, Math.max(0, Math.floor((px - b.x) / cell) + 1));
    const j = Math.min(GH - 1, Math.max(0, Math.floor((py - b.y) / cell) + 1));
    return j * GW + i;
  };
  const na = new Float64Array(N);
  for (let st = 0; st < steps; st++) {
    head.fill(-1);
    for (let i = 0; i < N; i++) {
      const c = ci(x[i], y[i]);
      nxt[i] = head[c];
      head[c] = i;
    }
    for (let i = 0; i < N; i++) {
      let sx = 0, sy = 0, ax = 0, ay = 0, mx = 0, my = 0, n = 0;
      const gi = Math.floor((x[i] - b.x) / cell) + 1;
      const gj = Math.floor((y[i] - b.y) / cell) + 1;
      for (let j = gj - 1; j <= gj + 1; j++) {
        if (j < 0 || j >= GH) continue;
        for (let q = gi - 1; q <= gi + 1; q++) {
          if (q < 0 || q >= GW) continue;
          for (let k = head[j * GW + q]; k >= 0; k = nxt[k]) {
            if (k === i) continue;
            const dx = x[k] - x[i];
            const dy = y[k] - y[i];
            const d = Math.hypot(dx, dy);
            if (d > view || d < 1e-9) continue;
            n++;
            ax += Math.cos(a[k]);
            ay += Math.sin(a[k]);
            mx += dx;
            my += dy;
            if (d < sepD) {
              sx -= (dx / d) * (sepD - d) / sepD;
              sy -= (dy / d) * (sepD - d) / sepD;
            }
          }
        }
      }
      let fx = Math.cos(a[i]);
      let fy = Math.sin(a[i]);
      if (n) {
        const al = Math.hypot(ax, ay) || 1;
        fx += (p.alignment * ax) / al * 0.5;
        fy += (p.alignment * ay) / al * 0.5;
        const ml = Math.hypot(mx, my) || 1;
        fx += (p.cohesion * mx) / ml * 0.3;
        fy += (p.cohesion * my) / ml * 0.3;
        fx += p.separation * sx * 1.5;
        fy += p.separation * sy * 1.5;
      }
      // Vind (støyfelt) og kanter
      if (p.wind > 0) {
        const w = noise.fbm2(x[i] * 0.01, y[i] * 0.01 + st * 0.004, { octaves: 2 }) * Math.PI * 2;
        fx += Math.cos(w) * p.wind * 0.4;
        fy += Math.sin(w) * p.wind * 0.4;
      }
      if (edge > 0) {
        const k = 1.2;
        if (x[i] < b.x + edge) fx += (k * (b.x + edge - x[i])) / edge;
        if (x[i] > b.x + b.w - edge) fx -= (k * (x[i] - (b.x + b.w - edge))) / edge;
        if (y[i] < b.y + edge) fy += (k * (b.y + edge - y[i])) / edge;
        if (y[i] > b.y + b.h - edge) fy -= (k * (y[i] - (b.y + b.h - edge))) / edge;
      }
      const want = Math.atan2(fy, fx);
      let da = want - a[i];
      da = Math.atan2(Math.sin(da), Math.cos(da));
      na[i] = a[i] + Math.max(-maxTurn, Math.min(maxTurn, da));
    }
    for (let i = 0; i < N; i++) {
      let nx = x[i] + Math.cos(na[i]) * speed;
      let ny = y[i] + Math.sin(na[i]) * speed;
      if (outside(nx, ny)) {
        // Formveggen: snu
        na[i] += Math.PI * (0.7 + 0.6 * rng.random());
        nx = x[i];
        ny = y[i];
        if (trails && tracks[i].length) breakTrack(tracks, i, snaps);
      }
      const leave = nx < b.x || ny < b.y || nx > b.x + b.w || ny > b.y + b.h;
      a[i] = na[i];
      if (leave) {
        // Utenfor arket: kom inn igjen på motsatt side som en ny fugl
        if (trails) breakTrack(tracks, i, snaps);
        nx = nx < b.x ? b.x + b.w : nx > b.x + b.w ? b.x : nx;
        ny = ny < b.y ? b.y + b.h : ny > b.y + b.h ? b.y : ny;
      }
      x[i] = nx;
      y[i] = ny;
      if (trails && st >= trailFrom) tracks[i].push([nx, ny]);
    }
    if (snapAt.has(st)) snaps.push(Array.from({ length: N }, (_, i) => [x[i], y[i], a[i]]));
    if ((st & 15) === 0) progress?.((0.9 * st) / steps);
  }

  const layers = [];
  if (trails) {
    for (let i = 0; i < N; i++) breakTrack(tracks, i, snaps);
    const sm = Math.round(p.smoothing);
    const out = [];
    for (const t of tracks.done || []) {
      const s = simplify(sm > 0 && t.length > 3 ? chaikin(t, sm) : t, speed * 0.05);
      if (s.length >= 2 && length(s) > speed * 2) out.push(s);
    }
    layers.push({ layerIndex: 0, name: 'Spor', polylines: out });
  }
  const size = p.birdSizeMm;
  if (p.drawMode === 'birds' || p.drawMode === 'both') {
    const out = [];
    for (let i = 0; i < N; i++) out.push(...figure(p.birdShape, x[i], y[i], a[i], size));
    layers.push({ layerIndex: layers.length, name: 'Fugler', polylines: out });
  }
  if (p.drawMode === 'snapshots') {
    snaps.forEach((snap, k) => {
      const out = [];
      for (const [px, py, pa] of snap) out.push(...figure(p.birdShape, px, py, pa, size));
      layers.push({ layerIndex: Math.min(5, k), name: `Øyeblikk ${k + 1}`, polylines: out, merge: true });
    });
    // Flere øyeblikk enn lag: slå sammen de siste
    const merged = [];
    for (const l of layers) {
      const m = merged.find((q) => q.layerIndex === l.layerIndex);
      if (m) m.polylines.push(...l.polylines);
      else merged.push({ layerIndex: l.layerIndex, name: l.name, polylines: l.polylines });
    }
    return merged;
  }
  return layers;
}

function breakTrack(tracks, i) {
  if (!tracks.done) tracks.done = [];
  if (tracks[i].length >= 2) tracks.done.push(tracks[i]);
  tracks[i] = [];
}

function figure(shape, x, y, a, s) {
  const c = Math.cos(a);
  const si = Math.sin(a);
  const T = (u, v) => [x + u * c - v * si, y + u * si + v * c];
  switch (shape) {
    case 'chevron':
      return [[T(-s * 0.6, -s * 0.6), T(s * 0.4, 0), T(-s * 0.6, s * 0.6)]];
    case 'arrow':
      return [[T(-s * 0.7, 0), T(s * 0.5, 0)], [T(s * 0.1, -s * 0.35), T(s * 0.5, 0), T(s * 0.1, s * 0.35)]];
    case 'fish': {
      const pl = [];
      for (let k = 0; k <= 20; k++) {
        const t = (k / 20) * Math.PI * 2;
        pl.push(T(Math.cos(t) * s * 0.6 + s * 0.1, Math.sin(t) * s * 0.25));
      }
      return [pl, [T(-s * 0.45, 0), T(-s * 0.85, -s * 0.3), T(-s * 0.85, s * 0.3), T(-s * 0.45, 0)]];
    }
    case 'dot': {
      const pl = [];
      const r = Math.max(0.2, s * 0.15);
      for (let k = 0; k <= 10; k++) pl.push(T(Math.cos((k / 10) * Math.PI * 2) * r, Math.sin((k / 10) * Math.PI * 2) * r));
      return [pl];
    }
    default: {
      // «m»-fugl sett ovenfra: to buede vinger
      const pl = [];
      for (let k = 0; k <= 16; k++) {
        const t = -1 + (2 * k) / 16;
        const v = t * s * 0.8;
        const u = -Math.abs(t) * s * 0.35 + Math.sin(Math.abs(t) * Math.PI) * s * 0.18;
        pl.push(T(u, v));
      }
      return [pl];
    }
  }
}
