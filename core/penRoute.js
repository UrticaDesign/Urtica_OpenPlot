// Færre penneløft: linjer som henger sammen tegnes i ett strøk.
//
// 'network': Linjene gjøres om til et nettverk der endepunkter som møtes og
//            T-kryss (en ende som treffer midt på en annen linje) blir knutepunkter.
//            Deretter finnes en rute som følger linjene gjennom knutepunktene
//            (Euler-stier, Hierholzer-algoritmen), så pennen bare løftes når den må.
//            Et sammenhengende nett med 2k «løse ender» kan tegnes med k strøk.
// 'network-cross': I tillegg deles linjene der de krysser hverandre, så pennen også
//            kan svinge i kryssene.
// Selve streken som tegnes er den samme; bare rekkefølgen og retningen endres.

const MAX_SEGMENTS_CROSS = 150000;

export function routeNetwork(polylines, { toleranceMm = 0.15, crossings = false, smooth = true } = {}) {
  const lines = polylines.filter((pl) => pl && pl.length >= 2);
  if (lines.length < 2) return lines;
  const tol = Math.max(0.01, toleranceMm);

  // 1. Finn delepunkter på hver linje (T-kryss og eventuelt kryssinger)
  const cuts = lines.map(() => []); // [segmentIndex, t, x, y]
  const segs = [];
  for (let li = 0; li < lines.length; li++) {
    const pl = lines[li];
    for (let k = 0; k < pl.length - 1; k++) segs.push([li, k]);
  }
  const doCross = crossings && segs.length <= MAX_SEGMENTS_CROSS;
  const grid = buildSegmentGrid(lines, segs, tol);

  // T-kryss: endepunkt nær det indre av et segment i en annen (eller samme) linje
  for (let li = 0; li < lines.length; li++) {
    const pl = lines[li];
    for (const p of [pl[0], pl[pl.length - 1]]) {
      for (const si of grid.near(p[0], p[1], tol)) {
        const [lj, k] = segs[si];
        const a = lines[lj][k], b = lines[lj][k + 1];
        const hit = closestOnSegment(p, a, b);
        if (hit.d > tol) continue;
        if (hit.t <= 1e-6 || hit.t >= 1 - 1e-6) continue; // endepunkt, tas av knutepunktene
        if (lj === li && (k === 0 || k === pl.length - 2) && near(p, hit.t < 0.5 ? a : b, tol * 2)) continue;
        cuts[lj].push([k, hit.t, hit.x, hit.y]);
      }
    }
  }
  // Kryssinger
  if (doCross) {
    for (let si = 0; si < segs.length; si++) {
      const [li, k] = segs[si];
      const a = lines[li][k], b = lines[li][k + 1];
      for (const sj of grid.alongSegment(a, b)) {
        if (sj <= si) continue;
        const [lj, m] = segs[sj];
        if (lj === li && Math.abs(m - k) <= 1) continue;
        const c = lines[lj][m], d = lines[lj][m + 1];
        const x = intersect(a, b, c, d);
        if (!x) continue;
        if (x.t > 1e-6 && x.t < 1 - 1e-6) cuts[li].push([k, x.t, x.x, x.y]);
        if (x.u > 1e-6 && x.u < 1 - 1e-6) cuts[lj].push([m, x.u, x.x, x.y]);
      }
    }
  }

  // 2. Del linjene i biter mellom knutepunktene
  const pieces = [];
  for (let li = 0; li < lines.length; li++) {
    const pl = lines[li];
    const cs = cuts[li].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    let cur = [pl[0]];
    let ci = 0;
    for (let k = 0; k < pl.length - 1; k++) {
      while (ci < cs.length && cs[ci][0] === k) {
        const pt = [cs[ci][2], cs[ci][3]];
        if (!near(pt, cur[cur.length - 1], 1e-6)) cur.push(pt);
        if (cur.length >= 2) pieces.push(cur);
        cur = [pt];
        ci++;
      }
      cur.push(pl[k + 1]);
    }
    if (cur.length >= 2) pieces.push(cur);
  }

  // 3. Knutepunkter: ender innenfor toleransen slås sammen
  const nodes = []; // [x, y]
  const nodeGrid = new Map();
  const cell = tol * 2;
  const nodeAt = (p) => {
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const list = nodeGrid.get(`${gx + dx},${gy + dy}`);
        if (!list) continue;
        for (const id of list) if (Math.hypot(nodes[id][0] - p[0], nodes[id][1] - p[1]) <= tol) return id;
      }
    const id = nodes.length;
    nodes.push([p[0], p[1]]);
    const key = `${gx},${gy}`;
    if (!nodeGrid.has(key)) nodeGrid.set(key, []);
    nodeGrid.get(key).push(id);
    return id;
  };
  const edges = pieces.map((pts) => ({ pts, a: nodeAt(pts[0]), b: nodeAt(pts[pts.length - 1]), virtual: false }));
  const adj = nodes.map(() => []);
  edges.forEach((e, i) => {
    adj[e.a].push(i);
    adj[e.b].push(i);
  });

  // 4. Komponenter og løse ender (odde grad)
  const comp = new Array(nodes.length).fill(-1);
  const comps = [];
  for (let s = 0; s < nodes.length; s++) {
    if (comp[s] !== -1 || !adj[s].length) continue;
    const id = comps.length;
    const members = [];
    const stack = [s];
    comp[s] = id;
    while (stack.length) {
      const v = stack.pop();
      members.push(v);
      for (const ei of adj[v]) {
        const w = edges[ei].a === v ? edges[ei].b : edges[ei].a;
        if (comp[w] === -1) {
          comp[w] = id;
          stack.push(w);
        }
      }
    }
    comps.push(members);
  }

  const used = new Uint8Array(edges.length + nodes.length);
  const out = [];
  for (const members of comps) {
    // Koble løse ender parvis med usynlige kanter (penneløft), nærmeste først
    const odd = members.filter((v) => adj[v].length % 2 === 1);
    const pairedVirtual = [];
    const left = new Set(odd);
    for (const v of odd) {
      if (!left.has(v)) continue;
      left.delete(v);
      let best = -1, bd = Infinity;
      for (const w of left) {
        const d = Math.hypot(nodes[v][0] - nodes[w][0], nodes[v][1] - nodes[w][1]);
        if (d < bd) {
          bd = d;
          best = w;
        }
      }
      if (best < 0) break;
      left.delete(best);
      const ei = edges.length;
      edges.push({ pts: null, a: v, b: best, virtual: true });
      adj[v].push(ei);
      adj[best].push(ei);
      pairedVirtual.push(ei);
    }
    const start = members.find((v) => adj[v].length) ?? members[0];
    const circuit = hierholzer(start, edges, adj, used, nodes, smooth);
    // Klipp ved de usynlige kantene
    let seq = circuit;
    const firstV = seq.findIndex((s) => edges[s.e].virtual);
    if (firstV >= 0) seq = seq.slice(firstV + 1).concat(seq.slice(0, firstV + 1));
    let cur = null;
    for (const step of seq) {
      const e = edges[step.e];
      if (e.virtual) {
        if (cur && cur.length >= 2) out.push(cur);
        cur = null;
        continue;
      }
      const pts = step.forward ? e.pts : e.pts.slice().reverse();
      cur = cur ? cur.concat(pts.slice(1)) : pts.slice();
    }
    if (cur && cur.length >= 2) out.push(cur);
  }
  return out;
}

/** Iterativ Hierholzer. Velger helst den kanten som svinger minst (jevnere strøk). */
function hierholzer(start, edges, adj, used, nodes, smooth) {
  const ptr = new Map();
  const stack = [{ v: start, e: -1, forward: true, dir: null }];
  const path = [];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const list = adj[top.v];
    let pick = -1;
    if (smooth && top.dir) {
      let best = Infinity;
      for (const ei of list) {
        if (used[ei]) continue;
        const e = edges[ei];
        if (e.virtual) {
          if (best === Infinity && pick < 0) pick = ei;
          continue;
        }
        const fwd = e.a === top.v;
        const q = fwd ? e.pts[Math.min(1, e.pts.length - 1)] : e.pts[Math.max(0, e.pts.length - 2)];
        const p = nodes[top.v];
        const dx = q[0] - p[0], dy = q[1] - p[1];
        const L = Math.hypot(dx, dy) || 1;
        const turn = 1 - (dx * top.dir[0] + dy * top.dir[1]) / L;
        if (turn < best) {
          best = turn;
          pick = ei;
        }
      }
    } else {
      let i = ptr.get(top.v) || 0;
      while (i < list.length && used[list[i]]) i++;
      ptr.set(top.v, i);
      if (i < list.length) pick = list[i];
    }
    if (pick >= 0) {
      used[pick] = 1;
      const e = edges[pick];
      const forward = e.a === top.v;
      const w = forward ? e.b : e.a;
      let dir = null;
      if (!e.virtual) {
        const n = e.pts.length;
        const p = forward ? e.pts[n - 2] : e.pts[1];
        const q = forward ? e.pts[n - 1] : e.pts[0];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        dir = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
      }
      stack.push({ v: w, e: pick, forward, dir });
    } else {
      stack.pop();
      if (top.e >= 0) path.push({ e: top.e, forward: top.forward });
    }
  }
  return path.reverse();
}

// ---------------------------------------------------------------- geometri

function near(p, q, tol) {
  return Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol;
}

function closestOnSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L2 = dx * dx + dy * dy || 1e-12;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  const x = a[0] + dx * t, y = a[1] + dy * t;
  return { t, x, y, d: Math.hypot(p[0] - x, p[1] - y) };
}

function intersect(a, b, c, d) {
  const r0 = b[0] - a[0], r1 = b[1] - a[1];
  const s0 = d[0] - c[0], s1 = d[1] - c[1];
  const den = r0 * s1 - r1 * s0;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den;
  const u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, x: a[0] + r0 * t, y: a[1] + r1 * t };
}

function buildSegmentGrid(lines, segs, tol) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pl of lines)
    for (const p of pl) {
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1];
      if (p[1] > y1) y1 = p[1];
    }
  const extent = Math.max(x1 - x0, y1 - y0, 1);
  const size = Math.max(tol * 4, extent / 256, 0.5);
  const cells = new Map();
  const key = (i, j) => i * 73856093 + j;
  segs.forEach(([li, k], si) => {
    const a = lines[li][k], b = lines[li][k + 1];
    const i0 = Math.floor((Math.min(a[0], b[0]) - tol) / size), i1 = Math.floor((Math.max(a[0], b[0]) + tol) / size);
    const j0 = Math.floor((Math.min(a[1], b[1]) - tol) / size), j1 = Math.floor((Math.max(a[1], b[1]) + tol) / size);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const kk = key(i, j);
        let c = cells.get(kk);
        if (!c) cells.set(kk, (c = []));
        c.push(si);
      }
  });
  return {
    near(x, y, r) {
      const out = new Set();
      for (let i = Math.floor((x - r) / size); i <= Math.floor((x + r) / size); i++)
        for (let j = Math.floor((y - r) / size); j <= Math.floor((y + r) / size); j++) for (const s of cells.get(key(i, j)) || []) out.add(s);
      return out;
    },
    alongSegment(a, b) {
      const out = new Set();
      const i0 = Math.floor(Math.min(a[0], b[0]) / size), i1 = Math.floor(Math.max(a[0], b[0]) / size);
      const j0 = Math.floor(Math.min(a[1], b[1]) / size), j1 = Math.floor(Math.max(a[1], b[1]) / size);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const s of cells.get(key(i, j)) || []) out.add(s);
      return out;
    },
  };
}

/**
 * Forbedrer rekkefølgen etter nærmeste-nabo-sorteringen med 2-opt:
 * snur deler av rekkefølgen (og linjene) når det gir kortere luftbevegelser.
 */
export function improveOrder(polylines, { start = [0, 0], window = 250, passes = 3, timeMs = 1500 } = {}) {
  const n = polylines.length;
  if (n < 4) return polylines;
  const seq = polylines.slice();
  const s = (i) => seq[i][0];
  const e = (i) => seq[i][seq[i].length - 1];
  const D = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const t0 = Date.now();
  for (let pass = 0; pass < passes; pass++) {
    let improved = false;
    for (let i = 0; i < n - 1; i++) {
      if (Date.now() - t0 > timeMs) return seq;
      const prevEnd = i === 0 ? start : e(i - 1);
      const jMax = Math.min(n - 1, i + window);
      for (let j = i + 1; j <= jMax; j++) {
        const nextStart = j + 1 < n ? s(j + 1) : null;
        const before = D(prevEnd, s(i)) + (nextStart ? D(e(j), nextStart) : 0);
        const after = D(prevEnd, e(j)) + (nextStart ? D(s(i), nextStart) : 0);
        if (after < before - 1e-6) {
          // Snu rekkefølgen i..j og hver linje
          for (let a = i, b = j; a < b; a++, b--) {
            const t = seq[a];
            seq[a] = seq[b];
            seq[b] = t;
          }
          for (let k = i; k <= j; k++) seq[k] = seq[k].slice().reverse();
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return seq;
}

/** Små hopp (≤ maxGap mm) tegnes uten penneløft: linjene slås sammen med en kort strek. */
export function bridgeGaps(polylines, maxGapMm) {
  if (!(maxGapMm > 0) || polylines.length < 2) return polylines;
  const out = [polylines[0].slice()];
  for (let i = 1; i < polylines.length; i++) {
    const cur = out[out.length - 1];
    const a = cur[cur.length - 1], b = polylines[i][0];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= maxGapMm) out[out.length - 1] = cur.concat(polylines[i]);
    else out.push(polylines[i].slice());
  }
  return out;
}
