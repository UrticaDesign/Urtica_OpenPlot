// core/echinoParts.js
// Byggeklossene til kråkeboller og slektninger (core/seaUrchins.js og core/seaStars.js). En del av et dyr er
// { ring, z, lines, round, holes, facing, sharp } der ring er omrisset, z er høyden (størst er nærmest), og lines er
// linjene inni den: [[lag, linje], …]. En del uten ring er bare tynne streker. DOM-fri.

const TAU = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Omrisset av et bånd langs path. width(t): halv bredde, t fra 0 til 1. tip: 'round', 'flat' eller 'point'. */
export function band(path, width, tip = 'round') {
  const n = path.length - 1;
  const left = [];
  const right = [];
  let last = [0, -1];
  for (let i = 0; i <= n; i++) {
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(n, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 1e-9) last = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const w = width(i / n);
    left.push([path[i][0] + last[1] * w, path[i][1] - last[0] * w]);
    right.push([path[i][0] - last[1] * w, path[i][1] + last[0] * w]);
  }
  const end = [];
  const w = width(1);
  if (tip === 'round' && w > 0) for (const a of [0.45, 0.9, 1.35, 1.8, 2.25, 2.7]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    end.push([path[n][0] + last[1] * w * c + last[0] * w * s, path[n][1] - last[0] * w * c + last[1] * w * s]);
  }
  const ring = [...left, ...end, ...right.reverse()];
  return [...ring, ring[0]];
}

/** En bue som starter i from med retningen a og dreier litt for hvert steg. turn(t): radianer per lengde. */
export function curve(from, a, length, turn, steps = 24) {
  const out = [from];
  let [x, y] = from;
  for (let i = 0; i < steps; i++) {
    a += turn((i + 0.5) / steps) * (length / steps);
    out.push([x += (Math.cos(a) * length) / steps, y += (Math.sin(a) * length) / steps]);
  }
  return out;
}
/** Punktet på en linje ved t (0–1), og retningen der. */
export function along(path, t) {
  const n = path.length - 1;
  const f = clamp(t, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const [a, b] = [path[i], path[i + 1]];
  return { p: [mix(a[0], b[0], f - i), mix(a[1], b[1], f - i)], a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
export const circle = ([x, y], r, n = 18, turn = 0) => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(turn + (i / n) * TAU), y + r * Math.sin(turn + (i / n) * TAU)]);

/**
 * En pigg fra base til tip på arket. Smale pigger blir én strek.
 * shape: 'point' (spiss), 'blunt' (jevn og butt) eller 'club' (som en klubbe på et skaft)
 */
export function spine(base, tip, { w, z, shape = 'point', mm, stripes = 0, ridges = 0, fantasy = 0, form = '', rng }) {
  const [dx, dy] = [tip[0] - base[0], tip[1] - base[1]];
  const l = Math.hypot(dx, dy);
  const a = Math.atan2(dy, dx);
  const out = [];
  const path = Array.from({ length: 9 }, (_, i) => [base[0] + (dx * i) / 8, base[1] + (dy * i) / 8]);
  const wide = shape === 'club' ? (t) => w * (0.32 + 0.68 * clamp((t - 0.28) * 3.2, 0, 1) ** 0.8 * Math.sqrt(clamp((1.08 - t) * 2.6, 0, 1))) : shape === 'blunt' ? (t) => w * (0.62 + 0.38 * Math.sin(Math.PI * clamp(t * 1.15, 0, 1)) - 0.12 * t) : (t) => w * (1 - 0.9 * t);
  if (w * 2 * mm < 0.55 || l < 1e-6) out.push({ z, lines: [['spines', [base, tip]]] });
  else {
    const lines = [];
    const cross = (t) => {
      const { p } = along(path, t);
      const [c, s] = [-Math.sin(a) * wide(t), Math.cos(a) * wide(t)];
      return [-1, -0.5, 0, 0.5, 1].map((k) => [p[0] + c * k + Math.cos(a) * w * 0.35 * (1 - k * k), p[1] + s * k + Math.sin(a) * w * 0.35 * (1 - k * k)]);
    };
    // Kragen nederst på piggen, og lyse og mørke ringer hos arter som har det
    if (l > w * 4) lines.push(['fine', cross(0.07)]);
    for (let i = 1; i <= stripes; i++) lines.push(['fine', cross(0.07 + (0.88 * i) / (stripes + 1))], ['fine', cross(0.095 + (0.88 * i) / (stripes + 1))]);
    if (ridges && w * mm > 1.1) for (let i = 0; i < ridges; i++) {
      const k = ((i + 0.5) / ridges) * 2 - 1;
      lines.push(['fine', Array.from({ length: 7 }, (_, j) => {
        const t = mix(shape === 'club' ? 0.42 : 0.14, 0.93, j / 6);
        const { p } = along(path, t);
        return [p[0] - Math.sin(a) * wide(t) * k * 0.86, p[1] + Math.cos(a) * wide(t) * k * 0.86];
      })]);
    }
    out.push({ ring: band(path, wide, shape === 'point' ? 'point' : 'round'), z, key: 'spines', lines });
  }
  if (fantasy > 0) out.push(...dream(path, l, a, { fantasy, form, z, mm, w, rng }));
  return out;
}

/** Fantasi i enden av en pigg eller en arm: kvister eller spiraler. */
export function dream(path, l, a, { fantasy, form, z, mm, w = 0, rng }) {
  const out = [];
  const tip = path[path.length - 1];
  const line = (pl) => out.push({ z: z + 0.001, lines: [['spines', pl]] });
  if (form === 'twigs') {
    const n = Math.round(1 + 3 * fantasy);
    for (let i = 0; i < n; i++) for (const d of [-1, 1]) {
      const { p } = along(path, 0.95 - i * 0.2);
      const long = l * 0.34 * fantasy * (0.55 + 0.2 * i) * rng.range(0.8, 1.2);
      if (long * mm < 0.7) continue;
      const twig = curve(p, a + d * 0.75, long, () => (-d * 0.5) / Math.max(long, 1e-6), 5);
      line(twig);
      if (fantasy > 0.5 && long * mm > 2.5) line(curve(along(twig, 0.55).p, a + d * 1.5, long * 0.45, () => 0, 2));
    }
  }
  if (form === 'curls') {
    const r = Math.max(l * 0.2, w * 1.5) * (0.35 + 0.65 * fantasy);
    if (r * mm > 0.5) {
      const d = rng.random() < 0.5 ? 1 : -1;
      const turns = 1.2 + 1.3 * fantasy;
      const n = Math.round(turns * 16);
      const mid = [tip[0] - Math.sin(a) * d * r, tip[1] + Math.cos(a) * d * r];
      line(Array.from({ length: n + 1 }, (_, i) => {
        const [t, q] = [a - (d * Math.PI) / 2 + (d * i * turns * TAU) / n, r * (1 - (0.88 * i) / n)];
        return [mid[0] + Math.cos(t) * q, mid[1] + Math.sin(t) * q];
      }));
    }
  }
  return out;
}
