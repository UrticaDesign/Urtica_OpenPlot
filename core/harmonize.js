// core/harmonize.js
// Harmoniserer en ferdig tegning, som et valg: mykere kurver, jevnere tyngde, tydelig linjehierarki og plassering
// etter den optiske midten eller delingslinjen i regelen. Alt er av som standard. DOM-fri.

import { length, resample, simplify } from './polyline.js';
import { PROPORTION_RULES } from './proportions.js';

export const HARMONY_STEPS = {
  none: null,
  light: { smooth: 25, even: 25, order: 15, place: 50 },
  clear: { smooth: 50, even: 50, order: 35, place: 100 },
  strong: { smooth: 85, even: 80, order: 60, place: 100 },
};

/** Mengdene (0–1) som gjelder nå, eller null når tegningen skal være rå. */
export function harmonyOf(g) {
  const mode = g.harmony || 'none';
  if (mode === 'none') return null;
  const h = mode === 'own' ? { smooth: g.harmonySmoothPct ?? 50, even: g.harmonyEvenPct ?? 50, order: g.harmonyOrderPct ?? 35, place: g.harmonyPlacePct ?? 100 } : HARMONY_STEPS[mode];
  return h ? Object.fromEntries(Object.entries(h).map(([k, v]) => [k, v / 100])) : null;
}

// Fyll er en jevn tone: tas noen av strekene bort, blir den flekkete
const isFill = (l) => /^Fyll/.test(l.name || '');
const isLoop = (pl) => pl.length > 3 && Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 1e-6;

/** Mykere kurver: små hakk jevnes ut. Skarpe hjørner og endepunkter blir stående. reach: hvor langt utjevningen ser (mm). */
export function smoothLine(pl, reach) {
  const total = length(pl);
  if (reach <= 0 || pl.length < 3 || total < reach * 1.5) return pl;
  const step = Math.max(0.25, Math.min(1, reach / 4));
  const loop = isLoop(pl);
  // Hjørnene finnes i den opprinnelige linjen, der de er skarpe
  const cuts = [0];
  for (let i = loop ? 0 : 1; i < pl.length - 1; i++) {
    const [p, q, r] = [i ? pl[i - 1] : pl.at(-2), pl[i], pl[i + 1]];
    const [a, b] = [Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(r[0] - q[0], r[1] - q[1])];
    const turn = Math.abs(Math.atan2((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]), (q[0] - p[0]) * (r[0] - q[0]) + (q[1] - p[1]) * (r[1] - q[1])));
    if (i && turn > 0.9 && a > reach * 0.5 && b > reach * 0.5) cuts.push(i);
    else if (!i && loop && turn > 0.9 && a > reach * 0.5 && b > reach * 0.5) cuts.corner = true;
  }
  cuts.push(pl.length - 1);
  const around = loop && cuts.length === 2 && !cuts.corner;
  const out = [];
  for (let c = 1; c < cuts.length; c++) {
    const part = pl.slice(cuts[c - 1], cuts[c] + 1);
    const pts = resample(part, step);
    const n = pts.length;
    if (n < 4) {
      out.push(...(out.length ? part.slice(1) : part));
      continue;
    }
    const w = Math.max(1, Math.round(reach / step));
    const soft = pts.map((q, i) => {
      // Nær en fast ende ser utjevningen kortere, så enden ikke flytter seg
      const r = around ? w : Math.min(w, i, n - 1 - i);
      if (r < 1) return q;
      let [x, y, s] = [0, 0, 0];
      for (let d = -r; d <= r; d++) {
        const k = around ? pts[(((i + d) % (n - 1)) + n - 1) % (n - 1)] : pts[i + d];
        const g = Math.exp((-2 * d * d) / (r * r));
        x += k[0] * g;
        y += k[1] * g;
        s += g;
      }
      return [x / s, y / s];
    });
    if (around) soft[n - 1] = [...soft[0]];
    out.push(...(out.length ? soft.slice(1) : soft));
  }
  return simplify(out, 0.02);
}

/** Jevnere tyngde: der det er mye tettere enn ellers, fjernes noen av de korteste strekene i de fineste lagene. */
export function evenWeight(layers, b, amount) {
  if (amount <= 0) return layers;
  const cell = Math.max(4, Math.min(b.w, b.h) / 14);
  const [cols, rows] = [Math.max(1, Math.ceil(b.w / cell)), Math.max(1, Math.ceil(b.h / cell))];
  const ink = new Float32Array(cols * rows);
  const at = ([x, y]) => Math.max(0, Math.min(rows - 1, Math.floor((y - b.y) / cell))) * cols + Math.max(0, Math.min(cols - 1, Math.floor((x - b.x) / cell)));
  const all = [];
  layers.forEach((l, li) => !isFill(l) && l.polylines.forEach((pl, i) => {
    const pts = resample(pl, 1.5);
    const mm = length(pl);
    const cells = new Map();
    for (const q of pts) cells.set(at(q), (cells.get(at(q)) ?? 0) + mm / pts.length);
    for (const [k, v] of cells) ink[k] += v;
    all.push({ li, i, mm, cells });
  }));
  // Et tett motiv skal fortsatt være tett: ingen rute mister mer enn omtrent en tredel av strekene
  const floor = ink.map((v) => v * (1 - 0.4 * amount));
  const used = [...ink].filter((v) => v > 0).sort((p, q) => p - q);
  if (used.length < 4) return layers;
  const usual = used[used.length >> 1];
  const roof = usual * (2.3 - 1.25 * amount);
  // De store linjene bærer tegningen og blir stående
  const longest = Math.min(b.w, b.h) * (0.06 + 0.14 * amount);
  const gone = new Set();
  // Et lag med små merker, som frø, skal ikke bli borte: høyst halvparten av strekene i et lag kan gå
  const left = layers.map((l) => l.polylines.length * 0.5 * amount);
  for (const e of all.filter((q) => q.mm < longest).sort((p, q) => q.li - p.li || p.mm - q.mm)) {
    let over = 0;
    for (const [k, v] of e.cells) if (ink[k] > roof && ink[k] - v >= floor[k]) over += v;
    if (over < e.mm * 0.6 || left[e.li] < 1) continue;
    left[e.li]--;
    for (const [k, v] of e.cells) ink[k] -= v;
    gone.add(`${e.li},${e.i}`);
  }
  return layers.map((l, li) => ({ ...l, polylines: l.polylines.filter((_, i) => !gone.has(`${li},${i}`)) }));
}

/** Tydelig hierarki: de lengste linjene får en ekstra strek tett inntil, og de aller korteste i de fine lagene forsvinner. */
export function lineOrder(layers, b, amount, penMm = 0.4) {
  if (amount <= 0) return layers;
  const all = layers.filter((l) => !isFill(l)).flatMap((l) => l.polylines.map(length)).sort((p, q) => q - p);
  if (all.length < 6) return layers;
  // Hovedlinjene er de lengste, men aldri mer enn en tredel av all strek
  const total = all.reduce((s, v) => s + v, 0);
  let sum = 0;
  let edge = Infinity;
  for (const v of all) {
    if (sum + v > total * 0.33 * Math.min(1, amount + 0.4) || v < Math.min(b.w, b.h) * 0.12) break;
    sum += v;
    edge = v;
  }
  const short = Math.min(b.w, b.h) * 0.012 * amount;
  const last = Math.max(...layers.filter((l) => !isFill(l)).map((l) => l.layerIndex));
  // Er de fleste merkene i laget så små, er de motivet og ikke løse rester
  const usual = (l) => l.polylines.map(length).sort((p, q) => p - q)[l.polylines.length >> 1] ?? 0;
  const tidy = layers.map((l) => last > 0 && l.layerIndex === last && usual(l) > short * 2);
  return layers.map((l, li) => (isFill(l) ? l : {
    ...l,
    polylines: l.polylines.flatMap((pl) => {
      const mm = length(pl);
      if (mm >= edge) return amount > 0.5 ? [pl, beside(pl, penMm * 0.75), beside(pl, -penMm * 0.75)] : [pl, beside(pl, penMm * 0.75)];
      return mm < short && tidy[li] ? [] : [pl];
    }),
  }));
}

function beside(pl, d) {
  const loop = isLoop(pl);
  const n = pl.length;
  return pl.map(([x, y], i) => {
    const p = i ? pl[i - 1] : loop ? pl[n - 2] : pl[0];
    const q = i < n - 1 ? pl[i + 1] : loop ? pl[1] : pl[n - 1];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [x - ((q[1] - p[1]) / l) * d, y + ((q[0] - p[0]) / l) * d];
  });
}

/** Flytter tegningen så tyngdepunktet kommer nærmere målet, men aldri ut av tegneområdet. */
export function placeWeight(layers, b, amount, g) {
  if (amount <= 0) return layers;
  let [x0, y0, x1, y1, mx, my, m] = [Infinity, Infinity, -Infinity, -Infinity, 0, 0, 0];
  for (const l of layers) for (const pl of l.polylines) for (let i = 0; i < pl.length; i++) {
    const [x, y] = pl[i];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    if (!i) continue;
    const w = Math.hypot(x - pl[i - 1][0], y - pl[i - 1][1]);
    mx += ((x + pl[i - 1][0]) / 2) * w;
    my += ((y + pl[i - 1][1]) / 2) * w;
    m += w;
  }
  if (!m) return layers;
  mx /= m;
  my /= m;
  // Den optiske midten ligger litt over den målte. Med en regel trekkes motivet mot nærmeste delingslinje.
  const cut = PROPORTION_RULES[g.propRule]?.cut;
  const near = (v, a, w) => (cut ? [a + w * cut, a + w * (1 - cut)].reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p)) : null);
  const tx = near(mx, b.x, b.w) ?? b.x + b.w / 2;
  const ty = near(my, b.y, b.h) ?? b.y + b.h * 0.475;
  const dx = Math.max(Math.min(0, b.x - x0), Math.min(Math.max(0, b.x + b.w - x1), (tx - mx) * amount));
  const dy = Math.max(Math.min(0, b.y - y0), Math.min(Math.max(0, b.y + b.h - y1), (ty - my) * amount));
  if (Math.hypot(dx, dy) < 0.05) return layers;
  return layers.map((l) => ({ ...l, polylines: l.polylines.map((pl) => pl.map(([x, y]) => [x + dx, y + dy])) }));
}

/** Hele harmoniseringen. b: tegneområdet. */
export function harmonize(layers, b, g) {
  const h = harmonyOf(g);
  if (!h || !layers.some((l) => l.polylines.length)) return layers;
  const inside = (pl) => pl.map(([x, y]) => [Math.max(b.x, Math.min(b.x + b.w, x)), Math.max(b.y, Math.min(b.y + b.h, y))]);
  let out = layers;
  if (h.smooth > 0) out = out.map((l) => ({ ...l, polylines: l.polylines.map((pl) => smoothLine(pl, h.smooth * 3.2)) }));
  out = evenWeight(out, b, h.even);
  out = lineOrder(out, b, h.order, g.penWidthMm || 0.4);
  // Et avlest foto og trådene i en sammenhengende skisse må bli liggende der de er
  if (!layers.some((l) => l.photo || l.threads)) out = placeWeight(out, b, h.place, g);
  return out.map((l) => ({ ...l, polylines: l.polylines.map(inside) }));
}
