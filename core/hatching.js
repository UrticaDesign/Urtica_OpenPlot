// core/hatching.js
// Gjenbrukbare skraverings- og skisseteknikker styrt av en mørkhetsfunksjon d(x, y) ∈ [0, 1].
// Brukes av Foto-til-skisse (skyggepass) og senere av egne skraveringsgeneratorer. DOM-fri.

import { SpatialHash } from './spatialHash.js';
import { resample } from './polyline.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Gir et strøk håndtegnet preg: vinkeljitter (rotasjon rundt midten), bue (curvature)
 * og wobble langs normalen.
 * o: { angleJitterDeg, curvatureAmount, wobbleAmplitudeMm, wobbleFrequency, handJitterMm }
 */
export function handStroke(pts, o, rng, noise) {
  if (pts.length < 2) return pts;
  let out = resample(pts, 0.6);
  if (out.length < 2) out = pts;
  const n = out.length;
  const a = out[0];
  const b = out[n - 1];
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const rot = ((o.angleJitterDeg || 0) * Math.PI) / 180 * rng.range(-1, 1);
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const bow = (o.curvatureAmount || 0) * len * 0.06 * rng.range(-1, 1);
  const jx = (o.handJitterMm || 0) * rng.range(-0.5, 0.5);
  const jy = (o.handJitterMm || 0) * rng.range(-0.5, 0.5);
  const wa = o.wobbleAmplitudeMm || 0;
  const wf = o.wobbleFrequency || 0.1;
  const nOff = rng.range(0, 1000);
  const res = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) s += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
    const prev = out[Math.max(0, i - 1)];
    const next = out[Math.min(n - 1, i + 1)];
    let nx = -(next[1] - prev[1]);
    let ny = next[0] - prev[0];
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    const t = n === 1 ? 0 : i / (n - 1);
    const off = bow * Math.sin(Math.PI * t) + (wa ? noise.simplex2(s * wf, nOff) * wa : 0);
    let x = out[i][0] + nx * off - mx;
    let y = out[i][1] + ny * off - my;
    res.push([mx + x * cr - y * sr + jx, my + x * sr + y * cr + jy]);
  }
  return res;
}

/** Deler en lang linje i strøk med tilfeldig lengde og små mellomrom. */
export function splitIntoStrokes(pts, minLen, maxLen, rng) {
  const out = [];
  let cur = [pts[0]];
  let target = rng.range(minLen, maxLen);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    acc += d;
    cur.push(pts[i]);
    if (acc >= target && i < pts.length - 1) {
      out.push(cur);
      // Lite mellomrom mellom strøkene, som når hånden løftes
      const gap = rng.range(0.3, 1.2);
      let g = 0;
      while (i < pts.length - 1 && g < gap) {
        g += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        i++;
      }
      cur = [pts[i]];
      acc = 0;
      target = rng.range(minLen, maxLen);
    }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

/**
 * Parallelle skraveringslinjer i vinkel `angle` med avstand `spacing`, beholdt der test(x, y) er sann.
 * Returnerer rå linjestykker (før håndpreg).
 */
export function hatchRegion(bounds, angle, spacing, test, { sampleMm = 0.4, phase = 0, minRunMm = 0.8 } = {}) {
  const { x, y, w, h } = bounds;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const dir = [Math.cos(angle), Math.sin(angle)];
  const nrm = [-dir[1], dir[0]];
  const half = Math.hypot(w, h) / 2 + spacing;
  const runs = [];
  const steps = Math.ceil((half * 2) / sampleMm);
  for (let o = -half + (phase % spacing); o <= half; o += spacing) {
    const ox = cx + nrm[0] * o;
    const oy = cy + nrm[1] * o;
    let cur = null;
    for (let k = 0; k <= steps; k++) {
      const s = -half + k * sampleMm;
      const px = ox + dir[0] * s;
      const py = oy + dir[1] * s;
      const inside = px >= x && px <= x + w && py >= y && py <= y + h && test(px, py);
      if (inside) {
        if (!cur) cur = [];
        cur.push([px, py]);
      } else if (cur) {
        if (cur.length * sampleMm >= minRunMm) runs.push(cur);
        cur = null;
      }
    }
    if (cur && cur.length * sampleMm >= minRunMm) runs.push(cur);
  }
  return runs;
}

/**
 * Kryss-skravering i toneLevels nivåer: hvert nivå legger et nytt lag skravering med ny vinkel
 * og tettere linjeavstand der bildet er mørkt nok.
 */
export function crossHatch(bounds, dark, o, rng, noise) {
  const levels = Math.max(2, Math.round(o.toneLevels));
  const strokes = [];
  for (let k = 1; k < levels; k++) {
    const threshold = k / levels;
    const t = levels <= 2 ? 1 : (k - 1) / (levels - 2);
    const spacing = lerp(o.hatchSpacingMaxMm, o.hatchSpacingMinMm, t);
    const angle = ((o.primaryAngleDeg + (k - 1) * o.secondaryAngleOffsetDeg) * Math.PI) / 180;
    const runs = hatchRegion(bounds, angle, spacing, (x, y) => dark(x, y) > threshold, { phase: rng.range(0, spacing) });
    for (const run of runs)
      for (const s of splitIntoStrokes(run, o.strokeLengthMinMm, o.strokeLengthMaxMm, rng)) strokes.push(handStroke(s, o, rng, noise));
  }
  return strokes;
}

/**
 * Konturfølgende strøk: korte strømlinjer langs bildets isofoter (vinkelrett på gradienten),
 * blandet med en fast vinkel (followImageContours 0..1). Avstanden mellom strøk følger mørkheten.
 */
export function contourFlowStrokes(bounds, dark, gradient, o, rng, noise, progress) {
  const { x, y, w, h } = bounds;
  const minS = o.hatchSpacingMinMm;
  const maxS = o.hatchSpacingMaxMm;
  const hash = new SpatialHash(Math.max(minS, 0.5));
  const base = (o.primaryAngleDeg * Math.PI) / 180;
  const follow = o.followImageContours;
  const floor = o.minDarkness;
  const step = 0.5;

  const dirAt = (px, py, prev) => {
    const g = gradient(px, py);
    let a = base;
    if (follow > 0 && g.magnitude > 0.02) {
      let tang = g.angle + Math.PI / 2;
      // Isofoten har ingen fortegn: velg retningen nærmest forrige / grunnvinkelen
      const ref = prev ?? base;
      if (Math.cos(tang - ref) < 0) tang += Math.PI;
      // Bland vinkler via vektorer
      const wgt = follow * Math.min(1, g.magnitude * 4);
      const vx = Math.cos(ref) * (1 - wgt) + Math.cos(tang) * wgt;
      const vy = Math.sin(ref) * (1 - wgt) + Math.sin(tang) * wgt;
      a = Math.atan2(vy, vx);
    } else if (prev !== undefined) {
      a = Math.cos(base - prev) < 0 ? base + Math.PI : base;
    }
    return a;
  };
  const spacingAt = (d) => lerp(maxS, minS, Math.min(1, Math.max(0, (d - floor) / (1 - floor))));

  // Kandidatpunkter på et jittret rutenett, i tilfeldig rekkefølge
  const cand = [];
  const cs = minS;
  for (let yy = y; yy < y + h; yy += cs)
    for (let xx = x; xx < x + w; xx += cs) cand.push([xx + rng.random() * cs, yy + rng.random() * cs]);
  const order = rng.shuffle(cand.map((_, i) => i));

  const strokes = [];
  let id = 0;
  for (let n = 0; n < order.length; n++) {
    if ((n & 1023) === 0) progress?.(n / order.length);
    const [sx, sy] = cand[order[n]];
    const d0 = dark(sx, sy);
    if (d0 <= floor) continue;
    const sp = spacingAt(d0);
    if (hash.hasNear(sx, sy, sp)) continue;
    const myId = id++;
    const target = rng.range(o.strokeLengthMinMm, o.strokeLengthMaxMm) * lerp(0.6, 1, d0);
    const trace = (sign) => {
      const pts = [];
      let px = sx;
      let py = sy;
      let prev = sign > 0 ? undefined : undefined;
      let a0 = dirAt(px, py);
      if (sign < 0) a0 += Math.PI;
      prev = a0;
      let len = 0;
      while (len < target / 2) {
        const a = dirAt(px, py, prev);
        const nx = px + Math.cos(a) * step;
        const ny = py + Math.sin(a) * step;
        if (nx < x || nx > x + w || ny < y || ny > y + h) break;
        const d = dark(nx, ny);
        if (d <= floor) break;
        if (hash.hasNear(nx, ny, spacingAt(d) * 0.75, (e) => e.item !== myId)) break;
        pts.push([nx, ny]);
        px = nx;
        py = ny;
        prev = a;
        len += step;
      }
      return pts;
    };
    const fwd = trace(1);
    const back = trace(-1);
    const pl = back.reverse().concat([[sx, sy]], fwd);
    if (pl.length < 3) continue;
    for (const pt of pl) hash.insert(pt[0], pt[1], myId);
    strokes.push(handStroke(pl, { ...o, angleJitterDeg: o.angleJitterDeg * 0.3 }, rng, noise));
  }
  return strokes;
}

/**
 * Skribling: små sammenhengende kruseduller som vandrer gjennom mørke områder.
 * Bruker en blekkbuffer som lyses opp etter hvert, så tettheten følger tonen.
 */
export function scribbleStrokes(bounds, ink, o, rng, noise, progress) {
  const strokes = [];
  const maxScribbles = 4000;
  const floor = Math.max(0.05, o.minDarkness);
  const { x, y, w, h } = bounds;
  let misses = 0;
  for (let sIdx = 0; sIdx < maxScribbles && misses < 400; sIdx++) {
    // Finn et mørkt startpunkt
    let best = null;
    let bestD = floor;
    for (let k = 0; k < 24; k++) {
      const px = rng.range(x, x + w);
      const py = rng.range(y, y + h);
      const d = ink.sample(px, py);
      if (d > bestD) {
        bestD = d;
        best = [px, py];
      }
    }
    if (!best) {
      misses++;
      continue;
    }
    misses = 0;
    if ((sIdx & 63) === 0) progress?.(1 - ink.mean());
    let [px, py] = best;
    let heading = rng.range(0, TAU);
    let phase = rng.range(0, TAU);
    const pts = [[px, py]];
    const steps = Math.round(rng.range(o.strokeLengthMinMm, o.strokeLengthMaxMm) * 3);
    for (let k = 0; k < steps; k++) {
      const d = ink.sample(px, py);
      if (d < floor * 0.7) break;
      const r = lerp(o.hatchSpacingMaxMm, o.hatchSpacingMinMm, d) * 0.8;
      heading += noise.simplex2(px * 0.05, py * 0.05 + sIdx) * 0.25;
      phase += 0.9;
      // Sirkelbevegelse + langsom vandring = krusedull
      const nx = px + Math.cos(heading) * 0.35 + Math.cos(phase) * r * 0.45;
      const ny = py + Math.sin(heading) * 0.35 + Math.sin(phase) * r * 0.45;
      ink.lightenLine(px, py, nx, ny, 0.06 * (1 / Math.max(0.3, o.hatchSpacingMinMm)));
      px = nx;
      py = ny;
      pts.push([px, py]);
    }
    if (pts.length > 4) strokes.push(pts);
  }
  return strokes;
}

/**
 * Grådig lange linjer (subtraktiv skissing): rette strøk der de dekker mest mørkhet,
 * og mørkheten trekkes fra etter hvert strøk.
 */
export function greedyLongLines(bounds, ink, o, rng, progress) {
  const strokes = [];
  const maxStrokes = 6000;
  const floor = Math.max(0.05, o.minDarkness);
  const { x, y, w, h } = bounds;
  const amount = 0.12 / Math.max(0.3, o.hatchSpacingMinMm);
  const angles = 24;
  let pos = null;
  let fails = 0;
  for (let n = 0; n < maxStrokes && fails < 300; n++) {
    if (!pos || ink.sample(pos[0], pos[1]) < floor) {
      let best = null;
      let bestD = floor;
      for (let k = 0; k < 30; k++) {
        const px = rng.range(x, x + w);
        const py = rng.range(y, y + h);
        const d = ink.sample(px, py);
        if (d > bestD) {
          bestD = d;
          best = [px, py];
        }
      }
      if (!best) {
        fails++;
        continue;
      }
      pos = best;
    }
    let bestLine = null;
    let bestScore = floor;
    const base = rng.range(0, Math.PI);
    for (let k = 0; k < angles; k++) {
      const a = base + (k / angles) * TAU;
      const len = rng.range(o.strokeLengthMinMm, o.strokeLengthMaxMm);
      const ex = Math.max(x, Math.min(x + w, pos[0] + Math.cos(a) * len));
      const ey = Math.max(y, Math.min(y + h, pos[1] + Math.sin(a) * len));
      const sc = ink.lineScore(pos[0], pos[1], ex, ey);
      if (sc > bestScore) {
        bestScore = sc;
        bestLine = [ex, ey];
      }
    }
    if (!bestLine) {
      pos = null;
      fails++;
      continue;
    }
    fails = 0;
    ink.lightenLine(pos[0], pos[1], bestLine[0], bestLine[1], amount);
    strokes.push([pos.slice(), bestLine]);
    pos = bestLine;
    if ((n & 127) === 0) progress?.(n / maxStrokes);
  }
  return strokes;
}
