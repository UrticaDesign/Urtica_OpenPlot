// core/globalFill.js
// Den globale «Fyll»-seksjonen: fyller lukkede former i tegningen, formen fra Form-seksjonen
// eller hele tegneområdet med fyllmotoren. Vis bare design, bare fyll eller begge.

import { append } from './polyline.js';
import { createRng, hashSeed } from './prng.js';
import { createNoise } from './noise.js';
import { shapeRings } from './shapes.js';
import { joinPolylines } from './optimizer.js';
import { fillRings, insideRings, ringsBounds } from './fillEngine.js';
import { isolines } from './marchingSquares.js';
import { isKnotSource } from './knotFill.js';
import { ownRegion } from './ownFill.js';
import { clipToShape } from './shapes.js';
import { clipPolyline } from './clipper.js';

const LINE_PATTERNS = ['parallel', 'cross', 'wavy', 'zigzag'];

/** Rekkefølge for terskler, så nabolinjer får ulike terskler (1D ordnet dithering). */
function ditherOrder(n) {
  const rev = (i) => {
    let r = 0;
    let f = 0.5;
    for (let k = i + 1; k > 0; k >>= 1, f /= 2) if (k & 1) r += f;
    return r;
  };
  const idx = [...Array(n).keys()].sort((a, b) => rev(a) - rev(b));
  const order = new Array(n);
  idx.forEach((i, rank) => (order[i] = rank));
  return order;
}

/** Beholder bare de delene av streken der bildet er mørkere enn terskelen. */
function keepDark(pl, sampler, thr, gamma, out) {
  let cur = [];
  const dark = (x, y) => Math.pow(Math.max(0, Math.min(1, sampler.sampleDarkness(x, y))), gamma);
  const flush = () => {
    if (cur.length >= 2) out.push(cur);
    cur = [];
  };
  for (let i = 0; i < pl.length; i++) {
    const p = pl[i];
    if (i > 0) {
      const q = pl[i - 1];
      const L = Math.hypot(p[0] - q[0], p[1] - q[1]);
      const n = Math.min(400, Math.floor(L / 0.5));
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = q[0] + (p[0] - q[0]) * t;
        const y = q[1] + (p[1] - q[1]) * t;
        if (dark(x, y) > thr) cur.push([x, y]);
        else flush();
      }
    }
    if (dark(p[0], p[1]) > thr) cur.push(p);
    else flush();
  }
  flush();
  if (pl.length === 1 && dark(pl[0][0], pl[0][1]) > thr) out.push(pl);
}

/**
 * Skravering etter et bilde: mønsteret lages i flere sett (tonetrinn), og hvert sett tegnes bare der
 * bildet er mørkt nok. Mørke partier får alle settene, lyse partier ingen.
 */
export function imageToneFill(rings, opts, sampler, levels = 4, strength = 0.6, rng = null, noise = null) {
  const L = Math.max(2, Math.min(8, Math.round(levels)));
  const order = ditherOrder(L);
  const gamma = Math.max(0.3, 1.6 - strength * 1.4); // sterkere variasjon = mer av de mørke tonene
  const out = [];
  const thr = (rank) => (rank + 0.5) / L;
  if (LINE_PATTERNS.includes(opts.pattern || 'parallel')) {
    for (let k = 0; k < L; k++) {
      const lines = fillRings(rings, { ...opts, spacingMm: (opts.spacingMm ?? 1.5) * L, phase: k / L, spacingJitter: 0 }, rng, noise);
      for (const pl of lines) keepDark(pl, sampler, thr(order[k]), gamma, out);
    }
    return out;
  }
  const lines = fillRings(rings, opts, rng, noise);
  lines.forEach((pl, i) => {
    let rank;
    if (opts.pattern === 'concentric' || opts.pattern === 'spiral') rank = order[i % L];
    else {
      const m = pl[Math.floor(pl.length / 2)];
      const h = Math.sin(m[0] * 12.9898 + m[1] * 78.233) * 43758.5453;
      rank = Math.floor((h - Math.floor(h)) * L);
    }
    keepDark(pl, sampler, thr(rank), gamma, out);
  });
  return out;
}

const closedOf = (pl) => pl.length >= 4 && Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) < 0.05;

function signedArea(pl) {
  let a = 0;
  for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) a += (pl[j][0] + pl[i][0]) * (pl[j][1] - pl[i][1]);
  return a / 2;
}
const area = (pl) => Math.abs(signedArea(pl));

export function fillActive(g) {
  return g.fillShow && g.fillShow !== 'design';
}

/** Innstillinger for fyllmotoren ut fra de globale verdiene. */
export function fillOptions(g, extra = {}) {
  return {
    pattern: g.fillPattern || 'parallel',
    angleDeg: g.fillAngleDeg ?? 45,
    angleCount: g.fillAngleCount ?? 1,
    crossAngleDeg: g.fillCrossAngleDeg ?? 90,
    spacingMm: g.fillSpacingMm ?? 1.5,
    spacingJitter: g.fillSpacingJitter ?? 0,
    waveAmpMm: g.fillWaveAmpMm ?? 0.8,
    waveLenMm: g.fillWaveLenMm ?? 5,
    dotSizeMm: g.fillDotSizeMm ?? 0.4,
    insetMm: g.fillInsetMm ?? 0,
    tileMm: g.fillTileMm ?? 6,
    contourMax: g.fillContourMax ?? 0,
    ...extra,
  };
}

export function applyGlobalFill(input, g, b, seed = 1, colors = [], sampler = null) {
  // Hjelpelinjene fra keltiske knuter brukes bare her og blir aldri med i tegningen
  const guides = input.filter((l) => l.guide);
  const layers = guides.length ? input.filter((l) => !l.guide) : input;
  // Mønsterets egne felt er allerede fylt (av mønsteret selv eller applyOwnFill)
  if (!fillActive(g) || g.fillSource === 'own') return layers;
  const rng = createRng(hashSeed(seed, 8811));
  const noise = createNoise(hashSeed(seed, 8812));
  const source = g.fillSource || 'closed';
  const only = g.fillLayers && g.fillLayers !== 'all' && !isKnotSource(source) ? Number(g.fillLayers) - 1 : null;
  const fills = [];
  const holeFills = []; // rommene mellom båndene, når båndet og rommene får hvert sitt lag
  const split = source === 'bandholes' && g.fillLayer === 'own';
  // Hvilke områder som fylles
  const regions = []; // { rings, area, cx, cy }
  if (source === 'area') regions.push({ rings: [[[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]]], area: b.w * b.h, cx: b.x + b.w / 2, cy: b.y + b.h / 2 });
  else if (source === 'shape') {
    const rings = g.shapeType && g.shapeType !== 'none' ? shapeRings(g, b, seed, 0) : null;
    if (rings) regions.push({ rings, area: b.w * b.h, cx: b.x + b.w / 2, cy: b.y + b.h / 2 });
    else regions.push({ rings: [[[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]]], area: b.w * b.h, cx: b.x + b.w / 2, cy: b.y + b.h / 2 });
  } else if (isKnotSource(source)) {
    append(regions, knotRegions(guides, source, b, g));
  } else if (source === 'faces') {
    append(regions, faceRegions(layers, only, b, g));
  } else {
    const closed = [];
    for (const l of layers) {
      if (only !== null && l.layerIndex !== only) continue;
      for (const pl of joinPolylines(l.polylines.filter((p) => p && p.length >= 2), 0.05)) if (closedOf(pl)) closed.push(pl);
    }
    const minA = g.fillMinAreaMm2 ?? 4;
    let list = closed.map((pl) => {
      let cx = 0, cy = 0;
      for (const [x, y] of pl) {
        cx += x;
        cy += y;
      }
      return { rings: [pl], area: area(pl), cx: cx / pl.length, cy: cy / pl.length };
    }).filter((r) => r.area >= minA);
    if (g.fillHoles === 'evenodd' && list.length) list = [{ rings: list.map((r) => r.rings[0]), area: list.reduce((s, r) => s + r.area, 0), cx: b.x + b.w / 2, cy: b.y + b.h / 2, many: true }];
    append(regions, list);
  }
  if (!regions.length) return layers;
  // Hvilke av områdene: alle, annenhver, tilfeldig andel, største eller minste
  const chosen = chooseRegions(regions, g, rng);
  const rule = regionRules(regions, g, b, rng);
  let budget = 400000;
  chosen.forEach((r, i) => {
    if (budget <= 0) return;
    const { density, turn } = rule(r, i);
    const angleDeg = (g.fillAngleDeg ?? 45) + turn;
    const lines = regionFill(r.rings, fillOptions(g, { density, angleDeg }), g, sampler, rng, noise);
    budget -= lines.length;
    append(split && r.kind === 'holes' ? holeFills : fills, lines);
  });
  const show = g.fillShow;
  let out = layers;
  if (show === 'fill') {
    // Bare fyll: designet fjernes (på lagene som fylles)
    out = layers.map((l) => (only === null || l.layerIndex === only ? { ...l, polylines: [] } : l));
  }
  if (!fills.length && !holeFills.length) return out;
  if (g.fillLayer === 'own') {
    const res = [...out];
    const add = (name, polylines) => {
      if (!polylines.length) return;
      const idx = Math.min(11, res.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1);
      const same = res.findIndex((l) => l.layerIndex === idx);
      if (same >= 0) res[same] = { ...res[same], polylines: [...res[same].polylines, ...polylines] };
      else res.push({ layerIndex: idx, name, color: colors[idx % colors.length] || '#111111', polylines });
    };
    add(source === 'band' || split ? 'Fyll i båndet' : source === 'holes' ? 'Fyll mellom båndene' : 'Fyll', fills);
    add('Fyll mellom båndene', holeFills);
    return res;
  }
  const target = only ?? 0;
  const has = out.some((l) => l.layerIndex === target);
  if (!has) return [...out, { layerIndex: target, name: 'Fyll', color: colors[target % colors.length] || '#111111', polylines: fills }];
  return out.map((l) => (l.layerIndex === target ? { ...l, polylines: [...l.polylines, ...fills] } : l));
}

/** Hvilke av områdene som fylles: alle, annenhver, tilfeldig andel, største eller minste. */
function chooseRegions(regions, g, rng) {
  const which = g.fillWhich || 'all';
  const share = (g.fillSharePct ?? 50) / 100;
  if (which === 'alternate') return regions.filter((_, i) => i % 2 === 0);
  if (which === 'random') return regions.filter(() => rng.random() < share);
  if (which === 'largest' || which === 'smallest') {
    const sorted = [...regions].sort((p, q) => (which === 'largest' ? q.area - p.area : p.area - q.area));
    return sorted.slice(0, Math.max(1, Math.round(regions.length * share)));
  }
  return regions;
}

/** Tettheten og dreiningen til hvert område etter reglene i «Fyll og skravering». */
function regionRules(regions, g, b, rng) {
  let aMin = Infinity;
  let aMax = 0;
  for (const r of regions) {
    aMin = Math.min(aMin, r.area);
    aMax = Math.max(aMax, r.area);
  }
  aMin = aMin || 1;
  aMax = aMax || 1;
  const vary = g.fillDensityVariation || 'none';
  const steps = Math.max(2, Math.round(g.fillToneSteps ?? 4));
  const strength = g.fillDensityRange ?? 0.6; // hvor mye tettheten kan variere
  const angleMode = g.fillAngleMode || 'fixed';
  return (r, i) => {
    // Tetthet 0..1 etter valgt regel
    let t = 0.5;
    if (vary === 'random') t = rng.random();
    else if (vary === 'size') t = aMax > aMin ? Math.log(r.area / aMin) / Math.log(aMax / aMin) : 0.5;
    else if (vary === 'position') t = (r.cy - b.y) / b.h;
    else if (vary === 'center') t = 1 - Math.min(1, Math.hypot(r.cx - (b.x + b.w / 2), r.cy - (b.y + b.h / 2)) / (Math.hypot(b.w, b.h) / 2));
    else if (vary === 'steps') t = Math.floor(rng.random() * steps) / (steps - 1);
    const density = vary === 'none' ? 1 : Math.max(0.15, 1 + (t - 0.5) * 2 * strength);
    let turn = 0;
    if (angleMode === 'random') turn = rng.range(-180, 180);
    else if (angleMode === 'alternate') turn = (i % 2) * (g.fillAngleStepDeg ?? 90);
    else if (angleMode === 'jitter') turn = rng.range(-1, 1) * (g.fillAngleStepDeg ?? 15);
    return { density, turn };
  };
}

function regionFill(rings, opts, g, sampler, rng, noise) {
  if (g.fillDensityVariation === 'image' && sampler) return imageToneFill(rings, { ...opts, density: undefined }, sampler, Math.max(2, Math.round(g.fillToneSteps ?? 4)), g.fillDensityRange ?? 0.6, rng, noise);
  return fillRings(rings, opts, rng, noise);
}

/**
 * Mønsterets egne felt (fliser, ruter, figurer …) når noe i «Fyll og skravering» er endret: feltene
 * kommer som hjelpelinjer fra mønsteret (se core/ownFill.js) og fylles her, i laget mønsteret har valgt.
 */
export function applyOwnFill(input, g, b, seed = 1, colors = [], sampler = null) {
  const layers = input.filter((l) => l.guide !== 'own');
  const guides = input.filter((l) => l.guide === 'own');
  // Bare fyll: designet fjernes, og fyllet står igjen
  const out = layers.map((l) => ({ ...l, polylines: g.fillShow === 'fill' && !l.guide ? [] : [...l.polylines] }));
  const rng = createRng(hashSeed(seed, 8811));
  const noise = createNoise(hashSeed(seed, 8812));
  const put = (region, lines) => {
    let res = lines;
    if (!region.fixed && region.post) res = region.post(res);
    for (const c of region.covers) if (res.length) res = clipToShape(res, [c], 'outside');
    let to = out.find((l) => !l.guide && l.layerIndex === region.target.layerIndex);
    if (!to) out.push((to = { ...region.target, color: region.target.color || colors[region.target.layerIndex % colors.length] || '#111111', polylines: [] }));
    for (const pl of res) for (const piece of clipPolyline(pl, b)) to.polylines.push(piece);
  };
  const regions = [];
  let last = null;
  for (const guide of guides) {
    const r = ownRegion(guide, g);
    if (r.fixed) { put(r, r.lines); continue; }
    if (!r.rings.length) continue;
    const q = ringsBounds(r.rings);
    const full = { ...r, area: Math.max(1e-6, Math.abs(r.rings.reduce((s, ring) => s + signedArea(ring), 0))), cx: q.x + q.w / 2, cy: q.y + q.h / 2, more: [] };
    if (r.follow && last) last.more.push(full);
    else regions.push((last = full));
  }
  const rule = regionRules(regions, g, b, rng);
  let budget = 400000;
  chooseRegions(regions, g, rng).forEach((r, i) => {
    if (budget <= 0) return;
    const { density, turn } = rule(r, i);
    for (const part of [r, ...r.more]) {
      const o = part.options;
      const lines = part.special ? part.lines : regionFill(part.rings, { ...o, density, angleDeg: o.angleDeg + turn }, g, sampler, rng, noise);
      budget -= lines.length;
      put(part, lines);
    }
  });
  return out.filter((l) => l.guide || l.polylines.length || layers.some((q) => q.layerIndex === l.layerIndex)).sort((p, q) => (p.guide ? 1 : 0) - (q.guide ? 1 : 0) || p.layerIndex - q.layerIndex);
}

/**
 * Rommene i keltiske knuter, funnet fra kantlinjene til båndene. Et rom som har midtlinjen til et bånd
 * inni seg, er en del av båndet. Resten er rommene mellom båndene.
 */
function knotRegions(guides, source, b, g) {
  const out = [];
  const spacing = Math.max(0.2, g.fillSpacingMm ?? 0.8);
  for (const group of new Set(guides.map((l) => l.group))) {
    const edges = guides.filter((l) => l.group === group && l.guide === 'edges');
    const mid = guides.filter((l) => l.group === group && l.guide === 'mid').flatMap((l) => l.polylines.flat());
    const rooms = faceRegions(edges, null, b, {
      fillFaceResolutionMm: Math.max(0.15, Math.min(0.35, spacing / 2)),
      fillMinAreaMm2: Math.max(0.5, spacing * spacing),
      fillBackground: false,
    });
    for (const r of rooms) {
      const q = ringsBounds(r.rings);
      const inBand = mid.some(([x, y]) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h && insideRings(r.rings, x, y));
      const kind = inBand ? 'band' : 'holes';
      // Rommet rundt hele knuten (som når ut til kanten av tegneområdet) er ikke et rom mellom båndene
      if (kind === 'holes' && r.touches) continue;
      if (source === 'bandholes' || source === kind) out.push({ ...r, kind });
    }
  }
  return out;
}

/**
 * Rommene mellom strekene: strekene tegnes inn i et rutenett, og hvert sammenhengende tomt
 * område blir en form. Virker for alle tegninger, også der cellene består av løse streker.
 */
export function faceRegions(layers, only, b, g) {
  const lines = [];
  for (const l of layers) if (only === null || l.layerIndex === only) for (const pl of l.polylines) if (pl && pl.length >= 2) lines.push(pl);
  if (!lines.length) return [];
  let cell = Math.max(0.2, g.fillFaceResolutionMm ?? 0.35);
  while ((b.w / cell) * (b.h / cell) > 2.2e6) cell *= 1.25;
  const W = Math.ceil(b.w / cell) + 2;
  const H = Math.ceil(b.h / cell) + 2;
  const x0 = b.x - cell;
  const y0 = b.y - cell;
  const wall = new Uint8Array(W * H);
  const mark = (x, y) => {
    const i = Math.floor((x - x0) / cell);
    const j = Math.floor((y - y0) / cell);
    if (i >= 0 && j >= 0 && i < W && j < H) wall[j * W + i] = 1;
  };
  for (const pl of lines)
    for (let k = 1; k < pl.length; k++) {
      const [ax, ay] = pl[k - 1];
      const [bx, by] = pl[k];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (cell * 0.5)));
      for (let t = 0; t <= n; t++) mark(ax + ((bx - ax) * t) / n, ay + ((by - ay) * t) / n);
    }
  // Små åpninger i strekene (f.eks. luften ved under-kryssene i keltiske knuter) lukkes, så rommene
  // ikke lekker ut i hverandre. Veggene gjøres tykkere for merkingen, og rommene vokser tilbake etterpå.
  let gapMm = Math.max(0, g.fillCloseGapsMm ?? 0);
  for (const l of layers) if ((only === null || l.layerIndex === only) && l.fillGapMm) gapMm = Math.max(gapMm, l.fillGapMm);
  const grow = Math.min(12, Math.ceil(gapMm / 2 / cell));
  const thin = grow > 0 ? wall.slice() : null;
  if (grow > 0) {
    const R2 = grow * grow;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        if (!thin[j * W + i]) continue;
        for (let dj = -grow; dj <= grow; dj++)
          for (let di = -grow; di <= grow; di++) {
            if (di * di + dj * dj > R2) continue;
            const ii = i + di, jj = j + dj;
            if (ii >= 0 && jj >= 0 && ii < W && jj < H) wall[jj * W + ii] = 1;
          }
      }
  }
  // Kanten av tegneområdet er også en vegg
  for (let i = 0; i < W; i++) wall[i] = wall[(H - 1) * W + i] = 1;
  for (let j = 0; j < H; j++) wall[j * W] = wall[j * W + W - 1] = 1;
  // Merk sammenhengende tomme områder (4-naboskap)
  const label = new Int32Array(W * H).fill(-1);
  const faces = [];
  const stack = new Int32Array(W * H);
  for (let start = 0; start < W * H; start++) {
    if (wall[start] || label[start] >= 0) continue;
    const id = faces.length;
    let sp = 0;
    stack[sp++] = start;
    label[start] = id;
    let n = 0, i0 = W, i1 = 0, j0 = H, j1 = 0, touches = false;
    while (sp) {
      const c = stack[--sp];
      n++;
      const i = c % W;
      const j = (c / W) | 0;
      if (i < i0) i0 = i;
      if (i > i1) i1 = i;
      if (j < j0) j0 = j;
      if (j > j1) j1 = j;
      if (i <= 1 || j <= 1 || i >= W - 2 || j >= H - 2) touches = true;
      for (const d of [c - 1, c + 1, c - W, c + W]) {
        if (!wall[d] && label[d] < 0) {
          label[d] = id;
          stack[sp++] = d;
        }
      }
    }
    faces.push({ id, n, i0, i1, j0, j1, touches });
  }
  // Rommene vokser tilbake inn i de fortykkede veggene (men aldri inn i selve strekene)
  if (grow > 0) {
    let front = [];
    for (let c = 0; c < W * H; c++) if (label[c] >= 0) front.push(c);
    for (let step = 0; step < grow && front.length; step++) {
      const next = [];
      for (const c of front) {
        const i = c % W;
        for (const d of [i > 0 ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) {
          if (d < 0 || d >= W * H || thin[d] || label[d] >= 0) continue;
          label[d] = label[c];
          faces[label[c]].n++;
          next.push(d);
        }
      }
      front = next;
    }
  }
  const total = (W - 2) * (H - 2);
  const minCells = Math.max(4, (g.fillMinAreaMm2 ?? 4) / (cell * cell));
  // Bakgrunnen (det store rommet rundt alt) tas bare med når brukeren vil
  let bgId = -1;
  if (!g.fillBackground) {
    let best = null;
    for (const f of faces) if (f.touches && (!best || f.n > best.n)) best = f;
    if (best && best.n > total * 0.25) bgId = best.id;
  }
  const out = [];
  for (const f of faces) {
    if (f.n < minCells || f.id === bgId) continue;
    // Konturen rundt området, fra en utskåret maske
    const cw = f.i1 - f.i0 + 1;
    const ch = f.j1 - f.j0 + 1;
    const data = new Float32Array(cw * ch);
    for (let j = 0; j < ch; j++)
      for (let i = 0; i < cw; i++) data[j * cw + i] = label[(f.j0 + j) * W + f.i0 + i] === f.id ? 1 : 0;
    const grid = { cols: cw, rows: ch, data, cellMm: cell, x0: x0 + f.i0 * cell, y0: y0 + f.j0 * cell };
    // Utvid litt mot strekene (halv celle), så fyllet går helt inntil
    const rings = isolines(grid, 0.5, { padValue: 0 }).filter((r) => r.length >= 4);
    if (!rings.length) continue;
    const cx = x0 + ((f.i0 + f.i1) / 2 + 0.5) * cell;
    const cy = y0 + ((f.j0 + f.j1) / 2 + 0.5) * cell;
    out.push({ rings, area: f.n * cell * cell, cx, cy, touches: f.touches });
  }
  return out;
}
