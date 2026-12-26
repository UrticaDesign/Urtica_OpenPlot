// core/makerspace.js
// Fase 11 «Eksperimentelt»: bruer fra tegningen til andre makerspace-maskiner.
// Laserkutter (SVG/DXF med kutt- og rillelag), vinylkutter (HPGL/SVG/DXF med lukkede konturer,
// overkutt og lukeramme), print-and-cut (kontur rundt tegningen + hjørnemerker), CNC-fres
// (G-code med dybde per lag og flere dybdepass) og broderimaskin (DST, PES, EXP, JEF).
// DOM-fri og ren: alle funksjoner tar ferdig klipte lag i mm (origo oppe til venstre).
//
// Formatene for brodering (DST/Tajima, EXP/Melco og PES/PEC fra Brother) følger beskrivelsen i
// pyembroidery (MIT-lisens, https://github.com/EmbroidePy/pyembroidery). Koden her er skrevet på nytt.

import { isolines, polygonArea } from './marchingSquares.js';
import { chaikin, simplify } from './polyline.js';

const f3 = (v) => {
  const s = v.toFixed(3);
  return s.replace(/0+$/, '').replace(/\.$/, '') || '0';
};
const usable = (layers) => layers.filter((l) => l.polylines && l.polylines.some((pl) => pl.length >= 2)).slice().sort((a, b) => a.layerIndex - b.layerIndex);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const plLength = (pl) => {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += dist(pl[i - 1], pl[i]);
  return s;
};

// ---------------------------------------------------------------- geometri

/** Er polylinjen lukket (endene møtes innen tol mm, og den har areal)? */
export function isClosedPath(pl, tol = 0.05) {
  return pl.length >= 4 && dist(pl[0], pl[pl.length - 1]) <= tol;
}

function bbox(pl) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pl) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Sorterer lukkede konturer slik at de som ligger inni andre kuttes først (hull før omriss).
 * Ellers kan en del falle ut eller flytte seg før hullet er kuttet.
 */
export function innerFirst(paths) {
  const info = paths.map((pl) => ({ pl, b: bbox(pl), depth: 0 }));
  for (const a of info) {
    const [px, py] = a.pl[0];
    for (const b of info) {
      if (a === b) continue;
      if (a.b.x0 < b.b.x0 || a.b.y0 < b.b.y0 || a.b.x1 > b.b.x1 || a.b.y1 > b.b.y1) continue;
      if (pointInPolygon(px, py, b.pl)) a.depth++;
    }
  }
  return info.sort((a, b) => b.depth - a.depth).map((i) => i.pl);
}

/** Deler lagene i lukkede og åpne linjer. */
export function splitClosedOpen(layers, tol = 0.05) {
  const closed = [];
  const open = [];
  for (const l of usable(layers))
    for (const pl of l.polylines) {
      if (pl.length < 2) continue;
      (isClosedPath(pl, tol) ? closed : open).push({ pl, layerIndex: l.layerIndex });
    }
  return { closed, open };
}

// ---------------------------------------------------------------- felles skrivere

/** Enkel SVG med navngitte Inkscape-lag, strekfarge og tynn strek (hårstrek for laser). */
export function groupsToSVG(groups, paper, { strokeMm = 0.025, title = 'Urtica OpenPlot' } = {}) {
  const W = f3(paper.widthMm);
  const H = f3(paper.heightMm);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">`,
    `<title>${esc(title)}</title>`,
  ];
  groups.forEach((g, k) => {
    if (!g.polylines.length && !g.fills?.length) return;
    out.push(`<g id="lag${k + 1}" inkscape:groupmode="layer" inkscape:label="${esc(g.name)}" fill="none" stroke="${g.color}" stroke-width="${g.strokeMm ?? strokeMm}" stroke-linecap="round" stroke-linejoin="round">`);
    for (const pl of g.polylines) {
      if (pl.length < 2) continue;
      const closed = isClosedPath(pl);
      const pts = closed ? pl.slice(0, -1) : pl;
      let d = `M${f3(pts[0][0])} ${f3(pts[0][1])}`;
      for (let i = 1; i < pts.length; i++) d += `L${f3(pts[i][0])} ${f3(pts[i][1])}`;
      if (closed) d += 'Z';
      out.push(`<path d="${d}"/>`);
    }
    for (const pl of g.fills || []) {
      let d = `M${f3(pl[0][0])} ${f3(pl[0][1])}`;
      for (let i = 1; i < pl.length; i++) d += `L${f3(pl[i][0])} ${f3(pl[i][1])}`;
      out.push(`<path d="${d}Z" fill="${g.color}" stroke="none"/>`);
    }
    out.push('</g>');
  });
  out.push('</svg>');
  return out.join('\n') + '\n';
}

/** DXF R12 med navngitte lag (POLYLINE/VERTEX), y speilet så origo blir nede til venstre. */
export function groupsToDXF(groups, paper) {
  const H = paper.heightMm;
  const used = groups.filter((g) => g.polylines.length);
  const o = [];
  const g = (code, val) => o.push(String(code), String(val));
  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$INSUNITS'); g(70, 4);
  g(9, '$EXTMIN'); g(10, 0); g(20, 0);
  g(9, '$EXTMAX'); g(10, f3(paper.widthMm)); g(20, f3(paper.heightMm));
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, used.length);
  for (const l of used) {
    g(0, 'LAYER'); g(2, l.dxfName); g(70, 0); g(62, l.aci ?? 7); g(6, 'CONTINUOUS');
  }
  g(0, 'ENDTAB');
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const l of used)
    for (const pl of l.polylines) {
      if (pl.length < 2) continue;
      const closed = isClosedPath(pl);
      const pts = closed ? pl.slice(0, -1) : pl;
      g(0, 'POLYLINE'); g(8, l.dxfName); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, closed ? 1 : 0);
      for (const [x, y] of pts) {
        g(0, 'VERTEX'); g(8, l.dxfName); g(10, f3(x)); g(20, f3(H - y)); g(30, 0);
      }
      g(0, 'SEQEND'); g(8, l.dxfName);
    }
  g(0, 'ENDSEC');
  g(0, 'EOF');
  return o.join('\n') + '\n';
}

// ---------------------------------------------------------------- laserkutter

export const LASER_COLORS = { cut: '#ff0000', score: '#0000ff' };

/**
 * Deler tegningen i kutt (rød) og rill/vektorgravering (blå).
 * assign: 'auto' = lukkede former kuttes, åpne linjer rilles; 'layer' = ett lag kuttes, resten rilles;
 * 'all-score' = alt rilles; 'all-cut' = alt kuttes.
 */
export function laserGroups(layers, { assign = 'auto', cutLayer = 1, innerFirstOrder = true } = {}) {
  const cut = [];
  const score = [];
  let openOnCut = 0;
  for (const l of usable(layers))
    for (const pl of l.polylines) {
      if (pl.length < 2) continue;
      const closed = isClosedPath(pl);
      let role;
      if (assign === 'all-score') role = 'score';
      else if (assign === 'all-cut') role = 'cut';
      else if (assign === 'layer') role = l.layerIndex === cutLayer - 1 ? 'cut' : 'score';
      else role = closed ? 'cut' : 'score';
      if (role === 'cut' && !closed) openOnCut++;
      (role === 'cut' ? cut : score).push(pl);
    }
  const closedCut = cut.filter((pl) => isClosedPath(pl));
  const openCut = cut.filter((pl) => !isClosedPath(pl));
  const orderedCut = [...openCut, ...(innerFirstOrder ? innerFirst(closedCut) : closedCut)];
  // Rill først, kutt til slutt: delene ligger stille til de skal kuttes løs
  return {
    groups: [
      { name: 'Rill og vektorgravering (blå)', color: LASER_COLORS.score, dxfName: 'RILL', aci: 5, polylines: score },
      { name: 'Kutt (rød)', color: LASER_COLORS.cut, dxfName: 'KUTT', aci: 1, polylines: orderedCut },
    ],
    stats: { cut: cut.length, score: score.length, openOnCut },
  };
}

// ---------------------------------------------------------------- vinylkutter

/** Lukket kontur med overkutt: kniven fortsetter litt forbi start så hjørnet slipper helt. */
function withOvercut(pl, mm) {
  if (!(mm > 0) || !isClosedPath(pl)) return pl;
  const out = pl.slice();
  let left = mm;
  for (let i = 1; i < pl.length && left > 0; i++) {
    const a = pl[i - 1];
    const b = pl[i];
    const d = dist(a, b);
    if (d >= left) {
      const t = left / d;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      left = 0;
    } else {
      out.push(b);
      left -= d;
    }
  }
  return out;
}

/**
 * Konturer til vinylkutter. source 'closed' tar bare lukkede former (åpne linjer kan ikke lukes),
 * små biter under minAreaMm2 fjernes, lukeramme rundt alt, og valgfrie lukelinjer.
 */
export function vinylPaths(layers, paper, { source = 'closed', minAreaMm2 = 1, overcutMm = 0.5, weedBox = true, weedMarginMm = 5, weedLines = false } = {}) {
  const { closed, open } = splitClosedOpen(layers);
  let paths = closed.map((c) => c.pl).filter((pl) => polygonArea(pl) >= minAreaMm2);
  const removedSmall = closed.length - paths.length;
  paths = innerFirst(paths);
  if (source === 'all') paths = [...open.map((o) => o.pl), ...paths];
  const all = paths.flat();
  const extras = [];
  if (all.length && (weedBox || weedLines)) {
    const b = bbox(all);
    const x0 = Math.max(0, b.x0 - weedMarginMm);
    const y0 = Math.max(0, b.y0 - weedMarginMm);
    const x1 = Math.min(paper.widthMm, b.x1 + weedMarginMm);
    const y1 = Math.min(paper.heightMm, b.y1 + weedMarginMm);
    if (weedLines) {
      // Lukelinjer: deler overskuddsvinylen i biter, men bare der linjen ikke krysser en form
      const midX = (x0 + x1) / 2;
      const midY = (y0 + y1) / 2;
      const cross = (seg) => paths.some((pl) => segHitsPath(seg, pl));
      for (const seg of [[[midX, y0], [midX, b.y0 - 0.5]], [[midX, b.y1 + 0.5], [midX, y1]], [[x0, midY], [b.x0 - 0.5, midY]], [[b.x1 + 0.5, midY], [x1, midY]]]) {
        if (dist(seg[0], seg[1]) > 1 && !cross(seg)) extras.push(seg);
      }
    }
    if (weedBox) extras.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
  }
  const cutPaths = [...paths.map((pl) => withOvercut(pl, overcutMm)), ...extras];
  return { paths: cutPaths, stats: { closed: closed.length, open: open.length, removedSmall, weed: extras.length } };
}

function segHitsPath([a, b], pl) {
  for (let i = 1; i < pl.length; i++) if (segIntersect(a, b, pl[i - 1], pl[i])) return true;
  return false;
}
function segIntersect(p1, p2, p3, p4) {
  const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
  if (d === 0) return false;
  const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
  const u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/** HPGL for vinylkutter: 40 enheter per mm, origo nede til venstre, én kniv. */
export function pathsToHPGL(paths, paper) {
  const H = paper.heightMm;
  const u = (v) => Math.round(v * 40);
  const out = ['IN;', 'SP1;'];
  for (const pl of paths) {
    if (pl.length < 2) continue;
    out.push(`PU${u(pl[0][0])},${u(H - pl[0][1])};`);
    out.push(`PD${pl.slice(1).map(([x, y]) => `${u(x)},${u(H - y)}`).join(',')};`);
  }
  out.push('PU;', 'SP0;');
  return out.join('\n') + '\n';
}

// ---------------------------------------------------------------- Silhouette Cameo

/** Fargekoder i DXF (ACI) som Silhouette Studio viser som ulike linjefarger. */
const SIL_ACI = [7, 1, 5, 3, 6, 4, 2, 30];

/**
 * Silhouette Cameo (Silhouette Studio). Basic-utgaven åpner DXF, Designer Edition og høyere også SVG.
 * use: 'cut' = lukkede former (eller alle linjer) kuttes; 'sketch' = Cameo tegner med Sketch-penn, ett lag per penn.
 */
export function silhouetteGroups(layers, { use = 'cut', source = 'closed', minAreaMm2 = 1 } = {}) {
  if (use === 'sketch') {
    const groups = usable(layers).map((l, k) => ({
      name: l.name || `Penn ${k + 1}`,
      color: l.color && l.color !== '#ffffff' ? l.color : '#000000',
      dxfName: `PENN_${k + 1}`,
      aci: SIL_ACI[k % SIL_ACI.length],
      polylines: l.polylines.filter((pl) => pl.length >= 2),
    }));
    const lines = groups.reduce((n, g) => n + g.polylines.length, 0);
    return { groups, stats: { pens: groups.length, lines, closed: 0, open: 0, removedSmall: 0 } };
  }
  const { closed, open } = splitClosedOpen(layers);
  let paths = closed.map((c) => c.pl).filter((pl) => polygonArea(pl) >= minAreaMm2);
  const removedSmall = closed.length - paths.length;
  paths = innerFirst(paths);
  if (source === 'all') paths = [...open.map((o) => o.pl), ...paths];
  const groups = [{ name: 'Kutt', color: '#ff0000', dxfName: 'KUTT', aci: 1, polylines: paths }];
  return { groups, stats: { pens: 1, lines: paths.length, closed: closed.length, open: open.length, removedSmall } };
}

/** Ytre mål (mm) for et sett med linjer, eller null. */
export function pathsBounds(paths) {
  const pts = paths.flat();
  if (!pts.length) return null;
  const b = bbox(pts);
  return { ...b, w: b.x1 - b.x0, h: b.y1 - b.y0 };
}

// ---------------------------------------------------------------- print-and-cut

/**
 * Kontur rundt tegningen (for klistremerker): strekene rastres, blåses opp med bleedMm og
 * pennens halve bredde, hull fylles (bare ytterkant), og omrisset glattes.
 */
export function printCutContour(layers, paper, { bleedMm = 2, penWidthMm = 0.5, outerOnly = true, cellMm = 0.25 } = {}) {
  const cols = Math.ceil(paper.widthMm / cellMm);
  const rows = Math.ceil(paper.heightMm / cellMm);
  const n = cols * rows;
  const INF = 1e9;
  const d = new Float32Array(n).fill(INF);
  for (const l of usable(layers))
    for (const pl of l.polylines)
      for (let i = 1; i < pl.length; i++) {
        const a = pl[i - 1];
        const b = pl[i];
        const steps = Math.max(1, Math.ceil(dist(a, b) / (cellMm * 0.5)));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const cx = Math.floor((a[0] + (b[0] - a[0]) * t) / cellMm);
          const cy = Math.floor((a[1] + (b[1] - a[1]) * t) / cellMm);
          if (cx >= 0 && cy >= 0 && cx < cols && cy < rows) d[cy * cols + cx] = 0;
        }
      }
  // Avstandskart (chamfer 3-4) i celler
  const A = 1;
  const B = Math.SQRT2;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + A);
      if (y > 0) {
        v = Math.min(v, d[i - cols] + A);
        if (x > 0) v = Math.min(v, d[i - cols - 1] + B);
        if (x < cols - 1) v = Math.min(v, d[i - cols + 1] + B);
      }
      d[i] = v;
    }
  for (let y = rows - 1; y >= 0; y--)
    for (let x = cols - 1; x >= 0; x--) {
      const i = y * cols + x;
      let v = d[i];
      if (x < cols - 1) v = Math.min(v, d[i + 1] + A);
      if (y < rows - 1) {
        v = Math.min(v, d[i + cols] + A);
        if (x < cols - 1) v = Math.min(v, d[i + cols + 1] + B);
        if (x > 0) v = Math.min(v, d[i + cols - 1] + B);
      }
      d[i] = v;
    }
  const R = (bleedMm + penWidthMm / 2) / cellMm;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = d[i] <= R ? 1 : 0;
  if (outerOnly) {
    // Fyll hull: alt som ikke kan nås fra kanten utenfra, regnes som inni
    const seen = new Uint8Array(n);
    const stack = [];
    const push = (i) => {
      if (!seen[i] && !mask[i]) {
        seen[i] = 1;
        stack.push(i);
      }
    };
    for (let x = 0; x < cols; x++) {
      push(x);
      push((rows - 1) * cols + x);
    }
    for (let y = 0; y < rows; y++) {
      push(y * cols);
      push(y * cols + cols - 1);
    }
    while (stack.length) {
      const i = stack.pop();
      const x = i % cols;
      if (x > 0) push(i - 1);
      if (x < cols - 1) push(i + 1);
      if (i >= cols) push(i - cols);
      if (i < n - cols) push(i + cols);
    }
    for (let i = 0; i < n; i++) if (!seen[i]) mask[i] = 1;
  }
  const data = new Float32Array(n);
  for (let i = 0; i < n; i++) data[i] = mask[i];
  const lines = isolines({ cols, rows, data, cellMm, x0: 0, y0: 0 }, 0.5, { padValue: 0 });
  return lines
    .filter((pl) => pl.length > 4 && polygonArea(pl) > 4)
    .map((pl) => {
      const closedPl = isClosedPath(pl, cellMm) ? pl : [...pl, pl[0]];
      const smooth = chaikin(closedPl, 2);
      const s = simplify(smooth, 0.08);
      if (dist(s[0], s[s.length - 1]) > 1e-6) s.push(s[0]);
      return s;
    });
}

/**
 * Tre hjørnemerker som mange print-and-cut-kuttere leser (fylt firkant oppe til venstre,
 * vinkler i de andre hjørnene). Ligger innenfor margen. Sjekk alltid oppsettet i kutterprogrammet.
 */
export function cornerMarks(paper, { insetMm = 10, sizeMm = 5, armMm = 20 } = {}) {
  const W = paper.widthMm;
  const H = paper.heightMm;
  const i = insetMm;
  const fills = [[[i, i], [i + sizeMm, i], [i + sizeMm, i + sizeMm], [i, i + sizeMm]]];
  const lines = [
    [[W - i - armMm, i], [W - i, i], [W - i, i + armMm]],
    [[i, H - i - armMm], [i, H - i], [i + armMm, H - i]],
  ];
  return { fills, lines };
}

// ---------------------------------------------------------------- CNC-fres

export const CNC_DEFAULTS = { depthMm: 1, depthStepMm: 0.5, passDepthMm: 0.5, safeZMm: 5, feed: 800, plunge: 200, spindle: 12000, origin: 'bottomLeft' };

/**
 * G-code for fres: ett lag = én dybde (første lag grunnest), flere pass ned til dybden,
 * frem og tilbake på åpne linjer så verktøyet ikke må løftes mellom passene.
 */
export function exportCncGcode(layers, paper, opts = {}) {
  const o = { ...CNC_DEFAULTS, ...opts };
  const W = paper.widthMm;
  const H = paper.heightMm;
  const X = (x) => (o.origin === 'center' ? x - W / 2 : x);
  const Y = (y) => (o.origin === 'topLeft' ? -y : o.origin === 'center' ? H / 2 - y : H - y);
  const list = usable(layers);
  const out = [
    '; Urtica OpenPlot – G-code for CNC-fres (EKSPERIMENTELT: test i luft eller skrapmateriale først)',
    `; Arbeidsflate ${f3(W)} x ${f3(H)} mm, origo ${{ bottomLeft: 'nede til venstre', topLeft: 'oppe til venstre', center: 'i midten' }[o.origin] || 'nede til venstre'}, Z=0 på overflaten`,
    'G21 ; millimeter',
    'G90 ; absolutte koordinater',
    'G17 ; XY-plan',
    `G0 Z${f3(o.safeZMm)}`,
    `M3 S${Math.round(o.spindle)}`,
    'G4 P2 ; la spindelen komme opp i fart',
  ];
  let totalMm = 0;
  const depths = [];
  list.forEach((layer, k) => {
    const depth = Math.max(0.01, o.depthMm + k * o.depthStepMm);
    depths.push(depth);
    const passes = Math.max(1, Math.ceil(depth / Math.max(0.05, o.passDepthMm) - 1e-9));
    out.push('', `; Lag ${layer.layerIndex + 1} ${layer.name || ''}: dybde ${f3(depth)} mm i ${passes} pass`);
    for (const pl of layer.polylines) {
      if (pl.length < 2) continue;
      const closed = isClosedPath(pl);
      out.push(`G0 Z${f3(o.safeZMm)}`, `G0 X${f3(X(pl[0][0]))} Y${f3(Y(pl[0][1]))}`);
      let pts = pl;
      for (let p = 1; p <= passes; p++) {
        const z = -Math.min(depth, (depth * p) / passes);
        out.push(`G1 Z${f3(z)} F${Math.round(o.plunge)}`);
        let first = true;
        for (let i = 1; i < pts.length; i++) {
          out.push(`G1 X${f3(X(pts[i][0]))} Y${f3(Y(pts[i][1]))}${first ? ` F${Math.round(o.feed)}` : ''}`);
          first = false;
        }
        totalMm += plLength(pts);
        // Åpne linjer: neste pass går tilbake samme vei
        if (!closed) pts = pts.slice().reverse();
      }
      out.push(`G0 Z${f3(o.safeZMm)}`);
    }
  });
  out.push('', `G0 Z${f3(o.safeZMm)}`, 'M5', 'G0 X0 Y0', 'M30', '; slutt');
  return { text: out.join('\n') + '\n', stats: { cutMm: totalMm, minutes: totalMm / Math.max(1, o.feed), depths } };
}

export function cncDXF(layers, paper, opts = {}) {
  const o = { ...CNC_DEFAULTS, ...opts };
  const groups = usable(layers).map((l, k) => {
    const depth = Math.max(0.01, o.depthMm + k * o.depthStepMm);
    return { dxfName: `DYBDE_${f3(depth).replace('.', '_')}MM`, aci: [7, 1, 5, 3, 30, 6][k % 6], polylines: l.polylines };
  });
  return groupsToDXF(groups, paper);
}

// ---------------------------------------------------------------- broderimaskin

export const HOOPS = { '100x100': [100, 100], '126x110': [126, 110], '130x180': [130, 180], '140x200': [140, 200], '160x260': [160, 260], '200x200': [200, 200], '200x300': [200, 300], free: null };

// Brothers faste trådfarger (PEC); indeksen skrives i filen. Første plass er ukjent.
const PEC_THREADS = [
  null, [14, 31, 124], [10, 85, 163], [0, 135, 119], [75, 107, 175], [237, 23, 31], [209, 92, 0], [145, 54, 151], [228, 154, 203], [145, 95, 172],
  [158, 214, 125], [232, 169, 0], [254, 186, 53], [255, 255, 0], [112, 188, 31], [186, 152, 0], [168, 168, 168], [125, 111, 0], [255, 255, 179], [79, 85, 86],
  [0, 0, 0], [11, 61, 145], [119, 1, 118], [41, 49, 51], [42, 19, 1], [246, 74, 138], [178, 118, 36], [252, 187, 197], [254, 55, 15], [240, 240, 240],
  [106, 28, 138], [168, 221, 196], [37, 132, 187], [254, 179, 67], [255, 243, 107], [208, 166, 96], [209, 84, 0], [102, 186, 73], [19, 74, 70], [135, 135, 135],
  [216, 204, 198], [67, 86, 7], [253, 217, 222], [249, 147, 188], [0, 56, 34], [178, 175, 212], [104, 106, 176], [239, 227, 185], [247, 56, 102], [181, 75, 100],
  [19, 43, 26], [199, 1, 86], [254, 158, 50], [168, 222, 235], [0, 103, 62], [78, 41, 144], [47, 126, 32], [255, 204, 204], [255, 217, 17], [9, 91, 166],
  [240, 249, 112], [227, 243, 91], [255, 153, 0], [255, 240, 141], [255, 200, 200],
];
const hexRgb = (h) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim());
  if (!m) return [0, 0, 0];
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
export function nearestPecThread(hex) {
  const [r, g, b] = hexRgb(hex);
  let best = 20;
  let bd = Infinity;
  for (let i = 1; i < PEC_THREADS.length; i++) {
    const [R, G, B] = PEC_THREADS[i];
    const d = (r - R) ** 2 + (g - G) ** 2 + (b - B) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/**
 * Lager sting fra tegningen. Enheter: 0,1 mm, origo i midten av designet, y nedover.
 * Hvert lag blir én trådfarge. Lange hopp får trådkutt.
 * @returns {{ stitches: Array<{x,y,cmd:'stitch'|'jump'|'trim'|'color'|'end'}>, colors, stats }}
 */
export function makeStitches(layers, { stitchMm = 2.5, type = 'running', trimMm = 3, hoop = '100x100', fitToHoop = true, minStitchMm = 0.4 } = {}) {
  const list = usable(layers);
  const all = list.flatMap((l) => l.polylines.filter((pl) => pl.length >= 2));
  if (!all.length) return { stitches: [{ x: 0, y: 0, cmd: 'end' }], colors: [], stats: { stitches: 0, colors: 0, widthMm: 0, heightMm: 0, scale: 1, jumps: 0, trims: 0, fits: true } };
  const b = bbox(all.flat());
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  let scale = 1;
  const hp = HOOPS[hoop];
  if (fitToHoop && hp) {
    const [hw, hh] = hp;
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    // Velg den retningen på rammen som passer best
    const s1 = Math.min((hw - 10) / w, (hh - 10) / h);
    const s2 = Math.min((hh - 10) / w, (hw - 10) / h);
    scale = Math.min(1e6, Math.max(s1, s2));
  }
  const T = (p) => [Math.round((p[0] - cx) * scale * 10), Math.round((p[1] - cy) * scale * 10)];
  const step = stitchMm * 10;
  const minStep = minStitchMm * 10;
  const st = [];
  let cur = [0, 0];
  let jumps = 0;
  let trims = 0;
  const colors = [];
  const moveTo = (p, trimOk) => {
    const d = dist(cur, p);
    if (d < 1) return;
    if (trimOk && st.length && d > trimMm * 10) {
      st.push({ x: cur[0], y: cur[1], cmd: 'trim' });
      trims++;
    }
    st.push({ x: p[0], y: p[1], cmd: 'jump' });
    jumps++;
    cur = p;
  };
  const stitchTo = (p) => {
    st.push({ x: p[0], y: p[1], cmd: 'stitch' });
    cur = p;
  };
  list.forEach((layer, k) => {
    const pls = layer.polylines.filter((pl) => pl.length >= 2);
    if (!pls.length) return;
    if (k > 0 && colors.length) {
      st.push({ x: cur[0], y: cur[1], cmd: 'trim' });
      trims++;
      st.push({ x: cur[0], y: cur[1], cmd: 'color' });
    }
    colors.push(layer.color || '#000000');
    for (const pl of pls) {
      const pts = pl.map(T);
      // Jevne sting langs linjen; korte biter slås sammen
      const path = [pts[0]];
      let carry = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const c = pts[i];
        const L = dist(a, c);
        let t = step - carry;
        while (t < L) {
          path.push([Math.round(a[0] + ((c[0] - a[0]) * t) / L), Math.round(a[1] + ((c[1] - a[1]) * t) / L)]);
          t += step;
        }
        carry = L - (t - step);
        // Behold skarpe hjørner
        if (i < pts.length - 1) {
          const n = pts[i + 1];
          const v1 = [c[0] - a[0], c[1] - a[1]];
          const v2 = [n[0] - c[0], n[1] - c[1]];
          const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1);
          if (cos < 0.85 && dist(path[path.length - 1], c) >= minStep) {
            path.push(c);
            carry = 0;
          }
        }
      }
      const last = pts[pts.length - 1];
      if (dist(path[path.length - 1], last) >= minStep) path.push(last);
      if (path.length < 2) continue;
      moveTo(path[0], true);
      // Låsesting i starten
      if (path.length > 2) {
        stitchTo(path[1]);
        stitchTo(path[0]);
      }
      for (let i = 1; i < path.length; i++) {
        if (type === 'triple') {
          stitchTo(path[i]);
          stitchTo(path[i - 1]);
        }
        stitchTo(path[i]);
      }
      // Låsesting i slutten
      if (path.length > 2) {
        stitchTo(path[path.length - 2]);
        stitchTo(path[path.length - 1]);
      }
    }
  });
  st.push({ x: cur[0], y: cur[1], cmd: 'trim' });
  st.push({ x: cur[0], y: cur[1], cmd: 'end' });
  const count = st.filter((s) => s.cmd === 'stitch').length;
  const widthMm = (b.x1 - b.x0) * scale;
  const heightMm = (b.y1 - b.y0) * scale;
  const fits = !hp || (widthMm <= hp[0] && heightMm <= hp[1]) || (widthMm <= hp[1] && heightMm <= hp[0]);
  return { stitches: st, colors, stats: { stitches: count, colors: colors.length, widthMm, heightMm, scale, jumps, trims, fits, minutes: count / 600 } };
}

/** Deler lange flytt i biter som formatet tåler (DST ±121, EXP og JEF ±127, PEC ±2047). */
function expand(stitches, maxD) {
  const out = [];
  let cx = 0;
  let cy = 0;
  for (const s of stitches) {
    if (s.cmd === 'stitch' || s.cmd === 'jump') {
      const dx = s.x - cx;
      const dy = s.y - cy;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / maxD));
      for (let i = 1; i <= n; i++) {
        const x = cx + Math.round((dx * i) / n);
        const y = cy + Math.round((dy * i) / n);
        // Lange sting deles i hopp + siste sting
        out.push({ x, y, cmd: s.cmd === 'stitch' && i < n ? 'jump' : s.cmd });
      }
      cx = s.x;
      cy = s.y;
    } else out.push({ ...s, x: cx, y: cy });
  }
  return out;
}

function dstRecord(dx, dy, kind) {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  if (kind === 'color') return [0, 0, 0xc3];
  if (kind === 'end') return [0, 0, 0xf3];
  {
    let x = dx;
    let y = -dy; // DST har y oppover
    b2 |= 0b11;
    if (kind === 'jump') b2 |= 0x80;
    if (x > 40) { b2 |= 1 << 2; x -= 81; }
    if (x < -40) { b2 |= 1 << 3; x += 81; }
    if (x > 13) { b1 |= 1 << 2; x -= 27; }
    if (x < -13) { b1 |= 1 << 3; x += 27; }
    if (x > 4) { b0 |= 1 << 2; x -= 9; }
    if (x < -4) { b0 |= 1 << 3; x += 9; }
    if (x > 1) { b1 |= 1 << 0; x -= 3; }
    if (x < -1) { b1 |= 1 << 1; x += 3; }
    if (x > 0) { b0 |= 1 << 0; x -= 1; }
    if (x < 0) { b0 |= 1 << 1; x += 1; }
    if (y > 40) { b2 |= 1 << 5; y -= 81; }
    if (y < -40) { b2 |= 1 << 4; y += 81; }
    if (y > 13) { b1 |= 1 << 5; y -= 27; }
    if (y < -13) { b1 |= 1 << 4; y += 27; }
    if (y > 4) { b0 |= 1 << 5; y -= 9; }
    if (y < -4) { b0 |= 1 << 4; y += 9; }
    if (y > 1) { b1 |= 1 << 7; y -= 3; }
    if (y < -1) { b1 |= 1 << 6; y += 3; }
    if (y > 0) { b0 |= 1 << 7; y -= 1; }
    if (y < 0) { b0 |= 1 << 6; y += 1; }
    if (x !== 0 || y !== 0) throw new Error('DST: for langt sting');
  }
  return [b0, b1, b2];
}

const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0) & 0x7f);

/** Tajima DST: 512 byte topptekst + 3 byte per sting, 0,1 mm, trådkutt som tre korte hopp. */
export function exportDST(pattern, name = 'Penplotter') {
  const st = expand(pattern.stitches, 121);
  const recs = [];
  let cx = 0;
  let cy = 0;
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
  for (const s of st) {
    if (s.cmd === 'stitch' || s.cmd === 'jump') {
      recs.push(dstRecord(s.x - cx, s.y - cy, s.cmd));
      cx = s.x;
      cy = s.y;
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
    } else if (s.cmd === 'trim') {
      recs.push(dstRecord(2, 2, 'jump'), dstRecord(-4, -4, 'jump'), dstRecord(2, 2, 'jump'));
    } else if (s.cmd === 'color') recs.push(dstRecord(0, 0, 'color'));
  }
  recs.push(dstRecord(0, 0, 'end'));
  const stitchCount = st.filter((s) => s.cmd === 'stitch').length;
  const colorChanges = st.filter((s) => s.cmd === 'color').length;
  const pad = (v, w) => String(v).padStart(w, ' ');
  const signed = (v) => (v >= 0 ? '+' : '-') + pad(Math.abs(v), 5);
  const label = name.replace(/[^\x20-\x7e]/g, '_').slice(0, 16).padEnd(16, ' ');
  const head =
    `LA:${label}\r` +
    `ST:${pad(stitchCount, 7)}\r` +
    `CO:${pad(colorChanges, 3)}\r` +
    `+X:${pad(Math.abs(x1), 5)}\r-X:${pad(Math.abs(x0), 5)}\r` +
    // DST: +Y er opp, våre y går nedover
    `+Y:${pad(Math.abs(y0), 5)}\r-Y:${pad(Math.abs(y1), 5)}\r` +
    `AX:${signed(cx)}\rAY:${signed(-cy)}\rMX:+    0\rMY:+    0\rPD:******\r`;
  const header = new Uint8Array(512).fill(0x20);
  const hb = ascii(head);
  header.set(hb.slice(0, 510));
  header[Math.min(hb.length, 510)] = 0x1a;
  const out = new Uint8Array(512 + recs.length * 3);
  out.set(header);
  recs.forEach((r, i) => out.set(r, 512 + i * 3));
  return out;
}

/** Melco EXP: 2 byte per sting (±127), kontrollkoder med 0x80. */
export function exportEXP(pattern) {
  const st = expand(pattern.stitches, 127);
  const bytes = [];
  let cx = 0;
  let cy = 0;
  const b8 = (v) => v & 0xff;
  for (const s of st) {
    if (s.cmd === 'stitch') {
      bytes.push(b8(s.x - cx), b8(-(s.y - cy)));
      cx = s.x;
      cy = s.y;
    } else if (s.cmd === 'jump') {
      bytes.push(0x80, 0x04, b8(s.x - cx), b8(-(s.y - cy)));
      cx = s.x;
      cy = s.y;
    } else if (s.cmd === 'trim') bytes.push(0x80, 0x80, 0x07, 0x00);
    else if (s.cmd === 'color') bytes.push(0x80, 0x01, 0x00, 0x00);
  }
  return new Uint8Array(bytes);
}

function pecValue(out, v, long, flag = 0) {
  if (!long && v > -64 && v < 63) out.push(v & 0x7f);
  else {
    let w = v & 0x0fff;
    w |= 0x8000 | (flag << 8);
    out.push((w >> 8) & 0xff, w & 0xff);
  }
}

function pecIcon(points, ext) {
  // 48 x 38 punkter, 6 byte per rad, med ramme
  const g = new Array(6 * 38).fill(0);
  const mark = (x, y) => {
    if (x >= 0 && x < 48 && y >= 0 && y < 38) g[y * 6 + (x >> 3)] |= 1 << (x & 7);
  };
  // Øverste rad må være tom: stingene slutter på FF, og flere programmer (blant annet Ink/Stitch) kjenner
  // bare igjen slutten når neste byte er 00. Ellers leses ikonene som ekstra sting.
  for (let x = 2; x < 46; x++) {
    mark(x, 1);
    mark(x, 37);
  }
  for (let y = 3; y < 36; y++) {
    mark(0, y);
    mark(47, y);
  }
  mark(1, 2); mark(46, 2); mark(1, 36); mark(46, 36);
  const w = Math.max(1, ext.x1 - ext.x0);
  const h = Math.max(1, ext.y1 - ext.y0);
  const s = Math.min((48 - 8) / w, (38 - 8) / h);
  const cx = (ext.x0 + ext.x1) / 2;
  const cy = (ext.y0 + ext.y1) / 2;
  for (const [x, y] of points) mark(Math.floor((x - cx) * s + 24), Math.floor((y - cy) * s + 19));
  return g;
}

function pecBlock(pattern, name) {
  const st = expand(pattern.stitches, 2047);
  const ext = { x0: 0, y0: 0, x1: 0, y1: 0 };
  for (const s of st) {
    ext.x0 = Math.min(ext.x0, s.x); ext.x1 = Math.max(ext.x1, s.x);
    ext.y0 = Math.min(ext.y0, s.y); ext.y1 = Math.max(ext.y1, s.y);
  }
  const threads = pattern.colors.length ? pattern.colors.map(nearestPecThread) : [20];
  const out = [];
  out.push(...ascii(`LA:${name.replace(/[^\x20-\x7e]/g, '_').slice(0, 8).padEnd(16, ' ')}\r`));
  out.push(...new Array(12).fill(0x20), 0xff, 0x00);
  out.push(6, 38);
  out.push(...new Array(12).fill(0x20));
  out.push(threads.length - 1, ...threads);
  for (let i = threads.length; i < 463; i++) out.push(0x20);
  // Stingblokk
  const blockStart = out.length;
  out.push(0x00, 0x00, 0, 0, 0, 0x31, 0xff, 0xf0);
  const w16 = (v) => out.push(v & 0xff, (v >> 8) & 0xff);
  w16(Math.round(ext.x1 - ext.x0));
  w16(Math.round(ext.y1 - ext.y0));
  w16(0x1e0);
  w16(0x1b0);
  let cx = 0;
  let cy = 0;
  let jumping = true;
  let init = true;
  let colorTwo = true;
  for (const s of st) {
    const dx = s.x - cx;
    const dy = s.y - cy;
    if (s.cmd === 'stitch') {
      if (jumping) {
        if (dx !== 0 && dy !== 0) {
          pecValue(out, 0, false);
          pecValue(out, 0, false);
        }
        jumping = false;
      }
      pecValue(out, dx, false);
      pecValue(out, dy, false);
      cx = s.x;
      cy = s.y;
    } else if (s.cmd === 'jump') {
      jumping = true;
      const flag = init ? 0x10 : 0x20;
      pecValue(out, dx, true, flag);
      pecValue(out, dy, true, flag);
      cx = s.x;
      cy = s.y;
    } else if (s.cmd === 'color') {
      if (jumping) {
        pecValue(out, 0, false);
        pecValue(out, 0, false);
        jumping = false;
      }
      out.push(0xfe, 0xb0, colorTwo ? 2 : 1);
      colorTwo = !colorTwo;
    } else if (s.cmd === 'end') {
      out.push(0xff);
      break;
    }
    init = false;
  }
  const len = out.length - blockStart;
  out[blockStart + 2] = len & 0xff;
  out[blockStart + 3] = (len >> 8) & 0xff;
  out[blockStart + 4] = (len >> 16) & 0xff;
  // Små forhåndsbilder: hele designet, så ett per farge
  const stitchPts = st.filter((s) => s.cmd === 'stitch').map((s) => [s.x, s.y]);
  out.push(...pecIcon(stitchPts, ext));
  let block = [];
  const blocks = [];
  for (const s of st) {
    if (s.cmd === 'color') {
      blocks.push(block);
      block = [];
    } else if (s.cmd === 'stitch') block.push([s.x, s.y]);
  }
  blocks.push(block);
  for (let i = 0; i < threads.length; i++) out.push(...pecIcon(blocks[i] || [], ext));
  return out;
}

/** Brother PES versjon 1 (kort form: PES-hode som peker rett til PEC-delen, slik maskinene leser). */
export function exportPES(pattern, name = 'Penplotter') {
  const head = [...ascii('#PES0001'), 0x16, 0, 0, 0, ...new Array(10).fill(0)];
  return new Uint8Array([...head, ...pecBlock(pattern, name)]);
}

/** Janomes faste trådfarger 1–78; nummeret skrives i filen. */
export const JEF_COLORS = [
  '000000 ffffff ffff17 ff6600 2f5933 237336 65c2c8 ab5a96 f669a0 ff0000 b1704e 0b2f84 e4c35d',
  '481a05 ac9cc7 fcf294 f999b7 fab381 c9a480 970533 a0b8cc 7fc21c e5e5e5 889b9b 98d6bd b2e1e3',
  '368ba0 4f83ab 386a91 071650 f999a2 f9676b e3311f e2a188 b59474 e4cf99 ffcb00 e1add4 c3007e',
  '80004b 540571 b10525 cae0c0 899856 5c941a 003114 5dae94 4cbf8f 007772 595b61 fffff2 b15818',
  'cb8a07 986c80 98692d 4d3419 4c330b 33200a 523a97 0d217e 1e77ac b2dd53 f33689 de649e 984161',
  '4c5612 4c881f e4de79 cb8a1a cba21c ff9805 fcb257 ffe505 f0331f 1a842d 386cae e3c4b4 e3ac81',
].join(' ').split(' ').map((h) => '#' + h);

/** Rammene JEF har nummer for (mm). Rekkefølgen er den minste som passer først. */
const JEF_HOOPS = [[1, 50, 50], [3, 126, 110], [2, 140, 200], [4, 200, 200]];

/** Nærmeste Janome-farge (1–78). Den forrige fargen hoppes over, så maskinen stopper ved hvert trådbytte. */
function nearestJefThread(hex, skip = 0) {
  const c = hexRgb(hex);
  let best = 0;
  let bd = Infinity;
  JEF_COLORS.forEach((h, i) => {
    const d = hexRgb(h).reduce((sum, v, k) => sum + (v - c[k]) ** 2, 0);
    if (d < bd && i + 1 !== skip) {
      bd = d;
      best = i + 1;
    }
  });
  return best;
}

/**
 * Velger ramme for JEF. Et liggende design dreies 90° når det bare passer i 140 × 200 mm på høykant.
 * @returns {{ code: number, hoop: number[], turned: boolean, fits: boolean }}
 */
export function jefHoop({ widthMm: w, heightMm: h }) {
  const find = (a, b) => JEF_HOOPS.find(([, hw, hh]) => a <= hw && b <= hh);
  const upright = find(w, h);
  const turned = find(h, w);
  const turn = !!turned && (!upright || (upright[0] === 4 && turned[0] !== 4));
  const [code, ...hoop] = (turn ? turned : upright) || JEF_HOOPS[3];
  return { code, hoop, turned: turn, fits: !!(upright || turned) };
}

/** Janome JEF: hode med ramme og trådfarger, så 2 byte per sting (±127, 0,1 mm, y oppover). */
export function exportJEF(pattern, date = new Date()) {
  const { code, turned } = jefHoop(pattern.stats);
  const st = expand(turned ? pattern.stitches.map((s) => ({ ...s, x: s.y, y: -s.x })) : pattern.stitches, 127);
  const threads = [];
  for (const c of pattern.colors.length ? pattern.colors : ['#000000']) threads.push(nearestJefThread(c, threads.at(-1)));

  const body = [];
  const ext = { x: 0, y: 0 };
  let cx = 0;
  let cy = 0;
  const move = (s) => {
    body.push((s.x - cx) & 0xff, (cy - s.y) & 0xff);
    cx = s.x;
    cy = s.y;
    ext.x = Math.max(ext.x, Math.abs(cx));
    ext.y = Math.max(ext.y, Math.abs(cy));
  };
  for (const s of st) {
    if (s.cmd === 'stitch') move(s);
    else if (s.cmd === 'jump') {
      body.push(0x80, 0x02);
      move(s);
    } else if (s.cmd === 'trim') for (let i = 0; i < 3; i++) body.push(0x80, 0x02, 0, 0);
    else if (s.cmd === 'color') body.push(0x80, 0x01, 0, 0);
  }
  body.push(0x80, 0x10);

  const start = 0x74 + threads.length * 8;
  const out = new Uint8Array(start + body.length);
  const view = new DataView(out.buffer);
  const p2 = (v) => String(v).padStart(2, '0');
  const stamp = `${date.getFullYear()}${[date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()].map(p2).join('')}`;
  let at = 0;
  const w32 = (...values) => {
    for (const v of values) {
      view.setInt32(at, v, true);
      at += 4;
    }
  };
  w32(start, 0x14);
  out.set(ascii(stamp), at);
  at += 16;
  w32(threads.length, body.length / 2, code);
  // Avstand fra midten til kanten av designet, så luften som er igjen i hver standardramme (-1: passer ikke)
  w32(ext.x, ext.y, ext.x, ext.y);
  for (const [hw, hh] of [[550, 550], [250, 250], [700, 1000], [700, 1000]]) {
    const dx = hw - ext.x;
    const dy = hh - ext.y;
    w32(...(dx >= 0 && dy >= 0 ? [dx, dy, dx, dy] : [-1, -1, -1, -1]));
  }
  w32(...threads, ...threads.map(() => 0x0d));
  out.set(body, start);
  return out;
}
