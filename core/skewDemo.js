// core/skewDemo.js
// Testbilder til «Rett opp bildet», regnet ut av programmet: en bokside på skrå, et fat sett fra siden, en tavle på en
// buet vegg og en vase. Hvert bilde har fasit: punktene som skal settes. DOM-fri.

const TAU = Math.PI * 2;
export const SKEW_DEMOS = { quad: 'Testbilde av en bokside på skrå', circle: 'Testbilde av et fat sett fra siden', grid: 'Testbilde av en buet flate', vase: 'Testbilde av en vase', ring: 'Testbilde av en rett bord' };

const step = (d, soft) => Math.min(1, Math.max(0, 0.5 - d / soft));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Bølgeranke med blader: avstand til streken for x i hele motiver og y fra 0 til 1. */
function vine(x, y) {
  const mid = 0.5 + 0.22 * Math.sin(x * TAU);
  let d = Math.abs(y - mid) / Math.hypot(1, 0.22 * TAU * Math.cos(x * TAU) * 0.35) - 0.03;
  for (const [px, up] of [[0.25, 1], [0.75, -1]]) {
    const u = x - Math.floor(x) - px;
    const v = y - (up > 0 ? 0.36 : 0.64);
    // To sirkler som skjærer hverandre gir et blad
    const leaf = Math.max(Math.hypot(u * 1.6 - 0.16, v), Math.hypot(u * 1.6 + 0.16, v)) - 0.26;
    d = Math.min(d, Math.abs(leaf) - 0.016, Math.abs(u * 1.6) + Math.max(0, Math.abs(v) - 0.17) * 4 - 0.012);
  }
  return d;
}

/** Siden i boka: ramme, ranke øverst og nederst, og et rundt mønster i midten. (u, v) fra 0 til 1, ratio = høyde / bredde. */
function page(u, v, ratio) {
  const y = v * ratio;
  let d = Math.abs(Math.max(Math.abs(u - 0.5) - 0.42, Math.abs(y - ratio / 2) - (ratio / 2 - 0.08))) - 0.006;
  for (const top of [0.12, ratio - 0.3]) if (y > top && y < top + 0.18 && u > 0.1 && u < 0.9) d = Math.min(d, vine((u - 0.1) * 5, (y - top) / 0.18) * 0.18);
  const [x, w] = [u - 0.5, y - ratio / 2];
  const r = Math.hypot(x, w);
  const a = Math.atan2(w, x);
  for (const q of [0.3, 0.27, 0.07]) d = Math.min(d, Math.abs(r - q) - 0.005);
  if (r < 0.27) d = Math.min(d, Math.abs(r - 0.17 - 0.08 * Math.cos(a * 8)) - 0.006);
  return d;
}

/** Fatet: kant med ranke rundt, og en stjerne i midten. */
function plate(x, y) {
  const r = Math.hypot(x, y);
  const a = (Math.atan2(x, -y) / TAU + 1) % 1;
  let d = Math.min(...[0.98, 0.64, 0.6].map((q) => Math.abs(r - q) - 0.007));
  if (r > 0.64 && r < 0.98) d = Math.min(d, vine(a * 12, (r - 0.64) / 0.34) * 0.34);
  if (r < 0.55) d = Math.min(d, Math.abs(r - 0.32 - 0.16 * Math.cos(a * TAU * 6)) - 0.009);
  return d;
}

/** @returns {{data, width, height, truth: {pts, ratio}}} pts: andel av bildet, i samme rekkefølge som i core/straighten.js */
export function skewDemo(mode = 'quad', W = 900, H = mode === 'ring' ? 220 : 1000) {
  const data = new Uint8ClampedArray(W * H * 4);
  const ink = [38, 48, 92];
  const f = 1.15 * Math.max(W, H);
  const cam = (rx, ry, away) => {
    const [ca, sa, cb, sb] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry)];
    const see = (x, y, z = 0) => {
      const [y1, z1] = [y * ca - z * sa, y * sa + z * ca];
      const [x2, z2] = [x * cb + z1 * sb, -x * sb + z1 * cb];
      return [W / 2 + (f * x2) / (z2 + away), H / 2 + (f * y1) / (z2 + away)];
    };
    // Fra bildepunkt til punktet på flaten z = 0
    const hit = (px, py) => {
      const [dx, dy] = [(px - W / 2) / f, (py - H / 2) / f];
      const n = [ca && sb * ca, -sa, cb * ca]; // flatens retning i rommet: bildet av (0, 0, 1)
      const k = (away * n[2]) / (dx * n[0] + dy * n[1] + n[2]);
      const [X, Y, Z] = [dx * k, dy * k, k - away];
      const [x, z1] = [X * cb - Z * sb, X * sb + Z * cb];
      return [x, Y * ca + z1 * sa];
    };
    return { see, hit };
  };
  let tone;
  let pts = [];
  let ratio = 1;
  if (mode === 'quad' || mode === 'grid') {
    ratio = mode === 'quad' ? 1.4 : 1.2;
    const { see, hit } = cam(-0.75, 0.32, mode === 'quad' ? 4.4 : 4);
    // På den buede flaten ligger mønsteret forskjøvet nedover mot midten
    const bow = mode === 'grid' ? 0.16 : 0;
    const spot = (u, v) => see(u * 2 - 1, (v * 2 - 1 + bow * (1 - (u * 2 - 1) ** 2)) * ratio);
    pts = mode === 'quad' ? [[0, 0], [1, 0], [1, 1], [0, 1]].map((q) => spot(...q)) : [0, 0.5, 1].flatMap((v) => [0, 0.5, 1].map((u) => spot(u, v)));
    tone = (px, py) => {
      const [x, y] = hit(px, py);
      const [u, v] = [(x + 1) / 2, ((y / ratio - bow * (1 - x * x)) + 1) / 2];
      if (u < 0 || v < 0 || u > 1 || v > 1) return [112, 92, 74];
      return mix([238, 230, 210], ink, step(page(u, v, ratio), 0.008));
    };
  } else if (mode === 'circle') {
    const { see, hit } = cam(-0.95, 0.12, 3.4);
    const rim = Array.from({ length: 360 }, (_, i) => see(Math.sin((i / 360) * TAU), -Math.cos((i / 360) * TAU)));
    // Den største og minste bredden på ovalen
    const c = [0, 1].map((k) => (Math.max(...rim.map((q) => q[k])) + Math.min(...rim.map((q) => q[k]))) / 2);
    const far = rim.reduce((m, q) => (Math.hypot(q[0] - c[0], q[1] - c[1]) > Math.hypot(m[0] - c[0], m[1] - c[1]) ? q : m));
    const long = Math.hypot(far[0] - c[0], far[1] - c[1]);
    const n = [-(far[1] - c[1]) / long, (far[0] - c[0]) / long];
    const other = Math.max(...rim.map((q) => (q[0] - c[0]) * n[0] + (q[1] - c[1]) * n[1]));
    pts = [c, far, [c[0] + n[0] * other, c[1] + n[1] * other], see(0, 0)];
    tone = (px, py) => {
      const [x, y] = hit(px, py);
      if (Math.hypot(x, y) > 1) return [148, 122, 96];
      return mix([240, 240, 234], ink, step(plate(x, y), 0.012));
    };
  } else if (mode === 'vase') {
    const [top, low] = [H * 0.12, H * 0.88];
    const wide = (v) => W * (0.2 + 0.13 * Math.sin((v * 0.85 + 0.1) * Math.PI));
    const lift = (v) => W * (0.05 + 0.03 * v); // ringene ses litt ovenfra
    pts = [...[0, 1 / 3, 2 / 3, 1].map((v) => [W / 2 - wide(v), top + (low - top) * v]), ...[0, 1 / 3, 2 / 3, 1].map((v) => [W / 2 + wide(v), top + (low - top) * v]), [W / 2, top + lift(0)], [W / 2, low + lift(1)]];
    tone = (px, py) => {
      let v = (py - top) / (low - top);
      let s = 0;
      for (let i = 0; i < 6; i++) {
        s = (px - W / 2) / wide(Math.min(1, Math.max(0, v)));
        if (Math.abs(s) < 1) v = (py - lift(v) * Math.sqrt(1 - s * s) - top) / (low - top);
      }
      if (Math.abs(s) >= 1 || v < 0 || v > 1) return [176, 186, 190];
      const a = Math.asin(s) / TAU;
      let d = Math.min(...[0.03, 0.27, 0.33, 0.67, 0.73, 0.97].map((q) => Math.abs(v - q) - 0.004));
      for (const [from, to, n] of [[0.03, 0.27, 12], [0.33, 0.67, 8], [0.73, 0.97, 12]]) if (v > from && v < to) d = Math.min(d, vine(a * n + 0.25, (v - from) / (to - from)) * (to - from));
      const light = 1 - 0.35 * Math.max(0, s) ** 2 - 0.15 * s * s;
      return mix([226, 196, 160], [96, 40, 26], step(d, 0.008)).map((c) => c * light);
    };
  } else {
    tone = (px, py) => {
      const v = py / H;
      const d = Math.min(Math.abs(v - 0.06) - 0.02, Math.abs(v - 0.94) - 0.02, v > 0.1 && v < 0.9 ? vine((px / W) * 8, (v - 0.1) / 0.8) * 0.8 : 1);
      return mix([240, 236, 224], ink, step(d, 0.02));
    };
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const [r, g, b] = tone(x + 0.5, y + 0.5);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return { data, width: W, height: H, truth: { pts: pts.map(([x, y]) => [x / W, y / H]), ratio } };
}
