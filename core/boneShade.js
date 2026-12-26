// core/boneShade.js
// Skygge på knokler: korte streker innover fra kanten på den siden som vender bort fra lyset. DOM-fri.

import { fillRings } from './fillEngine.js';
import { resample } from './polyline.js';

/** Hvor langt det er rett over til andre siden fra p i retningen d. */
function across(ring, p, d) {
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]];
    const e = [b[0] - a[0], b[1] - a[1]];
    const det = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(det) < 1e-12) continue;
    const f = [a[0] - p[0], a[1] - p[1]];
    const t = (f[0] * e[1] - f[1] * e[0]) / det;
    const u = (f[0] * d[1] - f[1] * d[0]) / det;
    if (t > 0.02 && t < best && u >= 0 && u <= 1) best = t;
  }
  return best;
}

/**
 * Skyggestreker i et lukket omriss.
 * @param {object} o  light: retningen mot lyset [x, y] med y nedover. spacing (mm). tone 0–1 (lengden på strekene). flat: tynn plate, med smal skygge. rng
 */
export function edgeShade(ring, { light, spacing, tone, flat = false, rng }) {
  const out = [];
  const area = ring.reduce((s, [x, y], i) => s + x * ring[(i + 1) % ring.length][1] - y * ring[(i + 1) % ring.length][0], 0);
  const turn = Math.sign(area) || 1;
  const pts = resample(ring, spacing);
  for (let i = 1; i < pts.length - 1; i++) {
    const [dx, dy] = [pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]];
    const l = Math.hypot(dx, dy) || 1;
    const n = [(dy / l) * turn, (-dx / l) * turn]; // ut av omrisset
    const dark = -(n[0] * light[0] + n[1] * light[1]);
    const jitter = rng.random();
    if (dark < 0.12) continue;
    // Strekene heller litt langs kanten, så de følger en rund form
    const d = [-n[0] * 0.94 + (dx / l) * 0.34, -n[1] * 0.94 + (dy / l) * 0.34];
    const room = across(ring, pts[i], d);
    if (!Number.isFinite(room) || room < spacing * 0.7) continue;
    const reach = Math.min(room * 0.72, (flat ? 0.3 : 0.62) * room * tone * (0.35 + 0.65 * dark) * (0.75 + 0.5 * jitter) * 1.4, flat ? spacing * 9 : spacing * 16);
    if (reach > spacing * 0.35) out.push([pts[i], [pts[i][0] + d[0] * reach, pts[i][1] + d[1] * reach]]);
  }
  return out;
}

/** Hulrom, som øyehulen: tette, parallelle streker på tvers av lyset. */
export function hollowShade(ring, { light, spacing, rng, noise }) {
  const angleDeg = (Math.atan2(light[1], light[0]) * 180) / Math.PI + 90;
  return fillRings([ring], { pattern: 'parallel', spacingMm: spacing, angleDeg }, rng, noise);
}

/**
 * Knoklene i ett dyr som avrundede former i rommet, til core/shade.js. bones: [{ ring, holes, big, relief, lift, facing, n, open }] med de forreste først, i mm.
 * lift: hvor høyt delen ligger. facing: formen er regnet ut fra før, som i core/surface3d.js. n: fast retning. open: hullene går tvers gjennom.
 * plain: retningen mot lyset. Da er alle flater lyse, og bare den kastede skyggen tegnes.
 */
export function boneSolid(bones, { plain = null } = {}) {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const { ring } of bones) for (const [x, y] of ring) {
    box.x0 = Math.min(box.x0, x);
    box.y0 = Math.min(box.y0, y);
    box.x1 = Math.max(box.x1, x);
    box.y1 = Math.max(box.y1, y);
  }
  const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
  const cell = Math.max(0.3, Math.sqrt(w * h) / 420);
  const [cols, rows] = [Math.ceil(w / cell) + 2, Math.ceil(h / cell) + 2];
  const [left, top] = [box.x0 - cell, box.y0 - cell];
  const z = new Float32Array(cols * rows).fill(-1);
  const nx = new Float32Array(cols * rows);
  const ny = new Float32Array(cols * rows);
  const deep = new Uint8Array(cols * rows);
  /** Kaller put for hver rute midt inne i ringen. */
  const scan = (ring, put) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (const [, y] of ring) [lo, hi] = [Math.min(lo, y), Math.max(hi, y)];
    for (let j = Math.max(0, Math.floor((lo - top) / cell)); j <= Math.min(rows - 1, Math.ceil((hi - top) / cell)); j++) {
      const y = top + (j + 0.5) * cell;
      const xs = [];
      for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const [a, b] = [ring[k], ring[i]];
        if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
      }
      xs.sort((a, b) => a - b);
      for (let m = 0; m + 1 < xs.length; m += 2) {
        for (let i = Math.max(0, Math.ceil((xs[m] - left) / cell - 0.5)); i < cols && left + (i + 0.5) * cell <= xs[m + 1]; i++) put(i, j);
      }
    }
  };
  for (const { ring, holes, big, relief = big ? 0.7 : 0.9, lift = 0, facing = null, n = null, open = false } of bones) {
    // Avstanden til kanten gir høyden: rund på tvers, og flat midt på de store platene
    const [bx0, bx1] = [Math.min(...ring.map((q) => q[0])), Math.max(...ring.map((q) => q[0]))];
    const [by0, by1] = [Math.min(...ring.map((q) => q[1])), Math.max(...ring.map((q) => q[1]))];
    const [i0, j0] = [Math.floor((bx0 - left) / cell) - 1, Math.floor((by0 - top) / cell) - 1];
    const [bw, bh] = [Math.ceil((bx1 - bx0) / cell) + 4, Math.ceil((by1 - by0) / cell) + 4];
    const d = new Float32Array(bw * bh);
    scan(ring, (i, j) => (d[(j - j0) * bw + i - i0] = 1e6));
    const pull = (o, by) => {
      for (const [q, l] of by) d[o] = Math.min(d[o], d[o + q] + l);
    };
    for (let o = bw + 1; o < d.length - bw - 1; o++) if (d[o]) pull(o, [[-1, 1], [-bw, 1], [-bw - 1, 1.414], [-bw + 1, 1.414]]);
    let most = 0;
    for (let o = d.length - bw - 2; o > bw; o--) if (d[o]) {
      pull(o, [[1, 1], [bw, 1], [bw + 1, 1.414], [bw - 1, 1.414]]);
      most = Math.max(most, d[o]);
    }
    const r = Math.max(1, big ? Math.min(most, 5 / cell) : most);
    const height = d.map((v) => (v ? Math.sqrt(r * r - Math.max(0, r - v) ** 2) * relief : 0));
    for (let round = 0; round < 2; round++) {
      const was = height.slice();
      for (let o = bw; o < d.length - bw; o++) if (d[o]) height[o] = (was[o] * 2 + was[o - 1] + was[o + 1] + was[o - bw] + was[o + bw]) / 6;
    }
    const mine = [];
    scan(ring, (i, j) => {
      const o = j * cols + i;
      if (z[o] >= 0) return;
      const q = (j - j0) * bw + i - i0;
      const got = facing?.(left + (i + 0.5) * cell, top + (j + 0.5) * cell);
      z[o] = Math.max(0, got ? got.z + lift : height[q] * cell + lift);
      const flat = got && Math.max(0.05, got.n[2]);
      nx[o] = n ? n[0] / n[2] : got ? got.n[0] / flat : (height[q - 1] - height[q + 1]) / 2;
      ny[o] = n ? n[1] / n[2] : got ? got.n[1] / flat : (height[q - bw] - height[q + bw]) / 2;
      mine.push(o);
    });
    if (holes.length) {
      const own = new Set(mine);
      for (const hole of holes) scan(hole, (i, j) => {
        if (!own.has(j * cols + i)) return;
        if (open) z[j * cols + i] = -1;
        else deep[j * cols + i] = 1;
      });
    }
  }
  return {
    box: { x: box.x0, y: box.y0, w, h },
    facing(x, y) {
      const [i, j] = [Math.floor((x - left) / cell), Math.floor((y - top) / cell)];
      if (i < 0 || j < 0 || i >= cols || j >= rows) return null;
      const o = j * cols + i;
      // Hulrommene har sine egne streker
      if (z[o] < 0 || (deep[o] && !plain)) return null;
      return { n: plain ?? [nx[o], ny[o], 1], z: z[o], id: 0, hollow: false };
    },
  };
}
