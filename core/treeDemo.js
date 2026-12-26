// core/treeDemo.js
// Testbilder av trær mot himmel, regnet ut av programmet selv (ingen foto, ingen kilder å klarere).
// Fasiten følger med: dekningen av treet i hver piksel og alle greinene. Da kan avlesningen måles.

import { createRng } from './prng.js';
import { createNoise } from './noise.js';

export const TREE_DEMOS = {
  // Nakent tre mot lys, overskyet himmel
  winter: { seed: 5, leaves: false, top: [196, 208, 222], low: [232, 234, 236], bark: [58, 48, 42], clouds: 0.03, grain: 4, ground: false },
  // Tre med blader mot blå himmel med skyer
  summer: { seed: 8, leaves: true, top: [92, 142, 206], low: [186, 212, 234], bark: [52, 42, 34], leaf: [62, 88, 38], clouds: 0.35, grain: 6, ground: false },
  // Disig vær: grått, svak kontrast, mørkere mot kanten, og en mark nederst
  hazy: { seed: 17, leaves: false, top: [150, 152, 156], low: [196, 196, 194], bark: [98, 94, 92], clouds: 0.06, grain: 7, ground: true },
};

/** Greinene som avkortede kjegler: [x0, y0, x1, y1, r0, r1] i piksler, og endene. */
function growTree(rng, W, H, leafy) {
  const segs = [];
  const tips = [];
  const branch = (x, y, dir, len, r, depth) => {
    const steps = Math.max(3, Math.round(len / 14));
    const end = r * (depth === 0 ? 0.55 : 0.5);
    let bend = rng.range(-0.05, 0.05);
    let next = depth === 0 ? 0.42 : rng.range(0.2, 0.4);
    let side = rng.range(0, 1) < 0.5 ? 1 : -1;
    for (let i = 0; i < steps; i++) {
      const [t0, t1] = [i / steps, (i + 1) / steps];
      bend = bend * 0.8 + rng.range(-0.05, 0.05);
      dir += bend + (depth > 0 ? (-Math.PI / 2 - dir) * 0.02 : 0);
      const nx = x + (Math.cos(dir) * len) / steps;
      const ny = y + (Math.sin(dir) * len) / steps;
      segs.push([x, y, nx, ny, r + (end - r) * t0, r + (end - r) * t1]);
      [x, y] = [nx, ny];
      if (t1 >= next && t1 < 0.97 && depth < 6) {
        const rr = (r + (end - r) * t1) * rng.range(0.5, 0.72);
        if (rr > 0.55) branch(x, y, dir + side * rng.range(0.5, 0.95), len * rng.range(0.45, 0.72), rr, depth + 1);
        side = -side;
        next += depth === 0 ? 0.13 : rng.range(0.16, 0.28);
      }
    }
    if (end > 0.6 && depth < 7) {
      branch(x, y, dir + rng.range(0.15, 0.45), len * rng.range(0.55, 0.75), end * 0.9, depth + 1);
      branch(x, y, dir - rng.range(0.15, 0.45), len * rng.range(0.55, 0.75), end * 0.8, depth + 1);
    } else tips.push([x, y]);
  };
  branch(W * 0.5, H * 0.99, -Math.PI / 2 + rng.range(-0.04, 0.04), H * 0.42, W * 0.026, 0);
  // Hele kronen skal være med i bildet, med luft rundt
  const pad = leafy ? W * 0.045 : 0;
  const xs = segs.flatMap((q) => [q[0], q[2]]);
  const [x0, x1, y0] = [xs.reduce((a, b) => Math.min(a, b)) - pad, xs.reduce((a, b) => Math.max(a, b)) + pad, segs.reduce((m, q) => Math.min(m, q[1], q[3]), H) - pad];
  const k = Math.min((W * 0.9) / (x1 - x0), (H * 0.95) / (H - y0), 1.1);
  const fx = (x) => W / 2 + (x - (x0 + x1) / 2) * k;
  const fy = (y) => H + 4 + (y - H * 0.99) * k;
  return { segs: segs.map((q) => [fx(q[0]), fy(q[1]), fx(q[2]), fy(q[3]), q[4] * k, q[5] * k]), tips: tips.map((q) => [fx(q[0]), fy(q[1])]) };
}

/** Lager et testbilde: { data, width, height, truth: { cover, segs } }. */
export function treeDemo(kind = 'winter', width = 800, height = 1000) {
  const o = TREE_DEMOS[kind] || TREE_DEMOS.winter;
  const rng = createRng(o.seed);
  const noise = createNoise(o.seed);
  const [W, H] = [width, height];
  const { segs, tips } = growTree(rng, W, H, o.leaves);
  const cover = new Float32Array(W * H); // hele treet
  const wood = new Float32Array(W * H); // bare greinene
  const stamp = (x0, x1, y0, y1, dist, list) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
        const v = Math.max(0, Math.min(1, 0.5 - dist(x + 0.5, y + 0.5)));
        if (v) for (const l of list) l[y * W + x] = Math.max(l[y * W + x], v);
      }
  };
  for (const [ax, ay, bx, by, ra, rb] of segs) {
    const [dx, dy] = [bx - ax, by - ay];
    const l2 = dx * dx + dy * dy || 1;
    const pad = Math.max(ra, rb) + 1;
    stamp(Math.min(ax, bx) - pad, Math.max(ax, bx) + pad, Math.min(ay, by) - pad, Math.max(ay, by) + pad, (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      return Math.hypot(x - ax - dx * t, y - ay - dy * t) - (ra + (rb - ra) * t);
    }, [cover, wood]);
  }
  if (o.leaves) {
    for (const [tx, ty] of tips) {
      const n = rng.int(10, 22);
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, Math.PI * 2);
        const d = Math.sqrt(rng.range(0, 1)) * W * 0.032;
        const [cx, cy, turn] = [tx + Math.cos(a) * d, ty + Math.sin(a) * d, rng.range(0, Math.PI)];
        const [la, lb] = [rng.range(4, 8), rng.range(2.5, 5)];
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        stamp(cx - 9, cx + 10, cy - 9, cy + 10, (x, y) => (Math.hypot(((x - cx) * c + (y - cy) * s) / la, ((y - cy) * c - (x - cx) * s) / lb) - 1) * lb, [cover]);
      }
    }
  }
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const land = o.ground ? H * 0.94 : Infinity;
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const cloud = Math.max(0, noise.simplex2(x / 260, y / 120) + 0.5 * noise.simplex2(x / 90 + 40, y / 50)) * o.clouds;
      const edge = 1 - 0.18 * ((x / W - 0.5) ** 2 + (y / H - 0.5) ** 2);
      const g = rng.range(-o.grain, o.grain);
      const inside = o.leaves && wood[p] < 0.5 ? o.leaf : o.bark;
      const v = y > land + 6 * noise.simplex2(x / 40, 9) ? 1 : cover[p];
      for (let c = 0; c < 3; c++) {
        let sky = o.top[c] + ((o.low[c] - o.top[c]) * y) / H;
        sky += (246 - sky) * Math.min(1, cloud);
        const tone = inside[c] * (1 + 0.25 * noise.simplex2(x / 6, y / 6 + c));
        data[p * 4 + c] = (sky + (tone - sky) * v) * edge + g;
      }
      data[p * 4 + 3] = 255;
    }
  }
  return { id: `tree-${kind}`, name: `tree-${kind}`, data, width: W, height: H, truth: { cover, segs } };
}
