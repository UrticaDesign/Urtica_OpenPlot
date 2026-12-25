// generators/spaceFilling.js
// Romfyllende og fraktale kurver (Kategori 4 #3): Hilbert, Moore, Peano, Gosper, drage, Sierpinski,
// Sierpinski-kvadrat, Koch, kvadratisk Koch-øy, Lévy C og terdrage som sammenhengende linjer.
// Kurven kan passe inn i arket, strekkes til hele arket eller gjentas som fliser som dekker hele arket
// (og dermed også fyller en valgt form, siden formen klipper til slutt). Valgfri avrunding, støy og lag.

import { expand, turtle } from '../core/lsystem.js';
import { fitToBounds } from '../core/machine.js';
import { chaikin } from '../core/polyline.js';

const CURVES = {
  hilbert: { axiom: 'A', rules: { A: '+BF-AFA-FB+', B: '-AF+BFB+FA-' }, angle: 90, max: 8, label: 'Hilbert-kurven (David Hilbert, 1891)' },
  moore: { axiom: 'LFL+F+LFL', rules: { L: '-RF+LFL+FR-', R: '+LF-RFR-FL+' }, angle: 90, max: 7, closed: true, label: 'Moore-kurven (lukket Hilbert, E. H. Moore 1900)' },
  peano: { axiom: 'X', rules: { X: 'XFYFX+F+YFXFY-F-XFYFX', Y: 'YFXFY-F-XFYFX+F+YFXFY' }, angle: 90, max: 5, label: 'Peano-kurven (Giuseppe Peano, 1890)' },
  gosper: { axiom: 'A', rules: { A: 'A-B--B+A++AA+B-', B: '+A-BB--B-A++A+B' }, angle: 60, max: 5, draw: 'AB', label: 'Gosper-kurven / fløtesnø (Bill Gosper, 1973)' },
  dragon: { axiom: 'FX', rules: { X: 'X+YF+', Y: '-FX-Y' }, angle: 90, max: 16, label: 'Dragekurven (Heighway, Harter og Banks, 1966)' },
  sierpinski: { axiom: 'A', rules: { A: 'B-A-B', B: 'A+B+A' }, angle: 60, max: 9, draw: 'AB', label: 'Sierpinski-pilspiss (Wacław Sierpiński)' },
  sierpinskiSquare: { axiom: 'F--XF--F--XF', rules: { X: 'XF+G+XF--F--XF+G+X' }, angle: 45, max: 7, draw: 'FG', closed: true, rot0: 45, label: 'Sierpinski-kurven (lukket, 1912)' },
  koch: { axiom: 'F--F--F', rules: { F: 'F+F--F+F' }, angle: 60, max: 6, closed: true, label: 'Koch-snøflak (Helge von Koch, 1904)' },
  quadKoch: { axiom: 'F+F+F+F', rules: { F: 'F+F-F-FF+F+F-F' }, angle: 90, max: 4, closed: true, label: 'Kvadratisk Koch-øy (Minkowski-pølse)' },
  levy: { axiom: 'F', rules: { F: '+F--F+' }, angle: 45, max: 16, label: 'Lévy C-kurven (Paul Lévy, 1938)' },
  terdragon: { axiom: 'F', rules: { F: 'F+F-F' }, angle: 120, max: 9, label: 'Terdragen (tredelt drage)' },
};

export const meta = {
  id: 'spaceFilling',
  name: 'Fraktalkurver (Hilbert, Peano, Gosper …)',
  category: 'Organisk og fraktal',
  seedless: true, // seed påvirker bare skjelving og støy
  params: [
    { key: 'curveType', label: 'Kurve', type: 'select', options: Object.keys(CURVES), labels: Object.fromEntries(Object.entries(CURVES).map(([k, c]) => [k, c.label])), default: 'hilbert' },
    { key: 'order', label: 'Orden (dybde)', type: 'range', min: 1, max: 16, step: 1, default: 5 },
    { type: 'heading', label: 'Plassering' },
    { key: 'fitMode', label: 'Hvordan kurven fyller arket', type: 'select', options: ['fit', 'stretch', 'tile'], labels: { fit: 'Pass inn (beholder formen)', stretch: 'Strekk til hele arket', tile: 'Gjenta som fliser over hele arket (fyller også valgt form)' }, default: 'fit' },
    { key: 'tilesAcross', label: 'Fliser i bredden', type: 'range', min: 1, max: 16, step: 1, default: 3, showIf: { fitMode: 'tile' } },
    { key: 'tileGapMm', label: 'Luft mellom flisene (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 0, showIf: { fitMode: 'tile' } },
    { key: 'tileMirror', label: 'Speil annenhver flis', type: 'checkbox', default: true, showIf: { fitMode: 'tile' } },
    { key: 'tileJoin', label: 'Koble flisene til én linje der det går', type: 'checkbox', default: true, showIf: { fitMode: 'tile' } },
    { key: 'tileOrderMix', label: 'Bland ordener mellom flisene', type: 'range', min: 0, max: 2, step: 1, default: 0, showIf: { fitMode: 'tile' } },
    { key: 'scaleRatio', label: 'Størrelse', type: 'range', min: 0.5, max: 1, step: 0.01, default: 0.96 },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { type: 'heading', label: 'Linje' },
    { key: 'cornerRounding', label: 'Avrunding av hjørner', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'jitterMm', label: 'Tilfeldig skjelving (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0 },
    { key: 'noiseDisplaceMm', label: 'Støyforskyvning (mm)', type: 'range', min: 0, max: 8, step: 0.1, default: 0 },
    { key: 'noiseScale', label: 'Støyskala', type: 'range', min: 0.005, max: 0.08, step: 0.001, default: 0.02, showIf: (p) => p.noiseDisplaceMm > 0 },
    { key: 'parallelLines', label: 'Parallelle linjer (bånd)', type: 'range', min: 1, max: 5, step: 1, default: 1 },
    { key: 'parallelGapPct', label: 'Avstand i båndet (% av steget)', type: 'range', min: 5, max: 45, step: 1, default: 20, showIf: (p) => p.parallelLines > 1 },
    { key: 'splitIntoLayers', label: 'Pennelag', type: 'range', min: 1, max: 4, step: 1, default: 1 },
    { key: 'layerMode', label: 'Fordel lagene', type: 'select', options: ['along', 'tiles', 'bands'], labels: { along: 'Langs kurven', tiles: 'Per flis (sjakkmønster)', bands: 'Per linje i båndet' }, default: 'along', showIf: (p) => p.splitIntoLayers > 1 },
  ],
};

const cache = new Map();
function rawCurve(type, n) {
  const key = `${type}:${n}`;
  if (cache.has(key)) return cache.get(key);
  const c = CURVES[type];
  const str = expand(c.axiom, c.rules, n, 400000);
  const { lines } = turtle(str, { angleDeg: c.angle, startAngleDeg: 0, step: 1, draw: c.draw || 'F' });
  let pl = lines.flatMap((l, i) => (i === 0 ? l.pts : l.pts.slice(1)));
  if (c.closed && pl.length > 2) pl = [...pl, pl[0]];
  if (cache.size > 20) cache.clear();
  cache.set(key, pl);
  return pl;
}

function bbox(pl) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pl) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: Math.max(1e-9, x1 - x0), h: Math.max(1e-9, y1 - y0) };
}

/** Parallelle forskjøvne kopier av en polylinje (enkel forskyvning langs normalen). */
function offsetLine(pl, d) {
  if (!d) return pl;
  const n = pl.length;
  return pl.map((p, i) => {
    const a = pl[Math.max(0, i - 1)], c = pl[Math.min(n - 1, i + 1)];
    let dx = c[0] - a[0], dy = c[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    dx /= L; dy /= L;
    return [p[0] - dy * d, p[1] + dx * d];
  });
}

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const c = CURVES[p.curveType] || CURVES.hilbert;
  let order = Math.max(1, Math.min(c.max, Math.round(p.order)));
  const r = ((p.rotationDeg + (c.rot0 || 0)) * Math.PI) / 180;
  const rot = (pl) => (r ? pl.map(([x, y]) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]) : pl);
  const pieces = []; // { pl, tile, step }
  if (p.fitMode === 'tile') {
    const cols = Math.max(1, Math.round(p.tilesAcross));
    // Luften kan ikke bli større enn flisene har plass til (ellers får de negativ bredde og uendelig mange rader)
    const gap = Math.min(p.tileGapMm || 0, (0.8 * b.w) / cols);
    // Dypeste orden som er mulig å tegne: for mange punkter på arket fyller minnet i nettleseren
    const grow = 2 ** Math.round(p.cornerRounding || 0) * Math.max(1, Math.round(p.parallelLines || 1));
    const tiles = cols * Math.max(1, Math.ceil((cols * b.h) / b.w));
    while (order > 1 && rawCurve(p.curveType, order).length * tiles * grow > 2e6) order--;
    const base = rot(rawCurve(p.curveType, order));
    const bb = bbox(base);
    const cw = (b.w - gap * (cols - 1)) / cols;
    const ch0 = cw * ((bb.h + 1) / (bb.w + 1));
    // Helt antall rader som dekker arket; høyden justeres litt så ingen flis kuttes
    const rows = Math.max(1, Math.round((b.h + gap) / (ch0 + gap)));
    const ch = (b.h - gap * (rows - 1)) / rows;
    const oy = b.y + (b.h - (rows * ch + (rows - 1) * gap)) / 2;
    const mix = Math.round(p.tileOrderMix || 0);
    for (let j = 0; j < rows; j++) {
      const row = [];
      for (let i = 0; i < cols; i++) {
        const ord = mix ? Math.max(1, Math.min(c.max, order + rng.int(-mix, mix))) : order;
        const raw = ord === order ? base : rot(rawCurve(p.curveType, ord));
        const rb = bbox(raw);
        const mx = p.tileMirror && i % 2 === 1, my = p.tileMirror && j % 2 === 1;
        const x0 = b.x + i * (cw + gap), y0 = oy + j * (ch + gap);
        const pl = raw.map(([x, y]) => {
          // Et halvt steg luft rundt kurven, så nabofliser ikke deler kantlinjer
          let u = (x - rb.x0 + 0.5) / (rb.w + 1), v = (y - rb.y0 + 0.5) / (rb.h + 1);
          if (mx) u = 1 - u;
          if (my) v = 1 - v;
          return [x0 + u * cw, y0 + v * ch];
        });
        row.push({ pl, tile: (i + j) % 2, step: cw / (rb.w + 1) });
      }
      if (j % 2 === 1) row.reverse(); // slangeorden, så endene ligger nær hverandre
      pieces.push(...row);
    }
    if (p.tileJoin) {
      // Koble på der slutten av en flis ligger nær starten (eller slutten) av neste
      const joined = [];
      for (const pc of pieces) {
        const last = joined[joined.length - 1];
        if (last) {
          const e = last.pl[last.pl.length - 1];
          const lim = Math.max(pc.step, last.step) * 2.2 + gap;
          const ds = Math.hypot(pc.pl[0][0] - e[0], pc.pl[0][1] - e[1]);
          const de = Math.hypot(pc.pl[pc.pl.length - 1][0] - e[0], pc.pl[pc.pl.length - 1][1] - e[1]);
          if (Math.min(ds, de) <= lim) {
            last.pl = last.pl.concat(ds <= de ? pc.pl : [...pc.pl].reverse());
            continue;
          }
        }
        joined.push({ ...pc, pl: pc.pl.slice() });
      }
      pieces.length = 0;
      pieces.push(...joined);
    }
  } else {
    let pl = rot(rawCurve(p.curveType, order));
    if (p.fitMode === 'stretch') {
      const bb = bbox(pl);
      const k = p.scaleRatio;
      const ox = b.x + (b.w * (1 - k)) / 2, oy = b.y + (b.h * (1 - k)) / 2;
      pl = pl.map(([x, y]) => [ox + ((x - bb.x0) / bb.w) * b.w * k, oy + ((y - bb.y0) / bb.h) * b.h * k]);
    } else [pl] = fitToBounds([pl], b, p.scaleRatio);
    const bb = bbox(pl);
    pieces.push({ pl, tile: 0, step: Math.max(bb.w, bb.h) / Math.max(1, Math.sqrt(pl.length)) });
  }

  const nLines = Math.max(1, Math.round(p.parallelLines || 1));
  const out = []; // { pl, tile, band, t }
  for (const pc of pieces) {
    let pl = pc.pl;
    if (p.cornerRounding > 0) pl = chaikin(pl, Math.round(p.cornerRounding));
    if (p.jitterMm > 0 || p.noiseDisplaceMm > 0) {
      pl = pl.map(([x, y]) => [
        x + rng.range(-p.jitterMm, p.jitterMm) + p.noiseDisplaceMm * noise.simplex2(x * p.noiseScale, y * p.noiseScale),
        y + rng.range(-p.jitterMm, p.jitterMm) + p.noiseDisplaceMm * noise.simplex2(x * p.noiseScale + 40, y * p.noiseScale - 9),
      ]);
    }
    for (let k = 0; k < nLines; k++) {
      const d = nLines > 1 ? (k - (nLines - 1) / 2) * pc.step * ((p.parallelGapPct || 20) / 100) : 0;
      out.push({ pl: offsetLine(pl, d), tile: pc.tile, band: k });
    }
  }

  const nl = Math.max(1, Math.round(p.splitIntoLayers));
  const layers = Array.from({ length: nl }, (_, i) => ({ layerIndex: i, name: nl === 1 ? 'Kurve' : `Kurve ${i + 1}`, polylines: [] }));
  for (const o of out) {
    if (nl === 1) layers[0].polylines.push(o.pl);
    else if (p.layerMode === 'tiles') layers[o.tile % nl].polylines.push(o.pl);
    else if (p.layerMode === 'bands') layers[o.band % nl].polylines.push(o.pl);
    else {
      for (let i = 0; i < nl; i++) {
        const a = Math.floor((i * (o.pl.length - 1)) / nl), z = Math.floor(((i + 1) * (o.pl.length - 1)) / nl);
        if (z > a) layers[i].polylines.push(o.pl.slice(a, z + 1));
      }
    }
  }
  return layers.filter((l) => l.polylines.length);
}
