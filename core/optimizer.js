// core/optimizer.js
// Plotter-optimalisering: opprydding, deduplisering, linjesammenslåing,
// Nearest Neighbor sti-sortering og plott-statistikk. DOM-fri.

import { SpatialHash } from './spatialHash.js';
import { routeNetwork, improveOrder, bridgeGaps } from './penRoute.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function polylineLength(pl) {
  let len = 0;
  for (let i = 1; i < pl.length; i++) len += dist(pl[i - 1], pl[i]);
  return len;
}

/** Fjerner påfølgende like punkter og polylinjer kortere enn minLengthMm. */
export function cleanPolylines(polylines, minLengthMm = 0.01) {
  const out = [];
  for (const pl of polylines) {
    if (!pl || pl.length < 2) continue;
    const clean = [pl[0]];
    for (let i = 1; i < pl.length; i++) {
      const p = pl[i];
      if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
      if (dist(p, clean[clean.length - 1]) > 1e-4) clean.push(p);
    }
    if (clean.length >= 2 && polylineLength(clean) >= minLengthMm) out.push(clean);
  }
  return out;
}

/**
 * Fjerner duplikate linjestykker innenfor en toleranse, uavhengig av retning (A→B = B→A).
 * Arbeider på segmentnivå: polylinjer deles der et segment allerede er tegnet.
 */
export function dedupePolylines(polylines, toleranceMm = 0.05) {
  const tol = Math.max(1e-4, toleranceMm);
  const q = (v) => Math.round(v / tol);
  const seen = new Set();
  const segKey = (a, b) => {
    const ka = `${q(a[0])},${q(a[1])}`;
    const kb = `${q(b[0])},${q(b[1])}`;
    return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
  };
  const out = [];
  for (const pl of polylines) {
    let current = null;
    for (let i = 1; i < pl.length; i++) {
      const a = pl[i - 1];
      const b = pl[i];
      const k = segKey(a, b);
      if (seen.has(k) && dist(a, b) > tol) {
        if (current) out.push(current);
        current = null;
        continue;
      }
      seen.add(k);
      if (!current) current = [a];
      current.push(b);
    }
    if (current && current.length >= 2) out.push(current);
  }
  return out;
}

/**
 * Slår sammen polylinjer der et endepunkt ligger innenfor toleranse av et annet
 * (snur rekkefølgen ved behov). Reduserer antall penneløft.
 */
export function joinPolylines(polylines, toleranceMm = 0.1) {
  if (polylines.length < 2) return polylines.slice();
  const tol = Math.max(1e-4, toleranceMm);
  const hash = new SpatialHash(Math.max(tol * 4, 0.5));
  const lines = polylines.map((pl) => pl.slice());
  const alive = new Array(lines.length).fill(true);
  const entries = lines.map((pl, i) => ({
    start: hash.insert(pl[0][0], pl[0][1], { i, end: 0 }),
    end: hash.insert(pl[pl.length - 1][0], pl[pl.length - 1][1], { i, end: 1 }),
  }));

  const removeEntries = (i) => {
    hash.remove(entries[i].start);
    hash.remove(entries[i].end);
  };

  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!alive[i]) continue;
    alive[i] = false;
    removeEntries(i);
    let chain = lines[i];

    // Forleng i begge retninger så lenge vi finner en nabo
    for (let dir = 0; dir < 2; dir++) {
      for (;;) {
        const tip = dir === 0 ? chain[chain.length - 1] : chain[0];
        const hit = hash.nearest(tip[0], tip[1], tol, (e) => alive[e.item.i]);
        if (!hit) break;
        const j = hit.item.i;
        alive[j] = false;
        removeEntries(j);
        let other = lines[j];
        if (dir === 0) {
          // Vil at other starter ved tip
          if (hit.item.end === 1) other = other.slice().reverse();
          chain = chain.concat(other.slice(1));
        } else {
          // Vil at other slutter ved tip
          if (hit.item.end === 0) other = other.slice().reverse();
          chain = other.slice(0, -1).concat(chain);
        }
      }
    }
    out.push(chain);
  }
  return out;
}

/**
 * Nearest Neighbor-sortering: velger alltid nærmeste ubrukte polylinje
 * (start- eller sluttpunkt) og snur den hvis sluttpunktet er nærmest.
 */
export function sortPolylines(polylines, startPoint = [0, 0], allowReverse = true) {
  if (polylines.length < 2) return polylines.slice();
  const extent = estimateExtent(polylines);
  const hash = new SpatialHash(Math.max(1, extent / 64));
  const used = new Array(polylines.length).fill(false);
  const entries = polylines.map((pl, i) => [
    hash.insert(pl[0][0], pl[0][1], { i, end: 0 }),
    allowReverse ? hash.insert(pl[pl.length - 1][0], pl[pl.length - 1][1], { i, end: 1 }) : null,
  ]);
  const out = [];
  let pos = startPoint;
  for (let n = 0; n < polylines.length; n++) {
    const hit = hash.nearest(pos[0], pos[1], Infinity, (e) => !used[e.item.i]);
    if (!hit) break;
    const { i, end } = hit.item;
    used[i] = true;
    hash.remove(entries[i][0]);
    if (entries[i][1]) hash.remove(entries[i][1]);
    const pl = end === 1 ? polylines[i].slice().reverse() : polylines[i];
    out.push(pl);
    pos = pl[pl.length - 1];
  }
  // Sikkerhetsnett: ta med eventuelle linjer som ikke ble funnet
  polylines.forEach((pl, i) => {
    if (!used[i]) out.push(pl);
  });
  return out;
}

function estimateExtent(polylines) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pl of polylines) {
    for (const p of [pl[0], pl[pl.length - 1]]) {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
    }
  }
  return Math.max(maxX - minX, maxY - minY, 1);
}

/**
 * Kjører valgte optimaliseringer på alle lag.
 * opts: { enableDeduplication, dedupeToleranceMm, enableLineJoining, joinToleranceMm, enablePathSorting }
 */
export function optimizeLayers(layers, opts = {}) {
  let pos = [0, 0];
  const allowReverse = opts.allowReverse !== false;
  const mode = opts.penLiftMode || 'ends';
  return layers.map((layer) => {
    let pls = cleanPolylines(layer.polylines);
    // Lag der linjen med vilje går tilbake over seg selv (Sammenhengende skisse), skal ikke deles opp
    if (opts.enableDeduplication && !layer.keepRetrace) pls = dedupePolylines(pls, opts.dedupeToleranceMm ?? 0.05);
    // Fast strekretning: snu bitene etter at duplikatene er fjernet (de kan ha blitt delt opp)
    if (opts.strokeDir && opts.strokeDir !== 'any') pls = pls.map((pl) => orientPolyline(pl, opts.strokeDir));
    if (opts.enableLineJoining) {
      // Nettverk-ruting snur linjer, så den brukes bare når snuing er lov
      if (allowReverse && (mode === 'network' || mode === 'network-cross')) {
        pls = joinPolylines(pls, opts.joinToleranceMm ?? 0.1);
        pls = routeNetwork(pls, { toleranceMm: opts.joinToleranceMm ?? 0.1, crossings: mode === 'network-cross' });
      } else if (allowReverse) pls = joinPolylines(pls, opts.joinToleranceMm ?? 0.1);
      else pls = joinForward(pls, opts.joinToleranceMm ?? 0.1);
    }
    // Redwork: hvert sammenhengende nett tegnes i ett strøk, hver linje fram og tilbake
    if (opts.redwork && allowReverse) pls = redworkRoute(pls, Math.max(0.05, opts.joinToleranceMm ?? 0.1));
    if (opts.enablePathSorting) {
      pls = sortPolylines(pls, pos, allowReverse);
      if (allowReverse && opts.sortQuality === 'better') pls = improveOrder(pls, { start: pos });
    }
    // Færre noder: 'exact' fjerner bare punkter som ikke endrer formen synlig (0,01 mm), 'simplify' forenkler
    const nr = opts.nodeReduce ?? 'exact';
    if (nr === 'exact') pls = pls.map((pl) => reduceNodes(pl, 0.01));
    else if (nr === 'percent') pls = pls.map((pl) => reduceNodesPct(pl, opts.nodeReducePct ?? 30));
    else if (nr === 'simplify') pls = pls.map((pl) => reduceNodes(pl, Math.max(0.01, opts.nodeSimplifyMm ?? 0.5)));
    if ((opts.penDownGapMm ?? 0) > 0) pls = bridgeGaps(pls, opts.penDownGapMm);
    if (pls.length) pos = pls[pls.length - 1][pls[pls.length - 1].length - 1];
    return { ...layer, polylines: pls };
  });
}

/**
 * Færre noder med glidebryter (0–100 %). Toleransen vokser med prosenten, men små former får
 * en mindre toleranse (høyst 2 % av formens størrelse), så bokstaver, prikker og små løkker beholder formen.
 */
export function reduceNodesPct(pl, pct) {
  const f = Math.max(0, Math.min(100, pct)) / 100;
  const tol = 0.01 + f * f * 1.5;
  if (pl.length < 3 || f <= 0) return reduceNodes(pl, 0.01);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pl) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const size = Math.hypot(x1 - x0, y1 - y0);
  return reduceNodes(pl, Math.max(0.01, Math.min(tol, size * 0.02)));
}

/**
 * Redwork (som i Ink/Stitch): linjene i et sammenhengende nett blir én rute der hver linje går
 * to ganger, fram og tilbake. Med hver linje doblet har alle knutepunkter partall grad, så en slik
 * rute finnes alltid (dybde-først: gå ut langs en linje, ta alt bak den, kom tilbake samme vei).
 */
export function redworkRoute(polylines, tol = 0.1) {
  const pls = polylines.filter((pl) => pl && pl.length >= 2);
  if (!pls.length) return pls;
  const key = ([x, y]) => `${Math.round(x / tol)},${Math.round(y / tol)}`;
  const nodeOf = new Map();
  const node = (p) => {
    const k = key(p);
    if (!nodeOf.has(k)) nodeOf.set(k, nodeOf.size);
    return nodeOf.get(k);
  };
  const adj = [];
  const ends = pls.map((pl) => [node(pl[0]), node(pl[pl.length - 1])]);
  ends.forEach(([a, b], i) => {
    (adj[a] ||= []).push(i);
    (adj[b] ||= []).push(i);
  });
  const used = new Uint8Array(pls.length);
  const out = [];
  for (let s = 0; s < pls.length; s++) {
    if (used[s]) continue;
    const route = [];
    const push = (pts) => {
      for (const q of pts) {
        const last = route[route.length - 1];
        if (!last || Math.abs(last[0] - q[0]) > 1e-9 || Math.abs(last[1] - q[1]) > 1e-9) route.push(q);
      }
    };
    // Iterativ dybde-først fra startnoden til linje s
    const start = ends[s][0];
    const stack = [{ at: start, k: 0, back: null }];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const list = adj[top.at] || [];
      let next = -1;
      while (top.k < list.length) {
        const e = list[top.k++];
        if (!used[e]) { next = e; break; }
      }
      if (next < 0) {
        stack.pop();
        if (top.back) push(top.back);
        continue;
      }
      used[next] = 1;
      const [a, b] = ends[next];
      const fwd = a === top.at ? pls[next] : pls[next].slice().reverse();
      push(fwd);
      const far = a === top.at ? b : a;
      stack.push({ at: far, k: 0, back: fwd.slice().reverse() });
    }
    if (route.length >= 2) out.push(route);
  }
  return out;
}

/**
 * Fjerner punkter oppå hverandre og punkter som ligger nærmere enn tol fra linjen mellom naboene
 * (Ramer–Douglas–Peucker). Start og slutt beholdes alltid, også for lukkede linjer.
 */
export function reduceNodes(pl, tol) {
  if (pl.length < 3) return pl;
  const pts = [pl[0]];
  for (let i = 1; i < pl.length; i++) {
    const a = pts[pts.length - 1], b = pl[i];
    if (Math.abs(a[0] - b[0]) > 1e-6 || Math.abs(a[1] - b[1]) > 1e-6 || i === pl.length - 1) pts.push(b);
  }
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [i0, i1] = stack.pop();
    const [ax, ay] = pts[i0], [bx, by] = pts[i1];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let best = -1, bi = -1;
    for (let i = i0 + 1; i < i1; i++) {
      const [px, py] = pts[i];
      let d2;
      if (len2 < 1e-12) d2 = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      }
      if (d2 > best) { best = d2; bi = i; }
    }
    if (bi >= 0 && best > t2) {
      keep[bi] = 1;
      stack.push([i0, bi], [bi, i1]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

/** Slår sammen linjer bare når slutten av én møter starten av en annen (retningen beholdes). */
export function joinForward(polylines, toleranceMm = 0.1) {
  if (polylines.length < 2) return polylines.slice();
  const tol = Math.max(1e-4, toleranceMm);
  const hash = new SpatialHash(Math.max(tol * 4, 0.5));
  const alive = new Array(polylines.length).fill(true);
  const entries = polylines.map((pl, i) => hash.insert(pl[0][0], pl[0][1], { i }));
  const out = [];
  for (let i = 0; i < polylines.length; i++) {
    if (!alive[i]) continue;
    alive[i] = false;
    hash.remove(entries[i]);
    let chain = polylines[i].slice();
    for (;;) {
      const tip = chain[chain.length - 1];
      const hit = hash.nearest(tip[0], tip[1], tol, (e) => alive[e.item.i]);
      if (!hit) break;
      const j = hit.item.i;
      alive[j] = false;
      hash.remove(entries[j]);
      chain = chain.concat(polylines[j].slice(1));
    }
    out.push(chain);
  }
  return out;
}

/**
 * Beregner statistikk per lag og totalt. Hvert lag plottes separat og starter i origo (0,0),
 * slik iDraw/AxiDraw gjør når man plotter ett lag om gangen.
 */
export function computeStats(layers, plotSpeedMmPerSec = 50, travelSpeedMmPerSec = null) {
  const travelSpeed = travelSpeedMmPerSec ?? plotSpeedMmPerSec * 2;
  const total = { polylines: 0, points: 0, penLifts: 0, drawMm: 0, travelMm: 0, seconds: 0 };
  const perLayer = layers.map((layer) => {
    let drawMm = 0;
    let travelMm = 0;
    let points = 0;
    let pos = [0, 0];
    for (const pl of layer.polylines) {
      travelMm += dist(pos, pl[0]);
      drawMm += polylineLength(pl);
      points += pl.length;
      pos = pl[pl.length - 1];
    }
    if (layer.polylines.length) travelMm += dist(pos, [0, 0]);
    const s = {
      layerIndex: layer.layerIndex,
      polylines: layer.polylines.length,
      points,
      penLifts: layer.polylines.length,
      drawMm,
      travelMm,
      seconds: drawMm / plotSpeedMmPerSec + travelMm / travelSpeed + layer.polylines.length * 0.25,
    };
    total.polylines += s.polylines;
    total.points += s.points;
    total.penLifts += s.penLifts;
    total.drawMm += s.drawMm;
    total.travelMm += s.travelMm;
    total.seconds += s.seconds;
    return s;
  });
  return { total, perLayer };
}

/** Snur en åpen linje så den går i valgt retning (right, left, down, up, down-right). Lukkede linjer beholdes. */
export function orientPolyline(pl, dir) {
  const a = pl[0], z = pl[pl.length - 1];
  const dx = z[0] - a[0], dy = z[1] - a[1];
  let want = true;
  if (dir === 'down') want = dy >= 0;
  else if (dir === 'right') want = dx >= 0;
  else if (dir === 'down-right') want = dx + dy >= 0;
  else if (dir === 'up') want = dy <= 0;
  else if (dir === 'left') want = dx <= 0;
  return want ? pl : pl.slice().reverse();
}
