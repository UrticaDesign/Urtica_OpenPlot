// core/centerline.js
// Midtlinje-vektorisering for bilder som allerede består av streker (strektegninger, logoer,
// skisser). Fokus på nøyaktige kontaktpunkter:
//   1. Binærkart av strekene (terskel/Otsu), fjern flekker, tett små hull i streken
//   2. Avstandstransform (strekbredde) + Zhang-Suen-tynning til skjelett
//   3. Skjelettet bygges om til en graf: noder = endepunkter og kryss, kanter = streker mellom dem
//   4. Fjerner «sporer» (korte grener som tynningen lager)
//   5. Kryss og T-punkter flyttes til det faktiske skjæringspunktet til de innkommende strekene
//   6. Hjørner som tynningen har rundet av, gjenopprettes som skarpe hjørner
//   7. Små glipper mellom strekender lukkes
// DOM-fri.

import { hysteresisThreshold } from './lineInk.js';
import { thin } from './edgeTrace.js';
import { simplify, chaikin } from './polyline.js';

const N8 = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

/** Otsu-terskel på verdier i [0, 1]. */
export function otsu(data) {
  const bins = 256;
  const hist = new Float64Array(bins);
  for (let i = 0; i < data.length; i++) hist[Math.min(bins - 1, Math.max(0, Math.floor(data[i] * (bins - 1))))]++;
  const total = data.length;
  let sumAll = 0;
  for (let i = 0; i < bins; i++) sumAll += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let bestT = 0.5;
  for (let t = 0; t < bins; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      bestT = (t + 0.5) / (bins - 1);
    }
  }
  return bestT;
}

/** Fjerner sammenhengende komponenter med `value` som er mindre enn minCells. */
function removeSmallComponents(bin, W, H, value, minCells) {
  if (minCells <= 0) return;
  const seen = new Uint8Array(W * H);
  const stack = [];
  const comp = [];
  for (let i = 0; i < bin.length; i++) {
    if (seen[i] || bin[i] !== value) continue;
    comp.length = 0;
    stack.push(i);
    seen[i] = 1;
    let touchesBorder = false;
    while (stack.length) {
      const c = stack.pop();
      comp.push(c);
      const x = c % W;
      const y = (c - x) / W;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) touchesBorder = true;
      // 4-naboskap for hull (bakgrunn), 8 for streker
      const nbs = value === 0 ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : N8;
      for (const [dx, dy] of nbs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (!seen[n] && bin[n] === value) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    // Bakgrunn som berører kanten er ikke et hull
    if (comp.length < minCells && !(value === 0 && touchesBorder)) for (const c of comp) bin[c] = 1 - value;
  }
}

/** Chamfer-avstandstransform (3-4): avstand i celler fra hver strekcelle til nærmeste bakgrunn. */
function distanceTransform(bin, W, H) {
  const INF = 1e9;
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = bin[i] ? INF : 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 3);
      if (y > 0) v = Math.min(v, d[i - W] + 3);
      if (x > 0 && y > 0) v = Math.min(v, d[i - W - 1] + 4);
      if (x < W - 1 && y > 0) v = Math.min(v, d[i - W + 1] + 4);
      d[i] = v;
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!d[i]) continue;
      let v = d[i];
      if (x < W - 1) v = Math.min(v, d[i + 1] + 3);
      if (y < H - 1) v = Math.min(v, d[i + W] + 3);
      if (x < W - 1 && y < H - 1) v = Math.min(v, d[i + W + 1] + 4);
      if (x > 0 && y < H - 1) v = Math.min(v, d[i + W - 1] + 4);
      d[i] = v;
    }
  for (let i = 0; i < d.length; i++) d[i] /= 3;
  return d;
}

/** Bygger graf av skjelettet. Returnerer { nodes: [{x,y,edges:[]}], edges: [{a,b,pts:[[x,y]...]}] } i celle-koordinater. */
function buildGraph(skel, W, H) {
  const isOn = (x, y) => x >= 0 && y >= 0 && x < W && y < H && skel[y * W + x] === 1;
  const deg = (x, y) => {
    let c = 0;
    for (const [dx, dy] of N8) if (isOn(x + dx, y + dy)) c++;
    return c;
  };
  // Nodepiksler: grad != 2
  const nodeOf = new Int32Array(W * H).fill(-1);
  const isNodePx = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (isOn(x, y) && deg(x, y) !== 2) isNodePx[y * W + x] = 1;

  // Slå sammen nabo-nodepiksler til én node (krysset kan være flere piksler)
  const nodes = [];
  for (let i = 0; i < isNodePx.length; i++) {
    if (!isNodePx[i] || nodeOf[i] >= 0) continue;
    const id = nodes.length;
    const stack = [i];
    nodeOf[i] = id;
    let sx = 0;
    let sy = 0;
    let n = 0;
    const pixels = [];
    while (stack.length) {
      const c = stack.pop();
      const x = c % W;
      const y = (c - x) / W;
      sx += x;
      sy += y;
      n++;
      pixels.push(c);
      for (const [dx, dy] of N8) {
        const nx = x + dx;
        const ny = y + dy;
        if (!isOn(nx, ny)) continue;
        const k = ny * W + nx;
        if (isNodePx[k] && nodeOf[k] < 0) {
          nodeOf[k] = id;
          stack.push(k);
        }
      }
    }
    nodes.push({ x: sx / n, y: sy / n, edges: [], pixels });
  }

  const visited = new Uint8Array(W * H);
  const edges = [];
  // Kanter som starter i en node
  for (const node of nodes) {
    const nid = nodes.indexOf(node);
    for (const c of node.pixels) {
      const x0 = c % W;
      const y0 = (c - x0) / W;
      for (const [dx, dy] of N8) {
        let x = x0 + dx;
        let y = y0 + dy;
        if (!isOn(x, y)) continue;
        let k = y * W + x;
        if (isNodePx[k]) {
          // To ulike noder som ligger inntil hverandre: kort kant
          if (nodeOf[k] !== nid && nid < nodeOf[k] && !edges.some((e) => (e.a === nid && e.b === nodeOf[k]) || (e.b === nid && e.a === nodeOf[k]))) {
            edges.push({ a: nid, b: nodeOf[k], pts: [] });
          }
          continue;
        }
        if (visited[k]) continue;
        const pts = [];
        let px = x0;
        let py = y0;
        let end = -1;
        for (;;) {
          visited[k] = 1;
          pts.push([x, y]);
          let next = null;
          for (const [ex, ey] of N8) {
            const nx = x + ex;
            const ny = y + ey;
            if (!isOn(nx, ny) || (nx === px && ny === py)) continue;
            const nk = ny * W + nx;
            if (isNodePx[nk]) {
              if (!(nodeOf[nk] === nid && pts.length < 2)) {
                end = nodeOf[nk];
                next = null;
                break;
              }
              continue;
            }
            if (!visited[nk]) {
              next = [nx, ny];
              break;
            }
          }
          if (end >= 0 || !next) break;
          px = x;
          py = y;
          [x, y] = next;
          k = y * W + x;
        }
        edges.push({ a: nid, b: end, pts });
      }
    }
  }
  // Rene løkker uten noder (f.eks. en sirkel)
  for (let i = 0; i < skel.length; i++) {
    if (!skel[i] || visited[i] || isNodePx[i]) continue;
    const x0 = i % W;
    const y0 = (i - x0) / W;
    const pts = [[x0, y0]];
    visited[i] = 1;
    let x = x0;
    let y = y0;
    for (;;) {
      let moved = false;
      for (const [dx, dy] of N8) {
        const nx = x + dx;
        const ny = y + dy;
        if (isOn(nx, ny) && !visited[ny * W + nx]) {
          visited[ny * W + nx] = 1;
          pts.push([nx, ny]);
          x = nx;
          y = ny;
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }
    pts.push([x0, y0]);
    edges.push({ a: -1, b: -1, pts, loop: true });
  }
  edges.forEach((e, ei) => {
    if (e.a >= 0) nodes[e.a].edges.push(ei);
    if (e.b >= 0 && e.b !== e.a) nodes[e.b].edges.push(ei);
    else if (e.b >= 0) nodes[e.b].edges.push(ei);
  });
  return { nodes, edges };
}

const edgeLen = (pts) => {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return l;
};

/** Full polylinje for en kant: node a -> piksler -> node b. */
function edgePolyline(e, nodes) {
  const out = [];
  if (e.a >= 0) out.push([nodes[e.a].x, nodes[e.a].y]);
  for (const p of e.pts) out.push(p);
  if (e.b >= 0) out.push([nodes[e.b].x, nodes[e.b].y]);
  return out;
}

/** Minste kvadraters skjæringspunkt for linjer (punkt p, retning d). */
function intersectLines(lines) {
  let a11 = 0;
  let a12 = 0;
  let a22 = 0;
  let b1 = 0;
  let b2 = 0;
  for (const { p, d } of lines) {
    // Projeksjon vinkelrett på d: I - d d^T
    const m11 = 1 - d[0] * d[0];
    const m12 = -d[0] * d[1];
    const m22 = 1 - d[1] * d[1];
    a11 += m11;
    a12 += m12;
    a22 += m22;
    b1 += m11 * p[0] + m12 * p[1];
    b2 += m12 * p[0] + m22 * p[1];
  }
  const det = a11 * a22 - a12 * a12;
  if (Math.abs(det) < 1e-6) return null;
  return [(a22 * b1 - a12 * b2) / det, (a11 * b2 - a12 * b1) / det];
}

/** Punkt og retning (mot noden) for en kant sett fra én av nodene, målt utenfor radius r. */
function approachLine(poly, fromStart, r) {
  const pts = fromStart ? poly : poly.slice().reverse();
  const n0 = pts[0];
  // Total buelengde: aldri kutt mer enn en tredjedel av en strek
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (total < r * 3) return null;
  let iFar = -1;
  let along = 0;
  for (let i = 1; i < pts.length; i++) {
    along += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (along >= r) {
      iFar = i;
      break;
    }
  }
  if (iFar < 0) return null;
  // Biten som kuttes må gå omtrent rett ut fra noden (ellers er det en kurve, ikke et kryss)
  if (Math.hypot(pts[iFar][0] - n0[0], pts[iFar][1] - n0[1]) < along * 0.8) return null;
  // Retning estimert over et stykke videre ut fra noden
  let jFar = iFar;
  for (let j = iFar; j < pts.length; j++) {
    jFar = j;
    if (Math.hypot(pts[j][0] - pts[iFar][0], pts[j][1] - pts[iFar][1]) >= r * 1.5) break;
  }
  const p = pts[iFar];
  const q = pts[jFar];
  let arc = 0;
  for (let j = iFar + 1; j <= jFar; j++) arc += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
  if (arc > 0 && Math.hypot(q[0] - p[0], q[1] - p[1]) < arc * 0.85) return null;
  let dx = p[0] - q[0];
  let dy = p[1] - q[1];
  const l = Math.hypot(dx, dy);
  if (l < 1e-6) return null;
  return { p, d: [dx / l, dy / l], idx: iFar };
}

/** Gjenoppretter skarpe hjørner: korte avfasinger mellom to knekker erstattes av skjæringspunktet. */
function sharpenCorners(pl, maxChamfer, minTurnDeg) {
  if (pl.length < 4) return pl;
  const minTurn = (minTurnDeg * Math.PI) / 180;
  const turn = (a, b, c) => {
    const a1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const a2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  };
  let pts = pl.slice();
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 3) {
    changed = false;
    for (let i = 1; i < pts.length - 2; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const c = pts[i + 1];
      const d = pts[i + 2];
      const seg = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (seg > maxChamfer) continue;
      // Ekte hjørner har rette armer som er lengre enn avfasingen. På en sirkel er alle
      // segmentene like korte, og da skal ingenting gjøres om til hjørner.
      const armA = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const armD = Math.hypot(d[0] - c[0], d[1] - c[1]);
      if (Math.min(armA, armD) < Math.max(seg * 1.6, maxChamfer * 0.8)) continue;
      const t1 = turn(a, b, c);
      const t2 = turn(b, c, d);
      // Begge knekker samme vei, og sammen utgjør de et tydelig hjørne
      if (Math.sign(t1) !== Math.sign(t2) || Math.abs(t1 + t2) < minTurn) continue;
      const ip = intersectLines([
        { p: b, d: norm([b[0] - a[0], b[1] - a[1]]) },
        { p: c, d: norm([d[0] - c[0], d[1] - c[1]]) },
      ]);
      if (!ip || Math.hypot(ip[0] - b[0], ip[1] - b[1]) > maxChamfer * 2) continue;
      pts.splice(i, 2, ip);
      changed = true;
    }
  }
  return pts;
}

const norm = (v) => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** Glatter kurver mellom hjørner, men lar hjørnene ligge urørt. */
function smoothBetweenCorners(pl, passes, cornerDeg) {
  if (passes <= 0 || pl.length < 3) return pl;
  const lim = (cornerDeg * Math.PI) / 180;
  const pieces = [];
  let cur = [pl[0]];
  for (let i = 1; i < pl.length - 1; i++) {
    cur.push(pl[i]);
    const a = Math.atan2(pl[i][1] - pl[i - 1][1], pl[i][0] - pl[i - 1][0]);
    const b = Math.atan2(pl[i + 1][1] - pl[i][1], pl[i + 1][0] - pl[i][0]);
    let d = Math.abs(b - a);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if (d >= lim) {
      pieces.push(cur);
      cur = [pl[i]];
    }
  }
  cur.push(pl[pl.length - 1]);
  pieces.push(cur);
  const out = [];
  for (const piece of pieces) {
    const sm = piece.length > 2 ? chaikin(piece, passes) : piece;
    if (out.length) sm.shift();
    out.push(...sm);
  }
  return out;
}

/**
 * Fjerner pikseltrapper fra skjelettet: noen runder med [1 2 1]-glatting langs linjen.
 * Endepunktene (kryss og ender) står fast; hjørner gjenopprettes etterpå av sharpenCorners.
 */
function relaxStairs(pts, open = true, passes = 3) {
  if (pts.length < 3) return pts;
  let cur = pts;
  const closed = !open || (pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]);
  for (let k = 0; k < passes; k++) {
    const n = cur.length;
    const nxt = cur.map((p) => p.slice());
    for (let i = 1; i < n - 1; i++) {
      nxt[i][0] = (cur[i - 1][0] + 2 * cur[i][0] + cur[i + 1][0]) / 4;
      nxt[i][1] = (cur[i - 1][1] + 2 * cur[i][1] + cur[i + 1][1]) / 4;
    }
    if (closed && n > 3) {
      // Lukket kurve: glatt også skjøten
      const a = cur[n - 2];
      const b = cur[0];
      const c = cur[1];
      const q = [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4];
      nxt[0] = q;
      nxt[n - 1] = q.slice();
    }
    cur = nxt;
  }
  return cur;
}

/** Forskyver en polylinje sidelengs (for fyll av tykke streker). */
function offsetPolyline(pl, dist) {
  const out = [];
  for (let i = 0; i < pl.length; i++) {
    const prev = pl[Math.max(0, i - 1)];
    const next = pl[Math.min(pl.length - 1, i + 1)];
    const n = norm([-(next[1] - prev[1]), next[0] - prev[0]]);
    out.push([pl[i][0] + n[0] * dist, pl[i][1] + n[1] * dist]);
  }
  return out;
}

/**
 * @param grid  mørkhet 0..1 (sampleGrid-format: cols, rows, data, cellMm, x0, y0)
 * @param o     se parametrene i generators/centerline.js
 * @returns { lines: polylinjer i mm, junctions: [[x,y]] }
 */
export function traceCenterlines(grid, o) {
  const { cols: W, rows: H, cellMm, x0, y0 } = grid;
  const vals = o.invertLines ? grid.data.map((v) => 1 - v) : grid.data;
  const thr = o.autoThreshold ? otsu(vals) : o.threshold;
  let bin;
  if (o.hysteresis > 0) {
    // Svake strekbiter beholdes når de henger sammen med tydelige: færre brudd i tynne streker
    bin = hysteresisThreshold(vals, W, H, thr, thr * (1 - o.hysteresis));
  } else {
    bin = new Uint8Array(W * H);
    for (let i = 0; i < bin.length; i++) bin[i] = vals[i] > thr ? 1 : 0;
  }
  // Kantene av rutenettet er alltid bakgrunn
  for (let x = 0; x < W; x++) bin[x] = bin[(H - 1) * W + x] = 0;
  for (let y = 0; y < H; y++) bin[y * W] = bin[y * W + W - 1] = 0;

  const cellArea = cellMm * cellMm;
  removeSmallComponents(bin, W, H, 1, Math.round(o.minSpeckMm2 / cellArea));
  removeSmallComponents(bin, W, H, 0, Math.round(o.fillHolesMm2 / cellArea));

  const dist = distanceTransform(bin, W, H);
  const skel = thin(bin.slice(), W, H);
  const { nodes, edges } = buildGraph(skel, W, H);

  // Typisk halv strekbredde (celler), brukt til radier og sporlengde
  const widths = [];
  for (let i = 0; i < skel.length; i++) if (skel[i]) widths.push(dist[i]);
  widths.sort((a, b) => a - b);
  const halfW = Math.max(1, widths.length ? widths[Math.floor(widths.length / 2)] : 1);

  // --- Fjern sporer: korte kanter fra et løst endepunkt inn til et kryss
  const alive = edges.map(() => true);
  const degree = (ni) => nodes[ni].edges.filter((ei) => alive[ei]).length;
  const spur = Math.max(o.spurLengthMm / cellMm, halfW * 1.5);
  for (let pass = 0; pass < 3; pass++) {
    edges.forEach((e, ei) => {
      if (!alive[ei] || e.loop || e.a < 0 || e.b < 0) return;
      const da = degree(e.a);
      const db = degree(e.b);
      const leafAtA = da === 1 && db >= 3;
      const leafAtB = db === 1 && da >= 3;
      if ((leafAtA || leafAtB) && edgeLen(edgePolyline(e, nodes)) < spur) alive[ei] = false;
    });
  }

  // --- Slå sammen kanter gjennom noder med grad 2 (etter sporfjerning)
  const polys = [];
  const used = new Uint8Array(edges.length);
  const nodeDeg = nodes.map((_, ni) => degree(ni));
  const otherEnd = (e, ni) => (e.a === ni ? e.b : e.a);
  const orientedFrom = (e, ni) => {
    const pl = edgePolyline(e, nodes);
    return e.a === ni ? pl : pl.reverse();
  };
  edges.forEach((e, ei) => {
    if (!alive[ei] || used[ei]) return;
    if (e.loop) {
      used[ei] = 1;
      polys.push({ pts: e.pts.slice(), a: -1, b: -1 });
      return;
    }
    // Gå bakover til en node som ikke har grad 2
    let start = e.a;
    let cur = ei;
    let guard = 0;
    while (start >= 0 && nodeDeg[start] === 2 && guard++ < edges.length) {
      const nxt = nodes[start].edges.find((k) => k !== cur && alive[k]);
      if (nxt === undefined || nxt === ei) break;
      start = otherEnd(edges[nxt], start);
      cur = nxt;
    }
    // Gå forover fra start og bygg polylinjen
    let pts = orientedFrom(edges[cur], start);
    used[cur] = 1;
    let at = otherEnd(edges[cur], start);
    guard = 0;
    while (at >= 0 && nodeDeg[at] === 2 && guard++ < edges.length) {
      const nxt = nodes[at].edges.find((k) => !used[k] && alive[k]);
      if (nxt === undefined) break;
      used[nxt] = 1;
      pts = pts.concat(orientedFrom(edges[nxt], at).slice(1));
      at = otherEnd(edges[nxt], at);
    }
    const closedLoop = at === start && at >= 0 && nodeDeg[at] === 2;
    polys.push({ pts, a: nodeDeg[start] === 2 ? -1 : start, b: closedLoop || at < 0 || nodeDeg[at] === 2 ? -1 : at });
  });

  // --- Nøyaktige kryss: flytt hver kryssnode (grad >= 3) til skjæringspunktet av strekene inn mot den
  const r = halfW * 2.2 + 1;
  const junctions = [];
  if (o.junctionRefine) {
    nodes.forEach((node, ni) => {
      if (nodeDeg[ni] < 3) return;
      const incoming = [];
      for (const pl of polys) {
        if (pl.a === ni) incoming.push({ pl, start: true });
        if (pl.b === ni) incoming.push({ pl, start: false });
      }
      const lines = incoming.map((inc) => ({ inc, ln: approachLine(inc.pl.pts, inc.start, r) })).filter((x) => x.ln);
      let jp = [node.x, node.y];
      if (lines.length >= 2) {
        const ip = intersectLines(lines.map((x) => x.ln));
        if (ip && Math.hypot(ip[0] - node.x, ip[1] - node.y) < r * 0.9) jp = ip;
      }
      // Kutt den bøyde biten inn mot krysset og la strekene møtes nøyaktig i jp
      for (const { inc, ln } of lines) {
        const pts = inc.pl.pts;
        if (inc.start) inc.pl.pts = [jp, ...pts.slice(ln.idx)];
        else inc.pl.pts = [...pts.slice(0, pts.length - ln.idx), jp];
      }
      for (const inc of incoming) {
        if (lines.some((x) => x.inc === inc)) continue;
        const pts = inc.pl.pts;
        if (inc.start) pts[0] = jp;
        else pts[pts.length - 1] = jp;
      }
      node.x = jp[0];
      node.y = jp[1];
      junctions.push(jp);
    });
  } else {
    nodes.forEach((node, ni) => {
      if (nodeDeg[ni] >= 3) junctions.push([node.x, node.y]);
    });
  }

  // --- Til mm, forenkling, skarpe hjørner og glatting
  const toMm = (p) => [x0 + (p[0] + 0.5) * cellMm, y0 + (p[1] + 0.5) * cellMm];
  let lines = polys.map((pl) => {
    let pts = relaxStairs(pl.pts.map(toMm), pl.a >= 0 && pl.a === pl.b ? false : true);
    pts = simplify(pts, Math.max(o.simplifyToleranceMm, cellMm * 0.4));
    if (o.cornerRecovery) pts = sharpenCorners(pts, Math.max(cellMm * 2, halfW * cellMm * 2.2), o.cornerAngleDeg);
    pts = smoothBetweenCorners(pts, o.smoothCurves, o.cornerAngleDeg);
    return { pts, a: pl.a, b: pl.b, width: halfW * 2 * cellMm };
  });

  // --- Lukk små glipper: løse ender snappes til nærmeste ende eller linje innen snapGapMm
  if (o.snapGapMm > 0) {
    const ends = [];
    lines.forEach((l, li) => {
      if (l.a < 0 || nodeDeg[l.a] === 1) ends.push({ li, start: true });
      if (l.b < 0 || nodeDeg[l.b] === 1) ends.push({ li, start: false });
    });
    const gap = o.snapGapMm;
    // Romlig oppslag av segmenter (celle = glippen), så snappingen er rask også med tusenvis av linjer
    const bucket = new Map();
    const key = (i, j) => i * 73856093 + j * 19349663;
    lines.forEach((M, mi) => {
      const pts = M.pts;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const i0 = Math.floor((Math.min(a[0], b[0]) - gap) / gap);
        const i1 = Math.floor((Math.max(a[0], b[0]) + gap) / gap);
        const j0 = Math.floor((Math.min(a[1], b[1]) - gap) / gap);
        const j1 = Math.floor((Math.max(a[1], b[1]) + gap) / gap);
        if ((i1 - i0 + 1) * (j1 - j0 + 1) > 400) continue; // ekstremt lange segmenter: hopp over
        for (let gi = i0; gi <= i1; gi++) {
          for (let gj = j0; gj <= j1; gj++) {
            const k = key(gi, gj);
            let l = bucket.get(k);
            if (!l) bucket.set(k, (l = []));
            l.push(mi, i);
          }
        }
      }
    });
    const snaps = [];
    for (const e of ends) {
      const L = lines[e.li].pts;
      if (L.length < 2) continue;
      const p = e.start ? L[0] : L[L.length - 1];
      if (e.start && L.length > 2 && L[0] === L[L.length - 1]) continue;
      let best = null;
      let bd = gap;
      const cand = bucket.get(key(Math.floor(p[0] / gap), Math.floor(p[1] / gap))) || [];
      for (let c = 0; c < cand.length; c += 2) {
        const mi = cand[c];
        const i = cand[c + 1];
        const pts = lines[mi].pts;
        if (i >= pts.length) continue;
        {
          if (mi === e.li && (e.start ? i <= 2 : i >= pts.length - 2)) continue;
          const a = pts[i - 1];
          const b = pts[i];
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const l2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
          const q = [a[0] + dx * t, a[1] + dy * t];
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (d < bd && d > 1e-6) {
            bd = d;
            best = t < 0.02 ? a : t > 0.98 ? b : q;
          }
        }
      }
      if (best) snaps.push([L, e.start, best.slice()]);
    }
    // Legg til etterpå, så segmentindeksene i oppslaget stemmer under søket
    for (const [L, atStart, q] of snaps) {
      if (atStart) L.unshift(q);
      else L.push(q);
    }
  }

  // --- Tykke streker
  const out = [];
  for (const l of lines) {
    if (l.pts.length < 2 || edgeLen(l.pts) < o.minLengthMm) continue;
    if (o.thickLines === 'fill' && l.width > o.penSpacingMm * 1.5) {
      const n = Math.floor(l.width / 2 / o.penSpacingMm);
      out.push(l.pts);
      for (let k = 1; k <= n; k++) {
        out.push(offsetPolyline(l.pts, k * o.penSpacingMm));
        out.push(offsetPolyline(l.pts, -k * o.penSpacingMm));
      }
    } else if (o.thickLines === 'outline' && l.width > o.penSpacingMm * 1.5) {
      out.push(offsetPolyline(l.pts, l.width / 2));
      out.push(offsetPolyline(l.pts, -l.width / 2));
    } else out.push(l.pts);
  }
  return { lines: out, junctions: junctions.map(toMm), strokeWidthMm: halfW * 2 * cellMm, threshold: thr };
}
