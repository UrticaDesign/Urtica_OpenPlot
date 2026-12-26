// generators/woodPhoto.js
// Årringer fra foto. I endeved leses margen, ytterkanten og årringene, som tegnes som lukkede linjer. Margen
// og barken finnes av seg selv, men kan settes ved å trykke på tegningen. I en planke følges årringene langs
// fiberretningen, eller det legges jevne linjer langs fibrene.

import { completeOuter, findPith, findOuter, outerThrough, smoothRing, traceRings, woodMask } from '../core/ringTrace.js';
import { flowLines, readGrain, toneContours, traceRidges } from '../core/woodGrain.js';
import { divide, dream, ease, growGrain, growRings, ringWidths, weld } from '../core/woodFiction.js';
import { plank } from '../core/plank.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';
import { SpatialHash } from '../core/spatialHash.js';
import { cutAway, outlines } from '../core/woodDetails.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { isolines } from '../core/marchingSquares.js';
import { chaikin, simplify, length, resample } from '../core/polyline.js';

const TAU = Math.PI * 2;
const ANGLES = 720;

/** Er den fiktive delen slått på? */
const fictive = (p) => (p.fiction ?? 'none') !== 'none';

export const meta = {
  id: 'woodPhoto',
  name: 'Årringer fra foto',
  category: 'Natur og kultur',
  usesImage: true,
  seedless: true,
  // En fiktiv del trenger plass utenfor fotoet, så tegneområdet krympes ikke til bildets format
  wholeSheet: (p) => fictive(p),
  readsRawImage: true, // kontrast og hvitgrense virker ikke her, så «Foreslå innstillinger» vises ikke
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Endeved, nøyaktig', params: {} },
    { name: 'Planke, nøyaktig', params: { cut: 'plank' } },
    { name: 'Stokken vokser videre', params: { fiction: 'grow' } },
    { name: 'Halvt foto, halvt fantasi', params: { fiction: 'split' } },
  ],
  params: [
    { key: 'cut', label: 'Bildet viser', type: 'select', options: ['end', 'plank'], labels: { end: 'Endeved (stokken sett fra enden)', plank: 'Planke (langs fibrene)' }, default: 'end' },
    {
      key: 'method',
      label: 'Tegn',
      type: 'select',
      options: ['ridges', 'flow', 'contours'],
      labels: { ridges: 'Årringene (mørke linjer)', flow: 'Jevne linjer langs fibrene', contours: 'Nivålinjer, som på et kart' },
      default: 'ridges',
      showIf: { cut: 'plank' },
      help: 'Er årringene svake, som i bjørk og lind, gir jevne linjer langs fibrene ofte det peneste resultatet.',
    },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    {
      key: 'fiction',
      label: 'Tegningen viser',
      type: 'select',
      options: ['none', 'grow', 'split', 'twin'],
      labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: veden fortsetter utenfor fotoet', split: 'Fiktiv del: foto og fantasi på hver sin side', twin: 'Fiktiv planke, tegnet etter årringene i fotoet (bare endeved)' },
      default: 'none',
      help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.',
    },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 25, showIf: { fiction: ['grow', 'split'] }, help: '0 gir en naturlig fortsettelse. Høyere verdi lar linjene bølge mer jo lenger de er fra fotoet.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 60, showIf: { fiction: ['grow', 'split'] } },
    { key: 'splitShape', label: 'Grensen mellom foto og fantasi', type: 'select', options: ['line', 'circle'], labels: { line: 'En rett linje', circle: 'En sirkel' }, default: 'line', showIf: { fiction: 'split' } },
    { key: 'splitPct', label: 'Plassering av grensen (%)', type: 'range', min: 0, max: 100, step: 1, default: 50, showIf: { fiction: 'split' } },
    { key: 'splitDeg', label: 'Vinkel på grensen (°)', type: 'range', min: 0, max: 359, step: 1, default: 0, showIf: { fiction: 'split', splitShape: 'line' } },
    { key: 'splitSoftMm', label: 'Myk overgang (mm)', type: 'range', min: 0, max: 150, step: 1, default: 40, showIf: { fiction: 'split' }, help: '0 gir et skarpt skille.' },
    { key: 'splitLine', label: 'Tegn grensen', type: 'checkbox', default: false, showIf: { fiction: 'split' } },
    { key: 'fictionRays', label: 'Fiktive margstråler (antall)', type: 'range', min: 0, max: 200, step: 1, default: 0, showIf: { cut: 'end', fiction: ['grow', 'split'] } },
    { key: 'variation', label: 'Variant av den fiktive delen', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: { fiction: '!none' } },

    { type: 'heading', label: 'Årringene' },
    {
      key: 'detail',
      label: 'Detaljnivå',
      type: 'select',
      options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare de tydeligste årringene', 2: 'Nivå 2: alle tydelige årringer', 3: 'Nivå 3: også svake årringer', 4: 'Nivå 4: også sommerved og fibrer som tynne streker' },
      default: '2',
    },
    { key: 'sensitivity', label: 'Følsomhet for svake årringer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, help: 'Høyere verdi tar med svakere grenser. For høy verdi kan gi ringer som ikke er årringer.' },
    { key: 'minGapMm', label: 'Minste avstand mellom årringene (mm)', type: 'range', min: 0.3, max: 10, step: 0.05, default: 0.9 },
    { key: 'everyRing', label: 'Tegn hver … årring', type: 'range', min: 1, max: 10, step: 1, default: 1, showIf: { cut: 'end' } },
    { key: 'latewoodLines', label: 'Streker i sommerveden', type: 'range', min: 1, max: 8, step: 1, default: 3, showIf: { cut: 'end', detail: '4' }, help: 'Strekene tegnes bare der bildet er mørkt, så tettheten følger veden i bildet.' },
    { key: 'flowSpacingMm', label: 'Avstand mellom fiberlinjene (mm)', type: 'range', min: 0.4, max: 15, step: 0.1, default: 2, showIf: { cut: 'plank', method: 'flow' } },
    { key: 'flowDark', label: 'Tettere der veden er mørk', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6, showIf: { cut: 'plank', method: 'flow' } },
    { key: 'contourLevels', label: 'Antall nivåer', type: 'range', min: 1, max: 8, step: 1, default: 2, showIf: { cut: 'plank', method: 'contours' } },

    { type: 'heading', label: 'Lesing av bildet' },
    { key: 'channel', label: 'Les årringene i', type: 'select', options: ['grey', 'r', 'g', 'b'], labels: { grey: 'Gråtoner', r: 'Rød kanal', g: 'Grønn kanal', b: 'Blå kanal' }, default: 'grey', help: 'I gul og rødlig ved er årringene ofte tydeligst i den blå kanalen.' },
    { key: 'smoothDeg', label: 'Demp sagspor og korn (°)', type: 'range', min: 0.3, max: 12, step: 0.1, default: 2, showIf: { cut: 'end' }, help: 'Jevner bildet langs årringene, men ikke på tvers av dem.' },
    { key: 'evenLight', label: 'Jevn ut ujevnt lys', type: 'range', min: 0, max: 1, step: 0.01, default: 1 },
    { key: 'lightRings', label: 'Årringene er lyse på mørk ved', type: 'checkbox', default: false },
    { key: 'roundness', label: 'Glatt årringene (°)', type: 'range', min: 0, max: 15, step: 0.1, default: 1, showIf: { cut: 'end' } },
    { key: 'fineMm', label: 'Fineste detalj (mm)', type: 'range', min: 0.3, max: 8, step: 0.05, default: 1.2, showIf: { cut: 'plank' }, help: 'Lavere verdi leser tynnere linjer. Høyere verdi demper korn, porer og sagspor.' },
    { key: 'calm', label: 'Rolig fiberretning', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { cut: 'plank' }, help: 'Høyere verdi jevner mer langs fibrene. Lavere verdi følger kvister og små svinger bedre.' },
    { key: 'grainAuto', label: 'Finn fiberretningen selv', type: 'checkbox', default: true, showIf: { cut: 'plank' } },
    { key: 'grainDeg', label: 'Fiberretning (°), 90 er loddrett', type: 'range', min: 0, max: 180, step: 1, default: 90, showIf: { cut: 'plank', grainAuto: false } },
    { key: 'jumpMm', label: 'Hopp over brudd opp til (mm)', type: 'range', min: 0, max: 20, step: 0.1, default: 3, showIf: { cut: 'plank', method: 'ridges' } },
    { key: 'minLengthMm', label: 'Dropp linjer kortere enn (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 8, showIf: { cut: 'plank' } },

    { type: 'heading', label: 'Kant, marg og sprekker' },
    { key: 'barkPct', label: 'Bark, del av radien (%)', type: 'range', min: 0, max: 30, step: 0.5, default: 6, showIf: { cut: 'end' }, help: 'Så mye ytterst leses ikke som årringer. Gjelder når barken ikke er satt med punkter på tegningen.' },
    { key: 'showBark', label: 'Tegn ytterkanten', type: 'checkbox', default: true },
    { key: 'showPith', label: 'Tegn margen', type: 'checkbox', default: true, showIf: { cut: 'end' } },
    { key: 'cracks', label: 'Sprekker', type: 'select', options: ['over', 'break', 'draw'], labels: { over: 'Årringene går over sprekken', break: 'Årringene stopper ved sprekken', draw: 'Stopp ved sprekken og tegn den' }, default: 'over', showIf: { cut: 'end' } },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },

    // Settes med «◎ Marg» og «◌ Bark» på tegningen, som andeler av hele bildet
    { key: 'pithPoint', label: 'Margen (punkt)', type: 'text', default: '', hidden: true },
    { key: 'barkPoints', label: 'Barken (punkter)', type: 'text', default: '', hidden: true },
  ],
};

/** «0.5,0.4;0.1,0.2» → [[0.5, 0.4], [0.1, 0.2]] */
export function parsePoints(text) {
  return String(text || '')
    .split(';')
    .map((t) => t.split(',').map(Number))
    .filter((q) => q.length === 2 && q.every((v) => Number.isFinite(v) && v >= 0 && v <= 1));
}
export const formatPoints = (list) => list.map((q) => q.map((v) => v.toFixed(4)).join(',')).join(';');

/** Andeler av hele bildet ↔ piksler i det beskårne bildet. */
function cropFrame(s, W, H) {
  const l = (s.cropLeftPct || 0) / 100;
  const t = (s.cropTopPct || 0) / 100;
  const w = Math.max(0.01, 1 - l - (s.cropRightPct || 0) / 100);
  const h = Math.max(0.01, 1 - t - (s.cropBottomPct || 0) / 100);
  return { toPx: ([u, v]) => [((u - l) / w) * W, ((v - t) / h) * H], toFraction: ([x, y]) => [l + (x / W) * w, t + (y / H) * h] };
}

/** Hvor fotoet ligger på arket. Med en fiktiv del er det mindre enn arket, ellers ligger det der bildemotoren la det. */
function photoPlace(p, b, img) {
  if (!fictive(p)) return { ...img.placement, toMm: img.pxToMm, perPx: img.mmPerPx };
  const s = img.settings;
  const k = Math.min(b.w / img.width, b.h / img.height) * (p.fiction === 'twin' ? 1 : p.photoPct / 100) * (s.zoom ?? 1);
  const w = img.width * k;
  const h = img.height * k;
  const x = b.x + (b.w - w) / 2 + (s.offsetXMm ?? 0);
  const y = b.y + (b.h - h) / 2 + (s.offsetYMm ?? 0);
  const flip = !!s.flipHorizontal;
  return { x, y, w, h, flip, perPx: k, toMm: (px, py) => [x + (flip ? img.width - px : px) * k, y + py * k] };
}
const placeInfo = ({ x, y, w, h, flip }) => ({ x, y, w, h, flip });
const inBox = (b, pad = 0) => (x, y) => x >= b.x - pad && y >= b.y - pad && x <= b.x + b.w + pad && y <= b.y + b.h + pad;

/** Grensen på et delt ark: avstanden (mm) inn i fantasien, negativ på fotoets side. Og grensen som linje. */
function splitBorder(p, b, center) {
  if (p.splitShape === 'circle') {
    const far = Math.max(...[[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => Math.hypot(x - center[0], y - center[1])));
    const r = (far * p.splitPct) / 100;
    return { depth: (x, y) => Math.hypot(x - center[0], y - center[1]) - r, line: Array.from({ length: 181 }, (_, i) => [center[0] + r * Math.cos((i / 180) * TAU), center[1] + r * Math.sin((i / 180) * TAU)]) };
  }
  const a = (p.splitDeg * Math.PI) / 180;
  const [ux, uy] = [Math.cos(a), -Math.sin(a)];
  const mid = [b.x + b.w / 2, b.y + b.h / 2];
  const span = (Math.abs(ux) * b.w + Math.abs(uy) * b.h) / 2;
  const at = (p.splitPct / 50 - 1) * span;
  const q = [mid[0] + ux * at, mid[1] + uy * at];
  const l = b.w + b.h;
  return { depth: (x, y) => (x - mid[0]) * ux + (y - mid[1]) * uy - at, line: [[q[0] - uy * l, q[1] + ux * l], [q[0] + uy * l, q[1] - ux * l]] };
}

/**
 * Setter sammen foto og fiktiv del.
 * photoLines: { main, fine, edge } fra fotoet, grown: linjer som er lagt til, beyond(x, y): avstand (mm) utenfor det fotoet viser.
 */
function compose(p, b, photoLines, grown, beyond, center, tools) {
  const warp = dream(p.fantasy / 100, tools);
  const border = p.fiction === 'split' ? splitBorder(p, b, center) : null;
  const reach = Math.min(b.w, b.h) * 0.35;
  const soft = p.splitSoftMm;
  const depth = (x, y) => Math.max(ease(beyond(x, y) / reach), border ? (soft > 0 ? ease(border.depth(x, y) / soft) : border.depth(x, y) > 0 ? 1 : 0) : 0);
  const sheet = inBox(b);
  const real = border ? (x, y) => border.depth(x, y) <= 0 : () => true;
  const bend = (list) => list.map((pl) => simplify(resample(pl, 0.7).map(([x, y]) => warp(x, y, depth(x, y))), 0.04));
  const out = { main: [], fine: [], edge: [], fiction: [], extra: [] };
  const moved = [];
  for (const key of ['main', 'fine', 'edge']) {
    const { yes, no } = divide(photoLines[key], real);
    out[key] = divide(yes, sheet).yes;
    moved.push(...no);
  }
  const all = bend(weld([...moved, ...grown.lines]));
  // Ved en skarp grense stopper fantasien i grensen, også når linjene er flyttet. På fotoets side fortsetter veden naturlig.
  const sharp = border && soft === 0;
  const mine = sharp ? (x, y) => sheet(x, y) && !real(x, y) : sheet;
  const calm = sharp ? divide(grown.lines, (x, y) => sheet(x, y) && real(x, y)).yes : [];
  out.fiction = apart([...divide(all, mine).yes, ...calm], p.minGapMm * 0.5, sharp ? 5 : 2);
  out.extra = divide(bend(grown.rays ?? []), mine).yes;
  if (border && p.splitLine) out.extra.push(...divide([border.line], sheet).yes);
  return out;
}

const FICTION_LAYERS = (q) => [
  { layerIndex: 3, name: 'Fiktiv del', color: '#1f6f8b', polylines: q.fiction },
  { layerIndex: 4, name: 'Fiktive margstråler og grense', color: '#c9822b', polylines: q.extra },
];

/** Hele treet tegnet som en planke, med årringbreddene som er målt i fotoet. */
function twinPlank({ boundsMm, progress }, p, widths, tools, photo) {
  const params = { grainDir: 'up', minGapMm: p.minGapMm, knots: 2, knotMm: 14, archLength: 0.18, pithDist: 0.12, crook: 0.2, waviness: 0.3, sideways: 0.5, flame: 0, heartwood: false, latewoodLines: 1, latewoodShare: 0.35, latewoodWave: 0, pores: false, poreSpacingMm: 2, rays: 0, cracks: 0, crackMm: 1, crackPct: 0, mirrors: 0, mirrorMm: 0, darkFlecks: 0, burl: 0, plankEdge: true };
  const level = Math.min(3, Number(p.detail));
  const { main, heart, fine, knots } = plank({ boundsMm, params, widths, level, heartAt: 0, step: Math.round(p.everyRing), rng: tools.rng, noise: tools.noise, progress });
  return [
    { layerIndex: 0, name: 'Årringer', polylines: [], photo },
    { layerIndex: 3, name: 'Fiktiv del', color: '#1f6f8b', polylines: [...main, ...heart, ...fine, ...knots] },
  ];
}

/** Sprekkene som lukkede flater i mm, hentet fra det utbrettede bildet. */
function crackShapes({ crack, R }, toMm) {
  // Skjøten legges der det ikke er noen sprekk, så ingen sprekk deles i to
  const count = (k) => crack.subarray(k * R, k * R + R).reduce((s, v) => s + v, 0);
  let seam = 0;
  for (let k = 1; k < ANGLES && count(seam) > 0; k++) if (count(k) < count(seam)) seam = k;
  const cols = R;
  const data = new Float32Array(cols * ANGLES);
  for (let k = 0; k < ANGLES; k++) {
    const row = ((k + seam) % ANGLES) * R;
    for (let i = 0; i < R; i++) {
      const up = ((k + seam + 1) % ANGLES) * R + i;
      const down = ((k + seam + ANGLES - 1) % ANGLES) * R + i;
      data[k * cols + i] = crack[row + i] * 0.5 + (crack[up] + crack[down]) * 0.25;
    }
  }
  return isolines({ cols, rows: ANGLES, data, cellMm: 1, x0: 0, y0: 0 }, 0.4)
    .map((pl) => pl.map(([i, k]) => toMm((k + seam) % ANGLES, i / R)))
    .filter((pl) => pl.length > 6 && length(pl) > 3)
    .map((pl) => {
      const ring = simplify([...pl, [...pl[0]]], 0.08);
      return { ring, outline: ring, to: 'edge' };
    });
}

/**
 * Der årringene ligger tettere enn grensen, tegnes den ytterste av dem ikke, så blekket ikke flyter sammen.
 * Returnerer [{ r, on }]; on er null når hele ringen tegnes, ellers 1 der den skal tegnes.
 */
function spaced(rings, edge, gap) {
  const last = new Float32Array(ANGLES).fill(-Infinity);
  return rings.map((r) => {
    const on = new Uint8Array(ANGLES);
    // To runder, så det som gjelder ved start, henger sammen med slutten
    let open = true;
    for (let q = 0; q < ANGLES * 2; q++) {
      const k = q % ANGLES;
      const air = Math.min(r[k] - last[k], edge ? edge[k] - r[k] : Infinity);
      open = air > gap * (open ? 1 : 1.3);
      on[k] = open ? 1 : 0;
    }
    for (let k = 0; k < ANGLES; k++) if (on[k]) last[k] = r[k];
    return { r, on: on.every(Boolean) ? null : on };
  });
}

/** Bitene av en ring som skal tegnes. Biter kortere enn 6 grader droppes. */
function pieces({ r, on }, point) {
  const start = on.indexOf(0);
  const out = [];
  let run = [];
  for (let q = 0; q <= ANGLES; q++) {
    const k = (start + q) % ANGLES;
    if (on[k] && q < ANGLES) run.push(point(k, r[k]));
    else {
      if (run.length > ANGLES / 60) out.push(simplify(run, 0.03));
      run = [];
    }
  }
  return out;
}

/** Deler linjene der de kommer nærmere en annen linje enn gap (mm). De lengste går foran. */
function apart(lines, gap, shortest) {
  const near = new SpatialHash(Math.max(0.3, gap));
  const out = [];
  [...lines].sort((a, b) => length(b) - length(a)).forEach((pl, id) => {
    let run = [];
    const flush = () => {
      if (run.length > 1 && length(run) >= shortest) {
        out.push(simplify(run, 0.03));
        for (const [x, y] of run) near.insert(x, y, id);
      }
      run = [];
    };
    for (const q of resample(pl, Math.max(0.15, gap * 0.5))) {
      if (near.hasNear(q[0], q[1], gap)) flush();
      else run.push(q);
    }
    flush();
  });
  return out;
}

/** Planke: linjer langs fibrene, lest i bildet. */
function drawPlank({ params: raw, imageSampler: img, boundsMm: b, progress }) {
  const p = raw.fiction === 'twin' ? { ...raw, fiction: 'grow' } : raw;
  const { width: W, height: H } = img;
  const place = photoPlace(p, b, img);
  const perPx = place.perPx;
  const level = Number(p.detail);
  const lum = img.grids.raw(p.channel);
  const mask = woodMask(['r', 'g', 'b'].map((c) => img.grids.raw(c)), W, H);
  const outside = mask && ((x, y) => mask.bg[Math.min(mask.h - 1, Math.floor(y / mask.f)) * mask.w + Math.min(mask.w - 1, Math.floor(x / mask.f))]);
  // På arket regnes vinkelen mot klokka, og et speilvendt bilde har speilvendt retning
  const deg = (place.flip ? p.grainDeg : -p.grainDeg) * (Math.PI / 180);
  const grain = readGrain(p.lightRings ? lum.map((v) => 1 - v) : lum, W, H, {
    finePx: Math.max(1.5, (p.fineMm * [1.5, 1, 0.8, 0.8][level - 1]) / perPx),
    evenLight: p.evenLight,
    calm: p.calm,
    angle: p.grainAuto ? null : deg,
    outside,
    progress: (f) => progress(f * 0.8),
  });
  const gapMm = p.minGapMm * (level === 1 ? 2 : 1);
  const shortest = p.minLengthMm * (level === 1 ? 2 : 1);
  const toMm = (line) => {
    let pl = line.map(([x, y]) => place.toMm(x, y));
    // Rutenettet gir små hakk: punktene tynnes ut og hjørnene rundes
    pl = chaikin(resample(pl, Math.max(0.6, p.fineMm * 0.7)), 2);
    return simplify(pl, 0.03);
  };
  const keep = (list) => list.map(toMm).filter((pl) => pl.length > 1 && length(pl) >= shortest);

  let main;
  if (p.method === 'flow') main = keep(flowLines(grain, { gapPx: Math.max(p.minGapMm, p.flowSpacingMm * [1.8, 1, 0.75, 0.6][level - 1]) / perPx, minPx: shortest / perPx, darkness: p.flowDark, outside }));
  else if (p.method === 'contours') main = apart(keep(toneContours(grain, Math.round(p.contourLevels) + (level > 2 ? 1 : 0))), p.minGapMm * 0.6, shortest);
  else {
    const sensitivity = level === 1 ? p.sensitivity * 0.5 : Math.min(1, p.sensitivity + (level > 2 ? 0.2 : 0));
    main = keep(traceRidges(grain, { sensitivity, gapPx: gapMm / perPx, jumpPx: p.jumpMm / perPx, minPx: shortest / perPx }).map((q) => q.line));
  }
  progress(0.9);

  // Nivå 4: fibrene mellom linjene, som korte streker der veden er mørk
  const fine = [];
  if (level === 4 && p.method === 'ridges') {
    const near = new SpatialHash(Math.max(0.5, p.minGapMm));
    for (const pl of main) for (const [x, y] of resample(pl, 0.4)) near.insert(x, y, 1);
    for (const line of flowLines(grain, { gapPx: (p.minGapMm * 1.3) / perPx, minPx: 4 / perPx, darkness: 0.6, outside })) {
      let run = [];
      const flush = () => {
        if (run.length > 3) {
          const pl = toMm(run);
          if (length(pl) > 2) fine.push(pl);
        }
        run = [];
      };
      for (const q of line) {
        const [x, y] = place.toMm(...q);
        const at = Math.min(grain.h - 1, Math.floor(q[1] * grain.k)) * grain.w + Math.min(grain.w - 1, Math.floor(q[0] * grain.k));
        if (grain.tone[at] > 0.1 && !near.hasNear(x, y, p.minGapMm * 0.8)) run.push(q);
        else flush();
      }
      flush();
    }
  }

  // Ytterkanten finnes bare når planken ligger på en rolig bakgrunn
  const edge = [];
  if (p.showBark && mask) {
    const data = Float32Array.from(mask.bg, (v) => 1 - v);
    for (const pl of isolines({ cols: mask.w, rows: mask.h, data: gaussianBlur(data, mask.w, mask.h, 1), cellMm: mask.f, x0: 0, y0: 0 }, 0.5)) {
      const line = simplify(chaikin(pl.map(([x, y]) => place.toMm(x, y)), 1), 0.05);
      if (length(line) > 25) edge.push(line);
    }
  }
  const photo = { plank: true, rings: main.length, clarity: grain.clarity, background: !!mask, bark: [], place: placeInfo(place) };
  let parts = { main, fine, edge, fiction: [], extra: [] };
  if (fictive(p)) {
    const tools = { rng: createRng(p.variation), noise: createNoise(p.variation) };
    const inPhoto = inBox(place);
    const known = (x, y) => {
      if (!inPhoto(x, y)) return null;
      let px = (x - place.x) / perPx;
      if (place.flip) px = W - px;
      const py = (y - place.y) / perPx;
      if (outside?.(Math.min(W - 1, px), Math.min(H - 1, py))) return null;
      const at = Math.min(grain.h - 1, Math.floor(py * grain.k)) * grain.w + Math.min(grain.w - 1, Math.floor(px * grain.k));
      return [grain.dx[at] * (place.flip ? -1 : 1), grain.dy[at]];
    };
    // Avstanden mellom linjene er den samme som i fotoet
    const ink = main.reduce((sum, pl) => sum + length(pl), 0);
    const share = mask ? mask.bg.reduce((sum, v) => sum + 1 - v, 0) / mask.bg.length : 1;
    const gap = Math.max(p.minGapMm, Math.min(12, (place.w * place.h * share) / Math.max(ink, 1)));
    // Forskyvningen kan dra linjene innover, så de vokser litt forbi arkets kant
    const pad = 2 + p.fantasy * 0.25;
    const wide = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
    const lines = growGrain({ bounds: wide, known, lines: main, angle: place.flip ? Math.PI - grain.angle : grain.angle, gap, minMm: shortest, ...tools }).map((pl) => simplify(chaikin(resample(pl, 1), 1), 0.03));
    const beyond = (x, y) => Math.hypot(Math.max(place.x - x, 0, x - place.x - place.w), Math.max(place.y - y, 0, y - place.y - place.h));
    parts = compose(p, b, { main, fine, edge }, { lines }, beyond, [place.x + place.w / 2, place.y + place.h / 2], tools);
  }
  if (!p.partLayers) return [{ layerIndex: 0, name: 'Årringer', polylines: Object.values(parts).flat(), photo }];
  return [
    { layerIndex: 0, name: p.method === 'flow' ? 'Fiberlinjer' : 'Årringer', polylines: parts.main, photo },
    { layerIndex: 1, name: 'Fibrer', color: '#9c4a1a', polylines: parts.fine },
    { layerIndex: 2, name: 'Ytterkant', color: '#5b4636', polylines: parts.edge },
    ...FICTION_LAYERS(parts),
  ].filter((l) => l.photo || l.polylines.length);
}

export function generate(ctx) {
  const { params: p, imageSampler: img, progress } = ctx;
  if (p.cut === 'plank') return drawPlank(ctx);
  const { width: W, height: H } = img;
  const b = ctx.boundsMm;
  const place = photoPlace(p, b, img);
  // Bildet leses slik det er: kontrast og hvitgrense kan klippe bort svake årringer
  const lum = img.grids.raw(p.channel);
  const read = p.lightRings ? lum.map((v) => 1 - v) : lum;
  const frame = cropFrame(img.settings, W, H);

  const mask = woodMask(['r', 'g', 'b'].map((c) => img.grids.raw(c)), W, H);
  const ownPith = parsePoints(p.pithPoint)[0];
  const pith = ownPith ? frame.toPx(ownPith) : findPith(read, W, H, mask);
  pith[0] = Math.max(2, Math.min(W - 3, pith[0]));
  pith[1] = Math.max(2, Math.min(H - 3, pith[1]));
  progress(0.1);

  // Ytterkanten: funnet av seg selv (utenpå barken), eller gjennom punktene som er satt innenfor den
  const barkPoints = parsePoints(p.barkPoints).map(frame.toPx);
  const found = completeOuter(findOuter(pith, W, H, mask, ANGLES), pith, W, H, mask);
  const outer = barkPoints.length ? outerThrough(found, pith, barkPoints) : found.map((v) => v * (1 - p.barkPct / 100));

  const perPx = place.perPx;
  const level = Number(p.detail);
  const gapMm = p.minGapMm * (level === 1 ? 2 : 1);
  const sensitivity = level === 1 ? p.sensitivity * 0.3 : Math.min(1, p.sensitivity + (level > 2 ? 0.25 : 0));
  const traced = traceRings(read, W, H, pith, outer, {
    evenLight: p.evenLight,
    smoothDeg: p.smoothDeg,
    sensitivity,
    minGapPx: gapMm / perPx,
    progress: (f) => progress(0.1 + f * 0.8),
  });

  const cos = Float64Array.from({ length: ANGLES }, (_, k) => Math.cos((k / ANGLES) * TAU));
  const sin = Float64Array.from({ length: ANGLES }, (_, k) => Math.sin((k / ANGLES) * TAU));
  const point = (k, r) => place.toMm(pith[0] + cos[k] * r, pith[1] + sin[k] * r);
  const closed = (r) => {
    const pl = Array.from(r, (v, k) => point(k, v));
    pl.push([...pl[0]]);
    return simplify(pl, 0.03);
  };

  const turn = ANGLES / 360;
  const radii = traced.rings.map((q) => smoothRing(q.r, p.roundness * turn));
  const widths = ringWidths(radii);
  const keep = radii.filter((_, i) => i % Math.round(p.everyRing) === 0);
  let main = spaced(keep, p.showBark ? outer : null, (p.minGapMm * 0.5) / perPx).flatMap((q) => (q.on ? pieces(q, point) : [closed(q.r)]));

  // Nivå 4: tynne streker innenfor hver årring, bare der bildet er mørkere enn omgivelsene
  let fine = [];
  if (level === 4) {
    const { rows, R } = traced;
    radii.forEach((r, n) => {
      const before = radii[n - 1];
      for (let q = 1; q <= p.latewoodLines; q++) {
        let run = [];
        const flush = () => {
          if (run.length > 6 && length(run) > 2) fine.push(simplify(run, 0.03));
          run = [];
        };
        for (let k = 0; k <= ANGLES; k++) {
          const a = k % ANGLES;
          const width = r[a] - (before ? before[a] : 0);
          const v = r[a] - (width * 0.6 * q) / (p.latewoodLines + 1);
          const dark = rows[a * R + Math.max(0, Math.min(R - 1, Math.round((v / outer[a]) * R)))];
          const room = (width * 0.6 * perPx) / (p.latewoodLines + 1) >= 0.25;
          if (room && dark > 0.15 + 0.12 * q) run.push(point(a, v));
          else flush();
        }
        flush();
      }
    });
  }

  let edge = p.showBark ? [closed(smoothRing(outer, turn))] : [];
  if (p.cracks !== 'over') {
    const holes = crackShapes(traced, (k, t) => {
      // Mellom to retninger regnes punktet ut direkte, så omrisset blir jevnt
      const a = (k / ANGLES) * TAU;
      const r = t * outer[Math.floor(k) % ANGLES];
      return place.toMm(pith[0] + Math.cos(a) * r, pith[1] + Math.sin(a) * r);
    });
    main = cutAway(main, holes, 1);
    fine = cutAway(fine, holes, 1);
    edge = cutAway(edge, holes, 1);
    if (p.cracks === 'draw') edge.push(...outlines(holes, 'edge'));
  }
  if (p.showPith) {
    const r = Math.max(0.5, Math.min(1.5, (radii[0] ? Math.min(...radii[0]) * perPx : 3) * 0.3));
    const [x, y] = place.toMm(...pith);
    fine.push(Array.from({ length: 25 }, (_, i) => [x + r * Math.cos((i / 24) * TAU), y + r * Math.sin((i / 24) * TAU)]));
  }

  // Bare til skjermen: hva som ble lest, og hvor punktene ligger
  const photo = {
    pith: place.toMm(...pith),
    ownPith: !!ownPith,
    bark: barkPoints.map((q) => place.toMm(...q)),
    rings: traced.rings.length,
    clarity: traced.clarity,
    background: !!mask,
    place: placeInfo(place),
  };
  const tools = { rng: createRng(p.variation), noise: createNoise(p.variation) };
  if (p.fiction === 'twin' && widths.length > 1) return twinPlank(ctx, p, widths, tools, photo);

  // En stokk som er kuttet av bildekanten: det som ligger utenfor bildet, er ikke lest, bare gjettet
  const inPhoto = inBox(place, 0.01);
  let guessed = [];
  for (const [list, set] of [[main, (v) => (main = v)], [fine, (v) => (fine = v)], [edge, (v) => (edge = v)]]) {
    if (list.every((pl) => pl.every((q) => inPhoto(...q)))) continue;
    const { yes, no } = divide(list, inPhoto);
    set(yes);
    guessed = guessed.concat(no);
  }
  let parts = { main, fine, edge, fiction: [], extra: [] };
  if (fictive(p)) {
    const [cx, cy] = place.toMm(...pith);
    const far = Math.max(...[[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => Math.hypot(x - cx, y - cy))) / perPx;
    // Forskyvningen kan dra linjene innover, så det vokser litt forbi hjørnene
    const grownRings = growRings(outer, widths, far * (1 + p.fantasy / 300), { ...tools, minWidth: (p.minGapMm * 1.1) / perPx });
    const lines = grownRings.filter((_, i) => (i + 1) % Math.round(p.everyRing) === 0).map(closed);
    const rays = Array.from({ length: Math.round(p.fictionRays) }, () => {
      const k = tools.rng.int(0, ANGLES - 1);
      const r0 = outer[k] + tools.rng.range(0, Math.max(1, far - outer[k])) * 0.8;
      const l = tools.rng.range(6, 40) / perPx;
      return [point(k, r0), point(k, r0 + l)];
    });
    const reachOf = (x, y) => {
      const dx = (x - cx) * (place.flip ? -1 : 1);
      const dy = y - cy;
      const k = Math.floor(((Math.atan2(dy, dx) + TAU) % TAU) / TAU * ANGLES) % ANGLES;
      return Math.max(Math.hypot(dx, dy) - outer[k] * perPx, place.x - x, x - place.x - place.w, place.y - y, y - place.y - place.h, 0);
    };
    parts = compose(p, b, { main, fine, edge }, { lines: [...guessed, ...lines], rays }, reachOf, [cx, cy], tools);
  }
  if (!p.partLayers) return [{ layerIndex: 0, name: 'Årringer', polylines: Object.values(parts).flat(), photo }];
  return [
    { layerIndex: 0, name: 'Årringer', polylines: parts.main, photo },
    { layerIndex: 1, name: 'Sommerved og marg', color: '#9c4a1a', polylines: parts.fine },
    { layerIndex: 2, name: 'Ytterkant og sprekker', color: '#5b4636', polylines: parts.edge },
    ...FICTION_LAYERS(parts),
  ].filter((l) => l.photo || l.polylines.length);
}
