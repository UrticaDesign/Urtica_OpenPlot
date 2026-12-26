// core/shapePieces.js
// Deler en vilkårlig form (med hull, flere deler eller «utenfor formen») i puslespillbrikker.
// Rutenettet legges over formen, og rutene som kanten skjærer, blir kantbrikker. Små avskjær slås
// sammen med nabobrikken de deler mest kant med, og knotter plasseres bare der de får plass
// innenfor kanten uten å treffe andre kutt. DOM-fri, skrevet fra bunnen av her.

export function bboxOf(rings) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function inRing(r, x, y) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const inRings = (rings, x, y) => rings.reduce((c, r) => (inRing(r, x, y) ? !c : c), false);

function segCross(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-14) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [t, u] : null;
}

/** Linjestykker i ruter, så bare de i nærheten må sjekkes. */
class SegHash {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
  }
  add(a, b, id) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / this.cell));
    const s = { a, b, id };
    for (let k = 0; k < n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      const q = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
      this.each(p, q, 1e-6, (key) => {
        const l = this.map.get(key);
        if (!l) this.map.set(key, [s]);
        else if (l[l.length - 1] !== s) l.push(s);
      });
    }
  }
  each(p, q, r, fn) {
    const c = this.cell;
    const i1 = Math.floor((Math.max(p[0], q[0]) + r) / c), j1 = Math.floor((Math.max(p[1], q[1]) + r) / c);
    for (let i = Math.floor((Math.min(p[0], q[0]) - r) / c); i <= i1; i++)
      for (let j = Math.floor((Math.min(p[1], q[1]) - r) / c); j <= j1; j++) fn(i * 1000003 + j);
  }
  near(p, q, r, fn) {
    this.each(p, q, r, (key) => { for (const s of this.map.get(key) || []) fn(s); });
  }
  /** Avstand fra et punkt til nærmeste stykke, høyst r. */
  dist([x, y], r, skip) {
    let best = r;
    this.near([x, y], [x, y], r, ({ a, b, id }) => {
      if (skip?.(id)) return;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
    });
    return best;
  }
}

/** Tyngdepunktet til en brikke. */
function middle(faces) {
  let a = 0, cx = 0, cy = 0;
  const [ox, oy] = faces[0].pts[0];
  for (const { pts } of faces)
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const k = (p[0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[1] - oy);
      a += k; cx += k * (p[0] + q[0] - 2 * ox); cy += k * (p[1] + q[1] - 2 * oy);
    });
  return { cx: ox + cx / (3 * a || 1), cy: oy + cy / (3 * a || 1) };
}

/** Deler ringene i sammenhengende deler: en ytre ring med hullene sine. */
export function shapeParts(rings) {
  const box = rings.map((r) => bboxOf([r]));
  const parent = rings.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const depth = rings.map((r, i) => rings.reduce((n, q, j) => n + (j !== i && inRing(q, r[0][0], r[0][1]) ? 1 : 0), 0));
  for (let i = 0; i < rings.length; i++)
    for (let j = 0; j < rings.length; j++) {
      if (i === j || find(i) === find(j)) continue;
      const a = box[i], b = box[j];
      if (a.x > b.x + b.w || b.x > a.x + a.w || a.y > b.y + b.h || b.y > a.y + a.h) continue;
      const hole = depth[i] % 2 === 1 && depth[j] === depth[i] - 1 && inRing(rings[j], rings[i][0][0], rings[i][0][1]);
      if (hole || (i < j && ringsCross(rings[i], rings[j]))) parent[find(i)] = find(j);
    }
  const parts = new Map();
  rings.forEach((r, i) => {
    const k = find(i);
    if (!parts.has(k)) parts.set(k, []);
    parts.get(k).push(r);
  });
  return [...parts.values()];
}

function ringsCross(p, q) {
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let j = 0; j < q.length; j++) {
      const c = q[j], d = q[(j + 1) % q.length];
      if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) continue;
      if (segCross(a, b, c, d)) return true;
    }
  }
  return false;
}

/**
 * Deler ett område i brikker.
 * @param {object} o
 * @param {Array} o.rings     formens ringer (partallsregelen)
 * @param {Array} [o.rect]    ytre ramme som polygon; kreves når outside er på
 * @param {boolean} [o.outside]  brikkene ligger mellom rammen og formen
 * @param {number} o.cols, o.rows
 * @param {number} o.jitter   0..1
 * @param {number} o.minPiece minste brikke som andel av en hel
 * @param {Function} o.rng
 * @param {boolean} [o.centers]  finn også et punkt med god plass i hver brikke (til tall)
 * @param {Function|null} o.tab  (skala) => punkter for én kant fra (0,0) til (1,0)
 */
export function cutPieces({ rings, rect = null, outside = false, cols, rows, jitter = 0, minPiece = 0.35, rng, tab = null, centers = false }) {
  const tiny = () => (rng() * 2 - 1) * 1e-4; // unngår at rutenett og kant faller nøyaktig sammen
  const shape = rings.map((r) => r.map(([x, y]) => [x + tiny(), y + tiny()]));
  const frame = rect ? rect.map(([x, y]) => [x + tiny(), y + tiny()]) : null;
  const box = bboxOf(outside ? [rect] : rings);
  if (rect && !outside) {
    const f = bboxOf([rect]);
    const x1 = Math.min(box.x + box.w, f.x + f.w), y1 = Math.min(box.y + box.h, f.y + f.h);
    box.x = Math.max(box.x, f.x); box.y = Math.max(box.y, f.y);
    box.w = x1 - box.x; box.h = y1 - box.y;
    if (!(box.w > 0 && box.h > 0)) return { cuts: [], pieces: [], cellArea: 0 };
  }
  const cw = box.w / cols, ch = box.h / rows, unit = Math.min(cw, ch), cellArea = cw * ch;

  // ---- Alle linjene: rutenettet (kind 0), formen (1) og rammen (2)
  const P = [];
  const vert = (p) => P.push(p) - 1;
  const segs = [];
  const ext = Math.max(1, unit * 0.1); // rutenettet stikker litt ut, så det alltid krysser kanten
  const node = [];
  for (let r = 0; r <= rows; r++) {
    node.push([]);
    for (let c = 0; c <= cols; c++) {
      const inner = r > 0 && r < rows && c > 0 && c < cols;
      const j = () => (inner ? (rng() * 2 - 1) * 0.06 * jitter : 0);
      const x = box.x + c * cw + j() * cw + (c === 0 ? -ext : c === cols ? ext : 0) + tiny();
      const y = box.y + r * ch + j() * ch + (r === 0 ? -ext : r === rows ? ext : 0) + tiny();
      node[r].push(vert([x, y]));
    }
  }
  for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) segs.push({ a: node[r][c], b: node[r][c + 1], kind: 0, line: r });
  for (let c = 1; c < cols; c++) for (let r = 0; r < rows; r++) segs.push({ a: node[r][c], b: node[r + 1][c], kind: 0, line: rows + c });
  const ringSegs = (r, kind) => {
    const ids = r.map(vert);
    ids.forEach((a, i) => segs.push({ a, b: ids[(i + 1) % ids.length], kind }));
  };
  for (const r of shape) ringSegs(r, 1);
  if (frame) ringSegs(frame, 2);

  // ---- Del linjene der de krysser hverandre
  const hash = new SegHash(Math.max(unit / 3, 0.2));
  segs.forEach((s, i) => {
    s.at = [];
    const a = P[s.a], b = P[s.b];
    const seen = new Set();
    hash.near(a, b, 0, ({ id }) => {
      const o = segs[id];
      if (seen.has(id) || (o.kind === 0 && s.kind === 0) || o.a === s.a || o.a === s.b || o.b === s.a || o.b === s.b) return;
      seen.add(id);
      const x = segCross(a, b, P[o.a], P[o.b]);
      if (!x) return;
      const v = vert([a[0] + (b[0] - a[0]) * x[0], a[1] + (b[1] - a[1]) * x[0]]);
      s.at.push([x[0], v]);
      o.at.push([x[1], v]);
    });
    hash.add(a, b, i);
  });

  // ---- Halvkanter: 2k og 2k + 1 er hver sin retning av samme stykke
  const from = [], kind = [], segOf = [];
  const star = new Map();
  segs.forEach((s, i) => {
    const ids = [s.a, ...s.at.sort((m, n) => m[0] - n[0]).map((x) => x[1]), s.b];
    for (let k = 0; k + 1 < ids.length; k++) {
      for (const v of [ids[k], ids[k + 1]]) {
        if (!star.has(v)) star.set(v, []);
        star.get(v).push(from.length);
        from.push(v);
        kind.push(s.kind);
        segOf.push(i);
      }
    }
  });
  const n = from.length;
  const next = new Int32Array(n);
  for (const [v, out] of star) {
    const ang = (h) => Math.atan2(P[from[h ^ 1]][1] - P[v][1], P[from[h ^ 1]][0] - P[v][0]);
    const sorted = out.map((h) => [ang(h), h]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    // Inn langs h ^ 1, ut langs forrige i vinkelrekkefølgen: feltet ligger alltid på samme side
    sorted.forEach((h, i) => { next[h ^ 1] = sorted[(i + sorted.length - 1) % sorted.length]; });
  }
  const faceOf = new Int32Array(n).fill(-1);
  const faces = [];
  for (let h = 0; h < n; h++) {
    if (faceOf[h] >= 0) continue;
    const f = { id: faces.length, pts: [], hs: [], area: 0, state: -1 };
    for (let k = h; faceOf[k] < 0; k = next[k]) {
      faceOf[k] = f.id;
      f.hs.push(k);
      const p = P[from[k]], q = P[from[k ^ 1]];
      f.pts.push(p);
      f.area += (p[0] * q[1] - q[0] * p[1]) / 2;
    }
    faces.push(f);
  }

  // ---- Hvilke felt ligger i området? Ett felt per sammenhengende del testes, resten følger av kantene mellom dem
  const len = (h) => Math.hypot(P[from[h]][0] - P[from[h ^ 1]][0], P[from[h]][1] - P[from[h ^ 1]][1]);
  const byLength = Array.from({ length: n / 2 }, (_, i) => 2 * i).sort((a, b) => len(b) - len(a));
  for (const h0 of byLength) {
    if (faces[faceOf[h0]].state >= 0) continue;
    const a = P[from[h0]], b = P[from[h0 ^ 1]], L = len(h0) || 1;
    const e = Math.min(1e-3, L * 0.01);
    // Feltet ligger til venstre for retningen i et koordinatsystem med y ned: (-dy, dx)
    const x = (a[0] + b[0]) / 2 - ((b[1] - a[1]) / L) * e, y = (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * e;
    faces[faceOf[h0]].state = (inRings(shape, x, y) ? 1 : 0) | (frame && inRing(frame, x, y) ? 2 : 0);
    const queue = [faces[faceOf[h0]]];
    while (queue.length) {
      const f = queue.pop();
      for (const h of f.hs) {
        const g = faces[faceOf[h ^ 1]];
        if (g.state >= 0) continue;
        g.state = f.state ^ kind[h];
        queue.push(g);
      }
    }
  }
  const inRegion = (f) => (outside ? f.state === 2 : frame ? f.state === 3 : f.state === 1);
  // Hull som ligger midt i et felt, trekkes fra arealet
  const solid = faces.filter((f) => f.area > 0 && inRegion(f));
  for (const f of faces) {
    if (f.area >= 0 || !inRegion(f)) continue;
    const home = solid.filter((g) => g.area > -f.area && inRing(g.pts, f.pts[0][0], f.pts[0][1])).sort((a, b) => a.area - b.area)[0];
    if (home) home.hole = (home.hole || 0) - f.area;
  }

  // ---- Slå sammen små avskjær med naboen
  const group = new Map(solid.map((f) => [f.id, { area: f.area - (f.hole || 0), faces: [f], to: new Map() }]));
  const owner = new Map(solid.map((f) => [f.id, f.id]));
  for (let h = 0; h < n; h += 2) {
    if (kind[h] !== 0) continue;
    const a = faceOf[h], b = faceOf[h ^ 1];
    if (a === b || !group.has(a) || !group.has(b)) continue;
    group.get(a).to.set(b, (group.get(a).to.get(b) || 0) + len(h));
    group.get(b).to.set(a, (group.get(b).to.get(a) || 0) + len(h));
  }
  const small = Math.max(0.001, minPiece) * cellArea;
  const stuck = new Set();
  for (;;) {
    let id = -1;
    for (const [k, g] of group) if (g.area < small && !stuck.has(k) && (id < 0 || g.area < group.get(id).area)) id = k;
    if (id < 0) break;
    const g = group.get(id);
    // Lengst felles kant vinner, men helst ikke en nabo som allerede er stor
    let best = -1, score = -1;
    for (const [k, l] of g.to) {
      const s = l / Math.max(1, (group.get(k).area + g.area) / (cellArea * 1.35)) ** 2;
      if (s > score) { score = s; best = k; }
    }
    if (best < 0) { stuck.add(id); continue; }
    const t = group.get(best);
    t.area += g.area;
    for (const f of g.faces) { t.faces.push(f); owner.set(f.id, best); }
    for (const [k, l] of g.to) {
      const o = group.get(k);
      o.to.delete(id);
      if (k === best) continue;
      t.to.set(k, (t.to.get(k) || 0) + l);
      o.to.set(best, (o.to.get(best) || 0) + l);
    }
    group.delete(id);
  }

  // ---- Kuttene: stykkene av rutenettet som skiller to brikker
  const walls = new SegHash(Math.max(unit / 4, 0.2));
  for (let h = 0; h < n; h += 2) if (kind[h] !== 0) walls.add(P[from[h]], P[from[h + 1]], -1);
  const edges = [];
  for (let h = 0; h < n; h += 2) {
    if (kind[h] !== 0) continue;
    const a = owner.get(faceOf[h]), b = owner.get(faceOf[h ^ 1]);
    if (a === undefined || b === undefined || a === b) continue;
    edges.push({ from: from[h], to: from[h + 1], line: segs[segOf[h]].line, pts: [P[from[h]], P[from[h + 1]]], len: len(h), tabbed: false });
  }
  const cutsHash = new SegHash(Math.max(unit / 4, 0.2));
  edges.forEach((e, i) => cutsHash.add(e.pts[0], e.pts[1], i));
  let tabHash = new SegHash(Math.max(unit / 4, 0.2));
  // Store knotter kan stenge for hverandre. Da prøves hele puslespillet på nytt med litt mindre knotter,
  // så ingen hele brikkekanter blir stående uten.
  const whole = edges.filter((e) => e.len > unit * 0.9).length;
  if (tab) for (const base of [1, 0.92, 0.85, 0.78]) if (placeTabs(base, base > 0.8 ? whole * 0.01 : Infinity)) break;
  function placeTabs(base, allowed) {
    tabHash = new SegHash(Math.max(unit / 4, 0.2));
    for (const e of edges) { e.pts = [e.pts[0], e.pts[e.pts.length - 1]]; e.tabbed = false; }
    let missing = 0;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (e.len < unit * 0.45) continue; // for kort til en knott som holder
      if (!placeTab(e, i, base) && e.len > unit * 0.9 && ++missing > allowed) return false;
    }
    return true;
  }
  function placeTab(e, i, base) {
    const [a, b] = e.pts;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const first = rng() < 0.5 ? 1 : -1;
    for (const scale of [1, 1, 1, 0.9, 0.8, 0.66, 0.5]) {
      const form = tab(scale * base);
      for (const sg of [first, -first]) {
        const pts = form.map(([u, v]) => [a[0] + dx * u - dy * v * sg, a[1] + dy * u + dx * v * sg]);
        pts[0] = a;
        pts[pts.length - 1] = b;
        if (!fits(pts, form, i, e.len)) continue;
        e.pts = pts;
        e.tabbed = true;
        for (let k = 0; k + 1 < pts.length; k++) tabHash.add(pts[k], pts[k + 1], i);
        return true;
      }
    }
    return false;
  }
  function fits(pts, form, i, L) {
    const own = (id) => id === i || (id >= 0 && edges[id].tabbed);
    for (let k = 0; k + 1 < pts.length; k++) {
      let hit = false;
      const test = (s) => { if (!hit && segCross(pts[k], pts[k + 1], s.a, s.b)) hit = true; };
      walls.near(pts[k], pts[k + 1], 0, test);
      cutsHash.near(pts[k], pts[k + 1], 0, (s) => { if (!own(s.id)) test(s); });
      tabHash.near(pts[k], pts[k + 1], 0, test);
      if (hit) return false;
      // Knotten trenger litt gods rundt seg, ellers blir naboen papirtynn der
      if (Math.abs(form[k][1]) > 0.03) {
        const room = L * 0.08;
        if (walls.dist(pts[k], room) < room || cutsHash.dist(pts[k], room, own) < room || tabHash.dist(pts[k], room) < room) return false;
      }
    }
    return true;
  }

  // Kutt som ligger etter hverandre på samme rutenettlinje, tegnes som én lang linje
  const cuts = [];
  let last = null;
  for (const e of edges) {
    if (last && last.line === e.line && last.to === e.from) cuts[cuts.length - 1].push(...e.pts.slice(1));
    else cuts.push(e.pts.slice());
    last = e;
  }

  // ---- Brikkene, med et punkt der det er god plass til et tall
  const pieces = [...group.values()].filter((g) => g.area > cellArea * 0.002).map((g) => {
    const mid = middle(g.faces);
    let best = null, room = -1;
    if (!centers) return { area: g.area, ...mid, center: best, room };
    const bb = bboxOf(g.faces.map((f) => f.pts));
    const N = 11, far = unit * 0.35;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const p = [bb.x + (bb.w * (i + 0.5)) / N, bb.y + (bb.h * (j + 0.5)) / N];
        if (!g.faces.some((f) => inRing(f.pts, p[0], p[1]))) continue;
        if ((inRings(shape, p[0], p[1]) ? 1 : 0) === (outside ? 1 : 0)) continue;
        const d = Math.min(walls.dist(p, far), cutsHash.dist(p, far, (id) => edges[id].tabbed), tabHash.dist(p, far));
        if (d > room + 1e-9) { room = d; best = p; }
      }
    return { area: g.area, ...mid, center: best, room };
  });
  return { cuts, pieces, cellArea, cw, ch, edges: edges.length, tabs: edges.filter((e) => e.tabbed).length };
}
