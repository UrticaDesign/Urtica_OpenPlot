// core/beetleTracks.js
// Barkbillespor: gangene som barkbiller gnager i innsiden av barken. Hunnen gnager morgangen og legger egg langs
// begge sider. Hver larve gnager sin egen gang utover, og gangen blir bredere etter hvert som larven vokser.
// Larvene viker for hverandre, så gangene sjelden møtes. Fakta: se «Kreditering». Antall og mål er anslag. DOM-fri.

import { length, resample, simplify } from './polyline.js';
import { SpatialHash } from './spatialHash.js';
import { cutAway, ribbon } from './woodDetails.js';

const TAU = Math.PI * 2;

/**
 * arms: antall morganger, reach: lengden på larvegangene delt på lengden på morgangen, width: bredden på morgangen og
 * near: avstanden mellom eggene, delt på samme lengde. fan: hvor mye larvegangene sprer seg ved endene.
 */
export const BEETLES = {
  spruce: { arms: [2, 3], reach: 0.42, width: 0.034, near: 0.036, fan: 0.35, chamber: 0.05, pupae: true },
  star: { arms: [3, 8], reach: 0.34, width: 0.034, near: 0.05, fan: 0.5, chamber: 0.09 },
  hook: { arms: [1, 1], reach: 0.55, width: 0.028, near: 0.03, fan: 0.4, chamber: 0, pupae: true },
  gull: { arms: [2, 2], reach: 0.3, width: 0.045, near: 0.05, fan: 0.15, chamber: 0.05 },
  birch: { arms: [1, 1], reach: 1.1, width: 0.04, near: 0.024, fan: 0.9, chamber: 0, holes: true },
  elm: { arms: [1, 1], reach: 0.95, width: 0.045, near: 0.026, fan: 1.25, chamber: 0 },
};
export const BEETLE_KINDS = Object.keys(BEETLES);

/** Hvor stort ett gangsystem er (bredde og høyde), delt på lengden av en morgang. Veden står loddrett. */
export const beetleSize = (kind) => ({ spruce: [1.1, 2.3], star: [2.2, 2.3], hook: [1.2, 1.55], gull: [2.1, 0.85], birch: [2.3, 2.5], elm: [2, 2.6] })[kind];

/** Morgangene, regnet fra parringskammeret i (0, 0) med lengden 1. Fiberretningen er opp og ned. */
function motherPaths(kind, arms, rng, curl) {
  const walk = (a, bend, steps = 40, x = 0, y = 0) => {
    const pl = [[x, y]];
    for (let i = 0; i < steps; i++) {
      // Fantasi: gangen ruller seg sammen mot enden
      const at = a + bend(i / steps) + curl * 5.5 * (i / steps) ** 2;
      x += Math.cos(at) / steps;
      y += Math.sin(at) / steps;
      pl.push([x, y]);
    }
    return pl;
  };
  const up = -Math.PI / 2;
  const small = () => rng.range(-0.06, 0.06);
  if (kind === 'spruce') return Array.from({ length: arms }, (_, i) => {
    // To går ofte side om side samme vei. De svinger ut fra kammeret og følger så fibrene.
    const down = i % 2 === 0;
    const pair = Math.ceil((arms - (down ? 0 : 1)) / 2);
    const k = Math.floor(i / 2) - (pair - 1) / 2;
    const [side, turn] = [k * 1.5, small()];
    return walk(down ? -up : up, (t) => (down ? -1 : 1) * side * Math.max(0, 1 - t * 5) + turn * t);
  });
  if (kind === 'star') {
    const first = rng.range(0, TAU);
    return Array.from({ length: arms }, (_, i) => {
      const [turn, a] = [rng.range(-0.7, 0.7), first + ((i + rng.range(-0.18, 0.18)) / arms) * TAU];
      return walk(a, (t) => turn * t);
    });
  }
  if (kind === 'gull') return [-1, 1].slice(0, Math.max(1, arms)).map((s) => {
    const lift = rng.range(0.5, 0.75);
    // To buer som møtes i midten, som vingene på en måke
    return walk(s > 0 ? 0 : Math.PI, (t) => s * (-lift + 1.5 * lift * t));
  });
  // Én gang langs fibrene. Hos stor margborer har den en krok i starten, som på en spaserstokk.
  const hook = kind === 'hook' ? rng.pick([-1, 1]) : 0;
  return Array.from({ length: arms }, (_, i) => {
    const s = i % 2 ? -1 : 1;
    const pl = walk(up * s, (t) => hook * 2.6 * Math.max(0, 1 - t * 7) + small() * t * 0.4);
    const mid = kind === 'hook' ? 0.42 : 0.5 / Math.max(1, arms);
    return pl.map(([x, y]) => [x + (Math.floor(i / 2) + (i ? 0.5 : 0)) * 0.3, y + mid * s]);
  });
}

/**
 * Ett eller flere gangsystemer som viker for hverandre.
 * @param {Array} systems  { kind, x, y, size (lengden på en morgang, mm), angle (fiberretning, 0 = loddrett), arms }
 * @param {object} o  level 1–4, reach og density (1 = som hos arten), wild 0–1 (hvor mye larvene bukter seg),
 *   fantasy 0–1, crossing (0 = larvene viker alltid), asLines (enkle streker), inside(x, y), rng, noise
 * @returns {{ mothers, larvae, pupae, holes: polylines, rings: lukkede former til fyll }}
 */
export function beetleTracks(systems, { level = 3, reach = 1, density = 1, wild = 0.3, fantasy = 0, crossing = 0, asLines = false, inside = () => true, rng, noise }) {
  const out = { mothers: [], larvae: [], pupae: [], holes: [], rings: [], covers: [] };
  const biggest = Math.max(1, ...systems.map((s) => s.size));
  const used = new SpatialHash(biggest * 0.05);
  let id = 0;
  const mark = (pl, r, who, from = 0) => {
    let s = from;
    resample(pl, Math.max(0.3, r * 0.7)).forEach((q, i, a) => {
      if (i) s += Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]);
      used.insert(q[0], q[1], { x: q[0], y: q[1], r, who });
    });
  };
  const tips = [];
  for (const s of systems) {
    const spec = BEETLES[s.kind];
    const [c, sn] = [Math.cos(s.angle), Math.sin(s.angle)];
    const put = ([x, y]) => [s.x + (x * c - y * sn) * s.size, s.y + (x * sn + y * c) * s.size];
    const arms = Math.max(1, Math.round(s.arms || rng.range(spec.arms[0] - 0.4, spec.arms[1] + 0.4)));
    const paths = motherPaths(s.kind, arms, rng, fantasy).map((pl) => pl.map(put));
    const w = spec.width * s.size;
    const near = (spec.near * s.size) / density;
    const mine = ++id;
    paths.forEach((pl) => mark(pl, w * 0.6, `m${mine}`));
    // Kammeret og morgangene er ett sammenhengende hulrom
    if (spec.chamber) out.covers.push({ ring: Array.from({ length: 33 }, (_, i) => put([Math.cos((i / 32) * TAU) * spec.chamber * (1 + 0.12 * Math.sin((i / 32) * TAU * 3 + mine)), Math.sin((i / 32) * TAU) * spec.chamber * (1 + 0.12 * Math.sin((i / 32) * TAU * 2 + mine))])), group: mine, chamber: true });
    for (const pl of paths) {
      const total = length(pl);
      const rough = (u) => w * (0.93 + 0.12 * noise.simplex2(u * 14 + mine * 7, 2.2)) * Math.min(1, 0.55 + Math.min(u, 1 - u) * total / w);
      out.covers.push({ ring: ribbon(resample(pl, Math.max(0.4, w * 0.4)), rough).ring, path: pl, group: mine });
      if (level < 2 && reach <= 0) continue;
      const pts = resample(pl, near);
      for (let i = 1; i < pts.length - (spec.arms[1] === 1 ? 0 : 1); i++) {
        const [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
        const u = i / (pts.length - 1);
        // Nær kammeret er det ingen egg
        if (u < (spec.chamber ? 0.09 : 0.03)) continue;
        const along = Math.atan2(q[1] - p[1], q[0] - p[0]);
        for (const side of [-1, 1]) {
          if (level < 2 && (i + (side > 0)) % 2) continue;
          // Larvene midt på går rett ut. De ytterste går mer på langs, så hele spranget brer seg ut som en vifte.
          const lean = spec.fan * (s.kind === 'star' || s.kind === 'spruce' || s.kind === 'gull' ? Math.max(0, u * 1.6 - 0.6) : (u - 0.5) * 2);
          const a = along + side * (Math.PI / 2 - lean) + rng.range(-0.07, 0.07);
          const n = side * w * 0.5;
          tips.push({ x: pts[i][0] - Math.sin(along) * n, y: pts[i][1] + Math.cos(along) * n, a, home: a, pl: null, left: spec.reach * s.size * reach * rng.range(0.65, 1.05), who: `l${tips.length}`, mother: `m${mine}`, w0: w * 0.13, w1: Math.min(w * 0.8, near * 0.72), pupae: spec.pupae, salt: rng.range(0, 900), kind: s.kind });
        }
      }
      if (spec.holes) for (let v = 0.12; v < 0.98; v += rng.range(0.12, 0.2)) {
        const q = pts[Math.round(v * (pts.length - 1))];
        out.holes.push(circle(q[0], q[1], w * 0.24));
      }
    }
    if (!spec.holes) out.holes.push(circle(...(spec.chamber ? put([0, 0]) : paths[0][2]), w * 0.32));
  }

  // Alle larvene gnager samtidig, ett lite stykke om gangen
  const step = Math.max(0.35, biggest * 0.006);
  for (const t of tips) {
    t.pl = [[t.x, t.y]];
    t.full = t.left;
  }
  let live = tips;
  while (live.length) {
    live = live.filter((t) => {
      const done = 1 - t.left / t.full;
      const w = t.w0 + (t.w1 - t.w0) * done;
      const bend = noise.simplex2(t.x / (biggest * 0.14) + t.salt * 0.02, t.y / (biggest * 0.14));
      const goal = t.home + bend * (0.35 + wild * 1.3) * Math.min(1, done * 3) + fantasy * 4.5 * noise.simplex2(t.x / (biggest * 0.5) + 31, t.y / (biggest * 0.5)) * done;
      let best = null;
      // Først den veien larven helst vil, så litt til hver side
      for (const d of [0, 0.2, -0.2, 0.42, -0.42, 0.7, -0.7, 1.05, -1.05]) {
        const a = t.a + Math.max(-0.22, Math.min(0.22, Math.atan2(Math.sin(goal - t.a), Math.cos(goal - t.a)))) + d;
        const [x, y] = [t.x + Math.cos(a) * step, t.y + Math.sin(a) * step];
        if (!inside(x, y)) continue;
        // Avstanden framover teller, så gangen svinger unna i god tid
        const [fx, fy] = [t.x + Math.cos(a) * (step + w * 1.4), t.y + Math.sin(a) * (step + w * 1.4)];
        const young = done < 0.08;
        const hit = (px, py, air) => used.hasNear(px, py, w + biggest * 0.05, ({ item }) => item.who !== t.who && !(young && item.who === t.mother) && Math.hypot(item.x - px, item.y - py) < item.r + w * 0.5 + air);
        if (hit(x, y, w * 0.18)) continue;
        if (!hit(fx, fy, w * 0.3)) {
          best = [x, y, a];
          break;
        }
        best ??= [x, y, a];
      }
      if (!best) {
        // Noen få larver gnager tvers over en annen gang
        if (rng.random() >= crossing) return false;
        best = [t.x + Math.cos(t.a) * step, t.y + Math.sin(t.a) * step, t.a];
        if (!inside(best[0], best[1])) return false;
      }
      [t.x, t.y, t.a] = best;
      t.pl.push([t.x, t.y]);
      used.insert(t.x, t.y, { x: t.x, y: t.y, r: w * 0.5, who: t.who });
      t.left -= step;
      return t.left > 0;
    });
  }
  for (const t of tips) {
    if (t.pl.length < 5) continue;
    const pl = simplify(t.pl, 0.04);
    const total = length(pl);
    const share = total / t.full;
    const wide = t.w0 + (t.w1 - t.w0) * share;
    if (asLines || wide < 0.5) out.larvae.push(pl);
    else {
      const ring = ribbon(resample(t.pl, Math.max(0.4, step)), (u) => (t.w0 + (wide - t.w0) * u) * (1 + 0.1 * noise.simplex2(u * total * 0.6, t.salt))).ring;
      // Åpen mot morgangen, der larven begynte
      out.larvae.push(ring.slice(0, -1));
      out.rings.push(ring);
    }
    // Der larven sluttet, forpuppet den seg i et lite kammer
    if (level > 2 && share > 0.75) {
      const [x, y] = t.pl.at(-1);
      const r = Math.max(0.35, wide * 0.62);
      const ring = Array.from({ length: 21 }, (_, i) => {
        const [u, v] = [Math.cos((i / 20) * TAU) * r * 1.5 + r * 1.2, Math.sin((i / 20) * TAU) * r];
        return [x + u * Math.cos(t.a) - v * Math.sin(t.a), y + u * Math.sin(t.a) + v * Math.cos(t.a)];
      });
      if (ring.every(([u, v]) => inside(u, v))) out.pupae.push(ring);
    }
  }
  for (const c of out.covers) {
    out.mothers.push(...(asLines ? (c.chamber ? [c.ring] : [c.path]) : cutAway([c.ring], out.covers.filter((q) => q !== c && q.group === c.group))));
    out.rings.push(c.ring);
  }
  return out;
}

const circle = (x, y, r) => Array.from({ length: 21 }, (_, i) => [x + Math.cos((i / 20) * TAU) * r, y + Math.sin((i / 20) * TAU) * r]);
