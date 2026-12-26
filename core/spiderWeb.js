// core/spiderWeb.js
// Edderkoppnett regnet ut fra hvordan nettene er bygd: ramme og ankertau, eiker, nav og fangtråd (hjulnett),
// eller et tett teppe med sperretråder (mattevevere og traktedderkopper). DOM-fri, alt i mm.

import { SpatialHash } from './spatialHash.js';
import { simplify } from './polyline.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;

/**
 * Nettene. share: hvor eikene sitter [opp, sidene, ned], målt i 194 nett av korsedderkopp (ap Rhisiart og
 * Vollrath 1994). mesh: avstand mellom fangtrådene som andel av radien. up: hvor høyt navet sitter.
 * Tallene for de andre artene er anslag ut fra beskrivelser av nettet.
 */
export const WEBS = {
  cross: { kind: 'orb', radii: 33, share: [6.8, 7.8, 10.7], mesh: 0.031, up: 0.09, hub: 'closed', jitter: 0.1 },
  square: { kind: 'orb', radii: 26, share: [6, 6.5, 8], mesh: 0.04, up: 0.12, hub: 'closed', jitter: 0.13 },
  sector: { kind: 'orb', radii: 30, share: [7, 7, 8], mesh: 0.029, up: 0.06, hub: 'closed', jitter: 0.1, sector: 0.34 },
  autumn: { kind: 'orb', radii: 20, share: [5, 5, 6], mesh: 0.045, up: 0.04, hub: 'open', jitter: 0.2 },
  wasp: { kind: 'orb', radii: 34, share: [7, 7.5, 9], mesh: 0.036, up: 0.05, hub: 'sheet', jitter: 0.08, band: true },
  sheet: { kind: 'sheet' },
  funnel: { kind: 'funnel' },
};

/** Avstanden fra navet til rammen i en retning. */
function reachOf(frame, [cx, cy]) {
  const segs = frame.flatMap((pl) => pl.slice(1).map((q, i) => [pl[i], q]));
  return (a) => {
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    let best = Infinity;
    for (const [p, q] of segs) {
      const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((p[0] - cx) * ey - (p[1] - cy) * ex) / den;
      const u = ((p[0] - cx) * dy - (p[1] - cy) * dx) / den;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = t;
    }
    return best;
  };
}

/** Retningene til eikene, tettere der arten har flere. up er -π/2 (oppover på arket). */
function spokeAngles(n, [up, side, down], jitter, rng) {
  const steps = 720;
  const cum = [0];
  for (let i = 0; i < steps; i++) {
    const s = Math.sin((i / steps) * TAU); // 1 = ned på arket
    cum.push(cum[i] + (s < 0 ? mix(side, up, -s) : mix(side, down, s)));
  }
  const out = [];
  const start = rng.range(0, 1);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const want = ((i + start + rng.range(-jitter, jitter) * 1.6) / n) * cum[steps];
    const w = clamp(want, 0, cum[steps] - 1e-6);
    k = 0;
    while (cum[k + 1] < w) k++;
    out.push(((k + (w - cum[k]) / (cum[k + 1] - cum[k])) / steps) * TAU);
  }
  return out.sort((a, b) => a - b);
}

/** En tråd mellom to punkter som henger litt, eller buer mot navet. */
function strand(a, b, [cx, cy], inward, hang) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (l < 0.3 || (Math.abs(inward) < 1e-3 && hang < 1e-3)) return [b];
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const r = Math.hypot(m[0] - cx, m[1] - cy) || 1;
  const pull = Math.min(l * inward, r * 0.8);
  const c = [m[0] + ((cx - m[0]) / r) * pull, m[1] + ((cy - m[1]) / r) * pull + hang * l];
  const n = clamp(Math.ceil(l / 1.5), 3, 12);
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n;
    return [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]);
  });
}

/** Skjøter bueender som ligger rett ved hverandre: edderkoppen snur og går tilbake langs neste runde. */
function serpentine(arcs, reach) {
  const out = [];
  const left = arcs.map((a) => a);
  while (left.length) {
    let line = left.shift();
    for (;;) {
      const end = line.at(-1);
      let best = -1;
      let turn = false;
      let near = reach;
      for (let i = 0; i < Math.min(left.length, 12); i++)
        for (const back of [false, true]) {
          const q = back ? left[i].at(-1) : left[i][0];
          const d = Math.hypot(q[0] - end[0], q[1] - end[1]);
          if (d < near) [near, best, turn] = [d, i, back];
        }
      if (best < 0) break;
      const [next] = left.splice(best, 1);
      line = [...line, ...(turn ? next.reverse() : next)];
    }
    out.push(line);
  }
  return out;
}

/**
 * Et hjulnett i en boks. o: { box, web, level, radii, mesh (mm), hang (0–1), form, fantasy (0–1), hub?, angles?, rng }
 * @returns { frame, spokes, spiral, hub, band, center, radius }
 */
export function orbWeb(o) {
  const { box: b, web, level, rng } = o;
  const R = Math.min(b.w, b.h) / 2;
  const [mx, my] = [b.x + b.w / 2, b.y + b.h / 2];
  const center = o.hub ?? [mx, my - web.up * 2 * R];
  const f = o.fantasy ?? 0;
  // Ankerpunktene ytterst, og rammen litt innenfor
  const corners = o.corners ?? rng.int(5, 8);
  const turn = rng.range(0, TAU);
  const pts = [];
  for (let i = 0; i < corners; i++) {
    const a = turn + ((i + rng.range(-0.22, 0.22)) / corners) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = 1 / Math.max(Math.abs(c) / (b.w / 2), Math.abs(s) / (b.h / 2)); // ut til boksen
    const round = Math.min(k, R * 1.12);
    pts.push({ outer: [mx + c * k, my + s * k], at: [mx + c * round * 0.86, my + s * round * 0.86] });
  }
  const frame = pts.map((p, i) => [p.at, ...strand(p.at, pts[(i + 1) % corners].at, [mx, my], 0.13, 0)]);
  const reach = reachOf(frame, center);
  const moor = pts.map((p) => [p.at, p.outer]);
  if (level === 4) for (const p of pts) {
    // Ankertauene deler seg i flere festetråder
    const a = Math.atan2(p.outer[1] - p.at[1], p.outer[0] - p.at[0]);
    const l = Math.hypot(p.outer[0] - p.at[0], p.outer[1] - p.at[1]);
    const s = [mix(p.at[0], p.outer[0], 0.55), mix(p.at[1], p.outer[1], 0.55)];
    for (const k of [-1, 1]) moor.push([s, [s[0] + Math.cos(a + k * 0.3) * l * 0.42, s[1] + Math.sin(a + k * 0.3) * l * 0.42]]);
  }

  const angles = o.angles ?? spokeAngles(Math.max(3, Math.round(o.radii)), web.share, web.jitter * (1 - f * 0.8), rng);
  const n = angles.length;
  const far = angles.map((a) => Math.min(reach(a), R * 3));
  const hubR = R * (web.hub === 'open' ? 0.085 : 0.075);
  const at = (a, r) => [center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r];
  const inner = web.hub === 'open' ? hubR * 0.6 : hubR * 0.18;

  // Den åpne sektoren: oppe, med signaltråden midt i
  let gap = null;
  if (web.sector) {
    const mid = -Math.PI / 2 + rng.range(-0.35, 0.35);
    gap = { mid, half: web.sector / 2 };
  }
  const off = (a) => {
    if (!gap) return Infinity;
    const d = Math.abs(((a - gap.mid + Math.PI * 5) % TAU) - Math.PI);
    return d - gap.half;
  };
  const spokes = [];
  angles.forEach((a, i) => {
    if (off(a) < -0.02) return;
    spokes.push([at(a, inner), at(a, far[i])]);
  });
  const signal = gap ? [[at(gap.mid, inner), at(gap.mid, Math.min(reach(gap.mid), R * 3))]] : [];

  // Navet
  const hub = [];
  if (web.hub !== 'none') {
    const turns = { open: 2, closed: level > 2 ? 5 : 3, sheet: 7 }[web.hub];
    const from = web.hub === 'open' ? inner : inner * 1.4;
    const line = [];
    for (let k = 0; k < turns; k++) for (let i = 0; i < n; i++) line.push(at(angles[i], from + ((hubR - from) * (k + i / n)) / Math.max(1, turns - 1 / n) * rng.range(0.96, 1.04)));
    hub.push(line);
    // Noen få vide runder utenfor navet, der tråden ikke er klebrig
    if (level > 2) {
      const calm = [];
      for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) calm.push(at(angles[i], hubR * (1.12 + 0.16 * (k + i / n))));
      hub.push(calm);
    }
  }

  // Fangtråden: like stor avstand mellom rundene, så det blir flere runder der nettet er størst
  const d = o.mesh;
  const start = hubR * (web.hub === 'open' ? 1.9 : 2.1);
  const soft = far.map((_, i) => {
    let s = 0;
    for (let k = -2; k <= 2; k++) s += Math.min(far[(i + k + n) % n], far[i] * 1.15);
    return Math.min(far[i] * 0.95, (s / 5) * 0.92);
  });
  const limit = soft.map((r, i) => {
    if (o.form === 'star') return r * (1 - f * 0.55 * (0.5 - 0.5 * Math.cos(5 * (angles[i] + Math.PI / 2))));
    if (o.form === 'flower') return r * (1 - f * 0.35 * (0.5 - 0.5 * Math.cos(7 * (angles[i] + Math.PI / 2))));
    return r;
  });
  const most = Math.max(...limit);
  const inward = o.form === 'scallop' ? f * 0.5 : o.form === 'flower' ? -f * 0.42 : 0.02;
  const arcs = [];
  let run = [];
  let lastA = 0;
  const flush = () => {
    if (run.length > 1) arcs.push(run);
    run = [];
  };
  for (let k = 0; start + k * d <= most && k < 400; k++)
    for (let i = 0; i < n; i++) {
      let r = start + d * (k + i / n + rng.range(-1, 1) * web.jitter * (1 - f) * 0.7);
      if (o.form === 'star' || o.form === 'flower') r = start + (r - start) * (limit[i] / most);
      const a = angles[i];
      const jump = i === 0 ? off((a + lastA + TAU) / 2 - Math.PI) : off((a + lastA) / 2);
      if (r > limit[i] || off(a) < 0) {
        flush();
        lastA = a;
        continue;
      }
      if (jump < 0) flush();
      const q = at(a, r);
      if (run.length) {
        for (const s of strand(run.at(-1), q, center, inward, o.hang * 0.22)) run.push(s);
      } else run.push(q);
      lastA = a;
    }
  flush();
  let spiral = serpentine(arcs, d * 2.6);
  if (o.form === 'swirl' && f > 0) {
    const twist = ([x, y]) => {
      const [dx, dy] = [x - center[0], y - center[1]];
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx) + f * 2.4 * (1 - Math.min(1, r / most)) ** 1.5;
      return [center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r];
    };
    // Ingen tråder utenfor rammen, der nettet er smalere
    const within = (pl) => {
      const out = [[]];
      for (const q of pl) if (Math.hypot(q[0] - center[0], q[1] - center[1]) <= reach(Math.atan2(q[1] - center[1], q[0] - center[0])) + 0.01) out.at(-1).push(q);
      else if (out.at(-1).length) out.push([]);
      return out.filter((l) => l.length > 1);
    };
    spiral = spiral.flatMap((pl) => within(pl.map(twist)));
    for (const list of [spokes, signal]) for (let i = 0; i < list.length; i++) list[i] = Array.from({ length: 41 }, (_, k) => twist([0, 1].map((j) => mix(list[i][0][j], list[i][1][j], k / 40))));
    for (const list of [spokes, signal]) list.splice(0, list.length, ...list.flatMap(within));
    for (let i = 0; i < hub.length; i++) hub[i] = hub[i].map(twist);
  }
  // Sikksakkbåndet hos vepseedderkoppen, ned og opp fra navet
  const band = [];
  if (web.band) for (const [a, l] of [[Math.PI / 2, 0.42], [-Math.PI / 2, 0.26]]) {
    const z = [];
    const steps = Math.round((R * l) / Math.max(1.1, R * 0.018));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = R * 0.03 * Math.sin(Math.PI * clamp(0.12 + t * 0.8, 0, 1));
      const q = at(a, hubR * 0.9 + R * l * t);
      z.push([q[0] + (i % 2 ? 1 : -1) * w, q[1]]);
    }
    band.push(z);
  }
  return { frame: [...frame, ...moor], spokes: [...spokes, ...signal], spiral, hub, band, center, radius: most, angles };
}

/** Matteveverens nett sett fra siden: en kuppel av tett vev, med sperretråder over og festetråder under. */
export function sheetWeb({ box: b, level, hang, fantasy, rng, noise }) {
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h * 0.62];
  const [rx, rz] = [b.w * 0.4, b.w * 0.085];
  const high = b.h * mix(0.2, 0.26, hang);
  const put = (u, v) => {
    const q = u * u + v * v;
    const w = 1 + fantasy * 0.35 * noise.simplex2(u * 2.2, v * 2.2);
    return [cx + u * rx, cy + v * rz - Math.max(0, 1 - q) ** 0.75 * high * w];
  };
  const net = [];
  const count = [30, 70, 140, 260][level - 1];
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU);
    const c = a + Math.PI + rng.range(-1.25, 1.25);
    const [p, q] = [[Math.cos(a), Math.sin(a)], [Math.cos(c), Math.sin(c)]];
    const bow = rng.range(-0.12, 0.12);
    net.push(Array.from({ length: 25 }, (_, k) => {
      const t = k / 24;
      const s = Math.sin(Math.PI * t) * bow;
      return put(mix(p[0], q[0], t) - (q[1] - p[1]) * s, mix(p[1], q[1], t) + (q[0] - p[0]) * s);
    }));
  }
  const rim = [Array.from({ length: 73 }, (_, k) => put(Math.cos((k / 72) * TAU), Math.sin((k / 72) * TAU)))];
  // Sperretrådene: på kryss og tvers fra kuppelen og opp
  const lines = [];
  const knots = Array.from({ length: [6, 10, 16, 24][level - 1] }, () => [cx + rng.range(-0.95, 0.95) * rx * 1.15, b.y + b.h * rng.range(0, 0.22)]);
  for (const k of knots) for (let i = 0; i < 3 + (level > 2 ? 2 : 0); i++) {
    const near = (k[0] - cx) / rx + rng.range(-0.55, 0.55);
    const u = Math.abs(near) < 0.9 ? near : rng.range(-0.85, 0.85);
    lines.push([k, put(u, rng.range(-0.3, 0.6) * Math.sqrt(1 - u * u))]);
  }
  knots.sort((p, q) => p[0] - q[0]);
  for (let i = 1; i < knots.length; i++) lines.push([knots[i - 1], knots[i]]);
  lines.push([[b.x, b.y + b.h * 0.16], knots[0]], [knots.at(-1), [b.x + b.w, b.y + b.h * 0.12]]);
  const ropes = [6, 9, 14, 20][level - 1];
  const guys = Array.from({ length: ropes }, (_, i) => {
    const a = ((i + rng.range(0.2, 0.8)) / ropes) * Math.PI;
    const p = put(Math.cos(a), Math.abs(Math.sin(a)));
    return [p, [p[0] + Math.cos(a) * b.w * 0.12 + rng.range(-4, 4), Math.min(b.y + b.h, p[1] + b.h * rng.range(0.12, 0.34))]];
  });
  return { frame: [...rim, ...guys], spokes: lines, spiral: net, hub: [], band: [], center: [cx, cy - high * 0.6], radius: rx };
}

/** Traktnett sett ovenfra: en matte som smalner av mot en rørformet trakt. */
export function funnelWeb({ box: b, level, fantasy, rng, noise }) {
  const R = Math.min(b.w, b.h) / 2;
  const mouth = [b.x + b.w / 2 + rng.range(-0.1, 0.1) * b.w, b.y + b.h * 0.8];
  const r0 = R * 0.11;
  const edge = (a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const kx = c > 0 ? (b.x + b.w - mouth[0]) / c : c < 0 ? (b.x - mouth[0]) / c : Infinity;
    const ky = s > 0 ? (b.y + b.h - mouth[1]) / s : s < 0 ? (b.y - mouth[1]) / s : Infinity;
    return Math.min(kx, ky, R * 1.9) * (0.9 + 0.08 * noise.simplex2(a * 2.5, 3));
  };
  const put = (a, t) => {
    const r = mix(r0, edge(a), t);
    const s = fantasy * 1.6 * (1 - t) ** 2;
    return [mouth[0] + Math.cos(a + s) * r, mouth[1] + Math.sin(a + s) * r];
  };
  const [a0, a1] = [-Math.PI * 1.1, Math.PI * 0.1];
  const count = [22, 45, 80, 130][level - 1];
  const spokes = Array.from({ length: count }, (_, i) => {
    const a = mix(a0, a1, (i + rng.range(0, 1)) / count);
    const bow = rng.range(-0.18, 0.18);
    const from = rng.bool(0.6) ? 0 : rng.range(0.05, 0.5);
    return Array.from({ length: 17 }, (_, k) => put(a + bow * Math.sin((k / 16) * Math.PI), mix(from, 1, k / 16)));
  });
  // Tråder på tvers, i alle retninger
  const net = Array.from({ length: count * 1.6 }, () => {
    const a = rng.range(a0, a1);
    const c = clamp(a + rng.range(0.25, 1.1) * (rng.bool(0.5) ? 1 : -1), a0, a1);
    const [t0, t1] = [rng.range(0.08, 1), rng.range(0.08, 1)];
    return Array.from({ length: 13 }, (_, k) => put(mix(a, c, k / 12), mix(t0, t1, k / 12)));
  });
  const rim = [Array.from({ length: 61 }, (_, k) => put(mix(a0, a1, k / 60), 1))];
  // Trakten: ringer som blir mindre innover mot mørket
  const rings = [4, 6, 9, 13][level - 1];
  const hub = Array.from({ length: rings }, (_, i) => {
    const t = i / rings;
    return Array.from({ length: 49 }, (_, k) => {
      const a = (k / 48) * TAU;
      const r = r0 * (1 - t * 0.8) * (1 + 0.05 * noise.simplex2(Math.cos(a) * 2 + i, Math.sin(a) * 2));
      return [mouth[0] + Math.cos(a) * r, mouth[1] + r0 * 0.75 * t + Math.sin(a) * r * 0.85];
    });
  });
  return { frame: rim, spokes, spiral: net, hub, band: [], center: mouth, radius: R };
}

/**
 * Duggdråper langs tråder: nesten jevn avstand, med små dråper mellom de store.
 * @returns {Array<[x, y, r]>}
 */
export function dewDrops(lines, { spacing, size, vary, share = 1, rng }) {
  const hash = new SpatialHash(size);
  const out = [];
  let biggest = 0;
  for (const pl of lines) {
    let next = rng.range(0, spacing);
    let small = false;
    let walked = 0;
    for (let i = 1; i < pl.length; i++) {
      const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
      while (next <= walked + l && l > 0) {
        const t = (next - walked) / l;
        const [x, y] = [mix(pl[i - 1][0], pl[i][0], t), mix(pl[i - 1][1], pl[i][1], t)];
        const r = (size / 2) * (small ? 1 - vary * 0.65 : 1) * (1 - vary * rng.range(0, 0.4));
        small = !small;
        next += spacing * rng.range(1 - vary * 0.35, 1 + vary * 0.35);
        if (rng.range(0, 1) > share) continue;
        let hit = false;
        hash.forEachNear(x, y, r + biggest + 0.12, (e) => (hit = Math.hypot(e.x - x, e.y - y) < r + e.item + 0.12));
        if (hit) continue;
        hash.insert(x, y, r);
        biggest = Math.max(biggest, r);
        out.push([x, y, r]);
      }
      walked += l;
    }
  }
  return out;
}

/** Tråden vises ikke gjennom dråpen, og heller ikke der nettet er revet. discs: [x, y, r] */
export function cutDiscs(lines, discs, shortest = 0.15) {
  if (!discs.length) return lines;
  const big = discs.reduce((m, q) => Math.max(m, q[2]), 0);
  const hash = new SpatialHash(Math.max(1, big));
  for (const q of discs) hash.insert(q[0], q[1], q[2]);
  const out = [];
  for (const pl of lines) {
    let run = [];
    const flush = () => {
      let l = 0;
      for (let i = 1; i < run.length; i++) l += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
      if (l > shortest) out.push(run);
      run = [];
    };
    for (let i = 1; i < pl.length; i++) {
      const [p, q] = [pl[i - 1], pl[i]];
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const l2 = dx * dx + dy * dy;
      const cuts = [];
      hash.forEachNear((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.sqrt(l2) / 2 + big, (e) => {
        const [fx, fy] = [p[0] - e.x, p[1] - e.y];
        const b = fx * dx + fy * dy;
        const disc = b * b - l2 * (fx * fx + fy * fy - e.item * e.item);
        if (disc > 0 && l2 > 0) cuts.push([(-b - Math.sqrt(disc)) / l2, (-b + Math.sqrt(disc)) / l2]);
      });
      cuts.sort((a, c) => a[0] - c[0]);
      let t = 0;
      const pt = (k) => (k <= 0 ? p : k >= 1 ? q : [p[0] + dx * k, p[1] + dy * k]);
      for (const [c0, c1] of cuts) {
        if (c1 <= t || c0 >= 1) continue;
        if (c0 > t) {
          if (!run.length) run.push(pt(t));
          run.push(pt(c0));
        }
        flush();
        t = Math.max(t, c1);
      }
      if (t < 1) {
        if (!run.length) run.push(pt(t));
        run.push(q);
      }
    }
    flush();
  }
  return out;
}

/** Hull etter vind og bytte, og løse tråder som henger ned fra kantene. */
export function tear(web, amount, { rng }) {
  if (amount <= 0) return { ...web, loose: [] };
  const holes = Array.from({ length: Math.round(1 + amount * 7) }, () => {
    const a = rng.range(0, TAU);
    const d = web.radius * rng.range(0.3, 0.95);
    return [web.center[0] + Math.cos(a) * d, web.center[1] + Math.sin(a) * d, web.radius * rng.range(0.06, 0.1 + amount * 0.22)];
  });
  const spiral = cutDiscs(web.spiral, holes, 0.6);
  // Eikene er sterkere, så bare noen av dem ryker
  const spokes = web.spokes.flatMap((pl) => (rng.bool(0.25 + amount * 0.4) ? cutDiscs([pl], holes, 0.6) : [pl]));
  const loose = [];
  const rim = ([x, y]) => holes.some((h) => Math.abs(Math.hypot(x - h[0], y - h[1]) - h[2]) < 0.05);
  for (const pl of spiral) for (const e of [pl[0], pl.at(-1)]) {
    if (!rim(e) || !rng.bool(0.3)) continue;
    const l = rng.range(0.03, 0.12) * web.radius;
    const [w, c] = [rng.range(-0.5, 0.5), rng.range(-1.5, 1.5)];
    loose.push(Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      return [e[0] + l * (w * t + 0.12 * Math.sin(t * 4 + c) * t), e[1] + l * t];
    }));
  }
  return { ...web, spiral, spokes, loose };
}

export const thinOut = (lines, tol = 0.03) => lines.map((pl) => simplify(pl, tol));
