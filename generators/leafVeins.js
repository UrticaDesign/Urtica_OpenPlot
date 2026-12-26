// generators/leafVeins.js
// Blader og bregner: tegnet etter bladform og nervetype, eller lest fra et foto av et gjennomlyst blad.
// Hovednerver, sidenerver og det fine nettet får hvert sitt lag.

import { echoRings } from '../core/echoRings.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings, insideRings } from '../core/fillEngine.js';
import { LEAVES, bites, makeLeaf, placeLeaf, subtract } from '../core/leafVeins.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { coverOf, overlapFields } from '../core/overlap.js';
import { readLines } from '../core/photoLines.js';
import { cellAt } from '../core/photoPlace.js';
import { length, simplify } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { cutDiscs, dewDrops } from '../core/spiderWeb.js';
import { growTwigs } from '../core/treeFiction.js';
import { distanceTo } from '../core/treePhoto.js';
import { divide } from '../core/woodFiction.js';
import { cutAway } from '../core/woodDetails.js';
import { FERNS, FERN_KINDS, fernHeight, isFern, makeFern } from '../core/ferns.js';
import { lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const TAU = Math.PI * 2;
const KINDS = { ...LEAVES, ...FERNS };
const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const many = (p) => drawn(p) && p.count > 1;
const grows = (p) => photo(p) && (p.fiction ?? 'none') !== 'none';
const LABELS = {
  birch: 'Hengebjørk: spisst blad med doble tenner', beech: 'Bøk: ovalt blad med bølget kant', oak: 'Sommereik: blad med runde fliker', hazel: 'Hassel: bredt blad med spiss',
  alder: 'Svartor: rundt blad med hakk i toppen', lime: 'Lind: hjerteformet blad', maple: 'Spisslønn: håndnervet blad med fliker', willow: 'Pil: smalt blad', lily: 'Liljekonvall: buenervet blad', mixed: 'Ulike blader på samme ark',
  aspen: 'Osp: nesten rundt blad med buet kant', elm: 'Alm: tannet blad med skjev grunn', rowan: 'Rogn: blad delt i småblader', ash: 'Ask: blad delt i store småblader',
  bracken: 'Einstape: stor, trekantet bregne', maleFern: 'Ormetelg: smal bregne med butte småfinner', ladyFern: 'Skogburkne: fint delt bregne med spisse småfinner', ostrichFern: 'Strutseving: bregne som er bredest øverst', oakFern: 'Fugletelg: liten bregne i tre deler',
  polypody: 'Sisselrot: bregne med hele fliker', hardFern: 'Bjønnkam: smal bregne som en kam', spleenwort: 'Svartburkne: liten bregne med runde småblader', hartsTongue: 'Hjortetunge: hel bregne uten finner', mixedFerns: 'Ulike bregner på samme ark',
};
const ORDER = ['birch', 'beech', 'oak', 'hazel', 'alder', 'lime', 'maple', 'willow', 'aspen', 'elm', 'rowan', 'ash', 'lily', 'mixed', ...FERN_KINDS, 'mixedFerns'];
const fernLike = (p) => drawn(p) && (p.species === 'mixedFerns' || FERN_KINDS.includes(p.species));

export const meta = {
  id: 'leafVeins',
  name: 'Blader og bregner',
  category: 'Natur og kultur',
  maxLayers: 8, // også «Lys og skygge»
  seedless: true, // «Variant av bladet» bestemmer i stedet
  usesImage: photo,
  wholeSheet: grows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Bjørkeblad', params: {} },
    { name: 'Bregne med rull i spissen', params: { species: 'maleFern', unfold: 55 } },
    { name: 'Rosett av strutseving', params: { species: 'ostrichFern', count: 7, layout: 'rosette' } },
    { name: 'Lønneblad med fint nett', params: { species: 'maple', detail: '4' } },
    { name: 'Krans av blader', params: { species: 'mixed', count: 12, layout: 'wreath', detail: '2' } },
    { name: 'Blad med ornamenter', params: { species: 'lime', detail: '2', fantasy: 100 } },
    { name: 'Eget foto av et blad', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Bladet kommer fra', type: 'select', options: ['species', 'photo'], labels: { species: 'Regnes ut etter art', photo: 'Leses fra et foto' }, default: 'species', noRandom: true },
    { key: 'species', label: 'Art', type: 'select', options: ORDER, labels: LABELS, default: 'birch', onPick: { mixed: { count: { min: 9 } }, mixedFerns: { count: { min: 9 } } }, showIf: drawn, help: 'Formen på bladet og antall nerver er anslag ut fra beskrivelser, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: omriss og hovednerve', 2: 'Nivå 2: også sidenervene', 3: 'Nivå 3: også tverrnervene', 4: 'Nivå 4: også det fine nettet' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store blader.',
    },
    { key: 'count', label: 'Antall blader', type: 'range', min: 1, max: 24, step: 1, default: 1, showIf: drawn },
    { key: 'layout', label: 'Bladene ligger', type: 'select', options: ['plate', 'scatter', 'wreath', 'twig', 'rosette'], labels: { rosette: 'I en rosett fra samme rot', plate: 'I rader', scatter: 'Spredt over arket', wreath: 'I en krans', twig: 'På en kvist' }, default: 'plate', showIf: many },
    { key: 'leafVariation', label: 'Variant av bladet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: (p) => drawn(p) || p.fiction === 'grow' },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: (p) => drawn(p) || p.fiction === 'grow', help: 'Fantasien kommer gradvis, og velges under.' },
    { key: 'fantasyForm', label: 'Fantasien går mot', type: 'select', options: ['curl', 'spikes', 'frill', 'lobes'], labels: { curl: 'Ruller: nerver og finner blir spiraler', spikes: 'Pigger rundt kanten', frill: 'Krusete kant', lobes: 'Dype fliker, og finner som deler seg en gang til' }, default: 'curl', showIf: (p) => drawn(p) && p.fantasy > 0 },
    { key: 'natural', label: 'Naturlige ulikheter (%)', type: 'range', min: 0, max: 100, step: 1, default: 40, showIf: drawn, help: 'To blader av samme art er aldri like. Bredde, kant, nerver, stilk, størrelse og retning varierer.' },
    { key: 'damage', label: 'Gnag og hull (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: drawn, help: 'Biter fra kanten og hull i bladet. Bregner mister finner i stedet.' },
    { key: 'unfold', label: 'Hvor utrullet bregna er (%)', type: 'range', min: 5, max: 100, step: 1, default: 100, showIf: fernLike, help: 'Unge bregner er rullet sammen i spissen.' },
    { key: 'sori', label: 'Vis undersiden med sporehoper', type: 'checkbox', default: false, showIf: fernLike, help: 'Sporehopene har ulik form og plass hos hver art. Strutseving har dem på egne, smale blader.' },

    { type: 'heading', label: 'Form og nerver' },
    { key: 'rim', label: 'Tegn omrisset', type: 'checkbox', default: true, help: 'Uten omriss blir det et bladskjelett.' },
    { key: 'sidePct', label: 'Antall sidenerver (% av det vanlige)', type: 'range', min: 30, max: 300, step: 5, default: 100, showIf: drawn },
    { key: 'toothPct', label: 'Tenner og fliker (%)', type: 'range', min: 0, max: 220, step: 5, default: 100, showIf: drawn },
    { key: 'netMm', label: 'Avstand i det fine nettet (mm)', type: 'range', min: 0.8, max: 12, step: 0.1, default: 3, showIf: (p) => drawn(p) && Number(p.detail) > 2 },
    { key: 'mainMm', label: 'Bredde på hovednerven (mm)', type: 'range', min: 0, max: 6, step: 0.1, default: 1.2, showIf: drawn, help: '0 gir én enkel strek.' },
    { key: 'bend', label: 'Bøy på bladet', type: 'range', min: -1, max: 1, step: 0.01, default: 0.12, showIf: drawn },
    { key: 'turnDeg', label: 'Drei hvert blad (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: drawn },
    { key: 'airPct', label: 'Luft mellom bladene (%)', type: 'range', min: -30, max: 60, step: 1, default: 6, showIf: many },
    ...overlapFields({ shown: (p) => many(p) && p.layout !== 'plate', min: 35 }),

    { type: 'heading', label: 'Lese bladet i fotoet' },
    { key: 'sensitivity', label: 'Følsomhet for svake nerver', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Tykkelse på de fineste nervene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2, showIf: photo },
    { key: 'tone', label: 'Nervene er', type: 'select', options: ['auto', 'light', 'dark'], labels: { auto: 'Finn det ut av bildet', light: 'Lysere enn bladet', dark: 'Mørkere enn bladet' }, default: 'auto', showIf: photo },
    { key: 'area', label: 'Bildet viser', type: 'select', options: ['auto', 'subject', 'whole'], labels: { auto: 'Finn det ut av bildet', subject: 'Et helt blad mot en bakgrunn', whole: 'Et nærbilde uten bakgrunn' }, default: 'auto', showIf: photo },
    { key: 'minLengthMm', label: 'Korteste nerve (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 1.5, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'grow', 'echo'], labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: nervene vokser ut av bladet', echo: 'Fiktiv del: ringer rundt bladet' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 65, showIf: grows },
    { key: 'echoMm', label: 'Avstand mellom ringene (mm)', type: 'range', min: 0.8, max: 20, step: 0.1, default: 3, showIf: (p) => photo(p) && p.fiction === 'echo' },
    { key: 'echoCount', label: 'Antall ringer', type: 'range', min: 1, max: 80, step: 1, default: 14, showIf: (p) => photo(p) && p.fiction === 'echo' },

    ...lightFields(),

    { type: 'heading', label: 'Fyll' },
    { key: 'leafFill', label: 'Fyll i bladet', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none' },
    { key: 'leafFillArea', label: 'Hva fylles', type: 'select', options: ['whole', 'fields'], labels: { whole: 'Hele bladet', fields: 'Annethvert felt mellom sidenervene' }, default: 'fields', showIf: (p) => drawn(p) && p.leafFill !== 'none' },
    { key: 'leafFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 1, showIf: { leafFill: '!none' } },
    { key: 'leafFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { leafFill: '!none' } },

    { type: 'heading', label: 'Dugg' },
    { key: 'dew', label: 'Duggdråper', type: 'select', options: ['none', 'rim', 'veins'], labels: { none: 'Ingen', rim: 'Langs kanten av bladet', veins: 'På nervene' }, default: 'none' },
    { key: 'dewSpacingMm', label: 'Avstand mellom dråpene (mm)', type: 'range', min: 0.6, max: 15, step: 0.1, default: 4, showIf: { dew: '!none' } },
    { key: 'dewSizeMm', label: 'Største dråpe (mm)', type: 'range', min: 0.3, max: 8, step: 0.1, default: 2, showIf: { dew: '!none' } },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Hvor bladene ligger: { at (festet), dir, size } og eventuelt en kvist. ratio: høyden og bredden på bladene. */
function arrange(p, b, kinds, rng) {
  const n = Math.round(p.count);
  const air = 1 - p.airPct / 100;
  const turn = (p.turnDeg * Math.PI) / 180;
  const tall = (k) => (isFern(k) ? fernHeight(p.unfold / 100) : 1) + KINDS[k].stalk;
  const wide = (k) => (KINDS[k].palm ? 1.5 : Math.max(isFern(k) ? 0.2 : 0.35, KINDS[k].width * 2.2));
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const inCell = (x, y, w, h, k, dir) => {
    // Størst mulig i ruten når bladet er dreid
    const [c, s] = [Math.abs(Math.cos(dir)), Math.abs(Math.sin(dir))];
    const [a, o] = [tall(k), wide(k)];
    const size = Math.min(w / (a * c + o * s), h / (a * s + o * c));
    const mid = (tall(k) / 2 - KINDS[k].stalk) * size;
    return { at: [x - Math.cos(dir) * mid, y - Math.sin(dir) * mid], dir, size };
  };
  const up = -Math.PI / 2;
  if (n === 1) return { spots: [inCell(cx, cy, b.w * 0.98, b.h * 0.98, kinds[0], up + turn)], twig: null };
  if (p.layout === 'wreath') {
    const R = Math.min(b.w, b.h) / 2;
    const size = Math.min(R * 0.72, ((TAU * R * 0.62) / n) * 1.9) * air;
    return { spots: kinds.map((k, i) => {
      const a = (i / n) * TAU - Math.PI / 2;
      const l = size / Math.max(1, wide(k));
      return { at: [cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5], dir: a + 0.75 + turn + rng.range(-0.12, 0.12), size: l };
    }), twig: null };
  }
  if (p.layout === 'rosette') {
    // Alle bladene kommer opp fra samme rot, og de ytterste bøyer seg utover
    const foot = [cx, b.y + b.h * 0.985];
    const open = 0.72 * Math.min(1, (b.w / b.h) * 0.95); // smal rosett på et høyt ark
    const l = Math.min(b.h * 0.93, (b.w * 0.5) / Math.sin(open)) * air;
    const spots = kinds.map((k, i) => {
      const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      const size = (l / tall(k)) * (1 - 0.16 * Math.abs(u));
      const dir = up + u * open + turn;
      const st = KINDS[k].stalk * size;
      return { at: [foot[0] + Math.cos(dir) * st, foot[1] + Math.sin(dir) * st], dir, size, bend: u * (0.45 + Math.abs(p.bend)), u };
    });
    // De midterste ligger bakerst
    return { spots: spots.sort((q, r) => Math.abs(q.u) - Math.abs(r.u)), twig: null };
  }
  if (p.layout === 'twig') {
    const size = Math.min(b.w * 0.44, ((b.h * 0.9) / (n / 2 + 1)) * 1.5) * air;
    const path = Array.from({ length: 60 }, (_, i) => {
      const t = i / 59;
      return [cx + Math.sin(t * 3.2 + 0.4) * b.w * 0.05, b.y + b.h * 0.99 - t * (b.h * 0.98 - size * Math.max(1, 1 / 0.85))];
    });
    return { spots: kinds.map((k, i) => {
      const t = n > 1 ? 0.14 + (0.86 * i) / (n - 1) : 1;
      const at = path[Math.round(t * 59)];
      const last = i === n - 1;
      const l = (size * (0.75 + 0.25 * t)) / Math.max(1, tall(k) * 0.85, wide(k));
      const dir = up + (last ? 0 : (i % 2 ? 1 : -1) * (0.95 - 0.25 * t)) + turn;
      const st = KINDS[k].stalk * l;
      return { at: [at[0] + Math.cos(dir) * st, at[1] + Math.sin(dir) * st], dir, size: l };
    }), twig: path };
  }
  if (p.layout === 'scatter') {
    const spots = [];
    const need = Math.sqrt((b.w * b.h) / n) * 0.62 * air;
    kinds.forEach((k) => {
      let best = null;
      for (let t = 0; t < 60; t++) {
        const q = [b.x + need * 0.62 + rng.range(0, 1) * (b.w - need * 1.24), b.y + need * 0.62 + rng.range(0, 1) * (b.h - need * 1.24)];
        const d = spots.reduce((m, s) => Math.min(m, Math.hypot(s.mid[0] - q[0], s.mid[1] - q[1])), Infinity);
        if (!best || d > best.d) best = { q, d };
      }
      spots.push({ mid: best.q, ...inCell(...best.q, need * 1.24, need * 1.24, k, rng.range(0, TAU) + turn) });
    });
    return { spots, twig: null };
  }
  // Rader: antall kolonner som gir størst blader
  let best = { size: 0, cols: 1 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const s = Math.min(...kinds.map((k) => inCell(0, 0, (b.w / cols) * air, (b.h / rows) * air, k, up + turn).size));
    if (s > best.size) best = { size: s, cols };
  }
  const rows = Math.ceil(n / best.cols);
  return { spots: kinds.map((k, i) => {
    const row = Math.floor(i / best.cols);
    const inRow = Math.min(best.cols, n - row * best.cols);
    return inCell(b.x + ((i % best.cols) + 0.5 + (best.cols - inRow) / 2) * (b.w / best.cols), b.y + (row + 0.5) * (b.h / rows), (b.w / best.cols) * air, (b.h / rows) * air, k, up + turn);
  }), twig: null };
}

function drawLeaves(p, b) {
  const level = Number(p.detail);
  const n = Math.round(p.count);
  const seed = Math.round(p.leafVariation) * 211;
  const rng = createRng(seed);
  const all = p.species === 'mixedFerns' ? FERN_KINDS : Object.keys(LEAVES);
  const kinds = Array.from({ length: n }, (_, i) => (p.species in KINDS ? p.species : all[(i + Math.round(p.leafVariation) - 1) % all.length]));
  const { spots, twig } = arrange(p, b, kinds, rng);
  const natural = p.natural / 100;
  let placed = spots.map((q, i) => {
    const own = { rng: createRng(seed + i * 17), noise: createNoise(seed + i * 17) };
    const same = { species: kinds[i], level, sides: p.sidePct / 100, teeth: p.toothPct / 100, fantasy: p.fantasy / 100, form: p.fantasyForm, natural, ...own };
    const fern = isFern(kinds[i]);
    const one = fern
      ? makeFern({ ...same, mm: q.size, damage: p.damage / 100, unfold: p.unfold / 100, sori: p.sori })
      : makeLeaf({ ...same, cell: Math.max(0.016, p.netMm / q.size), gap: Math.max(0.012, (p.netMm * 0.9) / q.size) });
    // Også størrelsen, retningen og bøyen varierer når det er flere blader
    const vary = (k) => (n > 1 ? natural * own.noise.simplex2(seed * 0.13 + i * 5.3 + k * 9, 1.9) : 0);
    const turned = q.bend !== undefined ? q.bend : p.bend * (p.layout === 'twig' && n > 1 && i % 2 ? -1 : 1);
    const l = placeLeaf(one, { at: q.at, dir: q.dir + 0.22 * vary(1), size: q.size * (1 - 0.22 * Math.abs(vary(2))), bend: turned + 0.3 * vary(3), mainMm: Math.min(p.mainMm, q.size * 0.03) });
    if (fern || !p.damage) return l;
    // Gnag og hull tas ut av alt som er tegnet på bladet
    const holes = bites(l.rims, p.damage / 100, { ...own, base: q.at });
    const cuts = holes.map((ring) => ({ ring }));
    // Biter som er gnagd løs fra bladet, faller av
    const rings = subtract(l.rim, holes);
    const whole = rings.reduce((m, r) => (length(r) > length(m) ? r : m), rings[0]);
    l.rims = rings.filter((r) => r === whole || insideRings([whole], ...r[0]));
    const loose = (pl) => !pl.some(([x, y]) => insideRings([whole], x, y) || Math.hypot(x - q.at[0], y - q.at[1]) < 1);
    l.rimLines = l.rims;
    for (const k of ['main', 'side', 'fine', 'net']) l[k] = cutAway(l[k], cuts, 0.4).filter((pl) => !loose(pl));
    if (p.leafFill !== 'none' && p.leafFillArea === 'fields') l.fields = l.fields.map((f) => ({ ...f, rings: subtract(f.ring, holes) }));
    return l;
  });
  // Ett enkelt blad og en rosett fyller arket. Ellers gjøres bladene bare mindre når noen stikker utenfor.
  placed = fit(placed, b, n === 1 || p.layout === 'rosette' ? 1.6 : 1);
  // Blader som nesten er dekket, tas bort. Det fremste bladet avgjøres først.
  const kept = [];
  const seen = (l) => {
    const front = kept.flatMap((q) => q.rims.flatMap((g) => coverOf(p, g)));
    if (p.overlap !== 'clean' || !front.length) return true;
    const long = (list) => list.reduce((s, pl) => s + length(pl), 0);
    return long(cutAway(l.rims, front)) >= long(l.rims) * (p.overlapMinPct / 100 - 1e-6);
  };
  for (const l of [...placed].reverse()) if (seen(l)) kept.unshift(l);
  placed = kept;
  const out = { main: [], side: [], fine: [], spores: [], rims: [], fields: [], shapes: placed.flatMap((l) => l.rims) };
  // Blader som ligger foran, dekker dem bak
  placed.forEach((l, i) => {
    const front = placed.slice(i + 1).flatMap((q) => q.rims.flatMap((g) => coverOf(p, g)));
    const cut = (list) => (front.length ? cutAway(list, front, 0.4) : list);
    out.rims.push(...cut(l.rimLines));
    out.main.push(...cut(l.main));
    out.side.push(...cut(l.side));
    out.fine.push(...cut([...l.fine, ...l.net]));
    out.spores.push(...cut(l.spores));
    out.fields.push({ rims: l.rims, parts: l.parts, main: l.main, front, list: l.fields });
  });
  if (twig) out.main.push(...cutAway([twig], placed.flatMap((q) => q.rims.flatMap((g) => coverOf(p, g))), 0.4));
  return out;
}

/** Flytter og skalerer bladene samlet så de fyller arket. */
function fit(list, b, most) {
  const [x0, x1, y0, y1] = list.flatMap((l) => [...l.rims, ...l.main]).flat().reduce((m, [x, y]) => [Math.min(m[0], x), Math.max(m[1], x), Math.min(m[2], y), Math.max(m[3], y)], [Infinity, -Infinity, Infinity, -Infinity]);
  const k = Math.min((b.w * 0.98) / (x1 - x0), (b.h * 0.98) / (y1 - y0), most);
  if (most === 1 && x0 >= b.x && x1 <= b.x + b.w && y0 >= b.y && y1 <= b.y + b.h) return list;
  const put = ([x, y]) => [b.x + b.w / 2 + (x - (x0 + x1) / 2) * k, b.y + b.h / 2 + (y - (y0 + y1) / 2) * k];
  const all = (lines) => lines.map((pl) => pl.map(put));
  return list.map((l) => {
    const rims = all(l.rims);
    return { ...l, rims, rim: rims[0], rimLines: all(l.rimLines), main: all(l.main), side: all(l.side), fine: all(l.fine), net: all(l.net), spores: all(l.spores), parts: l.parts.map((q, i) => ({ ring: rims[i], veins: all(q.veins) })), fields: l.fields.map((f) => ({ ...f, ring: f.ring.map(put), ...(f.rings && { rings: all(f.rings) }) })) };
  });
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const seed = Math.round(p.leafVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  const clip = (list) => (list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  let part;
  let info;
  let fiction = [];
  if (drawn(p)) part = drawLeaves(p, b);
  else {
    part = readLines(p, b, ctx.imageSampler, { share: grows(p) ? p.photoPct / 100 : null, kind: 'leaf', progress: ctx.progress });
    info = part.info;
    if (grows(p)) {
      const { place, W, H, mask } = part;
      const at = (x, y) => {
        const i = cellAt(place, W, H, x, y);
        return i >= 0 && mask[i] === 1;
      };
      if (p.fiction === 'echo') fiction = echoRings(b, at, { gap: p.echoMm, count: Math.round(p.echoCount) });
      else {
        // Nervene fortsetter der de når kanten
        const near = distanceTo((i) => mask[i] === 1, W, H);
        const deep = distanceTo((i) => mask[i] === 0, W, H);
        const tips = [];
        for (const pl of [...part.main, ...part.side]) for (const [e, q] of [[pl.at(-1), pl[Math.max(0, pl.length - 4)]], [pl[0], pl[Math.min(3, pl.length - 1)]]]) {
          const i = cellAt(place, W, H, ...e);
          const edge = part.info.whole ? Math.min(e[0] - place.x, e[1] - place.y, place.x + place.w - e[0], place.y + place.h - e[1]) : i < 0 ? 0 : deep[i] * place.perPx;
          if (edge > 9) continue;
          const dir = Math.atan2(e[1] - q[1], e[0] - q[0]);
          let [x, y] = e;
          for (let n = 0; n < 40 && at(x, y); n++) [x, y] = [x + Math.cos(dir) * 0.5, y + Math.sin(dir) * 0.5];
          if (!at(x, y) && sheet(x, y)) tips.push({ at: [x, y], dir, len: 13 });
        }
        const [rng, noise] = [createRng(seed), createNoise(seed)];
        fiction = growTwigs({ tips: tips.map((t) => ({ ...t, len: t.len * rng.range(0.8, 1.3) })), rng, noise, blocked: (x, y) => {
          const i = cellAt(place, W, H, x, y);
          return !sheet(x, y) || (i >= 0 && near[i] * place.perPx < 0.3);
        }, angle: 1.1, fantasy: p.fantasy / 100, generations: 6, air: 2.2 }).lines.map((pl) => simplify(pl, 0.05));
      }
    }
  }
  const fills = [];
  if (p.leafFill !== 'none') {
    const sp = p.leafFillSpacingMm;
    const add = (rings) => own.fill({
      to: fills, layer: p.partLayers ? 3 : 0, name: p.partLayers ? 'Fyll' : 'Omriss og hovednerver', color: p.partLayers ? '#8a9a5c' : undefined, rings, pattern: p.leafFill, spacing: sp, angle: (p.leafFillAngleDeg * Math.PI) / 180,
      draw: () => fillRings(rings, { pattern: p.leafFill, spacingMm: sp, angleDeg: p.leafFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.leafFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)),
    });
    if (photo(p)) {
      if (part.rims.length) add(part.rims);
    } else for (const f of part.fields) {
      const every = p.leafFillArea === 'fields' && f.list.length > 1;
      const sets = every ? f.list.filter((q) => (q.k + (q.side > 0 ? 1 : 0)) % 2 === 0).map((q) => q.rings ?? [q.ring]) : f.parts.length > 1 ? f.rims.map((q) => [q]) : [f.rims];
      // Et blad som dekkes av et annet, fylles bare der det synes
      for (const r of sets) if (r.length && !f.front.some((h) => insideRings([h.ring], ...r[0][0]))) add(r);
    }
  }
  ctx.progress?.(0.9);
  let [rims, main, side, fine] = [p.rim ? part.rims : [], part.main, part.side, part.fine].map((l) => clip(l));
  let drops = [];
  let discs = [];
  if (p.dew !== 'none') {
    drops = dewDrops(p.dew === 'rim' ? part.rims : [...part.main, ...part.side], { spacing: p.dewSpacingMm, size: p.dewSizeMm, vary: 0.6, rng: createRng(seed + 500) }).filter(([x, y, r]) => sheet(x - r, y - r) && sheet(x + r, y + r));
    [rims, main, side, fine] = [rims, main, side, fine].map((l) => cutDiscs(l, drops));
    discs = drops.map(([x, y, r]) => {
      const n = Math.max(12, Math.round(r * 14));
      return Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);
    });
  }
  const layers = [
    { layerIndex: 0, name: 'Omriss og hovednerver', polylines: [...rims, ...main], ...(info && { photo: info }) },
    { layerIndex: 1, name: 'Sidenerver', color: '#2f6b3a', polylines: side },
    { layerIndex: 2, name: 'Fint nett', color: '#7a9a6a', polylines: fine },
    { layerIndex: 3, name: 'Fyll', color: '#8a9a5c', polylines: fills },
    { layerIndex: 4, name: 'Duggdråper', color: '#2a86bd', polylines: discs },
    { layerIndex: 5, name: 'Fiktiv del', color: '#1f6f8b', polylines: fiction },
    // Nervene ligger som furer, og feltene mellom dem buer opp
    ...shadeLayer(p, () => relief(photo(p) ? (part.rims.length ? [{ rings: part.rims, furrows: [...part.main, ...part.side] }] : []) : part.fields.flatMap((f) => (f.parts.length > 1 ? f.parts.map((q) => ({ rings: [q.ring], furrows: q.veins })) : [{ rings: f.rims, furrows: [...f.main, ...f.parts[0].veins] }])), { body: 0.25 }), { layerIndex: 6, seed, clip }),
    { layerIndex: 7, name: 'Sporehoper', color: '#a5642c', polylines: clip(part.spores ?? []) },
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
