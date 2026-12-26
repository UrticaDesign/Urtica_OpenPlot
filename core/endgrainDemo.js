// core/endgrainDemo.js
// Testbilder av endeved, regnet ut av programmet selv (ingen foto, ingen kilder å klarere).
// Fasiten følger med: marg, bark og radien til hver årring i hver retning. Da kan avlesningen måles.

import { createRng } from './prng.js';

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const ENDGRAIN_DEMOS = {
  // Tydelige årringer, jevnt lys
  pine: { seed: 11, rings: 26, contrast: 0.42, ecc: 0.12, lobes: 0.03, saw: 0.05, light: 0.1, cracks: 0, early: [226, 190, 140], late: [140, 84, 44], bark: [84, 58, 42], table: [206, 210, 212] },
  // Lyst løvtre med svake grenser, sagspor og ujevnt lys
  birch: { seed: 23, rings: 22, contrast: 0.16, ecc: 0.08, lobes: 0.02, saw: 0.09, light: 0.3, cracks: 0, early: [232, 212, 178], late: [168, 132, 92], bark: [120, 110, 100], table: [72, 78, 74] },
  // Skjev stokk med tørkesprekker
  cracked: { seed: 37, rings: 30, contrast: 0.34, ecc: 0.3, lobes: 0.06, saw: 0.08, light: 0.2, cracks: 4, early: [214, 170, 118], late: [120, 70, 38], bark: [70, 48, 36], table: [190, 186, 178] },
};

/** Lager et testbilde: { data, width, height, truth: { pith: [px, py], outer(a), rings: [r(a) …] } }. */
export function endgrainDemo(kind = 'pine', size = 900) {
  const o = ENDGRAIN_DEMOS[kind] || ENDGRAIN_DEMOS.pine;
  const rng = createRng(o.seed);
  const R0 = size * 0.4;
  const dir = rng.range(0, TAU);
  const pith = [size / 2 - Math.cos(dir) * R0 * o.ecc, size / 2 - Math.sin(dir) * R0 * o.ecc];
  const ph = [2, 3, 5].map((k) => [k, rng.range(0, TAU), rng.range(0.4, 1)]);
  const outer = (a) => {
    // Avstand fra margen til en sirkel om bildets midte, med litt bulker
    const e = R0 * o.ecc;
    const c = Math.cos(a - dir);
    const circ = e * c + Math.sqrt(Math.max(0, R0 * R0 - e * e * (1 - c * c)));
    return circ * (1 + o.lobes * ph.reduce((s, [k, p, w]) => s + (w * Math.sin(k * a + p)) / 1.6, 0));
  };
  // Årringbredder: brede nær margen, smalere utover, og år som varierer
  const widths = [];
  for (let i = 0; i < o.rings; i++) widths.push((1.5 - (0.9 * i) / o.rings) * rng.range(0.6, 1.4));
  const sum = widths.reduce((s, w) => s + w, 0);
  const cum = [];
  widths.reduce((s, w) => (cum.push((s + w) / sum), s + w), 0);
  const mean = R0 * 0.94;
  const ringAt = (i, a) => cum[i] * (mean * (1 - cum[i]) + outer(a) * cum[i]);

  const A = 1440;
  const table = [];
  const edge = new Float32Array(A);
  for (let k = 0; k < A; k++) {
    const a = (k / A) * TAU;
    edge[k] = outer(a);
    table.push(cum.map((_, i) => ringAt(i, a)));
  }
  const cracks = Array.from({ length: o.cracks }, () => ({ a: rng.range(0, TAU), from: rng.range(0.1, 0.5), w: rng.range(0.012, 0.03) }));
  const sawAng = rng.range(0, Math.PI);
  const lightAng = rng.range(0, TAU);
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - pith[0];
      const dy = y + 0.5 - pith[1];
      const r = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx);
      if (a < 0) a += TAU;
      const k = Math.min(A - 1, Math.floor((a / TAU) * A));
      const u = (x / size - 0.5) * Math.cos(lightAng) + (y / size - 0.5) * Math.sin(lightAng);
      let gain = 1 + o.light * u + rng.range(-0.05, 0.05);
      let c;
      if (r > edge[k] * 1.06) c = o.table;
      else if (r > edge[k]) c = o.bark;
      else {
        const row = table[k];
        let i = 0;
        while (i < row.length - 1 && row[i] < r) i++;
        const r0 = i ? row[i - 1] : 0;
        const f = (r - r0) / Math.max(1e-6, row[i] - r0);
        const late = r < size * 0.006 ? 1.2 : smooth(0.45, 0.9, f) * (1 - smooth(0.97, 1, f)) * (o.contrast / 0.42);
        c = [0, 1, 2].map((n) => o.early[n] + (o.late[n] - o.early[n]) * Math.min(1.2, late));
        // Sagspor: svake, parallelle buer på tvers av årringene
        const s = x * Math.cos(sawAng) + y * Math.sin(sawAng) + ((x * Math.sin(sawAng) - y * Math.cos(sawAng)) / size) ** 2 * 60;
        gain += o.saw * Math.sin((s / size) * 260);
        for (const q of cracks) {
          let da = Math.abs(a - q.a);
          da = Math.min(da, TAU - da);
          const t = r / edge[k];
          if (t > q.from && da < q.w * ((t - q.from) / (1 - q.from)) * (1 + 0.2 * Math.sin(r * 0.11))) {
            c = [38, 26, 20];
            gain = 1;
          }
        }
      }
      const p = (y * size + x) * 4;
      data[p] = c[0] * gain;
      data[p + 1] = c[1] * gain;
      data[p + 2] = c[2] * gain;
      data[p + 3] = 255;
    }
  }
  return { id: `endgrain-${kind}`, name: `endgrain-${kind}`, data, width: size, height: size, truth: { pith, outer, rings: cum.map((_, i) => (a) => ringAt(i, a)) } };
}
