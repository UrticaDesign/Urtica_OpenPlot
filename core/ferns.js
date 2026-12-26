// core/ferns.js
// Bregner og andre sammensatte blader, regnet ut etter hvordan arten er delt opp. Hvert blad er en midtstreng med
// finner, og hver finne kan være delt på samme måte igjen. Egne mål: bladplaten har lengde 1, stilken ender i origo.
// Tallene for hver art er anslag etter beskrivelser. DOM-fri.

import { length } from './polyline.js';
import { cutAway } from './woodDetails.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };

/** Lengden på finnene fra grunnen (0) til spissen (1), med lengst finne ved peak. low og high: hvor lange de er i endene. */
const spread = (peak, low, high, round = 1) => (t) => (t < peak ? mix(low, 1, Math.sin((Math.PI / 2) * (t / peak))) : mix(1, high, ((t - peak) / (1 - peak)) ** (1.25 * round)));

/** Formen på det minste leddet: halv bredde (0–1) fra festet til spissen. */
const TIPS = {
  blunt: (t) => Math.min(1, 0.8 + t) * (1 - clamp((t - 0.55) / 0.45, 0, 1) ** 2.6),
  point: (t) => Math.min(1, 0.75 + t * 1.5) * (1 - t ** 1.7),
  round: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
  leaflet: (t) => Math.min(1, 0.35 + t * 3.2) * (1 - clamp((t - 0.3) / 0.7, 0, 1) ** 2),
};

/**
 * width: halv bredde. cuts: hvordan bladet er delt, nivå for nivå { pairs, lean, shape, fat }. tip: formen på det
 * minste leddet. joined: finnene henger sammen ved midtstrengen. sori: hvordan sporehopene ligger på undersiden.
 */
export const FERNS = {
  bracken: { width: 0.5, stalk: 0.5, cuts: [{ pairs: 13, lean: 1.2, shape: spread(0.001, 1, 0.04, 0.72), fat: 0.52 }, { pairs: 18, lean: 1.25, shape: spread(0.08, 0.85, 0.2, 1) }, { pairs: 8, lean: 1.2, shape: spread(0.1, 0.9, 0.4) }], tip: 'blunt', base: 1.25, sori: 'edge' },
  maleFern: { width: 0.17, stalk: 0.2, cuts: [{ pairs: 24, lean: 1.3, shape: spread(0.42, 0.55, 0.05), fat: 0.46 }, { pairs: 16, lean: 1.3, shape: spread(0.08, 0.9, 0.15) }], tip: 'blunt', teeth: 5, sori: 'kidney' },
  ladyFern: { width: 0.19, stalk: 0.28, cuts: [{ pairs: 23, lean: 1.25, shape: spread(0.4, 0.45, 0.04), fat: 0.45 }, { pairs: 15, lean: 1.15, shape: spread(0.12, 0.85, 0.12), fat: 0.42 }, { pairs: 6, lean: 0.85, shape: spread(0.15, 0.85, 0.3) }], tip: 'point', sori: 'comma' },
  ostrichFern: { width: 0.17, stalk: 0.1, cuts: [{ pairs: 32, lean: 1.2, shape: spread(0.7, 0.07, 0.06), fat: 0.46 }, { pairs: 18, lean: 1.2, shape: spread(0.1, 0.9, 0.2) }], tip: 'blunt', sori: 'feather' },
  oakFern: { width: 0.52, stalk: 0.75, cuts: [{ pairs: 9, lean: 1.2, shape: spread(0.001, 1, 0.05, 0.55), fat: 0.47 }, { pairs: 9, lean: 1.2, shape: spread(0.08, 0.9, 0.1) }, { pairs: 6, lean: 1.2, shape: spread(0.1, 0.9, 0.4) }], tip: 'blunt', base: 1.6, sori: 'round' },
  polypody: { width: 0.17, stalk: 0.42, cuts: [{ pairs: 15, lean: 1.35, shape: spread(0.3, 0.75, 0.08), fat: 0.44 }], tip: 'blunt', joined: 0.02, veins: 9, sori: 'round' },
  hardFern: { width: 0.085, stalk: 0.14, cuts: [{ pairs: 36, lean: 1.35, shape: spread(0.55, 0.16, 0.08), fat: 0.42 }], tip: 'blunt', joined: 0.004, veins: 6, sori: 'strips' },
  spleenwort: { width: 0.055, stalk: 0.22, cuts: [{ pairs: 24, lean: 1.4, shape: spread(0.45, 0.6, 0.25), fat: 0.42 }], tip: 'round', veins: 4, gap: 0.003, sori: 'comma' },
  hartsTongue: { width: 0.085, stalk: 0.3, cuts: [], sori: 'stripes' },
  // Trær med blader som er delt på samme måte
  rowan: { width: 0.27, stalk: 0.24, cuts: [{ pairs: 7, lean: 1.2, shape: spread(0.4, 0.78, 0.8), fat: 0.27, end: 0.92 }], tip: 'leaflet', teeth: 14, veins: 10, last: 1, reach: 0.8, tree: true },
  ash: { width: 0.31, stalk: 0.26, cuts: [{ pairs: 5, lean: 1.05, shape: spread(0.45, 0.72, 0.9), fat: 0.27, end: 0.88 }], tip: 'leaflet', teeth: 12, veins: 9, last: 1.1, reach: 0.75, tree: true },
};

export const isFern = (id) => !!FERNS[id];
/** Artene som er bregner, uten trærne med sammensatte blader. */
export const FERN_KINDS = Object.keys(FERNS).filter((k) => !FERNS[k].tree);
/** Hvor stor plass bladet trenger når spissen er rullet inn: høyde over festet. */
export const fernHeight = (unfold) => (unfold >= 1 ? 1 : unfold + 0.32 * (1 - unfold));

/** En midtstreng som er rett (med litt bøy) fram til open, og ruller seg inn som en spiral derfra. */
function makeAxis([x, y], dir, len, { bend = 0, wave = 0, open = 1, side = 1, steps = 24 }) {
  const n = open < 1 ? steps + 70 : steps;
  const pts = [[x, y]];
  const dirs = [];
  const rolled = len * (1 - open);
  const r0 = rolled * 0.2;
  let a = dir;
  const ts = [0];
  for (let i = 1; i <= n; i++) {
    const t0 = ts[i - 1];
    const t = i <= steps ? (i / steps) * open : open + ((i - steps) / 70) * (1 - open);
    const mid = (t + t0) / 2;
    const room = mid > open ? Math.max(0.17, 1 - ((mid - open) / (1 - open)) * 0.85) * r0 : 0;
    a += room ? (side * (t - t0) * len) / room : (bend + wave * Math.cos(mid * 11)) * (t - t0);
    dirs.push(a);
    x += Math.sin(a) * (t - t0) * len;
    y += Math.cos(a) * (t - t0) * len;
    pts.push([x, y]);
    ts.push(t);
  }
  dirs.push(a);
  return {
    pts,
    /** Punktet, retningen og plassen til finner ved t */
    at(t) {
      let i = 1;
      while (i < n && ts[i] < t) i++;
      const u = clamp((t - ts[i - 1]) / (ts[i] - ts[i - 1] || 1), 0, 1);
      const [p, q] = [pts[i - 1], pts[i]];
      return { q: [mix(p[0], q[0], u), mix(p[1], q[1], u)], a: dirs[Math.min(i - 1, dirs.length - 1)], room: t > open ? Math.max(0.17, 1 - ((t - open) / (1 - open)) * 0.85) * r0 * 0.3 : Infinity };
    },
  };
}

/**
 * Ett sammensatt blad i egne mål.
 * @param {object} o species, level 1–4, mm (bladets lengde på arket), sides og teeth (faktorer), natural 0–1,
 *   damage 0–1, unfold 0–1, fantasy 0–1, form (curl, spikes, frill, lobes), sori, rng, noise
 */
export function makeFern({ species, level = 3, mm = 200, sides = 1, teeth = 1, natural = 0, damage = 0, unfold = 1, fantasy = 0, form = 'curl', sori = false, rng, noise }) {
  const o = FERNS[species];
  const seed = rng.range(0, 900);
  const n1 = (a, b) => noise.simplex2(seed + a, b);
  const feather = sori && o.sori === 'feather'; // strutseving: egne, smale blader med sporer
  const cuts = [...o.cuts];
  if (fantasy > 0.25 && form === 'lobes' && cuts.length) cuts.push({ pairs: 5 + Math.round(fantasy * 3), lean: 1, shape: spread(0.2, 0.8, 0.3), fat: 0.42 });
  const depth = Math.min(cuts.length, level === 1 ? 1 : level === 2 ? 2 : 9);
  const tipShape = TIPS[fantasy > 0.3 && form === 'spikes' ? 'point' : o.tip ?? 'blunt'];
  const [side, fine, net, spores, parts] = [[], [], [], [], []];
  const pairsAt = (l) => cuts[l].pairs * (l === 0 ? sides : Math.sqrt(sides));
  const wavy = form === 'frill' ? fantasy : 0;

  /** Det minste leddet: en liten bladflate. Gir omrisset fra festet, rundt spissen og tilbake. */
  const blade = (at, dir, len, half, { bend = 0, open = 1, turn = 1, deep }) => {
    const axis = makeAxis(at, dir, len, { bend, wave: wavy * 5, open, side: turn, steps: 14 });
    const long = len * mm;
    const count = level > 1 && o.teeth && long > 3 ? Math.round(o.teeth * Math.sqrt(sides)) : 0;
    const bite = o.tree ? 0.1 * half * teeth : 0.16 * half * teeth;
    const n = Math.max(count * (o.tree ? 8 : 4), long < 3 ? 7 : o.tree ? 48 : 18);
    const edge = (s, back) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const { q, a, room } = axis.at(t);
        let w = half * tipShape(t);
        if (natural) w *= 1 + natural * 0.16 * n1(dir * 3 + s, t * 3 + at[1] * 9);
        if (count) w += bite * (((t * count) % 1) ** 1.5 - 0.4) * Math.min(1, t * 6, (1 - t) * 6);
        if (wavy) w *= 1 + 0.35 * wavy * Math.sin(t * 22 + s);
        w = Math.max(0, Math.min(w, room * 0.8));
        pts.push([q[0] + Math.cos(a) * s * w, q[1] - Math.sin(a) * s * w]);
      }
      return back ? pts.reverse() : pts;
    };
    if (level > 2 && long > 2.2 || (level > 1 && deep === 1)) (deep === 1 ? side : fine).push(axis.pts.slice(0, -1));
    if (level > 3 || (level === 3 && deep === 1 && !o.tree) || (level > 2 && o.tree)) {
      const pairs = o.veins ?? Math.round(clamp(long / 1.4, 2, 6));
      if (long > 3.2) for (const s of [-1, 1]) for (let k = 0; k < pairs; k++) {
        const t = 0.08 + (0.8 * (k + (s > 0 ? 0.3 : 0))) / pairs;
        const to = Math.min(0.98, t + (o.tree ? 0.13 : 0.1));
        const [p, q] = [axis.at(t), axis.at(to)];
        const w = Math.min(half * tipShape(to), q.room) * 0.86;
        const tip = [q.q[0] + Math.cos(q.a) * s * w, q.q[1] - Math.sin(q.a) * s * w];
        (o.tree || deep === 1 ? fine : net).push([p.q, tip]);
        // Nervene til bregner deler seg i to
        if (!o.tree && level > 3 && w * mm > 1.4) {
          const e = axis.at(Math.min(0.98, to + 0.07));
          const v = Math.min(half * tipShape(Math.min(0.98, to + 0.07)), e.room) * 0.86;
          net.push([[mix(p.q[0], tip[0], 0.45), mix(p.q[1], tip[1], 0.45)], [e.q[0] + Math.cos(e.a) * s * v, e.q[1] - Math.sin(e.a) * s * v]]);
        }
      }
    }
    if (sori && !o.tree) dots(axis, len, half, open);
    return [...edge(1, false), ...edge(-1, true)];
  };

  /** Sporehoper på undersiden av ett ledd. */
  const dots = (axis, len, half, open) => {
    const long = len * mm;
    const kind = o.sori;
    const spot = (t, s, share) => {
      const { q, a, room } = axis.at(t);
      const w = Math.min(half * tipShape(t), room) * share;
      return { q: [q[0] + Math.cos(a) * s * w, q[1] - Math.sin(a) * s * w], a };
    };
    const line = (s, share, a, b) => Array.from({ length: 12 }, (_, i) => spot(mix(a, b, i / 11), s, share).q);
    if (long < 1.6) return;
    if (kind === 'strips' || kind === 'feather') { for (const s of [-1, 1]) spores.push(line(s, 0.45, 0.06, 0.9)); return; }
    if (kind === 'edge') { for (const s of [-1, 1]) spores.push(line(s, 0.78, 0.05, 0.85)); return; }
    const count = Math.max(1, Math.round(Math.min(o.joined ? 9 : 4, long / 1.7)));
    const r = Math.min(half * 0.24, (len * 0.3) / count, 1.1 / mm);
    if (r * mm < 0.18) return;
    for (const s of [-1, 1]) for (let k = 0; k < count; k++) {
      const t = 0.12 + (0.62 * (k + 0.5)) / count;
      if (t > open) continue;
      const { q, a } = spot(t, s, 0.5);
      if (kind === 'comma') {
        const b = a + s * 0.7;
        spores.push(Array.from({ length: 7 }, (_, i) => { const u = i / 6 - 0.5; return [q[0] + Math.sin(b) * u * r * 3.2 + Math.cos(b) * u * u * r * 2.4 * s, q[1] + Math.cos(b) * u * r * 3.2 - Math.sin(b) * u * u * r * 2.4 * s]; }));
      } else spores.push(Array.from({ length: 15 }, (_, i) => {
        // Rund, eller nyreformet med et hakk mot midtstrengen
        const c = (i / 14) * TAU;
        const d = r * (kind === 'kidney' ? 1 - 0.55 * Math.max(0, Math.cos(c)) ** 6 : 1);
        return [q[0] - s * Math.cos(c + a) * d, q[1] + Math.sin(c + a) * d];
      }));
    }
  };

  /** Et ledd som er delt i finner, eller en bladflate når det ikke skal deles mer. */
  const leaf = (at, dir, len, half, l, more) => {
    const cut = cuts[l];
    const spacing = cut ? (len * mm * 0.95) / Math.max(1, pairsAt(l)) : 0;
    if (!cut || l >= depth || spacing < 1) return blade(at, dir, len, cut ? Math.min(half, len * 0.26) : half, { ...more, deep: l });
    const axis = makeAxis(at, dir, len, { bend: more.bend, wave: wavy * 4, open: more.open ?? 1, side: more.turn });
    const n = clamp(Math.round(pairsAt(l) * clamp(more.rel ?? 1, 0.15, 1.2) ** 0.7), 3, Math.max(3, Math.floor((len * mm) / 0.95)));
    if (level > 1) (l === 1 ? side : fine).push(axis.pts);
    const web = half * 0.06;
    const run = (s) => {
      const out = [];
      for (let k = 0; k < n; k++) {
        const t = 0.985 - 0.945 * (1 - (k + 0.4) / n) ** 1.3; // tettere mot spissen
        const step = len * 1.25 * (1 - (k + 0.4) / n) ** 0.3 / n;
        const { q, a, room } = axis.at(t);
        const lean = cut.lean * (1.03 - 0.3 * t) * (1 + natural * 0.12 * n1(l * 40 + s * 5, t * 3 + dir * 4));
        let size = half * cut.shape(t) * (1 + natural * 0.2 * n1(l * 40 + 9 + s * 5, t * 4 + dir * 6));
        size = Math.min(size, room);
        const foot = [q[0] + Math.cos(a) * s * Math.min(web, room * 0.2), q[1] - Math.sin(a) * s * Math.min(web, room * 0.2)];
        const wide = Math.min(step * (cut.fat ?? 0.46), size * 0.42) * (room < Infinity ? 0.7 : 1);
        out.push(leaf(foot, a + s * lean, size, wide, l + 1, { rel: cut.shape(t), bend: -s * 0.25, turn: -s }));
      }
      return s > 0 ? out.flat() : out.reverse().flat();
    };
    const tip = axis.at(1);
    return [...run(1), tip.q, ...run(-1)];
  };

  // Hele bladet
  const sway = natural * 0.5 * n1(3, 0) + 0.04;
  const rachis = makeAxis([0, 0], 0, o.reach ?? 1, { bend: sway, wave: 0.12 * natural + wavy * 1.6, open: unfold, side: n1(4, 0) > 0 ? 1 : -1, steps: 48 });
  if (!cuts.length) tongue();
  else {
    const cut = cuts[0];
    const n = Math.max(3, Math.round(pairsAt(0)));
    const end = cut.end ?? 0.985;
    const thin = feather ? 0.42 : 1;
    const wideAll = o.width * (1 + natural * 0.22 * n1(6, 0));
    const pinnae = [];
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
      const off = (s > 0 ? 0.25 : 0) + natural * 0.35 * n1(70 + s, k * 0.6);
      const place = (u) => (1 - Math.max(0, 1 - u / n) ** (o.tree ? 1 : 1.25)) * end;
      const t = clamp(place(k + 0.15 + off), 0.002, 0.985);
      const { q, a, room } = rachis.at(t);
      // Lavere finner er lengre og bredere hos bregner med trekantet blad
      const low = o.base && k === 0 ? o.base : 1;
      const young = unfold < 1 ? mix(0.22, 1, ease((unfold - t) / 0.4)) : 1;
      let len = wideAll * cut.shape(t) * young * thin * (1 + natural * 0.2 * n1(20 + s * 3, t * 5)) * (s > 0 ? 1 + natural * 0.1 * n1(8, 0) : 1);
      if (form === 'curl') len *= 1 + 1.1 * fantasy; // plass til rullene
      len = Math.min(len, room);
      const lost = damage > 0 ? n1(300 + s * 31, k * 1.7) : 0;
      if (damage > 0 && lost > 1 - damage * 1.1) continue;
      if (damage > 0 && lost < -1 + damage * 1.1) len *= 0.45;
      const lean = cut.lean * (1.05 - 0.38 * t) * (1 + natural * 0.13 * n1(30 + s * 3, t * 3.2));
      const next = place(k + 1.15 + off) - t;
      const half = cuts.length > 1 ? Math.min(next * (cut.fat ?? 0.45) * 1.08 * low, len * 0.42) : Math.min(next * (o.reach ?? 1) * (cut.fat ?? 0.45) * (feather || (sori && o.sori === 'strips') ? 0.5 : 1), len * 0.6);
      if (len * mm < 0.6) continue;
      const curl = fantasy > 0 && form === 'curl' ? 1 - 0.72 * fantasy : 1;
      pinnae.push({ s, k, t, q, a, len, half, lean, curl, room });
    }
    if (o.last && unfold >= 1) {
      const { q, a } = rachis.at(1);
      pinnae.push({ s: 0, k: n, t: 1, q, a, len: wideAll * 0.8 * o.last * (1 - damage * 0.2), half: wideAll * 0.155, lean: 0, curl: 1, room: Infinity });
    }
    for (const f of pinnae) {
      const marks = [side, fine, net, spores].map((l) => l.length);
      const gap = Math.min((o.gap ?? 0.002) + (o.tree ? 0.004 : 0), f.len * 0.2);
      const at = [f.q[0] + Math.cos(f.a) * f.s * gap, f.q[1] - Math.sin(f.a) * f.s * gap];
      const droop = f.s * (0.18 + natural * 0.35 * n1(50 + f.s, f.t * 2.5)) * (o.tree ? 0.4 : 1);
      const ring = leaf(at, f.a + f.s * f.lean, f.len, f.half, 1, { bend: -droop, rel: cut.shape(f.t), open: f.curl, turn: -f.s });
      ring.push(ring[0]);
      const own = [side, fine, net, spores].map((l, i) => l.splice(marks[i]));
      if (f.s && o.tree) own[0].push([f.q, at]);
      parts.push({ ring, own, side: f.s, k: f.k });
    }
    // Finner som ligger over hverandre: den nærmest spissen ligger øverst
    const covers = (i) => parts.filter((q, j) => j !== i && q.side === parts[i].side && q.k > parts[i].k && q.k - parts[i].k < 3).map((q) => ({ ring: q.ring }));
    parts.forEach((q, i) => {
      const over = covers(i);
      const seen = (list) => (over.length && list.length ? cutAway(list, over, 0.25 / mm) : list);
      q.lines = seen([q.ring]);
      const [a, b, c, d] = q.own.map(seen);
      q.veins = [...a];
      side.push(...a);
      fine.push(...b);
      net.push(...c);
      spores.push(...d);
    });
  }

  function tongue() {
    // Hjortetunge: hel bladplate med hjerteformet grunn og nerver som går nesten rett ut
    const wide = o.width * (1 + natural * 0.25 * n1(6, 0));
    const at = (t, s, share) => {
      const { q, a, room } = rachis.at(clamp(t, 0, 1));
      const w = Math.min(wide * Math.min(1, 0.62 + t * 1.6) * (1 - clamp((t - 0.6) / 0.4, 0, 1) ** 2.2) * (1 + natural * 0.18 * n1(80 + s, t * 4) + (0.02 + wavy * 0.3) * Math.sin(t * (30 + wavy * 40) + s)), room);
      return [q[0] + Math.cos(a) * s * w * share, q[1] - Math.sin(a) * s * w * share];
    };
    const half = (s) => {
      const pts = [];
      // Grunnen buer ned bak stilken
      for (let i = 0; i <= 10; i++) { const c = (i / 10) * Math.PI; const e = at(0, s, 1); pts.push([e[0] * (0.5 - 0.5 * Math.cos(c)), -0.035 * Math.sin(c)]); }
      for (let i = 1; i <= 160; i++) {
        const t = i / 160;
        const b = fantasy > 0 && form !== 'frill' ? 1 + fantasy * (form === 'spikes' ? 0.7 : 0.35) * (((t * 26) % 1) - 0.4) * Math.min(1, (1 - t) * 6) : 1;
        pts.push(at(t, s, b));
      }
      return pts;
    };
    const ring = [...half(1), ...half(-1).reverse().slice(1)];
    if (level > 1) {
      const n = Math.max(8, Math.round((level > 3 ? 62 : level > 2 ? 40 : 22) * sides));
      for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
        const t = 0.02 + (0.94 * (k + (s > 0 ? 0.5 : 0))) / n;
        const vein = (lift, from) => Array.from({ length: 8 }, (_, i) => { const u = mix(from, 0.93, i / 7); return at(t + lift * u, s, u); });
        (level > 2 ? fine : side).push(vein(0.02, 0));
        if (level > 3) net.push(vein(0.02 + (0.4 * 0.94) / n, 0.35));
        // Sporehopene ligger som lange striper, to og to
        if (sori && k % (level > 3 ? 3 : level > 2 ? 2 : 1) === 0 && t < 0.9) for (const d of [0.0022, -0.0022]) spores.push(Array.from({ length: 6 }, (_, i) => { const u = mix(0.3, 0.8, i / 5); return at(t + 0.02 * u + d, s, u); }));
      }
    }
    parts.push({ ring, lines: [ring], side: 0, k: 0, veins: [] });
  }

  const stalk = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return [0.1 * o.stalk * Math.sin(t * 2) * n1(5, 0), -t * o.stalk];
  }).reverse();
  // Sammenhengende blad: en smal kant langs midtstrengen binder finnene sammen
  if (o.joined && unfold >= 1) {
    const w = o.joined;
    const wing = (s) => rachis.pts.map((q, i) => [q[0] + s * w * 0.4 * (1 - i / rachis.pts.length), q[1]]);
    const cover = parts.map((q) => ({ ring: q.ring }));
    for (const s of [-1, 1]) side.push(...cutAway([wing(s)], cover, 0.3 / mm));
  }
  const rims = parts.map((q) => q.ring);
  return { rims, rimLines: parts.flatMap((q) => q.lines), parts, stalk, main: [rachis.pts], side, fine, net, spores, fields: parts.map((q) => ({ side: q.side, k: q.k, m: 0, ring: q.ring })), size: length(rachis.pts) };
}
