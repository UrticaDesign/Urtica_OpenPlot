// generators/celticKnot.js
// Keltiske knuter: flettverk bygget som medialgrafen til et rutenett (Cromwell/Mercat-metoden).
// Hver kant i grunnrutenettet blir et kryss der to bånd går over og under hverandre.
// Fjernes en kant («brudd»), snur båndene i stedet, og flettet blir til knuter.
// Kantene langs randen fjernes alltid, slik at båndene vender innover og alt blir lukkede løkker.
// Grunnrutenett: rektangulært panel, ramme rundt arket, ring (polart) eller trekantgitter.

import { hashSeed, createRng } from '../core/prng.js';
import { faceRegions } from '../core/globalFill.js';
import { fillRings, insideRings, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';

import { bisect, removeLoops, roundKinks, countCrossings } from '../core/tube.js';

const KNOT = (v) => v !== 'spiral' && v !== 'key';
const KNOT_FILL_PATTERNS = ['parallel', 'cross', 'wavy', 'zigzag', 'dots', 'stipple', 'concentric'].filter((k) => FILL_PATTERNS.includes(k));
const BAND = (v) => v !== 'key';

export const meta = {
  id: 'celticKnot',
  name: 'Keltiske knuter',
  // Får formen fra «Form»-delen også når kanten klipper, og bygger knuten etter den
  shapeAware: true,
  // Bygget innenfor formen (panel som bøyes eller legges inn til kanten): skal ikke klippes etterpå
  fitsShape: (p) => (p.layout === 'panel' && p.shapeFit !== 'cells') || p.layout === 'spiral' || p.layout === 'motif' || p.layout === 'ring',
  category: 'Mønster og ornament',
  params: [
    { key: 'style', label: 'Stil', type: 'select', preset: true, options: ['custom', 'plait', 'panel', 'quatrefoil', 'frame', 'ring', 'rosette', 'triangle', 'triquetra', 'solomon', 'star', 'wheel', 'circlePanel', 'cross', 'celticCross', 'heart', 'diamondPanel', 'doubleBand', 'triskele', 'spirals4', 'meander', 'diagonalKey'], labels: { custom: 'Egendefinert', plait: 'Enkel flette', panel: 'Knutepanel (tilfeldig, speilet)', quatrefoil: 'Firkløver-knuter', frame: 'Knuteramme rundt arket', ring: 'Knutering', rosette: 'Rosett', triangle: 'Trekantflett', triquetra: 'Triquetra (treenighetsknute)', solomon: 'Salomos knute', star: 'Stjerneknute', wheel: 'Hjulknute', circlePanel: 'Knuter i sirkel', cross: 'Knuter i kors', celticCross: 'Keltisk kors med ring', heart: 'Knuter i hjerte', diamondPanel: 'Knuter i rute (diamant)', doubleBand: 'Dobbel kant med midtlinje', triskele: 'Triskele (tre spiraler)', spirals4: 'Firedelt spiral', meander: 'Nøkkelmønster (meander)', diagonalKey: 'Skrått nøkkelmønster' }, default: 'panel' },
    { key: 'heading0', label: 'Rutenett', type: 'heading' },
    { key: 'layout', label: 'Grunnform', type: 'select', options: ['panel', 'frame', 'ring', 'triangle', 'motif', 'spiral', 'key'], labels: { panel: 'Panel (rutenett i en form)', frame: 'Ramme (bånd langs kanten)', ring: 'Ring / rosett (polart)', triangle: 'Trekantgitter', motif: 'Enkeltknute (triquetra, Salomo, stjerne, hjul)', spiral: 'Spiraler (triskele)', key: 'Nøkkelmønster (meander)' }, default: 'panel' },
    { key: 'panelShape', label: 'Panelets form', type: 'select', options: ['rect', 'circle', 'oval', 'diamond', 'octagon', 'cross', 'celticCross', 'heart'], labels: { rect: 'Rektangel', circle: 'Sirkel', oval: 'Oval', diamond: 'Rute (diamant)', octagon: 'Åttekant', cross: 'Kors', celticCross: 'Keltisk kors med ring', heart: 'Hjerte' }, default: 'rect', showIf: { layout: 'panel' }, help: 'Knuten bygges etter formen, og båndene vender langs formens kant.' },
    { key: 'shapeFit', label: 'Knuten og formen', type: 'select', options: ['bend', 'cells'], labels: { bend: 'Bøy rutenettet etter formen (knuten snur langs kanten)', cells: 'Bare hele ruter innenfor formen (trappetrinn)' }, default: 'bend', noRandom: true, showIf: { layout: 'panel' }, help: 'Gjelder både «Panelets form» og formen fra «Form»-delen (for eksempel en sirkel). Bøy: rutenettet strekkes ut til formen, så knuten aldri skjæres av og løkkene ytterst følger kanten. Trappetrinn: bare ruter som får plass, er med.' },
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
    { key: 'weave', label: 'Over og under (åpning i kryssene)', type: 'checkbox', default: true, noRandom: true, showIf: { layout: KNOT }, help: 'Av: båndene smelter sammen i kryssene, så knuten blir et gitter med hull (som en sjablong).' },
    { key: 'gapMm', label: 'Luft rundt kryssene (mm)', type: 'range', min: 0, max: 4, step: 0.05, default: 0, help: '0 = strekene under krysset møter kanten av båndet over. Mer luft gir tydeligere over og under.', showIf: { layout: KNOT, weave: true } },
    { key: 'curvature', label: 'Rundhet i buene', type: 'range', min: 0.2, max: 1.2, step: 0.01, default: 0.62, showIf: { layout: KNOT } },
    { key: 'cornerStyle', label: 'Vendinger ved randen', type: 'select', options: ['round', 'pointed'], labels: { round: 'Runde', pointed: 'Spisse' }, default: 'round', showIf: { layout: KNOT } },
    { key: 'showGrid', label: 'Vis grunnrutenettet (hjelpelinjer)', type: 'checkbox', default: false, noRandom: true, showIf: { layout: KNOT } },
    { key: 'flipWeave', label: 'Snu over og under', type: 'checkbox', default: false, showIf: { layout: KNOT, weave: true } },
    { key: 'heading3', label: 'Fyll', type: 'heading', showIf: { layout: KNOT } },
    { key: 'knotFill', label: 'Fyll', type: 'select', options: ['none', 'band', 'holes', 'both'], labels: { none: 'Ingen fyll', band: 'Inni båndet', holes: 'Rommene mellom båndene', both: 'Begge, hvert på sitt lag' }, default: 'none', showIf: { layout: KNOT }, help: 'Inni båndet trenger minst 2 streker i båndet. Fyllet følger over og under i kryssene.' },
    { key: 'knotFillPattern', label: 'Fyllmønster', type: 'select', options: KNOT_FILL_PATTERNS, labels: Object.fromEntries(KNOT_FILL_PATTERNS.map((k) => [k, FILL_LABELS[k] || k])), default: 'parallel', showIf: { layout: KNOT, knotFill: (v) => v !== 'none' } },
    { key: 'knotFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 6, step: 0.05, default: 0.8, showIf: { layout: KNOT, knotFill: (v) => v !== 'none' } },
    { key: 'knotFillAngleDeg', label: 'Vinkel i fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { layout: KNOT, knotFill: (v) => v !== 'none' } },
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
  // Bøy rutenettet etter formen: hele rektangelet bygges og strekkes ut til formens kant etterpå
  // Jevne, fyldige former (sirkel, oval, mangekant): hele nettet bøyes. Former med spisser og
  // innhakk (hjerte, stjerne, egne former): vanlige ruter inni, og randpunktene legges på kanten.
  const target = p.layout === 'panel' && p.shapeFit !== 'cells' ? warpTarget(p, b, wall) : null;
  // Runde former: hele nettet bøyes, med avskårne hjørner (se `cut` under) så ingen ruter klemmes.
  // Frittstående knuter trenger hele ruter, så med mange ruter legges bare randpunktene på kanten.
  const round = target && target.solidity >= 0.97 && target.roundness >= 0.85 && target.starShaped;
  const warp = round && (p.breaks !== 'islands' || Math.round(p.cols) < 10) ? target : null;
  const snap = target && !warp ? target : null;
  if (snap) wall = { mode: 'inside', inside: snap.inside, bbox: snap.bbox, rings: snap.rings };
  if (warp) {
    b = warp.bbox;
    wall = null;
  } else if (wall && p.layout === 'panel' && wall.mode !== 'outside' && wall.bbox && wall.bbox.w > 1 && wall.bbox.h > 1) {
    const bb = wall.bbox;
    const m = Math.min(bb.w, bb.h) * 0.04;
    b = { x: bb.x - m, y: bb.y - m, w: bb.w + 2 * m, h: bb.h + 2 * m };
  }
  let cols = Math.max(2, Math.round(p.cols));
  // Former med spisser og smale armer (stjerne) trenger flere ruter for at knuten skal nå ut i dem
  if (snap) cols = Math.max(cols, snap.solidity < 0.75 ? 14 : snap.solidity < 0.9 ? 10 : 6);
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
    // Randpunktene flyttes ut til kanten etterpå, så en rute er med når midten (og litt rundt) er inne
    if (snap) cellTest = (x, y) => [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.2], [0.5, 0.8]].every(([fx, fy]) => wall.inside(ox + gx(x + fx) * sc, oy + gx(y + fy) * sc));
    else cellTest = (x, y) => {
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
      mask = p.layout === 'panel' && !warp ? shapeMask(snap ? 'custom' : p.panelShape, cols, rows, cellTest) : null;
    }
    return mask;
  }
  const vert0 = vert;
  // Runde former: et rektangel har fire hjørner som ville blitt klemt mot den runde kanten. Derfor tas
  // cut × cut ruter bort i hvert hjørne, og de to snittkantene sys sammen: punktet (cut, d) er det samme
  // som (d, cut). Da får alle ruter langs kanten samme form, og løkkene blir like hele veien rundt.
  const cut = warp && !isl && Math.min(cols, rows) >= 4 ? Math.max(1, Math.min(Math.round(Math.min(cols, rows) / 6), Math.floor((Math.min(cols, rows) - 2) / 2))) : 0;
  if (cut) {
    warp.evenRim = true;
    const inCorner = (x, y) => (x < cut || x >= cols - cut) && (y < cut || y >= rows - cut);
    const sewn = (x, y) => {
      // Avstand inn fra nærmeste side; på en loddrett snittkant (øvre/nedre felt) byttes de om
      const dx = Math.min(x, cols - x), dy = Math.min(y, rows - y);
      return dy === cut && dx < cut ? [x < cols / 2 ? cut : cols - cut, y < rows / 2 ? dx : rows - dx] : [x, y];
    };
    // Startplass: feltene utenfor midten strekkes ut så de sammen fyller hele rektangelet
    const start = (x, y) => {
      const dx = Math.min(x, cols - x), dy = Math.min(y, rows - y);
      const d = Math.min(dx, dy, cut) / cut;
      const u = (Math.max(cut, Math.min(cols - cut, x)) - cut) / (cols - 2 * cut);
      const v = (Math.max(cut, Math.min(rows - cut, y)) - cut) / (rows - 2 * cut);
      const lo = cut * d;
      return [lo + u * (cols - 2 * lo), lo + v * (rows - 2 * lo)];
    };
    const at = (x, y) => {
      const [sx, sy] = sewn(x, y);
      return vert0(`${sx},${sy}`, ...start(sx, sy));
    };
    const on = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !inCorner(x, y);
    for (let y = 0; y <= rows; y++)
      for (let x = 0; x <= cols; x++) {
        if (x < cols && (on(x, y - 1) || on(x, y))) {
          // Den vannrette snittkanten er den samme som den loddrette, og tas med bare én gang
          const seam = (y === cut || y === rows - cut) && (x < cut || x >= cols - cut);
          if (!seam) edge(at(x, y), at(x + 1, y), { border: y === 0 || y === rows, kind: 'h', x, y, cols, rows });
        }
        if (y < rows && (on(x - 1, y) || on(x, y))) edge(at(x, y), at(x, y + 1), { border: x === 0 || x === cols, kind: 'v', x, y, cols, rows });
      }
    // Hver rute som fire punkter i rekkefølge rundt (brukes til å gjøre rutene like store)
    warp.faces = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) if (on(x, y)) warp.faces.push([at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)]);
    return { V, E, aspect: cols / rows, place, warp, snap };
  }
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
  return { V, E, aspect: cols / rows, place, warp, snap };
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
function placeAll(V, E, b, place, warp, snap) {
  if (warp) warpGrid(V, E, warp);
  else if (place) for (const v of V) { v[0] = place.ox + v[0] * place.sc; v[1] = place.oy + v[1] * place.sc; }
  else placeBase(V, E, b);
  if (snap) snapGrid(V, E, snap);
}

/**
 * Legger randpunktene i et rutenett (punkter på kanter med rute bare på én side) inn til formens
 * kant, med plass til løkkene, fordeler dem jevnt langs kanten og glatter punktene innenfor.
 */
function snapGrid(V, E, tg) {
  const lens = E.map((e) => len(sub(V[e.a], V[e.b]))).sort((m, n) => m - n);
  const cell = lens.length ? lens[Math.floor(lens.length / 2)] : 10;
  const pad = (tg.padF ?? 0.3) * cell;
  const segs = [];
  for (const r of tg.rings) for (let i = 0; i < r.length; i++) segs.push([r[i], r[(i + 1) % r.length]]);
  if (!segs.length) return;
  const nearest = (q) => {
    let best = null, bd = Infinity;
    for (const [a, c] of segs) {
      const ab = sub(c, a);
      const t = Math.max(0, Math.min(1, dot(sub(q, a), ab) / (dot(ab, ab) || 1)));
      const pt = add(a, mul(ab, t));
      const d = len(sub(q, pt));
      if (d < bd) { bd = d; best = { pt, n: unit(rot(ab)) }; }
    }
    return best;
  };
  const rimNb = V.map(() => []);
  const nb = V.map(() => []);
  for (const e of E) {
    nb[e.a].push(e.b);
    nb[e.b].push(e.a);
    if (e.border) { rimNb[e.a].push(e.b); rimNb[e.b].push(e.a); }
  }
  const rim = V.map((_, i) => rimNb[i].length > 0);
  // Stjerneformede former (hjerte, stjerne): randpunktet går rett ut fra midten til kanten, så knuten
  // når helt ut i spissene; ellers til nærmeste punkt på kanten
  const radial = (q) => {
    const dx = q[0] - tg.c[0], dy = q[1] - tg.c[1];
    // Retningen i formens normerte rom (samme som tabellen T)
    let a = Math.atan2(dy / tg.hh, dx / tg.hw);
    if (a < 0) a += Math.PI * 2;
    const f = (a / (Math.PI * 2)) * tg.K;
    const k = Math.min(tg.K - 1, Math.floor(f));
    const t = tg.T[k] + (tg.T[k + 1] - tg.T[k]) * (f - k);
    const ex = Math.cos(a) * tg.hw * t, ey = Math.sin(a) * tg.hh * t;
    const D = Math.hypot(ex, ey) || 1;
    const hit = nearest([tg.c[0] + ex, tg.c[1] + ey]);
    // Avstanden inn fra kanten måles langs kantens normal, ikke langs strålen
    const cosT = hit ? Math.max(0.35, Math.abs(dot(hit.n, [ex / D, ey / D]))) : 1;
    const r = Math.max(D * 0.25, D - pad / cosT);
    return [tg.c[0] + (ex / D) * r, tg.c[1] + (ey / D) * r];
  };
  const project = (q) => {
    const hit = nearest(q);
    if (tg.starShaped && hit) {
      // Bare når kanten i stråleretningen ikke ligger mye lenger unna enn nærmeste kant (ellers
      // ville punkter ved et innhakk, som toppen av hjertet, blitt dratt på tvers av knuten)
      const r = radial(q);
      const dNear = Math.max(cell * 0.5, len(sub(q, hit.pt)));
      const outward = len(sub(r, tg.c)) >= len(sub(q, tg.c)) - pad * 0.5;
      if (outward && tg.inside(r[0], r[1]) && len(sub(q, r)) <= 1.6 * dNear + pad) return r;
    }
    if (!hit) return q;
    // Innover: normalen som peker inn i formen
    let n = hit.n;
    if (!tg.inside(hit.pt[0] + n[0] * cell * 0.05, hit.pt[1] + n[1] * cell * 0.05)) n = mul(n, -1);
    let r = add(hit.pt, mul(n, pad));
    if (!tg.inside(r[0], r[1])) r = add(hit.pt, mul(n, pad * 0.3));
    return r;
  };
  for (let it = 0; it < 8; it++) {
    const next = V.map((v, i) => {
      if (!rim[i]) return v;
      let q = v;
      if (it > 0 && rimNb[i].length) {
        // Jevn fordeling langs kanten: dra mot midtpunktet mellom randnaboene
        let ax = 0, ay = 0;
        for (const j of rimNb[i]) { ax += V[j][0]; ay += V[j][1]; }
        q = [v[0] * 0.5 + (ax / rimNb[i].length) * 0.5, v[1] * 0.5 + (ay / rimNb[i].length) * 0.5];
      }
      return project(q);
    });
    for (let i = 0; i < V.length; i++) {
      if (!rim[i]) continue;
      const q = next[i];
      // Ikke flytt et punkt så en kant til det går ut av formen (f.eks. tvers over innhakket i et hjerte)
      const ok = nb[i].every((j) => {
        const o = V[j];
        for (const f of [0.25, 0.5, 0.75]) if (!tg.inside(q[0] + (o[0] - q[0]) * f, q[1] + (o[1] - q[1]) * f)) return false;
        return true;
      });
      const tooClose = () => { const h = nearest(V[i]); return h && len(sub(V[i], h.pt)) < pad * 0.6; };
      if (ok || !tg.inside(V[i][0], V[i][1]) || tooClose()) { V[i][0] = q[0]; V[i][1] = q[1]; }
    }
  }
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < V.length; i++) {
      if (rim[i] || !nb[i].length) continue;
      let ax = 0, ay = 0;
      for (const j of nb[i]) { ax += V[j][0]; ay += V[j][1]; }
      const x = ax / nb[i].length, y = ay / nb[i].length;
      if (tg.inside(x, y)) { V[i][0] = x; V[i][1] = y; }
    }
  }
}

const WARP_SHAPES = new Set(['circle', 'oval', 'diamond', 'octagon', 'heart']);

/**
 * Formen rutenettet skal bøyes etter: formen fra «Form»-delen (innenfor), ellers panelets egen form.
 * Gir { inside(x, y), bbox, c, hw, hh, T } der T[k] er avstanden ut til kanten i retning k
 * (målt i halve rammebredder, så en ellipse gir T = 1 overalt). null hvis formen ikke passer.
 */
function warpTarget(p, b, wall) {
  let inside, bbox;
  if (wall) {
    if (wall.mode === 'outside' || !wall.bbox || wall.bbox.w < 1 || wall.bbox.h < 1) return null;
    inside = wall.inside;
    bbox = wall.bbox;
  } else {
    if (!WARP_SHAPES.has(p.panelShape)) return null;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const R = Math.min(b.w, b.h) / 2;
    const hw = p.panelShape === 'circle' || p.panelShape === 'heart' ? R : b.w / 2;
    const hh = p.panelShape === 'circle' || p.panelShape === 'heart' ? R : b.h / 2;
    const heart = p.panelShape === 'heart' ? heartPoly() : null;
    inside = (x, y) => {
      const X = (x - cx) / hw, Y = (y - cy) / hh;
      switch (p.panelShape) {
        case 'circle':
        case 'oval': return X * X + Y * Y <= 1;
        case 'diamond': return Math.abs(X) + Math.abs(Y) <= 1;
        case 'octagon': return Math.abs(X) + Math.abs(Y) <= 1.45 && Math.abs(X) <= 1 && Math.abs(Y) <= 1;
        default: return pointInPoly([X * 1.05, Y * 1.05], heart);
      }
    };
    // Rammen rundt formen
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const n = 200;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const x = b.x + (i / n) * b.w, y = b.y + (j / n) * b.h;
        if (!inside(x, y)) continue;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    if (!(x1 > x0 && y1 > y0)) return null;
    bbox = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const hw = bbox.w / 2, hh = bbox.h / 2;
  let c = [bbox.x + hw, bbox.y + hh];
  if (!inside(c[0], c[1])) {
    // Midten av rammen ligger utenfor: bruk tyngdepunktet
    let sx = 0, sy = 0, k = 0;
    for (let j = 0; j <= 80; j++)
      for (let i = 0; i <= 80; i++) {
        const x = bbox.x + (i / 80) * bbox.w, y = bbox.y + (j / 80) * bbox.h;
        if (inside(x, y)) { sx += x; sy += y; k++; }
      }
    if (!k) return null;
    c = [sx / k, sy / k];
    if (!inside(c[0], c[1])) return null;
  }
  const K = 720;
  const T = new Float64Array(K + 1);
  for (let k = 0; k < K; k++) {
    const a = (k / K) * Math.PI * 2;
    const dx = Math.cos(a) * hw, dy = Math.sin(a) * hh;
    const at = (t) => inside(c[0] + dx * t, c[1] + dy * t);
    let lo = 0, hi = 0;
    const step = 1 / 300;
    for (let t = step; t <= 3; t += step) {
      if (!at(t)) { hi = t; break; }
      lo = t;
    }
    if (!hi) hi = lo;
    for (let it = 0; it < 22 && hi > lo; it++) {
      const m = (lo + hi) / 2;
      if (at(m)) lo = m; else hi = m;
    }
    T[k] = lo;
  }
  T[K] = T[0];
  // Hvor «fyldig» formen er (areal mot konveks innhylling). Stjerner og andre former med dype
  // innhakk gir for skjeve ruter når nettet bøyes; der brukes hele ruter innenfor formen i stedet.
  const pts = [];
  for (let k = 0; k < K; k++) {
    const a = (k / K) * Math.PI * 2;
    pts.push([Math.cos(a) * hw * T[k], Math.sin(a) * hh * T[k]]);
  }
  const area = (poly) => {
    let A = 0;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b2 = poly[(i + 1) % poly.length]; A += a[0] * b2[1] - b2[0] * a[1]; }
    return Math.abs(A) / 2;
  };
  const rings = wall && wall.rings && wall.rings.length ? wall.rings : [pts.map(([x, y]) => [c[0] + x, c[1] + y])];
  const ring0 = rings.reduce((m, r) => (area(r) > area(m) ? r : m), rings[0]);
  const solidity = area(ring0) / (area(convexHull(ring0)) || 1);
  // Stjerneformet fra midten: strålen fra midten krysser kanten bare én gang
  const starShaped = rings.length === 1 && Math.abs(area(pts) - area(ring0)) < 0.01 * area(ring0);
  // Rundhet: 1 for sirkel, 0,91 for sekskant, 0,79 for kvadrat, 0,6 for trekant
  let perim = 0;
  for (let i = 0; i < ring0.length; i++) { const a = ring0[i], b2 = ring0[(i + 1) % ring0.length]; perim += Math.hypot(b2[0] - a[0], b2[1] - a[1]); }
  const roundness = (4 * Math.PI * area(ring0)) / (perim * perim || 1);
  return { inside, bbox, c, hw, hh, T, K, solidity, starShaped, rings, roundness };
}

/**
 * Strekker et rektangulært rutenett ut til formen. Randpunktene legges med lik avstand langs formens
 * kant, og punktene inni glattes (gjennomsnitt av naboene), så rutene blir jevne også i hjerter og
 * stjerner. Startpunktet er kvadrat → sirkel (elliptisk avbildning) og så ut til kanten.
 */
function warpGrid(V, E, w) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of V) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, sx = (x1 - x0) / 2 || 1, sy = (y1 - y0) / 2 || 1;
  const inset = 1;
  const K = w.K;
  const edgePt = (a, t, r) => [w.c[0] + Math.cos(a) * w.hw * t * r * inset, w.c[1] + Math.sin(a) * w.hh * t * r * inset];
  const tAt = (a) => {
    const f = (a / (Math.PI * 2)) * K;
    const k = Math.min(K - 1, Math.floor(f));
    return w.T[k] + (w.T[k + 1] - w.T[k]) * (f - k);
  };
  // Plass til løkkene ytterst: omtrent 0,6 rute innenfor kanten
  let nRim = 0;
  for (const [x, y] of V) if (Math.abs((x - mx) / sx) > 1 - 1e-9 || Math.abs((y - my) / sy) > 1 - 1e-9) nRim++;
  {
    let per = 0;
    for (let k = 0; k < K; k++) {
      const a0 = (k / K) * Math.PI * 2, a1 = ((k + 1) / K) * Math.PI * 2;
      per += Math.hypot(Math.cos(a1) * w.hw * w.T[k + 1] - Math.cos(a0) * w.hw * w.T[k], Math.sin(a1) * w.hh * w.T[k + 1] - Math.sin(a0) * w.hh * w.T[k]);
    }
    const pad = ((0.62 * (w.padF ?? 0.3)) / 0.3) * per / Math.max(4, nRim);
    const T2 = new Float64Array(K + 1);
    for (let k = 0; k <= K; k++) {
      const a = (k / K) * Math.PI * 2;
      const unitLen = Math.hypot(Math.cos(a) * w.hw, Math.sin(a) * w.hh) || 1;
      T2[k] = Math.max(w.T[k] * 0.3, w.T[k] - pad / unitLen);
    }
    w = { ...w, T: T2 };
  }
  const norm = V.map(([x, y]) => [Math.max(-1, Math.min(1, (x - mx) / sx)), Math.max(-1, Math.min(1, (y - my) / sy))]);
  // Randen: punkter på en kantlinje (rektangel eller åttekant med avskårne hjørner)
  const isRim = new Array(V.length).fill(false);
  let anyBorder = false;
  for (const e of E) if (e.border) { isRim[e.a] = isRim[e.b] = true; anyBorder = true; }
  if (!anyBorder) norm.forEach(([x, y], i) => { isRim[i] = Math.abs(x) > 1 - 1e-9 || Math.abs(y) > 1 - 1e-9; });
  // Randpunktene i rekkefølge rundt midten, med lengde langs randen (i normerte enheter)
  const rimIdx = [];
  for (let i = 0; i < V.length; i++) if (isRim[i]) rimIdx.push(i);
  const ang = (i) => { let a = Math.atan2(norm[i][1], norm[i][0]); if (a < 0) a += Math.PI * 2; return a; };
  rimIdx.sort((i, j) => ang(i) - ang(j));
  const rimPos = new Map();
  {
    let L = 0;
    const lens = [0];
    for (let k = 1; k <= rimIdx.length; k++) {
      const a = norm[rimIdx[k - 1]], c = norm[rimIdx[k % rimIdx.length]];
      L += w.evenRim ? 1 : Math.hypot(c[0] - a[0], c[1] - a[1]);
      lens.push(L);
    }
    // Startpunktet (vinkel 0) ligger mellom siste og første punkt
    const a0 = ang(rimIdx[0]), aN = ang(rimIdx[rimIdx.length - 1]) - Math.PI * 2;
    const seg = lens[rimIdx.length] - lens[rimIdx.length - 1];
    const off = a0 - aN > 1e-9 ? (seg * (a0 - 0)) / (a0 - aN) : 0;
    rimIdx.forEach((i, k) => rimPos.set(i, (lens[k] + off) / (L || 1)));
  }
  // Formens kant som lukket linje, med lengde langs kanten
  const rim = [];
  for (let k = 0; k <= K; k++) rim.push(edgePt((k / K) * Math.PI * 2, w.T[k], 1));
  const cum = [0];
  for (let k = 1; k <= K; k++) cum.push(cum[k - 1] + Math.hypot(rim[k][0] - rim[k - 1][0], rim[k][1] - rim[k - 1][1]));
  const total = cum[K] || 1;
  const atLen = (L) => {
    L = ((L % total) + total) % total;
    let lo = 0, hi = K;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= L) lo = m; else hi = m; }
    const f = (L - cum[lo]) / (cum[hi] - cum[lo] || 1);
    return [rim[lo][0] + (rim[hi][0] - rim[lo][0]) * f, rim[lo][1] + (rim[hi][1] - rim[lo][1]) * f];
  };
  // Plass langs rektangelets omkrets (0..8 i normerte enheter), med start rett til høyre (vinkel 0)
  const perim = ([x, y]) => {
    if (x > 1 - 1e-9) return (y + 8) % 8; // høyre side, nedover fra midten (y vokser nedover)
    if (y > 1 - 1e-9) return 1 + (1 - x); // bunnen, mot venstre
    if (x < -1 + 1e-9) return 3 + (1 - y); // venstre side, oppover
    return 5 + (x + 1); // toppen, mot høyre
  };
  for (let i = 0; i < V.length; i++) {
    const [x, y] = norm[i];
    if (isRim[i]) {
      const q = atLen((rimPos.get(i) ?? perim([x, y]) / 8) * total);
      V[i][0] = q[0];
      V[i][1] = q[1];
      continue;
    }
    const u = x * Math.sqrt(1 - (y * y) / 2), q = y * Math.sqrt(1 - (x * x) / 2);
    let a = Math.atan2(q, u);
    if (a < 0) a += Math.PI * 2;
    const p = edgePt(a, tAt(a), Math.hypot(u, q));
    V[i][0] = p[0];
    V[i][1] = p[1];
  }
  // Glatting: hvert indre punkt flyttes mot gjennomsnittet av naboene (randen ligger fast)
  const nb = V.map(() => []);
  for (const e of E) { nb[e.a].push(e.b); nb[e.b].push(e.a); }
  const free = V.map((_, i) => !isRim[i] && nb[i].length > 0);
  const iters = Math.min(600, 40 + 4 * Math.round(Math.sqrt(V.length)) * 4);
  const nx = new Float64Array(V.length), ny = new Float64Array(V.length);
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < V.length; i++) {
      if (!free[i]) continue;
      let ax = 0, ay = 0;
      for (const j of nb[i]) { ax += V[j][0]; ay += V[j][1]; }
      nx[i] = ax / nb[i].length;
      ny[i] = ay / nb[i].length;
    }
    for (let i = 0; i < V.length; i++) {
      if (!free[i]) continue;
      // Punkter som ville havnet utenfor formen, blir stående
      if (w.inside(nx[i], ny[i])) { V[i][0] = nx[i]; V[i][1] = ny[i]; }
    }
  }
  if (w.faces) squareCellsUp(V, w.faces, free, w.inside);
}

/**
 * Gjør rutene i et bøyd nett så like store og så kvadratiske som mulig: hver rute tilpasses det
 * nærmeste kvadratet med gjennomsnittlig størrelse, og hvert punkt flyttes til gjennomsnittet av
 * plassene rutene rundt ønsker. Punktene som ikke er `free` (randen), ligger fast.
 */
function squareCellsUp(V, faces, free, inside, iters = 200) {
  let total = 0;
  for (const f of faces) total += Math.abs(cross(sub(V[f[2]], V[f[0]]), sub(V[f[3]], V[f[1]]))) / 2;
  const half = Math.sqrt(total / faces.length / 2); // fra midten av kvadratet til hjørnet
  const sx = new Float64Array(V.length), sy = new Float64Array(V.length), n = new Uint8Array(V.length);
  for (let it = 0; it < iters; it++) {
    sx.fill(0); sy.fill(0); n.fill(0);
    for (const f of faces) {
      const [A, B, C, D] = f.map((i) => V[i]);
      const cx = (A[0] + B[0] + C[0] + D[0]) / 4, cy = (A[1] + B[1] + C[1] + D[1]) / 4;
      // Retningen til kvadratets første hjørne: hjørnene dreid tilbake 0, 90, 180 og 270 grader
      const [ux, uy] = unit([A[0] - C[0] + B[1] - D[1], A[1] - C[1] - B[0] + D[0]]);
      const px = ux * half, py = uy * half;
      const want = [[cx + px, cy + py], [cx - py, cy + px], [cx - px, cy - py], [cx + py, cy - px]];
      f.forEach((i, k) => { sx[i] += want[k][0]; sy[i] += want[k][1]; n[i]++; });
    }
    for (let i = 0; i < V.length; i++) {
      if (!free[i] || !n[i]) continue;
      const x = sx[i] / n[i], y = sy[i] / n[i];
      if (inside(x, y)) { V[i][0] = x; V[i][1] = y; }
    }
  }
}

function convexHull(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/**
 * Teller steder der to bånd ligger oppå hverandre uten å krysse (senterlinjene nærmere enn
 * båndbredden, langt fra alle kryss). Da er båndene for brede for knuten.
 */
function bandOverlaps(paths) {
  if (!paths || !paths.length) return 0;
  const cross = [];
  for (const P of paths) for (const i of P.crossAt) cross.push([P.pts[i][0], P.pts[i][1], P.wArr[i] || 0]);
  let total = 0;
  for (const P of paths) total += P.pts.length;
  const step = Math.max(1, Math.ceil(total / 5000));
  let wMax = 0;
  for (const P of paths) for (const w of P.wArr) wMax = Math.max(wMax, w);
  if (!(wMax > 0)) return 0;
  const cs = wMax * 1.1;
  const grid = new Map();
  const key = (x, y) => Math.floor(x / cs) + ',' + Math.floor(y / cs);
  const cgrid = new Map();
  for (const c of cross) {
    const k = key(c[0], c[1]);
    if (!cgrid.has(k)) cgrid.set(k, []);
    cgrid.get(k).push(c);
  }
  const nearCross = (x, y, w) => {
    const R = w * 1.1;
    const gx = Math.floor(x / cs), gy = Math.floor(y / cs), r = Math.ceil(R / cs);
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const arr = cgrid.get(gx + dx + ',' + (gy + dy));
        if (arr) for (const c of arr) if (Math.hypot(c[0] - x, c[1] - y) < R) return true;
      }
    return false;
  };
  const samples = [];
  paths.forEach((P, pi) => {
    for (let i = 0; i < P.pts.length; i += step) {
      const [x, y] = P.pts[i];
      const w = P.wArr[i] || 0;
      if (nearCross(x, y, w)) continue;
      const smp = { x, y, w, pi, s: P.sArr[i], total: P.total };
      samples.push(smp);
      const k = key(x, y);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(smp);
    }
  });
  let n = 0;
  for (const a of samples) {
    const gx = Math.floor(a.x / cs), gy = Math.floor(a.y / cs);
    let hit = false;
    for (let dy = -1; dy <= 1 && !hit; dy++)
      for (let dx = -1; dx <= 1 && !hit; dx++) {
        const arr = grid.get(gx + dx + ',' + (gy + dy));
        if (!arr) continue;
        for (const b of arr) {
          if (b === a) continue;
          if (b.pi === a.pi) {
            const ds = Math.abs(b.s - a.s);
            if (Math.min(ds, a.total - ds) < (a.w + b.w) * 1.25) continue;
          }
          if (Math.hypot(b.x - a.x, b.y - a.y) < ((a.w + b.w) / 2) * 1.02) { hit = true; break; }
        }
      }
    if (hit) n++;
  }
  // Noen få berøringer er tillatt (avrunding i tette vendinger)
  return n > 2 ? n : 0;
}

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
  const { V, E, place, warp, snap } = buildBase(p, b, wall);
  placeAll(V, E, b, place, warp, snap);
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

export function generate(ctx) {
  const { params: p, shapeWall } = ctx;
  const layers = generateAny(ctx);
  // Spiraler, enkeltknuter og ringer med en form fra «Form»-delen: hele motivet flyttes og skaleres
  // så det får plass inni formen (i stedet for at ringen eller løkkene klippes av)
  if (shapeWall && shapeWall.mode !== 'outside' && (p.layout === 'spiral' || p.layout === 'motif' || p.layout === 'ring')) fitInShape(layers, shapeWall);
  return layers;
}

function fitInShape(layers, wall) {
  const pts = [];
  for (const l of layers) if (l.name !== 'Rutenett') for (const pl of l.polylines) for (let i = 0; i < pl.length; i += 2) pts.push(pl[i]);
  if (!pts.length) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const bb = wall.bbox;
  let c = [bb.x + bb.w / 2, bb.y + bb.h / 2];
  if (!wall.inside(c[0], c[1])) return;
  const m = [(x0 + x1) / 2, (y0 + y1) / 2];
  const s0 = Math.min(bb.w / Math.max(1e-9, x1 - x0), bb.h / Math.max(1e-9, y1 - y0));
  const ok = (s) => pts.every(([x, y]) => wall.inside(c[0] + (x - m[0]) * s, c[1] + (y - m[1]) * s));
  let lo = 0, hi = s0;
  if (ok(hi)) lo = hi;
  else for (let it = 0; it < 18; it++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  const s = lo * (lo === s0 ? 1 : 0.97);
  if (!(s > 0)) return;
  const seen = new Set();
  for (const l of layers)
    for (const pl of l.polylines)
      for (const q of pl) {
        if (seen.has(q)) continue;
        seen.add(q);
        q[0] = c[0] + (q[0] - m[0]) * s;
        q[1] = c[1] + (q[1] - m[1]) * s;
      }
}

function generateAny({ boundsMm: b, params: p, rng, shapeWall = null }) {
  if (p.layout === 'spiral') return spiralLayers(b, p);
  if (p.layout === 'key') return keyLayers(b, p);
  const seed = (rng.int(1, 2 ** 30) ^ 0x5bd1e995) >>> 0;
  // Når randen legges inn til en form: prøv med litt mer luft innenfor kanten hvis løkkene stikker ut
  let res = null;
  for (const padF of [0.3, 0.4, 0.5]) {
    lastSnap = null;
    res = generateKnot(b, p, shapeWall, seed, padF);
    if (!lastSnap) break;
    let n = 0, out = 0;
    for (const l of res) if (l.name !== 'Rutenett') for (const pl of l.polylines) for (let i = 0; i < pl.length; i += 2) { n++; if (!lastSnap.inside(pl[i][0], pl[i][1])) out++; }
    if (out <= n * 0.005) break;
  }
  return res;
}

let lastSnap = null;

function generateKnot(b, p, shapeWall, seed, padF) {
  const { V, E, aspect, place, warp, snap } = buildBase(p, b, shapeWall);
  if (snap) { snap.padF = padF; lastSnap = snap; }
  if (warp) { warp.padF = padF; lastSnap = warp; }
  for (const e of E) e.broken = isBreak(e, p, seed);
  cleanBreaks(V, E, p);
  // Egne brudd fra trykk på arket: hver kant i listen snus (brudd ↔ kryss)
  const edits = new Set(String(p.tapEdits || '').split(';').filter(Boolean));
  if (edits.size) for (const e of E) if (edits.has(edgeKey(e))) e.broken = !e.broken;

  placeAll(V, E, b, place, warp, snap);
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
  const loopStats = { removed: 0, total: 0 };
  const main = [], inner = [], perStrand = [], edges = [];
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
    if (p.layout !== 'ring' && !warp && !snap) return bandW;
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
  const underAt = new Map();
  paths.forEach((P) =>
    P.st.forEach((c, i) => {
      if (c.over) overAt.set(c.e, { P, idx: P.crossAt[i], ci: i });
      else underAt.set(c.e, { P, idx: P.crossAt[i], ci: i });
    })
  );
  // Uten over og under (flat flette): båndene smelter sammen i kryssene, så ingen kantlinje går
  // tvers gjennom et annet bånd. Med én strek i båndet krysser strekene bare hverandre.
  const flat = !p.weave && lines > 1;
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
    const unders = p.weave ? st.map((c, i) => ({ c, i, s: sArr[crossAt[i]] })).filter(({ c }) => !c.over) : flat ? st.map((c, i) => ({ c, i, s: sArr[crossAt[i]] })) : [];
    const pieces = unders.map(({ c, i, s }) => {
      const ov = c.over ? underAt.get(c.e) : overAt.get(c.e);
      const wo = ov ? ov.P.st[ov.ci].w : c.w;
      const reach = reachOf(Math.max(wo, c.w));
      return { s, cutR: cutRof(wo), back: Math.min(reach, P.halfPrev[i]), fwd: Math.min(reach, P.halfNext[i]), pl: ov ? localPiece(ov) : [] };
    });
    const sorted = pieces.slice().sort((a, b2) => a.s - b2.s);
    const maxFwd = pieces.reduce((m, pc) => Math.max(m, pc.fwd), 0);
    const maxBack = pieces.reduce((m, pc) => Math.max(m, pc.back), 0);
    const wMean = wArr.reduce((a, b2) => a + b2, 0) / wArr.length;
    const mine = [];
    fracs.forEach((fr, oi) => {
      const raw = pts.map((q, i) => add(q, mul(nrm[i], fr * wArr[i])));
      let ring = removeLoops(raw);
      loopStats.removed += raw.length - ring.length;
      loopStats.total += raw.length;
      if (p.cornerStyle !== 'pointed') ring = roundKinks(ring, Math.max(0.15, wMean * 0.18));
      // Buelengde langs senterlinjen for hvert punkt (til å finne nærmeste kryss)
      const sOf = ring.map((r) => sArr[Math.min(sArr.length - 1, r.i)]);
      const near = (sv) => {
        // Bare kryss i nærheten (binærsøk i sorterte kryss), ellers blir store paneler kvadratisk trege
        const out = [];
        const test = (pc) => {
          const ahead = (sv - pc.s + total) % total; // fremover fra krysset
          if (ahead <= pc.fwd || total - ahead <= pc.back) out.push(pc);
        };
        const n = sorted.length;
        if (!n) return out;
        if (maxFwd + maxBack >= total * 0.5 || n < 12) {
          for (const pc of sorted) test(pc);
          return out;
        }
        const lo = sv - maxFwd;
        const hi = sv + maxBack;
        const lb = (v) => {
          let a = 0, z = n;
          while (a < z) {
            const m = (a + z) >> 1;
            if (sorted[m].s < v) a = m + 1;
            else z = m;
          }
          return a;
        };
        const range = (a, z) => {
          for (let k = lb(a); k < n && sorted[k].s <= z; k++) test(sorted[k]);
        };
        range(Math.max(0, lo), Math.min(total, hi));
        if (lo < 0) range(lo + total, total);
        if (hi > total) range(0, hi - total);
        return out;
      };
      const gapC = flat ? 0.08 : Math.max(0.08, p.gapMm); // litt luft også ved 0, så strekene ikke krysser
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
        if (edgeLine && lines > 1) edges.push(pl);
        if (p.layerMode === 'edges-inner' && !edgeLine) inner.push(pl);
        else main.push(pl);
      }
    });
    perStrand.push(mine);
  });
  return { main, inner, perStrand, paths, loopStats, edges };
  };

  let bandW = p.bandWidth * cell;
  let best = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const res = drawBands(bandW);
    // Kryssende streker, og bånd som ligger oppå hverandre utenfor kryssene (for brede bånd)
    // og mange punkter fjernet i trange svinger (kanten ville krysset seg selv: spisse, rotete ender)
    const tight = res.loopStats.removed > res.loopStats.total * 0.02 ? Math.ceil(res.loopStats.removed / 10) : 0;
    const n = countCrossings(res.main.concat(res.inner), { ends: true }) + bandOverlaps(res.paths) + tight;
    if (!best || n < best.n) best = { ...res, n };
    if (n === 0) break;
    bandW *= 0.88;
  }
  const { main, inner, perStrand } = best;
  // Punkter på midtlinjen av båndene: brukes til å skille rommene inni båndet fra rommene mellom båndene
  const centres = [];
  if (p.knotFill && p.knotFill !== 'none') for (const P of best.paths) for (let i = 0; i < P.pts.length; i += 3) centres.push([P.pts[i][0], P.pts[i][1]]);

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
      for (const q of centres) pts.add(q);
      for (const q of pts) { q[0] = tx + (q[0] - cx) * k; q[1] = ty + (q[1] - cy) * k; }
      for (const v of V) { v[0] = tx + (v[0] - cx) * k; v[1] = ty + (v[1] - cy) * k; }
    }
  }

  const gridLines = [];
  if (p.showGrid) for (const e of E) gridLines.push([V[e.a].slice(), V[e.b].slice()]);

  const layers = [];
  // Åpningene ved under-kryssene er bevisste: si fra til fyllet (Rommene mellom strekene) at de skal regnes som lukket
  const fillGapMm = p.weave === false ? 0.1 : Math.max(0, p.gapMm) + 0.2;
  if (p.layerMode === 'per-strand') {
    const n = Math.max(1, p.layerCount || 1);
    const by = Array.from({ length: n }, () => []);
    perStrand.forEach((pls, i) => by[i % n].push(...pls));
    by.forEach((pls, i) => pls.length && layers.push({ layerIndex: i, name: `Løkker ${i + 1}`, polylines: pls, fillGapMm }));
  } else {
    layers.push({ layerIndex: 0, name: 'Knuter', polylines: main, fillGapMm });
    if (inner.length) layers.push({ layerIndex: 1, name: 'Indre streker', polylines: inner, fillGapMm });
  }
  if (p.knotFill && p.knotFill !== 'none') {
    const fills = knotFills(best.edges.length ? best.edges : main.concat(inner), centres, p, b, fillGapMm, seed);
    const next = () => layers.reduce((m, l) => Math.max(m, l.layerIndex), -1) + 1;
    if (p.knotFill === 'both') {
      if (fills.band.length) layers.push({ layerIndex: next(), name: 'Fyll i båndet', polylines: fills.band });
      if (fills.holes.length) layers.push({ layerIndex: next(), name: 'Fyll mellom båndene', polylines: fills.holes });
    } else {
      const pls = p.knotFill === 'band' ? fills.band : fills.holes;
      if (pls.length) layers.push({ layerIndex: next(), name: p.knotFill === 'band' ? 'Fyll i båndet' : 'Fyll mellom båndene', polylines: pls });
    }
  }
  if (gridLines.length) layers.push({ layerIndex: layers.length, name: 'Rutenett', color: '#bbbbbb', polylines: gridLines });
  return layers;
}

/** Fyll for knuter (Urtica 25. des.): rommene mellom kantlinjene finnes som i «Rommene mellom strekene».
 *  Et rom som har midtlinjen til et bånd inni seg, er en del av båndet; resten er rommene mellom båndene. */
function knotFills(lines, centres, p, b, gapMm, seed) {
  const out = { band: [], holes: [] };
  if (!lines.length) return out;
  const want = p.knotFill;
  const spacing = Math.max(0.2, p.knotFillSpacingMm ?? 0.8);
  const regions = faceRegions([{ layerIndex: 0, polylines: lines, fillGapMm: gapMm }], null, b, {
    fillFaceResolutionMm: Math.max(0.15, Math.min(0.35, spacing / 2)),
    fillMinAreaMm2: Math.max(0.5, spacing * spacing),
    fillBackground: false,
  });
  const rng = createRng(hashSeed(seed >>> 0, 9917));
  const o = { pattern: p.knotFillPattern || 'parallel', angleDeg: p.knotFillAngleDeg ?? 45, spacingMm: spacing, dotSizeMm: Math.min(0.6, spacing * 0.5) };
  for (const r of regions) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const ring of r.rings) for (const [x, y] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    let inBand = false;
    for (const [x, y] of centres) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      if (insideRings(r.rings, x, y)) { inBand = true; break; }
    }
    const kind = inBand ? 'band' : 'holes';
    // Rommet rundt hele knuten (som når ut til kanten av tegneområdet) er ikke et rom mellom båndene
    if (kind === 'holes' && r.touches) continue;
    if (want !== 'both' && want !== kind) continue;
    out[kind].push(...fillRings(r.rings, o, rng));
  }
  return out;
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
