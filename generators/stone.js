// generators/stone.js
// Årer og lag i stein: gneis, kvartsårer, svaberg, marmor, granitt og rullestein, tegnet eller lest fra et foto.

import { clipPolyline } from '../core/clipper.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { longGrain } from '../core/longGrain.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { readBands } from '../core/photoBands.js';
import { joinSurface, readSurface, surfaceGrows, usualGap } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { granite, layered, marble, pebbles } from '../core/rock.js';
import { divide } from '../core/woodFiction.js';
import { lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const shaped = (p) => drawn(p) || surfaceGrows(p); // det tegnes et mønster
const is = (...kinds) => (p) => shaped(p) && kinds.includes(p.kind);
const own = (...kinds) => (p) => is(...kinds)(p) && !(photo(p) && p.sizeFromPhoto);
const banded = is('gneiss', 'quartz', 'slab');
const lined = (p) => photo(p) && (p.readAs === 'veins' || p.readAs === 'cells');
const fillable = (p) => !(photo(p) && p.readAs === 'flow');

export const meta = {
  id: 'stone',
  name: 'Årer og lag i stein',
  category: 'Natur og kultur',
  seedless: true, // «Variant av steinen» bestemmer i stedet
  usesImage: photo,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // Mønstre som kan fortsette på den motsatte siden av en flis (core/tiles.js)
  tiles: (p) => drawn(p) && ['granite', 'pebbles'].includes(p.kind),
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Gneis med folder', params: {} },
    { name: 'Øyegneis', params: { eyes: 26, foldPct: 35 } },
    { name: 'Kvartsårer', params: { kind: 'quartz' } },
    { name: 'Marmor', params: { kind: 'marble' } },
    { name: 'Granitt', params: { kind: 'granite' } },
    { name: 'Rullestein', params: { kind: 'pebbles', shade: 'form' } },
    { name: 'Eget foto av stein', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Mønsteret kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'kind', label: 'Slags stein', type: 'select', options: ['gneiss', 'quartz', 'slab', 'marble', 'granite', 'pebbles'], labels: { gneiss: 'Gneis med bånd', quartz: 'Mørk stein med kvartsårer', slab: 'Svaberg med lag og sprekker', marble: 'Marmor med årer', granite: 'Granitt med korn', pebbles: 'Rullestein' }, default: 'gneiss', showIf: shaped, help: 'Størrelser og antall er anslag, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare de største linjene', 2: 'Nivå 2: alle hovedlinjene', 3: 'Nivå 3: også korn og fine streker', 4: 'Nivå 4: også prikker og skygger' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store ark.',
    },
    { key: 'sizeFromPhoto', label: 'Samme størrelse på mønsteret som i fotoet', type: 'checkbox', default: true, showIf: surfaceGrows },
    { key: 'bandMm', label: 'Bredde på båndene (mm)', type: 'range', min: 2, max: 40, step: 0.5, default: 7, showIf: own('gneiss', 'quartz', 'slab') },
    { key: 'foldPct', label: 'Folder (%)', type: 'range', min: 0, max: 200, step: 1, default: 80, showIf: banded },
    { key: 'veinGapMm', label: 'Avstand mellom årene (mm)', type: 'range', min: 12, max: 150, step: 1, default: 45, showIf: own('marble') },
    { key: 'veinMm', label: 'Bredde på årene (mm)', type: 'range', min: 0, max: 20, step: 0.1, default: 5, showIf: is('marble', 'quartz') },
    { key: 'grainMm', label: 'Størrelse på kornene (mm)', type: 'range', min: 3, max: 40, step: 0.5, default: 9, showIf: own('granite') },
    { key: 'darkPct', label: 'Mørke korn (%)', type: 'range', min: 0, max: 80, step: 1, default: 20, showIf: is('granite') },
    { key: 'pebbleMm', label: 'Størrelse på steinene (mm)', type: 'range', min: 6, max: 90, step: 1, default: 28, showIf: own('pebbles') },
    { key: 'markedPct', label: 'Steiner med mønster (%)', type: 'range', min: 0, max: 100, step: 1, default: 60, showIf: is('pebbles') },
    { key: 'stoneVariation', label: 'Variant av steinen', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: shaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped, help: 'Lagene løser seg opp i virvler, og korn og steiner får ringer.' },

    { type: 'heading', label: 'Form på mønsteret' },
    { key: 'layerDeg', label: 'Retning på lagene (°)', type: 'range', min: -90, max: 90, step: 1, default: 14, showIf: banded },
    { key: 'marbleDeg', label: 'Retning på årene (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: is('marble') },
    { key: 'foldSizeMm', label: 'Lengde på foldene (mm)', type: 'range', min: 15, max: 300, step: 1, default: 70, showIf: banded },
    { key: 'unevenPct', label: 'Ulik bredde og størrelse (%)', type: 'range', min: 0, max: 130, step: 5, default: 100, showIf: is('gneiss', 'quartz', 'slab', 'granite', 'pebbles') },
    { key: 'eyes', label: 'Antall øyne av feltspat', type: 'range', min: 0, max: 80, step: 1, default: 0, showIf: is('gneiss'), help: 'I øyegneis bøyer lagene seg rundt store krystaller.' },
    { key: 'eyeMm', label: 'Høyde på øynene (mm)', type: 'range', min: 3, max: 50, step: 0.5, default: 14, showIf: (p) => is('gneiss')(p) && p.eyes > 0 },
    { key: 'veinCount', label: 'Antall årer eller sprekker', type: 'range', min: 0, max: 12, step: 1, default: 3, showIf: is('quartz', 'slab'), help: 'En yngre åre skjærer over de eldre og flytter dem litt.' },
    { key: 'swirlPct', label: 'Sving på årene (%)', type: 'range', min: 0, max: 200, step: 5, default: 100, showIf: is('marble') },

    { type: 'heading', label: 'Lese steinen i fotoet' },
    { key: 'readAs', label: 'Tegn det som er lest, som', type: 'select', options: ['bands', 'flow', 'veins', 'cells'], labels: { bands: 'Grensene mellom lyst og mørkt', flow: 'Strømlinjer langs lagene', veins: 'Årer, som enkle streker', cells: 'Steiner, som lukkede former' }, default: 'bands', showIf: photo },
    { key: 'flowMm', label: 'Avstand mellom strømlinjene (mm)', type: 'range', min: 0.8, max: 12, step: 0.1, default: 3, showIf: (p) => photo(p) && p.readAs === 'flow' },
    { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2.5, showIf: photo },
    { key: 'tone', label: 'Linjene er', type: 'select', options: ['auto', 'light', 'dark'], labels: { auto: 'Finn det ut av bildet', light: 'Lysere enn resten', dark: 'Mørkere enn resten' }, default: 'auto', showIf: lined },
    { key: 'area', label: 'Bildet viser', type: 'select', options: ['auto', 'subject', 'whole'], labels: { auto: 'Finn det ut av bildet', subject: 'Hele motivet mot en bakgrunn', whole: 'Et nærbilde uten bakgrunn' }, default: 'whole', showIf: lined },
    { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 2, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'grow', 'split'], labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: mønsteret fortsetter utenfor fotoet', split: 'Fiktiv del: foto og fantasi på hver sin side' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 65, showIf: surfaceGrows },

    ...lightFields((p) => (photo(p) ? p.readAs === 'cells' : p.kind === 'pebbles')),

    { type: 'heading', label: 'Fyll' },
    { key: 'rockFill', label: 'Fyll', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', showIf: fillable },
    { key: 'rockFillArea', label: 'Fyll disse delene', type: 'select', options: ['dark', 'light'], labels: { dark: 'De mørke', light: 'De lyse' }, default: 'dark', showIf: (p) => drawn(p) && p.rockFill !== 'none' },
    { key: 'rockFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 1, showIf: (p) => fillable(p) && p.rockFill !== 'none' },
    { key: 'rockFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: (p) => fillable(p) && p.rockFill !== 'none' },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

const rad = Math.PI / 180;

/** size: størrelsen som er målt i et foto (mm), eller null. */
function make(p, b, size, tile = false) {
  const seed = Math.round(p.stoneVariation) * 53;
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const o = { level: Number(p.detail), fantasy: p.fantasy / 100, uneven: p.unevenPct / 100, tile, rng, noise };
  const pick = (v, lo) => Math.max(lo, size ?? v);
  if (p.kind === 'marble') return marble(b, { ...o, size: pick(p.veinGapMm, 12), width: p.veinMm, angle: p.marbleDeg * rad, swirl: p.swirlPct / 100 });
  if (p.kind === 'granite') return granite(b, { ...o, size: pick(p.grainMm, 3), dark: p.darkPct / 100 });
  if (p.kind === 'pebbles') return pebbles(b, { ...o, size: pick(p.pebbleMm, 6), marked: p.markedPct / 100 });
  const quartz = p.kind === 'quartz';
  const count = p.kind === 'gneiss' || (quartz && p.veinMm <= 0) ? 0 : Math.round(p.veinCount);
  // Årene fordeles over flaten; i svaberg står sprekkene omtrent rett på hverandre
  const cuts = Array.from({ length: count }, (_, k) => ({
    at: [b.x + b.w * rng.range(0.1, 0.9), b.y + (b.h * (k + rng.range(0.2, 0.8))) / count],
    angle: p.layerDeg * rad + (k % 2 && !quartz ? rng.range(-0.25, 0.25) + 0.3 : rng.pick([-1, 1]) * rng.range(0.75, 1.35)),
    width: quartz ? p.veinMm * rng.range(0.35, 1.25) : 0.9,
    shift: rng.pick([-1, 1]) * pick(p.bandMm, 2) * rng.range(0.6, 2.4),
    wave: rng.range(1, 4),
  }));
  return layered(b, { ...o, band: pick(p.bandMm, 2) * (quartz ? 0.7 : 1), angle: p.layerDeg * rad, fold: (p.foldPct / 100) * (p.kind === 'gneiss' ? 1 : 0.4), foldSize: p.foldSizeMm * (p.kind === 'slab' ? 1.8 : 1), eyes: p.kind === 'gneiss' ? Math.round(p.eyes) : 0, eyeMm: p.eyeMm, cuts });
}

/** Det som kan fylles: de mørke eller lyse delene. Mangler steinen den ene, brukes den andre. */
function areas(q, which) {
  const dark = q.dark.length ? q.dark : q.inVeins.length ? q.inVeins : q.light;
  const light = q.light.length ? q.light : q.inVeins.length ? q.inVeins : q.dark;
  return which === 'light' ? light : dark;
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const seed = Math.round(p.stoneVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  // I en flis kommer det som stikker ut, inn igjen på den andre siden
  const clip = (list) => (ctx.tile || list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  let lists;
  let regions;
  let round = []; // steiner som kan skyggelegges
  let fiction = [];
  let info;
  if (drawn(p)) {
    const q = make(p, b, null, ctx.tile);
    lists = [q.main, q.veins, q.fine];
    regions = areas(q, p.rockFillArea);
    if (p.kind === 'pebbles') round = [...q.light, ...q.dark];
  } else {
    const lined = p.readAs === 'veins' || p.readAs === 'cells';
    const grows = surfaceGrows(p);
    const got = lined
      ? readSurface(p, b, ctx.imageSampler, { kind: 'stone', gap: 0.5, minSize: 2.5, cells: p.readAs === 'cells' || p.rockFill !== 'none', progress: ctx.progress })
      : readBands(p, b, ctx.imageSampler, { share: grows ? p.photoPct / 100 : null, kind: 'stone', method: p.readAs, flowMm: p.flowMm, progress: ctx.progress });
    info = got.info;
    lists = p.readAs === 'cells' ? [got.cells, [], []] : [[...got.rims, ...got.main], got.side, got.fine];
    regions = p.fiction === 'split' ? [] : lined ? got.cells.map((r) => [r]) : got.rings;
    if (p.readAs === 'cells') round = regions;
    if (grows) {
      const size = p.sizeFromPhoto ? (got.size ?? got.gap ?? usualGap(got)) : null;
      const joined = joinSurface(p, b, got, lists, (box) => {
        const q = make(p, box, size);
        return [q.main, q.veins, q.fine].flat().flatMap((pl) => clipPolyline(pl, box));
      });
      ({ lists, fiction } = joined);
    }
  }
  const fills = [];
  if (p.rockFill !== 'none' && fillable(p)) {
    const sp = p.rockFillSpacingMm;
    for (const rings of regions) own.fill({
      to: fills, layer: p.partLayers ? 3 : 0, name: p.partLayers ? 'Fyll' : 'Lag og korn', color: p.partLayers ? '#9a8f80' : undefined, rings, pattern: p.rockFill, spacing: sp, angle: (p.rockFillAngleDeg * Math.PI) / 180,
      draw: () => (p.rockFill === 'grain' ? longGrain(rings, { spacing: sp, angle: (p.rockFillAngleDeg * Math.PI) / 180, noise: createNoise(seed) }) : fillRings(rings, { pattern: p.rockFill, spacingMm: sp, angleDeg: p.rockFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.rockFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed))),
    });
  }
  const layers = [
    { layerIndex: 0, name: 'Lag og korn', polylines: clip(lists[0]), ...(info && { photo: info }) },
    { layerIndex: 1, name: photo(p) ? 'Svakere linjer' : 'Årer og krystaller', color: '#8a5a44', polylines: clip(lists[1]) },
    { layerIndex: 2, name: 'Fine detaljer', color: '#6f7d88', polylines: clip(lists[2]) },
    { layerIndex: 3, name: 'Fyll', color: '#9a8f80', polylines: clip(fills) },
    { layerIndex: 4, name: 'Fiktiv del', color: '#1f6f8b', polylines: clip(fiction) },
    ...shadeLayer(p, () => relief(round.map((rings) => ({ rings }))), { layerIndex: 5, seed, clip }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
