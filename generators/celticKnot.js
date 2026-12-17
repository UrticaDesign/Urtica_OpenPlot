// generators/celticKnot.js
// Keltiske knuter: flettverk bygget som medialgrafen til et rutenett (Cromwell/Mercat-metoden).
// Hver kant i grunnrutenettet blir et kryss der to bånd går over og under hverandre.
// Fjernes en kant («brudd»), snur båndene i stedet, og flettet blir til knuter.
// Kantene langs randen fjernes alltid, slik at båndene vender innover og alt blir lukkede løkker.
// Grunnrutenett: rektangulært panel, ramme rundt arket, ring (polart) eller trekantgitter.

import { hashSeed } from '../core/prng.js';

import { bisect, removeLoops, roundKinks, countCrossings } from '../core/tube.js';

const KNOT = (v) => v !== 'spiral' && v !== 'key';
const BAND = (v) => v !== 'key';

export const meta = {
  id: 'celticKnot',
  name: 'Keltiske knuter',
  category: 'Mønster og ornament',
  params: [
    { key: 'style', label: 'Stil', type: 'select', preset: true, options: ['custom', 'plait', 'panel', 'quatrefoil', 'frame', 'ring', 'rosette', 'triangle', 'triquetra', 'solomon', 'star', 'wheel', 'circlePanel', 'cross', 'celticCross', 'heart', 'diamondPanel', 'doubleBand', 'triskele', 'spirals4', 'meander', 'diagonalKey'], labels: { custom: 'Egendefinert', plait: 'Enkel flette', panel: 'Knutepanel (tilfeldig, speilet)', quatrefoil: 'Firkløver-knuter', frame: 'Knuteramme rundt arket', ring: 'Knutering', rosette: 'Rosett', triangle: 'Trekantflett', triquetra: 'Triquetra (treenighetsknute)', solomon: 'Salomos knute', star: 'Stjerneknute', wheel: 'Hjulknute', circlePanel: 'Knuter i sirkel', cross: 'Knuter i kors', celticCross: 'Keltisk kors med ring', heart: 'Knuter i hjerte', diamondPanel: 'Knuter i rute (diamant)', doubleBand: 'Dobbel kant med midtlinje', triskele: 'Triskele (tre spiraler)', spirals4: 'Firedelt spiral', meander: 'Nøkkelmønster (meander)', diagonalKey: 'Skrått nøkkelmønster' }, default: 'panel' },
    { key: 'heading0', label: 'Rutenett', type: 'heading' },
    { key: 'layout', label: 'Grunnform', type: 'select', options: ['panel', 'frame', 'ring', 'triangle', 'motif', 'spiral', 'key'], labels: { panel: 'Panel (rutenett i en form)', frame: 'Ramme (bånd langs kanten)', ring: 'Ring / rosett (polart)', triangle: 'Trekantgitter', motif: 'Enkeltknute (triquetra, Salomo, stjerne, hjul)', spiral: 'Spiraler (triskele)', key: 'Nøkkelmønster (meander)' }, default: 'panel' },
    { key: 'panelShape', label: 'Panelets form', type: 'select', options: ['rect', 'circle', 'oval', 'diamond', 'octagon', 'cross', 'celticCross', 'heart'], labels: { rect: 'Rektangel', circle: 'Sirkel', oval: 'Oval', diamond: 'Rute (diamant)', octagon: 'Åttekant', cross: 'Kors', celticCross: 'Keltisk kors med ring', heart: 'Hjerte' }, default: 'rect', showIf: { layout: 'panel' }, help: 'Rutenettet fylles bare innenfor formen, og båndene vender langs formens kant.' },
    { key: 'motifN', label: 'Antall løkker rundt', type: 'range', min: 3, max: 12, step: 1, default: 3, showIf: { layout: 'motif' }, help: '3 gir triquetra, 4 gir Salomos knute (to løkker), 5 og mer gir stjerneknuter.' },
    { key: 'motifKind', label: 'Knutetype', type: 'select', options: ['polygon', 'wheel', 'star', 'double'], labels: { polygon: 'Enkel (løkker rundt en mangekant)', wheel: 'Hjul (eiker inn til midten)', star: 'Stjerne (indre mangekant, forskjøvet)', double: 'Dobbel ring' }, default: 'polygon', showIf: { layout: 'motif' } },
    { key: 'spiralArms', label: 'Antall spiraler', type: 'range', min: 2, max: 6, step: 1, default: 3, showIf: { layout: 'spiral' } },
    { key: 'spiralTurns', label: 'Omdreininger i hver spiral', type: 'range', min: 0.75, max: 6, step: 0.25, default: 2.5, showIf: { layout: 'spiral' } },
    { key: 'spiralSwirl', label: 'Sving inn mot midten', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { layout: 'spiral' } },
    { key: 'spiralRing', label: 'Ring rundt', type: 'checkbox', default: true, showIf: { layout: 'spiral' } },
    { key: 'keyDiagonal', label: 'Skrått (45°, keltisk)', type: 'checkbox', default: false, showIf: { layout: 'key' } },
    { key: 'keyDepth', label: 'Dybde i hver nøkkel', type: 'range', min: 1, max: 4, step: 1, default: 1, showIf: { layout: 'key' } },
    { key: 'keyRows', label: 'Antall rader', type: 'range', min: 1, max: 30, step: 1, default: 6, showIf: { layout: 'key' } },
    { key: 'keyBorders', label: 'Kantlinjer mellom radene', type: 'checkbox', default: true, showIf: { layout: 'key' } },
    { key: 'cols', label: 'Ruter bortover', type: 'range', min: 2, max: 40, step: 1, default: 8, showIf: { layout: (v) => v === 'panel' || v === 'frame' || v === 'triangle' } },
    { key: 'rows', label: 'Ruter nedover', type: 'range', min: 2, max: 50, step: 1, default: 11, showIf: { layout: (v) => v === 'panel' || v === 'frame' || v === 'triangle', squareCells: false } },
    { key: 'squareCells', label: 'Kvadratiske ruter (rader tilpasses arket)', type: 'checkbox', default: true, showIf: { layout: (v) => v === 'panel' || v === 'frame' || v === 'triangle' } },
    { key: 'frameCells', label: 'Ramme: bredde (ruter)', type: 'range', min: 1, max: 6, step: 1, default: 2, showIf: { layout: 'frame' } },
    { key: 'sectors', label: 'Ring: sektorer rundt', type: 'range', min: 4, max: 96, step: 1, default: 24, showIf: { layout: 'ring' } },
    { key: 'rings', label: 'Ring: antall ringer', type: 'range', min: 1, max: 12, step: 1, default: 3, showIf: { layout: 'ring' } },
    { key: 'innerRatio', label: 'Ring: indre radius', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.35, showIf: { layout: 'ring' } },
    { key: 'heading1', label: 'Brudd (gjør flettet til knuter)', type: 'heading', showIf: { layout: KNOT } },
    { key: 'breaks', label: 'Mønster for brudd', type: 'select', options: ['none', 'islands', 'random', 'concentric', 'cross', 'checker', 'diamond', 'stripes', 'spokes'], labels: { none: 'Ingen (ren flette)', islands: 'Frittstående knuter (firkløver)', random: 'Tilfeldig', concentric: 'Konsentriske ringer', cross: 'Kors', checker: 'Rutemønster', diamond: 'Ruter på skrå (diamant)', stripes: 'Striper', spokes: 'Eiker (ring)' }, default: 'random', showIf: { layout: KNOT } },
    { key: 'breakChance', label: 'Tilfeldig: andel brudd', type: 'range', min: 0, max: 0.8, step: 0.01, default: 0.25, showIf: { layout: KNOT, breaks: 'random' } },
    { key: 'islandSize', label: 'Størrelse på hver knute (ruter)', type: 'range', min: 1, max: 6, step: 1, default: 1, showIf: { layout: (v) => KNOT(v) && v !== 'ring', breaks: 'islands' }, help: '1 gir firkløver med ring, 2 og mer gir firkantede knuter. Antall ruter tilpasses så knutene går opp.' },
    { key: 'islandBorder', label: 'Bind knutene sammen langs kanten', type: 'checkbox', default: false, showIf: { layout: (v) => KNOT(v) && v !== 'ring', breaks: 'islands' } },
    { key: 'breakEvery', label: 'Avstand mellom brudd (ruter)', type: 'range', min: 2, max: 10, step: 1, default: 3, showIf: { layout: KNOT, breaks: (v) => v !== 'none' && v !== 'random' && v !== 'islands' } },
    { key: 'breakDirection', label: 'Bruddretning', type: 'select', options: ['mixed', 'horizontal', 'vertical'], labels: { mixed: 'Begge', horizontal: 'Vannrette', vertical: 'Loddrette' }, default: 'mixed', showIf: { layout: KNOT, breaks: (v) => v !== 'none' && v !== 'islands' } },
    { key: 'symmetry', label: 'Symmetri', type: 'select', options: ['none', 'mirror-h', 'mirror-v', 'mirror-both', 'rot2'], labels: { none: 'Ingen', 'mirror-h': 'Speilet venstre–høyre', 'mirror-v': 'Speilet opp–ned', 'mirror-both': 'Speilet begge veier', rot2: 'Dreid 180°' }, default: 'mirror-both', showIf: { layout: KNOT, breaks: 'random' } },
    { key: 'heading2', label: 'Bånd', type: 'heading', showIf: { layout: BAND } },
    { key: 'bandWidth', label: 'Båndbredde (andel av ruten)', type: 'range', min: 0.08, max: 0.8, step: 0.01, default: 0.38, showIf: { layout: BAND } },
    { key: 'linesInBand', label: 'Streker i båndet (1 = én linje, 2 = kanter)', type: 'range', min: 1, max: 9, step: 1, default: 2, showIf: { layout: BAND } },
    { key: 'weave', label: 'Over og under (åpning i kryssene)', type: 'checkbox', default: true, showIf: { layout: KNOT } },
    { key: 'gapMm', label: 'Luft rundt kryssene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0.6, showIf: { layout: KNOT, weave: true } },
    { key: 'curvature', label: 'Rundhet i buene', type: 'range', min: 0.2, max: 1.2, step: 0.01, default: 0.62, showIf: { layout: KNOT } },
    { key: 'cornerStyle', label: 'Vendinger ved randen', type: 'select', options: ['round', 'pointed'], labels: { round: 'Runde', pointed: 'Spisse' }, default: 'round', showIf: { layout: KNOT } },
    { key: 'showGrid', label: 'Vis grunnrutenettet (hjelpelinjer)', type: 'checkbox', default: false, showIf: { layout: KNOT } },
    { key: 'flipWeave', label: 'Snu over og under', type: 'checkbox', default: false, showIf: { layout: KNOT, weave: true } },
    { key: 'tapEdits', label: 'Egne brudd', type: 'text', default: '', hidden: true },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'per-strand', 'edges-inner'], labels: { single: 'Ett lag', 'per-strand': 'Hver løkke sin penn', 'edges-inner': 'Båndkanter og indre streker hver for seg' }, default: 'single' },
  ],
  presets: {
    plait: { layout: 'panel', panelShape: 'rect', breaks: 'none', cols: 6, bandWidth: 0.4, linesInBand: 2, symmetry: 'none', curvature: 0.62 },
    panel: { layout: 'panel', panelShape: 'rect', breaks: 'random', breakChance: 0.25, symmetry: 'mirror-both', cols: 8, linesInBand: 2, bandWidth: 0.38, curvature: 0.62 },
    quatrefoil: { layout: 'panel', panelShape: 'rect', breaks: 'islands', islandSize: 1, symmetry: 'none', cols: 7, bandWidth: 0.34, linesInBand: 2, curvature: 0.62 },
    frame: { layout: 'frame', frameCells: 2, breaks: 'stripes', breakEvery: 3, cols: 16, symmetry: 'mirror-both', bandWidth: 0.4, linesInBand: 2, curvature: 0.62 },
    ring: { layout: 'ring', sectors: 24, rings: 2, innerRatio: 0.55, breaks: 'spokes', breakEvery: 2, bandWidth: 0.4, linesInBand: 2, curvature: 0.62 },
    rosette: { layout: 'ring', sectors: 16, rings: 3, innerRatio: 0.3, breaks: 'random', breakChance: 0.22, symmetry: 'none', bandWidth: 0.36, linesInBand: 2, curvature: 0.62 },
    triangle: { layout: 'triangle', cols: 8, breaks: 'none', bandWidth: 0.36, linesInBand: 2, curvature: 0.62 },
    triquetra: { layout: 'motif', motifN: 3, motifKind: 'polygon', breaks: 'none', bandWidth: 0.3, linesInBand: 2, curvature: 0.8 },
    solomon: { layout: 'motif', motifN: 4, motifKind: 'polygon', breaks: 'none', bandWidth: 0.3, linesInBand: 2, curvature: 0.8 },
    star: { layout: 'motif', motifN: 7, motifKind: 'star', breaks: 'none', bandWidth: 0.34, linesInBand: 2, curvature: 0.7 },
    wheel: { layout: 'motif', motifN: 8, motifKind: 'wheel', breaks: 'none', bandWidth: 0.34, linesInBand: 2, curvature: 0.7 },
    circlePanel: { layout: 'panel', panelShape: 'circle', cols: 10, breaks: 'random', breakChance: 0.2, symmetry: 'mirror-both', bandWidth: 0.38, linesInBand: 2, curvature: 0.62 },
    cross: { layout: 'panel', panelShape: 'cross', cols: 12, breaks: 'random', breakChance: 0.2, symmetry: 'mirror-h', bandWidth: 0.38, linesInBand: 2, curvature: 0.62 },
    celticCross: { layout: 'panel', panelShape: 'celticCross', cols: 24, breaks: 'none', symmetry: 'mirror-h', bandWidth: 0.38, linesInBand: 2, curvature: 0.62 },
    heart: { layout: 'panel', panelShape: 'heart', cols: 12, breaks: 'random', breakChance: 0.18, symmetry: 'mirror-h', bandWidth: 0.38, linesInBand: 2, curvature: 0.62 },
    diamondPanel: { layout: 'panel', panelShape: 'diamond', cols: 12, breaks: 'none', bandWidth: 0.38, linesInBand: 2, curvature: 0.62 },
    doubleBand: { layout: 'panel', panelShape: 'rect', breaks: 'random', breakChance: 0.25, symmetry: 'mirror-both', cols: 6, linesInBand: 3, bandWidth: 0.5, curvature: 0.62 },
    triskele: { layout: 'spiral', spiralArms: 3, spiralTurns: 2.5, spiralSwirl: 0.5, spiralRing: true, bandWidth: 0.4, linesInBand: 2 },
    spirals4: { layout: 'spiral', spiralArms: 4, spiralTurns: 2, spiralSwirl: 0.6, spiralRing: true, bandWidth: 0.4, linesInBand: 2 },
    meander: { layout: 'key', keyDiagonal: false, keyDepth: 1, keyRows: 6, keyBorders: true },
    diagonalKey: { layout: 'key', keyDiagonal: true, keyDepth: 2, keyRows: 8, keyBorders: false },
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
function buildBase(p, b, wall = null) {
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
    // Ringene ligger tettere innerst (geometrisk), så rutene blir omtrent like brede som høye
    const radius = (i) => (r0 > 0.05 ? r0 * Math.pow(1 / r0, i / R) : r0 + ((1 - r0) * i) / R);
    const inner0 = radius(0) < 1e-6; // ingen hull: alle eiker møtes i midten
    const pt = (i, k) => (i === 0 && inner0 ? vert('c', 0, 0) : vert(`${i},${k}`, radius(i) * Math.cos((k / S) * Math.PI * 2), radius(i) * Math.sin((k / S) * Math.PI * 2)));
    for (let i = 0; i <= R; i++)
      for (let k = 0; k < S; k++) {
        if (!(i === 0 && inner0)) edge(pt(i, k), pt(i, (k + 1) % S), { border: i === 0 || i === R, kind: 'c', i, k, S, R });
        if (i < R) edge(pt(i, k), pt(i + 1, k), { border: false, kind: 'r', i, k, S, R });
      }
    return { V, E, aspect: 1 };
  }

  if (p.layout === 'motif') {
    // Enkeltknuter: medialgrafen til en mangekant gir (2, n)-torusknuter: n = 3 er triquetra,
    // n = 4 Salomos knute (to løkker), større n stjerneknuter. Eiker, indre mangekant eller dobbel ring
    // gir rikere knuter med samme symmetri.
    const n = Math.max(2, Math.round(p.motifN));
    const kind = p.motifKind || 'polygon';
    const a0 = -Math.PI / 2;
    const at = (r, t) => [r * Math.cos(a0 + t), r * Math.sin(a0 + t)];
    const outer = [];
    for (let k = 0; k < n; k++) outer.push(vert(`o${k}`, ...at(1, (k / n) * Math.PI * 2)));
    for (let k = 0; k < n; k++) edge(outer[k], outer[(k + 1) % n], { border: true, kind: 'm', mk: `o${k}` });
    if (kind === 'wheel') {
      const c = vert('c', 0, 0);
      for (let k = 0; k < n; k++) edge(c, outer[k], { border: false, kind: 'm', mk: `s${k}` });
    } else if (kind === 'star' || kind === 'double') {
      const r2 = kind === 'star' ? 0.5 : 0.48;
      const off = kind === 'star' ? Math.PI / n : 0;
      const inner = [];
      for (let k = 0; k < n; k++) inner.push(vert(`i${k}`, ...at(r2, (k / n) * Math.PI * 2 + off)));
      for (let k = 0; k < n; k++) edge(inner[k], inner[(k + 1) % n], { border: false, kind: 'm', mk: `i${k}` });
      for (let k = 0; k < n; k++) {
        edge(inner[k], outer[k], { border: false, kind: 'm', mk: `a${k}` });
        if (kind === 'star') edge(inner[k], outer[(k + 1) % n], { border: false, kind: 'm', mk: `b${k}` });
      }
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
  // Formen som vegg (inne i formen): rutenettet dekker formens ramme, ikke hele tegneområdet
  if (wall && p.layout === 'panel' && wall.mode !== 'outside' && wall.bbox && wall.bbox.w > 1 && wall.bbox.h > 1) {
    const bb = wall.bbox;
    const m = Math.min(bb.w, bb.h) * 0.04;
    b = { x: bb.x - m, y: bb.y - m, w: bb.w + 2 * m, h: bb.h + 2 * m };
  }
  let cols = Math.max(2, Math.round(p.cols));
  let rows = p.squareCells ? Math.max(2, Math.round((b.h / b.w) * cols)) : Math.max(2, Math.round(p.rows));
  if (p.breaks === 'islands' && p.layout === 'panel') {
    // Frittstående knuter: antall ruter må gå opp i hele knuter (m ruter + 1 rute mellomrom)
    const m = Math.max(1, Math.round(p.islandSize));
    const fit = (n) => Math.max(1, Math.round((n + 1) / (m + 1))) * (m + 1) - 1;
    cols = fit(cols);
    rows = p.squareCells ? fit(Math.round((b.h / b.w) * (cols + 1)) - 1) : fit(rows);
  }
  const fc = Math.max(1, Math.round(p.frameCells));
  const inFrame = (x, y) => p.layout !== 'frame' || x <= fc || y <= fc || x >= cols - fc || y >= rows - fc;
  // En rute (x..x+1, y..y+1) er med hvis den ligger i rammen
  let mask = null;
  let maskReady = false;
  const cellOn = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && (p.layout !== 'frame' || x < fc || y < fc || x >= cols - fc || y >= rows - fc) && (!getMask() || mask[y * cols + x] === 1);
  // Frittstående knuter får litt ekstra luft mellom seg, så løkkene har plass til å bli runde
  const isl = p.breaks === 'islands' && p.layout === 'panel' ? Math.max(1, Math.round(p.islandSize)) : 0;
  const gx = (x) => (isl ? x + 0.3 * Math.floor(x / (isl + 1)) : x);
  // Formen fra «Form»-delen som vegg: rutenettet legges fast over arket, og bare ruter som (med
  // plass til vendingene) ligger helt på riktig side av formkanten, er med
  let place = null;
  let cellTest = null;
  if (wall && p.layout === 'panel') {
    const W = gx(cols), H = gx(rows);
    const pad = 0.6;
    const sc = Math.min(b.w / (W + 2 * pad), b.h / (H + 2 * pad));
    const ox = b.x + (b.w - W * sc) / 2, oy = b.y + (b.h - H * sc) / 2;
    place = { sc, ox, oy };
    const keepIn = wall.mode !== 'outside';
    cellTest = (x, y) => {
      for (const fx of [-0.45, 0.5, 1.45])
        for (const fy of [-0.45, 0.5, 1.45]) {
          const q = [ox + gx(x + fx) * sc, oy + gx(y + fy) * sc];
          if (wall.inside(q[0], q[1]) !== keepIn) return false;
        }
      return true;
    };
  }
  function getMask() {
    if (!maskReady) {
      maskReady = true;
      mask = p.layout === 'panel' ? shapeMask(p.panelShape, cols, rows, cellTest) : null;
    }
    return mask;
  }
  const vert0 = vert;
  const vertR = (key, x, y) => vert0(key, gx(x), gx(y));
  for (let y = 0; y <= rows; y++)
    for (let x = 0; x <= cols; x++) {
      const vert = vertR;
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
  return { V, E, aspect: cols / rows, place };
}

/**
 * Hvilke ruter i panelet som er med for en gitt form. Ruter som bare henger i et hjørne eller
 * stikker ut alene, ryddes bort/fylles inn, så båndene kan vende pent langs kanten.
 * `custom` er en funksjon (x, y) → bool per rute (formen fra «Form»-delen som vegg), hvis den er gitt.
 */
export function shapeMask(shape, cols, rows, custom) {
  if ((!shape || shape === 'rect') && !custom) return null;
  const m = new Uint8Array(cols * rows);
  const hx = cols / 2, hy = rows / 2;
  const R = Math.min(hx, hy);
  const arm = Math.max(2, Math.round(Math.min(cols, rows) / (shape === 'celticCross' ? 6 : 3)));
  const heart = shape === 'heart' ? heartPoly() : null;
  const inside = (x, y) => {
    const X = x + 0.5 - hx, Y = y + 0.5 - hy;
    if (custom) return custom(x, y);
    switch (shape) {
      case 'circle': return X * X + Y * Y <= R * R;
      case 'oval': return (X / hx) ** 2 + (Y / hy) ** 2 <= 1;
      case 'diamond': return Math.abs(X) / hx + Math.abs(Y) / hy <= 1.02;
      case 'octagon': return Math.abs(X) / hx + Math.abs(Y) / hy <= 1.45;
      case 'cross':
      case 'celticCross': {
        // Korset: loddrett stamme og tverrarm litt over midten
        const cy = -rows * 0.14;
        const half = arm / 2;
        if (shape === 'cross') return Math.abs(X) <= half || Math.abs(Y - cy) <= half;
        // Keltisk kors: korte armer og topp, lang stamme, og en ring rundt krysset
        const r0 = half * 1.41 + 4;
        const reach = Math.min(hx - 0.5, r0 + 0.95 + arm * 0.8);
        const stem = Math.abs(X) <= half && Y >= cy - reach;
        const bar = Math.abs(Y - cy) <= half && Math.abs(X) <= reach;
        const r = Math.hypot(X, Y - cy);
        const ring = r >= r0 - 0.95 && r <= r0 + 0.95;
        return stem || bar || ring;
      }
      case 'heart': return pointInPoly([(X / R) * 1.05, (Y / R) * 1.05], heart);
      default: return true;
    }
  };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) m[y * cols + x] = inside(x, y) ? 1 : 0;
  const on = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && m[y * cols + x] === 1;
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        // Ruter som bare møtes i et hjørne: fyll inn en av nabo-rutene
        for (const [dx, dy] of [[1, 1], [1, -1]]) {
          if (on(x, y) && on(x + dx, y + dy) && !on(x + dx, y) && !on(x, y + dy)) {
            m[y * cols + x + dx] = 1;
            changed = true;
          }
        }
        // Ruter med høyst én nabo langs en kant stikker ut som en pinne: fjern dem
        if (on(x, y)) {
          const nb = (on(x - 1, y) ? 1 : 0) + (on(x + 1, y) ? 1 : 0) + (on(x, y - 1) ? 1 : 0) + (on(x, y + 1) ? 1 : 0);
          if (nb <= 1) { m[y * cols + x] = 0; changed = true; }
        }
      }
    if (!changed) break;
  }
  return m;
}

// Hjerteformen (klassisk parameterkurve), skalert til omtrent −1 … 1
function heartPoly() {
  const out = [];
  for (let i = 0; i < 120; i++) {
    const t = (i / 120) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    out.push([x / 17, -(y - 2.5) / 15.5]);
  }
  return out;
}

function pointInPoly([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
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


/** Skalerer grunnrutenettet (enhetskoordinater) inn i tegneområdet, med plass til vendingene. */
function placeBase(V, E, b) {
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
}

/** Stabil nøkkel for en kant (brukes til egne brudd). */
function edgeKey(e) {
  if (e.kind === 'm') return 'm' + e.mk;
  if (e.kind === 'c' || e.kind === 'r') return `${e.kind}${e.i},${e.k}`;
  if (e.j !== undefined) return `${e.kind}${e.i},${e.j}`;
  return `${e.kind}${e.x},${e.y}`;
}

/**
 * Finner kanten (krysset) nærmest et punkt på arket, for å slå et brudd av eller på ved trykk.
 * Returnerer nøkkelen, eller null hvis trykket ikke var nær noen kant.
 */
export function edgeAt(p, b, pt, wall = null) {
  if (p.layout === 'spiral' || p.layout === 'key') return null;
  const { V, E, place } = buildBase(p, b, wall);
  if (place) for (const v of V) { v[0] = place.ox + v[0] * place.sc; v[1] = place.oy + v[1] * place.sc; }
  else placeBase(V, E, b);
  const lens = E.map((e) => len(sub(V[e.a], V[e.b]))).sort((m, n) => m - n);
  const cell = lens.length ? lens[Math.floor(lens.length / 2)] : 10;
  let best = null, bd = Infinity;
  for (const e of E) {
    const a = V[e.a], c = V[e.b];
    const ab = sub(c, a);
    const t = Math.max(0.15, Math.min(0.85, dot(sub(pt, a), ab) / (dot(ab, ab) || 1)));
    const d = len(sub(pt, add(a, mul(ab, t))));
    if (d < bd) { bd = d; best = e; }
  }
  return best && bd < 0.45 * cell ? edgeKey(best) : null;
}

// ---------------------------------------------------------------- brudd

function isBreak(e, p, seed) {
  // Randkantene beholdes: der vender båndene mykt mot nabokrysset
  if (e.border && !(p.breaks === 'islands' && !p.islandBorder && e.x !== undefined)) return false;
  const mode0 = p.breaks;
  if (mode0 === 'none') return false;
  const rectGrid = e.kind === 'h' || e.kind === 'v';
  const mode = mode0 === 'islands' && !(rectGrid && e.x !== undefined) ? 'checker' : mode0;
  const every = Math.max(2, Math.round(p.breakEvery));
  const dirOk = (horizontal) => p.breakDirection === 'mixed' || (p.breakDirection === 'horizontal') === horizontal;

  if (e.kind === 'm') return mode0 === 'random' && rand(seed, `m${e.mk}`) < p.breakChance;

  if (e.kind === 'c' || e.kind === 'r') {
    // Polart rutenett
    const { i, k, S } = e;
    // En brutt kant gir en vegg på tvers av kanten: eiker = brutte ringkanter, ringer = brutte eiker
    if (mode === 'spokes') return e.kind === 'c' && k % every === 0;
    if (mode === 'concentric') return e.kind === 'r' && i > 0 && i % every === 0;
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
  // En brutt kant gir en åpning på tvers av kanten: vannrette åpninger kommer fra loddrette kanter
  if (mode !== 'islands' && mode !== 'stripes' && !dirOk(!horizontal)) return false;
  // Midtpunktet til kanten, for symmetri
  const mx = horizontal ? x + 0.5 : x;
  const my = horizontal ? y : y + 0.5;
  switch (mode) {
    case 'islands': {
      // Rutenettet deles i frittstående knuter (øyer) på m × m ruter
      const m = Math.max(1, Math.round(p.islandSize));
      return horizontal ? (x + 1) % (m + 1) === 0 : (y + 1) % (m + 1) === 0;
    }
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
    case 'stripes': {
      // Hele «vegger» på tvers: flettet deles i striper (i en ramme: på tvers av rammebåndet)
      if (p.layout === 'frame') {
        const fc = Math.max(1, Math.round(p.frameCells));
        const side = (mx < fc || mx > cols - fc) && my > fc && my < rows - fc;
        const topBot = (my < fc || my > rows - fc) && mx > fc && mx < cols - fc;
        if (!horizontal && side) return y % every === 0;
        if (horizontal && topBot) return x % every === 0;
        return false;
      }
      if (p.breakDirection === 'vertical') return horizontal && x % every === 0 && x > 0;
      return !horizontal && y % every === 0 && y > 0;
    }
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
  // Et punkt med bare to kanter igjen som ligger på linje, gir et «øye» (to bånd som krysser to
  // ganger rett etter hverandre). Det tillates ikke.
  const liveAt = (v, except) => E.filter((f) => f !== except && !f.broken && (f.a === v || f.b === v));
  const straight = (v, except) => {
    const two = liveAt(v, except);
    if (two.length !== 2) return false;
    const d = two.map((f) => unit(sub(V[f.a === v ? f.b : f.a], V[v])));
    return dot(d[0], d[1]) < -0.85;
  };
  for (const e of wanted) {
    if (deg[e.a] <= 2 || deg[e.b] <= 2) continue;
    if ((deg[e.a] === 3 && straight(e.a, e)) || (deg[e.b] === 3 && straight(e.b, e))) continue;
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

export function generate({ boundsMm: b, params: p, rng, shapeWall = null }) {
  if (p.layout === 'spiral') return spiralLayers(b, p);
  if (p.layout === 'key') return keyLayers(b, p);
  const seed = (rng.int(1, 2 ** 30) ^ 0x5bd1e995) >>> 0;
  const { V, E, aspect, place } = buildBase(p, b, shapeWall);
  for (const e of E) e.broken = isBreak(e, p, seed);
  cleanBreaks(V, E, p);
  // Egne brudd fra trykk på arket: hver kant i listen snus (brudd ↔ kryss)
  const edits = new Set(String(p.tapEdits || '').split(';').filter(Boolean));
  if (edits.size) for (const e of E) if (edits.has(edgeKey(e))) e.broken = !e.broken;

  if (place) for (const v of V) { v[0] = place.ox + v[0] * place.sc; v[1] = place.oy + v[1] * place.sc; }
  else placeBase(V, E, b);
  void aspect;

  // Typisk kantlengde i mm (til båndbredde og kurver)
  // Nedre kvartil, så båndet får plass også der rutene er små (innerst i en ring)
  const lens = E.filter((e) => !e.broken).map((e) => len(sub(V[e.a], V[e.b]))).sort((m, n) => m - n);
  const cell = lens.length ? lens[Math.floor(lens.length * 0.25)] : 10;
  const strands = traceStrands(V, E);

  // Over/under: samme «håndretning» i alle kryss gir en vekselvis flette (over, under, over ...).
  // Båndet som ligger 45° mot klokka fra kanten, går over.
  for (const st of strands)
    for (const c of st) {
      const e = E[c.e];
      const d = unit(sub(V[e.b], V[e.a]));
      const diag = unit(add(d, rot(d)));
      c.over = (dot(diag, c.t) ** 2 > 0.5) !== !!p.flipWeave;
    }

  const N = 24;
  const curv = p.curvature;
  // Tegner alle bånd med gitt båndbredde (mm). Kalles på nytt med smalere bånd hvis kantene ellers
  // ville krysse hverandre (for brede bånd i forhold til rutene).
  const drawBands = (bandW) => {
  const main = [], inner = [], perStrand = [];
  const lines = Math.max(1, Math.round(p.linesInBand));
  // Andel av båndbredden for hver strek (-0.5 … 0.5)
  const fracs = lines === 1 ? [0] : Array.from({ length: lines }, (_, i) => -0.5 + i / (lines - 1));
  // Båndbredde i hvert kryss: i en ring følger den rutestørrelsen (smalere innerst)
  const liveLen = new Map();
  E.forEach((e, k) => { if (!e.broken) liveLen.set(k, len(sub(V[e.a], V[e.b]))); });
  const nearLens = (k) => {
    const e = E[k], out = [];
    E.forEach((f, j) => { if (j !== k && !f.broken && (f.a === e.a || f.b === e.a || f.a === e.b || f.b === e.b)) out.push(liveLen.get(j)); });
    return out;
  };
  const wCache = new Map();
  const widthAt = (k) => {
    if (p.layout !== 'ring') return bandW;
    if (!wCache.has(k)) {
      const ns = nearLens(k);
      const m = ns.length ? ns.reduce((a, b2) => a + b2, 0) / ns.length : liveLen.get(k);
      wCache.set(k, (bandW / cell) * Math.min(liveLen.get(k), m));
    }
    return wCache.get(k);
  };
  for (const st of strands) for (const c of st) c.w = widthAt(c.e);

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
    const wl = ((a.w || bandW) + (c.w || bandW)) / 2;
    const sweepR = Math.max(0.3, Math.min(0.5, wl / (2 * Lref) + 0.12));
    const radius = (Lb) => Math.max(0.06 * Lb, Math.min(0.42 * Lb, 0.5 * Lb - 0.5 * (wl + Math.max(0, p.gapMm)) - 0.04 * Lb));
    const addAt = (t, r) => {
      const ang = ang0 + t * sgn;
      const u = [Math.cos(ang), Math.sin(ang)];
      out.push({ p: add(v0, mul(u, r)), t: mul(rot(u), sgn) });
    };
    for (let i = 0; i + 1 < seq.length; i++) {
      const gap = angs[i + 1] - angs[i];
      const extra = Math.max(0, Math.ceil(gap / (Math.PI / 2) - 0.25) - 1);
      // Store sving uten brudd (randen, hjørnene, hullet i en ramme): ingen nabobånd på utsiden,
      // så buen kan gå rundt i omtrent samme avstand som kryssene ligger fra punktet
      for (let k = 1; k <= extra; k++) addAt(angs[i] + (gap * k) / (extra + 1), sweepR * Lref);
      if (i + 1 < seq.length - 1) addAt(angs[i + 1], Math.min(radius(seq[i + 1].L), sweepR * Lref));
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
    // Båndbredde langs løkken: glir lineært fra kryss til kryss
    const wArr = new Array(pts.length);
    for (let i = 0; i < n; i++) {
      const i0 = crossAt[i], i1 = i + 1 < n ? crossAt[i + 1] : pts.length - 1;
      const w0 = st[i].w, w1 = st[(i + 1) % n].w;
      for (let j = i0; j <= i1; j++) wArr[j] = w0 + ((w1 - w0) * (j - i0)) / Math.max(1, i1 - i0);
    }
    const sArr = [0];
    for (let i = 1; i < pts.length; i++) sArr.push(sArr[i - 1] + len(sub(pts[i], pts[i - 1])));
    const nrm = pts.map((_, i) => {
      const a = pts[i === 0 ? pts.length - 2 : i - 1];
      const c = pts[i === pts.length - 1 ? 1 : i + 1];
      return rot(unit(sub(c, a)));
    });
    return { st, pts, crossAt, sArr, total: sArr[sArr.length - 1], nrm, wArr };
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
  const cutRof = (w) => (lines === 1 ? 0 : w / 2) + Math.max(0, p.gapMm);
  // Hvor langt fra krysset en åpning kan nå (også når båndene krysser skrått)
  const reachOf = (w) => (cutRof(w) + w / 2) * 2 + 1;
  const localPiece = ({ P, idx, ci }) => {
    const ws = [];
    const s0 = P.sArr[idx];
    const reach = reachOf(P.st[ci].w);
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
      ws.unshift(P.wArr[j]);
    }
    for (let k = 0; k <= m; k++) {
      const j = (idx + k) % m;
      const ds = (P.sArr[j] - s0 + P.total) % P.total;
      if (k > 0 && ds > fwd) break;
      out.push(P.pts[j]);
      ws.push(P.wArr[j]);
    }
    out.ws = ws;
    return out;
  };
  // Avstand fra q til over-båndets kant (negativ = inne i båndet), med båndbredden der
  const halfOf = (w) => (lines === 1 ? 0 : w / 2);
  const distToBand = (q, pl) => {
    let best = Infinity;
    for (let i = 0; i + 1 < pl.length; i++) {
      const a = pl[i], b2 = pl[i + 1];
      const ab = sub(b2, a);
      const t = Math.max(0, Math.min(1, dot(sub(q, a), ab) / (dot(ab, ab) || 1)));
      const w = pl.ws ? pl.ws[i] + (pl.ws[i + 1] - pl.ws[i]) * t : 0;
      best = Math.min(best, len(sub(q, add(a, mul(ab, t)))) - halfOf(w));
    }
    return best;
  };

  // 3) Kantlinjer: forskjøvet senterlinje, løkker i trange vendinger fjernet, og åpninger klippet
  //    geometrisk mot over-båndet (så under-båndets kanter stopper akkurat ved over-båndets kant)
  paths.forEach((P) => {
    const { st, pts, crossAt, sArr, total, nrm, wArr } = P;
    const unders = p.weave ? st.map((c, i) => ({ c, i, s: sArr[crossAt[i]] })).filter(({ c }) => !c.over) : [];
    const pieces = unders.map(({ c, i, s }) => {
      const ov = overAt.get(c.e);
      const wo = ov ? ov.P.st[ov.ci].w : c.w;
      const reach = reachOf(Math.max(wo, c.w));
      return { s, cutR: cutRof(wo), back: Math.min(reach, P.halfPrev[i]), fwd: Math.min(reach, P.halfNext[i]), pl: ov ? localPiece(ov) : [] };
    });
    const wMean = wArr.reduce((a, b2) => a + b2, 0) / wArr.length;
    const mine = [];
    fracs.forEach((fr, oi) => {
      const raw = pts.map((q, i) => add(q, mul(nrm[i], fr * wArr[i])));
      let ring = removeLoops(raw);
      if (p.cornerStyle !== 'pointed') ring = roundKinks(ring, Math.max(0.15, wMean * 0.18));
      // Buelengde langs senterlinjen for hvert punkt (til å finne nærmeste kryss)
      const sOf = ring.map((r) => sArr[Math.min(sArr.length - 1, r.i)]);
      const near = (sv) => pieces.filter(({ s, back, fwd }) => {
        const ahead = (sv - s + total) % total; // fremover fra krysset
        return ahead <= fwd || total - ahead <= back;
      });
      const gapC = Math.max(0.08, p.gapMm); // litt luft også ved 0, så strekene ikke krysser
      const inside = (q, sv) => near(sv).some(({ pl }) => pl.length >= 2 && distToBand(q, pl) < gapC);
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
      const edgeLine = oi === 0 || oi === fracs.length - 1;
      for (const pl of runs) {
        if (len(sub(pl[pl.length - 1], pl[0])) < 0.15 && pl.length < 4) continue;
        mine.push(pl);
        if (p.layerMode === 'edges-inner' && !edgeLine) inner.push(pl);
        else main.push(pl);
      }
    });
    perStrand.push(mine);
  });
  return { main, inner, perStrand };
  };

  let bandW = p.bandWidth * cell;
  let best = null;
  for (let attempt = 0; attempt < 7; attempt++) {
    const res = drawBands(bandW);
    const n = countCrossings(res.main.concat(res.inner), { ends: true });
    if (!best || n < best.n) best = { ...res, n };
    if (n === 0) break;
    bandW *= 0.88;
  }
  const { main, inner, perStrand } = best;

  // Tilpass til tegneområdet hvis vendingene ytterst stikker utenfor
  {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const pl of main.concat(inner)) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const k = Math.min(1, b.w / Math.max(1e-9, x1 - x0), b.h / Math.max(1e-9, y1 - y0));
    if (!place && (k < 1 || x0 < b.x || y0 < b.y || x1 > b.x + b.w || y1 > b.y + b.h)) {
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

// ---------------------------------------------------------------- spiraler (triskele)

/** Skalerer og sentrerer polylinjer (enhetskoordinater) inn i tegneområdet. */
function fitInto(b, pls, margin = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pl of pls) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min((b.w - 2 * margin) / Math.max(1e-9, x1 - x0), (b.h - 2 * margin) / Math.max(1e-9, y1 - y0));
  const ox = b.x + b.w / 2 - ((x0 + x1) / 2) * k, oy = b.y + b.h / 2 - ((y0 + y1) / 2) * k;
  return pls.map((pl) => pl.map(([x, y]) => [ox + x * k, oy + y * k]));
}

function offsetLine(pts, d) {
  return pts.map((q, i) => {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)];
    const n = rot(unit(sub(c, a)));
    return add(q, mul(n, d));
  });
}

/**
 * Triskele og andre spiralornamenter (La Tène): n spiraler rundt midten, hver koblet inn til
 * en felles nav-ring med en S-formet arm. Tegnes som bånd med samme antall streker som knutene.
 */
function spiralLayers(b, p) {
  const n = Math.max(2, Math.round(p.spiralArms));
  const turns = Math.max(0.5, p.spiralTurns);
  const d = 0.5; // avstand fra midten til spiralsentrene
  const Rs = d * Math.sin(Math.PI / n) * (n === 2 ? 0.62 : 0.8);
  const Theta = turns * Math.PI * 2;
  const pitch = Rs / turns;
  const w = Math.min(0.8, Math.max(0.08, p.bandWidth)) * pitch;
  const lines = Math.max(1, Math.round(p.linesInBand));
  const fracs = lines === 1 ? [0] : Array.from({ length: lines }, (_, i) => -0.5 + i / (lines - 1));
  const hubR = w * Math.max(0.9, 0.62 / Math.sin(Math.PI / n));
  const swirl = Math.max(0, Math.min(1, p.spiralSwirl));
  const out = [];
  const th0 = Math.min(Theta * 0.5, Math.max(0.9 * Math.PI, (w * 1.2 * Theta) / Rs));
  for (let k = 0; k < n; k++) {
    const phi = -Math.PI / 2 + (k / n) * Math.PI * 2;
    const c = [d * Math.cos(phi), d * Math.sin(phi)];
    // Ytterste punkt på spiralen ligger mot midten, litt dreid så armen svinger inn
    const toO = Math.atan2(-c[1], -c[0]);
    const beta = toO - Theta - 0.5 - 0.6 * swirl;
    const spiral = [];
    const steps = Math.max(80, Math.round(turns * 90));
    for (let i = 0; i <= steps; i++) {
      const th = th0 + ((Theta - th0) * i) / steps;
      const r = Rs * (th / Theta);
      spiral.push([c[0] + r * Math.cos(beta + th), c[1] + r * Math.sin(beta + th)]);
    }
    // Armen fra spiralens ytterende inn til navet (kubisk Bézier med samme retning i skjøten)
    const e = spiral[spiral.length - 1];
    const te = unit(sub(e, spiral[spiral.length - 2]));
    const ang = Math.atan2(c[1], c[0]) + (0.35 + 0.9 * swirl) * Math.PI / n;
    const hub = [hubR * Math.cos(ang), hubR * Math.sin(ang)];
    const th = [-Math.cos(ang), -Math.sin(ang)];
    const L = len(sub(e, hub)) * 0.55;
    const arm = bezier(e, add(e, mul(te, L)), sub(hub, mul(th, L)), hub, 40).slice(1);
    const center = spiral.concat(arm);
    const offs = fracs.map((fr) => offsetLine(center, fr * w));
    for (const o of offs) out.push(o);
    // Innerste ende: halvsirkel som lukker båndet
    if (lines > 1) {
      const a0 = center[0], t0 = unit(sub(center[1], center[0]));
      const nrm = rot(t0);
      const cap = [];
      for (let i = 0; i <= 16; i++) {
        const t = (i / 16) * Math.PI;
        const dir = add(mul(nrm, Math.cos(t) * (w / 2)), mul(t0, -Math.sin(t) * (w / 2)));
        cap.push(add(a0, dir));
      }
      out.push(cap);
    }
  }
  // Navet: ring(er) som armene møtes i
  const circle = (r, m = 96) => Array.from({ length: m + 1 }, (_, i) => [r * Math.cos((i / m) * Math.PI * 2), r * Math.sin((i / m) * Math.PI * 2)]);
  const hubOut = hubR + (lines > 1 ? w / 2 : 0);
  // Armene klippes mot navet, så strekene ender på navringen
  const cut = (pl) => {
    const res = [];
    let cur = [];
    for (const q of pl) {
      if (len(q) < hubOut - 1e-9) { if (cur.length > 1) res.push(cur); cur = []; continue; }
      cur.push(q);
    }
    if (cur.length > 1) res.push(cur);
    return res;
  };
  const pls = out.flatMap(cut);
  pls.push(circle(hubOut));
  if (lines > 1) pls.push(circle(Math.max(w * 0.3, hubOut - w)));
  if (p.spiralRing) {
    let rMax = 0;
    for (const pl of pls) for (const q of pl) rMax = Math.max(rMax, len(q));
    const gap = w * 0.9;
    pls.push(circle(rMax + gap, 240));
    if (lines > 1) pls.push(circle(rMax + gap + w, 240));
  }
  return [{ layerIndex: 0, name: 'Spiraler', polylines: fitInto(b, pls) }];
}

// ---------------------------------------------------------------- nøkkelmønster (meander)

/**
 * Én periode av en meander med dybde D. Linjen følger en firkantspiral (avstand 2 mellom
 * omdreiningene) inn på ytre spor og ut igjen på indre spor, så alle parallelle linjer får avstand 1.
 * D = 1 er den klassiske greske nøkkelen. Returnerer punkter fra (−0.5, 0) til (w − 0.5, 0).
 */
export function meanderUnit(D, ext = 0.5) {
  const B = D === 1 ? 1 : 1.5;
  const A = 2 * D;
  const T = B + 2 * D;
  // Senterlinjen: stamme opp, så 2D sider som krymper med 2 for hvert par
  const C = [[0, 0], [0, T]];
  let l = 0, r = A, t = T, bt = B;
  const dirs = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  for (let i = 0; i < 2 * D; i++) {
    const [dx, dy] = dirs[i % 4];
    const [x, y] = C[C.length - 1];
    let nx = x, ny = y;
    if (dx > 0) nx = r;
    if (dx < 0) { l += 2; nx = l; }
    if (dy < 0) ny = bt;
    if (dy > 0) { t -= 2; ny = t; }
    if (i % 4 === 1) { /* ned: neste høyreside blir 2 kortere */ r -= 2; }
    if (i % 4 === 2) bt += 2;
    C.push([nx, ny]);
  }
  // Forleng siste side litt, så vendingen ligger 1 fra nabosporet
  const n = C.length;
  const d = unit(sub(C[n - 1], C[n - 2]));
  C[n - 1] = add(C[n - 1], mul(d, ext - 0.5));
  // Venstre forskyvning (inn) og høyre (ut), med rette hjørner (gjæring)
  const off = (pts, k) => {
    const res = [];
    for (let i = 0; i < pts.length; i++) {
      const dPrev = i > 0 ? unit(sub(pts[i], pts[i - 1])) : null;
      const dNext = i + 1 < pts.length ? unit(sub(pts[i + 1], pts[i])) : null;
      const nPrev = dPrev ? rot(dPrev) : null, nNext = dNext ? rot(dNext) : null;
      if (!dPrev) res.push(add(pts[i], mul(nNext, k)));
      else if (!dNext) res.push(add(pts[i], mul(nPrev, k)));
      else res.push(add(pts[i], mul(add(nPrev, nNext), k)));
    }
    return res;
  };
  const inn = off(C, 0.5);
  const out = off(C, -0.5).reverse();
  const pts = inn.concat(out);
  return { w: A + 2, h: T + 0.5, pts };
}

function keyLayers(b, p) {
  const D = Math.max(1, Math.round(p.keyDepth));
  const unitPath = meanderUnit(D, D === 1 ? 0.5 : 1);
  const W = unitPath.w, H = unitPath.h;
  const rows = Math.max(1, Math.round(p.keyRows));
  const pls = [];
  const diag = !!p.keyDiagonal;
  const borders = !!p.keyBorders;
  const rowH = H + (borders ? 1.5 : 1.5);
  const totH = rows * rowH + (borders ? 1 : 0);
  // Skrått: mønsteret dreies 45° og må dekke hele diagonalen
  const spanW = diag ? b.w + b.h : b.w;
  const spanH = diag ? b.w + b.h : b.h;
  let u = spanH / totH; // mm per enhet
  let periods = Math.ceil(spanW / (W * u)) + 1;
  if (!diag) {
    // Rett: bare hele nøkler i bredden, sentrert
    periods = Math.max(1, Math.floor(b.w / (W * u)));
    u = Math.min(u, b.w / (periods * W));
  }
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH + (borders ? 1 : 0.75);
    const line = [];
    for (let k = 0; k < periods; k++) for (const [x, y] of unitPath.pts) line.push([k * W + x, y0 + y]);
    line.push([periods * W - 0.5, y0]);
    pls.push(line);
    if (borders) pls.push([[-0.5, y0 + H + 1], [periods * W - 0.5, y0 + H + 1]]);
  }
  if (borders) pls.push([[-0.5, 0], [periods * W - 0.5, 0]]);
  const totW = periods * W;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const ca = diag ? Math.SQRT1_2 : 1, sa = diag ? Math.SQRT1_2 : 0;
  // Speil y, så nøklene står «oppreist» (y nedover i mm)
  const mm = pls.map((pl) => pl.map(([x, y]) => {
    const X = (x - totW / 2) * u, Y = (totH / 2 - y) * u;
    return [cx + X * ca - Y * sa, cy + X * sa + Y * ca];
  }));
  return [{ layerIndex: 0, name: 'Nøkkelmønster', polylines: clipToRect(mm, b) }];
}

/** Klipper polylinjer til et rektangel (enkel parametrisk klipping per segment). */
function clipToRect(pls, b) {
  const out = [];
  const inside = (q) => q[0] >= b.x && q[0] <= b.x + b.w && q[1] >= b.y && q[1] <= b.y + b.h;
  for (const pl of pls) {
    let cur = [];
    for (let i = 0; i + 1 < pl.length; i++) {
      const a = pl[i], c = pl[i + 1];
      let t0 = 0, t1 = 1;
      const dx = c[0] - a[0], dy = c[1] - a[1];
      const clipT = (pp, qq) => {
        if (Math.abs(pp) < 1e-12) return qq >= 0;
        const r = qq / pp;
        if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
        else { if (r < t0) return false; if (r < t1) t1 = r; }
        return true;
      };
      if (clipT(-dx, a[0] - b.x) && clipT(dx, b.x + b.w - a[0]) && clipT(-dy, a[1] - b.y) && clipT(dy, b.y + b.h - a[1])) {
        const A = [a[0] + dx * t0, a[1] + dy * t0], C = [a[0] + dx * t1, a[1] + dy * t1];
        if (!cur.length) cur.push(A);
        cur.push(C);
        if (t1 < 1) { out.push(cur); cur = []; }
      } else if (cur.length) { out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur);
    void inside;
  }
  return out.filter((pl) => pl.length > 1);
}
