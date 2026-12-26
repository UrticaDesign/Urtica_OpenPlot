// generators/leafVeins.js
// Blader og bladnerver: tegnet etter bladform og nervetype, eller lest fra et foto av et gjennomlyst blad.
// Hovednerver, sidenerver og det fine nettet får hvert sitt lag.

import { echoRings } from '../core/echoRings.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings, insideRings } from '../core/fillEngine.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { LEAVES, makeLeaf, placeLeaf } from '../core/leafVeins.js';
import { isolines } from '../core/marchingSquares.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { cellAt, photoPlace } from '../core/photoPlace.js';
import { length, simplify } from '../core/polyline.js';
import { createRng } from '../core/prng.js';
import { cutDiscs, dewDrops } from '../core/spiderWeb.js';
import { growTwigs } from '../core/treeFiction.js';
import { distanceTo } from '../core/treePhoto.js';
import { readVeins } from '../core/veinPhoto.js';
import { divide } from '../core/woodFiction.js';
import { cutAway } from '../core/woodDetails.js';

const TAU = Math.PI * 2;
const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const many = (p) => drawn(p) && p.count > 1;
const grows = (p) => photo(p) && (p.fiction ?? 'none') !== 'none';
const LABELS = {
  birch: 'Hengebjørk: spisst blad med doble tenner', beech: 'Bøk: ovalt blad med bølget kant', oak: 'Sommereik: blad med runde fliker', hazel: 'Hassel: bredt blad med spiss',
  alder: 'Svartor: rundt blad med hakk i toppen', lime: 'Lind: hjerteformet blad', maple: 'Spisslønn: håndnervet blad med fliker', willow: 'Pil: smalt blad', lily: 'Liljekonvall: buenervet blad', mixed: 'Ulike blader på samme ark',
};

export const meta = {
  id: 'leafVeins',
  name: 'Blader og bladnerver',
  category: 'Natur og kultur',
  seedless: true, // «Variant av bladet» bestemmer i stedet
  usesImage: photo,
  wholeSheet: grows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Bjørkeblad', params: {} },
    { name: 'Lønneblad med fint nett', params: { species: 'maple', detail: '4' } },
    { name: 'Krans av blader', params: { species: 'mixed', count: 12, layout: 'wreath', detail: '2' } },
    { name: 'Kvist med bøkeblader', params: { species: 'beech', count: 9, layout: 'twig' } },
    { name: 'Blad med ornamenter', params: { species: 'lime', detail: '2', fantasy: 100 } },
    { name: 'Eget foto av et blad', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Bladet kommer fra', type: 'select', options: ['species', 'photo'], labels: { species: 'Regnes ut etter art', photo: 'Leses fra et foto' }, default: 'species' },
    { key: 'species', label: 'Art', type: 'select', options: [...Object.keys(LEAVES), 'mixed'], labels: LABELS, default: 'birch', showIf: drawn, help: 'Formen på bladet og antall nerver er anslag ut fra beskrivelser, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: omriss og hovednerve', 2: 'Nivå 2: også sidenervene', 3: 'Nivå 3: også tverrnervene', 4: 'Nivå 4: også det fine nettet' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store blader.',
    },
    { key: 'count', label: 'Antall blader', type: 'range', min: 1, max: 24, step: 1, default: 1, showIf: drawn },
    { key: 'layout', label: 'Bladene ligger', type: 'select', options: ['plate', 'scatter', 'wreath', 'twig'], labels: { plate: 'I rader', scatter: 'Spredt over arket', wreath: 'I en krans', twig: 'På en kvist' }, default: 'plate', showIf: many },
    { key: 'leafVariation', label: 'Variant av bladet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: (p) => drawn(p) || p.fiction === 'grow' },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: (p) => drawn(p) || p.fiction === 'grow', help: 'Sidenervene ruller seg sammen til ornamenter.' },

    { type: 'heading', label: 'Form og nerver' },
    { key: 'rim', label: 'Tegn omrisset', type: 'checkbox', default: true, help: 'Uten omriss blir det et bladskjelett.' },
    { key: 'sidePct', label: 'Antall sidenerver (% av det vanlige)', type: 'range', min: 30, max: 300, step: 5, default: 100, showIf: drawn },
    { key: 'toothPct', label: 'Tenner og fliker (%)', type: 'range', min: 0, max: 220, step: 5, default: 100, showIf: drawn },
    { key: 'netMm', label: 'Avstand i det fine nettet (mm)', type: 'range', min: 0.8, max: 12, step: 0.1, default: 3, showIf: (p) => drawn(p) && Number(p.detail) > 2 },
    { key: 'mainMm', label: 'Bredde på hovednerven (mm)', type: 'range', min: 0, max: 6, step: 0.1, default: 1.2, showIf: drawn, help: '0 gir én enkel strek.' },
    { key: 'bend', label: 'Bøy på bladet', type: 'range', min: -1, max: 1, step: 0.01, default: 0.12, showIf: drawn },
    { key: 'turnDeg', label: 'Drei hvert blad (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: drawn },
    { key: 'airPct', label: 'Luft mellom bladene (%)', type: 'range', min: -30, max: 60, step: 1, default: 6, showIf: many },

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
  const tall = (k) => 1 + LEAVES[k].stalk;
  const wide = (k) => (LEAVES[k].palm ? 1.5 : Math.max(0.35, LEAVES[k].width * 2.2));
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const inCell = (x, y, w, h, k, dir) => {
    // Størst mulig i ruten når bladet er dreid
    const [c, s] = [Math.abs(Math.cos(dir)), Math.abs(Math.sin(dir))];
    const [a, o] = [tall(k), wide(k)];
    const size = Math.min(w / (a * c + o * s), h / (a * s + o * c));
    const mid = (tall(k) / 2 - LEAVES[k].stalk) * size;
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
      const st = LEAVES[k].stalk * l;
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
  const all = Object.keys(LEAVES);
  const kinds = Array.from({ length: n }, (_, i) => (p.species === 'mixed' ? all[(i + Math.round(p.leafVariation) - 1) % all.length] : p.species));
  const { spots, twig } = arrange(p, b, kinds, rng);
  const placed = spots.map((q, i) => {
    const one = makeLeaf({ species: kinds[i], level, sides: p.sidePct / 100, teeth: p.toothPct / 100, fantasy: p.fantasy / 100, cell: Math.max(0.016, p.netMm / q.size), gap: Math.max(0.012, (p.netMm * 0.9) / q.size), rng: createRng(seed + i * 17), noise: createNoise(seed + i * 17) });
    return placeLeaf(one, { ...q, bend: p.bend * (p.layout === 'twig' && n > 1 && i % 2 ? -1 : 1), mainMm: Math.min(p.mainMm, q.size * 0.03) });
  });
  const out = { main: [], side: [], fine: [], rims: [], fields: [], shapes: placed.map((l) => l.rim) };
  // Blader som ligger foran, dekker dem bak
  placed.forEach((l, i) => {
    const front = placed.slice(i + 1).map((q) => ({ ring: q.rim }));
    const cut = (list) => (front.length ? cutAway(list, front, 0.4) : list);
    out.rims.push(...cut([l.rim]));
    out.main.push(...cut(l.main));
    out.side.push(...cut(l.side));
    out.fine.push(...cut([...l.fine, ...l.net]));
    out.fields.push({ rim: l.rim, front, list: l.fields });
  });
  if (twig) out.main.push(...cutAway([twig], placed.map((q) => ({ ring: q.rim })), 0.4));
  return out;
}

/** Leser bladet i fotoet, i mm på arket. */
function readLeaf(p, b, img, progress) {
  const { width: W, height: H } = img;
  const level = Number(p.detail);
  const place = photoPlace(img, b, grows(p) ? p.photoPct / 100 : null);
  const { perPx } = place;
  const got = readVeins(['r', 'g', 'b'].map((c) => img.grids.raw(c)), img.grids.raw('grey'), W, H, { sensitivity: p.sensitivity, finePx: p.finePx, tone: p.tone, area: p.area, minPx: Math.max(4, p.minLengthMm / perPx) });
  progress?.(0.7);
  const toLine = (pts) => simplify(pts.map((q) => place.toMm(...q)), 0.04);
  const pick = (lo, hi) => got.lines.filter((l) => l.strength > lo && l.strength <= hi).map((l) => toLine(l.pts));
  const main = pick(0.66, 1);
  const side = level > 1 ? pick(0.2, 0.66) : [];
  const fine = level > 2 ? got.lines.filter((l) => l.strength <= 0.2 && (level > 3 || length(l.pts) > Math.min(W, H) * 0.02)).map((l) => toLine(l.pts)) : [];
  let rims = [];
  if (!got.whole) {
    const soft = gaussianBlur(Float32Array.from(got.mask), W, H, level === 1 ? 4 : 1);
    rims = isolines({ cols: W, rows: H, data: soft, cellMm: 1, x0: 0, y0: 0 }, 0.5, { padValue: 0 }).filter((pl) => length(pl) > 40).map(toLine);
  }
  const info = { place: { x: place.x, y: place.y, w: place.w, h: place.h, flip: place.flip }, leaf: true, clarity: got.clarity, veins: got.lines.filter((l) => l.strength > 0.2).length, dark: got.dark, whole: got.whole };
  return { place, W, H, mask: got.mask, main, side, fine, rims, info };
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
    part = readLeaf(p, b, ctx.imageSampler, ctx.progress);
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
      const rings = p.leafFillArea === 'fields' && f.list.length ? f.list.filter((q) => (q.k + (q.side > 0 ? 1 : 0)) % 2 === 0).map((q) => q.ring) : [f.rim];
      // Et blad som dekkes av et annet, fylles bare der det synes
      for (const r of rings) if (!f.front.some((h) => insideRings([h.ring], ...r[0]))) add([r]);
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
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
