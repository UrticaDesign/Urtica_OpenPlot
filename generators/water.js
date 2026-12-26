// generators/water.js
// Vann: ringer etter dråper, krusninger i vind, speiling i urolig vann og lyset på bunnen, tegnet eller lest fra et foto.

import { clipPolyline } from '../core/clipper.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { longGrain } from '../core/longGrain.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { readBands } from '../core/photoBands.js';
import { joinSurface, readSurface, surfaceGrows, usualGap } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { caustics, drops, reflection, ripples } from '../core/water.js';
import { divide } from '../core/woodFiction.js';
import { lightFields } from '../core/light.js';
import { fieldRelief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const shaped = (p) => drawn(p) || surfaceGrows(p); // det tegnes et mønster
const is = (...kinds) => (p) => shaped(p) && kinds.includes(p.kind);
const own = (kind) => (p) => is(kind)(p) && !(photo(p) && p.sizeFromPhoto);
const fillable = (p) => !(photo(p) && p.readAs === 'flow');

export const meta = {
  id: 'water',
  name: 'Vann og ringer',
  category: 'Natur og kultur',
  seedless: true, // «Variant av vannet» bestemmer i stedet
  usesImage: photo,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Regn på vannet', params: {} },
    { name: 'Én stein i stille vann', params: { dropCount: 1, detail: '2' } },
    { name: 'Vind over vannet', params: { kind: 'wind' } },
    { name: 'Trær som speiler seg', params: { kind: 'mirror' } },
    { name: 'Sol på vannet', params: { kind: 'mirror', mirrored: 'sun' } },
    { name: 'Lys på bunnen', params: { kind: 'light' } },
    { name: 'Eget foto av vann', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Mønsteret kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'kind', label: 'Vannet viser', type: 'select', options: ['drops', 'wind', 'mirror', 'light'], labels: { drops: 'Ringer etter dråper', wind: 'Krusninger i vind', mirror: 'Speiling i urolig vann', light: 'Lysmønster på bunnen' }, default: 'drops', showIf: shaped, help: 'Størrelser og antall er anslag, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare de største linjene', 2: 'Nivå 2: alle hovedlinjene', 3: 'Nivå 3: også svakere linjer', 4: 'Nivå 4: også de fineste linjene' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store ark.',
    },
    { key: 'sizeFromPhoto', label: 'Samme størrelse på mønsteret som i fotoet', type: 'checkbox', default: true, showIf: (p) => surfaceGrows(p) && p.kind !== 'mirror' },
    { key: 'dropCount', label: 'Antall dråper', type: 'range', min: 1, max: 60, step: 1, default: 6, showIf: is('drops') },
    { key: 'ringMm', label: 'Avstand mellom ringene (mm)', type: 'range', min: 3, max: 30, step: 0.5, default: 7, showIf: own('drops') },
    { key: 'waveMm', label: 'Lengde på bølgene (mm)', type: 'range', min: 4, max: 80, step: 0.5, default: 14, showIf: own('wind') },
    { key: 'windDeg', label: 'Vinden blåser mot (°)', type: 'range', min: -90, max: 90, step: 1, default: 80, showIf: is('wind') },
    { key: 'mirrored', label: 'Dette speiler seg', type: 'select', options: ['trees', 'sun', 'hills'], labels: { trees: 'Trestammer', sun: 'Sol eller måne', hills: 'Åser' }, default: 'trees', showIf: is('mirror') },
    { key: 'roughPct', label: 'Uro i vannet (%)', type: 'range', min: 0, max: 100, step: 1, default: 28, showIf: is('mirror') },
    { key: 'lightMm', label: 'Størrelse på lysmaskene (mm)', type: 'range', min: 8, max: 120, step: 1, default: 28, showIf: own('light') },
    { key: 'depthPct', label: 'Dybde på vannet (%)', type: 'range', min: 20, max: 300, step: 5, default: 100, showIf: is('light'), help: 'På grunt vann er lyslinjene korte. Dypere nede krysser strålene hverandre, og linjene deler seg i par.' },
    { key: 'waterVariation', label: 'Variant av vannet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: shaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped, help: 'Ringene blir til blomster, og bølgene løser seg opp i virvler.' },

    { type: 'heading', label: 'Form på bølgene' },
    { key: 'calmPct', label: 'Runde ringer (%)', type: 'range', min: 0, max: 100, step: 1, default: 60, showIf: is('drops') },
    { key: 'shore', label: 'Ringene kommer tilbake fra land', type: 'checkbox', default: false, showIf: is('drops'), help: 'Bølgene kastes tilbake fra venstre og nedre kant.' },
    { key: 'spreadPct', label: 'Bølger fra flere kanter (%)', type: 'range', min: 0, max: 100, step: 1, default: 30, showIf: is('wind') },
    { key: 'mirrorWavePct', label: 'Størrelse på bølgene i speilingen (%)', type: 'range', min: 30, max: 300, step: 5, default: 100, showIf: is('mirror') },

    { type: 'heading', label: 'Lese vannet i fotoet' },
    { key: 'readAs', label: 'Tegn det som er lest, som', type: 'select', options: ['bands', 'flow', 'veins'], labels: { bands: 'Grensene mellom lyst og mørkt', flow: 'Strømlinjer langs bølgene', veins: 'Lyse eller mørke linjer, som enkle streker' }, default: 'bands', showIf: photo },
    { key: 'flowMm', label: 'Avstand mellom strømlinjene (mm)', type: 'range', min: 0.8, max: 12, step: 0.1, default: 3, showIf: (p) => photo(p) && p.readAs === 'flow' },
    { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2.5, showIf: photo },
    { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 2, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'grow', 'split'], labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: mønsteret fortsetter utenfor fotoet', split: 'Fiktiv del: foto og fantasi på hver sin side' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 65, showIf: surfaceGrows },

    ...lightFields((p) => drawn(p) && (p.kind === 'drops' || p.kind === 'wind')),

    { type: 'heading', label: 'Fyll' },
    { key: 'waterFill', label: 'Fyll', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', showIf: fillable },
    { key: 'waterFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 1, showIf: (p) => fillable(p) && p.waterFill !== 'none' },
    { key: 'waterFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: (p) => fillable(p) && p.waterFill !== 'none' },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

const rad = Math.PI / 180;

/** size: avstanden mellom linjene i et foto (mm), eller null. */
function make(p, b, size) {
  const seed = Math.round(p.waterVariation) * 41;
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const o = { level: Number(p.detail), fantasy: p.fantasy / 100, rng, noise };
  const big = o.level === 1 ? 1.5 : 1;
  const pick = (v, k, lo) => Math.max(lo, size === null ? v : size * k) * big;
  if (p.kind === 'wind') return ripples(b, { ...o, wave: pick(p.waveMm, 2, 4), angle: p.windDeg * rad, spread: 0.1 + p.spreadPct / 100 });
  if (p.kind === 'mirror') return reflection(b, { ...o, what: p.mirrored, wave: 14 * (p.mirrorWavePct / 100) * big, rough: p.roughPct / 100 });
  if (p.kind === 'light') return caustics(b, { ...o, wave: pick(p.lightMm, 1.5, 8), depth: p.depthPct / 100, angle: 0, spread: 1 });
  return drops(b, { ...o, count: Math.round(p.dropCount), wave: pick(p.ringMm, 2, 3), calm: p.calmPct / 100, mirror: p.shore });
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const seed = Math.round(p.waterVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  const clip = (list) => (list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  let lists;
  let regions;
  let waves = null; // høyden på vannet, til skyggen
  let fiction = [];
  let info;
  if (drawn(p)) {
    const q = make(p, b, null);
    lists = [q.main, q.second, q.fine];
    regions = q.rings;
    waves = q.height;
  } else {
    const lined = p.readAs === 'veins' || p.readAs === 'cells';
    const grows = surfaceGrows(p);
    const got = lined
      ? readSurface(p, b, ctx.imageSampler, { kind: 'water', gap: 0.5, minSize: 2.5, cells: p.readAs === 'cells' || p.waterFill !== 'none', progress: ctx.progress })
      : readBands(p, b, ctx.imageSampler, { share: grows ? p.photoPct / 100 : null, kind: 'water', method: p.readAs, flowMm: p.flowMm, progress: ctx.progress });
    info = got.info;
    lists = p.readAs === 'cells' ? [got.cells, [], []] : [[...got.rims, ...got.main], got.side, got.fine];
    regions = p.fiction === 'split' ? [] : lined ? got.cells.map((r) => [r]) : got.rings;
    if (grows) {
      const size = p.sizeFromPhoto ? (got.size ?? got.gap ?? usualGap(got)) : null;
      const joined = joinSurface(p, b, got, lists, (box) => {
        const q = make(p, box, size);
        return [q.main, q.second, q.fine].flat().flatMap((pl) => clipPolyline(pl, box));
      });
      ({ lists, fiction } = joined);
    }
  }
  const fills = [];
  if (p.waterFill !== 'none' && fillable(p)) {
    const sp = p.waterFillSpacingMm;
    for (const rings of regions) own.fill({
      to: fills, layer: p.partLayers ? 3 : 0, name: p.partLayers ? 'Fyll' : 'Bølger', color: p.partLayers ? '#6fa3bd' : undefined, rings, pattern: p.waterFill, spacing: sp, angle: (p.waterFillAngleDeg * Math.PI) / 180,
      draw: () => (p.waterFill === 'grain' ? longGrain(rings, { spacing: sp, angle: (p.waterFillAngleDeg * Math.PI) / 180, noise: createNoise(seed) }) : fillRings(rings, { pattern: p.waterFill, spacingMm: sp, angleDeg: p.waterFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.waterFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed))),
    });
  }
  const layers = [
    { layerIndex: 0, name: 'Bølger', color: '#1d4e6b', polylines: clip(lists[0]), ...(info && { photo: info }) },
    { layerIndex: 1, name: 'Svakere linjer', color: '#3f86ad', polylines: clip(lists[1]) },
    { layerIndex: 2, name: 'Fine detaljer', color: '#8fb4c6', polylines: clip(lists[2]) },
    { layerIndex: 3, name: 'Fyll', color: '#6fa3bd', polylines: clip(fills) },
    { layerIndex: 4, name: 'Fiktiv del', color: '#1f6f8b', polylines: clip(fiction) },
    ...shadeLayer(p, () => (waves ? fieldRelief(waves.grid, waves.amount) : []), { layerIndex: 5, seed, clip }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
