// generators/dla.js
// Krystallvekst (DLA, diffusjonsbegrenset aggregering; Witten og Sander 1981): partikler vandrer
// tilfeldig til de treffer klyngen og fester seg. Klyngen vokser som rimfrost, koraller,
// lyn eller elvedelta. Hver partikkel husker hvilken den festet seg til, så resultatet tegnes
// som greiner (et tre) i stedet for prikker; greinene kan bli tynnere ut mot tuppene.

import { chaikin, simplify, length } from '../core/polyline.js';

const PRESETS = {
  frost: { seedMode: 'point', particles: 6000, stickiness: 1, bias: 0, sizeMm: 0.9, branchStyle: 'branches' },
  coral: { seedMode: 'line', particles: 5000, stickiness: 0.6, bias: 0.25, sizeMm: 1, branchStyle: 'branches' },
  lightning: { seedMode: 'point', particles: 4000, stickiness: 1, bias: 0.45, sizeMm: 0.8, branchStyle: 'branches' },
  inward: { seedMode: 'circle', particles: 5000, stickiness: 1, bias: 0, sizeMm: 0.9, branchStyle: 'branches' },
  colony: { seedMode: 'multi', particles: 5000, stickiness: 0.8, bias: 0, sizeMm: 1, branchStyle: 'branches' },
  dots: { seedMode: 'point', particles: 3000, stickiness: 0.5, bias: 0, sizeMm: 1.2, branchStyle: 'circles' },
};
const PRESET_LABELS = {
  frost: 'Rimfrost (fra et punkt)',
  coral: 'Korall (opp fra bunnen)',
  lightning: 'Stjerne (lange, rette armer)',
  inward: 'Innover fra en ring',
  colony: 'Flere kolonier',
  dots: 'Prikker',
};

export const meta = {
  id: 'dla',
  name: 'Krystallvekst (DLA)',
  category: 'Organisk vekst',
  presets: PRESETS,
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'frost', preset: true },
    { key: 'seedMode', label: 'Vokser fra', type: 'select', options: ['point', 'multi', 'line', 'circle'], labels: { point: 'Ett punkt i midten', multi: 'Flere punkter', line: 'Bunnen av arket', circle: 'En ring (vokser innover)' }, default: 'point' },
    { key: 'seedCount', label: 'Antall startpunkter', type: 'range', min: 2, max: 12, step: 1, default: 4, showIf: { seedMode: 'multi' } },
    { key: 'particles', label: 'Antall partikler', type: 'range', min: 200, max: 20000, step: 100, default: 6000 },
    { key: 'autoSize', label: 'Tilpass partikkelstørrelsen til arket', type: 'checkbox', default: true, help: 'Velger størrelsen slik at klyngen omtrent fyller arket med det valgte antallet partikler.' },
    { key: 'sizeMm', label: 'Partikkelstørrelse (mm)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 0.9, showIf: { autoSize: false } },
    { key: 'stickiness', label: 'Klebrighet', type: 'range', min: 0.05, max: 1, step: 0.01, default: 1, help: 'Lav klebrighet gir tettere, buskete vekst; 1 gir tynne, spisse greiner.' },
    { key: 'bias', label: 'Drift mot klyngen', type: 'range', min: 0, max: 1, step: 0.01, default: 0, help: 'Partiklene driver mot klyngen i stedet for å vandre fritt. Gir lange, rette greiner.' },
    { key: 'maxReach', label: 'Største utstrekning (andel av arket)', type: 'range', min: 0.2, max: 1, step: 0.01, default: 0.95 },
    { type: 'heading', label: 'Tegning' },
    { key: 'branchStyle', label: 'Tegnes som', type: 'select', options: ['branches', 'circles', 'both'], labels: { branches: 'Greiner', circles: 'Små sirkler', both: 'Begge' }, default: 'branches' },
    { key: 'thickTrunk', label: 'Tykkere stamme (ekstra streker)', type: 'range', min: 0, max: 4, step: 1, default: 1, showIf: (p) => p.branchStyle !== 'circles', help: 'Greiner med mange partikler bak seg får parallelle ekstra streker.' },
    { key: 'pruneTips', label: 'Fjern korte sidegreiner (partikler)', type: 'range', min: 0, max: 20, step: 1, default: 0, showIf: (p) => p.branchStyle !== 'circles' },
    { key: 'smoothing', label: 'Glatting', type: 'range', min: 0, max: 3, step: 1, default: 1, showIf: (p) => p.branchStyle !== 'circles' },
  ],
};

export function generate({ boundsMm: b, params: p, rng, progress, shapeWall }) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const half = Math.min(b.w, b.h) / 2;
  const N = Math.round(p.particles);
  // Avstand mellom festede partikler; «tilpass» bruker klyngens fraktale dimensjon (≈ 1,71)
  let d = p.sizeMm;
  if (p.autoSize) {
    const R = half * p.maxReach;
    const loose = 1 + 0.25 * p.bias;
    if (p.seedMode === 'point') d = R / (0.6 * loose * Math.pow(N, 0.585));
    else if (p.seedMode === 'multi') d = (R * 0.45) / (0.6 * Math.pow(N / Math.max(2, p.seedCount), 0.585));
    else if (p.seedMode === 'line') d = Math.sqrt((0.55 * b.w * b.h * p.maxReach * 0.85) / N);
    else d = Math.sqrt((0.12 * Math.PI * R * R) / N);
    d = Math.min(4, Math.max(0.3, d));
  }
  const inArea = (x, y) => {
    if (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) return false;
    if (!shapeWall) return true;
    const inn = shapeWall.inside(x, y);
    return shapeWall.mode === 'inside' ? inn : !inn;
  };
  // Rutenett for raske nabooppslag
  const cs = d;
  const GW = Math.ceil(b.w / cs) + 2;
  const GH = Math.ceil(b.h / cs) + 2;
  const head = new Int32Array(GW * GH).fill(-1);
  const nextIdx = [];
  const px = [];
  const py = [];
  const parent = [];
  const gcell = (x, y) => {
    const i = Math.floor((x - b.x) / cs) + 1;
    const j = Math.floor((y - b.y) / cs) + 1;
    return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i;
  };
  const add = (x, y, par) => {
    const id = px.length;
    px.push(x);
    py.push(y);
    parent.push(par);
    const c = gcell(x, y);
    nextIdx.push(c >= 0 ? head[c] : -1);
    if (c >= 0) head[c] = id;
    return id;
  };
  const nearest = (x, y, r) => {
    const i0 = Math.floor((x - b.x) / cs) + 1;
    const j0 = Math.floor((y - b.y) / cs) + 1;
    const span = Math.ceil(r / cs);
    let best = -1;
    let bd = r * r;
    for (let j = j0 - span; j <= j0 + span; j++) {
      if (j < 0 || j >= GH) continue;
      for (let i = i0 - span; i <= i0 + span; i++) {
        if (i < 0 || i >= GW) continue;
        for (let k = head[j * GW + i]; k >= 0; k = nextIdx[k]) {
          const dx = px[k] - x;
          const dy = py[k] - y;
          const dd = dx * dx + dy * dy;
          if (dd < bd) {
            bd = dd;
            best = k;
          }
        }
      }
    }
    return best;
  };

  // Frø
  const mode = p.seedMode;
  const seeds = [];
  if (mode === 'point') seeds.push([cx, cy]);
  else if (mode === 'multi') {
    const n = Math.round(p.seedCount);
    for (let k = 0; k < n; k++)
      for (let t = 0; t < 30; t++) {
        const x = b.x + rng.range(0.15, 0.85) * b.w;
        const y = b.y + rng.range(0.15, 0.85) * b.h;
        if (seeds.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > half * 0.35) || t === 29) {
          seeds.push([x, y]);
          break;
        }
      }
  } else if (mode === 'line') {
    const y = b.y + b.h - d * 0.5;
    for (let x = b.x + d / 2; x < b.x + b.w; x += d) add(x, y, -1);
  } else if (mode === 'circle') {
    const R = half * p.maxReach;
    const n = Math.ceil((2 * Math.PI * R) / d);
    for (let k = 0; k < n; k++) add(cx + R * Math.cos((k / n) * 2 * Math.PI), cy + R * Math.sin((k / n) * 2 * Math.PI), -1);
  }
  for (const [x, y] of seeds) add(x, y, -1);
  const seedCount = px.length;

  // Klyngens utstrekning, brukt til å sette ut og flytte partikler raskt
  const reach = new Float64Array(Math.max(1, seeds.length)); // radius per frø (punkt/flere)
  let top = b.y + b.h - d; // linje: høyeste punkt
  let inner = half * p.maxReach; // ring: innerste radius
  const maxR = half * p.maxReach;
  const stick = p.stickiness;
  const bias = p.bias;
  let stuckCount = 0;
  let launches = 0;
  const maxLaunches = N * 60;
  const capture = d * 1.0;

  const launch = () => {
    if (mode === 'point' || mode === 'multi') {
      const s = Math.floor(rng.random() * seeds.length);
      const r = reach[s] + 4 * d;
      const a = rng.range(0, Math.PI * 2);
      return [seeds[s][0] + r * Math.cos(a), seeds[s][1] + r * Math.sin(a), s];
    }
    if (mode === 'line') return [b.x + rng.random() * b.w, top - 4 * d, 0];
    const r = Math.max(0, inner - 4 * d);
    const a = rng.range(0, Math.PI * 2);
    const rr = r * Math.sqrt(rng.random()) * 0.1 + r * 0.9;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a), 0];
  };
  // Hvor langt partikkelen trygt kan hoppe uten å kunne treffe klyngen
  const safe = (x, y, s) => {
    if (mode === 'point') return Math.hypot(x - seeds[0][0], y - seeds[0][1]) - reach[0] - 2 * d;
    if (mode === 'multi') {
      let m = Infinity;
      for (let k = 0; k < seeds.length; k++) m = Math.min(m, Math.hypot(x - seeds[k][0], y - seeds[k][1]) - reach[k] - 2 * d);
      return m;
    }
    if (mode === 'line') return top - y - 2 * d;
    return inner - Math.hypot(x - cx, y - cy) - 2 * d;
  };
  const tooFar = (x, y, s) => {
    if (mode === 'point' || mode === 'multi') return Math.hypot(x - seeds[s][0], y - seeds[s][1]) > reach[s] * 2 + 30 * d;
    if (mode === 'line') return y < top - 40 * d;
    return false;
  };
  const target = (x, y, s) => {
    if (mode === 'point' || mode === 'multi') return [seeds[s][0] - x, seeds[s][1] - y];
    if (mode === 'line') return [0, 1];
    return [x - cx, y - cy];
  };

  let done = false;
  let rejects = 0;
  while (stuckCount < N && launches < maxLaunches && !done) {
    launches++;
    let [x, y, s] = launch();
    for (let st = 0; st < 20000; st++) {
      const sd = safe(x, y, s);
      let len = sd > d ? sd : d * 0.7;
      if (sd <= d) {
        // Inne i klyngens område: hopp så langt det er tomt rundt partikkelen
        const k = nearest(x, y, 6 * d);
        if (k < 0) len = 5 * d;
        else {
          const free = Math.hypot(px[k] - x, py[k] - y) - d;
          if (free > d) len = free;
        }
      }
      let a = rng.range(0, Math.PI * 2);
      let dx = Math.cos(a);
      let dy = Math.sin(a);
      if (bias > 0 && sd <= d) {
        const [tx, ty] = target(x, y, s);
        const tl = Math.hypot(tx, ty) || 1;
        dx = dx * (1 - bias) + (tx / tl) * bias;
        dy = dy * (1 - bias) + (ty / tl) * bias;
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
      }
      const nx = x + dx * len;
      const ny = y + dy * len;
      if (!inArea(nx, ny) || tooFar(nx, ny, s)) {
        if (!inArea(nx, ny) && mode !== 'circle') {
          // Slipp partikkelen og start en ny (kanten fanger ikke)
          if (tooFar(nx, ny, s) || !inArea(x, y)) break;
          continue;
        }
        break;
      }
      x = nx;
      y = ny;
      if (sd > d) continue;
      const k = nearest(x, y, capture);
      if (k >= 0 && rng.random() < stick) {
        // Fest i riktig avstand fra naboen
        const vx = x - px[k];
        const vy = y - py[k];
        const vl = Math.hypot(vx, vy) || 1;
        const fx = px[k] + (vx / vl) * d;
        const fy = py[k] + (vy / vl) * d;
        if (!inArea(fx, fy)) break;
        // Utenfor største utstrekning: partikkelen fester seg ikke (klyngen blir rund, ikke ett langt arm)
        if (mode === 'point' && Math.hypot(fx - cx, fy - cy) > maxR) {
          if (++rejects > 400) done = true; // klyngen er full
          break;
        }
        rejects = 0;
        add(fx, fy, k);
        stuckCount++;
        if (mode === 'point' || mode === 'multi') {
          // Finn hvilket frø partikkelen hører til (følg foreldrene)
          let r = k;
          while (parent[r] >= 0) r = parent[r];
          const si = Math.max(0, r - seedCount + seeds.length);
          const dist = Math.hypot(fx - seeds[si][0], fy - seeds[si][1]);
          if (dist > reach[si]) reach[si] = Math.min(dist, maxR);
        } else if (mode === 'line') {
          top = Math.min(top, fy);
          if (b.y + b.h - top >= b.h * p.maxReach) done = true;
        } else {
          inner = Math.min(inner, Math.hypot(fx - cx, fy - cy));
          if (inner <= half * 0.04) done = true;
        }
        if ((stuckCount & 255) === 0) progress?.(0.9 * (stuckCount / N));
        break;
      }
    }
  }

  const layers = [];
  const total = px.length;
  
  if (p.branchStyle !== 'circles') {
    // Antall etterkommere per partikkel (for stamme og beskjæring)
    const kids = new Int32Array(total);
    for (let k = total - 1; k >= seedCount; k--) if (parent[k] >= 0) kids[parent[k]] += kids[k] + 1;
    const childCount = new Int32Array(total);
    for (let k = seedCount; k < total; k++) if (parent[k] >= 0) childCount[parent[k]]++;
    const keep = (k) => k < seedCount || kids[k] + 1 > p.pruneTips || parent[k] < 0;
    // Greiner: fra hvert blad opp til en forgrening som alt er tegnet
    const used = new Uint8Array(total);
    const order = [];
    for (let k = seedCount; k < total; k++) if (childCount[k] === 0 && keep(k)) order.push(k);
    // Lengste greiner først gir lange, sammenhengende streker
    const depth = new Int32Array(total);
    for (let k = seedCount; k < total; k++) depth[k] = parent[k] >= 0 ? depth[parent[k]] + 1 : 0;
    order.sort((a, c) => depth[c] - depth[a]);
    const lines = [];
    const trunk = [];
    const sm = Math.round(p.smoothing);
    for (const leaf of order) {
      const pl = [];
      let k = leaf;
      while (k >= 0) {
        if (!keep(k)) break;
        pl.push([px[k], py[k]]);
        if (used[k]) break;
        used[k] = 1;
        k = parent[k];
      }
      if (pl.length < 2) continue;
      lines.push(sm > 0 && pl.length > 3 ? simplify(chaikin(pl, sm), d * 0.08) : pl);
    }
    // Stamme: parallelle streker langs kanter med mange etterkommere
    const extra = Math.round(p.thickTrunk);
    if (extra > 0) {
      const thr = Math.max(20, total * 0.02);
      for (let k = seedCount; k < total; k++) {
        const q = parent[k];
        if (q < 0 || kids[k] < thr) continue;
        const n = Math.min(extra, Math.floor(Math.log2(kids[k] / thr)) + 1);
        const vx = px[k] - px[q];
        const vy = py[k] - py[q];
        const l = Math.hypot(vx, vy) || 1;
        const nx = -vy / l;
        const ny = vx / l;
        for (let m = 1; m <= n; m++) {
          const off = (Math.ceil(m / 2) * (m % 2 ? 1 : -1) * d) / 3;
          trunk.push([[px[q] + nx * off, py[q] + ny * off], [px[k] + nx * off, py[k] + ny * off]]);
        }
      }
    }
    layers.push({ layerIndex: 0, name: 'Greiner', polylines: lines.filter((l) => length(l) > 0) });
    if (trunk.length) layers.push({ layerIndex: 1, name: 'Stamme', polylines: trunk });
  }
  if (p.branchStyle !== 'branches') {
    const r = d * 0.42;
    const n = Math.max(8, Math.round((2 * Math.PI * r) / 0.3));
    const circles = [];
    for (let k = 0; k < total; k++) {
      const pl = [];
      for (let q = 0; q <= n; q++) pl.push([px[k] + r * Math.cos((q / n) * 2 * Math.PI), py[k] + r * Math.sin((q / n) * 2 * Math.PI)]);
      circles.push(pl);
    }
    layers.push({ layerIndex: layers.length, name: 'Partikler', polylines: circles });
  }
  return layers;
}
