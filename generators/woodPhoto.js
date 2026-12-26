// generators/woodPhoto.js
// Årringer fra foto: leser margen, ytterkanten og årringene i et foto av endeved, og tegner dem som
// lukkede linjer. Margen og barken finnes av seg selv, men kan settes ved å trykke på tegningen.

import { findPith, findOuter, outerThrough, smoothRing, traceRings, woodMask } from '../core/ringTrace.js';
import { cutAway, outlines } from '../core/woodDetails.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, length } from '../core/polyline.js';

const TAU = Math.PI * 2;
const ANGLES = 720;

export const meta = {
  id: 'woodPhoto',
  name: 'Årringer fra foto',
  category: 'Natur og kultur',
  usesImage: true,
  seedless: true,
  readsRawImage: true, // kontrast og hvitgrense virker ikke her, så «Foreslå innstillinger» vises ikke
  params: [
    { type: 'heading', label: 'Årringene' },
    {
      key: 'detail',
      label: 'Detaljnivå',
      type: 'select',
      options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare de tydeligste årringene', 2: 'Nivå 2: alle tydelige årringer', 3: 'Nivå 3: også svake årringer', 4: 'Nivå 4: også mørk sommerved som tynne streker' },
      default: '2',
    },
    { key: 'sensitivity', label: 'Følsomhet for svake årringer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, help: 'Høyere verdi tar med svakere grenser. For høy verdi kan gi ringer som ikke er årringer.' },
    { key: 'minGapMm', label: 'Minste avstand mellom årringene (mm)', type: 'range', min: 0.3, max: 10, step: 0.05, default: 0.9 },
    { key: 'everyRing', label: 'Tegn hver … årring', type: 'range', min: 1, max: 10, step: 1, default: 1 },
    { key: 'latewoodLines', label: 'Streker i sommerveden', type: 'range', min: 1, max: 8, step: 1, default: 3, showIf: { detail: '4' }, help: 'Strekene tegnes bare der bildet er mørkt, så tettheten følger veden i bildet.' },

    { type: 'heading', label: 'Lesing av bildet' },
    { key: 'channel', label: 'Les årringene i', type: 'select', options: ['grey', 'r', 'g', 'b'], labels: { grey: 'Gråtoner', r: 'Rød kanal', g: 'Grønn kanal', b: 'Blå kanal' }, default: 'grey', help: 'I gul og rødlig ved er årringene ofte tydeligst i den blå kanalen.' },
    { key: 'smoothDeg', label: 'Demp sagspor og korn (°)', type: 'range', min: 0.3, max: 12, step: 0.1, default: 2, help: 'Jevner bildet langs årringene, men ikke på tvers av dem.' },
    { key: 'evenLight', label: 'Jevn ut ujevnt lys', type: 'range', min: 0, max: 1, step: 0.01, default: 1 },
    { key: 'lightRings', label: 'Årringene er lyse på mørk ved', type: 'checkbox', default: false },
    { key: 'roundness', label: 'Glatt årringene (°)', type: 'range', min: 0, max: 15, step: 0.1, default: 1 },

    { type: 'heading', label: 'Marg, bark og sprekker' },
    { key: 'barkPct', label: 'Bark, del av radien (%)', type: 'range', min: 0, max: 30, step: 0.5, default: 6, help: 'Så mye ytterst leses ikke som årringer. Gjelder når barken ikke er satt med punkter på tegningen.' },
    { key: 'showBark', label: 'Tegn ytterkanten', type: 'checkbox', default: true },
    { key: 'showPith', label: 'Tegn margen', type: 'checkbox', default: true },
    { key: 'cracks', label: 'Sprekker', type: 'select', options: ['over', 'break', 'draw'], labels: { over: 'Årringene går over sprekken', break: 'Årringene stopper ved sprekken', draw: 'Stopp ved sprekken og tegn den' }, default: 'over' },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },

    // Settes med verktøyet «Årringer» på tegningen, som andeler av hele bildet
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

export function generate(ctx) {
  const { params: p, imageSampler: img, progress } = ctx;
  const { width: W, height: H } = img;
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
  const found = findOuter(pith, W, H, mask, ANGLES);
  const outer = barkPoints.length ? outerThrough(found, pith, barkPoints) : found.map((v) => v * (1 - p.barkPct / 100));

  const perPx = img.mmPerPx;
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
  const point = (k, r) => img.pxToMm(pith[0] + cos[k] * r, pith[1] + sin[k] * r);
  const closed = (r) => {
    const pl = Array.from(r, (v, k) => point(k, v));
    pl.push([...pl[0]]);
    return simplify(pl, 0.03);
  };

  const turn = ANGLES / 360;
  const radii = traced.rings.map((q) => smoothRing(q.r, p.roundness * turn));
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
      return img.pxToMm(pith[0] + Math.cos(a) * r, pith[1] + Math.sin(a) * r);
    });
    main = cutAway(main, holes, 1);
    fine = cutAway(fine, holes, 1);
    edge = cutAway(edge, holes, 1);
    if (p.cracks === 'draw') edge.push(...outlines(holes, 'edge'));
  }
  if (p.showPith) {
    const r = Math.max(0.5, Math.min(1.5, (radii[0] ? Math.min(...radii[0]) * perPx : 3) * 0.3));
    const [x, y] = img.pxToMm(...pith);
    fine.push(Array.from({ length: 25 }, (_, i) => [x + r * Math.cos((i / 24) * TAU), y + r * Math.sin((i / 24) * TAU)]));
  }

  // Bare til skjermen: hva som ble lest, og hvor punktene ligger
  const photo = {
    pith: img.pxToMm(...pith),
    ownPith: !!ownPith,
    bark: barkPoints.map((q) => img.pxToMm(...q)),
    rings: traced.rings.length,
    clarity: traced.clarity,
    background: !!mask,
  };
  if (!p.partLayers) return [{ layerIndex: 0, name: 'Årringer', polylines: [...main, ...fine, ...edge], photo }];
  return [
    { layerIndex: 0, name: 'Årringer', polylines: main, photo },
    { layerIndex: 1, name: 'Sommerved og marg', color: '#9c4a1a', polylines: fine },
    { layerIndex: 2, name: 'Ytterkant og sprekker', color: '#5b4636', polylines: edge },
  ];
}
