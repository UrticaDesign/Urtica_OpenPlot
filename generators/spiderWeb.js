// generators/spiderWeb.js
// Edderkoppnett: regnet ut etter hvordan nettene er bygd, eller lest fra et foto. Duggdråper, vindskader og
// flere nett på samme ark. Eiker, fangtråd og dugg ligger i egne lag.

import { WEBS, cutDiscs, dewDrops, funnelWeb, orbWeb, sheetWeb, tear, thinOut } from '../core/spiderWeb.js';
import { readWeb } from '../core/webPhoto.js';
import { divide } from '../core/woodFiction.js';
import { createRng } from '../core/prng.js';
import { createNoise } from '../core/noise.js';
import { length, simplify } from '../core/polyline.js';

const drawn = (p) => p.source !== 'photo';
const orb = (p) => drawn(p) && (p.species === 'mixed' || WEBS[p.species]?.kind === 'orb');
const photo = (p) => p.source === 'photo';
const grows = (p) => photo(p) && p.fiction === 'grow';
const dewy = (p) => p.dew !== 'none' && !(photo(p) && p.dew === 'photo');

export const meta = {
  id: 'spiderWeb',
  name: 'Edderkoppnett',
  category: 'Natur og kultur',
  seedless: true, // «Variant av nettet» bestemmer i stedet
  usesImage: photo,
  wholeSheet: grows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Nett med dugg', params: { dew: 'spiral' } },
    { name: 'Nett med åpen sektor', params: { species: 'sector' } },
    { name: 'Herjet av vinden', params: { species: 'autumn', damage: 0.6 } },
    { name: 'Tre nett i en vinduskarm', params: { species: 'mixed', count: 3, surround: 'corner' } },
    { name: 'Blomsternett', params: { fantasy: 100, fantasyForm: 'flower' } },
    { name: 'Eget foto av et nett', params: { source: 'photo', dew: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Nettet kommer fra', type: 'select', options: ['species', 'photo'], labels: { species: 'Regnes ut etter art', photo: 'Leses fra et foto' }, default: 'species', noRandom: true },
    {
      key: 'species',
      label: 'Art',
      type: 'select',
      options: ['cross', 'square', 'sector', 'autumn', 'wasp', 'sheet', 'funnel', 'mixed'],
      labels: {
        cross: 'Korsedderkopp: tett hjulnett',
        square: 'Kvadratedderkopp: stort hjulnett',
        sector: 'Sektoredderkopp: hjulnett med åpen sektor og signaltråd',
        autumn: 'Høstedderkopp: glissent hjulnett med åpent nav',
        wasp: 'Vepseedderkopp: hjulnett med sikksakkbånd',
        sheet: 'Mattevever: kuppel med sperretråder',
        funnel: 'Traktedderkopp: matte med trakt',
        mixed: 'Ulike hjulnett på samme ark',
      },
      default: 'cross',
      onPick: { mixed: { count: { min: 5 } } },
      showIf: drawn,
      help: 'Antall eiker og hvor de sitter, er målt for korsedderkoppen. For de andre artene er tallene anslag ut fra beskrivelser av nettet. Latinske navn i samme rekkefølge: Araneus diadematus, Araneus quadratus, Zygiella x-notata, Metellina segmentata, Argiope bruennichi, Linyphiidae, Agelenidae.',
    },
    {
      key: 'detail',
      label: 'Detaljnivå',
      type: 'select',
      options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: få tråder, passer store ark og tykk penn', 2: 'Nivå 2: halvparten av trådene', 3: 'Nivå 3: hele nettet', 4: 'Nivå 4: også doble festetråder og finere nav' },
      default: '3',
      showIf: drawn,
    },
    { key: 'count', label: 'Antall nett', type: 'range', min: 1, max: 12, step: 1, default: 1, showIf: drawn },
    { key: 'webVariation', label: 'Variant av nettet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: (p) => drawn(p) || grows(p) },

    { type: 'heading', label: 'Trådene', showIf: drawn },
    { key: 'spokePct', label: 'Antall eiker (% av det vanlige)', type: 'range', min: 20, max: 200, step: 1, default: 100, showIf: orb },
    { key: 'meshPct', label: 'Avstand mellom fangtrådene (%)', type: 'range', min: 40, max: 400, step: 1, default: 100, showIf: orb },
    { key: 'minMeshMm', label: 'Minste avstand mellom trådene (mm)', type: 'range', min: 0.3, max: 6, step: 0.05, default: 0.8, showIf: orb, help: 'Små nett får færre runder, så linjene ikke flyter sammen på papiret.' },
    { key: 'hang', label: 'Trådene henger', type: 'range', min: 0, max: 1, step: 0.01, default: 0.15, showIf: drawn, help: 'Tung dugg får trådene til å henge.' },
    { key: 'damage', label: 'Vind og slitasje', type: 'range', min: 0, max: 1, step: 0.01, default: 0, showIf: orb, help: 'Lager hull i nettet, med løse tråder som henger.' },

    { type: 'heading', label: 'Fra virkelighet til fantasi', showIf: drawn },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: drawn },
    { key: 'fantasyForm', label: 'Fantasien går mot', type: 'select', options: ['scallop', 'flower', 'star', 'swirl'], labels: { scallop: 'Buer inn mot navet', flower: 'Blomst', star: 'Stjerne', swirl: 'Virvel' }, default: 'scallop', showIf: (p) => orb(p) && p.fantasy > 0 },

    { type: 'heading', label: 'Lesing av bildet', showIf: photo },
    { key: 'sensitivity', label: 'Følsomhet for svake tråder', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Trådens tykkelse i bildet (piksler)', type: 'range', min: 1, max: 10, step: 0.1, default: 2, showIf: photo },
    { key: 'minLengthMm', label: 'Dropp linjer kortere enn (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 3, showIf: photo },
    { key: 'darkWeb', label: 'Trådene er mørke på lys bakgrunn', type: 'checkbox', default: false, showIf: photo },
    {
      key: 'fiction',
      label: 'Tegningen viser',
      type: 'select',
      options: ['none', 'grow'],
      labels: { none: 'Kun bilde: bare det fotoet viser', grow: 'Fiktiv del: nettet fortsetter utenfor fotoet' },
      default: 'none',
      showIf: photo,
      help: 'Den fiktive delen bruker eikene, navet og trådavstanden som er lest i fotoet, og får sitt eget lag. Den passer best når fotoet bare viser en del av nettet.',
    },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 60, showIf: grows },

    { type: 'heading', label: 'Dugg' },
    { key: 'dew', label: 'Duggdråper', type: 'select', options: ['none', 'spiral', 'all', 'photo'], labels: { none: 'Ingen', spiral: 'På fangtråden', all: 'På alle tråder', photo: 'Dråpene i fotoet' }, default: 'none' },
    { key: 'dewSpacingMm', label: 'Avstand mellom dråpene (mm)', type: 'range', min: 0.6, max: 15, step: 0.1, default: 3, showIf: dewy },
    { key: 'dewSizeMm', label: 'Største dråpe (mm)', type: 'range', min: 0.3, max: 6, step: 0.05, default: 1.1, showIf: dewy },
    { key: 'dewVary', label: 'Ulike størrelser', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6, showIf: dewy },
    { key: 'dewSharePct', label: 'Hvor mye dugg (%)', type: 'range', min: 5, max: 100, step: 1, default: 80, showIf: dewy },
    { key: 'dewShine', label: 'Lysglimt i store dråper', type: 'checkbox', default: true, showIf: { dew: '!none' } },
    { key: 'dewCut', label: 'Tråden stopper ved dråpen', type: 'checkbox', default: true, showIf: { dew: '!none' } },

    { type: 'heading', label: 'Rundt nettet', showIf: drawn },
    { key: 'surround', label: 'Nettet henger i', type: 'select', options: ['none', 'corner', 'ring'], labels: { none: 'Ingenting', corner: 'Et hjørne av en vinduskarm', ring: 'En ring' }, default: 'none', showIf: drawn },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Rutene nettene ligger i: så mange kolonner at rutene blir nesten kvadratiske. */
function cells(b, n) {
  let best = [1, n, 0];
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c);
    const s = Math.min(b.w / c, b.h / r);
    if (s > best[2] + 1e-6) best = [c, r, s];
  }
  const [cols, rows] = best;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - cols * (rows - 1) : cols;
    const [w, h] = [b.w / cols, b.h / rows];
    return { x: b.x + (b.w - inRow * w) / 2 + (i % cols) * w, y: b.y + row * h, w, h };
  });
}

/** En dråpe: en sirkel, og et lite lysglimt i de største. */
function drop([x, y, r], shine) {
  const n = Math.max(10, Math.min(32, Math.round(r * 16)));
  const ring = (cx, cy, q, from, to, k) => Array.from({ length: k + 1 }, (_, i) => [cx + Math.cos(from + ((to - from) * i) / k) * q, cy + Math.sin(from + ((to - from) * i) / k) * q]);
  const out = [ring(x, y, r, 0, Math.PI * 2, n)];
  if (shine && r > 0.55) out.push(ring(x, y, r * 0.6, Math.PI * 1.05, Math.PI * 1.5, 6));
  return out;
}

const NAMES = [
  ['Eiker og ramme', undefined],
  ['Fangtråd', '#5a7d95'],
  ['Duggdråper', '#2b8cbe'],
  ['Omgivelser', '#7a5c3e'],
  ['Fiktiv del', '#1f6f8b'],
];
function layersOf(p, parts, extra) {
  const all = parts.map((polylines, i) => ({ layerIndex: i, name: NAMES[i][0], ...(NAMES[i][1] ? { color: NAMES[i][1] } : {}), polylines }));
  Object.assign(all[0], extra);
  if (!p.partLayers) return [{ ...all[0], polylines: parts.flat() }];
  return all.filter((l, i) => i === 0 || l.polylines.length);
}

function generateDrawn(ctx, p) {
  const b = ctx.boundsMm;
  const level = Number(p.detail);
  const count = Math.round(p.count);
  const fantasy = p.fantasy / 100;
  const around = [];
  let inner = b;
  if (p.surround === 'corner') {
    // Karmen oppe og til venstre, med dobbel list
    const t = Math.min(b.w, b.h) * 0.07;
    for (const k of [0, 0.35, 1]) around.push([[b.x + t * k, b.y + b.h], [b.x + t * k, b.y + t * k], [b.x + b.w, b.y + t * k]]);
    around.push([[b.x, b.y], [b.x + t, b.y + t]]);
    inner = { x: b.x + t, y: b.y + t, w: b.w - t, h: b.h - t };
  }
  const gap = count > 1 ? 0.04 : 0;
  const parts = [[], [], [], around, []];
  const mixed = Object.keys(WEBS).filter((k) => WEBS[k].kind === 'orb');
  const threads = { all: [], spiral: [] };
  cells(inner, count).forEach((c, i) => {
    // Hver art får sin egen ramme, så det synes at arten er byttet
    const own = Math.max(0, Object.keys(WEBS).indexOf(p.species)) * 1013;
    const rng = createRng(Math.round(p.webVariation) * 101 + i * 7 + own);
    const noise = createNoise(Math.round(p.webVariation) * 101 + i * 7);
    const species = p.species === 'mixed' ? mixed[i % mixed.length] : p.species;
    const web = WEBS[species];
    const s = count > 1 ? rng.range(0.82, 1) : 1;
    let box = { x: c.x + (c.w * (1 - s + gap)) / 2, y: c.y + (c.h * (1 - s + gap)) / 2, w: c.w * (s - gap), h: c.h * (s - gap) };
    let ring = null;
    if (p.surround === 'ring' && web.kind === 'orb') {
      const r = Math.min(box.w, box.h) / 2;
      const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
      box = { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
      ring = [cx, cy, r * 0.97];
      for (const q of [r * 0.97, r]) around.push(Array.from({ length: 145 }, (_, k) => [cx + Math.cos((k / 72) * Math.PI) * q, cy + Math.sin((k / 72) * Math.PI) * q]));
    }
    let w;
    if (web.kind === 'orb') {
      const R = Math.min(box.w, box.h) / 2;
      const [fewer, wider] = [[0.5, 3.2], [0.72, 1.9], [1, 1], [1, 1]][level - 1];
      w = orbWeb({ box, web, level, radii: web.radii * fewer * (p.spokePct / 100), mesh: Math.max(p.minMeshMm, R * web.mesh * wider * (p.meshPct / 100)), hang: p.hang, form: p.fantasyForm, fantasy, rng });
      if (ring) w.frame = divide(w.frame, (x, y) => Math.hypot(x - ring[0], y - ring[1]) < ring[2]).yes;
      w = tear(w, p.damage, { rng });
    } else w = { ...(web.kind === 'sheet' ? sheetWeb : funnelWeb)({ box, level, hang: p.hang, fantasy, rng, noise }), loose: [] };
    parts[0].push(...w.frame, ...w.spokes, ...w.hub);
    parts[1].push(...w.spiral, ...w.loose, ...w.band);
  });
  threads.all = [...parts[1], ...parts[0]];
  threads.spiral = parts[1];
  return { parts, threads };
}

function placeOf(p, b, img) {
  if (!grows(p)) return { ...img.placement, toMm: img.pxToMm, perPx: img.mmPerPx };
  const s = img.settings;
  const k = Math.min(b.w / img.width, b.h / img.height) * (p.photoPct / 100) * (s.zoom ?? 1);
  const [w, h] = [img.width * k, img.height * k];
  const [x, y] = [b.x + (b.w - w) / 2 + (s.offsetXMm ?? 0), b.y + (b.h - h) / 2 + (s.offsetYMm ?? 0)];
  const flip = !!s.flipHorizontal;
  return { x, y, w, h, flip, perPx: k, toMm: (px, py) => [x + (flip ? img.width - px : px) * k, y + py * k] };
}

function generatePhoto(ctx, p) {
  const img = ctx.imageSampler;
  const b = ctx.boundsMm;
  const { width: W, height: H } = img;
  const place = placeOf(p, b, img);
  const read = readWeb(img.grids.raw('grey'), W, H, { sensitivity: p.sensitivity, finePx: p.finePx, minPx: Math.max(3, p.minLengthMm / place.perPx), gapPx: p.finePx * 3, dark: p.darkWeb });
  ctx.progress?.(0.8);
  const line = (pl) => simplify(pl.map((q) => place.toMm(...q)), 0.04);
  const parts = [read.spokes.map(line), read.rounds.map(line), [], [], []];
  const info = { web: true, place: { x: place.x, y: place.y, w: place.w, h: place.h, flip: place.flip }, spokes: read.angles.length, meshMm: read.mesh * place.perPx, clarity: read.clarity, drops: read.drops.length };
  let grown = [];
  if (grows(p) && read.angles.length >= 5 && read.mesh > 0) {
    const hub = place.toMm(...read.hub);
    const rng = createRng(Math.round(p.webVariation));
    // Så stort nettet i fotoet ser ut til å være, med navet i midten
    const half = (read.reach * place.perPx) / 0.8;
    const box = { x: hub[0] - half, y: hub[1] - half, w: half * 2, h: half * 2 };
    const angles = read.angles.map((a) => (place.flip ? (Math.PI * 3 - a) % (Math.PI * 2) : a)).sort((q, r) => q - r);
    // Utenfor bildet er ingen eiker lest: fyll åpningene med samme avstand som ellers
    const steps = angles.map((a, i) => (i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2) - a);
    const usual = [...steps].sort((q, r) => q - r)[steps.length >> 1];
    steps.forEach((s, i) => {
      const n = Math.round(s / usual);
      if (s > usual * 2.2) for (let k = 1; k < n; k++) angles.push((angles[i] + (s * k) / n) % (Math.PI * 2));
    });
    angles.sort((q, r) => q - r);
    const w = orbWeb({ box, web: { ...WEBS.cross, hub: 'none', jitter: 0.08 }, level: 3, radii: angles.length, angles, mesh: Math.max(0.5, read.mesh * place.perPx), hang: 0.1, hub, rng });
    const out = (x, y) => x < place.x || y < place.y || x > place.x + place.w || y > place.y + place.h;
    grown = divide([...w.frame, ...w.spokes, ...w.spiral], out).yes;
    parts[4] = grown;
  }
  const threads = { spiral: [...parts[1], ...grown], all: [...parts[1], ...parts[0], ...grown] };
  const drops = p.dew === 'photo' ? read.drops.map(([x, y, r]) => [...place.toMm(x, y), Math.max(0.2, r * place.perPx)]) : null;
  return { parts, threads, drops, info };
}

export function generate(ctx) {
  const p = ctx.params;
  const { parts, threads, drops = null, info } = photo(p) ? generatePhoto(ctx, p) : generateDrawn(ctx, p);
  const inside = ({ x, y, w, h }) => (qx, qy) => qx >= x && qy >= y && qx <= x + w && qy <= y + h;
  const sheet = inside(ctx.boundsMm);
  for (let i = 0; i < parts.length; i++) if (!parts[i].every((pl) => pl.every((q) => sheet(...q)))) parts[i] = divide(parts[i], sheet).yes;
  if (p.dew !== 'none') {
    const list = (drops ?? (photo(p) && p.dew === 'photo' ? [] : dewDrops(p.dew !== 'all' ? threads.spiral : threads.all, { spacing: p.dewSpacingMm, size: p.dewSizeMm, vary: p.dewVary, share: p.dewSharePct / 100, rng: createRng(Math.round(p.webVariation) + 500) }))).filter(([x, y, r]) => sheet(x - r, y - r) && sheet(x + r, y + r));
    if (p.dewCut) for (const i of [0, 1, 4]) parts[i] = cutDiscs(parts[i], list);
    parts[2] = list.flatMap((q) => drop(q, p.dewShine));
  }
  for (const i of [0, 1, 4]) parts[i] = thinOut(parts[i]).filter((pl) => length(pl) > 0.1);
  return layersOf(p, parts, info ? { photo: info } : {});
}
