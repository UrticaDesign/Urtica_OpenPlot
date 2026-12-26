// generators/bulbCut.js
// Løk og kål i snitt: tegnet lag for lag, eller lest fra et foto av et ferskt snitt. Folder, vekstpunkter og
// avstand kan endres, og omriss, blader, stamme og fine deler får hvert sitt lag.

import { bulbCut, CUTS } from '../core/bulbCut.js';
import { echoRings } from '../core/echoRings.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { awayFrom, dropEchoes, keepApart } from '../core/fold.js';
import { gridSpots } from '../core/gridSpots.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { readLines } from '../core/photoLines.js';
import { cellAt } from '../core/photoPlace.js';
import { createRng } from '../core/prng.js';
import { fitTo, sides, subjectBox } from '../core/splitPhoto.js';
import { divide } from '../core/woodFiction.js';
import { lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const grows = (p) => photo(p) && (p.fiction ?? 'none') !== 'none';
const splits = (p) => photo(p) && p.fiction === 'split';
const shaped = (p) => drawn(p) || splits(p); // det tegnes et snitt
const LABELS = { cabbage: 'Rødkål, delt på langs', cabbageCross: 'Rødkål, delt på tvers', onion: 'Løk, delt på tvers', onionLong: 'Løk, delt på langs', leek: 'Purre, delt på tvers', mixed: 'Ulike snitt på samme ark' };

export const meta = {
  id: 'bulbCut',
  name: 'Løk og kål i snitt',
  category: 'Natur og kultur',
  maxLayers: 7, // også «Lys og skygge»
  seedless: true, // «Variant av snittet» bestemmer i stedet
  usesImage: photo,
  wholeSheet: grows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Rødkål', params: {} },
    { name: 'Løkringer', params: { kind: 'onion' } },
    { name: 'Løk med røtter', params: { kind: 'onionLong' } },
    { name: 'Løk i skrått lys', params: { kind: 'onion', detail: '2', shade: 'form' } },
    { name: 'Ni ulike snitt', params: { kind: 'mixed', count: 9, detail: '2' } },
    { name: 'Virvlende løk', params: { kind: 'onion', centers: 3, fantasy: 70 } },
    { name: 'Eget foto av et snitt', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Snittet kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut lag for lag', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'kind', label: 'Snitt', type: 'select', options: [...Object.keys(CUTS), 'mixed'], labels: LABELS, default: 'cabbage', onPick: { mixed: { count: { min: 9 } } }, showIf: shaped, help: 'Antall lag og folder er anslag, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: få og enkle lag', 2: 'Nivå 2: alle lagene, én strek hver', 3: 'Nivå 3: lagene får tykkelse', 4: 'Nivå 4: også årer og ledningsstrenger' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store ark.',
    },
    { key: 'count', label: 'Antall snitt', type: 'range', min: 1, max: 20, step: 1, default: 1, showIf: drawn },
    { key: 'cutVariation', label: 'Variant av snittet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: shaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped, help: 'Lagene folder og vrir seg mer enn i naturen.' },

    { type: 'heading', label: 'Lag og folder' },
    { key: 'layersPct', label: 'Antall lag (% av det vanlige)', type: 'range', min: 30, max: 250, step: 5, default: 100, showIf: shaped },
    { key: 'foldPct', label: 'Folder (%)', type: 'range', min: 0, max: 250, step: 5, default: 100, showIf: shaped },
    { key: 'foldMm', label: 'Bredde på foldene (mm)', type: 'range', min: 0, max: 80, step: 1, default: 0, showIf: shaped, help: '0 velger bredden etter størrelsen på snittet.' },
    { key: 'centers', label: 'Vekstpunkter i løken', type: 'range', min: 1, max: 5, step: 1, default: 1, showIf: (p) => shaped(p) && ['onion', 'leek', 'mixed'].includes(p.kind), help: 'En løk kan ha flere skudd, med ringer rundt hvert.' },
    { key: 'thickPct', label: 'Tykkelse på lagene (%)', type: 'range', min: 20, max: 200, step: 5, default: 100, showIf: (p) => shaped(p) && Number(p.detail) > 2 },
    { key: 'minGapMm', label: 'Minste avstand mellom linjene (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0.25, showIf: shaped, help: 'Linjer som kommer nærmere hverandre enn dette, brytes, så pennen ikke tegner oppå seg selv.' },
    { key: 'airPct', label: 'Luft mellom snittene (%)', type: 'range', min: 0, max: 60, step: 1, default: 8, showIf: (p) => drawn(p) && p.count > 1 },

    { type: 'heading', label: 'Lese snittet i fotoet' },
    { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2, showIf: photo },
    { key: 'tone', label: 'Linjene er', type: 'select', options: ['auto', 'light', 'dark'], labels: { auto: 'Finn det ut av bildet', light: 'Lysere enn resten', dark: 'Mørkere enn resten' }, default: 'auto', showIf: photo },
    { key: 'area', label: 'Bildet viser', type: 'select', options: ['auto', 'subject', 'whole'], labels: { auto: 'Finn det ut av bildet', subject: 'Hele motivet mot en bakgrunn', whole: 'Et nærbilde uten bakgrunn' }, default: 'auto', showIf: photo },
    { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 1.5, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'echo', 'split'], labels: { none: 'Kun bilde: bare det fotoet viser', echo: 'Fiktiv del: nye lag vokser utenpå', split: 'Fiktiv del: foto og fantasi på hver sin side' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 75, showIf: grows },
    { key: 'echoMm', label: 'Avstand mellom lagene (mm)', type: 'range', min: 0.8, max: 20, step: 0.1, default: 3, showIf: (p) => photo(p) && p.fiction === 'echo' },
    { key: 'echoCount', label: 'Antall nye lag', type: 'range', min: 1, max: 80, step: 1, default: 12, showIf: (p) => photo(p) && p.fiction === 'echo' },

    ...lightFields(),

    { type: 'heading', label: 'Fyll' },
    { key: 'cutFill', label: 'Fyll i lagene', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none' },
    { key: 'cutFillArea', label: 'Hva fylles', type: 'select', options: ['all', 'second'], labels: { all: 'Alle lagene', second: 'Annethvert lag' }, default: 'second', showIf: (p) => drawn(p) && p.cutFill !== 'none' },
    { key: 'cutFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 0.9, showIf: { cutFill: '!none' } },
    { key: 'cutFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { cutFill: '!none' } },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Omrisset av alle linjene, sett fra midten. */
function around(lines, [x, y]) {
  const n = 180;
  const far = new Float32Array(n);
  for (const pl of lines) for (const q of pl) {
    const k = Math.floor((Math.atan2(q[1] - y, q[0] - x) / (2 * Math.PI) + 1) * n) % n;
    far[k] = Math.max(far[k], Math.hypot(q[0] - x, q[1] - y));
  }
  const near = (k) => [-2, -1, 0, 1, 2].map((d) => far[(k + d + n) % n]).sort((a, b) => a - b)[2];
  return Array.from(far, (_, k) => [x + Math.cos(((k + 0.5) / n) * 2 * Math.PI) * near(k), y + Math.sin(((k + 0.5) / n) * 2 * Math.PI) * near(k)]);
}

/** Ett snitt, tilpasset ruten. */
function oneCut(p, kind, { x, y, w, h }, i) {
  const fantasy = p.fantasy / 100;
  const seed = Math.round(p.cutVariation) * 131 + i * 17;
  const tall = kind === 'onionLong' ? 1.82 : 1; // med røtter og hals
  const radius = Math.min(w / 2.12, h / 2.12 / tall);
  const cut = bulbCut({
    kind, center: [x, y - (kind === 'onionLong' ? radius * 0.16 : 0)], radius, level: Number(p.detail), layers: p.layersPct / 100, foldMm: p.foldMm, centers: p.centers, thick: p.thickPct / 100,
    folds: (p.foldPct / 100) * (1 + fantasy * (kind.startsWith('cabbage') ? 0.8 : 9)), twist: fantasy * 3.5, rng: createRng(seed), noise: createNoise(seed),
  });
  const [rim, core, lines, fine] = keepApart([cut.rim, cut.core, cut.lines, cut.fine], p.minGapMm, Math.max(0.8, radius * 0.035));
  return { rim, core, lines, fine, bands: cut.bands,
    // Til skyggen: løkskjellene er brede nok til å bue hver for seg, mens kålbladene er furer i ett snitt
    plates: kind.startsWith('cabbage') ? [{ rings: [around([...rim, ...lines], [x, y])], furrows: [...lines, ...rim] }, ...cut.core.map((q) => ({ rings: [q] }))] : cut.bands.map((rings) => ({ rings })) };
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const seed = Math.round(p.cutVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  const clip = (list) => (list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  const all = Object.keys(CUTS);
  const kindAt = (i) => (p.kind === 'mixed' ? all[(i + seed - 1) % all.length] : p.kind);
  let part = { rim: [], core: [], lines: [], fine: [] };
  let bands = [];
  let plates = [];
  let fiction = [];
  let info;
  if (drawn(p)) {
    const n = Math.round(p.count);
    gridSpots(b, n, p.kind === 'onionLong' ? 1.82 : 1, n > 1 ? 1 - p.airPct / 100 : 1).forEach((q, i) => {
      const one = oneCut(p, kindAt(i), q, i);
      for (const k of Object.keys(part)) part[k].push(...one[k]);
      bands.push(one.bands);
      plates.push(one.plates);
      ctx.progress?.((i + 1) / n);
    });
  } else {
    const got = readLines(p, b, ctx.imageSampler, { share: grows(p) ? p.photoPct / 100 : null, kind: 'cut', solid: true, progress: ctx.progress });
    info = got.info;
    // Den mørke kanten er allerede tegnet som omriss
    if (got.rims.length) for (const k of ['main', 'side', 'fine']) got[k] = awayFrom(got[k], got.rims, got.place.perPx * 9);
    got.fine = dropEchoes(got.fine, [...got.main, ...got.side], got.place.perPx * 9);
    part = { rim: got.rims, core: [], lines: [...got.main, ...got.side], fine: got.fine };
    bands = got.rims.length ? [[got.rims]] : [];
    plates = got.rims.length ? [[{ rings: got.rims, furrows: [...got.main, ...got.side] }]] : [];
    if (p.fiction === 'echo') {
      fiction = echoRings(b, (x, y) => {
        const i = cellAt(got.place, got.W, got.H, x, y);
        return i >= 0 && got.mask[i] === 1;
      }, { gap: p.echoMm, count: Math.round(p.echoCount) });
    } else if (p.fiction === 'split') {
      // Venstre side er fotoet, høyre side et tegnet snitt i samme størrelse
      const to = subjectBox(got);
      const mid = (to[0] + to[2]) / 2;
      const made = oneCut(p, kindAt(0), { x: mid, y: (to[1] + to[3]) / 2, w: to[2] - to[0], h: to[3] - to[1] }, 0);
      const fit = fitTo(subjectBox({ rims: [...made.rim, ...made.lines] }), to);
      for (const k of ['rim', 'lines', 'fine']) part[k] = sides(part[k], mid).left;
      fiction = sides([...made.rim, ...made.core, ...made.lines, ...made.fine].map((pl) => pl.map(fit)), mid).right;
      bands = [];
      plates = [];
    }
  }
  const fills = [];
  if (p.cutFill !== 'none') {
    const sp = p.cutFillSpacingMm;
    for (const list of bands) for (const rings of list.filter((_, i) => photo(p) || p.cutFillArea === 'all' || i % 2 === 1)) own.fill({
      to: fills, layer: p.partLayers ? 4 : 0, name: p.partLayers ? 'Fyll' : 'Omriss', color: p.partLayers ? '#b48ab8' : undefined, rings, pattern: p.cutFill, spacing: sp, angle: (p.cutFillAngleDeg * Math.PI) / 180,
      draw: () => fillRings(rings, { pattern: p.cutFill, spacingMm: sp, angleDeg: p.cutFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.cutFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)),
    });
  }
  const layers = [
    { layerIndex: 0, name: 'Omriss', polylines: clip(part.rim), ...(info && { photo: info }) },
    { layerIndex: 1, name: 'Blader og ringer', color: '#7a2f7f', polylines: clip(part.lines) },
    { layerIndex: 2, name: 'Stamme og bunn', color: '#4f7a3a', polylines: clip(part.core) },
    { layerIndex: 3, name: 'Årer og røtter', color: '#a07a9c', polylines: clip(part.fine) },
    { layerIndex: 4, name: 'Fyll', color: '#b48ab8', polylines: clip(fills) },
    { layerIndex: 5, name: 'Fiktiv del', color: '#1f6f8b', polylines: clip(fiction) },
    ...shadeLayer(p, () => plates.flatMap((list) => relief(list)), { layerIndex: 6, seed, clip }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
