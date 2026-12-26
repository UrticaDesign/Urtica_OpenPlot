// core/marbling.js
// Blekk og farge som flyter på vann. Hver dråpe skyver det som ligger der fra før, utover, og flaten er like stor
// etterpå. Bevegelser i vannet strekker mønsteret uten at noen linjer krysser hverandre. DOM-fri.
//
// Dråpen: et punkt i avstand R fra midten flyttes til √(R² + r²), siden arealet av ringen utenfor må være uendret
// (Aubrey Jaffers matematikk for marmorering, se generators/credits.js). Koden er skrevet for dette programmet.

import { length, resample, simplify } from './polyline.js';
import { SpatialHash } from './spatialHash.js';
import { divide } from './woodFiction.js';

const TAU = Math.PI * 2;

/** Radien til en dråpe i retningen a. petals 0 gir en rund dråpe; ellers bølger kanten inn og ut. */
const reach = (d, a) => (d.petals ? d.r * Math.sqrt(1 + d.depth * Math.cos(d.petals * (a - d.turn))) : d.r);

/** Flytter et punkt slik dråpen d skyver det. Punktet q endres. */
function push(q, d) {
  const x = q[0] - d.x;
  const y = q[1] - d.y;
  const rr = x * x + y * y;
  if (rr < 1e-12) return;
  const r = d.petals ? reach(d, Math.atan2(y, x)) : d.r;
  const k = Math.sqrt(1 + (r * r) / rr);
  q[0] = d.x + x * k;
  q[1] = d.y + y * k;
}

/**
 * Omrisset av dråpe nr. i etter at alle de senere dråpene er lagt og vannet har rørt seg.
 * share: 1 = kanten av dråpen, mindre tall = en linje inne i blekket som avgrenser denne andelen av arealet.
 * flow(q): bevegelsen i vannet til slutt. fine: største avvik fra den riktige kurven (mm).
 */
export function dropRing(list, i, { share = 1, flow = null, fine = 0.04 } = {}) {
  const d = list[i];
  const k = Math.sqrt(share);
  const at = (a) => {
    const r = reach(d, a) * k;
    const q = [d.x + r * Math.cos(a), d.y + r * Math.sin(a)];
    for (let j = i + 1; j < list.length; j++) push(q, list[j]);
    return flow ? flow(q) : q;
  };
  const n = Math.max(24, (d.petals || 0) * 8);
  const out = [];
  const add = (a, b, fa, fb, depth) => {
    const m = (a + b) / 2;
    const l = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
    if (depth < 12 && l > 0.15) {
      const fm = at(m);
      const off = Math.abs((fb[0] - fa[0]) * (fa[1] - fm[1]) - (fa[0] - fm[0]) * (fb[1] - fa[1])) / l;
      // Lange biter deles alltid, for en bukt kan ligge mellom to punkter
      if (l > 2 || off > fine || Math.hypot(fm[0] - fa[0], fm[1] - fa[1]) > l * 0.8 || Math.hypot(fm[0] - fb[0], fm[1] - fb[1]) > l * 0.8) {
        add(a, m, fa, fm, depth + 1);
        add(m, b, fm, fb, depth + 1);
        return;
      }
    }
    out.push(fb);
  };
  const f0 = at(0);
  out.push(f0);
  let fa = f0;
  for (let s = 1; s <= n; s++) {
    const fb = s === n ? [f0[0], f0[1]] : at((TAU * s) / n);
    add((TAU * (s - 1)) / n, (TAU * s) / n, fa, fb, 0);
    fa = fb;
  }
  return out;
}

/** Hvilken dråpe hver dråpe ble lagt oppå (−1 = rent vann). Punktet følges baklengs til dråpen det hører til. */
export function dropParents(list) {
  return list.map((d, i) => {
    let [x, y] = [d.x, d.y];
    for (let j = i - 1; j >= 0; j--) {
      const c = list[j];
      const [u, v] = [x - c.x, y - c.y];
      const rr = u * u + v * v;
      const r = reach(c, Math.atan2(v, u));
      if (rr <= r * r) return j;
      const k = Math.sqrt(1 - (r * r) / rr);
      x = c.x + u * k;
      y = c.y + v * k;
    }
    return -1;
  });
}

/**
 * Rekkefølgen dråpene legges i. centers: [{ x, y, rings, gap, turn }], der rings er antall blekkringer og gap avstanden
 * mellom dem (mm). ink: hvor stor del av avstanden som er blekk (0–1). even: 1 = like stor avstand, 0 = like store dråper.
 * together: penslene bytter på mellom alle stedene, ellers gjøres ett sted ferdig om gangen.
 */
export function brushDrops(centers, { ink = 0.5, even = 1, together = true, petals = 0, depth = 0, colors = 1 }) {
  const each = centers.map((c, at) => {
    const n = Math.max(1, Math.round(c.rings));
    const size = n * c.gap;
    const grow = 0.5 + 0.5 * even;
    const radius = (k) => size * Math.min(1, k / n) ** grow;
    const drops = [];
    // Den første dråpen ender ytterst, så ringene regnes utenfra og inn
    for (let k = n; k > 0; k--) {
      const [out, mid, inn] = [radius(k), radius(k - ink), radius(k - 1)];
      const base = { x: c.x, y: c.y, petals, depth, turn: c.turn ?? 0, center: at };
      drops.push({ ...base, r: Math.sqrt(out * out - mid * mid), ink: true, color: (n - k) % colors, ring: k });
      if (mid * mid - inn * inn > 1e-6) drops.push({ ...base, r: Math.sqrt(mid * mid - inn * inn), ink: false, ring: k });
    }
    return drops;
  });
  if (!together) return each.flat();
  // Alle stedene begynner og slutter samtidig, også når noen har flere ringer
  return each.flatMap((drops) => drops.map((d, i) => [Math.floor(i / 2) / Math.ceil(drops.length / 2), d])).map((q, i) => [...q, i]).sort((a, b) => a[0] - b[0] || a[2] - b[2]).map((q) => q[1]);
}

/** Steder å dryppe: godt fordelt over arket, med avstand til kanten. */
export function dropPlaces(b, count, rng) {
  const [mx, my] = [b.w * 0.16, b.h * 0.16];
  if (count === 1) return [{ x: b.x + b.w * (0.5 + rng.range(-0.06, 0.06)), y: b.y + b.h * (0.5 + rng.range(-0.06, 0.06)) }];
  const out = [];
  for (let i = 0; i < count; i++) {
    let best = null;
    for (let t = 0; t < 14; t++) {
      const q = { x: rng.range(b.x + mx, b.x + b.w - mx), y: rng.range(b.y + my, b.y + b.h - my) };
      q.free = out.length ? Math.min(...out.map((o) => Math.hypot(o.x - q.x, o.y - q.y))) : rng.random();
      if (!best || q.free > best.free) best = q;
    }
    out.push(best);
  }
  return out;
}

/**
 * Luft som blåses over vannet: store og små virvler. Strømmen har ingen kilder og sluk, så flatene beholder størrelsen.
 * size: bredden på bølgene (mm), amount: hvor langt vannet flyttes (0–1).
 */
export function breath({ noise, size, amount, seed = 0 }) {
  if (amount <= 0) return null;
  const steps = Math.max(6, Math.round(26 * amount));
  const h = (size * size * 0.26 * amount) / steps;
  const e = size * 0.03;
  const hill = (x, y) => noise.simplex2(x / size / 2 + seed, y / size / 2 - seed) + 0.14 * noise.simplex2(x / size - seed, y / size + seed * 0.7);
  const speed = (x, y) => [(hill(x, y + e) - hill(x, y - e)) / (2 * e), -(hill(x + e, y) - hill(x - e, y)) / (2 * e)];
  return ([x, y]) => {
    for (let i = 0; i < steps; i++) {
      // To halve steg gir jevnere buer enn ett helt
      const [u, v] = speed(x, y);
      const [s, t] = speed(x + u * h * 0.5, y + v * h * 0.5);
      x += s * h;
      y += t * h;
    }
    return [x, y];
  };
}

/**
 * Drag i vannet, som pust gjennom et rør eller et hårstrå som trekkes: hvert drag går fra a til b og tar med seg
 * vannet rundt i bredden wide (mm). Vannet strømmer tilbake på begge sider. strokes: [{ a: [x, y], b: [x, y], wide }]
 */
export function drags(strokes) {
  const list = strokes.map(({ a, b, wide }) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(2, Math.ceil(l / (wide * 0.3)));
    const far = wide * 2.6;
    return { a, n, wide, far, dx: (b[0] - a[0]) / n, dy: (b[1] - a[1]) / n, x0: Math.min(a[0], b[0]) - far, x1: Math.max(a[0], b[0]) + far, y0: Math.min(a[1], b[1]) - far, y1: Math.max(a[1], b[1]) + far };
  });
  return ([x, y]) => {
    for (const s of list) {
      for (let i = 0; i < s.n; i++) {
        if (x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) break;
        const u = x - (s.a[0] + s.dx * (i + 0.5));
        const v = y - (s.a[1] + s.dy * (i + 0.5));
        const q = (u * u + v * v) / (s.wide * s.wide);
        if (q > 6.5) continue;
        // Strømfunksjonen er ψ = (dx·v − dy·u)·e^(−q), og farten er (∂ψ/∂v, −∂ψ/∂u)
        const g = Math.exp(-q);
        const c = ((s.dx * v - s.dy * u) * 2 * g) / (s.wide * s.wide);
        x += s.dx * g - c * v;
        y += s.dy * g + c * u;
      }
    }
    return [x, y];
  };
}

/** Virvler: vannet snurrer rundt hvert midtpunkt, mest innerst. spins: [{ x, y, size, turn }], turn i radianer. */
export function swirls(spins) {
  return ([x, y]) => {
    for (const s of spins) {
      const [u, v] = [x - s.x, y - s.y];
      const a = s.turn * Math.exp(-(u * u + v * v) / (s.size * s.size));
      const [c, d] = [Math.cos(a), Math.sin(a)];
      x = s.x + u * c - v * d;
      y = s.y + u * d + v * c;
    }
    return [x, y];
  };
}

/** Deler en lukket ring mot arket, så fyllet ikke regnes langt utenfor (Sutherland–Hodgman). */
export function cutRing(ring, b) {
  const sides = [[0, b.x, 1], [0, b.x + b.w, -1], [1, b.y, 1], [1, b.y + b.h, -1]];
  let cur = ring;
  for (const [axis, at, sign] of sides) {
    const next = [];
    for (let i = 0; i < cur.length; i++) {
      const p = cur[i];
      const q = cur[(i + 1) % cur.length];
      const [u, v] = [(p[axis] - at) * sign, (q[axis] - at) * sign];
      if (u >= 0) next.push(p);
      if ((u >= 0) !== (v >= 0)) {
        const t = u / (u - v);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    cur = next;
    if (cur.length < 3) return null;
  }
  const [s, e] = [cur[0], cur.at(-1)];
  return s[0] === e[0] && s[1] === e[1] ? cur : [...cur, [s[0], s[1]]];
}

/**
 * Tegner blekkringene i et foto: strek nr. m av n i hver ring er bare med der bildet er mørkt nok.
 * dark(x, y): 0–1. Den første streken kan holdes hel med base (0–1), så ringene synes svakt også i lyse områder.
 */
export function toneLines(lines, m, n, dark, { base = 0, shortest = 1.2 } = {}) {
  if (m === 0 && base >= 1) return lines;
  // Nabolinjer får litt ulik grense, så overgangene i bildet blir myke og ikke trappetrinn
  const least = (i) => ((Math.max(0.5, m) + 0.6 * (((i * 0.618) % 1) - 0.5)) / n) * (m === 0 ? 1 - base : 1);
  const keep = lines.flatMap((pl, i) => divide([pl], (x, y) => dark(x, y) >= least(i), 0.5).yes);
  return keep.filter((pl) => {
    let l = 0;
    for (let i = 1; i < pl.length; i++) l += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    return l >= shortest;
  });
}

/**
 * Fjerner det som ligger nærmere en tidligere strek enn gap (mm). I motsetning til keepApart i fold.js gjelder det også
 * en ring som er foldet tett inntil seg selv. Biter kortere enn shortest (mm) tegnes ikke.
 */
export function thinOut(groups, gap, shortest) {
  if (gap <= 0) return groups;
  const near = new SpatialHash(Math.max(0.3, gap));
  const step = Math.max(0.15, gap * 0.6);
  const lag = Math.ceil((gap * 3) / step); // så langt må streken ha gått før den kan møte seg selv
  let id = 0;
  return groups.map((lines) => lines.flatMap((pl) => {
    const parts = [];
    let run = [];
    const flush = () => {
      if (run.length > 1 && length(run) >= shortest) parts.push(run);
      run = [];
    };
    const points = resample(pl, step);
    const closed = Math.hypot(pl[0][0] - pl.at(-1)[0], pl[0][1] - pl.at(-1)[1]) < 1e-6;
    const late = [];
    const kept = [];
    points.forEach((q, i) => {
      const old = kept[i - lag];
      // Begynnelsen av en lukket ring venter, ellers ville slutten støte på den og ringen fått et hull
      if (old && closed && i < 2 * lag) late.push(old);
      else if (old) near.insert(old[0], old[1], id);
      if (near.hasNear(q[0], q[1], gap)) flush();
      else {
        run.push(q);
        kept[i] = q;
      }
    });
    flush();
    for (const q of [...late, ...kept.slice(Math.max(0, points.length - lag))]) if (q) near.insert(q[0], q[1], id);
    id++;
    return parts.map((q) => simplify(q, 0.02));
  }));
}
