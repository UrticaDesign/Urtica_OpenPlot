// generators/seedHeads.js
// Vinterstander: tørre stengler og frøstander, regnet ut etter art eller lest fra et foto mot lys bakgrunn.
// Stenglene er enkeltstreker. Frø og kapsler er lukkede former, klare for fyll.

import { FILL_LABELS, FILL_PATTERNS, fillRings, insideRings } from '../core/fillEngine.js';
import { isClosed, length } from '../core/polyline.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { coverOf, overlapFields, tooHidden } from '../core/overlap.js';
import { createRng } from '../core/prng.js';
import { HEADS, seedHead } from '../core/seedHeads.js';
import { cutDiscs, dewDrops } from '../core/spiderWeb.js';
import { divide } from '../core/woodFiction.js';
import { cutAway } from '../core/woodDetails.js';
import * as treeCrown from './treeCrown.js';
import { lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const TAU = Math.PI * 2;
const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const grows = (p) => photo(p) && (p.fiction ?? 'none') !== 'none';

export const meta = {
  id: 'seedHeads',
  name: 'Vinterstander',
  category: 'Natur og kultur',
  seedless: true, // «Variant av plantene» bestemmer i stedet
  usesImage: photo,
  wholeSheet: grows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Hundekjeks om vinteren', params: {} },
    { name: 'Én løvetann', params: { species: 'dandelion', count: 1 } },
    { name: 'Vintereng', params: { species: 'mixed', count: 13 } },
    { name: 'Valmuekapsler med fyll', params: { species: 'poppy', count: 5, seedFill: 'parallel' } },
    { name: 'Valmuekapsler i skrått lys', params: { species: 'poppy', count: 3, headPct: 170, shade: 'form' } },
    { name: 'Rim på havren', params: { species: 'oat', count: 5, dew: 'tips' } },
    { name: 'Eget foto av en vinterstander', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Plantene kommer fra', type: 'select', options: ['species', 'photo'], labels: { species: 'Regnes ut etter art', photo: 'Leses fra et foto' }, default: 'species', noRandom: true },
    {
      key: 'species', label: 'Art', type: 'select', options: [...HEADS, 'mixed'],
      labels: { umbel: 'Hundekjeks: skjermer med småskjermer', dandelion: 'Løvetann: kule med fnokk', poppy: 'Valmue: kapsel med lokk', oat: 'Havre: hengende småaks', wheat: 'Hvete: aks med snerp', tansy: 'Reinfann: flat klynge med knapper', honesty: 'Judaspenger: flate, runde skulper', thistle: 'Tistel: taggete kurver', mixed: 'En eng med alle slagene' },
      default: 'umbel', onPick: { mixed: { count: { min: 8 } } }, showIf: drawn, help: 'Oppbygningen følger beskrivelser av blomsterstandene. Antall stråler og frø er anslag.',
    },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare hovedformen', 2: 'Nivå 2: stengler og frø, få detaljer', 3: 'Nivå 3: hele planten', 4: 'Nivå 4: også de fineste hårene og frøene' }, default: '3', noRandom: true,
    },
    { key: 'count', label: 'Antall planter', type: 'range', min: 1, max: 40, step: 1, default: 3, showIf: drawn },
    { key: 'seedVariation', label: 'Variant av plantene', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: drawn },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: (p) => drawn(p) || p.fiction === 'grow', help: 'Stilkene ruller seg, og frøstandene blir større.' },

    { type: 'heading', label: 'Plantene' },
    { key: 'heightPct', label: 'Høyde (% av arket)', type: 'range', min: 20, max: 100, step: 1, default: 92, showIf: drawn },
    { key: 'unevenPct', label: 'Ulik høyde (%)', type: 'range', min: 0, max: 80, step: 1, default: 35, showIf: (p) => drawn(p) && p.count > 1 },
    { key: 'headPct', label: 'Størrelse på frøstanden (%)', type: 'range', min: 40, max: 220, step: 5, default: 100, showIf: drawn },
    { key: 'wind', label: 'Vind', type: 'range', min: -1, max: 1, step: 0.01, default: 0.15, showIf: drawn, help: 'Bøyer alle plantene til samme side.' },
    { key: 'spreadPct', label: 'Bredde på gruppen (% av arket)', type: 'range', min: 10, max: 100, step: 1, default: 72, showIf: (p) => drawn(p) && p.count > 1 },
    { key: 'ground', label: 'Snøkant nederst', type: 'checkbox', default: false, showIf: drawn },

    { type: 'heading', label: 'Lese plantene i fotoet' },
    { key: 'threshold', label: 'Hvor mye som regnes som plante', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'thickMm', label: 'Kapsel eller frø fra tykkelse (mm)', type: 'range', min: 0.5, max: 12, step: 0.1, default: 2, showIf: photo, help: 'Deler som er tykkere enn dette, blir lukkede former. Tynnere deler blir én strek.' },
    { key: 'minTwigMm', label: 'Korteste stilk (mm)', type: 'range', min: 0.5, max: 40, step: 0.1, default: 1, showIf: photo },
    { key: 'light', label: 'Plantene er lysere enn bakgrunnen', type: 'checkbox', default: false, showIf: photo },
    { key: 'onlyMain', label: 'Bare den største planten', type: 'checkbox', default: false, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'grow', 'echo'], labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: stilkene vokser videre', echo: 'Fiktiv del: ringer rundt plantene' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 75, showIf: grows },
    { key: 'echoMm', label: 'Avstand mellom ringene (mm)', type: 'range', min: 0.8, max: 20, step: 0.1, default: 3, showIf: (p) => photo(p) && p.fiction === 'echo' },
    { key: 'echoCount', label: 'Antall ringer', type: 'range', min: 1, max: 80, step: 1, default: 12, showIf: (p) => photo(p) && p.fiction === 'echo' },

    ...lightFields(),

    { type: 'heading', label: 'Fyll' },
    { key: 'seedFill', label: 'Fyll i frø og kapsler', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none' },
    { key: 'seedFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 0.8, showIf: { seedFill: '!none' } },
    { key: 'seedFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { seedFill: '!none' } },

    { type: 'heading', label: 'Dugg og rim' },
    ...overlapFields({ shown: (p) => drawn(p) && p.count > 1, min: 100 }),
    { key: 'dew', label: 'Dråper', type: 'select', options: ['none', 'tips', 'stems'], labels: { none: 'Ingen', tips: 'På frøene og endene', stems: 'Langs stenglene' }, default: 'none' },
    { key: 'dewSpacingMm', label: 'Avstand mellom dråpene (mm)', type: 'range', min: 0.6, max: 15, step: 0.1, default: 3, showIf: { dew: 'stems' } },
    { key: 'dewSizeMm', label: 'Største dråpe (mm)', type: 'range', min: 0.3, max: 8, step: 0.1, default: 1.4, showIf: { dew: '!none' } },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Hvor mange av hodene på en plante som er for mye dekket. Et skjult hovedhode teller mest. */
const lostHeads = (p, q, covers) => q.units.reduce((sum, u) => sum + (u.shapes.some((i) => tooHidden(p, q.shapes[i], covers)) ? (u.whole ? 10 : 1) : 0), 0);

/** Tar bort kapsler og frø som er for mye dekket, sammen med alt som hører til dem. Gir false når hele planten går. */
function dropHidden(p, q, covers) {
  const hidden = q.shapes.map((ring) => tooHidden(p, ring, covers));
  if (!hidden.includes(true)) return true;
  // Et hode med lokk, striper og stilk er én enhet
  const [noShape, noLine, inUnit] = [new Set(), new Set(), new Set()];
  for (const u of q.units) {
    u.shapes.forEach((i) => inUnit.add(i));
    if (!u.shapes.some((i) => hidden[i])) continue;
    if (u.whole) return false;
    u.shapes.forEach((i) => noShape.add(i));
    u.lines.forEach((i) => noLine.add(i));
  }
  const gone = q.shapes.filter((_, i) => hidden[i] && !inUnit.has(i));
  const within = (pl) => gone.some((ring) => pl.every((pt) => insideRings([ring], pt[0], pt[1])));
  // Stilker og snerp som bare hører til en kapsel som er borte. Hos skjermplanter deler flere frø samme stilk.
  const meets = (pt) => gone.some((ring) => Math.hypot(pt[0] - ring[0][0], pt[1] - ring[0][1]) < 0.01 || (q.kind !== 'umbel' && (insideRings([ring], ...pt) || ring.some((c) => Math.hypot(pt[0] - c[0], pt[1] - c[1]) < 0.01))));
  const holds = (pl) => (q.kind === 'umbel' ? gone.some((ring) => Math.hypot(pl.at(-1)[0] - ring[0][0], pl.at(-1)[1] - ring[0][1]) < 0.01 && length(pl) < length(ring) * 0.5) : meets(pl[0]) || meets(pl.at(-1)));
  q.lines = q.lines.filter((pl, i) => !noLine.has(i) && (q.trunk.includes(i) || (!within(pl) && !holds(pl))));
  q.shapes = q.shapes.filter((ring, i) => !noShape.has(i) && !gone.includes(ring) && !within(ring));
  return true;
}

function drawPlants(p, b) {
  const n = Math.round(p.count);
  const seed = Math.round(p.seedVariation) * 307;
  const rng = createRng(seed);
  const spread = b.w * (n > 1 ? p.spreadPct / 100 : 0);
  const fantasy = p.fantasy / 100;
  const plants = Array.from({ length: n }, (_, i) => {
    const kind = p.species === 'mixed' ? HEADS[(i + Math.round(p.seedVariation) - 1) % HEADS.length] : p.species;
    const u = n > 1 ? (i + 0.5 + rng.range(-0.25, 0.25)) / n - 0.5 : 0;
    const height = b.h * (p.heightPct / 100) * (n > 1 ? 1 - (p.unevenPct / 100) * rng.range(0, 1) : 1) * (kind === 'dandelion' && p.species === 'mixed' ? 0.6 : 1);
    return { kind, height, u };
  });
  // De høyeste står bakerst
  plants.sort((q, r) => q.height - r.height);
  const small = 1 / Math.max(1, n * 0.11) ** 0.45;
  const grow = (q, i) => ({ ...q, ...seedHead(q.kind, { at: [b.x + b.w / 2 + q.u * spread, b.y + b.h], height: q.height, lean: p.wind * 0.55 + q.u * 0.35, level: Number(p.detail), head: Math.min(1, (b.w * 1.1) / q.height) * small * (p.headPct / 100) * (1 + fantasy * 0.35), curl: fantasy, rng: createRng(seed + i * 31) }) });
  // Store hoder som ville blitt skjult av en plante foran, får en ny plass i nærheten
  const taken = [];
  const feet = [];
  const grown = plants.map((q, i) => {
    let best = grow(q, i);
    const cost = (g) => lostHeads(p, g, taken) + (feet.some((u) => Math.abs(u - g.u) * spread < 2.5) ? 0.5 : 0);
    let lost = best.units.length && p.overlap === 'clean' ? cost(best) : 0;
    for (let t = 1; lost && t <= 140; t++) {
      const far = Math.ceil(t / 2) / 70;
      const next = grow({ ...q, u: Math.max(-0.54, Math.min(0.54, q.u + (t % 2 ? 1 : -1) * far)), height: q.height * (1 - 0.38 * ((t * 0.618) % 1) * Math.min(1, far * 4)) }, i);
      const n = cost(next);
      if (n < lost) [best, lost] = [next, n];
    }
    feet.push(best.u);
    if (lost < 10) taken.push(...[...best.shapes, ...best.fans].map((ring) => ({ ring })));
    return best;
  });
  // Hele gruppen skal være med på arket: flytt den sidelengs, og gjør den mindre om det trengs
  let [x0, x1, y0] = [Infinity, -Infinity, Infinity];
  for (const q of grown) for (const pl of [...q.lines, ...q.shapes]) for (const [x, y] of pl) [x0, x1, y0] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y)];
  const foot = b.y + b.h;
  const k = Math.min(1, (b.w * 0.99) / (x1 - x0), (b.h * 0.99) / (foot - y0));
  const mid = Math.max(b.x + ((x1 - x0) * k) / 2, Math.min(b.x + b.w - ((x1 - x0) * k) / 2, (x0 + x1) / 2));
  const put = ([x, y]) => [mid + (x - (x0 + x1) / 2) * k, foot + (y - foot) * k];
  for (const q of grown) {
    q.lines = q.lines.map((pl) => pl.map(put));
    q.shapes = q.shapes.map((pl) => pl.map(put));
    q.tips = q.tips.map(put);
    q.fans = q.fans.map((pl) => pl.map(put));
  }
  const out = { lines: [], shapes: [], tips: [] };
  const covers = [];
  for (const q of grown) {
    if (!dropHidden(p, q, covers)) continue;
    // Kapsler og frø dekker det som er bak
    const front = [...q.shapes, ...q.fans].flatMap((ring) => coverOf(p, ring));
    out.lines.push(...cutAway(q.lines, [...covers, ...(q.kind === 'thistle' || q.kind === 'poppy' || q.kind === 'honesty' || q.kind === 'tansy' ? [] : q.shapes.map((ring) => ({ ring })))], 0.3));
    out.shapes.push(...cutAway(q.shapes, covers, 0.3));
    out.tips.push(...q.tips.filter(([x, y]) => !covers.some((c) => insideRings([c.ring], x, y))));
    covers.push(...front);
  }
  return out;
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const seed = Math.round(p.seedVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  const clip = (list) => (list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  const own = ownFiller(ctx);
  let [lines, shapes, tips, fiction, info] = [[], [], [], [], null];
  if (drawn(p)) {
    ({ lines, shapes, tips } = drawPlants(p, b));
    if (p.ground) {
      const noise = createNoise(seed);
      const y = (x) => b.y + b.h * (0.965 + 0.022 * noise.simplex2(x / 60, seed));
      const under = (x, yy) => yy > y(x);
      [lines, shapes] = [lines, shapes].map((l) => divide(l, under, 0.6).no);
      lines.push(Array.from({ length: 121 }, (_, i) => [b.x + (b.w * i) / 120, y(b.x + (b.w * i) / 120)]));
      tips = tips.filter((q) => !under(...q));
    }
  } else {
    // Samme avlesning som for trær: tykke deler blir lukkede former, resten én strek
    const tree = Object.fromEntries(treeCrown.meta.params.filter((d) => d.key).map((d) => [d.key, d.default]));
    const got = treeCrown.generate({ ...ctx, collectOwnFill: false, params: { ...tree, source: 'photo', style: 'branches', detail: p.detail, trunk: 'outline', thickMm: p.thickMm, minTwigMm: p.minTwigMm, threshold: p.threshold, lightTree: p.light, onlyMain: p.onlyMain, fiction: p.fiction, photoPct: p.photoPct, echoMm: p.echoMm, echoCount: p.echoCount, fantasy: p.fantasy, minAreaMm2: 0.6, variation: seed } });
    const at = (i) => got.find((l) => l.layerIndex === i)?.polylines ?? [];
    [lines, shapes, fiction] = [at(0), at(1), at(3)];
    info = { ...got.find((l) => l.photo).photo, tree: false, seeds: true, shapes: shapes.length };
    tips = lines.flatMap((pl) => [pl.at(-1)]);
  }
  [lines, shapes] = [lines, shapes].map(clip);

  const fills = [];
  const solid = shapes.filter((r) => r.length > 3 && isClosed(r, 0.05));
  if (p.seedFill !== 'none') {
    const sp = p.seedFillSpacingMm;
    for (const ring of solid) own.fill({
      to: fills, layer: p.partLayers ? 2 : 0, name: p.partLayers ? 'Fyll' : 'Stengler', color: p.partLayers ? '#b08a4a' : undefined, rings: [ring], pattern: p.seedFill, spacing: sp, angle: (p.seedFillAngleDeg * Math.PI) / 180,
      draw: () => fillRings([ring], { pattern: p.seedFill, spacingMm: sp, angleDeg: p.seedFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.seedFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)),
    });
  }
  let discs = [];
  if (p.dew !== 'none') {
    const rng = createRng(seed + 500);
    const spots = p.dew === 'stems' ? dewDrops(lines, { spacing: p.dewSpacingMm, size: p.dewSizeMm, vary: 0.6, rng }) : dewDrops(tips.map(([x, y]) => [[x, y], [x + 0.01, y + 0.01]]), { spacing: 0.001, size: p.dewSizeMm, vary: 0.6, rng });
    const drops = spots.filter(([x, y, r]) => sheet(x - r, y - r) && sheet(x + r, y + r));
    [lines, shapes] = [lines, shapes].map((l) => cutDiscs(l, drops));
    discs = drops.map(([x, y, r]) => {
      const n = Math.max(12, Math.round(r * 14));
      return Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
    });
  }
  const layers = [
    { layerIndex: 0, name: 'Stengler', polylines: lines, ...(info && { photo: info }) },
    { layerIndex: 1, name: 'Frø og kapsler', color: '#6b4a2a', polylines: shapes },
    { layerIndex: 2, name: 'Fyll', color: '#b08a4a', polylines: fills },
    { layerIndex: 3, name: 'Dråper', color: '#2a86bd', polylines: discs },
    { layerIndex: 4, name: 'Fiktiv del', color: '#1f6f8b', polylines: fiction },
    ...shadeLayer(p, () => relief(solid.map((ring) => ({ rings: [ring] }))), { layerIndex: 5, seed, clip, stems: lines }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
