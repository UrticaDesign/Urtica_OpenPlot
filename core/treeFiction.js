// core/treeFiction.js
// Den fiktive delen av trekronen: kvister som vokser videre, blader, røtter og ringer rundt kronen.
// DOM-fri, alt i mm. Fotoets egne linjer endres aldri.

import { SpatialHash } from './spatialHash.js';
import { chaikin } from './polyline.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Lar kvister vokse videre fra endene. Hver kvist holder avstand til det som alt er tegnet, og stopper der
 * det er fullt.
 * @param {object} o
 * @param {Array<{at:[number,number], dir:number, len:number}>} o.tips  ender, retning og lengde på første skudd (mm)
 * @param {(x:number,y:number)=>boolean} o.blocked  der det alt ligger tre, eller utenfor arket
 * @param {number} o.angle  forgreiningsvinkel (radianer), gjerne lest i fotoet
 * @param {number} o.fantasy  0–1: fra rette skudd til krøller
 */
export function growTwigs({ tips, blocked, angle, fantasy, generations, air, rng, noise }) {
  const hash = new SpatialHash(Math.max(0.5, air * 2));
  const lines = [];
  const ends = [];
  const step = Math.max(0.35, air * 0.5);
  let id = 0;
  let queue = tips.map((t) => ({ ...t, gen: 0, from: -1 }));
  while (queue.length && lines.length < 12000) {
    const after = [];
    for (const t of queue) {
      const me = ++id;
      const n = Math.max(2, Math.round(t.len / step));
      const curl = (rng.bool(0.5) ? 1 : -1) * fantasy * rng.range(0.6, 1.4);
      const pts = [t.at];
      let [x, y] = t.at;
      let dir = t.dir;
      const last = t.gen >= generations - 1;
      for (let i = 0; i < n; i++) {
        const f = i / n;
        dir += 0.05 * noise.simplex2(x / 6, y / 6) + (last ? curl * 6.5 * f * f : curl * 0.8) / n;
        const nx = x + Math.cos(dir) * step;
        const ny = y + Math.sin(dir) * step;
        if (blocked(nx, ny)) break;
        let hit = false;
        // Litt rom helt i starten, der kvisten sitter fast i en annen
        if (i * step > air) hash.forEachNear(nx, ny, air, (e) => (hit = e.item !== me && e.item !== t.from));
        if (hit) break;
        [x, y] = [nx, ny];
        pts.push([x, y]);
      }
      for (const [i, q] of pts.entries()) if (i) hash.insert(q[0], q[1], me);
      if (pts.length < 3) continue;
      lines.push(pts);
      if (pts.length < n * 0.6 || last) {
        ends.push({ at: pts.at(-1), dir });
        continue;
      }
      const sideways = angle * rng.range(0.7, 1.2);
      after.push({ at: pts.at(-1), dir: dir + sideways * 0.5, len: t.len * rng.range(0.6, 0.85), gen: t.gen + 1, from: me });
      after.push({ at: pts.at(-1), dir: dir - sideways * 0.5, len: t.len * rng.range(0.55, 0.8), gen: t.gen + 1, from: me });
      if (pts.length > 6 && rng.bool(0.6)) {
        const k = Math.floor(pts.length * rng.range(0.35, 0.7));
        after.push({ at: pts[k], dir: Math.atan2(pts[k][1] - pts[k - 1][1], pts[k][0] - pts[k - 1][0]) + (rng.bool(0.5) ? 1 : -1) * angle, len: t.len * rng.range(0.4, 0.65), gen: t.gen + 1, from: me });
      }
    }
    queue = after;
  }
  return { lines, ends };
}

/** Halv bredde langs bladet (t fra stilk til spiss), som andel av lengden. */
export const LEAF_FORMS = {
  oval: (t) => 0.25 * Math.sin(Math.PI * t ** 0.85),
  birch: (t) => 0.36 * Math.min(1, t / 0.28) ** 0.7 * (1 - Math.max(0, (t - 0.28) / 0.72) ** 1.15),
  willow: (t) => 0.1 * Math.sin(Math.PI * t ** 0.8),
  heart: (t) => 0.44 * Math.sin(Math.PI * clamp(t, 0, 1) ** 0.55) ** 0.75,
};

/** Omrisset av et blad, og midtnerven. */
export function leaf([x, y], dir, size, form, vein = true) {
  const [c, s] = [Math.cos(dir), Math.sin(dir)];
  const put = (u, v) => [x + (u * c - v * s) * size, y + (u * s + v * c) * size];
  const stalk = 0.16;
  const n = 12;
  const side = (k) => Array.from({ length: n + 1 }, (_, i) => put(stalk + (1 - stalk) * (i / n), k * LEAF_FORMS[form](i / n)));
  const rim = [...side(1), ...side(-1).reverse().slice(1)];
  return { rim, vein: [[x, y], put(vein ? 0.86 : stalk, 0)] };
}

/** Blader på endene, uten at de dekker hverandre. */
export function leaves({ spots, size, form, density, blocked, rng }) {
  const rims = [];
  const veins = [];
  const hash = new SpatialHash(size);
  const wide = Math.max(0.22, LEAF_FORMS[form](0.35) * 1.25);
  for (const q of spots) {
    if (rng.range(0, 1) > density) continue;
    const l = size * rng.range(0.7, 1.15);
    const dir = q.dir + rng.range(-0.5, 0.5);
    // Bladet dekkes av tre sirkler langs midtnerven
    const discs = [0.32, 0.58, 0.84].map((t) => [q.at[0] + Math.cos(dir) * l * t, q.at[1] + Math.sin(dir) * l * t]);
    const r = l * wide;
    let hit = discs.some((d) => blocked(...d));
    for (const d of discs) if (!hit) hash.forEachNear(d[0], d[1], r * 1.9, () => (hit = true));
    if (hit) continue;
    for (const d of discs) hash.insert(d[0], d[1], 1);
    const one = leaf(q.at, dir, l, form);
    rims.push(one.rim);
    veins.push(one.vein);
  }
  return { rims, veins };
}

/**
 * Greinverket speilet under bakken, som et rotverk. bare: høyden på stammen under den nederste greina,
 * som presses sammen til en kort rothals.
 */
export function roots(lines, { cx, ground, bare, deepest, share, fantasy, noise }) {
  const tall = lines.reduce((m, pl) => pl.reduce((a, q) => Math.max(a, ground - q[1]), m), 1);
  const depth = (up) => (up < bare ? (up / (bare || 1)) * 0.08 : 0.08 + (0.92 * (up - bare)) / Math.max(1, tall - bare)) * deepest;
  return lines.map((pl) =>
    chaikin(
      pl.map(([x, y]) => {
        const deep = depth(Math.max(0, ground - y));
        const w = Math.min(1, deep / 12) * (0.8 + fantasy * 9);
        return [cx + (x - cx) * (1.05 + 0.25 * share) + w * noise.simplex2(x / 13, y / 13), ground + deep + w * 0.5 * noise.simplex2(x / 13 + 70, y / 13)];
      }),
      1,
    ),
  );
}
