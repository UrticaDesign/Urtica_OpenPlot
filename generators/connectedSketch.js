// generators/connectedSketch.js
// Sammenhengende skisse (Urtica 25. des.): bildet deles i farger fra bildet, og hver farge blir ett lag
// der ALLE strekene henger sammen i én linje. Skissen er konturlinjer som følger formen innover i hver
// fargeklatt (ikke én rundtur som i TSP-kunst). Linjene i en klatt kobles med korte broer, og
// klattene i samme farge kobles med tråder som følger konturer eller gjemmes under mørkere farger.
// Der linjen må tilbake, går den over en strek som allerede finnes (som i redwork).
// Bare SVG, ingen stinginnstillinger. Trådene kan vurderes og endres på arket (verktøyet «🧵 Tråder»).

import { segmentImage, components, distanceInside } from '../core/paintSegment.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';
import { preciseLines } from '../core/preciseLines.js';
import { connectDetails } from '../core/connectDetails.js';

export const meta = {
  id: 'connectedSketch',
  name: 'Sammenhengende skisse',
  category: 'Bilde: sammenhengende skisse',
  usesImage: true,
  maxLayers: 12,
  starts: [
    { name: 'Rolig og enkel', params: {} },
    { name: 'Fine detaljer', params: { colorCount: 4, detailMm: 0.25, presmoothing: 0.8, cleanup: 1, minPatchMm2: 4, minSpacingMm: 0.7, maxSpacingMm: 2.6, wobbleMm: 0.08, smoothing: 1, toneFollow: 0.7, fineLines: 0.55, fineLineMm: 1.2 } },
    { name: 'Svært fine detaljer', params: { colorCount: 6, detailMm: 0.15, presmoothing: 0.6, cleanup: 1, minPatchMm2: 1, minSpacingMm: 0.45, maxSpacingMm: 1.8, wobbleMm: 0, smoothing: 1, toneFollow: 1, fineLines: 0.75, fineLineMm: 0.7 } },
  ],
  params: [
    { key: 'colorCount', label: 'Antall farger fra bildet (lag)', type: 'range', min: 1, max: 12, step: 1, default: 3, help: 'Hver farge blir ett lag med én sammenhengende linje. Fargen hentes fra bildet og kan byttes under pennefarger.' },
    { key: 'skipPaper', label: 'Lyseste farge er papiret (tegnes ikke)', type: 'checkbox', default: true },
    { key: 'whiteAreas', label: 'Hvite flater', type: 'select', options: ['open', 'calm'], labels: { open: 'Står åpne', calm: 'Får noen få rolige linjer' }, default: 'open', showIf: { skipPaper: true } },
    { key: 'detailMm', label: 'Detalj (fin ← → grov; mm per rute)', type: 'range', min: 0.12, max: 1.5, step: 0.01, default: 0.6 },
    { key: 'presmoothing', label: 'Utjevning av bildet (blur)', type: 'range', min: 0, max: 5, step: 0.1, default: 1.5 },
    { key: 'cleanup', label: 'Rydd bort små flekker (ruter)', type: 'range', min: 0, max: 5, step: 1, default: 2 },
    { key: 'minPatchMm2', label: 'Minste fargeklatt (mm²)', type: 'range', min: 0.2, max: 400, step: 0.2, default: 20, help: 'Mindre klatter slås sammen med naboen, så det blir færre tråder.' },

    { type: 'heading', label: 'Fine detaljer' },
    { key: 'fineLines', label: 'Fine streker fra bildet', type: 'range', min: 0, max: 1, step: 0.01, default: 0, help: 'Tar med øyne, hår, sprekker og mønster som fargeklattene ikke viser. Hver strek henger fast i laget med en kort bro, og linjen går tilbake over streken. 0 gir ingen.' },
    { key: 'fineLineMm', label: 'Korteste fine strek (mm)', type: 'range', min: 0.3, max: 10, step: 0.1, default: 1.2, showIf: { fineLines: (v) => v > 0 } },
    { key: 'fineReachMm', label: 'Lengste bro til en fin strek (mm)', type: 'range', min: 0.5, max: 15, step: 0.1, default: 3, showIf: { fineLines: (v) => v > 0 }, help: 'Streker som ligger lenger unna enn dette, tas ikke med.' },
    { key: 'toneFollow', label: 'Linjene følger lys og skygge i klatten', type: 'range', min: 0, max: 1, step: 0.01, default: 0, help: 'Linjene ligger tettere der motivet er mørkt og mer åpent der det er lyst, også innenfor samme farge.' },

    { type: 'heading', label: 'Linjene' },
    { key: 'minSpacingMm', label: 'Minste avstand mellom linjene, i mørke områder (mm)', type: 'range', min: 0.2, max: 6, step: 0.05, default: 1.0, help: 'Hindrer at linjene ligger for tett der bildet er mørkt.' },
    { key: 'maxSpacingMm', label: 'Største avstand mellom linjene, i lyse områder (mm)', type: 'range', min: 0.3, max: 15, step: 0.1, default: 4 },
    { key: 'lightBoostPct', label: 'Forsterk lyse områder automatisk (%)', type: 'range', min: 0, max: 100, step: 1, default: 50, help: 'Gir lyse farger tettere linjer, og sørger for at selv smale, lyse klatter får minst én linje rundt seg, så alt henger sammen.' },
    { key: 'outlineFirst', label: 'Ytterste linje følger kanten av klatten', type: 'checkbox', default: true, help: 'Av: første linje ligger en halv avstand inn fra kanten.' },
    { key: 'wobbleMm', label: 'Uro i linjene, som en håndtegnet skisse (mm)', type: 'range', min: 0, max: 1.5, step: 0.05, default: 0.25 },
    { key: 'smoothing', label: 'Glatte linjer', type: 'range', min: 0, max: 3, step: 1, default: 2 },

    { type: 'heading', label: 'Tråder mellom klattene' },
    { key: 'threadMode', label: 'Trådene går', type: 'select', options: ['contour', 'hidden', 'shortest'], labels: { contour: 'Langs konturene i motivet', hidden: 'Helst skjult under mørkere farger', shortest: 'Korteste vei (rett linje)' }, default: 'contour', help: 'Trykk «🧵 Tråder» på tegningen for å se trådene stiplet, og for å flytte, koble om eller fjerne dem.' },
    { key: 'threadEdits', label: 'Egne endringer av trådene', type: 'text', default: '', hidden: true },
  ],
};

export function generate({ boundsMm, params: p, imageSampler: img, rng, noise, progress }) {
  progress?.(0.02);
  // Høyst 3 millioner ruter, så store ark ikke tar for lang tid
  const res = Math.max(0.12, p.detailMm || 0.6, Math.sqrt((boundsMm.w * boundsMm.h) / 3e6));
  const nColors = Math.max(1, Math.min(12, Math.round(p.colorCount))) + (p.skipPaper ? 1 : 0);
  const seg = segmentImage(img, boundsMm, { resMm: res, colors: Math.max(2, nColors), blur: p.presmoothing, cleanup: p.cleanup, minAreaMm2: p.minPatchMm2, rng });
  progress?.(0.25);
  const { W, H, labels, centers } = seg;
  // Siste kolonne og rad kan ligge så vidt utenfor bildet og bli hvite; de følger naboen, ellers blir det en ramme
  if ((W - 0.5) * res > boundsMm.w) for (let i = W - 1; i < W * H; i += W) labels[i] = labels[i - 1];
  if ((H - 0.5) * res > boundsMm.h) for (let i = W * (H - 1); i < W * H; i++) labels[i] = labels[i - W];
  const edits = parseEdits(p.threadEdits);
  const minSp = Math.max(0.2, p.minSpacingMm);
  const maxSp = Math.max(minSp, p.maxSpacingMm);
  const boost = Math.max(0, Math.min(1, (p.lightBoostPct ?? 50) / 100));
  const wob = Math.max(0, p.wobbleMm || 0);
  const nz = noise?.simplex2 ? (x, y) => noise.simplex2(x, y) : (x, y) => Math.sin(x * 1.7 + y * 0.9) * Math.cos(y * 1.3 - x * 0.4);

  // Hvilke farger som tegnes: indeks 0 er lysest. «calm» tegner også papirfargen med få linjer.
  const first = p.skipPaper && p.whiteAreas !== 'calm' ? 1 : 0;
  const drawn = [];
  for (let k = first; k < centers.length; k++) drawn.push(k);
  const isDrawn = new Uint8Array(centers.length);
  for (const k of drawn) isDrawn[k] = 1;

  // Linjer som så vidt går utenfor tegneområdet, ville blitt klippet i biter
  const keep = (v, from, size) => Math.max(from + 0.01, Math.min(from + size - 0.01, v));
  const inside = ([x, y]) => [keep(x, boundsMm.x, boundsMm.w), keep(y, boundsMm.y, boundsMm.h)];
  const { comp, list } = components(labels, W, H);
  const cellArea = res * res;
  const layers = [];
  const extraLayers = [];
  const spacingFor = (L) => {
    const l = Math.max(0, Math.min(1, L));
    return (minSp + (maxSp - minSp) * Math.pow(l, 1.2)) * (1 - 0.5 * boost * l);
  };
  const follow = Math.max(0, Math.min(1, p.toneFollow || 0));
  const fine = fineLinesByLayer(img, boundsMm, p, seg, res, drawn);
  progress?.(0.3);

  drawn.forEach((k, di) => {
    const L = centers[k].lab[0] / 100;
    const paperCalm = p.skipPaper && k === 0;
    let s = spacingFor(L);
    if (paperCalm) s = maxSp * 2.5;
    s = Math.max(minSp, s);
    // Avstanden i hver rute: forskjellen fra fargens egen lyshet forsterkes, så detaljene synes
    const local = follow > 0 && !paperCalm
      ? (i) => Math.max(minSp, res * 1.5, s + follow * (spacingFor(L + (seg.lum[i] - L) * (1 + 1.5 * follow)) - s))
      : null;

    // Klattene i denne fargen
    const patches = [];
    for (const c of list) {
      if (c.label !== k) continue;
      const pat = patchInfo(c, comp, W, H, seg, res);
      if (pat.count * cellArea < Math.max(1, p.minPatchMm2 * 0.5)) continue;
      patches.push(pat);
    }
    if (!patches.length) return;
    // Linjene i hver klatt, som én lukket rute
    for (const pat of patches) {
      pat.route = patchRoute(pat, comp, W, seg, res, s, p, wob, nz, local);
    }
    const live = patches.filter((pt) => pt.route && pt.route.length > 1);
    if (!live.length) return;

    // Tråder mellom klattene: billigste vei i valgt modus, så et minste utspent tre
    let threads = live.length > 1 ? patchThreads(live, k, seg, comp, isDrawn, p.threadMode, res) : [];
    const layerId = k;
    const result = applyEdits(live, threads, edits.filter((e) => e.L === layerId));
    threads = result.threads;
    const groups = result.groups; // [{patches:[...], threads:[...], own:boolean}]
    const color = centers[k].hex;
    let paths = groups.map((g) => layerPath(g.patches, g.threads));
    if (fine[k]?.length) {
      const some = paths.map((_, i) => i).filter((i) => paths[i].length > 1);
      const joined = connectDetails(some.map((i) => paths[i]), fine[k], { reachMm: p.fineReachMm || 3, clearMm: Math.max(0.25, minSp * 0.45), minLengthMm: p.fineLineMm || 1 });
      paths = paths.map((pl, i) => (some.includes(i) ? joined.paths[some.indexOf(i)] : pl));
    }
    groups.forEach((g, gi) => {
      const path = paths[gi].map(inside);
      const entry = {
        name: gi === 0 ? `Farge ${k + 1}` : `Farge ${k + 1} (del ${gi + 1})`,
        color,
        keepRetrace: true,
        polylines: path.length > 1 ? [path] : [],
        threads: g.threads.map((t) => ({ id: t.id, L: layerId, a: t.ca, b: t.cb, path: t.path, lengthMm: Math.round(pathLength(t.path) * 10) / 10, edit: t.edit || '' })),
        patches: g.patches.map((pt) => ({ c: pt.centroid, areaMm2: Math.round(pt.count * cellArea), L: layerId })),
        droppedPatches: gi === 0 ? result.dropped.map((pt) => ({ c: pt.centroid, areaMm2: Math.round(pt.count * cellArea), L: layerId })) : [],
      };
      if (gi === 0) layers.push(entry);
      else extraLayers.push(entry);
    });
    progress?.(0.3 + (0.65 * (di + 1)) / drawn.length);
  });

  // Mørkeste farge plottes sist (ligger øverst og skjuler trådene til lysere farger)
  const all = [...layers, ...extraLayers].slice(0, 12);
  all.forEach((l, i) => (l.layerIndex = i));
  progress?.(1);
  return all;
}

/** Fine streker fra bildet, fordelt på fargene: hver strek hører til den mørkeste fargen den følger. */
function fineLinesByLayer(img, boundsMm, p, seg, res, drawn) {
  const out = [];
  if (!(p.fineLines > 0) || !drawn.length) return out;
  const { W, H, labels } = seg;
  const lines = preciseLines(img, boundsMm, {
    detailMm: Math.max(0.12, res * 0.8), sensitivity: p.fineLines, shadowLift: 0.5, colorEdges: 0.6, evenOut: 0.5,
    minLengthMm: p.fineLineMm || 1, mergeMm: Math.max(0.3, Math.min(0.6, p.minSpacingMm * 0.6)), joinMm: 0.8, smooth: 2, simplifyMm: 0.03,
  });
  const r = Math.max(1, Math.round(0.4 / res));
  for (const pl of lines) {
    const votes = new Map();
    const step = Math.max(1, Math.floor(pl.length / 24));
    for (let i = 0; i < pl.length; i += step) {
      const cx = Math.floor((pl[i][0] - seg.x0) / res), cy = Math.floor((pl[i][1] - seg.y0) / res);
      let k = -1;
      for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const x = cx + dx, y = cy + dy;
        if (x >= 0 && y >= 0 && x < W && y < H) k = Math.max(k, labels[y * W + x]);
      }
      votes.set(k, (votes.get(k) || 0) + 1);
    }
    let best = -1, bv = 0;
    for (const [k, v] of votes) if (v > bv) { bv = v; best = k; }
    const k = Math.max(best, drawn[0]); // på papiret: den lyseste fargen som tegnes
    (out[k] ||= []).push(pl);
  }
  return out;
}

/** Endringer fra arket: «L|ax,ay|bx,by|act|vx,vy|drop» skilt med «;». */
export function parseEdits(text) {
  const out = [];
  for (const part of String(text || '').split(';')) {
    const f = part.split('|');
    if (f.length < 4) continue;
    const pt = (s) => {
      const [x, y] = String(s || '').split(',').map(Number);
      return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
    };
    const e = { L: Number(f[0]), a: pt(f[1]), b: pt(f[2]), act: f[3], via: pt(f[4]), drop: f[5] || 'drop' };
    if (e.a && e.b && ['move', 'remove', 'relink', 'keep'].includes(e.act)) out.push(e);
  }
  return out;
}

/** Bygger én endring som tekst (brukes av verktøyet på arket). */
export function formatEdit({ L, a, b, act, via = null, drop = '' }) {
  const f = (q) => (q ? `${q[0].toFixed(1)},${q[1].toFixed(1)}` : '');
  return [L, f(a), f(b), act, f(via), drop].join('|');
}

function patchInfo(c, comp, W, H, seg, res) {
  // Avgrensning og tyngdepunkt
  let x0 = W, y0 = H, x1 = -1, y1 = -1, sx = 0, sy = 0;
  const stack = [c.start];
  const seen = new Set([c.start]);
  // Rutene finnes raskt fra startruta (komponenten er sammenhengende)
  const cells = [];
  while (stack.length) {
    const i = stack.pop();
    cells.push(i);
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    sx += x;
    sy += y;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (j >= 0 && comp[j] === c.id && !seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
    }
  }
  const n = cells.length;
  return {
    id: c.id,
    count: n,
    cells,
    bx: x0, by: y0, bw: x1 - x0 + 1, bh: y1 - y0 + 1,
    centroid: [seg.x0 + (sx / n + 0.5) * res, seg.y0 + (sy / n + 0.5) * res],
  };
}

/** Konturlinjer innover i klatten, koblet med broer til én lukket rute. */
function patchRoute(pat, comp, W, seg, res, s, p, wob, nz, local) {
  const pw = pat.bw + 2, ph = pat.bh + 2;
  const mask = new Uint8Array(pw * ph);
  for (const i of pat.cells) {
    const x = (i % W) - pat.bx + 1, y = ((i / W) | 0) - pat.by + 1;
    mask[y * pw + x] = 1;
  }
  // d måles i mm, eller i antall linjer innover når avstanden varierer med lyset (u = mm per enhet)
  let d, u = 1;
  if (local) {
    d = new Float32Array(pw * ph);
    for (const i of pat.cells) d[(((i / W) | 0) - pat.by + 1) * pw + (i % W) - pat.bx + 1] = res / local(i);
    d = weightedInside(d, pw, ph);
    u = s;
  } else {
    d = distanceInside(mask, pw, ph);
    for (let i = 0; i < d.length; i++) d[i] *= res;
  }
  let maxD = 0;
  for (let i = 0; i < d.length; i++) {
    if (d[i] > maxD) maxD = d[i];
  }
  const grid = { cols: pw, rows: ph, data: d, cellMm: res, x0: seg.x0 + (pat.bx - 1) * res, y0: seg.y0 + (pat.by - 1) * res };
  // Nivåene: ytterste nær kanten (eller en halv avstand inn), så én avstand mellom hver
  const edge = res / u; // én rute, i samme enhet som d
  const firstLevel = p.outlineFirst ? Math.min(edge * 0.6, maxD * 0.5) : Math.min((s / u) * 0.5, maxD * 0.6);
  const levels = [];
  for (let lv = Math.max(local ? 0 : edge * 0.5, firstLevel); lv < maxD - edge * 0.25; lv += s / u) levels.push(lv);
  if (!levels.length) levels.push(local ? maxD * 0.5 : Math.max(edge * 0.5, maxD * 0.5));
  const rings = [];
  levels.forEach((lv, li) => {
    for (let pl of isolines(grid, lv)) {
      if (pl.length < 4) continue;
      const closed = Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) < res * 0.5;
      if (!closed) pl = [...pl, pl[0]];
      pl = simplify(pl, res * 0.12);
      if (p.smoothing > 0) pl = chaikin(pl, Math.round(p.smoothing));
      if (wob > 0) pl = pl.map(([x, y]) => [x + wob * nz(x * 0.35, y * 0.35 + 11.3), y + wob * nz(x * 0.35 + 47.1, y * 0.35)]);
      // Siste punkt = første (lukket); ruten bruker punktene uten duplikatet
      const pts = pl.slice(0, -1);
      if (pts.length >= 3) rings.push({ level: li, pts });
    }
  });
  if (!rings.length) return null;
  // Hver ring kobles til nærmeste ring ett nivå utenfor (bro), røttene kobles til hverandre
  const byLevel = new Map();
  rings.forEach((r, i) => {
    r.i = i;
    r.kids = [];
    if (!byLevel.has(r.level)) byLevel.set(r.level, []);
    byLevel.get(r.level).push(r);
  });
  const roots = [];
  for (const r of rings) {
    let parentList = null;
    for (let lv = r.level - 1; lv >= 0 && !parentList; lv--) if (byLevel.get(lv)?.length) parentList = byLevel.get(lv);
    if (!parentList) {
      roots.push(r);
      continue;
    }
    const best = closestBetween(r.pts, parentList);
    if (!best || best.d > s * 3 + res * 4) roots.push(r);
    else best.ring.kids.push({ at: best.j, ring: r, childAt: best.i });
  }
  // Røttene i samme klatt: kjede fra den største
  roots.sort((a, b) => b.pts.length - a.pts.length);
  const top = roots[0];
  const linked = [top];
  for (let q = 1; q < roots.length; q++) {
    const best = closestBetween(roots[q].pts, linked);
    if (best) best.ring.kids.push({ at: best.j, ring: roots[q], childAt: best.i });
    linked.push(roots[q]);
  }
  const out = [];
  walkRing(top, 0, out);
  return out;
}

/** Antall linjer innover fra kanten når hver rute har sin egen avstand (cost = linjer per rute, 0 utenfor). */
export function weightedInside(cost, W, H) {
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = cost[i] ? 1e9 : 0;
  const D = Math.SQRT2;
  // Masken har alltid én tom rute rundt seg, så naboene finnes
  for (let round = 0; round < 12; round++) {
    let changed = false;
    const relax = (i, a, b, c, e) => {
      const w = cost[i];
      if (!w) return;
      const v = Math.min(d[a] + w, d[b] + w, d[c] + w * D, d[e] + w * D);
      if (v < d[i] - 1e-6) {
        if (d[i] - v > 0.01) changed = true;
        d[i] = v;
      }
    };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      relax(i, i - 1, i - W, i - W - 1, i - W + 1);
    }
    for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) {
      const i = y * W + x;
      relax(i, i + 1, i + W, i + W + 1, i + W - 1);
    }
    if (!changed) break;
  }
  return d;
}

/** Nærmeste punktpar mellom en ring og en liste ringer (punktene tynnes ut for fart). */
function closestBetween(pts, ringsList) {
  let best = null;
  const stepA = Math.max(1, Math.floor(pts.length / 160));
  for (const r of ringsList) {
    const stepB = Math.max(1, Math.floor(r.pts.length / 400));
    for (let i = 0; i < pts.length; i += stepA) {
      const [x, y] = pts[i];
      for (let j = 0; j < r.pts.length; j += stepB) {
        const dd = (r.pts[j][0] - x) ** 2 + (r.pts[j][1] - y) ** 2;
        if (!best || dd < best.d2) best = { d2: dd, i, j, ring: r };
      }
    }
  }
  if (best) best.d = Math.sqrt(best.d2);
  return best;
}

/** Går rundt ringen fra «start», tar en avstikker inn i hver barnering og tilbake over samme bro. */
function walkRing(ring, start, out) {
  const n = ring.pts.length;
  const at = new Map();
  for (const k of ring.kids) {
    if (!at.has(k.at)) at.set(k.at, []);
    at.get(k.at).push(k);
  }
  for (let t = 0; t <= n; t++) {
    const idx = (start + t) % n;
    const pt = ring.pts[idx];
    out.push(pt);
    if (t === n) break;
    const ks = at.get(idx);
    if (!ks) continue;
    for (const k of ks) {
      walkRing(k.ring, k.childAt, out);
      out.push(pt);
    }
  }
}

/** Tråder mellom klattene: Dijkstra fra alle klattene samtidig på et grovere rutenett, så et minste utspent tre. */
function patchThreads(patches, k, seg, comp, isDrawn, mode, res) {
  const { W, H, labels } = seg;
  const f = Math.max(1, Math.round(1 / res));
  const cw = Math.ceil(W / f), chh = Math.ceil(H / f);
  const n = cw * chh;
  const owner = new Int32Array(n).fill(-1);
  const pidx = new Map(patches.map((pt, i) => [pt.id, i]));
  const lab = new Int16Array(n);
  for (let cy = 0; cy < chh; cy++)
    for (let cx = 0; cx < cw; cx++) {
      const fx = Math.min(W - 1, cx * f + (f >> 1)), fy = Math.min(H - 1, cy * f + (f >> 1));
      const i = fy * W + fx;
      lab[cy * cw + cx] = labels[i];
      const pi = pidx.get(comp[i]);
      if (pi != null) owner[cy * cw + cx] = pi;
    }
  // Sørg for at hver klatt har minst én rute i det grove rutenettet
  patches.forEach((pt, pi) => {
    const i = pt.cells[pt.cells.length >> 1];
    const c = Math.min(chh - 1, Math.floor(((i / W) | 0) / f)) * cw + Math.min(cw - 1, Math.floor((i % W) / f));
    if (owner[c] < 0) owner[c] = pi;
  });
  // Bitte små klatter kan dele rute med en annen; de kobles rett til den som eier ruten
  const owns = new Uint8Array(patches.length);
  for (let c = 0; c < n; c++) if (owner[c] >= 0) owns[owner[c]] = 1;
  const tiny = [];
  patches.forEach((pt, pi) => {
    if (owns[pi]) return;
    const i = pt.cells[pt.cells.length >> 1];
    const c = Math.min(chh - 1, Math.floor(((i / W) | 0) / f)) * cw + Math.min(cw - 1, Math.floor((i % W) / f));
    tiny.push({ a: owner[c], b: pi, path: closestCells(patches[owner[c]], pt) });
  });
  const cost = new Float32Array(n);
  for (let c = 0; c < n; c++) {
    const x = c % cw, y = (c / cw) | 0;
    let w = 1;
    if (mode === 'contour') {
      const l = lab[c];
      const edge = (x > 0 && lab[c - 1] !== l) || (x < cw - 1 && lab[c + 1] !== l) || (y > 0 && lab[c - cw] !== l) || (y < chh - 1 && lab[c + cw] !== l);
      w = edge ? 0.3 : 1;
    } else if (mode === 'hidden') {
      w = lab[c] > k && isDrawn[lab[c]] ? 0.25 : lab[c] === k ? 0.8 : 1.6;
    }
    cost[c] = w;
  }
  const dist = new Float64Array(n).fill(Infinity);
  const src = new Int32Array(n).fill(-1);
  const prev = new Int32Array(n).fill(-1);
  const heap = new MinHeap();
  for (let c = 0; c < n; c++)
    if (owner[c] >= 0) {
      dist[c] = 0;
      src[c] = owner[c];
      heap.push(0, c);
    }
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.size) {
    const [dc, c] = heap.pop();
    if (dc > dist[c]) continue;
    const x = c % cw, y = (c / cw) | 0;
    for (const [dx, dy, m] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cw || ny >= chh) continue;
      const nc = ny * cw + nx;
      const nd = dc + m * 0.5 * (cost[c] + cost[nc]);
      if (nd < dist[nc]) {
        dist[nc] = nd;
        src[nc] = src[c];
        prev[nc] = c;
        heap.push(nd, nc);
      }
    }
  }
  // Kandidater: naboruter med ulik kilde
  const cand = new Map();
  for (let c = 0; c < n; c++) {
    const x = c % cw, y = (c / cw) | 0;
    for (const nc of [x < cw - 1 ? c + 1 : -1, y < chh - 1 ? c + cw : -1]) {
      if (nc < 0 || src[c] < 0 || src[nc] < 0 || src[c] === src[nc]) continue;
      const a = Math.min(src[c], src[nc]), b = Math.max(src[c], src[nc]);
      const key = a * 100000 + b;
      const w = dist[c] + dist[nc] + 0.5 * (cost[c] + cost[nc]);
      const old = cand.get(key);
      if (!old || w < old.w) cand.set(key, { a, b, w, u: src[c] === a ? c : nc, v: src[c] === a ? nc : c });
    }
  }
  // Kruskal
  const parent = patches.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const edges = [...cand.values()].sort((e1, e2) => e1.w - e2.w);
  const cellPt = (c) => [seg.x0 + ((c % cw) * f + f / 2) * res, seg.y0 + (((c / cw) | 0) * f + f / 2) * res];
  const trace = (c) => {
    const out = [];
    while (c >= 0) {
      out.push(c);
      c = prev[c];
    }
    return out;
  };
  const threads = tiny;
  for (const e of edges) {
    const ra = find(e.a), rb = find(e.b);
    if (ra === rb) continue;
    parent[ra] = rb;
    const cellsPath = [...trace(e.u).reverse(), ...trace(e.v)];
    let path = cellsPath.map(cellPt);
    if (mode === 'shortest' || path.length < 3) path = [path[0], path[path.length - 1]];
    else path = chaikin(simplify(path, f * res * 0.6), 2);
    threads.push({ a: e.a, b: e.b, path });
  }
  return threads;
}

/** Endringer fra brukeren: flytt, fjern (klatten tas ut eller blir eget lag) og koble om. */
function applyEdits(patches, threads, edits) {
  const near = (pt, q) => Math.hypot(pt.centroid[0] - q[0], pt.centroid[1] - q[1]);
  const patchAt = (q, tol = 12) => {
    let best = -1, bd = tol;
    patches.forEach((pt, i) => {
      const d = near(pt, q);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  threads.forEach((t, i) => {
    t.id = `${i}`;
    t.ca = patches[t.a].centroid;
    t.cb = patches[t.b].centroid;
  });
  const removed = [];
  for (const e of edits) {
    const ia = patchAt(e.a), ib = patchAt(e.b);
    if (ia < 0 || ib < 0) continue;
    const t = threads.find((x) => (x.a === ia && x.b === ib) || (x.a === ib && x.b === ia));
    if (!t) continue;
    if (e.act === 'move' && e.via) {
      t.path = [t.path[0], e.via, t.path[t.path.length - 1]];
      t.edit = 'move';
    } else if (e.act === 'remove' || e.act === 'relink') {
      removed.push({ t, e });
    } else if (e.act === 'keep') t.edit = 'keep';
  }
  // Største klatt er hovedklatten; delene som skilles fra den, tas ut eller blir egne lag
  const main = patches.reduce((bi, pt, i) => (pt.count > patches[bi].count ? i : bi), 0);
  // Koble om fjerner bare tråden når den nye koblingen lar seg lage (ellers står den som før)
  let live = threads.filter((t) => !removed.some((r) => r.t === t && r.e.act === 'remove'));
  const compOf = (ts) => {
    const par = patches.map((_, i) => i);
    const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
    for (const t of ts) par[find(t.a)] = find(t.b);
    return (i) => find(i);
  };
  // Koble om: den delen som ble skilt fra, kobles til klatten brukeren valgte
  for (const { t, e } of removed) {
    if (e.act !== 'relink' || !e.via) continue;
    const without = live.filter((x) => x !== t);
    const cf = compOf(without);
    const target = patchAt(e.via, 25);
    if (target < 0) continue;
    const side = cf(t.a) === cf(main) ? t.b : t.a;
    if (cf(side) === cf(target)) continue;
    const pa = patches[side], pb = patches[target];
    const [qa, qb] = closestCells(pa, pb);
    // Den nye tråden får samme kjennetegn (klattene i den opprinnelige tråden), så den kan tilbakestilles
    live = [...without, { id: `${t.id}r`, a: side, b: target, path: [qa, qb], ca: t.ca, cb: t.cb, edit: 'relink' }];
  }
  const cf = compOf(live);
  const mainRoot = cf(main);
  const groupsMap = new Map();
  patches.forEach((pt, i) => {
    const r = cf(i);
    if (!groupsMap.has(r)) groupsMap.set(r, []);
    groupsMap.get(r).push(i);
  });
  const dropped = [];
  const groups = [];
  const dropRoots = new Set();
  for (const { t, e } of removed) {
    if (e.act !== 'remove') continue;
    const side = cf(t.a) === mainRoot ? t.b : t.a;
    if (e.drop !== 'layer' && cf(side) !== mainRoot) dropRoots.add(cf(side));
  }
  const toGroup = (idxs) => {
    const set = new Set(idxs);
    const map = new Map(idxs.map((i, j) => [i, j]));
    return {
      patches: idxs.map((i) => patches[i]),
      threads: live.filter((t) => set.has(t.a) && set.has(t.b)).map((t) => ({ ...t, a: map.get(t.a), b: map.get(t.b) })),
    };
  };
  groups.push(toGroup(groupsMap.get(mainRoot)));
  for (const [r, idxs] of groupsMap) {
    if (r === mainRoot) continue;
    if (dropRoots.has(r)) dropped.push(...idxs.map((i) => patches[i]));
    else groups.push(toGroup(idxs));
  }
  return { threads: live, groups, dropped };
}

function closestCells(pa, pb) {
  // Kantpunkter (ringenes første punkt er nær kanten): bruker rutene til ruten tynnet ut
  const sa = pa.route || [pa.centroid], sb = pb.route || [pb.centroid];
  let best = null;
  const st1 = Math.max(1, Math.floor(sa.length / 300)), st2 = Math.max(1, Math.floor(sb.length / 300));
  for (let i = 0; i < sa.length; i += st1)
    for (let j = 0; j < sb.length; j += st2) {
      const d = (sa[i][0] - sb[j][0]) ** 2 + (sa[i][1] - sb[j][1]) ** 2;
      if (!best || d < best[0]) best = [d, sa[i], sb[j]];
    }
  return [best[1], best[2]];
}

/** Hele laget som én linje: rundt hovedklatten, med avstikkere langs trådene inn i de andre og tilbake. */
function layerPath(patches, threads) {
  if (!patches.length) return [];
  const adj = patches.map(() => []);
  threads.forEach((t) => {
    adj[t.a].push({ to: t.b, path: t.path });
    adj[t.b].push({ to: t.a, path: t.path.slice().reverse() });
  });
  const main = patches.reduce((bi, pt, i) => (pt.count > patches[bi].count ? i : bi), 0);
  const out = [];
  const visited = new Uint8Array(patches.length);
  const visit = (pi, entry) => {
    visited[pi] = 1;
    const route = patches[pi].route;
    const m = route.length - 1; // siste punkt = første (lukket vandring)
    const start = entry ? nearestIndex(route, entry, m) : 0;
    const rot = [];
    for (let t = 0; t <= m; t++) rot.push(route[(start + t) % m]);
    const ins = new Map();
    for (const e of adj[pi]) {
      if (visited[e.to]) continue;
      visited[e.to] = 1;
      const at = nearestIndex(rot, e.path[0], rot.length - 1);
      if (!ins.has(at)) ins.set(at, []);
      ins.get(at).push(e);
    }
    for (let t = 0; t < rot.length; t++) {
      out.push(rot[t]);
      const es = ins.get(t);
      if (!es) continue;
      for (const e of es) {
        for (const q of e.path) out.push(q);
        visited[e.to] = 0;
        visit(e.to, e.path[e.path.length - 1]);
        for (let q = e.path.length - 1; q >= 0; q--) out.push(e.path[q]);
        out.push(rot[t]);
      }
    }
  };
  visit(main, null);
  // Fjern punkter som ligger oppå hverandre
  const clean = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const a = clean[clean.length - 1], b = out[i];
    if (Math.abs(a[0] - b[0]) > 1e-4 || Math.abs(a[1] - b[1]) > 1e-4) clean.push(b);
  }
  return clean;
}

function nearestIndex(pts, q, limit = pts.length) {
  let bi = 0, bd = Infinity;
  for (let i = 0; i < limit; i++) {
    const d = (pts[i][0] - q[0]) ** 2 + (pts[i][1] - q[1]) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
}

export function pathLength(pl) {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
}

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length;
    k.push(key); v.push(val);
    while (i > 0) {
      const pi = (i - 1) >> 1;
      if (k[pi] <= key) break;
      k[i] = k[pi]; v[i] = v[pi];
      i = pi;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const top = [k[0], v[0]];
    const lk = k.pop(), lv = v.pop();
    if (k.length) {
      let i = 0;
      const n = k.length;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        let mk = lk;
        if (l < n && k[l] < mk) { m = l; mk = k[l]; }
        if (r < n && k[r] < mk) { m = r; mk = k[r]; }
        if (m === i) break;
        k[i] = k[m]; v[i] = v[m];
        i = m;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
}
