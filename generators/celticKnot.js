// generators/celticKnot.js
// Keltiske knuter: flettverk bygget som medialgrafen til et rutenett (Cromwell/Mercat-metoden).
// Hver kant i grunnrutenettet blir et kryss der to bånd går over og under hverandre.
// Fjernes en kant («brudd»), snur båndene i stedet, og flettet blir til knuter.
// Kantene langs randen fjernes alltid, slik at båndene vender innover og alt blir lukkede løkker.
// Grunnrutenett: rektangulært panel, ramme rundt arket, ring (polart) eller trekantgitter.

import { hashSeed, createRng } from '../core/prng.js';

import { shapeTester } from '../core/shapes.js';
import { bisect, removeLoops, roundKinks, countCrossings } from '../core/tube.js';

const KNOT = (v) => v !== 'spiral' && v !== 'key';
const BAND = (v) => v !== 'key';

export const meta = {
  id: 'celticKnot',
  name: 'Keltiske knuter',
  // Får formen fra «Form»-delen også når kanten klipper, og bygger knuten etter den
  shapeAware: true,
  // Bygget innenfor formen (panel som bøyes eller legges inn til kanten): skal ikke klippes etterpå
  // De grunnleggende fyllvalgene vises her, men er de samme som i «Fyll og skravering» (core/knotFill.js)
  sharedFill: { before: 'tapEdits', showIf: { layout: KNOT } },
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
const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];

// ---------------------------------------------------------------- grunnrutenett

/** Lager grunngrafen: punkter, kanter { a, b, border, key, sym } i enhetskoordinater. */
function buildBase(p, b, wall = null, minCols = 0) {
  const wall0 = wall, b0 = b;
  minCols = Math.max(minCols, wall?.minCols || 0);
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
    const r0 = Math.max(0, Math.min(0.9, p.innerRatio));
    // Få sektorer gir lange ruter: da er det ikke plass til mange ringer uten at båndene kolliderer
    const room = r0 > 0.05 ? (Math.log(1 / r0) * S) / Math.PI : S / Math.PI;
    const R = Math.max(1, Math.min(Math.round(p.rings), Math.round(room)));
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
      // Med få løkker ligger midten av ytterkantene nær sentrum: den indre mangekanten må være mindre enn det
      const r2 = Math.min(kind === 'star' ? 0.5 : 0.48, 0.62 * Math.cos(Math.PI / n));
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
  let target = p.layout === 'panel' && p.shapeFit !== 'cells' ? warpTarget(p, b, wall) : null;
  // Former uten masse i midten (ring) kan ikke bøyes fra midten, men randpunktene kan legges på kanten
  if (!target && wall && p.layout === 'panel' && p.shapeFit !== 'cells' && wall.mode !== 'outside' && wall.rings && wall.rings.length && wall.bbox && wall.bbox.w > 1 && wall.bbox.h > 1)
    target = { inside: wall.inside, bbox: wall.bbox, rings: wall.rings, solidity: 0.5, roundness: 0 };
  // Runde former: hele nettet bøyes, med avskårne hjørner (se `cut` under) så ingen ruter klemmes.
  const round = target && target.solidity >= 0.97 && target.roundness >= 0.85 && target.starShaped;
  // Frittstående knuter bøyes ikke: bare knuter som får plass i formen, er med, og alle blir hele
  const whole = !!target && p.breaks === 'islands' && !p.islandBorder;
  const warp = round && !whole ? target : null;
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
  if (snap) cols = Math.max(cols, minCols, wall0?.minCols ? 0 : snap.solidity < 0.75 ? 14 : snap.solidity < 0.9 ? 10 : 6);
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
    // En rute som dekker spissen av et innhakk, er ikke med: da får innhakket sitt eget randpunkt
    const notches = snap ? shapeCorners(wall.rings, wall.inside, sc).filter((k) => k.notch) : [];
    const covers = (x, y) => notches.some(({ q }) => {
      const u = (q[0] - ox) / sc, v = (q[1] - oy) / sc;
      return u > gx(x) + 0.04 && u < gx(x) + 0.96 && v > gx(y) + 0.04 && v < gx(y) + 0.96;
    });
    if (snap) cellTest = (x, y) => !covers(x, y) && [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.5, 0.2], [0.5, 0.8]].every(([fx, fy]) => wall.inside(ox + gx(x + fx) * sc, oy + gx(y + fy) * sc));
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
      mask = p.layout === 'panel' && !warp ? (whole ? wholeKnots() : shapeMask(snap ? 'custom' : p.panelShape, cols, rows, cellTest)) : null;
      if (mask && snap && !whole) cutNecks();
    }
    return mask;
  }
  // En innsnevring som er smalere enn båndene trenger, gir en floke: der deles knuten i to i stedet
  function cutNecks() {
    const on = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && mask[y * cols + x] === 1;
    const inn = (x, y) => wall.inside(place.ox + gx(x) * place.sc, place.oy + gx(y) * place.sc);
    const width = (x, y, dx, dy) => {
      let w = 0;
      for (const s of [1, -1]) for (let t = 0.05; t <= 1.5 && inn(x + dx * t * s, y + dy * t * s); t += 0.05) w += 0.05;
      return w;
    };
    const cut = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        if (!on(x, y)) continue;
        // Én rute bred på tvers, og bredden måles der den er minst langs ruten
        const across = !on(x, y - 1) && !on(x, y + 1) ? [0, 1] : !on(x - 1, y) && !on(x + 1, y) ? [1, 0] : null;
        if (across && Math.min(...[0.05, 0.5, 0.95].map((t) => width(across[0] ? x + 0.5 : x + t, across[0] ? y + t : y + 0.5, ...across))) < 0.9) cut.push(y * cols + x);
      }
    if (!cut.length) return;
    for (const k of cut) mask[k] = 0;
    // Rydd bort ruter som nå stikker ut alene
    for (let pass = 0, more = true; more && pass < 6; pass++) {
      more = false;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
          if (on(x, y) && on(x - 1, y) + on(x + 1, y) + on(x, y - 1) + on(x, y + 1) <= 1) { mask[y * cols + x] = 0; more = true; }
    }
  }
  // Frittstående knuter: hver knute (m × m ruter) er med bare når hele knuten ligger innenfor formen
  function wholeKnots() {
    const out = new Uint8Array(cols * rows);
    const m = Math.max(1, Math.round(p.islandSize));
    const pt = (x, y) => [place.ox + x * place.sc, place.oy + y * place.sc];
    for (let y = 0; y + m <= rows; y += m + 1)
      for (let x = 0; x + m <= cols; x += m + 1) {
        const x0 = gx(x) - 0.65, y0 = gx(y) - 0.65, w = m + 1.3; // med plass til løkkene rundt
        let ok = true;
        for (let k = 0; k <= 4 && ok; k++)
          for (const [fx, fy] of [[k / 4, 0], [k / 4, 1], [0, k / 4], [1, k / 4]]) if (!wall.inside(...pt(x0 + fx * w, y0 + fy * w))) { ok = false; break; }
        if (ok) for (let v = 0; v < m; v++) for (let u = 0; u < m; u++) out[(y + v) * cols + x + u] = 1;
      }
    return out;
  }
  if (snap) {
    // For smale former kan det hende at nesten ingen ruter får plass: prøv med mindre ruter
    let on = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (cellOn(x, y)) on++;
    if (on < (whole ? Math.round(p.islandSize) ** 2 : 8) && cols < 48) return buildBase(p, b0, wall0, Math.ceil(cols * 1.35));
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
  if (snap && !whole) {
    snap.faces = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) if (cellOn(x, y)) snap.faces.push([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([u, v]) => vertR(`${u},${v}`, u, v)));
  }
  return { V, E, aspect: cols / rows, place, warp, snap: whole ? null : snap };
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

const NOTCH_AIR = 0.6;

const ROUND8 = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

/**
 * Legger randpunktene i et rutenett (punkter på kanter med rute bare på én side) inn til formens
 * kant, med plass til løkkene. Trappetrinn langs en skrå eller rund kant kuttes til trekanter, så
 * ingen rute klemmes flat, og formens egne hjørner får hvert sitt randpunkt.
 */
function snapGrid(V, E, tg) {
  const lens = E.map((e) => len(sub(V[e.a], V[e.b]))).sort((m, n) => m - n);
  const cell = lens.length ? lens[Math.floor(lens.length / 2)] : 10;
  const pad = (tg.padF ?? 0.3) * cell;
  const segs = [];
  for (const r of tg.rings) for (let i = 0; i < r.length; i++) if (len(sub(r[i], r[(i + 1) % r.length])) > 1e-9) segs.push([r[i], r[(i + 1) % r.length]]);
  if (!segs.length) return;
  // Ved et spisst innhakk (som øverst i et hjerte) møtes løkkene fra begge sider: mer luft der
  const deep = shapeCorners(tg.rings, tg.inside, cell).filter((k) => k.notch && k.c > -0.1);
  const padAt = (q) => deep.reduce((m, k) => Math.max(m, pad * (1 + NOTCH_AIR * Math.max(0, 1 - len(sub(q, k.q)) / (2 * cell)))), pad);
  const project = (q) => {
    let hit = null, seg = null, bd = Infinity;
    for (const [a, c] of segs) {
      const ab = sub(c, a);
      const t = Math.max(0, Math.min(1, dot(sub(q, a), ab) / dot(ab, ab)));
      const pt = add(a, mul(ab, t));
      const d = len(sub(q, pt));
      if (d < bd) { bd = d; hit = pt; seg = ab; }
    }
    // Innover: fra kanten mot punktet når det ligger inne, ellers langs kantens normal
    let n = bd > pad * 0.2 ? mul(unit(sub(q, hit)), tg.inside(q[0], q[1]) ? 1 : -1) : unit(rot(seg));
    if (!tg.inside(hit[0] + n[0] * cell * 0.05, hit[1] + n[1] * cell * 0.05)) n = mul(n, -1);
    for (const k of [1, 0.6, 0.3]) {
      const r = add(hit, mul(n, padAt(hit) * k));
      if (tg.inside(r[0], r[1])) return r;
    }
    return q;
  };
  const rim = new Array(V.length).fill(false);
  for (const e of E) if (e.border) rim[e.a] = rim[e.b] = true;
  const home = V.map((v) => v.slice());
  for (let i = 0; i < V.length; i++) if (rim[i]) { const q = project(V[i]); V[i][0] = q[0]; V[i][1] = q[1]; }
  const deg = new Array(V.length).fill(0);
  for (const e of E) { deg[e.a]++; deg[e.b]++; }
  const pinned = pinCorners(V, home, rim, deg, tg, cell, pad);

  // Trappetrinn: et hjørnepunkt med bare to kanter, som ikke er et hjørne i formen, tas bort
  const faces = tg.faces || [];
  const at = V.map(() => []);
  for (const e of E) { at[e.a].push(e); at[e.b].push(e); }
  for (let i = 0; i < V.length; i++) {
    if (!rim[i] || pinned.has(i) || at[i].length !== 2 || at[i].some((e) => e.broken)) continue;
    const [e1, e2] = at[i];
    const a = e1.a === i ? e1.b : e1.a, c = e2.a === i ? e2.b : e2.a;
    if (at[a].length < 3 || at[c].length < 3) continue;
    const f = faces.find((g) => g.length === 4 && g.includes(i));
    if (!f || at[a].some((e) => e.a === c || e.b === c)) continue;
    const u = unit(sub(V[a], V[i])), w = unit(sub(V[c], V[i]));
    if (dot(u, w) > -0.35) continue; // et ekte hjørne (under omtrent 110 grader)
    for (const e of [e1, e2]) E.splice(E.indexOf(e), 1);
    const d = { ...e1, a, b: c, kind: 'd', border: true, broken: false, x: e1.x, y: e1.y };
    E.push(d);
    at[a] = at[a].filter((e) => e !== e1).concat(d);
    at[c] = at[c].filter((e) => e !== e2).concat(d);
    at[i] = [];
    f.right = f[(f.indexOf(i) + 2) % 4]; // punktet midt imot får den rette vinkelen
    f.splice(f.indexOf(i), 1);
  }
  // Punktene inni flyttes fritt, randpunktene glir langs kanten, og hjørnepunktene ligger fast
  const free = new Set();
  const move = (i, q) => {
    if (pinned.has(i)) return null;
    if (rim[i] && !free.has(i)) return project(q);
    return tg.inside(q[0], q[1]) ? q : null;
  };
  squareCellsUp(V, faces, move, 60);
  // To randpunkter som havner nesten oppå hverandre (rundt spissen av et lite hull eller et trangt
  // innhakk), klemmer båndene mellom seg: skyv dem fra hverandre, og slipp dem fra kanten om det trengs
  const least = 0.55 * cell;
  for (let step = 0; step < 12; step++) {
    const short = E.filter((e) => e.border && len(sub(V[e.a], V[e.b])) < least);
    if (!short.length) break;
    for (const e of short) {
      if (step >= 3) { free.add(e.a); free.add(e.b); }
      if (step >= 3 && pinned.has(e.a) && pinned.has(e.b)) pinned.delete(e.b);
      const v = sub(V[e.b], V[e.a]);
      const d = len(v);
      const u = d > 1e-6 ? mul(v, 1 / d) : unit(sub(home[e.b], home[e.a]));
      const k = (0.7 * cell - d) / 2;
      const a = move(e.a, add(V[e.a], mul(u, -k))), c = move(e.b, add(V[e.b], mul(u, k)));
      if (a) V[e.a] = a;
      if (c) V[e.b] = c;
    }
    squareCellsUp(V, faces, move, 3);
  }
  // Der båndene kolliderte i forrige forsøk, går rutene tilbake mot sin vanlige, firkantede plass
  if (tg.calm)
    for (let i = 0; i < V.length; i++) {
      const d = tg.calm.spots.reduce((m, q) => Math.min(m, len(sub(q, V[i])), len(sub(q, home[i]))), Infinity);
      const w = Math.min(1, 2 * Math.max(0, 1 - d / (tg.calm.reach * cell)));
      for (const k of [w, w * 0.6, w * 0.3]) {
        let q = add(V[i], mul(sub(home[i], V[i]), k));
        // Løkkene rundt randpunktene skal fortsatt få plass innenfor kanten
        if (rim[i] && !ROUND8.every((u) => tg.inside(q[0] + u[0] * pad, q[1] + u[1] * pad))) q = project(q);
        if (k > 0 && tg.inside(q[0], q[1])) { V[i] = q; break; }
      }
    }
}

/**
 * Hjørnene i en form, målt over en halv rute til hver side: { q, inn, c, notch } der `inn` peker inn i
 * formen, `c` er cosinus til hjørnevinkelen og `notch` er et innhakk. Spisseste først.
 */
function shapeCorners(rings, inside, cell) {
  const out = [];
  const size = (r) => Math.abs(r.reduce((m, q, i) => m + cross(q, r[(i + 1) % r.length]), 0));
  const biggest = rings.length > 1 ? rings.reduce((m, r) => (size(r) > size(m) ? r : m)) : rings[0];
  for (const ring of rings) {
    const n = ring.length;
    const s = [0];
    for (let i = 0; i < n; i++) s.push(s[i] + len(sub(ring[(i + 1) % n], ring[i])));
    const L = s[n];
    if (!(L > (ring === biggest ? 6 : 10) * cell)) continue; // et lite hull har for få ruter rundt seg til å følge hjørnene
    const point = (d) => {
      d = ((d % L) + L) % L;
      let lo = 0, hi = n;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= d) lo = m; else hi = m; }
      const f = (d - s[lo]) / (s[hi] - s[lo] || 1);
      return add(ring[lo], mul(sub(ring[hi % n], ring[lo]), f));
    };
    const found = [];
    for (let i = 0; i < n; i++) {
      const q = ring[i];
      const u = unit(sub(point(s[i] - cell * 0.5), q)), w = unit(sub(point(s[i] + cell * 0.5), q));
      const c = dot(u, w);
      if (c < -0.35) continue;
      const m = unit(add(u, w));
      const notch = !inside(q[0] + m[0] * cell * 0.1, q[1] + m[1] * cell * 0.1);
      found.push({ q, inn: notch ? mul(m, -1) : m, c, d: s[i], notch });
    }
    found.sort((a, b) => b.c - a.c);
    const used = [];
    for (const k of found) if (!used.some((o) => { const g = Math.abs(o.d - k.d); return Math.min(g, L - g) < cell; })) used.push(k);
    out.push(...used);
  }
  return out;
}

/** Gir hvert hjørne i formen (spisser og innhakk i hjerte, stjerne, kors) sitt nærmeste randpunkt. */
function pinCorners(V, home, rim, deg, tg, cell, pad) {
  const pinned = new Set();
  const corners = shapeCorners(tg.rings, tg.inside, cell);
  for (const k of corners) {
    // Et innhakk tett inntil en spiss (som under takskjegget på et hus): ikke plass til å følge begge
    if (k.notch && corners.some((o) => !o.notch && o.c > 0.3 && len(sub(o.q, k.q)) < 2 * cell)) continue;
    const half = Math.sqrt(Math.max(0.02, (1 - k.c) / 2)); // sinus til halve hjørnevinkelen
    const goal = add(k.q, mul(k.inn, k.notch ? pad * (k.c > -0.1 ? 1 + NOTCH_AIR : 1) : Math.min(pad / half, pad * 2.5)));
    let best = -1, bd = 1.3 * cell;
    for (let i = 0; i < V.length; i++) {
      if (!rim[i] || pinned.has(i)) continue;
      // Punktet som ligger rett inn fra hjørnet, passer bedre enn et som ligger til siden
      const v = sub(home[i], goal);
      const d = Math.abs(cross(v, k.inn)) + 0.5 * Math.abs(dot(v, k.inn)) - (k.notch && deg[i] >= 4 ? 0.3 * cell : 0);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) continue;
    pinned.add(best);
    // En lang, smal spiss (som i en dråpe): strekk ikke ruten mer enn at båndene fortsatt får plass
    const v = sub(goal, home[best]);
    const far = k.notch ? 1 : Math.min(1, (0.7 * cell) / (len(v) || 1));
    V[best][0] = home[best][0] + v[0] * far; V[best][1] = home[best][1] + v[1] * far;
  }
  return pinned;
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
  if (w.faces) squareCellsUp(V, w.faces, (i, q) => (free[i] && w.inside(q[0], q[1]) ? q : null));
}

const TRI_SCALE = 1.3;

/**
 * Gjør rutene i et bøyd nett så like store og så kvadratiske som mulig: hver rute tilpasses det
 * nærmeste kvadratet med gjennomsnittlig størrelse (avkuttede ruter: et halvt kvadrat), og hvert
 * punkt flyttes til gjennomsnittet av plassene rutene rundt ønsker.
 * `move(i, q)` gir plassen punkt i får når det ønsker seg til q, eller null når det skal stå.
 */
function squareCellsUp(V, faces, move, iters = 200) {
  if (!faces.length) return;
  let total = 0, count = 0;
  for (const f of faces) {
    let A = 0;
    f.forEach((i, k) => { A += cross(V[i], V[f[(k + 1) % f.length]]); });
    total += Math.abs(A) / 2;
    count += f.length === 4 ? 1 : 0.5;
  }
  const h = Math.sqrt(total / count);
  const square = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map((q) => mul(q, h));
  const refs = faces.map((f) => {
    if (f.length === 4) return square;
    const k = f.indexOf(f.right);
    const tri = [];
    // Litt større enn et halvt kvadrat: tre bånd skal gjennom trekanten
    const g = (h * TRI_SCALE) / 3;
    tri[k] = [-g, -g]; tri[(k + 1) % 3] = [2 * g, -g]; tri[(k + 2) % 3] = [-g, 2 * g];
    return tri;
  });
  const sx = new Float64Array(V.length), sy = new Float64Array(V.length), n = new Uint8Array(V.length);
  for (let it = 0; it < iters; it++) {
    sx.fill(0); sy.fill(0); n.fill(0);
    faces.forEach((f, fi) => {
      const ref = refs[fi];
      let cx = 0, cy = 0;
      for (const i of f) { cx += V[i][0] / f.length; cy += V[i][1] / f.length; }
      // Dreiningen som passer best (minste kvadraters metode)
      let c = 0, s = 0;
      f.forEach((i, k) => { const q = [V[i][0] - cx, V[i][1] - cy]; c += dot(ref[k], q); s += cross(ref[k], q); });
      [c, s] = unit([c, s]);
      f.forEach((i, k) => { const [x, y] = ref[k]; sx[i] += cx + x * c - y * s; sy[i] += cy + x * s + y * c; n[i]++; });
    });
    for (let i = 0; i < V.length; i++) {
      if (!n[i]) continue;
      const q = move(i, [sx[i] / n[i], sy[i] / n[i]]);
      if (q) { V[i][0] = q[0]; V[i][1] = q[1]; }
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
function bandOverlaps(paths, at = null) {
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
    if (hit) { n++; if (at) at.push([a.x, a.y]); }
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
  const parts = shapeParts(p, wall);
  if (parts) {
    for (const part of parts) {
      const key = part.wall.inside(pt[0], pt[1]) ? edgeAt(part.p, b, pt, part.wall) : null;
      if (key) return part.p.keyPrefix + key;
    }
    return null;
  }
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
  if (e.kind === 'd') return false;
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

/**
 * Gjør båndene i et bøyd nett til jevne kurver. Hvert kryss flyttes mot midten av de fire nabokryssene
 * langs de to båndene, og retningen følger linjen fra forrige til neste kryss, så båndene går rett
 * fram i stedet for å slå krøller. Løkkene langs kanten får et fast toppunkt utenfor sitt randpunkt.
 */
function relaxStrands(V, E, strands, atVertex, onRim, cell, iters = 2) {
  const pos = new Map();
  const links = new Map();
  for (const st of strands) for (const c of st) if (!pos.has(c.e)) { pos.set(c.e, c.p); links.set(c.e, []); }
  for (const st of strands)
    st.forEach((c, i) => {
      const o = st[(i + 1) % st.length];
      const e = E[c.e], g = E[o.e];
      c.simple = false;
      if (c.skip.length || c.e === o.e) return;
      const d1 = sub(V[e.a === c.v ? e.b : e.a], V[c.v]), d2 = sub(V[g.a === c.v ? g.b : g.a], V[c.v]);
      const sgn = c.ccw ? 1 : -1;
      let t = Math.atan2(cross(d1, d2), dot(d1, d2)) * sgn;
      if (t < 1e-9) t += Math.PI * 2;
      const outer = onRim[c.v] && e.border && g.border;
      // Når alt fordeles på nytt (mange runder), trengs ingen hjelpepunkter rundt de indre punktene
      if (t < (Math.PI / 2) * 1.25 || (iters > 10 && !outer)) { c.simple = true; return; }
      if (!outer) return;
      // Løkke utenfor randen: toppunktet ligger rett ut fra randpunktet, midt i svingen
      const a = Math.atan2(d1[1], d1[0]) + (t / 2) * sgn;
      const u = [Math.cos(a), Math.sin(a)];
      c.apex = { p: add(V[c.v], mul(u, APEX * cell)), t: mul(rot(u), sgn) };
    });
  // I et innhakk svinger båndet utenom randpunktet uten løkke. Der er det trangt, så kryssene ved
  // punktet og ved randpunktene ved siden av blir stående
  const still = new Set();
  for (const st of strands)
    st.forEach((c, i) => {
      const e = E[c.e], g = E[st[(i + 1) % st.length].e];
      if (iters > 10 || !c.simple || !e.border || !g.border || (e.a !== c.v && e.b !== c.v) || atVertex[c.v].length < 3) return;
      for (const v of [c.v, e.a, e.b, g.a, g.b]) for (const k of atVertex[v]) still.add(k);
    });
  // Naboene til hvert kryss langs båndene; ved et brudd holdes krysset igjen der det er
  for (const st of strands)
    st.forEach((c, i) => {
      const o = st[(i + 1) % st.length];
      const home = [c.p, o.p];
      links.get(c.e).push(() => (c.apex ? c.apex.p : c.simple ? pos.get(o.e) : home[0]));
      links.get(o.e).push(() => (c.apex ? c.apex.p : c.simple ? pos.get(c.e) : home[1]));
    });
  for (let it = 0; it < iters; it++) {
    const next = new Map();
    for (const [k, ls] of links) {
      if (still.has(k)) continue;
      let x = 0, y = 0;
      for (const f of ls) { const q = f(); x += q[0]; y += q[1]; }
      const q = pos.get(k);
      next.set(k, [q[0] * 0.5 + (x / ls.length) * 0.5, q[1] * 0.5 + (y / ls.length) * 0.5]);
    }
    for (const [k, q] of next) pos.set(k, q);
  }
  for (const st of strands) for (const c of st) c.p = pos.get(c.e);
  for (const st of strands) {
    const n = st.length;
    const dir = st.map((c, i) => (c.simple ? unit(sub(st[(i + 1) % n].p, c.p)) : null));
    st.forEach((c, i) => {
      const b = st[(i - 1 + n) % n];
      const from = dir[(i - 1 + n) % n] || (b.apex ? unit(sub(c.p, b.apex.p)) : c.t);
      const to = dir[i] || (c.apex ? unit(sub(c.apex.p, c.p)) : c.t);
      c.t2 = unit(add(from, to));
    });
    for (const c of st) c.t = c.t2;
  }
}

const APEX = 0.25; // løkkenes toppunkt utenfor randpunktet, i ruter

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
  for (const l of layers) if (l.name !== 'Rutenett' && !l.guide) for (const pl of l.polylines) for (let i = 0; i < pl.length; i += 2) pts.push(pl[i]);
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
  // Åpningene i kryssene vokser med motivet, og fyllet må fortsatt regne dem som lukket
  for (const l of layers) if (l.fillGapMm) l.fillGapMm *= Math.max(1, s);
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

/**
 * En form i flere deler (bokstavene i en tekst, flere like former): hver del får sin egen knute, med
 * ruter som passer til hvor smal delen er. Ett felles rutenett ville hoppet over de smale delene.
 * Gir [{ wall, p }], eller null når formen skal behandles samlet.
 */
function shapeParts(p, wall) {
  if (!wall || p.keyPrefix || p.layout !== 'panel' || p.shapeFit === 'cells' || wall.mode === 'outside' || !wall.rings || !wall.bbox) return null;
  const rings = wall.rings.filter((r) => r.length >= 3);
  const info = rings.map((r) => {
    let A = 0, L = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    r.forEach((q, i) => {
      const o = r[(i + 1) % r.length];
      A += cross(q, o) / 2; L += len(sub(o, q));
      x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
    });
    return { r, A: Math.abs(A), L, bbox: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
  });
  // Et hull hører til den minste ringen det ligger inne i
  const around = info.map((k) => info.filter((o) => o !== k && o.A > k.A && pointInPoly(k.r[0], o.r)).sort((m, n) => m.A - n.A));
  const outer = info.filter((k, i) => around[i].length % 2 === 0 && k.bbox.w > 2 && k.bbox.h > 2);
  if (!outer.length || outer.length > 60) return null;
  const parts = outer.map((k, n) => {
    const holes = info.filter((h, i) => around[i].length % 2 === 1 && around[i][0] === k);
    const own = [k, ...holes];
    // Hvor tykk delen er i snitt; smale streker må ha plass til to ruter i bredden
    const thick = (2 * (k.A - holes.reduce((m, h) => m + h.A, 0))) / own.reduce((m, h) => m + h.L, 0);
    const thin = thick < (outer.length > 1 ? 0.4 : 0.15) * Math.min(k.bbox.w, k.bbox.h);
    const share = k.bbox.w / wall.bbox.w;
    return {
      wall: { mode: 'inside', rings: own.map((h) => h.r), inside: shapeTester(own.map((h) => h.r)), bbox: k.bbox, minCols: thin ? Math.min(60, Math.ceil((3.2 * k.bbox.w) / thick)) : 0 },
      p: { ...p, cols: Math.max(thin ? 4 : 6, Math.round(p.cols * share)), rows: Math.max(4, Math.round((p.rows * k.bbox.h) / wall.bbox.h)), keyPrefix: `${n}/` },
    };
  });
  if (!(parts.length > 1 || parts[0].wall.minCols > p.cols)) return null;
  if (p.breaks === 'islands' && !p.islandBorder)
    for (const k of parts) if (k.wall.minCols) k.wall.minCols = wholeCols(k.p, k.wall, Math.max(k.wall.minCols, k.p.cols));
  return parts;
}

/**
 * «Frittstående knuter» i en smal del (en bokstav): hvor mange ruter i bredden som lar hele knuter dekke
 * mest av delen, uten at de blir unødig små. Knutene ligger i et fast mønster, så litt større eller mindre ruter kan avgjøre om en
 * hel strek i bokstaven får knuter eller blir tom.
 */
function wholeCols(p, wall, from) {
  const area = wall.bbox.w * wall.bbox.h;
  let best = from, most = 0;
  for (let cols = from; cols <= Math.min(80, from * 1.3); cols++) {
    const { E, V, place } = buildBase({ ...p, cols }, wall.bbox, { ...wall, minCols: cols });
    if (!E.length) continue;
    const m = Math.max(1, Math.round(p.islandSize));
    const size = (m + 1.3) * place.sc;
    const cover = ((V.length / (m + 1) ** 2) * size * size) / area;
    if (cover > most * 1.2) { most = cover; best = cols; }
  }
  return best;
}

function generateAny({ boundsMm: b, params: p, rng, shapeWall = null, fillGuides = false }) {
  if (p.layout === 'spiral') return spiralLayers(b, p);
  if (p.layout === 'key') return keyLayers(b, p);
  const seed = (rng.int(1, 2 ** 30) ^ 0x5bd1e995) >>> 0;
  const parts = shapeParts(p, shapeWall);
  if (!parts) return generateOne(b, p, shapeWall, seed, fillGuides);
  const layers = [];
  for (const part of parts)
    for (const l of generateOne(b, part.p, part.wall, seed, fillGuides)) {
      const same = layers.find((o) => o.name === l.name && o.guide === l.guide && o.layerIndex === l.layerIndex);
      if (same) for (const pl of l.polylines) same.polylines.push(pl);
      else layers.push({ ...l, polylines: l.polylines.slice() });
    }
  return layers;
}

function generateOne(b, p, shapeWall, seed, fillGuides) {
  // Når randen legges inn til en form: prøv med litt mer luft innenfor kanten hvis løkkene stikker ut
  let res = null, faults = 0, at = [], thin = [], pad = 0.3;
  // Andelen av strekene som stikker utenfor formen (de ville blitt klippet av)
  const outside = (layers) => {
    let n = 0, out = 0;
    for (const l of layers) if (l.name !== 'Rutenett' && !l.guide) for (const pl of l.polylines) for (let i = 0; i < pl.length; i += 2) { n++; if (!lastSnap.inside(pl[i][0], pl[i][1])) out++; }
    return out / (n || 1);
  };
  // (deler av en form er smale: der trengs luften med en gang, og mindre luft prøves bare ved kollisjoner)
  for (const padF of p.keyPrefix ? [0.4, 0.3, 0.5] : [0.3, 0.4, 0.5]) {
    lastSnap = null;
    lastFaults = 0;
    const next = generateKnot(b, p, shapeWall, seed, padF, fillGuides);
    // Mer luft skal ikke gi flere kollisjoner enn forrige forsøk
    if (res && lastFaults > faults) { if (p.keyPrefix) continue; break; }
    res = next;
    faults = lastFaults;
    at = lastSpots;
    thin = lastThin;
    pad = padF;
    if (p.keyPrefix) { if (faults) continue; break; }
    if (!lastSnap) break;
    if (outside(res) <= 0.005) break;
  }
  // Kolliderer båndene fortsatt noen steder (taggete kanter, trange kroker), følger ikke rutene
  // kanten like tett akkurat der. Rutenettet er det samme, så egne brudd ligger fast.
  let spots = [];
  const mid = lastSnap ? 2 * lastSnap.bbox.x + lastSnap.bbox.w : 0;
  const both = (list) => list.concat(list.map((q) => [mid - q[0], q[1]])); // likt på begge sider i speilvendte former
  for (const reach of [2.5, 4, 7]) {
    if (!faults || !lastSnap || lastSnap !== lastGrid) break;
    spots = spots.concat(both(at));
    lastFaults = 0;
    const next = generateKnot(b, p, shapeWall, seed, reach < 4 ? pad + 0.05 : p.keyPrefix ? 0.3 : 0.2, fillGuides, { spots, reach });
    if (lastFaults < faults) { res = next; faults = lastFaults; at = lastSpots; thin = lastThin; }
  }
  // Uten kollisjoner, men med bånd som er blitt så smale at strekene går i ett: samme løsning der
  for (const reach of [2.5, 4]) {
    // (ikke i store nett, der det ville tatt for lang tid)
    if (p.keyPrefix || lastSize > 700 || faults || thin.length < 3 || !lastSnap || lastSnap !== lastGrid) break;
    spots = spots.concat(both(thin));
    lastFaults = 0;
    const next = generateKnot(b, p, shapeWall, seed, pad + 0.05, fillGuides, { spots, reach });
    if (!lastFaults && lastThin.length < thin.length * 0.7 && outside(next) <= Math.max(0.005, outside(res))) { res = next; thin = lastThin; }
  }
  return res;
}

let lastSnap = null;
let lastGrid = null; // satt når randpunktene ble lagt på kanten (ikke når hele nettet ble bøyd)
let lastSpots = [];
let lastThin = []; // kryss der båndet er under 0,45 av valgt bredde
let lastSize = 0; // kanter i siste rutenett
let lastFaults = 0; // kollisjoner som er igjen i siste knute

function generateKnot(b, p, shapeWall, seed, padF, fillGuides = false, calm = null) {
  const { V, E, aspect, place, warp, snap } = buildBase(p, b, shapeWall);
  if (snap) { snap.padF = padF + 0.1; snap.calm = calm; lastSnap = lastGrid = snap; }
  if (warp) { warp.padF = padF; lastSnap = warp; }
  for (const e of E) e.broken = isBreak(e, p, seed);
  cleanBreaks(V, E, p);
  // Egne brudd fra trykk på arket: hver kant i listen snus (brudd ↔ kryss)
  const edits = new Set(String(p.tapEdits || '').split(';').filter(Boolean));
  if (edits.size) for (const e of E) if (edits.has((p.keyPrefix || '') + edgeKey(e))) e.broken = !e.broken;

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

  // Hvor mye smalere båndet er i hvert kryss (1 = full bredde): bare der det er trangt
  const slim = new Float64Array(E.length).fill(1);
  // Hvor langt ut løkken rundt hvert punkt går (1 = vanlig): trekkes inn der den treffer en annen løkke
  const tuck = new Float64Array(V.length).fill(1);
  const atVertex = V.map(() => []);
  E.forEach((e, k) => { if (!e.broken) { atVertex[e.a].push(k); atVertex[e.b].push(k); } });
  const onRim = new Array(V.length).fill(false);
  for (const e of E) if (e.border) onRim[e.a] = onRim[e.b] = true;
  if (snap) relaxStrands(V, E, strands, atVertex, onRim, cell);
  // Stjerneknuter med få løkker har så smale trekanter at kryssene må fordeles jevnt først
  else if (p.layout === 'motif' && p.motifKind === 'star' && Math.round(p.motifN) <= 4) relaxStrands(V, E, strands, atVertex, onRim, cell, 8);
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
  const nearLens = (k) => [...new Set([...atVertex[E[k].a], ...atVertex[E[k].b]])].filter((j) => j !== k).map((j) => liveLen.get(j));
  const wCache = new Map();
  const widthAt = (k) => {
    if (p.layout !== 'ring' && !warp && !snap) return bandW * slim[k];
    if (!wCache.has(k)) {
      const ns = nearLens(k);
      const m = ns.length ? ns.reduce((a, b2) => a + b2, 0) / ns.length : liveLen.get(k);
      wCache.set(k, (bandW / cell) * Math.min(liveLen.get(k), m) * slim[k]);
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
    const Lref = Math.min((seq[0].L + seq[seq.length - 1].L) / 2, snap ? 1.1 * cell : Infinity);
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
      for (let k = 1; k <= extra; k++) addAt(angs[i] + (gap * k) / (extra + 1), sweepR * Lref * tuck[a.v]);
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
      let L = Math.min(curv * Math.max(d * 0.55, cell * 0.42), 0.45 * d); // høyst halvveis, ellers slår båndet en krøll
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
      const way = a.apex ? [{ p: add(V[a.v], mul(sub(a.apex.p, V[a.v]), tuck[a.v])), t: a.apex.t }] : a.simple ? [] : turnWaypoints(a, c);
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
  const mids = E.map((e) => mul(add(V[e.a], V[e.b]), 0.5));
  for (const st of strands) for (const c of st) mids[c.e] = c.p;
  const live = E.map((e, k) => k).filter((k) => !E[k].broken);
  // Kryss som ligger for tett, skyves fra hverandre, og bånd som krysser for skrått, åpnes. Bare der
  // smalere bånd ikke var nok til å bli kvitt kollisjonene.
  const spreadCrossings = (spots) => {
    const near = live.filter((k) => spots.some((q) => len(sub(q, mids[k])) < 1.5 * cell));
    const pos = new Map(near.map((k) => [k, mids[k]]));
    const want = 0.62 * cell;
    for (let it = 0; it < 12; it++)
      for (const k of near) {
        let mv = [0, 0];
        for (const j of live) {
          if (j === k) continue;
          const v = sub(pos.get(k), pos.get(j) || mids[j]);
          const d = len(v);
          if (d < want && d > 1e-6) mv = add(mv, mul(v, (0.35 * (want - d)) / d));
        }
        const q = add(pos.get(k), mv);
        if (!snap || snap.inside(q[0], q[1])) pos.set(k, q);
      }
    for (const [k, q] of pos) mids[k] = q;
    const pair = new Map();
    for (const st of strands)
      for (const c of st) {
        c.p = mids[c.e];
        if (pos.has(c.e)) pair.set(c.e, (pair.get(c.e) || []).concat(c));
      }
    for (const [m, o] of pair.values()) {
      if (!o) continue;
      const flip = dot(m.t, o.t) < 0 ? -1 : 1; // den spisse vinkelen mellom båndene
      const v = mul(o.t, flip);
      const ang = Math.atan2(cross(m.t, v), dot(m.t, v));
      const need = (Math.PI / 3 - Math.abs(ang)) / 2;
      if (need <= 0) continue;
      const turn = (t, a) => [t[0] * Math.cos(a) - t[1] * Math.sin(a), t[0] * Math.sin(a) + t[1] * Math.cos(a)];
      const s = ang < 0 ? -1 : 1;
      m.t = turn(m.t, -s * need);
      o.t = turn(o.t, s * need);
    }
  };
  for (let round = 0; round < (calm ? 1 : 3); round++) {
  if (round) {
    if (!best.n || (round > 1 && best.n > 12)) break;
    spreadCrossings(best.spots);
    slim.fill(1); tuck.fill(1);
    bandW = p.bandWidth * cell;
  }
  for (let attempt = 0, since = 0; attempt < 24; attempt++) {
    const res = drawBands(bandW);
    // Kryssende streker, og bånd som ligger oppå hverandre utenfor kryssene (for brede bånd)
    // og mange punkter fjernet i trange svinger (kanten ville krysset seg selv: spisse, rotete ender)
    const tight = res.loopStats.removed > res.loopStats.total * 0.02 ? Math.ceil(res.loopStats.removed / 10) : 0;
    const spots = [];
    const n = countCrossings(res.main.concat(res.inner), { ends: true, at: spots }) + bandOverlaps(res.paths, spots) + tight;
    if (!best || n < best.n) { best = { ...res, n, spots, slim: slim.slice() }; since = attempt; }
    if (n === 0 || (attempt >= 14 && attempt - since > 6)) break; // står det stille, hjelper ikke flere forsøk
    // Er det trangt bare noen få steder, blir båndet smalere akkurat der, og beholder bredden ellers
    const hit = new Set();
    for (const q of spots) {
      const near = live.map((k) => [len(sub(mids[k], q)), k]).sort((m, o) => m[0] - o[0]);
      for (const [d, k] of near.slice(0, 3)) if (d <= near[0][0] + 0.35 * cell) hit.add(k);
    }
    if (hit.size && (hit.size <= live.length * (snap ? 0.6 : 0.3) || attempt >= 6)) {
      for (const k of hit) slim[k] = Math.max(0.15, slim[k] * 0.8);
      // Hjelper ikke det, trekkes løkkene langs kanten inn der de treffer hverandre (som i et trangt innhakk)
      if ((snap || warp) && attempt >= 5)
        for (let v = 0; v < V.length; v++)
          if (onRim[v] && spots.some((q) => len(sub(q, V[v])) < 0.75 * cell)) tuck[v] = Math.max(0.4, tuck[v] * 0.85);
      // Jevn overgang: et kryss er høyst 1,35 ganger så bredt som nabokryssene langs båndet
      for (let pass = 0; pass < 4; pass++)
        for (const st of strands)
          for (let i = 0; i < st.length; i++) {
            const a = st[i].e, c = st[(i + 1) % st.length].e;
            slim[a] = Math.min(slim[a], slim[c] * 1.35);
            slim[c] = Math.min(slim[c], slim[a] * 1.35);
          }
    } else if (attempt < 12) bandW *= 0.88;
    else break;
  }
  }
  lastFaults = best.n;
  lastSize = E.length;
  lastSpots = best.spots;
  lastThin = live.filter((k) => best.slim[k] < 0.45).map((k) => mids[k]);
  const { main, inner, perStrand } = best;
  // Hjelpelinjer til fyllet («Fyll og skravering»): midtlinjene skiller rommene inni båndet fra rommene mellom båndene
  const centres = fillGuides ? best.paths.map((P) => P.pts.filter((_, i) => i % 3 === 0).map((q) => [q[0], q[1]])) : [];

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
      for (const pl of centres) for (const q of pl) pts.add(q);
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
  if (gridLines.length) layers.push({ layerIndex: layers.length, name: 'Rutenett', color: '#bbbbbb', polylines: gridLines });
  if (centres.length) {
    layers.push({ layerIndex: -1, guide: 'edges', polylines: best.edges.length ? best.edges : main.concat(inner), fillGapMm });
    layers.push({ layerIndex: -1, guide: 'mid', polylines: centres });
  }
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
