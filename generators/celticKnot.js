// generators/celticKnot.js
// Keltiske knuter: flettverk bygget som medialgrafen til et rutenett (Cromwell/Mercat-metoden).
// Hver kant i grunnrutenettet blir et kryss der to bånd går over og under hverandre.
// Fjernes en kant («brudd»), snur båndene i stedet, og flettet blir til knuter.
// Kantene langs randen fjernes alltid, slik at båndene vender innover og alt blir lukkede løkker.
// Grunnrutenett: rektangulært panel, ramme rundt arket, ring (polart) eller trekantgitter.

import { hashSeed } from '../core/prng.js';

export const meta = {
  id: 'celticKnot',
  name: 'Keltiske knuter',
  category: 'Mønster og ornament',
  params: [
    { key: 'style', label: 'Stil', type: 'select', preset: true, options: ['custom', 'plait', 'panel', 'quatrefoil', 'frame', 'ring', 'rosette', 'triangle'], labels: { custom: 'Egendefinert', plait: 'Enkel flette', panel: 'Knutepanel (tilfeldig, speilet)', quatrefoil: 'Firkløver-knuter', frame: 'Knuteramme rundt arket', ring: 'Knutering', rosette: 'Rosett', triangle: 'Trekantflett' }, default: 'panel' },
    { key: 'heading0', label: 'Rutenett', type: 'heading' },
    { key: 'layout', label: 'Grunnform', type: 'select', options: ['panel', 'frame', 'ring', 'triangle'], labels: { panel: 'Rektangulært panel', frame: 'Ramme (bånd langs kanten)', ring: 'Ring / rosett (polart)', triangle: 'Trekantgitter' }, default: 'panel' },
    { key: 'cols', label: 'Ruter bortover', type: 'range', min: 2, max: 40, step: 1, default: 8, showIf: { layout: '!ring' } },
    { key: 'rows', label: 'Ruter nedover', type: 'range', min: 2, max: 50, step: 1, default: 11, showIf: { layout: '!ring', squareCells: false } },
    { key: 'squareCells', label: 'Kvadratiske ruter (rader tilpasses arket)', type: 'checkbox', default: true, showIf: { layout: '!ring' } },
    { key: 'frameCells', label: 'Ramme: bredde (ruter)', type: 'range', min: 1, max: 6, step: 1, default: 2, showIf: { layout: 'frame' } },
    { key: 'sectors', label: 'Ring: sektorer rundt', type: 'range', min: 4, max: 96, step: 1, default: 24, showIf: { layout: 'ring' } },
    { key: 'rings', label: 'Ring: antall ringer', type: 'range', min: 1, max: 12, step: 1, default: 3, showIf: { layout: 'ring' } },
    { key: 'innerRatio', label: 'Ring: indre radius', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.35, showIf: { layout: 'ring' } },
    { key: 'heading1', label: 'Brudd (gjør flettet til knuter)', type: 'heading' },
    { key: 'breaks', label: 'Mønster for brudd', type: 'select', options: ['none', 'random', 'concentric', 'cross', 'checker', 'diamond', 'stripes', 'spokes'], labels: { none: 'Ingen (ren flette)', random: 'Tilfeldig', concentric: 'Konsentriske ringer', cross: 'Kors', checker: 'Rutemønster', diamond: 'Ruter på skrå (diamant)', stripes: 'Striper', spokes: 'Eiker (ring)' }, default: 'random' },
    { key: 'breakChance', label: 'Tilfeldig: andel brudd', type: 'range', min: 0, max: 0.8, step: 0.01, default: 0.25, showIf: { breaks: 'random' } },
    { key: 'breakEvery', label: 'Avstand mellom brudd (ruter)', type: 'range', min: 2, max: 10, step: 1, default: 3, showIf: { breaks: (v) => v !== 'none' && v !== 'random' } },
    { key: 'breakDirection', label: 'Bruddretning', type: 'select', options: ['mixed', 'horizontal', 'vertical'], labels: { mixed: 'Begge', horizontal: 'Vannrette', vertical: 'Loddrette' }, default: 'mixed', showIf: { breaks: '!none' } },
    { key: 'symmetry', label: 'Symmetri', type: 'select', options: ['none', 'mirror-h', 'mirror-v', 'mirror-both', 'rot2'], labels: { none: 'Ingen', 'mirror-h': 'Speilet venstre–høyre', 'mirror-v': 'Speilet opp–ned', 'mirror-both': 'Speilet begge veier', rot2: 'Dreid 180°' }, default: 'mirror-both', showIf: { breaks: 'random' } },
    { key: 'heading2', label: 'Bånd', type: 'heading' },
    { key: 'bandWidth', label: 'Båndbredde (andel av ruten)', type: 'range', min: 0.08, max: 0.8, step: 0.01, default: 0.38 },
    { key: 'linesInBand', label: 'Streker i båndet (1 = én linje, 2 = kanter)', type: 'range', min: 1, max: 9, step: 1, default: 2 },
    { key: 'weave', label: 'Over og under (åpning i kryssene)', type: 'checkbox', default: true },
    { key: 'gapMm', label: 'Luft rundt kryssene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.6, showIf: { weave: true } },
    { key: 'curvature', label: 'Rundhet i buene', type: 'range', min: 0.2, max: 1.2, step: 0.01, default: 0.62 },
    { key: 'cornerStyle', label: 'Vendinger ved randen', type: 'select', options: ['round', 'pointed'], labels: { round: 'Runde', pointed: 'Spisse' }, default: 'round' },
    { key: 'showGrid', label: 'Vis grunnrutenettet (hjelpelinjer)', type: 'checkbox', default: false },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'per-strand', 'edges-inner'], labels: { single: 'Ett lag', 'per-strand': 'Hver løkke sin penn', 'edges-inner': 'Båndkanter og indre streker hver for seg' }, default: 'single' },
  ],
  presets: {
    plait: { layout: 'panel', breaks: 'none', cols: 6, bandWidth: 0.4, linesInBand: 2, symmetry: 'none' },
    panel: { layout: 'panel', breaks: 'random', breakChance: 0.25, symmetry: 'mirror-both', cols: 8, linesInBand: 2, bandWidth: 0.38 },
    quatrefoil: { layout: 'panel', breaks: 'checker', breakEvery: 2, symmetry: 'none', cols: 8, bandWidth: 0.42, linesInBand: 2 },
    frame: { layout: 'frame', frameCells: 2, breaks: 'stripes', breakEvery: 3, cols: 16, symmetry: 'mirror-both', bandWidth: 0.4, linesInBand: 2 },
    ring: { layout: 'ring', sectors: 24, rings: 2, innerRatio: 0.55, breaks: 'spokes', breakEvery: 2, bandWidth: 0.4, linesInBand: 2 },
    rosette: { layout: 'ring', sectors: 16, rings: 3, innerRatio: 0.3, breaks: 'random', breakChance: 0.22, symmetry: 'none', bandWidth: 0.36, linesInBand: 2 },
    triangle: { layout: 'triangle', cols: 8, breaks: 'none', bandWidth: 0.36, linesInBand: 2 },
  },
};

const rot = ([x, y]) => [-y, x];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

// ---------------------------------------------------------------- grunnrutenett

/** Lager grunngrafen: punkter, kanter { a, b, border, key, sym } i enhetskoordinater. */
function buildBase(p, b) {
  const V = [];
  const E = [];
  const vid = new Map();
  const vert = (key, x, y) => {
    if (!vid.has(key)) {
      vid.set(key, V.length);
      V.push([x, y]);
    }
    return vid.get(key);
  };
  const edge = (a, c, info) => E.push({ a, b: c, ...info });

  if (p.layout === 'ring') {
    const S = Math.max(4, Math.round(p.sectors));
    const R = Math.max(1, Math.round(p.rings));
    const r0 = Math.max(0, Math.min(0.9, p.innerRatio));
    const radius = (i) => r0 + ((1 - r0) * i) / R;
    const inner0 = radius(0) < 1e-6; // ingen hull: alle eiker møtes i midten
    const pt = (i, k) => (i === 0 && inner0 ? vert('c', 0, 0) : vert(`${i},${k}`, radius(i) * Math.cos((k / S) * Math.PI * 2), radius(i) * Math.sin((k / S) * Math.PI * 2)));
    for (let i = 0; i <= R; i++)
      for (let k = 0; k < S; k++) {
        if (!(i === 0 && inner0)) edge(pt(i, k), pt(i, (k + 1) % S), { border: i === 0 || i === R, kind: 'c', i, k, S, R });
        if (i < R) edge(pt(i, k), pt(i + 1, k), { border: false, kind: 'r', i, k, S, R });
      }
    return { V, E, aspect: 1 };
  }

  if (p.layout === 'triangle') {
    const cols = Math.max(2, Math.round(p.cols));
    const h = Math.sqrt(3) / 2;
    const rows = p.squareCells ? Math.max(2, Math.round((b.h / b.w) * cols / h)) : Math.max(2, Math.round(p.rows));
    const pt = (i, j) => vert(`${i},${j}`, i + (j % 2 ? 0.5 : 0), j * h);
    const inRange = (i, j) => i >= 0 && j >= 0 && j <= rows && i <= cols - (j % 2 ? 1 : 0);
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        if (!inRange(i, j)) continue;
        const odd = j % 2;
        if (inRange(i + 1, j)) edge(pt(i, j), pt(i + 1, j), { border: j === 0 || j === rows, kind: 'h', i, j, cols, rows });
        const dl = odd ? [i, j + 1] : [i - 1, j + 1];
        const dr = odd ? [i + 1, j + 1] : [i, j + 1];
        if (inRange(dl[0], dl[1])) edge(pt(i, j), pt(dl[0], dl[1]), { border: !odd && i === 0, kind: 'dl', i, j, cols, rows });
        if (inRange(dr[0], dr[1])) edge(pt(i, j), pt(dr[0], dr[1]), { border: !odd && i === cols, kind: 'dr', i, j, cols, rows });
      }
    // Randkanter: kanter som bare har én trekant ved siden av seg
    markBorderByFaces(V, E);
    return { V, E, aspect: cols / (rows * h) };
  }

  // Rektangulært panel eller ramme
  const cols = Math.max(2, Math.round(p.cols));
  const rows = p.squareCells ? Math.max(2, Math.round((b.h / b.w) * cols)) : Math.max(2, Math.round(p.rows));
  const fc = Math.max(1, Math.round(p.frameCells));
  const inFrame = (x, y) => p.layout !== 'frame' || x <= fc || y <= fc || x >= cols - fc || y >= rows - fc;
  // En rute (x..x+1, y..y+1) er med hvis den ligger i rammen
  const cellOn = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && (p.layout !== 'frame' || x < fc || y < fc || x >= cols - fc || y >= rows - fc);
  for (let y = 0; y <= rows; y++)
    for (let x = 0; x <= cols; x++) {
      if (x < cols) {
        const up = cellOn(x, y - 1), dn = cellOn(x, y);
        if (up || dn) edge(vert(`${x},${y}`, x, y), vert(`${x + 1},${y}`, x + 1, y), { border: up !== dn, kind: 'h', x, y, cols, rows });
      }
      if (y < rows) {
        const lf = cellOn(x - 1, y), rt = cellOn(x, y);
        if (lf || rt) edge(vert(`${x},${y}`, x, y), vert(`${x},${y + 1}`, x, y + 1), { border: lf !== rt, kind: 'v', x, y, cols, rows });
      }
    }
  void inFrame;
  return { V, E, aspect: cols / rows };
}

// Trekantgitter: finn randkanter ved å telle trekanter rundt hver kant
function markBorderByFaces(V, E) {
  const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  const adj = new Map();
  const idx = new Map();
  E.forEach((e, k) => {
    idx.set(key(e.a, e.b), k);
    if (!adj.has(e.a)) adj.set(e.a, new Set());
    if (!adj.has(e.b)) adj.set(e.b, new Set());
    adj.get(e.a).add(e.b);
    adj.get(e.b).add(e.a);
  });
  const count = new Array(E.length).fill(0);
  E.forEach((e, k) => {
    for (const c of adj.get(e.a)) if (c !== e.b && adj.get(e.b).has(c)) count[k]++;
  });
  E.forEach((e, k) => (e.border = count[k] < 2));
}

// ---------------------------------------------------------------- brudd

function isBreak(e, p, seed) {
  // Randkantene beholdes: der vender båndene mykt mot nabokrysset
  if (e.border) return false;
  const mode = p.breaks;
  if (mode === 'none') return false;
  const every = Math.max(2, Math.round(p.breakEvery));
  const dirOk = (horizontal) => p.breakDirection === 'mixed' || (p.breakDirection === 'horizontal') === horizontal;

  if (e.kind === 'c' || e.kind === 'r') {
    // Polart rutenett
    const { i, k, S } = e;
    if (mode === 'spokes') return e.kind === 'r' && k % every === 0;
    if (mode === 'concentric') return e.kind === 'c' && i % every === 0 && (k % 2 === 0);
    if (mode === 'checker' || mode === 'diamond') return (e.kind === 'c' ? i + k : i + k + 1) % every === 0 && (i + k) % 2 === 0;
    if (mode === 'stripes' || mode === 'cross') return e.kind === 'r' && k % Math.max(2, Math.round(S / every)) === 0;
    // tilfeldig, med rotasjonssymmetri rundt (samme mønster i hver sektor-gruppe)
    const per = p.symmetry === 'none' ? S : Math.max(1, Math.round(S / every));
    const kk = k % per;
    return rand(seed, `${e.kind}${i},${kk}`) < p.breakChance;
  }

  if (e.kind === 'dl' || e.kind === 'dr') {
    if (mode === 'random') return rand(seed, `${e.kind}${e.i},${e.j}`) < p.breakChance;
    if (mode === 'stripes') return e.j % every === 0 && e.kind === 'dl';
    return (e.i + e.j) % every === 0 && e.kind === 'dr';
  }
  if (e.kind === 'h' && e.j !== undefined) {
    if (mode === 'random') return rand(seed, `h${e.i},${e.j}`) < p.breakChance;
    if (mode === 'stripes' || mode === 'concentric') return e.j % every === 0;
    return (e.i + e.j) % every === 0;
  }

  // Rektangulært rutenett: x, y er kantens startpunkt; h går langs x, v langs y
  const { x, y, cols, rows } = e;
  const horizontal = e.kind === 'h';
  if (!dirOk(horizontal)) return false;
  // Midtpunktet til kanten, for symmetri
  const mx = horizontal ? x + 0.5 : x;
  const my = horizontal ? y : y + 0.5;
  switch (mode) {
    case 'concentric': {
      const d = Math.min(mx, my, cols - mx, rows - my);
      const ring = Math.round(d);
      const onRing = Math.abs(d - ring) < 0.01 && ring % every === 0;
      // brudd langs ringen, men la noen kanter stå så knutene henger sammen
      return onRing && Math.floor((horizontal ? mx : my) + 0.5) % 2 === 0;
    }
    case 'cross': {
      const cx = cols / 2, cy = rows / 2;
      return (horizontal && Math.abs(mx - cx) < 0.6 && Math.round(my) % every === 0) || (!horizontal && Math.abs(my - cy) < 0.6 && Math.round(mx) % every === 0) || (horizontal ? Math.abs(my - cy) < 0.01 : Math.abs(mx - cx) < 0.01);
    }
    case 'checker':
      return horizontal ? y % every === 0 && Math.floor(x / every) % 2 === 0 : x % every === 0 && Math.floor(y / every) % 2 === 1;
    case 'diamond': {
      const s = Math.round(mx + my), d = Math.round(mx - my);
      return horizontal ? ((s % every) + every) % every === 0 : ((d % every) + every) % every === 0;
    }
    case 'stripes':
      return horizontal ? y % every === 0 && y > 0 && y < rows : false;
    case 'random':
    default: {
      // Kanonisk kant under valgt symmetri, så speilbildet får samme brudd
      let ax = mx, ay = my;
      const sym = p.symmetry;
      if (sym === 'mirror-h' || sym === 'mirror-both') ax = Math.min(ax, cols - ax);
      if (sym === 'mirror-v' || sym === 'mirror-both') ay = Math.min(ay, rows - ay);
      if (sym === 'rot2') {
        const bx = cols - mx, by = rows - my;
        if (bx < ax || (bx === ax && by < ay)) { ax = bx; ay = by; }
      }
      return rand(seed, `${horizontal ? 'h' : 'v'}${ax},${ay}`) < p.breakChance;
    }
  }
}

/**
 * Rydder i bruddene så knutene blir pene: ingen punkter med bare én kant igjen
 * (gir krøller), og ved tilfeldige brudd ingen brudd helt inntil randen eller
 * parallelt med et brudd i naboruten (gir smale linser).
 */
function cleanBreaks(V, E, p) {
  const deg = new Array(V.length).fill(0);
  for (const e of E) if (!e.broken) { deg[e.a]++; deg[e.b]++; }
  const rect = E.length && (E[0].kind === 'h' || E[0].kind === 'v') && E[0].x !== undefined;
  const at = new Map();
  if (rect) for (const e of E) at.set(`${e.kind}${e.x},${e.y}`, e);
  const onBorder = (e) => rect && (e.x === 0 || e.y === 0 || e.x + (e.kind === 'h' ? 1 : 0) === e.cols || e.y + (e.kind === 'v' ? 1 : 0) === e.rows);
  // Gjenopprett først alle brudd, og legg dem på igjen ett og ett med kontroll
  const wanted = E.filter((e) => e.broken);
  for (const e of wanted) { e.broken = false; deg[e.a]++; deg[e.b]++; }
  for (const e of wanted) {
    if (deg[e.a] <= 2 || deg[e.b] <= 2) continue;
    if (p.breaks === 'random' && rect) {
      if (onBorder(e) || (e.kind === 'h' && (e.y === 0 || e.y === e.rows)) || (e.kind === 'v' && (e.x === 0 || e.x === e.cols))) continue;
      const opp = e.kind === 'h' ? [`h${e.x},${e.y - 1}`, `h${e.x},${e.y + 1}`] : [`v${e.x - 1},${e.y}`, `v${e.x + 1},${e.y}`];
      if (opp.some((k) => at.get(k)?.broken)) continue;
    }
    e.broken = true;
    deg[e.a]--; deg[e.b]--;
  }
}

function rand(seed, key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (hashSeed(seed, h >>> 0) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- medialgraf og bånd

function traceStrands(V, E) {
  const live = E.map((e, k) => k).filter((k) => !E[k].broken);
  // Rotasjon rundt hvert punkt (stigende vinkel) over kantene som er med
  const around = new Map();
  for (const k of live) {
    const e = E[k];
    for (const [v, w] of [[e.a, e.b], [e.b, e.a]]) {
      if (!around.has(v)) around.set(v, []);
      const d = sub(V[w], V[v]);
      around.get(v).push({ k, ang: Math.atan2(d[1], d[0]) });
    }
  }
  for (const list of around.values()) list.sort((m, n) => m.ang - n.ang);
  // Alle kanter rundt hvert punkt, også de brutte (for å vite hvilke brudd båndet svinger rundt)
  const aroundAll = new Map();
  E.forEach((e, k) => {
    for (const [v, w] of [[e.a, e.b], [e.b, e.a]]) {
      if (!aroundAll.has(v)) aroundAll.set(v, []);
      const d = sub(V[w], V[v]);
      aroundAll.get(v).push({ k, ang: Math.atan2(d[1], d[0]) });
    }
  });
  for (const list of aroundAll.values()) list.sort((m, n) => m.ang - n.ang);
  const other = (e, v) => (E[e].a === v ? E[e].b : E[e].a);
  const mid = (e) => mul(add(V[E[e].a], V[E[e].b]), 0.5);
  const normal = (e) => rot(unit(sub(V[E[e].b], V[E[e].a])));
  const tangent = (e, v, s) => unit(add(unit(sub(V[v], mid(e))), mul(normal(e), s)));
  const step = (e, v, s) => {
    const dv = unit(sub(V[other(e, v)], V[v]));
    const ccw = cross(dv, mul(normal(e), s)) > 0;
    const list = around.get(v);
    const i = list.findIndex((o) => o.k === e);
    const e2 = list[(i + (ccw ? 1 : list.length - 1)) % list.length].k;
    // Brutte kanter mellom e og e2 (i den retningen båndet svinger)
    const all = aroundAll.get(v);
    const skip = [];
    let j = all.findIndex((o) => o.k === e);
    for (let g = 0; g < all.length; g++) {
      j = (j + (ccw ? 1 : all.length - 1)) % all.length;
      if (all[j].k === e2) break;
      if (E[all[j].k].broken) skip.push(all[j].k);
    }
    const w = other(e2, v);
    const d2 = unit(sub(V[w], V[v]));
    const exitN = ccw ? rot(d2) : mul(rot(d2), -1);
    const s2 = dot(exitN, normal(e2)) >= 0 ? 1 : -1;
    return [e2, w, s2, { skip, ccw }];
  };
  const keyOf = (e, v, s) => `${e}|${v}|${s}`;
  const seen = new Set();
  const strands = [];
  for (const k of live)
    for (const v of [E[k].a, E[k].b])
      for (const s of [1, -1]) {
        if (seen.has(keyOf(k, v, s))) continue;
        const states = [];
        let st = [k, v, s];
        for (let guard = 0; guard < E.length * 4 + 10; guard++) {
          const kk = keyOf(st[0], st[1], st[2]);
          if (seen.has(kk)) break;
          seen.add(kk);
          // Samme bånd i motsatt retning
          seen.add(keyOf(st[0], other(st[0], st[1]), -st[2]));
          const nx = step(st[0], st[1], st[2]);
          states.push([st[0], st[1], st[2], nx[3]]);
          st = nx;
        }
        if (states.length) strands.push(states.map(([e, vv, ss, turn]) => ({ e, p: mid(e), t: tangent(e, vv, ss), v: vv, skip: turn ? turn.skip : [], ccw: turn ? turn.ccw : true, next: null })));
      }
  return strands;
}

/** Punktet mellom a (ute) og b (inne) der grensen går, funnet ved halvering. */
function bisect(a, b, isInside) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 14; k++) {
    const m = (lo + hi) / 2;
    if (isInside([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m])) hi = m;
    else lo = m;
  }
  return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo];
}

/**
 * Fjerner små løkker (svalehaler) som oppstår når kanten av et bredt bånd forskyves inn i en
 * trang sving. Returnerer [{ q, i }] der i er punktnummeret på senterlinjen.
 */
function removeLoops(pl, win = 40) {
  const out = pl.map((q, i) => ({ q, i }));
  const segX = (a, b, c, d) => {
    const r = sub(b, a), s2 = sub(d, c);
    const den = cross(r, s2);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s2) / den;
    const u = cross(sub(c, a), r) / den;
    return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9 ? add(a, mul(r, t)) : null;
  };
  for (let i = 0; i + 1 < out.length; i++) {
    for (let j = Math.min(out.length - 2, i + win); j >= i + 2; j--) {
      const x = segX(out[i].q, out[i + 1].q, out[j].q, out[j + 1].q);
      if (x) {
        out.splice(i + 1, j - i, { q: x, i: out[i + 1].i });
        break;
      }
    }
  }
  // Små pigger der kanten snur nesten helt (rester av en løkke som ikke krysset seg selv)
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 1; i + 1 < out.length; i++) {
      const u = unit(sub(out[i].q, out[i - 1].q));
      const w = unit(sub(out[i + 1].q, out[i].q));
      if (dot(u, w) < -0.3) {
        out.splice(i, 1);
        changed = true;
        i--;
      }
    }
    if (!changed) break;
  }
  return out;
}

function bezier(p0, p1, p2, p3, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / n, u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

export function generate({ boundsMm: b, params: p, rng }) {
  const seed = (rng.int(1, 2 ** 30) ^ 0x5bd1e995) >>> 0;
  const { V, E, aspect } = buildBase(p, b);
  for (const e of E) e.broken = isBreak(e, p, seed);
  cleanBreaks(V, E, p);

  // Skaler grunnrutenettet inn i tegneområdet (med plass til båndet ytterst)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of V) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // Plass til vendingene ytterst: omtrent en halv rute
  let ul = 0;
  for (const e of E) ul += len(sub(V[e.a], V[e.b]));
  const pad = 0.6 * (ul / Math.max(1, E.length));
  const s = Math.min(b.w / (x1 - x0 + 2 * pad), b.h / (y1 - y0 + 2 * pad));
  const ox = b.x + (b.w - (x1 - x0) * s) / 2 - x0 * s;
  const oy = b.y + (b.h - (y1 - y0) * s) / 2 - y0 * s;
  for (const v of V) { v[0] = ox + v[0] * s; v[1] = oy + v[1] * s; }
  void aspect;

  // Typisk kantlengde i mm (til båndbredde og kurver)
  // Nedre kvartil, så båndet får plass også der rutene er små (innerst i en ring)
  const lens = E.filter((e) => !e.broken).map((e) => len(sub(V[e.a], V[e.b]))).sort((m, n) => m - n);
  const cell = lens.length ? lens[Math.floor(lens.length * 0.25)] : 10;
  const bandW = p.bandWidth * cell;
  const strands = traceStrands(V, E);

  // Over/under: samme «håndretning» i alle kryss gir en vekselvis flette (over, under, over ...).
  // Båndet som ligger 45° mot klokka fra kanten, går over.
  for (const st of strands)
    for (const c of st) {
      const e = E[c.e];
      const d = unit(sub(V[e.b], V[e.a]));
      const diag = unit(add(d, rot(d)));
      c.over = dot(diag, c.t) ** 2 > 0.5;
    }

  const N = 24;
  const curv = p.curvature;
  const main = [], inner = [], perStrand = [];
  const lines = Math.max(1, Math.round(p.linesInBand));
  const offsets = lines === 1 ? [0] : Array.from({ length: lines }, (_, i) => -bandW / 2 + (bandW * i) / (lines - 1));

  // Hjelpepunkter når båndet svinger rundt et punkt: på hver bruddlinje (så bånd fra hver side av
  // bruddet holder avstand), og i store sving (som rundt hjørnene) så buen blir rund og jevn.
  const turnWaypoints = (a, c) => {
    const v0 = V[a.v];
    const ea = E[a.e], ec = E[c.e];
    const dirTo = (k) => {
      const ed = E[k];
      const w = ed.a === a.v ? ed.b : ed.a;
      return { k, u: unit(sub(V[w], v0)), L: len(sub(V[w], v0)) };
    };
    if (!(ea.a === a.v || ea.b === a.v) || !(ec.a === a.v || ec.b === a.v)) return [];
    const sgn = a.ccw ? 1 : -1;
    const seq = [dirTo(a.e), ...a.skip.map(dirTo), dirTo(c.e)];
    // Vinkler i svingretningen, fra første kant
    const ang0 = Math.atan2(seq[0].u[1], seq[0].u[0]);
    let prev = 0;
    const angs = seq.map((d, i) => {
      if (i === 0) return 0;
      let t = (Math.atan2(d.u[1], d.u[0]) - ang0) * sgn;
      while (t <= prev + 1e-9) t += Math.PI * 2;
      prev = t;
      return t;
    });
    const out = [];
    const Lref = (seq[0].L + seq[seq.length - 1].L) / 2;
    const radius = (Lb) => Math.max(0.2 * Lb, Math.min(0.42 * Lb, 0.5 * Lb - 0.5 * (bandW + Math.max(0, p.gapMm)) - 0.05 * Lb));
    const addAt = (t, r) => {
      const ang = ang0 + t * sgn;
      const u = [Math.cos(ang), Math.sin(ang)];
      out.push({ p: add(v0, mul(u, r)), t: mul(rot(u), sgn) });
    };
    for (let i = 0; i + 1 < seq.length; i++) {
      const gap = angs[i + 1] - angs[i];
      const extra = Math.max(0, Math.ceil(gap / (Math.PI / 2) - 0.25) - 1);
      for (let k = 1; k <= extra; k++) addAt(angs[i] + (gap * k) / (extra + 1), radius(Lref));
      if (i + 1 < seq.length - 1) addAt(angs[i + 1], radius(seq[i + 1].L));
    }
    return out;
  };

  // 1) Senterlinje for hver løkke som lukket kurve, med buelengde og punktnummer ved hvert kryss
  const paths = strands.map((st) => {
    const pts = [];
    const crossAt = [];
    const n = st.length;
    for (let i = 0; i < n; i++) {
      const a = st[i], c = st[(i + 1) % n];
      const d = len(sub(c.p, a.p));
      let L = curv * Math.max(d * 0.55, cell * 0.42);
      if (d < 1e-6) L = curv * cell * 0.95; // vending rundt et endepunkt
      if (p.cornerStyle === 'pointed' && d < 1e-6) {
        const tip = V[a.v];
        crossAt.push(pts.length);
        pts.push(a.p);
        const inPts = bezier(a.p, add(a.p, mul(a.t, L * 0.5)), tip, tip, N / 2);
        pts.push(...inPts.slice(1), tip);
        const outPts = bezier(tip, tip, sub(c.p, mul(c.t, L * 0.5)), c.p, N / 2);
        pts.push(...outPts.slice(1));
        continue;
      }
      crossAt.push(pts.length);
      const way = turnWaypoints(a, c);
      if (way.length) {
        const chain = [{ p: a.p, t: a.t }, ...way, { p: c.p, t: c.t }];
        for (let q = 0; q + 1 < chain.length; q++) {
          const A = chain[q], B = chain[q + 1];
          const Lq = curv * 0.62 * len(sub(B.p, A.p));
          pts.push(...bezier(A.p, add(A.p, mul(A.t, Lq)), sub(B.p, mul(B.t, Lq)), B.p, Math.max(8, Math.round(N * 0.7))));
        }
      } else pts.push(...bezier(a.p, add(a.p, mul(a.t, L)), sub(c.p, mul(c.t, L)), c.p, N));
    }
    pts.push(pts[0]);
    const sArr = [0];
    for (let i = 1; i < pts.length; i++) sArr.push(sArr[i - 1] + len(sub(pts[i], pts[i - 1])));
    const nrm = pts.map((_, i) => {
      const a = pts[i === 0 ? pts.length - 2 : i - 1];
      const c = pts[i === pts.length - 1 ? 1 : i + 1];
      return rot(unit(sub(c, a)));
    });
    return { st, pts, crossAt, sArr, total: sArr[sArr.length - 1], nrm };
  });

  // 2) Hvem går over i hvert kryss: den lokale biten av over-båndets midtlinje
  // Hvert kryss virker bare halvveis til nabokryssene langs båndet (viktig der kryssene ligger tett)
  for (const P of paths) {
    const n = P.crossAt.length;
    const sc = P.crossAt.map((ix) => P.sArr[ix]);
    P.halfPrev = sc.map((sv, i) => ((sv - sc[(i - 1 + n) % n] + P.total) % P.total || P.total) / 2);
    P.halfNext = sc.map((sv, i) => ((sc[(i + 1) % n] - sv + P.total) % P.total || P.total) / 2);
  }
  const overAt = new Map();
  paths.forEach((P) =>
    P.st.forEach((c, i) => {
      if (c.over) overAt.set(c.e, { P, idx: P.crossAt[i], ci: i });
    })
  );
  const cutR = (lines === 1 ? 0 : bandW / 2) + Math.max(0, p.gapMm);
  // Hvor langt fra krysset en åpning kan nå (også når båndene krysser skrått)
  const reach = (cutR + bandW / 2) * 2 + 1;
  const localPiece = ({ P, idx, ci }) => {
    const s0 = P.sArr[idx];
    const back = Math.min(reach, P.halfPrev[ci]);
    const fwd = Math.min(reach, P.halfNext[ci]);
    const out = [];
    const m = P.pts.length - 1;
    // Bakover fra krysset, så fremover (rundt løkken)
    for (let k = -1; k >= -m; k--) {
      const j = (((idx + k) % m) + m) % m;
      const ds = (s0 - P.sArr[j] + P.total) % P.total;
      if (ds > back) break;
      out.unshift(P.pts[j]);
    }
    for (let k = 0; k <= m; k++) {
      const j = (idx + k) % m;
      const ds = (P.sArr[j] - s0 + P.total) % P.total;
      if (k > 0 && ds > fwd) break;
      out.push(P.pts[j]);
    }
    return out;
  };
  const distToPl = (q, pl) => {
    let best = Infinity;
    for (let i = 0; i + 1 < pl.length; i++) {
      const a = pl[i], b2 = pl[i + 1];
      const ab = sub(b2, a);
      const t = Math.max(0, Math.min(1, dot(sub(q, a), ab) / (dot(ab, ab) || 1)));
      best = Math.min(best, len(sub(q, add(a, mul(ab, t)))));
    }
    return best;
  };

  // 3) Kantlinjer: forskjøvet senterlinje, løkker i trange vendinger fjernet, og åpninger klippet
  //    geometrisk mot over-båndet (så under-båndets kanter stopper akkurat ved over-båndets kant)
  paths.forEach((P) => {
    const { st, pts, crossAt, sArr, total, nrm } = P;
    const unders = p.weave ? st.map((c, i) => ({ c, i, s: sArr[crossAt[i]] })).filter(({ c }) => !c.over) : [];
    const pieces = unders.map(({ c, i, s }) => ({ s, back: Math.min(reach, P.halfPrev[i]), fwd: Math.min(reach, P.halfNext[i]), pl: overAt.has(c.e) ? localPiece(overAt.get(c.e)) : [] }));
    const mine = [];
    offsets.forEach((off, oi) => {
      const raw = pts.map((q, i) => add(q, mul(nrm[i], off)));
      const ring = removeLoops(raw);
      // Buelengde langs senterlinjen for hvert punkt (til å finne nærmeste kryss)
      const sOf = ring.map((r) => sArr[Math.min(sArr.length - 1, r.i)]);
      const near = (sv) => pieces.filter(({ s, back, fwd }) => {
        const ahead = (sv - s + total) % total; // fremover fra krysset
        return ahead <= fwd || total - ahead <= back;
      });
      const inside = (q, sv) => near(sv).some(({ pl }) => pl.length >= 2 && distToPl(q, pl) < cutR);
      const flags = ring.map((r, i) => inside(r.q, sOf[i]));
      const runs = [];
      let cur = [];
      for (let i = 0; i < ring.length; i++) {
        if (flags[i]) {
          if (cur.length) {
            // Finn nøyaktig kant mellom forrige (ute) og dette punktet (inne)
            cur.push(bisect(ring[i - 1].q, ring[i].q, (q) => inside(q, sOf[i])));
            if (cur.length >= 2) runs.push(cur);
            cur = [];
          }
          continue;
        }
        if (!cur.length && i > 0 && flags[i - 1]) cur.push(bisect(ring[i].q, ring[i - 1].q, (q) => inside(q, sOf[i])));
        cur.push(ring[i].q);
      }
      if (cur.length >= 2) runs.push(cur);
      // Lukket løkke: slå sammen siste og første bit hvis den ikke ble brutt i startpunktet
      if (runs.length > 1 && !flags[0] && !flags[ring.length - 1]) {
        const first = runs.shift();
        runs[runs.length - 1] = runs[runs.length - 1].concat(first.slice(1));
      }
      const edgeLine = oi === 0 || oi === offsets.length - 1;
      for (const pl of runs) {
        if (len(sub(pl[pl.length - 1], pl[0])) < 0.15 && pl.length < 4) continue;
        mine.push(pl);
        if (p.layerMode === 'edges-inner' && !edgeLine) inner.push(pl);
        else main.push(pl);
      }
    });
    perStrand.push(mine);
  });

  // Tilpass til tegneområdet hvis vendingene ytterst stikker utenfor
  {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const pl of main.concat(inner)) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const k = Math.min(1, b.w / Math.max(1e-9, x1 - x0), b.h / Math.max(1e-9, y1 - y0));
    if (k < 1 || x0 < b.x || y0 < b.y || x1 > b.x + b.w || y1 > b.y + b.h) {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const tx = b.x + b.w / 2, ty = b.y + b.h / 2;
      // Punktene kan være delt mellom polylinjer: flytt hvert punkt bare én gang
      const pts = new Set();
      for (const pl of main.concat(inner)) for (const q of pl) pts.add(q);
      for (const q of pts) { q[0] = tx + (q[0] - cx) * k; q[1] = ty + (q[1] - cy) * k; }
      for (const v of V) { v[0] = tx + (v[0] - cx) * k; v[1] = ty + (v[1] - cy) * k; }
    }
  }

  const gridLines = [];
  if (p.showGrid) for (const e of E) gridLines.push([V[e.a].slice(), V[e.b].slice()]);

  const layers = [];
  if (p.layerMode === 'per-strand') {
    const n = Math.max(1, p.layerCount || 1);
    const by = Array.from({ length: n }, () => []);
    perStrand.forEach((pls, i) => by[i % n].push(...pls));
    by.forEach((pls, i) => pls.length && layers.push({ layerIndex: i, name: `Løkker ${i + 1}`, polylines: pls }));
  } else {
    layers.push({ layerIndex: 0, name: 'Knuter', polylines: main });
    if (inner.length) layers.push({ layerIndex: 1, name: 'Indre streker', polylines: inner });
  }
  if (gridLines.length) layers.push({ layerIndex: layers.length, name: 'Rutenett', color: '#bbbbbb', polylines: gridLines });
  return layers;
}
