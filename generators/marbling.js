// generators/marbling.js
// Marmorering med kam: farge strøs på et bad, og kammer og pinner trekkes gjennom den i navngitte mønstre. Linjene kan også
// tegne et foto, eller leses fra et foto av marmorert papir.

import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { clipPolyline } from '../core/clipper.js';
import { MARBLE_PATTERNS, marbleMoves, sprinkle } from '../core/combs.js';
import { longGrain } from '../core/longGrain.js';
import { breath, cutRing, drags, dropParents, dropPlaces, dropRing, swirls, thinOut, toneLines } from '../core/marbling.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { readBands } from '../core/photoBands.js';
import { createRng } from '../core/prng.js';

const tone = (p) => p.source === 'motif';
const read = (p) => p.source === 'photo';
const drawn = (p) => !read(p);
const filled = (p) => !tone(p) && p.marbleFill !== 'none';
const INKS = [['Farge 1', '#1f3d5c'], ['Farge 2', '#a8433a'], ['Farge 3', '#c08a2e'], ['Farge 4', '#3f7a5b'], ['Farge 5', '#6a4a78']];

export const meta = {
  id: 'marbling',
  name: 'Marmorering med kam',
  category: 'Natur og kultur',
  seedless: true, // «Variant av mønsteret» bestemmer i stedet
  usesImage: (p) => p.source !== 'drawn',
  readsRawImage: true,
  maxLayers: 10,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Nonpareil, kammet på tvers', params: {} },
    { name: 'Steinmarmor', params: { pattern: 'stone', dropMm: 20, strokes: 2 } },
    { name: 'Påfugl', params: { pattern: 'peacock' } },
    { name: 'Snirkler', params: { pattern: 'curl', combMm: 8 } },
    { name: 'Hjerter og blomster', params: { pattern: 'hatip', dropMm: 26 } },
    { name: 'Eget foto av marmorert papir', params: { source: 'photo' } },
    { name: 'Eget foto i mønsteret', params: { source: 'motif', dropMm: 12, combMm: 6, strokes: 3, minGapMm: 0.5 } },
  ],
  params: [
    { key: 'source', label: 'Mønsteret kommer fra', type: 'select', options: ['drawn', 'motif', 'photo'], labels: { drawn: 'Regnes ut', motif: 'Regnes ut, med flere streker der fotoet er mørkt', photo: 'Leses fra et foto av marmorert papir eller stoff' }, default: 'drawn' },
    {
      key: 'pattern', label: 'Mønster', type: 'select', options: MARBLE_PATTERNS,
      labels: {
        stone: 'Steinmarmor (battal): bare dråper', gelgit: 'Fram og tilbake (gelgit)', arches: 'Buer: en bred kam til slutt', nonpareil: 'Nonpareil: en fin kam på tvers', double: 'Dobbel kam: buene brytes i søyler',
        bouquet: 'Bukett: kammen svinger fra side til side', peacock: 'Påfugl: vifter over hele arket', serpentine: 'Slange: kammen går i bølger', curl: 'Snirkler (fransk krøll)', hatip: 'Hjerter og blomster (hatip)',
      },
      default: 'nonpareil', showIf: drawn, help: 'Alle begynner med dråper som strøs på badet. Så trekkes kammer og pinner gjennom fargen, i samme rekkefølge som når det gjøres for hånd.',
    },
    { key: 'dropMm', label: 'Størrelse på dråpene (mm)', type: 'range', min: 6, max: 60, step: 1, default: 15, showIf: drawn },
    { key: 'combMm', label: 'Avstand mellom tennene i kammen (mm)', type: 'range', min: 3, max: 30, step: 0.5, default: 9, showIf: (p) => drawn(p) && !['stone', 'hatip'].includes(p.pattern) },
    { key: 'deepPct', label: 'Hvor langt kammen drar fargen (%)', type: 'range', min: 10, max: 150, step: 1, default: 70, showIf: (p) => drawn(p) && p.pattern !== 'stone' },
    { key: 'colors', label: 'Antall farger', type: 'range', min: 1, max: 5, step: 1, default: 3, showIf: (p) => p.source === 'drawn', help: 'Hver farge får sitt eget lag. De første fargene klemmes sammen til tynne årer av de siste.' },
    { key: 'marbleVariation', label: 'Variant av mønsteret', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: drawn },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: drawn, help: 'Store virvler drar hele mønsteret rundt, og dråpene får bølgete kanter.' },

    { type: 'heading', label: 'Badet og kammen' },
    { key: 'turnDeg', label: 'Drei mønsteret (°)', type: 'range', min: -90, max: 90, step: 1, default: 0, showIf: (p) => drawn(p) && !['stone', 'hatip'].includes(p.pattern) },
    { key: 'handPct', label: 'Ujevn hånd (%)', type: 'range', min: 0, max: 100, step: 1, default: 35, showIf: drawn },
    { key: 'unrestPct', label: 'Uro i badet (%)', type: 'range', min: 0, max: 100, step: 1, default: 8, showIf: drawn },
    { key: 'sizeVaryPct', label: 'Ulik størrelse på dråpene (%)', type: 'range', min: 0, max: 100, step: 1, default: 55, showIf: drawn },

    { type: 'heading', label: 'Lese papiret i fotoet' },
    { key: 'readAs', label: 'Tegn det som er lest, som', type: 'select', options: ['bands', 'flow'], labels: { bands: 'Grensene mellom lyst og mørkt', flow: 'Strømlinjer langs mønsteret' }, default: 'bands', showIf: read },
    { key: 'flowMm', label: 'Avstand mellom strømlinjene (mm)', type: 'range', min: 0.8, max: 12, step: 0.1, default: 2.5, showIf: (p) => read(p) && p.readAs === 'flow' },
    { key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'], labels: { 1: 'Nivå 1: bare de store formene', 2: 'Nivå 2: også mindre former', 3: 'Nivå 3: også toner mellom lyst og mørkt', 4: 'Nivå 4: alt som kan leses' }, default: '2', noRandom: true, showIf: read },
    { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: read },
    { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2, showIf: read },
    { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 3, showIf: read },

    { type: 'heading', label: 'Strekene' },
    { key: 'strokes', label: 'Streker i hver dråpe', type: 'range', min: 1, max: 8, step: 1, default: 1, showIf: drawn, help: 'Flere streker gir mørkere farge. Strekene følger formen på dråpen.' },
    { key: 'palePct', label: 'Linjer i lyse deler av fotoet (%)', type: 'range', min: 0, max: 100, step: 1, default: 25, showIf: tone },
    { key: 'minGapMm', label: 'Minste avstand mellom strekene (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0.45, showIf: drawn, help: 'Der mønsteret blir trangere enn dette, tegnes ikke alle strekene, så papiret ikke slites.' },

    { type: 'heading', label: 'Fyll' },
    { key: 'marbleFill', label: 'Fyll', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', showIf: (p) => !tone(p) },
    { key: 'marbleFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 0.9, showIf: filled },
    { key: 'marbleFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: filled },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Hjerter og blomster: ringer av dråper der en pinne trekkes inn og ut av hver. */
function hatips(p, b, colors, rng) {
  const n = Math.max(1, Math.round((b.w * b.h) / (p.dropMm * 3.1) ** 2));
  const places = n < 3 ? dropPlaces(b, n, rng) : spread(b, n, rng, p.handPct / 100);
  const drops = [];
  const strokes = [];
  places.forEach((c, i) => {
    const r = p.dropMm * rng.range(0.8, 1.15) * (1 - 0.2 * (p.sizeVaryPct / 100) * rng.random());
    const rings = 3 + (i % 2);
    for (let k = 0; k < rings; k++) drops.push({ x: c.x, y: c.y, r: r / Math.sqrt(rings), petals: 0, ink: true, color: (k + i) % colors });
    const s = 0.6 + 0.6 * (p.deepPct / 100);
    const wide = r * 0.17;
    if (i % 3 === 2) {
      // Hjerte: pinnen trekkes rett gjennom dråpen
      strokes.push({ a: [c.x, c.y - r * 1.25], b: [c.x, c.y + r * 0.35 * s], wide: r * 0.26 });
    } else {
      const petals = i % 3 ? 4 : 6;
      const turn = rng.range(0, Math.PI);
      for (let k = 0; k < petals; k++) {
        const a = turn + (k / petals) * Math.PI * 2;
        const at = (q) => [c.x + Math.cos(a) * q, c.y + Math.sin(a) * q];
        strokes.push({ a: at(r * 1.15), b: at(r * (0.85 - 0.5 * s)), wide });
      }
    }
  });
  return { drops, strokes };
}
/** Steder på forskjøvne rader over arket. */
function spread(b, n, rng, loose) {
  const cols = Math.max(1, Math.round(Math.sqrt((n * b.w) / b.h)));
  const rows = Math.max(1, Math.round(n / cols));
  return Array.from({ length: rows * cols }, (_, i) => {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    const [w, h] = [b.w / cols, b.h / rows];
    return { x: b.x + (c + 0.5 + (cols > 1 ? (r % 2 ? 0.2 : -0.2) : 0) + rng.range(-0.12, 0.12) * loose) * w, y: b.y + (r + 0.5 + rng.range(-0.12, 0.12) * loose) * h };
  });
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const [pattern, sp, deg] = [p.marbleFill, p.marbleFillSpacingMm, p.marbleFillAngleDeg];
  const seed = Math.round(p.marbleVariation) * 61;
  const draw = (rings) => () => (pattern === 'grain' ? longGrain(rings, { spacing: sp, angle: (deg * Math.PI) / 180, noise: createNoise(seed) }) : fillRings(rings, { pattern, spacingMm: sp, angleDeg: deg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: pattern === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)));

  if (read(p)) {
    const got = readBands(p, b, ctx.imageSampler, { kind: 'marbled', method: p.readAs, flowMm: p.flowMm, progress: ctx.progress });
    const fills = [];
    if (filled(p)) for (const rings of got.rings) own.fill({ to: fills, layer: p.partLayers ? 3 : 0, name: p.partLayers ? 'Fyll' : 'Mønsteret i fotoet', color: p.partLayers ? '#9a8f80' : INKS[0][1], rings, pattern, spacing: sp, angle: (deg * Math.PI) / 180, draw: draw(rings) });
    const layers = [
      { layerIndex: 0, name: 'Mønsteret i fotoet', color: INKS[0][1], polylines: got.main, photo: got.info },
      { layerIndex: 1, name: 'Svakere linjer', color: '#7a5a34', polylines: got.side },
      { layerIndex: 2, name: 'Fine detaljer', color: '#a08a6c', polylines: got.fine },
      { layerIndex: 3, name: 'Fyll', color: '#9a8f80', polylines: fills },
    ];
    if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
    return [...layers.filter((l, i) => i === 0 || l.polylines.length), ...own.guides];
  }

  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const motif = tone(p);
  const colors = motif ? 1 : Math.round(p.colors);
  const dream = p.fantasy / 100;
  const hand = p.handPct / 100;
  // Mønsteret dreies ved at dråpene og kammene regnes ut på et rett ark, og hele flaten dreies til slutt
  const turn = ['stone', 'hatip'].includes(p.pattern) ? 0 : (p.turnDeg * Math.PI) / 180;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const mid = [b.x + b.w / 2, b.y + b.h / 2];
  const [w, h] = [Math.abs(b.w * c) + Math.abs(b.h * s), Math.abs(b.w * s) + Math.abs(b.h * c)];
  const bath = { x: mid[0] - w / 2, y: mid[1] - h / 2, w, h };
  const flat = ([x, y]) => [mid[0] + (x - mid[0]) * c - (y - mid[1]) * s, mid[1] + (x - mid[0]) * s + (y - mid[1]) * c];

  const special = p.pattern === 'hatip' ? hatips(p, b, colors, rng) : null;
  const ground = sprinkle(bath, { size: special ? p.dropMm * 0.62 : p.dropMm, colors, cover: special ? 1 : 1.5, vary: p.sizeVaryPct / 100, rng, most: special ? 170 : 240 });
  const drops = [...ground, ...(special?.drops ?? [])];
  if (dream > 0) for (const d of drops) Object.assign(d, { petals: 5 + (seed % 4), depth: 0.6 * dream, turn: rng.range(0, 6.3) });
  const moves = [
    breath({ noise, size: 110, amount: (p.unrestPct / 100) * 0.8, seed: seed % 97 }),
    ...marbleMoves(p.pattern, bath, { gap: p.combMm, deep: p.deepPct / 100, rng, natural: hand }),
    special && drags(special.strokes),
    dream > 0 && swirls(dropPlaces(b, 3, rng).map((q, i) => ({ x: q.x, y: q.y, size: Math.min(b.w, b.h) * 0.34, turn: (i % 2 ? -1 : 1) * 3 * dream }))),
    turn && flat,
  ].filter(Boolean);
  const flow = moves.length ? (q) => moves.reduce((r, f) => f(r), q) : null;

  // Kanten av hver dråpe først, så strekene inne i den. Alle følger badet, så ingen krysser hverandre.
  const n = Math.round(p.strokes);
  const groups = [];
  const outer = new Map();
  for (let m = 0; m < n; m++) {
    const lists = INKS.slice(0, colors).map(() => []);
    // De siste dråpene ligger øverst og er størst. De tegnes først, så de blir hele når det er trangt.
    for (let i = drops.length - 1; i >= 0; i--) {
      if (i % 16 === 0) ctx.progress?.((m + 1 - i / drops.length) / n);
      const line = dropRing(drops, i, { share: (1 - m / n) ** 2, flow, fine: 0.08 + 0.1 * dream });
      if (m === 0) outer.set(i, line);
      lists[drops[i].color].push(...clipPolyline(line, b));
    }
    groups.push(...lists);
  }
  const img = ctx.imageSampler;
  const dark = motif && img ? (x, y) => img.sampleDarkness(x, y) : null;
  const lines = thinOut(dark ? groups.map((g, m) => toneLines(g, m, n, dark, { base: p.palePct / 100 })) : groups, p.minGapMm, 2.5);

  const fills = INKS.map(() => []);
  if (filled(p)) {
    const holes = drops.map(() => []);
    dropParents(drops).forEach((q, j) => q >= 0 && holes[q].push(j));
    drops.forEach((d, i) => {
      const ring = cutRing(outer.get(i), b);
      if (!ring) return;
      const rings = [ring, ...holes[i].map((j) => cutRing(outer.get(j), b)).filter(Boolean)];
      own.fill({ to: fills[d.color], layer: p.partLayers ? 5 + d.color : 0, name: p.partLayers ? (d.color ? `Fyll ${d.color + 1}` : 'Fyll') : INKS[0][0], color: INKS[p.partLayers ? d.color : 0][1], rings, pattern, spacing: sp, angle: ((deg + d.color * 37) * Math.PI) / 180, draw: draw(rings) });
    });
  }
  const layers = [
    ...INKS.map(([name, color], k) => ({ layerIndex: k, name, color, polylines: lines.filter((_, g) => k < colors && g % colors === k).flat() })),
    ...INKS.map(([, color], k) => ({ layerIndex: 5 + k, name: k ? `Fyll ${k + 1}` : 'Fyll', color, polylines: fills[k] })),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l, i) => i === 0 || l.polylines.length), ...own.guides];
}
