// generators/cracks.js
// Sprekker i tørr leire, sprekker i is og rim på et vindu: tegnet etter hvordan sprekkene oppstår, eller lest fra
// et foto. Flakene er lukkede felt som kan fylles.

import { closed, inset } from '../core/convex.js';
import { blindCracks, crackCenter, frame, frost, iceCracks, insetEach, pointCells, roughen, splitCells, tileCells } from '../core/crackNet.js';
import { centroid } from '../core/convex.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { joinSurface, readSurface, surfaceGrows } from '../core/photoSurface.js';
import { resample, simplify } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { roundRing } from '../core/shapes.js';
import { tileNoise } from '../core/tiles.js';
import { lens, ribbon } from '../core/woodDetails.js';
import { divide } from '../core/woodFiction.js';
import { isLit, lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const TAU = Math.PI * 2;
const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const shaped = (p) => drawn(p) || surfaceGrows(p); // det tegnes et mønster
const mud = (p) => shaped(p) && p.kind === 'mud';
const ice = (p) => shaped(p) && p.kind === 'ice';
const rime = (p) => shaped(p) && p.kind === 'frost';

export const meta = {
  id: 'cracks',
  name: 'Sprekker i leire og is',
  category: 'Natur og kultur',
  seedless: true, // «Variant av sprekkene» bestemmer i stedet
  usesImage: photo,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // Leirflak kan fortsette på den motsatte siden av en flis (core/tiles.js)
  tiles: (p) => drawn(p) && p.kind === 'mud',
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Tørr leire', params: {} },
    { name: 'Gammel leirbunn', params: { cycles: 8, sizeMm: 22 } },
    { name: 'Blank is', params: { kind: 'ice' } },
    { name: 'Rim på vinduet', params: { kind: 'frost' } },
    { name: 'Rimstjerne', params: { kind: 'frost', frostFrom: 'center' } },
    { name: 'Flak med ringer', params: { fantasy: 100, detail: '2', sizeMm: 26 } },
    { name: 'Eget foto av sprekker', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Sprekkene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'kind', label: 'Slags', type: 'select', options: ['mud', 'ice', 'frost'], labels: { mud: 'Tørr leire', ice: 'Is med lange sprekker', frost: 'Rim på vindu' }, default: 'mud', showIf: shaped, help: 'Størrelser og antall er anslag, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare de største sprekkene', 2: 'Nivå 2: alle hovedsprekkene', 3: 'Nivå 3: også små sidesprekker', 4: 'Nivå 4: også kanter, korn og bobler' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store ark.',
    },
    { key: 'sizeMm', label: 'Størrelse på flakene (mm)', type: 'range', min: 5, max: 120, step: 1, default: 28, showIf: (p) => mud(p) && !(photo(p) && p.sizeFromPhoto) },
    { key: 'sizeFromPhoto', label: 'Samme størrelse på flakene som i fotoet', type: 'checkbox', default: true, showIf: (p) => photo(p) && mud(p) },
    { key: 'cycles', label: 'Ganger leira har vært våt og tørr', type: 'range', min: 1, max: 10, step: 1, default: 1, showIf: mud, help: 'Første gang møtes sprekkene i rette vinkler. Etter flere runder møtes de tre og tre, og flakene blir sekskantede.' },
    { key: 'crackCount', label: 'Antall lange sprekker', type: 'range', min: 1, max: 60, step: 1, default: 11, showIf: ice },
    { key: 'frostFrom', label: 'Rimet vokser fra', type: 'select', options: ['edge', 'center'], labels: { edge: 'Kantene', center: 'Midten, som en stjerne' }, default: 'edge', showIf: rime },
    { key: 'crackVariation', label: 'Variant av sprekkene', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: shaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped, help: 'Flakene får ringer, og sprekkene og rimet bøyer seg i buer.' },

    { type: 'heading', label: 'Form på sprekkene' },
    { key: 'crackMm', label: 'Bredde på sprekkene (mm)', type: 'range', min: 0, max: 8, step: 0.1, default: 1.6, showIf: (p) => mud(p) || ice(p), help: '0 gir én enkel strek for hver sprekk.' },
    { key: 'roughPct', label: 'Ujevne kanter (%)', type: 'range', min: 0, max: 300, step: 5, default: 100, showIf: (p) => mud(p) || ice(p) },
    { key: 'unevenPct', label: 'Ulik størrelse på flakene (%)', type: 'range', min: 0, max: 200, step: 5, default: 100, showIf: mud },
    { key: 'smallPct', label: 'Små sidesprekker (%)', type: 'range', min: 0, max: 300, step: 5, default: 100, showIf: (p) => (mud(p) || ice(p)) && Number(p.detail) > 2 },
    { key: 'wholeFlakes', label: 'Bare hele flak', type: 'checkbox', default: false, showIf: mud, help: 'Flak som når kanten av tegningen, tas bort.' },
    { key: 'crossPct', label: 'Sprekker som krysser hverandre (%)', type: 'range', min: 0, max: 100, step: 1, default: 60, showIf: ice },
    { key: 'frostCount', label: 'Antall isbregner', type: 'range', min: 1, max: 40, step: 1, default: 12, showIf: (p) => rime(p) && p.frostFrom === 'edge' },
    { key: 'frostGapMm', label: 'Avstand mellom grenene (mm)', type: 'range', min: 0.7, max: 8, step: 0.1, default: 1.8, showIf: rime },
    { key: 'frostAngleDeg', label: 'Vinkel på grenene (°)', type: 'range', min: 20, max: 90, step: 1, default: 60, showIf: rime, help: 'I iskrystaller vokser grenene ut i 60 grader.' },

    { type: 'heading', label: 'Lese sprekkene i fotoet' },
    { key: 'cellsFromPhoto', label: 'Tegn det som er lest, som', type: 'select', options: ['lines', 'cells'], labels: { lines: 'Sprekkene, som enkle streker', cells: 'Flakene, som lukkede former' }, default: 'lines', showIf: photo },
    { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2.5, showIf: photo },
    { key: 'tone', label: 'Linjene er', type: 'select', options: ['auto', 'light', 'dark'], labels: { auto: 'Finn det ut av bildet', light: 'Lysere enn resten', dark: 'Mørkere enn resten' }, default: 'auto', showIf: photo },
    { key: 'area', label: 'Bildet viser', type: 'select', options: ['auto', 'subject', 'whole'], labels: { auto: 'Finn det ut av bildet', subject: 'Hele motivet mot en bakgrunn', whole: 'Et nærbilde uten bakgrunn' }, default: 'whole', showIf: photo },
    { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 2, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'grow', 'split'], labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: mønsteret fortsetter utenfor fotoet', split: 'Fiktiv del: foto og fantasi på hver sin side' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 65, showIf: surfaceGrows },

    ...lightFields((p) => photo(p) || p.kind === 'mud'),

    { type: 'heading', label: 'Fyll' },
    { key: 'flakeFill', label: 'Fyll i flakene', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', showIf: (p) => photo(p) || p.kind === 'mud' },
    { key: 'flakeFillPct', label: 'Andel flak som fylles (%)', type: 'range', min: 1, max: 100, step: 1, default: 40, showIf: (p) => p.flakeFill !== 'none' && (photo(p) || p.kind === 'mud') },
    { key: 'flakeFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 1, showIf: (p) => p.flakeFill !== 'none' && (photo(p) || p.kind === 'mud') },
    { key: 'flakeFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: (p) => p.flakeFill !== 'none' && (photo(p) || p.kind === 'mud') },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Leirflak: { main (flakene eller sprekkene), small, extra, rings (flakene, til fyll) } */
function makeMud(p, b, size, rng, noise, tile = false) {
  const level = Number(p.detail);
  const s = size * (level === 1 ? 1.6 : 1);
  const width = p.crackMm;
  const uneven = (p.unevenPct / 100) * 0.55;
  const [salt, amount] = [rng.range(0, 300), s * 0.05 * (p.roughPct / 100) * (level === 1 ? 0.5 : 1)];
  const soft = tile ? tileNoise(noise, b) : null;
  const rough = tile ? ([x, y]) => [x + soft.at(x, y, s * 0.5, salt) * amount, y + soft.at(x, y, s * 0.5, salt + 71.3) * amount] : roughen({ noise, seed: salt, amount, size: s * 0.7, b });
  const touch = (poly) => poly.some(([x, y]) => x < b.x + 0.01 || y < b.y + 0.01 || x > b.x + b.w - 0.01 || y > b.y + b.h - 0.01);
  const bent = (pl, step = Math.max(0.5, s * 0.035)) => simplify(resample(pl, step).map(rough), 0.02);
  const { cells: first, cuts } = splitCells(frame(b), { size: s, uneven, rng });
  let cells = first;
  let lines = cuts.map((c) => c.line);
  if (tile) {
    // Rette kutt tvers over flisen kan ikke møtes på den andre siden. Feltene bygges rundt punkter i stedet.
    const polys = tileCells(b, first.map((c) => centroid(c.poly)), Math.min(5, Math.round(p.cycles / 2)));
    cells = polys.map((poly) => ({ poly, age: poly.map(() => 3) }));
    // Hver sprekk deles av to felt og tegnes bare fra det ene
    lines = polys.flatMap((poly) => poly.map((q, i) => [q, poly[(i + 1) % poly.length]])).filter(([q, r]) => q[0] < r[0] || (q[0] === r[0] && q[1] < r[1]));
  } else if (p.cycles > 1) {
    // Hver runde flytter kryssene mot tre og tre: feltene jevnes ut rundt midtpunktene sine
    const polys = pointCells(frame(b), first.map((c) => centroid(c.poly)), Math.min(5, Math.round(p.cycles / 2)));
    cells = polys.map((poly) => ({ poly, age: poly.map((q, i) => (onEdge(q, poly[(i + 1) % poly.length], b) ? 0 : 3)) }));
    lines = crackCenter(polys, (q, r) => onEdge(q, r, b));
  }
  if (p.wholeFlakes && !tile) cells = cells.filter((c) => !touch(c.poly));
  const out = { main: [], small: [], extra: [], rings: [] };
  const single = width <= 0 && !p.wholeFlakes;
  if (single) out.main.push(...lines.map((l) => bent(l)));
  cells.forEach(({ poly, age }) => {
    // Gamle sprekker har hatt tid til å bli bredest
    const body = width > 0 ? insetEach(poly, (i) => (age[i] === 0 ? 0 : (width / 2) * Math.max(0.35, 1.25 - age[i] * 0.09))) : poly;
    if (body.length < 3) return;
    const ring = bent(closed(roundRing(body, Math.max(width * 0.7, s * 0.03), { minTurnDeg: 20 })));
    ring[ring.length - 1] = [...ring[0]];
    if (ring.length < 5) return;
    out.rings.push(ring);
    if (!single) out.main.push(ring);
    const f = p.fantasy / 100;
    if (f > 0 && rng.bool(0.25 + f * 0.75)) {
      const gap = Math.max(1, s * 0.075);
      const n = Math.max(1, Math.round(f * 14));
      for (let k = 1; k <= n; k++) {
        const q = inset(body, k * gap);
        if (q.length < 3) break;
        out.extra.push(bent(closed(roundRing(q, k * gap * 0.8, { minTurnDeg: 10 })), 0.6));
      }
    } else if (level > 2) {
      const n = Math.round(rng.range(0, 1.7) * (p.smallPct / 100));
      out.small.push(...blindCracks(body, { count: n, rng }).map((l) => bent(l, 0.6)));
    }
    if (level > 3 && f < 0.5) {
      // Kanten på et tørt flak bretter seg opp, og flaten har korn
      const lip = inset(body, Math.max(0.6, s * 0.05));
      if (lip.length > 2) {
        const line = bent(closed(roundRing(lip, s * 0.08, { minTurnDeg: 10 })), 0.6);
        const from = Math.floor(rng.range(0, 0.4) * line.length);
        out.extra.push(line.slice(from, from + Math.ceil(line.length * rng.range(0.3, 0.6))).filter((q) => q));
      }
      const [cx, cy] = centroid(body);
      for (let k = 0; k < 5; k++) {
        const q = body[rng.int(0, body.length - 1)];
        const t = rng.range(0.1, 0.7);
        const [x, y, r] = [cx + (q[0] - cx) * t, cy + (q[1] - cy) * t, rng.range(0.15, 0.35)];
        out.extra.push(Array.from({ length: 7 }, (_, i) => [x + Math.cos((i / 6) * TAU) * r, y + Math.sin((i / 6) * TAU) * r]));
      }
    }
  });
  out.extra = out.extra.filter((l) => l.length > 1);
  return out;
}

const onEdge = (p, q, b) => [[0, b.x], [0, b.x + b.w], [1, b.y], [1, b.y + b.h]].some(([k, v]) => Math.abs(p[k] - v) < 0.01 && Math.abs(q[k] - v) < 0.01);

function makeIce(p, b, rng, noise) {
  const level = Number(p.detail);
  const f = p.fantasy / 100;
  const out = { main: [], small: [], extra: [], rings: [] };
  const count = Math.max(1, Math.round(p.crackCount * (level === 1 ? 0.5 : 1)));
  const lines = iceCracks(b, { count, crossing: p.crossPct / 100, bend: 0.16 * (p.roughPct / 100) + f * 1.5, rng, noise });
  lines.forEach((pl, k) => {
    const w = p.crackMm * 1.6 * rng.range(0.4, 1) * (k < 3 ? 1.3 : 0.8);
    // En bred sprekk er to linjer som møtes i spissene
    if (w > 0.25 && level > 1) out.main.push(simplify(ribbon(pl, (u) => lens(w)(u) * (0.75 + 0.35 * noise.simplex2(k * 9.1, u * 14))).outline, 0.02));
    else out.main.push(simplify(pl, 0.02));
    if (level > 2) {
      // Fjærformede sidesprekker, skrått ut på den ene siden
      const every = Math.max(2, Math.round(5 / Math.max(0.1, p.smallPct / 100)));
      const side = rng.bool() ? 1 : -1;
      if (p.smallPct > 0) for (let i = 4; i < pl.length - 4; i += every) {
        if (noise.simplex2(k * 3.3, i / 9) < -0.05) continue;
        const a = Math.atan2(pl[i + 1][1] - pl[i - 1][1], pl[i + 1][0] - pl[i - 1][0]) + side * (0.55 + f * 0.5);
        const l = rng.range(1.5, 6) * (1 + f * 2);
        const line = [[...pl[i]]];
        for (let d = 0, t = a; d < l; d += 0.7, t += f * 0.16 * side) line.push([line.at(-1)[0] + Math.cos(t) * 0.7, line.at(-1)[1] + Math.sin(t) * 0.7]);
        out.small.push(line);
      }
    }
  });
  if (level > 3) {
    // Luftbobler som ligger fast i isen, i klynger
    for (let k = 0; k < 9; k++) {
      const [x, y] = [b.x + rng.range(0.08, 0.92) * b.w, b.y + rng.range(0.08, 0.92) * b.h];
      for (let i = 0, n = rng.int(4, 14); i < n; i++) {
        const [u, v, r] = [x + rng.gaussian() * 7, y + rng.gaussian() * 7, rng.range(0.4, 2) * (i ? 0.7 : 1.3)];
        if (!out.rings.some(([q, w, z]) => Math.hypot(q - u, w - v) < z + r + 0.3)) out.rings.push([u, v, r]);
      }
    }
    out.extra.push(...out.rings.map(([x, y, r]) => Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * TAU) * r, y + Math.sin((i / 24) * TAU) * r])));
    out.rings = [];
  }
  return out;
}

function makeFrost(p, b, rng, noise) {
  const level = Number(p.detail);
  const star = p.frostFrom === 'center';
  const list = frost(b, { count: star ? 6 : Math.round(p.frostCount), gap: p.frostGapMm * [1.7, 1.25, 1, 0.8][level - 1], curl: star ? (p.fantasy / 100) * 1.6 : 0.25 + (p.fantasy / 100) * 1.8, angle: (p.frostAngleDeg * Math.PI) / 180, orders: Math.min(4, level + 1), from: p.frostFrom, rng, noise });
  const pick = (f) => list.filter(f).map((q) => simplify(q.pts, 0.02));
  return { main: pick((q) => q.order === 0), small: pick((q) => q.order === 1), extra: pick((q) => q.order > 1), rings: [] };
}

function make(p, b, size, tile = false) {
  const seed = Math.round(p.crackVariation) * 97;
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  return p.kind === 'ice' ? makeIce(p, b, rng, noise) : p.kind === 'frost' ? makeFrost(p, b, rng, noise) : makeMud(p, b, size, rng, noise, tile);
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const seed = Math.round(p.crackVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  // I en flis kommer det som stikker ut, inn igjen på den andre siden
  const clip = (list) => (ctx.tile || list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  let part;
  let fiction = [];
  let info;
  if (drawn(p)) part = make(p, b, p.sizeMm, ctx.tile);
  else {
    const asCells = p.cellsFromPhoto === 'cells';
    const got = readSurface(p, b, ctx.imageSampler, { kind: 'cracks', gap: p.crackMm, minSize: 2.5, cells: asCells || isLit(p) || p.flakeFill !== 'none', progress: ctx.progress });
    info = got.info;
    const lists = asCells ? [got.cells, [], []] : [[...got.rims, ...got.main], got.side, got.fine];
    const all = (box) => {
      const q = make(p, box, p.sizeFromPhoto && got.size ? Math.max(5, got.size) : p.sizeMm);
      return [...q.main, ...q.small, ...q.extra];
    };
    const joined = surfaceGrows(p) ? joinSurface(p, b, got, lists, all) : { lists, fiction: [] };
    part = { main: joined.lists[0], small: joined.lists[1], extra: joined.lists[2], rings: p.fiction === 'split' ? [] : got.cells };
    fiction = joined.fiction;
  }
  const fills = [];
  if (p.flakeFill !== 'none') {
    const sp = p.flakeFillSpacingMm;
    const pick = createRng(seed + 900);
    for (const ring of part.rings) if (pick.random() < p.flakeFillPct / 100) own.fill({
      to: fills, layer: p.partLayers ? 3 : 0, name: p.partLayers ? 'Fyll' : 'Sprekker og flak', color: p.partLayers ? '#b98a5a' : undefined, rings: [ring], pattern: p.flakeFill, spacing: sp, angle: (p.flakeFillAngleDeg * Math.PI) / 180,
      draw: () => fillRings([ring], { pattern: p.flakeFill, spacingMm: sp, angleDeg: p.flakeFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.flakeFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)),
    });
  }
  const layers = [
    { layerIndex: 0, name: 'Sprekker og flak', polylines: clip(part.main), ...(info && { photo: info }) },
    { layerIndex: 1, name: 'Sidesprekker', color: '#8a6a4a', polylines: clip(part.small) },
    { layerIndex: 2, name: 'Fine detaljer', color: '#7f93a6', polylines: clip(part.extra) },
    { layerIndex: 3, name: 'Fyll', color: '#b98a5a', polylines: clip(fills) },
    { layerIndex: 4, name: 'Fiktiv del', color: '#1f6f8b', polylines: clip(fiction) },
    // Tørre flak bretter kantene opp, så de er groper
    ...shadeLayer(p, () => (drawn(p) && p.kind !== 'mud' ? [] : relief(part.rings.map((ring) => ({ rings: [ring] })), { sign: -1, round: p.sizeMm * 0.3 })), { layerIndex: 5, seed, clip }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
