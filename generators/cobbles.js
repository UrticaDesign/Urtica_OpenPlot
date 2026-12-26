// generators/cobbles.js
// Brostein: buer, rader, fiskebein, vifter, ringer og kuppelstein, eller fuger lest fra et foto. Hver stein er et
// lukket felt som kan fylles, og mønsteret kan løse seg opp mot den ene siden.

import { LAYINGS, layStones, toSheet } from '../core/cobbles.js';
import { area, centroid, closed, inset } from '../core/convex.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { joinSurface, readSurface, surfaceGrows } from '../core/photoSurface.js';
import { resample, simplify } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { roundRing } from '../core/shapes.js';
import { divide } from '../core/woodFiction.js';
import { isLit, lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const shaped = (p) => drawn(p) || surfaceGrows(p); // det tegnes et mønster
const LABELS = { arches: 'Buer i striper (smågatestein)', rows: 'Rette rader i forband', diagonal: 'Skrå rader (45°)', herringbone: 'Fiskebein', fans: 'Vifter', rings: 'Ringer fra midten', boulders: 'Kuppelstein (rund naturstein)' };

export const meta = {
  id: 'cobbles',
  name: 'Brostein',
  category: 'Natur og kultur',
  maxLayers: 7, // også «Lys og skygge»
  seedless: true, // «Variant av steinene» bestemmer i stedet
  usesImage: photo,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Buer', params: {} },
    { name: 'Gammel gate med kuppelstein', params: { laying: 'boulders', stoneMm: 13, detail: '2', shade: 'form' } },
    { name: 'Vifter', params: { laying: 'fans', stoneMm: 6 } },
    { name: 'Fiskebein med fyll', params: { laying: 'herringbone', stoneMm: 9, detail: '2', stoneFill: 'parallel' } },
    { name: 'Torg med ringer', params: { laying: 'rings', stoneMm: 8 } },
    { name: 'Steiner som løser seg opp', params: { stoneMm: 9, fantasy: 100, detail: '2' } },
    { name: 'Eget foto av brostein', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Steinene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut etter leggemønster', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'laying', label: 'Leggemønster', type: 'select', options: LAYINGS, labels: LABELS, default: 'arches', showIf: shaped },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: kantete steiner', 2: 'Nivå 2: slitte og runde kanter', 3: 'Nivå 3: også skygge på hver stein', 4: 'Nivå 4: også prikker som i granitt' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store ark.',
    },
    { key: 'stoneMm', label: 'Bredde på steinene (mm)', type: 'range', min: 3, max: 60, step: 0.5, default: 7, showIf: (p) => shaped(p) && !(photo(p) && p.sizeFromPhoto) },
    { key: 'sizeFromPhoto', label: 'Samme størrelse på steinene som i fotoet', type: 'checkbox', default: true, showIf: surfaceGrows },
    { key: 'stoneVariation', label: 'Variant av steinene', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: shaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped, help: 'Steinene løsner, dreier og krymper mot toppen av arket.' },

    { type: 'heading', label: 'Steiner og fuger' },
    { key: 'jointMm', label: 'Bredde på fugene (mm)', type: 'range', min: 0.2, max: 8, step: 0.1, default: 0.9, showIf: shaped },
    { key: 'roundPct', label: 'Slitte hjørner (%)', type: 'range', min: 0, max: 100, step: 5, default: 45, showIf: (p) => shaped(p) && Number(p.detail) > 1 },
    { key: 'unevenPct', label: 'Ujevne steiner (%)', type: 'range', min: 0, max: 200, step: 5, default: 70, showIf: shaped },
    { key: 'bandStones', label: 'Bredde på stripene eller viftene (antall steiner)', type: 'range', min: 5, max: 30, step: 1, default: 12, showIf: (p) => shaped(p) && ['arches', 'fans'].includes(p.laying), help: 'Striper med buer er ofte 120–160 cm brede, og en smågatestein er rundt 10 cm.' },
    { key: 'longPct', label: 'Lengde på steinene (% av bredden)', type: 'range', min: 100, max: 300, step: 5, default: 150, showIf: (p) => shaped(p) && ['rows', 'diagonal'].includes(p.laying) },
    { key: 'wholeStones', label: 'Bare hele steiner', type: 'checkbox', default: false, showIf: shaped, help: 'Steiner som når kanten av tegningen, tas bort.' },
    { key: 'grassPct', label: 'Gress i fugene (%)', type: 'range', min: 0, max: 100, step: 5, default: 0, showIf: shaped },

    { type: 'heading', label: 'Lese steinene i fotoet' },
    { key: 'cellsFromPhoto', label: 'Tegn det som er lest, som', type: 'select', options: ['lines', 'cells'], labels: { lines: 'Fugene, som enkle streker', cells: 'Steinene, som lukkede former' }, default: 'lines', showIf: photo },
    { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2.5, showIf: photo },
    { key: 'tone', label: 'Linjene er', type: 'select', options: ['auto', 'light', 'dark'], labels: { auto: 'Finn det ut av bildet', light: 'Lysere enn resten', dark: 'Mørkere enn resten' }, default: 'auto', showIf: photo },
    { key: 'area', label: 'Bildet viser', type: 'select', options: ['auto', 'subject', 'whole'], labels: { auto: 'Finn det ut av bildet', subject: 'Hele motivet mot en bakgrunn', whole: 'Et nærbilde uten bakgrunn' }, default: 'whole', showIf: photo },
    { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 2, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'grow', 'split'], labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: mønsteret fortsetter utenfor fotoet', split: 'Fiktiv del: foto og fantasi på hver sin side' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 65, showIf: surfaceGrows },

    ...lightFields(),

    { type: 'heading', label: 'Fyll' },
    { key: 'stoneFill', label: 'Fyll i steinene', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none' },
    { key: 'stoneFillArea', label: 'Hva fylles', type: 'select', options: ['rows', 'some', 'all'], labels: { rows: 'Annenhver rad', some: 'Noen tilfeldige steiner', all: 'Alle steinene' }, default: 'rows', showIf: { stoneFill: '!none' } },
    { key: 'stoneFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 0.9, showIf: { stoneFill: '!none' } },
    { key: 'stoneFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { stoneFill: '!none' } },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Steinene i rammen b: { main, shade, dots, grass, rings: [{ ring, row }] } */
function pave(p, b, size) {
  const seed = Math.round(p.stoneVariation) * 89;
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const level = Number(p.detail);
  const f = p.fantasy / 100;
  const round = level === 1 ? 0 : (p.laying === 'boulders' ? 0.35 + p.roundPct / 155 : p.roundPct / 100) * size * 0.5;
  const out = { main: [], shade: [], dots: [], grass: [], rings: [] };
  for (const { poly, row, at } of layStones(b, { laying: p.laying, size, long: p.longPct / 100, band: p.bandStones, uneven: p.unevenPct / 100, rng })) {
    let q = toSheet(poly, b);
    if (q.length < 3 || (p.wholeStones && poly.some(([x, y]) => x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h))) continue;
    q = inset(q, p.jointMm / 2);
    if (q.length < 3 || Math.abs(area(q)) < size * size * 0.09) continue;
    // Øverst på arket er fantasien sterkest
    const loose = f * Math.max(0, Math.min(1, 1.15 - ((at[1] - b.y) / b.h) * 1.5 + 0.25 * noise.simplex2(at[0] / 60, at[1] / 60)));
    const small = 1 - loose * 0.62;
    const turn = loose * rng.range(-1.6, 1.6);
    const push = [loose * rng.range(-0.35, 0.35) * size, loose * rng.range(-0.4, 0.25) * size];
    const [mx, my] = centroid(q);
    const move = ([x, y]) => [mx + push[0] + ((x - mx) * Math.cos(turn) - (y - my) * Math.sin(turn)) * small, my + push[1] + ((x - mx) * Math.sin(turn) + (y - my) * Math.cos(turn)) * small];
    const shape = (poly2, r) => {
      const ring = closed(roundRing(poly2, r, { minTurnDeg: 12 }));
      if (level === 1) return ring.map(move);
      const amp = size * 0.022 * (p.unevenPct / 100);
      const pl = resample(ring, Math.max(0.4, size * 0.06)).map(([x, y]) => move([x + amp * noise.simplex2(x / size / 0.35, y / size / 0.35), y + amp * noise.simplex2(y / size / 0.35 + 40, x / size / 0.35)]));
      pl[pl.length - 1] = [...pl[0]];
      return simplify(pl, 0.015);
    };
    const ring = shape(q, round);
    if (ring.length < 4) continue;
    out.main.push(ring);
    out.rings.push({ ring, row });
    // Med egen lyskilde (core/shade.js) trengs ikke denne faste skyggen
    if (level > 2 && !isLit(p)) for (let k = 1; k <= (level > 3 ? 2 : 1); k++) {
      // Skyggen ligger nederst til høyre på hver stein
      const low = inset(q, size * 0.09 * k);
      if (low.length < 3) break;
      const [cx, cy] = centroid(low);
      const line = resample(closed(roundRing(low, round * 0.9, { minTurnDeg: 12 })), Math.max(0.3, size * 0.05));
      const dark = line.map(([x, y]) => ((x - cx) * 0.55 + (y - cy) * 0.83) / (Math.hypot(x - cx, y - cy) || 1) > 0.42 + k * 0.14);
      let run = [];
      const start = Math.max(0, dark.indexOf(false));
      for (let i = 0; i <= line.length; i++) {
        const j = (start + i) % line.length;
        if (dark[j] && i < line.length) run.push(move(line[j]));
        else {
          if (run.length > 2) out.shade.push(simplify(run, 0.015));
          run = [];
        }
      }
    }
    if (level > 3) for (let k = 0; k < 5; k++) {
      const v = q[rng.int(0, q.length - 1)];
      const t = rng.range(0, 0.6);
      const [x, y, a] = [mx + (v[0] - mx) * t, my + (v[1] - my) * t, rng.range(0, 3.1)];
      out.dots.push([[x, y], [x + Math.cos(a) * 0.45, y + Math.sin(a) * 0.45]].map(move));
    }
    if (p.grassPct > 0 && rng.random() < p.grassPct / 100) {
      const i = rng.int(0, poly.length - 1);
      const [x, y] = poly[i];
      if (x > b.x + 1 && x < b.x + b.w - 1 && y > b.y + size * 0.6 && y < b.y + b.h) for (let k = -1; k <= 1; k++) {
        const l = size * rng.range(0.22, 0.45);
        out.grass.push(Array.from({ length: 6 }, (_, j) => [x + k * 0.35 + (k * 0.5 + rng.range(-0.06, 0.06)) * l * (j / 5) ** 2, y - l * (j / 5)]));
      }
    }
  }
  return out;
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const seed = Math.round(p.stoneVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  const clip = (list) => (list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  let part;
  let fiction = [];
  let info;
  if (drawn(p)) part = pave(p, b, p.stoneMm);
  else {
    const asCells = p.cellsFromPhoto === 'cells';
    const got = readSurface(p, b, ctx.imageSampler, { kind: 'cobbles', gap: p.jointMm, minSize: 2, cells: asCells || isLit(p) || p.stoneFill !== 'none', progress: ctx.progress });
    info = got.info;
    const lists = asCells ? [got.cells, [], []] : [[...got.rims, ...got.main], got.side, got.fine];
    const all = (box) => {
      const q = pave(p, box, p.sizeFromPhoto && got.size ? Math.max(3, got.size) : p.stoneMm);
      return [...q.main, ...q.shade, ...q.dots, ...q.grass];
    };
    const joined = surfaceGrows(p) ? joinSurface(p, b, got, lists, all) : { lists, fiction: [] };
    part = { main: joined.lists[0], shade: joined.lists[1], dots: joined.lists[2], grass: [], rings: p.fiction === 'split' ? [] : got.cells.map((ring, row) => ({ ring, row })) };
    fiction = joined.fiction;
  }
  const fills = [];
  if (p.stoneFill !== 'none') {
    const sp = p.stoneFillSpacingMm;
    const pick = createRng(seed + 700);
    for (const { ring, row } of part.rings) if (p.stoneFillArea === 'all' || (p.stoneFillArea === 'some' ? pick.random() < 0.35 : row % 2 === 0)) own.fill({
      to: fills, layer: p.partLayers ? 3 : 0, name: p.partLayers ? 'Fyll' : 'Steiner', color: p.partLayers ? '#9a8f80' : undefined, rings: [ring], pattern: p.stoneFill, spacing: sp, angle: (p.stoneFillAngleDeg * Math.PI) / 180,
      draw: () => fillRings([ring], { pattern: p.stoneFill, spacingMm: sp, angleDeg: p.stoneFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.stoneFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)),
    });
  }
  const layers = [
    { layerIndex: 0, name: 'Steiner', polylines: clip(part.main), ...(info && { photo: info }) },
    { layerIndex: 1, name: photo(p) ? 'Svakere fuger' : 'Skygge', color: '#6b6258', polylines: clip(part.shade) },
    { layerIndex: 2, name: photo(p) ? 'Fine detaljer' : 'Prikker', color: '#9a8f80', polylines: clip(part.dots) },
    { layerIndex: 3, name: 'Fyll', color: '#9a8f80', polylines: clip(fills) },
    { layerIndex: 4, name: 'Gress', color: '#4f7a3a', polylines: clip(part.grass) },
    { layerIndex: 5, name: 'Fiktiv del', color: '#1f6f8b', polylines: clip(fiction) },
    ...shadeLayer(p, () => relief(part.rings.map(({ ring }) => ({ rings: [ring] })), { round: p.laying === 'boulders' ? Infinity : p.stoneMm * 0.42 }), { layerIndex: 6, seed, clip }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
