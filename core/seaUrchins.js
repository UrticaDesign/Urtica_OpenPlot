// core/seaUrchins.js
// Kråkeboller, sjømus og sanddollar i rommet: et skall med fem dobbeltrader porer og fem brede felt mellom dem, tjue rader
// plater i alt, med knuter der piggene sitter. Skallet tegnes av core/surface3d.js, så lyset kan flyttes og det som er bak,
// skjules. Fakta: se «Kreditering». Formene er anslag, ikke målinger. DOM-fri.

import { clamp, mix, spine } from './echinoParts.js';
import { insideRings } from './fillEngine.js';
import { resample } from './polyline.js';
import { makeScene, turner } from './surface3d.js';

const TAU = Math.PI * 2;
const deg = (v) => (v * Math.PI) / 180;
const bell = (x, w) => Math.exp(-((x / w) ** 2));
const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/**
 * high og low: høyden over og under midten, i radier. box: hvor kantet profilen er (lavere er rundere). rows: plater i hver rad.
 * amb: hvor bredt porefeltet er (del av femdelen). knob: størrelsen på knutene (del av platen).
 * spines: len (radier), w (halv bredde), shape, even (like lange overalt), extra (små pigger mellom). bare: vises uten pigger fra start.
 * plan: 'round', 'heart', 'oval' eller 'dollar'. petals: [lengde, bredde]. view: hvor skrått skallet sees (0 = rett ovenfra)
 */
export const URCHINS = {
  green: { high: 0.6, low: 0.42, box: 0.86, rows: 15, amb: 0.42, knob: 0.62, pores: 5, view: 38, spines: { len: 0.5, w: 0.022, even: true, extra: true } },
  edible: { high: 0.88, low: 0.62, box: 0.9, rows: 21, amb: 0.4, knob: 0.5, pores: 3, view: 62, spines: { len: 0.24, w: 0.014, even: true, extra: true } },
  diadema: { high: 0.52, low: 0.42, box: 0.86, rows: 12, amb: 0.26, knob: 0.72, pores: 3, view: 58, spines: { len: 3, w: 0.022, up: 0.25 } },
  pencil: { high: 0.68, low: 0.6, box: 0.9, rows: 7, amb: 0.17, knob: 1.02, pores: 1, view: 56, spines: { len: 2.1, w: 0.062, shape: 'blunt', ridges: 5, one: true, extra: true } },
  slate: { high: 0.62, low: 0.46, box: 0.88, rows: 8, amb: 0.3, knob: 1.1, pores: 4, view: 48, spines: { len: 1.5, w: 0.13, shape: 'blunt', stripes: 3, one: true, extra: true } },
  tylocidaris: { high: 0.66, low: 0.58, box: 0.9, rows: 6, amb: 0.15, knob: 1.3, pores: 1, view: 60, fossil: true, spines: { len: 0.95, w: 0.17, shape: 'club', ridges: 6, one: true, top: true } },
  heart: { plan: 'heart', high: 0.62, low: 0.42, box: 0.72, rows: 13, amb: 0.36, knob: 0.3, petals: [0.62, 0.15], groove: 0.13, view: 14, spines: { len: 0.3, swept: true, hair: true } },
  micraster: { plan: 'heart', high: 0.6, low: 0.36, box: 0.76, rows: 14, amb: 0.34, knob: 0.3, petals: [0.66, 0.095], groove: 0.09, view: 16, fossil: true, plates: true, bare: true, spines: { len: 0.2, swept: true, hair: true } },
  echinocorys: { plan: 'oval', high: 1.02, low: 0.14, box: 0.8, rows: 15, amb: 0.36, knob: 0.26, view: 64, fossil: true, plates: true, bare: true, spines: { len: 0.13, hair: true } },
  dollar: { plan: 'dollar', high: 0.15, low: 0.03, box: 0.62, rows: 8, amb: 0.5, knob: 0.2, petals: [0.58, 0.13], holes: true, view: 10, bare: true, spines: { len: 0.05, hair: true } },
};
export const URCHIN_VIEWS = ['species', 'top', 'side', 'under', 'tilted'];
const VIEWS = { top: 0, side: 90, under: 180, tilted: 42 };

/** Avstanden ut til kanten i retningen v, der 0 er foran. */
function plan(kind, v) {
  const c = Math.cos(v);
  if (kind === 'heart') return 1.03 * (1 + 0.07 * c) * (1 - 0.2 * bell(wrap(v), 0.33)) * (1 - 0.07 * bell(wrap(v - Math.PI), 0.55)) * (0.94 + 0.06 * Math.abs(Math.sin(v)));
  if (kind === 'oval') return 1 / Math.hypot(c * 0.88, Math.sin(v) * 1.02) * (1 - 0.05 * bell(wrap(v - Math.PI), 0.4));
  if (kind === 'dollar') return 1 + 0.03 * Math.cos(v - Math.PI) - 0.06 * bell(wrap(v - Math.PI), 0.24) - 0.03 * bell(Math.abs(wrap(v)) - 1.26, 0.13) - 0.03 * bell(Math.abs(wrap(v)) - 2.4, 0.13);
  return 1;
}

/**
 * Ett dyr med radius 1 rundt (0, 0). Gir delene i dyret (core/echinoParts.js).
 * @param {object} o  mm: radien på arket. level 1–4. dressed: 'species', 'full', 'some' eller 'bare' (pigger). view. missing 0–1.
 *   natural 0–2. rays: antall stråler (5 i virkeligheten). fantasy 0–1 og form. long: lengden på piggene (1 = som arten)
 */
export function urchin(kind, { mm = 60, level = 3, dressed = 'species', view = 'species', missing = 0, natural = 0.6, fantasy = 0, form = '', long = 1, gap = 0.55, rng, noise }) {
  const spec = URCHINS[kind];
  const f = (name) => (form === name ? fantasy : 0);
  const rays = f('rays') ? [3, 4, 6, 7, 8, 9, 11, 13][Math.min(7, Math.floor(fantasy * 7.99))] : 5;
  const part = TAU / rays;
  const twist = f('twist') * 2.4;
  const salt = rng.range(0, 400);
  const fat = 1 + rng.range(-0.07, 0.07) * natural;
  const slope = spec.plan ? 0 : 0.02 * natural * rng.range(0.3, 1); // litt femkantet
  const look = turner(deg((view === 'species' ? spec.view : VIEWS[view]) + rng.range(-3, 3) * natural), 0, 0);
  const spin = spec.plan ? 0 : part * 0.32 + rng.range(-0.15, 0.15) * natural;
  const front = spec.plan === 'heart' ? -0.12 : 0;
  // φ går fra toppen (0) til munnen (π). v går rundt, og 0 er foran.
  const body = (phi, v) => {
    const s = Math.max(0, Math.sin(phi));
    const out = plan(spec.plan, v) * s ** (spec.plan ? 0.94 : 1) * (1 + slope * Math.cos(rays * (v - spin)) + 0.016 * natural * noise.simplex2(Math.cos(v) * 1.3 + salt, Math.sin(v) * 1.3 + phi));
    const c = Math.cos(phi);
    let z = (c > 0 ? spec.high * fat : spec.low) * Math.sign(c) * Math.abs(c) ** (2 * spec.box - 0.75);
    // Furen foran hos sjømusene
    if (spec.groove) z -= spec.groove * bell(wrap(v), 0.24) * Math.sin(Math.min(phi, Math.PI / 2)) ** 1.2 * (c > 0 ? 1 : 0.4) * (0.4 + 0.6 * s);
    if (spec.petals && c > 0) for (const k of [0, 1, 2, 3, 4]) if (k || !spec.groove) z -= 0.012 * bell(wrap(v - axis(k)) * s, 0.09) * bell(s - spec.petals[0] * 0.6, 0.3);
    const t = v + twist * (1 - phi / Math.PI) * s;
    return [Math.sin(t) * out, -Math.cos(t) * out + front * (1 - s), z];
  };
  // Midten av porefelt k
  function axis(k) {
    if (spec.plan === 'heart' && rays === 5) return [0, 0.92, 2.42, -2.42, -0.92][k];
    return spin + k * part;
  }
  const point = (phi, v) => look(body(phi, v));
  const surface = { point: (u, v) => point(clamp(u, 0.0005, 0.9995) * Math.PI, v * TAU), nu: 64, nv: 132, wrap: true, flip: false };
  {
    const [p, q, r] = [point(1.2, 1), point(1.21, 1), point(1.2, 1.01)];
    const [a, b] = [q.map((c, i) => c - p[i]), r.map((c, i) => c - p[i])];
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    surface.flip = n.reduce((s, c, i) => s + c * p[i], 0) < 0;
  }
  const scene = makeScene([surface], { px: clamp(Math.round(mm * 7), 160, 700) });
  const lines = [];
  const add = (key, pts, more = 1) => {
    for (const pl of scene.show(pts, { more })) lines.push([key, pl]);
  };
  const path = (fn, n = 40) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  /** Ut fra flaten i et punkt. */
  const normal = (phi, v) => {
    const h = 0.012;
    const [a, b, c, d] = [point(phi + h, v), point(phi - h, v), point(phi, v + h), point(phi, v - h)];
    const [x, y] = [a.map((q, i) => q - b[i]), c.map((q, i) => q - d[i])];
    const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const p = point(phi, v);
    const l = (Math.hypot(...n) || 1) * (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0 ? -1 : 1);
    return n.map((q) => q / l);
  };
  const around = (phi) => Math.max(0.02, Math.sin(phi));
  const wide = Math.max(1, (spec.high + 1) / 2) * 1.05; // omtrent hvor langt det er på flaten for hver radian av φ
  /** En ring på flaten rundt (φ, v). Bitte små blir et punkt. */
  const ring = (key, phi, v, r, n = 14) => {
    if (r * mm < 0.2) {
      if (gap < 0.7) add(key, [0, 0.5, 1].map((t) => point(phi + (t * 0.25) / mm, v)));
    } else add(key, path((t) => point(phi + (r / wide) * Math.cos(t * TAU), v + (r / around(phi)) * Math.sin(t * TAU)), r * mm > 1.4 ? n + 6 : n));
  };
  /** Et punkt på oversiden, gitt ovenfra. (0, −1) er foran. */
  const onTop = (x, y, under = false) => {
    const v = Math.atan2(x, -y);
    const s = clamp(Math.hypot(x, y) / plan(spec.plan, v), 0, 0.999);
    const phi = Math.asin(s ** (spec.plan ? 1 / 0.94 : 1));
    return { phi: under ? Math.PI - phi : phi, v };
  };
  const topPoint = (x, y, under) => {
    const q = onTop(x, y, under);
    return point(q.phi, q.v);
  };

  // Hvor dypt undersiden ligger, så den kastede skyggen får riktig lengde
  const base = -Math.min(...Array.from({ length: 144 }, (_, i) => surface.point(((i % 12) + 0.5) / 12, Math.floor(i / 12) / 12)[2]));

  // Omrisset
  for (const pl of scene.silhouette(0, { least: 0.02 })) lines.push(['main', pl]);
  const outline = scene.region().sort((a, b) => b.length - a.length)[0];

  // Hullene i en sanddollar
  const holes = [];
  if (spec.holes) for (let k = 0; k < rays; k++) {
    const last = k === rays - 1;
    const v = last ? Math.PI : rays === 5 ? [1.26, 2.36, -2.36, -1.26][k] : (k + 1) * part;
    const [r, a, b] = last ? [0.53, 0.19, 0.05] : [0.73, 0.125, 0.042];
    const size = 1 + rng.range(-0.15, 0.15) * natural;
    const at = (t) => {
      const [p, q] = [a * size * Math.cos(t * TAU), b * size * Math.sign(Math.sin(t * TAU)) * Math.abs(Math.sin(t * TAU)) ** 0.65];
      return topPoint(Math.sin(v) * (r + p) + Math.cos(v) * q, -Math.cos(v) * (r + p) + Math.sin(v) * q, view === 'under');
    };
    const hole = path(at, 36).map(([x, y]) => [x, y]);
    holes.push(hole);
    lines.push(['main', hole]);
  }

  const [ambHalf, first, last] = [(part * spec.amb) / 2, spec.plan ? 0.12 : 0.2, spec.plan === 'dollar' ? 1.5 : Math.PI - (spec.plan ? 0.35 : 0.42)];
  // Radene: hvor langt fra toppen hver plate begynner. Platene er lavest ved toppen og munnen.
  const rows = Math.max(4, Math.round(spec.rows * (1 + 0.06 * natural * rng.range(-1, 1)) * (mm < 12 ? 0.6 : mm < 24 ? 0.8 : 1)));
  const rowAt = (i) => mix(first, last, clamp(i / rows, 0, 1) - 0.055 * Math.sin((clamp(i / rows, 0, 1)) * TAU));
  const columns = []; // [midten, halv bredde, porefelt?]
  for (let k = 0; k < rays; k++) {
    const [a, b] = [axis(k % 5) + (k >= 5 ? Math.floor(k / 5) * 5 * part : 0), axis((k + 1) % rays >= 5 ? 0 : (k + 1) % rays)];
    const mid = rays === 5 ? a : spin + k * part;
    const next = rays === 5 ? b + (b < a ? TAU : 0) : mid + part;
    columns.push([mid, ambHalf, true], [(mid + next) / 2, (next - mid) / 2 - ambHalf, false]);
  }
  const shift = rng.range(-0.02, 0.02) * natural;
  const knobs = []; // der piggene sitter: { phi, v, r, big }
  const cell = (last - first) / rows; // høyden på en plate
  for (const [mid, half, amb] of columns) {
    const plates = level > 1 && (!spec.petals || spec.plates) && (spec.plan !== 'dollar');
    if (plates || (level > 1 && !spec.plan)) {
      // Kantene av feltet, og sikksakklinjen der de to radene møtes
      if (amb) for (const d of [-1, 1]) add('main', path((t) => {
        const phi = mix(first, last, t);
        return point(phi, mid + d * half);
      }, 48));
      const zig = [];
      for (let i = 0; i <= rows * 2; i++) zig.push([rowAt(i / 2), mid + half * 0.09 * (i % 2 ? 1 : -1)]);
      if (half * mm > 1.6) add('fine', zig.flatMap(([phi, v], i) => (i ? [0.5, 1].map((t) => point(mix(zig[i - 1][0], phi, t), mix(zig[i - 1][1], v, t))) : [point(phi, v)])));
    }
    for (const d of [-1, 1]) for (let i = 0; i < rows; i++) {
      const off = d > 0 ? 0 : 0.5;
      const [p0, p1] = [rowAt(i + off), rowAt(i + 1 + off)];
      const phi = (p0 + p1) / 2;
      if (p1 - p0 < 1e-3 || p1 >= last) continue;
      const width = half * around(phi);
      if (plates && cell * mm > 1.5 && width * mm > 1.2 && i) add('fine', path((t) => point(p0 + (amb ? 0 : 0.02 * Math.sin(t * Math.PI)), mid + d * half * mix(0.04, 1, t)), 8));
      const r = Math.min((p1 - p0) * wide * 0.5, width * 0.42) * spec.knob;
      const v = mid + d * half * (amb ? 0.36 : 0.5) + shift;
      if (spec.spines.hair) continue;
      if (amb && spec.spines.one) {
        if (level > 3) ring('knobs', phi, mid + d * half * 0.3, cell * 0.14);
      } else knobs.push({ phi, v, r: amb ? r * 0.8 : r, big: true, amb });
      // Mindre knuter ved siden av, der platen er bred nok
      if (!amb && !spec.spines.one && width * mm > 3.2) for (const s of [0.2, 0.8]) knobs.push({ phi: phi + (s > 0.5 ? cell * 0.12 : -cell * 0.1), v: mid + d * half * s, r: r * 0.55, big: false });
      if (spec.spines.one && !amb) for (const [s, t] of [[0.1, 0.15], [0.1, 0.5], [0.1, 0.85], [0.9, 0.15], [0.9, 0.5], [0.9, 0.85]]) knobs.push({ phi: mix(p0, p1, t), v: mid + d * half * s, r: cell * 0.09, small: true });
      if (amb && level > 2 && cell * mm > 1.2) {
        // Porene, to og to, i små buer
        const n = cell * mm > 3 ? spec.pores : Math.min(2, spec.pores);
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n;
          const u = 0.74 + 0.13 * Math.sin(t * Math.PI);
          for (const g of level > 3 ? [0, 0.12] : [0]) ring('fine', mix(p0, p1, t), mid + d * half * (u + g), 0.006, 8);
        }
      }
    }
  }

  // Bladene på sjømus og sanddollar: to dobbeltrader porer i hver
  if (spec.petals) for (let k = 0; k < rays; k++) {
    const v = rays === 5 ? axis(k) : spin + k * part;
    const groove = spec.groove && k === 0;
    const [far, w] = [spec.petals[0] * (Math.abs(wrap(v)) > 2 ? 0.8 : 1) * (1 + rng.range(-0.05, 0.05) * natural), spec.petals[1] * (rays > 5 ? 5 / rays : 1)];
    const at = (t, s) => {
      const q = mix(0.09, far, t);
      const side = s * w * (groove ? 0.55 : Math.sin(Math.PI * clamp(0.08 + 0.92 * t, 0, 1) ** 0.75) ** 0.62 + 0.03);
      return topPoint(Math.sin(v) * q + Math.cos(v) * side, -Math.cos(v) * q + Math.sin(v) * side);
    };
    if (view === 'under') continue;
    if (groove) {
      for (const d of [-1, 1]) add('main', path((t) => at(t * 1.35, d), 30), 1.5);
      continue;
    }
    add('main', path((t) => (t < 0.5 ? at(t * 2, -1) : at(2 - t * 2, 1)), 60), 1.5);
    if (level > 1) for (const d of [-1, 1]) {
      add('fine', path((t) => at(mix(0.06, 0.94, t), d * 0.45), 30), 1.5);
      const n = Math.max(6, Math.round((far * mm) / (level > 3 ? 0.75 : 1.1)));
      if (level > 2) for (let i = 1; i < n; i++) add('fine', path((t) => at(mix(0.05, 0.95, i / n), d * mix(0.52, 0.94, t)), 3), 1.5);
    }
  }

  // Toppskiven: fem plater med hver sin pore rundt endetarmen, og fem små utenfor
  if (level > 1 && !spec.plan) {
    const [a, b] = [first * 0.42, first * 0.95];
    add('main', path((t) => point(a, t * TAU), 30));
    for (let k = 0; k < rays; k++) {
      const v = spin + (k + 0.5) * part;
      const h = part * 0.44;
      add('main', [[a, -h], [b * 0.8, -h], [b, -h * 0.3], [b, h * 0.3], [b * 0.8, h], [a, h]].flatMap(([p, s], i, l) => (i ? [0.33, 0.66, 1].map((t) => point(mix(l[i - 1][0], p, t), v + mix(l[i - 1][1], s, t))) : [point(p, v + s)])));
      if (first * mm > 5) ring('fine', b * 0.78, v, 0.008, 8);
      if (level > 2 && k === 0 && first * mm > 5) for (let j = 0; j < 6; j++) ring('fine', b * (0.5 + 0.1 * (j % 3)), v + h * (0.25 + 0.3 * Math.floor(j / 3)), 0.005, 6);
    }
    if (level > 2) for (let i = 0; i < 9; i++) ring('fine', a * 0.62, (i / 9) * TAU, a * 0.18, 8);
  } else if (level > 1) for (const v of [0.8, 2.3, -2.3, -0.8]) ring('main', 0.055, v, 0.013, 10);
  // Munnen: fem tenner som møtes hos de runde, en halvmåne hos sjømusene
  if (!spec.plan || spec.plan === 'dollar') {
    const edge = spec.plan ? Math.PI - 0.09 : last;
    add('main', path((t) => point(edge, t * TAU), 40), 1.5);
    if (level > 1) for (let k = 0; k < rays; k++) {
      const v = spin + (k + 0.5) * part;
      const far = (Math.PI - edge) * 0.52;
      add('main', [[-0.42, 1], [-0.3, 0.55], [0, 0.06], [0.3, 0.55], [0.42, 1]].flatMap(([s, q], i, l) => (i ? [0.5, 1].map((t) => point(Math.PI - far * mix(l[i - 1][1], q, t), v + part * mix(l[i - 1][0], s, t))) : [point(Math.PI - far * q, v + part * s)])), 1.5);
    }
    // Furene under en sanddollar deler seg ut mot kanten
    if (spec.plan === 'dollar') for (let k = 0; k < 5; k++) for (const d of [-1, 1]) add('fine', path((t) => {
      const q = mix(0.1, 0.86, t);
      const v = axis(k) + d * 0.32 * clamp((t - 0.18) * 1.6, 0, 1) ** 0.6;
      return topPoint(Math.sin(v) * q, -Math.cos(v) * q, true);
    }, 24), 1.5);
  } else {
    const y = spec.plan === 'heart' ? -0.62 : -0.4;
    add('main', path((t) => topPoint(0.17 * Math.cos(t * TAU), y + 0.085 * Math.sin(t * TAU) - 0.04 * Math.cos(t * TAU) ** 2, true), 30), 1.5);
    if (level > 1) for (const d of [-1, 1]) add('main', path((t) => topPoint(d * 0.27 * Math.sin(Math.PI * mix(0.12, 1, t)) ** 0.7, mix(y + 0.13, 0.82, t), true), 30), 1.5);
  }

  // Pigger
  const parts = [];
  const { spines } = spec;
  const wear = dressed === 'species' ? (spec.bare ? 'bare' : 'full') : dressed;
  const dice = () => rng.random();
  const bareSide = rng.range(0, TAU);
  const dressedAt = (phi, v) => wear === 'full' || (wear === 'some' && (Math.cos(v - bareSide) * around(phi) + noise.simplex2(Math.cos(v) * 2 + salt, phi * 1.5) * 0.35 > 0.05));
  const longest = spines.len * long * (f('twigs') || f('curls') ? 1 + fantasy * 0.5 : 1);
  const poke = (phi, v, size, w, options) => {
    const gone = dice() < missing;
    const [j1, j2, j3] = [dice() * 2 - 1, dice() * 2 - 1, dice()];
    if (gone || !dressedAt(phi, v)) return false;
    const base = point(phi, v);
    const n = normal(phi, v);
    const loose = natural * (spines.even ? 0.42 : spines.shape === 'club' ? 0.16 : 0.13);
    let d = [n[0] + j1 * loose, n[1] + j2 * loose, n[2]];
    // Sjømusene har piggene kjemmet bakover, og de lange piggene reiser seg litt
    if (spines.swept) d = look([0, 1.7, 0.42]).map((q, i) => q + n[i] * 0.55 + (i < 2 ? d[i] - n[i] : 0) * 2);
    if (spines.up) d = look([0, 0, spines.up]).map((q, i) => q + d[i]);
    const l = Math.hypot(...d);
    const far = size * (1 + (j3 - 0.5) * 0.3 * Math.min(1.5, natural));
    const tip = base.map((q, i) => q + (d[i] / l) * far);
    if (n[2] < -0.75) return true; // helt på baksiden synes de ikke
    parts.push(...spine(base, tip, { w, z: n[2] < 0 ? base[2] - 2 : base[2] + (d[2] / l) * far * 0.4 + 2, shape: spines.shape, stripes: level > 1 ? spines.stripes : 0, ridges: level > 2 ? spines.ridges : 0, mm, fantasy: form === 'twigs' || form === 'curls' ? fantasy : 0, form, rng, ...options }));
    return true;
  };
  if (spines.hair) {
    // Korte, tynne pigger tett i tett. Avstanden på arket bestemmer hvor mange.
    const step = Math.max(0.072, (gap * 3.1) / mm);
    if (wear !== 'bare') for (let phi = 0.16; phi < Math.PI * 0.8; phi += step) {
      const n = Math.round((TAU * around(phi)) / step);
      for (let i = 0; i < n; i++) {
        const v = ((i + (dice() - 0.5) * 0.6) / n) * TAU;
        if (spec.petals && Math.sin(phi) < spec.petals[0] && phi < 1.5 && Array.from({ length: rays }, (_, k) => (rays === 5 ? axis(k) : spin + k * part)).some((a) => Math.abs(wrap(v - a)) * Math.sin(phi) < spec.petals[1] * 0.8)) continue;
        poke(phi, v, longest * (0.7 + 0.5 * Math.sin(phi)) * (spines.swept && phi > 1.3 ? 1.25 : 1), 0);
      }
    } else if (level > 2) {
      const far = Math.max(0.05, (gap * (level > 3 ? 2.2 : 3.4)) / mm);
      for (let phi = 0.2; phi < (spec.holes ? Math.PI - 0.2 : last); phi += far) {
        const n = Math.round((TAU * around(phi)) / far);
        for (let i = 0; i < n; i++) {
          const v = ((i + (dice() - 0.5) * 0.7) / n) * TAU;
          if (spec.petals && Math.sin(phi) < spec.petals[0] && phi < 1.5 && Array.from({ length: rays }, (_, k) => (rays === 5 ? axis(k) : spin + k * part)).some((a) => Math.abs(wrap(v - a)) * Math.sin(phi) < spec.petals[1] * 1.15)) continue;
          const p = point(phi, v);
          if (!holes.some((h) => near(h, p, 0.02))) ring('knobs', phi, v, 0.011, 8);
        }
      }
    }
  } else for (const k of knobs) {
    // Tette rader tynnes ut, så strekene ikke ligger oppå hverandre på arket
    const lat = 0.45 + 0.55 * Math.sin(k.phi);
    const far = k.small ? longest * (spines.shape ? 0.09 : 0.3) + 0.09 : longest * (spines.even ? 0.72 + 0.28 * lat : lat) * (k.amb ? 0.85 : 1) * (k.big ? 1 : 0.62);
    const drop = k.small ? cell * mm < 5 || level < 3 : !k.big && (level < 2 || cell * mm < 2.2);
    const club = spines.top ? clamp((Math.PI * 0.66 - k.phi) * 2, 0.25, 1) : 1;
    const has = !drop && poke(k.phi, k.v, far * club, k.small ? 0.012 : spines.w * (k.big ? 1 : 0.7) * (spines.shape ? 0.75 + 0.25 * lat : 1) * Math.max(0.5, club), k.small ? { shape: 'point', stripes: 0, ridges: 0 } : {});
    const bare = wear === 'bare' || !dressedAt(k.phi, k.v) || !has;
    if (level > 1 && (bare || spec.spines.one) && !(k.small && level < 3) && (k.big || cell * mm > 2)) {
      ring('knobs', k.phi, k.v, k.r);
      if (k.r * mm > 0.9) ring('knobs', k.phi, k.v, k.r * 0.42);
      if (k.r * mm > 2.4) ring('fine', k.phi, k.v, k.r * 0.6);
    }
  }
  parts.push({ ring: resample(outline, 0.012), z: 0, round: true, holes, lines, facing: scene.facing, body: true, base });
  return parts;
}

const near = (ring, [x, y], r) => ring.some((q) => Math.hypot(q[0] - x, q[1] - y) < r) || insideRings([ring], x, y);
