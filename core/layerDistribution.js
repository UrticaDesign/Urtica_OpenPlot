// core/layerDistribution.js
// Fordeler linjene på flere penner (lag) etter en regel, uavhengig av hva generatoren selv gjør.
// DOM-fri. Brukes av core/pipeline.js når «Antall lag» > 1 og fordelingen ikke er «generator».

import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';

export const DISTRIBUTIONS = ['generator', 'single', 'alternating', 'zonal-h', 'zonal-v', 'rings', 'patches', 'random', 'length', 'direction'];
export const DISTRIBUTION_LABELS = {
  generator: 'Slik generatoren gjør det',
  single: 'Alt på ett lag',
  alternating: 'Vekslende (annenhver linje)',
  'zonal-h': 'Soner ovenfra og ned',
  'zonal-v': 'Soner fra venstre mot høyre',
  rings: 'Ringer fra midten og ut',
  patches: 'Flekker (støy)',
  random: 'Tilfeldig (følger seed)',
  length: 'Etter lengde (lange linjer først)',
  direction: 'Etter retning (vannrett, loddrett, skrått)',
};

function centroid(pl) {
  let x = 0, y = 0;
  for (const p of pl) { x += p[0]; y += p[1]; }
  return [x / pl.length, y / pl.length];
}
function length(pl) {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
}
// Hovedretning (0..π) vektet med segmentlengde, via doble vinkler
function direction(pl) {
  let c = 0, s = 0;
  for (let i = 1; i < pl.length; i++) {
    const dx = pl[i][0] - pl[i - 1][0], dy = pl[i][1] - pl[i - 1][1];
    const l = Math.hypot(dx, dy);
    if (!l) continue;
    const a = 2 * Math.atan2(dy, dx);
    c += Math.cos(a) * l; s += Math.sin(a) * l;
  }
  const a = Math.atan2(s, c) / 2;
  return a < 0 ? a + Math.PI : a;
}
// Like mange linjer i hvert lag etter sorteringsverdi
function byQuantile(values, n) {
  const order = values.map((v, i) => i).sort((a, b) => values[a] - values[b]);
  const out = new Array(values.length);
  order.forEach((idx, rank) => (out[idx] = Math.min(n - 1, Math.floor((rank * n) / values.length))));
  return out;
}

/**
 * @param {Array<{layerIndex,name?,color,polylines}>} layers
 * @param {string} mode   se DISTRIBUTIONS
 * @param {number} n      antall lag
 * @param {{x,y,w,h}} b   tegneområdet
 * @param {number} seed
 * @param {string[]} colors
 */
export function distributeLayers(layers, mode, n, b, seed, colors) {
  if (!mode || mode === 'generator') return layers;
  const all = [];
  for (const l of layers) for (const pl of l.polylines) if (pl.length >= 2) all.push(pl);
  if (mode === 'single') n = 1;
  else if (n <= 1) return layers; // én penn: generatorens egne lag beholdes
  if (n <= 1 || !all.length) return [{ layerIndex: 0, name: 'Lag 1', color: colors[0], polylines: all }];
  let assign;
  if (mode === 'alternating') assign = all.map((_, i) => i % n);
  else if (mode === 'random') {
    const rng = createRng(hashSeed(seed, 777));
    assign = all.map(() => rng.int(0, n - 1));
  } else if (mode === 'zonal-h' || mode === 'zonal-v') {
    const vert = mode === 'zonal-h';
    assign = all.map((pl) => {
      const [cx, cy] = centroid(pl);
      const t = vert ? (cy - b.y) / b.h : (cx - b.x) / b.w;
      return Math.max(0, Math.min(n - 1, Math.floor(t * n)));
    });
  } else if (mode === 'rings') {
    const mx = b.x + b.w / 2, my = b.y + b.h / 2;
    const R = Math.hypot(b.w, b.h) / 2;
    assign = all.map((pl) => {
      const [cx, cy] = centroid(pl);
      // Like store arealer per ring (kvadratrot), så ytre ringer ikke blir tynne striper
      const t = (Math.hypot(cx - mx, cy - my) / R) ** 2;
      return Math.max(0, Math.min(n - 1, Math.floor(t * n)));
    });
  } else if (mode === 'patches') {
    const noise = createNoise(hashSeed(seed, 4242));
    const sc = 3 / Math.max(b.w, b.h);
    assign = byQuantile(all.map((pl) => {
      const [cx, cy] = centroid(pl);
      return noise.fbm2(cx * sc, cy * sc, { octaves: 3 });
    }), n);
  } else if (mode === 'length') {
    assign = byQuantile(all.map((pl) => -length(pl)), n);
  } else if (mode === 'direction') {
    // Faste retningssektorer: med 2 lag vannrett/loddrett, med 4 også de to diagonalene
    assign = all.map((pl) => Math.floor(((direction(pl) + Math.PI / (2 * n)) % Math.PI) / (Math.PI / n)) % n);
  } else return layers;
  const out = Array.from({ length: n }, (_, i) => ({ layerIndex: i, name: `Lag ${i + 1}`, color: colors[i % colors.length], polylines: [] }));
  all.forEach((pl, i) => out[assign[i]].polylines.push(pl));
  return out.filter((l) => l.polylines.length);
}
