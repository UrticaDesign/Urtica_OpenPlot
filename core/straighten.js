// core/straighten.js
// Retter opp foto tatt fra siden: fire hjørner, sirkel, buet flate (ni punkter) og vase. Fra et rundt fat kan kanten
// brettes ut til en rett frise, og en frise kan legges i ring. Hvert punkt i det nye bildet hentes fra et regnet sted i
// det gamle, så ingenting tegnes til. DOM-fri: tar imot og gir { data, width, height }.
//
// Et oppsett (fix): { mode, pts: [[u, v], …] som andel av bildet, turn: 0–3 kvarte omdreininger, … } og feltene i FIX_FIELDS.

import { CLEAN_FIELDS } from './photoClean.js';

const MAX_SIDE = 1600;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const FIX_MODES = ['quad', 'circle', 'grid', 'vase', 'ring', 'flat'];
export const EASY_MODES = ['quad', 'circle', 'flat'];
export const MODE_LABELS = {
  quad: 'Skjev flate: sett fire hjørner',
  circle: 'Rund ting sett fra siden: sett en oval',
  grid: 'Buet flate: sett ni punkter',
  vase: 'Vase eller søyle: brett ut mønsteret',
  ring: 'Rett bord: legg den i en ring',
  flat: 'Ingenting, bildet skal bare renses',
};
export const MODE_HELP = {
  quad: 'Dra hjørnene til noe som er rektangulært i virkeligheten, for eksempel en bokside, en ramme eller en gulvflis.',
  circle: 'Dra ovalen til den ligger på noe som er rundt i virkeligheten, for eksempel kanten på et fat, en mynt eller en skålgrop.',
  grid: 'Dra punktene så rutenettet følger flaten, for eksempel et svaberg som buer litt.',
  vase: 'Dra punktene langs venstre og høyre side av vasen. De to i midten settes på buen øverst og nederst. Buen er en tilnærming, så smale halser blir litt strukket.',
  ring: 'Hele bildet legges rundt i en ring. Venstre og høyre kant møtes øverst.',
  flat: 'Velg hva slags bilde det er. Trykk på fotoet for å se et annet sted i full størrelse.',
};

const inMode = (...m) => (f) => m.includes(f.mode);
const strip = (f) => f.mode === 'circle' && f.result === 'strip';
/** Valgene i vinduet. easy: vises også i enkel visning. */
export const FIX_FIELDS = [
  { key: 'result', label: 'Resultat', type: 'select', options: ['top', 'strip'], labels: { top: 'Sett rett ovenfra', strip: 'Kanten brettet ut til en rett frise' }, default: 'top', when: inMode('circle') },
  { key: 'around', label: 'Ta med utenfor punktene (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, easy: true, when: (f) => ['quad', 'grid'].includes(f.mode) || (f.mode === 'circle' && f.result !== 'strip') },
  { key: 'round', label: 'Bare det som er inni sirkelen', type: 'checkbox', default: false, easy: true, when: (f) => f.mode === 'circle' && f.result !== 'strip' },
  { key: 'centre', label: 'Sett midten for seg', type: 'checkbox', default: false, when: inMode('circle'), help: 'Tatt på nært hold ser midten av fatet ut til å ligge litt bak midten av ovalen. Dra da det gule punktet til den virkelige midten. Hele ovalen flyttes ved å dra inni den.' },
  { key: 'stretch', label: 'Høyde i forhold til bredde (%)', type: 'range', min: 30, max: 300, step: 1, default: 100, when: (f) => !['ring', 'flat'].includes(f.mode) },
  { key: 'depth', label: 'Dybde på skålen (°)', type: 'range', min: 0, max: 85, step: 1, default: 0, when: inMode('circle'), help: '0 er flatt. En dyp skål har mønster på skrå sider, og de sidene gjøres bredere.' },
  { key: 'inner', label: 'Hvor kanten begynner (% fra midten)', type: 'range', min: 5, max: 95, step: 1, default: 60, when: (f) => strip(f) || f.mode === 'ring' },
  { key: 'start', label: 'Hvor frisen begynner (°)', type: 'range', min: 0, max: 359, step: 1, default: 0, when: strip },
  { key: 'reach', label: 'Hvor langt rundt vasen (°)', type: 'range', min: 30, max: 88, step: 1, default: 70, when: inMode('vase'), help: 'Ytterst mot sidene er mønsteret så sammentrykt at det blir uskarpt.' },
  ...CLEAN_FIELDS,
];

/** Punktene et nytt oppsett starter med. */
export function startPoints(mode, W = 1, H = 1) {
  if (mode === 'circle') {
    const r = Math.min(W, H) * 0.34;
    return [[0.5, 0.5], [0.5 + r / W, 0.5], [0.5, 0.5 + (r * 0.8) / H], [0.5, 0.5]];
  }
  if (mode === 'grid') return [0.15, 0.5, 0.85].flatMap((v) => [0.15, 0.5, 0.85].map((u) => [u, v]));
  if (mode === 'vase') return [...[0.15, 0.38, 0.62, 0.85].map((v) => [0.3, v]), ...[0.15, 0.38, 0.62, 0.85].map((v) => [0.7, v]), [0.5, 0.19], [0.5, 0.89]];
  if (mode === 'ring' || mode === 'flat') return [];
  return [[0.15, 0.15], [0.85, 0.15], [0.85, 0.85], [0.15, 0.85]];
}

export function defaultFix(mode = 'quad', W, H) {
  return { mode, turn: 0, ...Object.fromEntries(FIX_FIELDS.map((f) => [f.key, f.default])), pts: startPoints(mode, W, H) };
}

/** Projeksjon fra kvadratet (0–1) til en firkant: gir f(u, v) → [x, y]. Hjørner: oppe venstre, oppe høyre, nede høyre, nede venstre. */
export function quadMap([a, b, c, d]) {
  const [sx, sy] = [a[0] - b[0] + c[0] - d[0], a[1] - b[1] + c[1] - d[1]];
  const [dx1, dy1, dx2, dy2] = [b[0] - c[0], b[1] - c[1], d[0] - c[0], d[1] - c[1]];
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  const [ax, bx, ay, by] = [b[0] - a[0] + g * b[0], d[0] - a[0] + h * d[0], b[1] - a[1] + g * b[1], d[1] - a[1] + h * d[1]];
  return (u, v) => {
    const w = g * u + h * v + 1;
    // Bak horisonten finnes det ikke noe bilde
    if (w < 1e-3) return [NaN, NaN];
    return [(ax * u + bx * v + a[0]) / w, (ay * u + by * v + a[1]) / w];
  };
}

/** Er firkanten konveks og stor nok til å rettes opp? */
export function goodQuad(q) {
  const turns = q.map((p, i) => {
    const [n, m] = [q[(i + 1) % 4], q[(i + 2) % 4]];
    return (n[0] - p[0]) * (m[1] - n[1]) - (n[1] - p[1]) * (m[0] - n[0]);
  });
  return turns.every((t) => t > 1) || turns.every((t) => t < -1);
}

/**
 * Høyde delt på bredde for et rektangel fotografert på skrå. Motstående sider møtes i hvert sitt forsvinningspunkt.
 * De to punktene gir brennvidden og hvordan flaten heller, og da kan sidene måles i rommet. Midten av bildet regnes som
 * midten av linsen. Er bildet beskåret eller nesten rett forfra, brukes en vanlig mobillinse.
 */
export function quadRatio(q, W, H) {
  const pt = q.map(([x, y]) => [x - W / 2, y - H / 2, 1]);
  const v1 = cross(cross(pt[0], pt[1]), cross(pt[3], pt[2])); // langs bredden
  const v2 = cross(cross(pt[0], pt[3]), cross(pt[1], pt[2])); // langs høyden
  const long = Math.max(W, H);
  let f = long * 0.8;
  const far = 40 * long;
  if (Math.hypot(v1[0], v1[1]) < far * Math.abs(v1[2]) && Math.hypot(v2[0], v2[1]) < far * Math.abs(v2[2])) {
    const f2 = -(v1[0] * v2[0] + v1[1] * v2[1]) / (v1[2] * v2[2]);
    if (f2 > (0.4 * long) ** 2 && f2 < (6 * long) ** 2) f = Math.sqrt(f2);
  }
  const l = cross(v1, v2); // horisonten til flaten
  const n = [l[0] * f, l[1] * f, l[2]];
  const at = pt.map(([x, y]) => {
    const ray = [x / f, y / f, 1];
    const k = dot(n, ray);
    return ray.map((c) => c / k);
  });
  const len = (i, j) => Math.hypot(...at[i].map((c, k) => c - at[j][k]));
  const r = (len(0, 3) + len(1, 2)) / (len(0, 1) + len(3, 2));
  const flat = (dist(q[0], q[3]) + dist(q[1], q[2])) / (dist(q[0], q[1]) + dist(q[3], q[2]) || 1);
  return Number.isFinite(r) && r > 0 ? Math.min(flat * 8, Math.max(flat / 8, r)) : flat;
}

/** Glatt kurve gjennom punkter i like avstander fra 0 til 1. */
function through(list) {
  const n = list.length - 1;
  return (t) => {
    let [x, y] = [0, 0];
    for (let i = 0; i <= n; i++) {
      let w = 1;
      for (let j = 0; j <= n; j++) if (j !== i) w *= (t * n - j) / (i - j);
      x += list[i][0] * w;
      y += list[i][1] * w;
    }
    return [x, y];
  };
}
const pathLength = (f) => {
  let s = 0;
  for (let i = 0; i < 24; i++) s += dist(f(i / 24), f((i + 1) / 24));
  return s;
};

/** Ovalen i bildet: midten, lengden på de to aksene og hvor mye den er dreid. */
export function ovalOf(pts, W, H) {
  const [c, a, b, m = c] = pts.map(([u, v]) => [u * W, v * H]);
  const turn = Math.atan2(a[1] - c[1], a[0] - c[0]);
  const long = Math.max(2, dist(a, c));
  const other = Math.max(2, Math.abs(-(b[0] - c[0]) * Math.sin(turn) + (b[1] - c[1]) * Math.cos(turn)));
  // Den virkelige midten, målt i ovalens egne akser
  const [x, y] = [m[0] - c[0], m[1] - c[1]];
  return { c, turn, long, other, mid: [(x * Math.cos(turn) + y * Math.sin(turn)) / long, (-x * Math.sin(turn) + y * Math.cos(turn)) / other] };
}

/**
 * Regner ut opprettingen for et bilde på W × H piksler.
 * @returns {{w, h, at: (u, v) => [x, y], lines: Array<Array<[x, y]>>, ok: boolean}}
 *   w, h: størrelsen på det nye bildet før det dreies. at: sted i det gamle bildet for (u, v) mellom 0 og 1, NaN = hvitt.
 *   lines: hjelpelinjene i det gamle bildet. ok: false når punktene ikke kan brukes
 */
export function planFix(fix, W, H) {
  const px = fix.pts.map(([u, v]) => [u * W, v * H]);
  const tall = (fix.stretch ?? 100) / 100;
  const more = (fix.around ?? 0) / 100;
  const lines = [];
  const show = (f, u0, v0, u1, v1, n = 24) => lines.push(Array.from({ length: n + 1 }, (_, i) => f(mix(u0, u1, i / n), mix(v0, v1, i / n))));
  const rows = (f, k) => {
    for (let i = 0; i <= k; i++) show(f, 0, i / k, 1, i / k), show(f, i / k, 0, i / k, 1);
  };
  let [w, h, at, ok] = [W, H, null, true];
  // Ingenting rettes opp: hvert punkt hentes fra der det er
  if (fix.mode === 'flat') return { w: W, h: H, at: (u, v) => [u * W, v * H], lines, ok: true };
  if (fix.mode === 'quad' || fix.mode === 'grid') {
    const q = fix.mode === 'quad' ? px : [px[0], px[2], px[8], px[6]];
    ok = goodQuad(q);
    let f;
    if (fix.mode === 'quad') f = quadMap(q);
    else {
      const side = [0, 3, 6].map((i) => through(px.slice(i, i + 3)));
      f = (u, v) => through(side.map((s) => s(u)))(v);
    }
    const ratio = (ok ? quadRatio(q, W, H) : 1) * tall;
    w = Math.max(dist(q[0], q[1]), dist(q[3], q[2]), Math.max(dist(q[0], q[3]), dist(q[1], q[2])) / ratio) * (1 + 2 * more);
    h = w * ratio;
    at = (u, v) => f(mix(-more, 1 + more, u), mix(-more, 1 + more, v));
    rows(f, fix.mode === 'quad' ? 4 : 6);
  } else if (fix.mode === 'circle') {
    const { c, turn, long, other, mid } = ovalOf(fix.pts, W, H);
    const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
    const bend = ((fix.depth ?? 0) * Math.PI) / 180;
    // Radien i bildet for en radius langs flaten (1 = kanten)
    const seen = (r) => (bend > 0.01 && r < 1 ? Math.sin(r * bend) / Math.sin(bend) : r);
    // Projeksjonen som flytter midten til m, og lar kanten ligge der den er
    const off = fix.centre ? Math.min(0.9, Math.hypot(...mid)) : 0;
    const [mx, my] = off > 1e-4 ? [mid[0] / Math.hypot(...mid), mid[1] / Math.hypot(...mid)] : [1, 0];
    const flat = Math.sqrt(1 - off * off);
    const from = (x, y) => {
      const r = Math.hypot(x, y);
      const k = r > 1e-6 ? seen(r) / r : 1;
      let [a, b] = [(x * cs + y * sn) * k, (-x * sn + y * cs) * k];
      if (off) {
        const [p, q] = [a * mx + b * my, -a * my + b * mx];
        const w = 1 + off * p;
        if (w < 0.02) return [NaN, NaN];
        const [p1, q1] = [(p + off) / w, (q * flat) / w];
        [a, b] = [p1 * mx - q1 * my, p1 * my + q1 * mx];
      }
      a *= long;
      b *= other;
      return [c[0] + a * cs - b * sn, c[1] + a * sn + b * cs];
    };
    const ringAt = (r, a) => from(r * Math.sin(a), -r * Math.cos(a));
    const big = Math.max(long, other);
    if (fix.result === 'strip') {
      const lo = Math.min(0.95, (fix.inner ?? 60) / 100);
      const from0 = ((fix.start ?? 0) * Math.PI) / 180;
      w = TAU * big * ((1 + lo) / 2);
      h = big * (1 - lo) * tall;
      at = (u, v) => ringAt(mix(1, lo, v), from0 + u * TAU);
      show((u) => ringAt(lo, u * TAU), 0, 0, 1, 0, 72);
      show((u, v) => ringAt(mix(lo, 1, v), from0), 0, 0, 0, 1, 2);
    } else {
      const reach = 1 + more;
      w = 2 * big * reach;
      h = w * tall;
      at = (u, v) => {
        const [x, y] = [(u * 2 - 1) * reach, (v * 2 - 1) * reach];
        return fix.round && x * x + y * y > 1 ? [NaN, NaN] : from(x, y);
      };
      for (let i = 0; i < 4; i++) show((u) => ringAt(u * 2 - 1, (i * Math.PI) / 4), 0, 0, 1, 0, 24);
      show((u) => ringAt(0.5, u * TAU), 0, 0, 1, 0, 48);
    }
    show((u) => ringAt(1, u * TAU), 0, 0, 1, 0, 72);
  } else if (fix.mode === 'vase') {
    const [left, right] = [through(px.slice(0, 4)), through(px.slice(4, 8))];
    const mid = (v) => {
      const [l, r] = [left(v), right(v)];
      return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (r[0] - l[0]) / 2, (r[1] - l[1]) / 2];
    };
    const [top, low] = [mid(0), mid(1)];
    // Ringene rundt vasen ses litt ovenfra eller nedenfra. Buen øverst og nederst viser hvor mye.
    const [t, b] = [[px[8][0] - top[0], px[8][1] - top[1]], [px[9][0] - low[0], px[9][1] - low[1]]];
    const spot = (a, v) => {
      const [cx, cy, rx, ry] = mid(v);
      const k = Math.cos(a);
      return [cx + rx * Math.sin(a) + mix(t[0], b[0], v) * k, cy + ry * Math.sin(a) + mix(t[1], b[1], v) * k];
    };
    const reach = ((fix.reach ?? 70) * Math.PI) / 180;
    let wide = 0;
    for (let i = 0; i <= 12; i++) wide = Math.max(wide, Math.hypot(...mid(i / 12).slice(2)));
    ok = wide > 2 && px[4][0] > px[0][0];
    w = 2 * reach * wide;
    h = ((pathLength(left) + pathLength(right)) / 2) * tall;
    at = (u, v) => spot((u * 2 - 1) * reach, v);
    for (let i = 0; i <= 6; i++) show((u) => spot((u - 0.5) * Math.PI, i / 6), 0, 0, 1, 0);
    for (let i = 0; i <= 6; i++) show((u, v) => spot((i / 3 - 1) * reach, v), 0, 0, 0, 1);
  } else {
    // Buen midt i ringen er like lang som bildet er bredt, så mønsteret ikke strekkes mer enn nødvendig
    const lo = Math.min(0.95, (fix.inner ?? 60) / 100);
    w = h = Math.max(2 * (W / TAU / ((1 + lo) / 2)), 600);
    at = (u, v) => {
      const [x, y] = [u * 2 - 1, v * 2 - 1];
      const r = Math.hypot(x, y);
      if (r > 1 || r < lo) return [NaN, NaN];
      return [((Math.atan2(x, -y) / TAU + 1) % 1) * W, ((1 - r) / (1 - lo)) * H];
    };
  }
  const k = Math.min(MAX_SIDE / Math.max(w, h), Math.max(1, 600 / Math.max(w, h)));
  return { w: Math.max(8, Math.round(w * k)), h: Math.max(8, Math.round(h * k)), at, lines, ok: ok && Number.isFinite(w * h) };
}

/** Lager det nye bildet. maxSide: største side (forhåndsvisningen er liten). Returnerer null når punktene ikke kan brukes. */
export function straighten(img, fix, maxSide = MAX_SIDE) {
  const { data, width: W, height: H } = img;
  const plan = planFix(fix, W, H);
  if (!plan.ok) return null;
  const k = Math.min(1, maxSide / Math.max(plan.w, plan.h));
  const [w, h] = [Math.max(8, Math.round(plan.w * k)), Math.max(8, Math.round(plan.h * k))];
  const turn = ((fix.turn ?? 0) % 4 + 4) % 4;
  const [ow, oh] = turn % 2 ? [h, w] : [w, h];
  const out = new Uint8ClampedArray(ow * oh * 4).fill(255);
  // Fire målinger per punkt, så fine linjer ikke hakker der bildet trykkes sammen
  const spots = maxSide < 700 || (fix.mode === 'flat' && k === 1) ? [[0.5, 0.5]] : [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let [r, g, b] = [0, 0, 0];
    for (const [dx, dy] of spots) {
      const [sx, sy] = plan.at((x + dx) / w, (y + dy) / h);
      if (!(sx >= 0 && sy >= 0 && sx <= W && sy <= H)) {
        r += 255, g += 255, b += 255;
        continue;
      }
      const [px, py] = [Math.min(W - 1, Math.max(0, sx - 0.5)), Math.min(H - 1, Math.max(0, sy - 0.5))];
      const [x0, y0] = [Math.floor(px), Math.floor(py)];
      const [fx, fy] = [px - x0, py - y0];
      const i = (y0 * W + x0) * 4;
      const j = i + (x0 < W - 1 ? 4 : 0);
      const down = y0 < H - 1 ? W * 4 : 0;
      const [q0, q1, q2, q3] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      r += data[i] * q0 + data[j] * q1 + data[i + down] * q2 + data[j + down] * q3;
      g += data[i + 1] * q0 + data[j + 1] * q1 + data[i + down + 1] * q2 + data[j + down + 1] * q3;
      b += data[i + 2] * q0 + data[j + 2] * q1 + data[i + down + 2] * q2 + data[j + down + 2] * q3;
    }
    const [ox, oy] = turn === 0 ? [x, y] : turn === 1 ? [h - 1 - y, x] : turn === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x];
    const o = (oy * ow + ox) * 4;
    out[o] = r / spots.length;
    out[o + 1] = g / spots.length;
    out[o + 2] = b / spots.length;
  }
  return { data: out, width: ow, height: oh };
}

/** Et mindre bilde til forhåndsvisningen (gjennomsnitt av rutene). */
export function shrink({ data, width: W, height: H }, maxSide) {
  const k = Math.min(1, maxSide / Math.max(W, H));
  if (k === 1) return { data, width: W, height: H };
  const [w, h] = [Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k))];
  const sum = new Float64Array(w * h * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (Math.min(h - 1, Math.floor((y * h) / H)) * w + Math.min(w - 1, Math.floor((x * w) / W))) * 4;
    const i = (y * W + x) * 4;
    sum[o] += data[i], sum[o + 1] += data[i + 1], sum[o + 2] += data[i + 2], sum[o + 3]++;
  }
  const out = new Uint8ClampedArray(w * h * 4);
  for (let o = 0; o < out.length; o += 4) for (let c = 0; c < 4; c++) out[o + c] = c === 3 ? 255 : sum[o + c] / (sum[o + 3] || 1);
  return { data: out, width: w, height: h };
}

/** Et lagret oppsett som kan være ufullstendig, gjort trygt å bruke. null når det ikke er noe oppsett. */
export function cleanFix(f, W, H) {
  if (!f || !FIX_MODES.includes(f.mode)) return null;
  const base = defaultFix(f.mode, W, H);
  const pts = Array.isArray(f.pts) && f.pts.length === base.pts.length && f.pts.every((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)) ? f.pts.map((q) => [...q]) : base.pts;
  const out = { ...base, pts, turn: Number.isInteger(f.turn) ? ((f.turn % 4) + 4) % 4 : 0 };
  for (const d of FIX_FIELDS) {
    if (d.type === 'range' && Number.isFinite(f[d.key])) out[d.key] = Math.min(d.max, Math.max(d.min, f[d.key]));
    else if (d.type === 'select' && d.options.includes(f[d.key])) out[d.key] = f[d.key];
    else if (d.type === 'checkbox' && typeof f[d.key] === 'boolean') out[d.key] = f[d.key];
  }
  return out;
}
