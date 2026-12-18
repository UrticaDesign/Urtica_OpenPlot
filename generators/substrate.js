// generators/substrate.js
// Sprekkmønster (etter Jared Tarbells «Substrate», 2003): sprekker vokser i rette eller svakt
// buede linjer til de treffer en annen sprekk, kanten eller formveggen. Når en sprekk stopper,
// starter nye sprekker fra et tilfeldig punkt på en eksisterende sprekk, på skrå eller vinkelrett.
// Resultatet ligner tørket leire, gammel lakk, is eller et bykart. Valgfri skyggelegging med
// korte streker eller prikker på den ene siden av hver sprekk (Tarbells «sand»).

import { simplify, length } from '../core/polyline.js';

const PRESETS = {
  clay: { angleMode: 'free', branchAngleDeg: 90, angleJitterDeg: 6, curvature: 0, maxCracks: 260, startCracks: 3, shading: 'none' },
  city: { angleMode: 'grid', branchAngleDeg: 90, angleJitterDeg: 0, curvature: 0, maxCracks: 320, startCracks: 2, shading: 'none' },
  ice: { angleMode: 'free', branchAngleDeg: 55, angleJitterDeg: 20, curvature: 0, maxCracks: 380, startCracks: 5, shading: 'none' },
  organic: { angleMode: 'free', branchAngleDeg: 80, angleJitterDeg: 15, curvature: 0.6, maxCracks: 220, startCracks: 3, shading: 'none' },
  sand: { angleMode: 'free', branchAngleDeg: 90, angleJitterDeg: 4, curvature: 0, maxCracks: 160, startCracks: 3, shading: 'lines' },
};
const PRESET_LABELS = {
  clay: 'Tørket leire',
  city: 'Bykart (rette vinkler)',
  ice: 'Is og glass (skrå sprekker)',
  organic: 'Buede sprekker',
  sand: 'Med skygge (Tarbells sand)',
};

export const meta = {
  id: 'substrate',
  name: 'Sprekkmønster (Substrate)',
  category: 'Organisk vekst',
  presets: PRESETS,
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: Object.keys(PRESETS), labels: PRESET_LABELS, default: 'clay', preset: true },
    { key: 'maxCracks', label: 'Antall sprekker', type: 'range', min: 10, max: 1500, step: 10, default: 260 },
    { key: 'startCracks', label: 'Sprekker ved start', type: 'range', min: 1, max: 30, step: 1, default: 3 },
    { key: 'activeMax', label: 'Sprekker som vokser samtidig', type: 'range', min: 1, max: 100, step: 1, default: 20, advanced: true, help: 'Få samtidige sprekker gir lange, rette linjer; mange gir et jevnere nett.' },
    { key: 'angleMode', label: 'Retninger', type: 'select', options: ['free', 'grid'], labels: { free: 'Frie vinkler', grid: 'Bare rette vinkler (rutenett)' }, default: 'free' },
    { key: 'gridAngleDeg', label: 'Rutenettets dreiing (°)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: { angleMode: 'grid' } },
    { key: 'branchAngleDeg', label: 'Vinkel for nye sprekker (°)', type: 'range', min: 15, max: 90, step: 1, default: 90, showIf: { angleMode: 'free' } },
    { key: 'angleJitterDeg', label: 'Tilfeldig vinkelavvik (°)', type: 'range', min: 0, max: 45, step: 1, default: 6, showIf: { angleMode: 'free' } },
    { key: 'curvature', label: 'Krumning', type: 'range', min: 0, max: 3, step: 0.05, default: 0, help: '0 gir rette sprekker. Høyere verdier gir buer.' },
    { key: 'cellMm', label: 'Nøyaktighet (fin ← → grov; mm)', type: 'range', min: 0.25, max: 2, step: 0.05, default: 0.5, reverse: true, advanced: true },
    { key: 'minLengthMm', label: 'Fjern sprekker kortere enn (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 1 },
    { key: 'respectWall', label: 'Sprekkene stopper ved formen', type: 'checkbox', default: true, help: 'Virker når Form er valgt med «Formen som vegg».' },
    { type: 'heading', label: 'Skygge' },
    { key: 'shading', label: 'Skygge langs sprekkene', type: 'select', options: ['none', 'lines', 'dots'], labels: { none: 'Ingen', lines: 'Korte streker', dots: 'Prikker' }, default: 'none' },
    { key: 'shadeSpacingMm', label: 'Skygge: avstand (mm)', type: 'range', min: 0.3, max: 5, step: 0.05, default: 0.9, showIf: (p) => p.shading !== 'none' },
    { key: 'shadeLength', label: 'Skygge: lengde (andel av avstanden til neste sprekk)', type: 'range', min: 0.05, max: 1, step: 0.01, default: 0.35, showIf: (p) => p.shading !== 'none' },
    { key: 'shadeRandom', label: 'Skygge: variasjon', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6, showIf: (p) => p.shading !== 'none' },
    { key: 'shadeMaxMm', label: 'Skygge: lengste strek (mm)', type: 'range', min: 1, max: 40, step: 0.5, default: 8, showIf: (p) => p.shading !== 'none' },
  ],
};

export function generate({ boundsMm: b, params: p, rng, progress, shapeWall }) {
  const cell = p.cellMm;
  const W = Math.max(4, Math.ceil(b.w / cell));
  const H = Math.max(4, Math.ceil(b.h / cell));
  const owner = new Int32Array(W * H).fill(-1);
  const ang = new Float32Array(W * H);
  const filled = []; // [x, y, angle, id]
  const step = cell * 0.6;
  const wall = p.respectWall && shapeWall ? shapeWall : null;
  const blocked = (x, y) => {
    if (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) return true;
    if (!wall) return false;
    const inn = wall.inside(x, y);
    return wall.mode === 'inside' ? !inn : inn;
  };
  const cellOf = (x, y) => {
    const i = Math.floor((x - b.x) / cell);
    const j = Math.floor((y - b.y) / cell);
    return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
  };
  const grid = p.angleMode === 'grid';
  const g0 = (p.gridAngleDeg * Math.PI) / 180;
  const branch = (p.branchAngleDeg * Math.PI) / 180;
  const jit = (p.angleJitterDeg * Math.PI) / 180;
  const curv = p.curvature * 0.02; // radianer per mm ved krumning 1

  const cracks = [];
  const active = [];
  let made = 0;
  const maxCracks = Math.round(p.maxCracks);
  const newCrack = (x, y, a, parent) => {
    const id = made++;
    const c = { id, x, y, a, parent, grace: Math.ceil((2.2 * cell) / step), pts: [[x, y]], cv: curv ? curv * (rng.bool() ? 1 : -1) * rng.range(0.4, 1.2) : 0, side: rng.bool() ? 1 : -1 };
    active.push(c);
    return c;
  };
  const randomStart = () => {
    for (let t = 0; t < 60; t++) {
      const x = b.x + rng.range(0.05, 0.95) * b.w;
      const y = b.y + rng.range(0.05, 0.95) * b.h;
      if (blocked(x, y)) continue;
      const k = cellOf(x, y);
      if (k >= 0 && owner[k] >= 0) continue;
      const a = grid ? g0 + (rng.int(0, 3) * Math.PI) / 2 : rng.range(0, Math.PI * 2);
      return newCrack(x, y, a, -1);
    }
    return null;
  };
  const branchFrom = () => {
    if (!filled.length) return randomStart();
    for (let t = 0; t < 20; t++) {
      const [x, y, a0, id] = filled[Math.floor(rng.random() * filled.length)];
      const sgn = rng.bool() ? 1 : -1;
      const a = grid ? a0 + (sgn * Math.PI) / 2 : a0 + sgn * (branch + rng.range(-jit, jit));
      const c = newCrack(x, y, a, id);
      return c;
    }
    return null;
  };
  for (let k = 0; k < Math.round(p.startCracks); k++) randomStart();

  let guard = 0;
  const maxSteps = 4e6;
  const finish = (c) => {
    if (c.pts.length >= 2) cracks.push(c);
  };
  while (active.length && guard < maxSteps) {
    for (let n = active.length - 1; n >= 0; n--) {
      const c = active[n];
      guard++;
      c.x += Math.cos(c.a) * step;
      c.y += Math.sin(c.a) * step;
      c.a += c.cv * step;
      const k = cellOf(c.x, c.y);
      let stop = k < 0 || blocked(c.x, c.y);
      if (!stop) {
        const o = owner[k];
        if (o >= 0 && o !== c.id && !(c.grace > 0 && o === c.parent)) stop = true;
        else if (o < 0) {
          owner[k] = c.id;
          ang[k] = c.a;
          filled.push([c.x, c.y, c.a, c.id]);
        }
      }
      if (c.grace > 0) c.grace--;
      if (stop) {
        c.pts.push([Math.min(b.x + b.w, Math.max(b.x, c.x)), Math.min(b.y + b.h, Math.max(b.y, c.y))]);
        active.splice(n, 1);
        finish(c);
        // To nye sprekker for hver som stopper (som i originalen)
        for (let s = 0; s < 2 && made < maxCracks; s++) if (active.length < p.activeMax) branchFrom();
        continue;
      }
      // Lagre et punkt hver gang retningen har endret seg merkbart, ellers sjeldent
      const last = c.pts[c.pts.length - 1];
      if (c.cv || Math.hypot(c.x - last[0], c.y - last[1]) > 25) c.pts.push([c.x, c.y]);
    }
    if (!active.length && made < maxCracks && filled.length) {
      // Alle stoppet før antallet er nådd: start på nytt fra eksisterende sprekker
      const before = made;
      for (let s = 0; s < Math.min(p.activeMax, maxCracks - made); s++) branchFrom();
      if (made === before) break;
    }
    if ((guard & 4095) === 0) progress?.(Math.min(0.9, made / maxCracks));
  }
  for (const c of active) {
    c.pts.push([c.x, c.y]);
    finish(c);
  }

  const lines = [];
  for (const c of cracks) {
    const pl = c.cv ? simplify(c.pts, cell * 0.15) : c.pts;
    if (length(pl) >= p.minLengthMm) lines.push(pl);
  }
  const layers = [{ layerIndex: 0, name: 'Sprekker', polylines: lines }];

  if (p.shading !== 'none') {
    const shade = [];
    const sp = p.shadeSpacingMm;
    const reach = Math.max(1, p.shadeMaxMm);
    for (const c of cracks) {
      for (let s = 0; s + 1 < c.pts.length; s++) {
        const [x0, y0] = c.pts[s];
        const [x1, y1] = c.pts[s + 1];
        const L = Math.hypot(x1 - x0, y1 - y0);
        if (L < 1e-6) continue;
        const tx = (x1 - x0) / L;
        const ty = (y1 - y0) / L;
        const nx = -ty * c.side;
        const ny = tx * c.side;
        for (let d = sp * rng.random(); d < L; d += sp) {
          const sx = x0 + tx * d + nx * cell * 0.8;
          const sy = y0 + ty * d + ny * cell * 0.8;
          // Gå vinkelrett ut til neste sprekk eller kanten
          let free = 0;
          for (; free < reach; free += cell * 0.5) {
            const qx = sx + nx * free;
            const qy = sy + ny * free;
            const k = cellOf(qx, qy);
            if (k < 0 || blocked(qx, qy) || (owner[k] >= 0 && owner[k] !== c.id)) break;
          }
          const len = free * p.shadeLength * (1 - p.shadeRandom * rng.random());
          if (len < cell * 0.5) continue;
          if (p.shading === 'lines') shade.push([[sx, sy], [sx + nx * len, sy + ny * len]]);
          else {
            // Prikker som blir glissere utover
            const n = Math.max(1, Math.round(len / sp));
            for (let q = 0; q < n; q++) {
              const f = Math.pow(rng.random(), 1.8);
              const px = sx + nx * len * f;
              const py = sy + ny * len * f;
              shade.push([[px, py], [px + 0.15, py + 0.15]]);
            }
          }
        }
      }
    }
    if (shade.length) layers.push({ layerIndex: 1, name: 'Skygge', polylines: shade });
  }
  return layers;
}
