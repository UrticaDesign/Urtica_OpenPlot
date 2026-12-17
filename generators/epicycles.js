// generators/epicycles.js
// Episykler og Fourier-armer (Kategori 13 #4): en kjede roterende armer, Maurer-roser, og
// «planetdans» der linjer trekkes mellom to planeter over mange omløp (Venus–Jorden gir et pentagram).

import { fitCentered, splitIntoLayers, TAU, DEG } from '../core/machine.js';

const PLANETS = { mercury: 87.969, venus: 224.701, earth: 365.256, mars: 686.98, jupiter: 4332.59, saturn: 10759.22 };
const PLANET_R = { mercury: 0.387, venus: 0.723, earth: 1, mars: 1.524, jupiter: 5.203, saturn: 9.537 };
const PAIRS = { 'venus-earth': ['venus', 'earth', 8], 'earth-mars': ['earth', 'mars', 15], 'mercury-venus': ['mercury', 'venus', 4], 'jupiter-saturn': ['jupiter', 'saturn', 60], 'mercury-earth': ['mercury', 'earth', 6] };

export const meta = {
  id: 'epicycles',
  name: 'Episykler, Maurer-roser og planetdans',
  category: 'Tegnemaskiner',
  params: [
    { key: 'mode', label: 'Type', type: 'select', options: ['epicycles', 'maurer-rose', 'planet-dance'], labels: { epicycles: 'Episykler (roterende armer)', 'maurer-rose': 'Maurer-rose', 'planet-dance': 'Planetdans' }, default: 'epicycles' },
    { type: 'heading', label: 'Episykler' },
    { key: 'armCount', label: 'Antall armer', type: 'range', min: 2, max: 6, step: 1, default: 4, showIf: { mode: 'epicycles' } },
    { key: 'symmetry', label: 'Symmetri (antall armer i rosetten)', type: 'range', min: 2, max: 12, step: 1, default: 5, showIf: { mode: 'epicycles' } },
    { key: 'maxSpeed', label: 'Høyeste armfart', type: 'range', min: 1, max: 12, step: 1, default: 6, showIf: { mode: 'epicycles' } },
    { key: 'radiusFalloff', label: 'Hvor fort armene blir kortere', type: 'range', min: 0.2, max: 0.95, step: 0.01, default: 0.55, showIf: { mode: 'epicycles' } },
    { key: 'irrational', label: 'Svakt irrasjonell (sporet vandrer)', type: 'range', min: 0, max: 0.02, step: 0.0005, default: 0, showIf: { mode: 'epicycles' } },
    { key: 'rotations', label: 'Runder', type: 'range', min: 1, max: 60, step: 1, default: 1, showIf: { mode: 'epicycles' } },
    { key: 'damping', label: 'Demping', type: 'range', min: 0, max: 0.01, step: 0.0001, default: 0, showIf: { mode: 'epicycles' } },
    { type: 'heading', label: 'Maurer-rose' },
    { key: 'maurerN', label: 'n (blader)', type: 'range', min: 2, max: 12, step: 1, default: 6, showIf: { mode: 'maurer-rose' } },
    { key: 'maurerD', label: 'd (vinkelsteg i grader)', type: 'range', min: 1, max: 179, step: 1, default: 71, showIf: { mode: 'maurer-rose' } },
    { key: 'showRose', label: 'Tegn rosen også', type: 'checkbox', default: true, showIf: { mode: 'maurer-rose' } },
    { type: 'heading', label: 'Planetdans' },
    { key: 'planetPair', label: 'Planeter', type: 'select', options: Object.keys(PAIRS), labels: { 'venus-earth': 'Venus og Jorden (pentagram)', 'earth-mars': 'Jorden og Mars', 'mercury-venus': 'Merkur og Venus', 'jupiter-saturn': 'Jupiter og Saturn', 'mercury-earth': 'Merkur og Jorden' }, default: 'venus-earth', showIf: { mode: 'planet-dance' } },
    { key: 'lineCount', label: 'Antall linjer', type: 'range', min: 50, max: 1500, step: 10, default: 600, showIf: { mode: 'planet-dance' } },
    { key: 'orbitScale', label: 'Antall omløp (× standard)', type: 'range', min: 0.25, max: 3, step: 0.05, default: 1, showIf: { mode: 'planet-dance' } },
    { key: 'showOrbits', label: 'Tegn banene', type: 'checkbox', default: true, showIf: { mode: 'planet-dance' } },
  ],
};

function epicycleArms(p, rng) {
  // Farter ≡ 1 (mod symmetri) gir symmetri; tilfeldig valgt fra seed
  const n = Math.round(p.armCount);
  const m = Math.round(p.symmetry);
  const used = new Set([1]);
  const arms = [{ r: 1, w: 1, ph: 0 }];
  let r = 1;
  for (let i = 1; i < n; i++) {
    let w = 1;
    for (let tries = 0; tries < 40 && used.has(w); tries++) {
      const k = rng.int(-Math.ceil(p.maxSpeed / m) - 1, Math.ceil(p.maxSpeed / m) + 1);
      w = 1 + k * m;
    }
    if (used.has(w)) w = 1 + (i + 1) * m * (i % 2 ? -1 : 1);
    used.add(w);
    r *= p.radiusFalloff * rng.range(0.7, 1.3);
    arms.push({ r, w: w * (1 + p.irrational * i), ph: rng.range(0, TAU) });
  }
  return arms;
}

export function generate({ boundsMm: b, params: p, rng }) {
  if (p.mode === 'maurer-rose') {
    const n = Math.round(p.maurerN);
    const d = Math.round(p.maurerD);
    const rose = (th) => Math.sin(n * th);
    const pts = [];
    for (let k = 0; k <= 360; k++) {
      const th = k * d * DEG;
      const r = rose(th);
      pts.push([r * Math.cos(th), r * Math.sin(th)]);
    }
    const layers = [{ layerIndex: 0, name: 'Maurer-rose', polylines: fitCentered([pts], b, 1) }];
    if (p.showRose) {
      const rp = [];
      for (let k = 0; k <= 3600; k++) {
        const th = (k / 3600) * TAU;
        const r = rose(th);
        rp.push([r * Math.cos(th), r * Math.sin(th)]);
      }
      layers.push({ layerIndex: 1, name: 'Rose', polylines: fitCentered([rp], b, 1) });
    }
    return layers;
  }
  if (p.mode === 'planet-dance') {
    const [a, c, orbitsB] = PAIRS[p.planetPair];
    const T = PLANETS[c] * orbitsB * p.orbitScale;
    const n = Math.round(p.lineCount);
    const lines = [];
    const pos = (pl, t) => [PLANET_R[pl] * Math.cos((TAU * t) / PLANETS[pl]), PLANET_R[pl] * Math.sin((TAU * t) / PLANETS[pl])];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * T;
      const l = [pos(a, t), pos(c, t)];
      lines.push(i % 2 ? l.reverse() : l);
    }
    const maxR = Math.max(PLANET_R[a], PLANET_R[c]);
    const layers = [{ layerIndex: 0, name: 'Planetdans', polylines: fitCentered(lines, b, maxR) }];
    if (p.showOrbits) {
      const orbits = [a, c].map((pl) => Array.from({ length: 361 }, (_, k) => [PLANET_R[pl] * Math.cos(k * DEG), PLANET_R[pl] * Math.sin(k * DEG)]));
      layers.push({ layerIndex: 1, name: 'Baner', polylines: fitCentered(orbits, b, maxR) });
    }
    return layers;
  }
  const arms = epicycleArms(p, rng);
  const rot = Math.round(p.rotations);
  const steps = Math.min(60000, Math.round(1500 * rot * Math.max(1, p.maxSpeed / 3)));
  const pl = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * TAU * rot;
    const e = Math.exp((-p.damping * t * 10) / TAU);
    let x = 0;
    let y = 0;
    for (const arm of arms) {
      x += arm.r * e * Math.cos(arm.w * t + arm.ph);
      y += arm.r * e * Math.sin(arm.w * t + arm.ph);
    }
    pl.push([x, y]);
  }
  const maxR = arms.reduce((s, a) => s + a.r, 0);
  return splitIntoLayers(fitCentered([pl], b, maxR)[0], 1, 'Episykler');
}
