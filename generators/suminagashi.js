// generators/suminagashi.js
// Suminagashi: blekk som dryppes på vann i ringer, og som pust og drag i vannet gjør til bølger. Ringene kan også tegne et foto.

import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { longGrain } from '../core/longGrain.js';
import { breath, brushDrops, cutRing, drags, dropParents, dropPlaces, dropRing, swirls, thinOut, toneLines } from '../core/marbling.js';
import { clipPolyline } from '../core/clipper.js';
import { createNoise } from '../core/noise.js';
import { ownFiller } from '../core/ownFill.js';
import { createRng } from '../core/prng.js';

const tone = (p) => p.source === 'motif';
const filled = (p) => !tone(p) && p.inkFill !== 'none';
const INKS = [['Svart blekk', '#20242b'], ['Blått blekk', '#2f5d8c'], ['Rødt blekk', '#a8433a']];

export const meta = {
  id: 'suminagashi',
  name: 'Suminagashi (blekk på vann)',
  category: 'Natur og kultur',
  seedless: true, // «Variant av mønsteret» bestemmer i stedet
  usesImage: tone,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Tre pensler', params: {} },
    { name: 'Rolige ringer', params: { places: 1, rings: 26, ringMm: 3.6, unrestPct: 18, waveMm: 90 } },
    { name: 'Pust over vannet', params: { places: 2, rings: 26, unrestPct: 90, waveMm: 80 } },
    { name: 'Hårstrå gjennom ringene', params: { places: 1, rings: 26, unrestPct: 10, drag: 'hair', dragCount: 7 } },
    { name: 'Mange små steder', params: { places: 14, rings: 8, ringMm: 4, unrestPct: 30, colors: 2 } },
    { name: 'Blekk som virvlende blomster', params: { places: 3, rings: 15, fantasy: 70, unrestPct: 30 } },
    { name: 'Eget foto i ringene', params: { source: 'motif', places: 1, rings: 70, ringMm: 2.4, inkPct: 90, strokes: 4, unrestPct: 40, waveMm: 90, palePct: 100 } },
  ],
  params: [
    { key: 'source', label: 'Ringene viser', type: 'select', options: ['drawn', 'motif'], labels: { drawn: 'Bare blekk på vann', motif: 'Et foto, med flere streker der det er mørkt' }, default: 'drawn' },
    { key: 'places', label: 'Steder det dryppes blekk', type: 'range', min: 1, max: 24, step: 1, default: 3 },
    { key: 'rings', label: 'Blekkringer på hvert sted', type: 'range', min: 1, max: 80, step: 1, default: 15 },
    { key: 'ringMm', label: 'Avstand mellom ringene (mm)', type: 'range', min: 1, max: 20, step: 0.1, default: 3.8, help: 'Målt før ringene skyver på hverandre. Der flere steder møtes, blir det trangere.' },
    { key: 'inkPct', label: 'Andel blekk i hver ring (%)', type: 'range', min: 5, max: 95, step: 1, default: 45, showIf: (p) => p.strokes > 1 || p.inkFill !== 'none', help: 'Resten er klart vann.' },
    { key: 'strokes', label: 'Streker i hver blekkring', type: 'range', min: 1, max: 8, step: 1, default: 2 },
    { key: 'unrestPct', label: 'Pust over vannet (%)', type: 'range', min: 0, max: 100, step: 1, default: 55 },
    { key: 'drag', label: 'Drag gjennom ringene', type: 'select', options: ['none', 'blow', 'hair', 'star'], labels: { none: 'Ingen', blow: 'Brede drag, som luft fra en vifte', hair: 'Smale drag fram og tilbake, som med et hårstrå', star: 'Drag inn mot midten, som en stjerne' }, default: 'none' },
    { key: 'sumiVariation', label: 'Variant av mønsteret', type: 'range', min: 1, max: 99, step: 1, default: 1 },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, help: 'Ringene får bølger som en blomst og snor seg i virvler.' },
    { key: 'colors', label: 'Antall blekkfarger', type: 'range', min: 1, max: 3, step: 1, default: 1, showIf: (p) => !tone(p), help: 'Hver farge får sitt eget lag.' },

    { type: 'heading', label: 'Vannet' },
    { key: 'waveMm', label: 'Bredde på bølgene (mm)', type: 'range', min: 15, max: 250, step: 1, default: 65, showIf: (p) => p.unrestPct > 0 },
    { key: 'dragCount', label: 'Antall drag', type: 'range', min: 1, max: 24, step: 1, default: 5, showIf: { drag: '!none' } },
    { key: 'dragPct', label: 'Styrke på dragene (%)', type: 'range', min: 5, max: 100, step: 1, default: 50, showIf: { drag: '!none' } },

    { type: 'heading', label: 'Dråpene' },
    { key: 'together', label: 'Bytt mellom stedene underveis', type: 'checkbox', default: true, showIf: (p) => p.places > 1, help: 'Ellers gjøres ett sted ferdig om gangen, og det neste skyver det første til side.' },
    { key: 'evenPct', label: 'Jevn avstand mellom ringene (%)', type: 'range', min: 0, max: 100, step: 1, default: 100, help: 'Ved 0 er alle dråpene like store. Da blir ringene tettere utover, slik de blir på vann.' },
    { key: 'sizeVaryPct', label: 'Ulik størrelse på stedene (%)', type: 'range', min: 0, max: 100, step: 1, default: 45, showIf: (p) => p.places > 1 },
    { key: 'petals', label: 'Bølger rundt dråpene', type: 'range', min: 0, max: 16, step: 1, default: 0, help: 'Ved 0 er dråpene runde. Flere bølger gir blomster.' },
    { key: 'petalPct', label: 'Dybde på bølgene rundt dråpene (%)', type: 'range', min: 5, max: 95, step: 1, default: 50, showIf: (p) => p.petals > 0 },

    { type: 'heading', label: 'Strekene' },
    { key: 'palePct', label: 'Ringer i lyse deler av fotoet (%)', type: 'range', min: 0, max: 100, step: 1, default: 25, showIf: tone },
    { key: 'minGapMm', label: 'Minste avstand mellom strekene (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0.4, help: 'Der ringene blir trangere enn dette, tegnes ikke alle strekene, så papiret ikke slites.' },

    { type: 'heading', label: 'Fyll' },
    { key: 'inkFill', label: 'Fyll', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', showIf: (p) => !tone(p) },
    { key: 'inkFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 0.8, showIf: filled },
    { key: 'inkFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: filled },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Dragene gjennom vannet, tilpasset arket og stedene blekket er dryppet. */
function strokesOf(p, b, centers, rng) {
  const s = p.dragPct / 100;
  const n = Math.round(p.dragCount);
  const small = Math.min(b.w, b.h);
  if (p.drag === 'blow') return Array.from({ length: n }, () => {
    const c = rng.pick(centers);
    const a = rng.range(0, Math.PI * 2);
    const l = small * (0.15 + 0.5 * s);
    const off = rng.range(-0.18, 0.18) * small;
    const from = [c.x - Math.cos(a) * l * 0.5 - Math.sin(a) * off, c.y - Math.sin(a) * l * 0.5 + Math.cos(a) * off];
    return { a: from, b: [from[0] + Math.cos(a) * l, from[1] + Math.sin(a) * l], wide: small * rng.range(0.09, 0.16) };
  });
  if (p.drag === 'hair') return Array.from({ length: n }, (_, i) => {
    const y = b.y + (b.h * (i + 0.5)) / n;
    const l = b.w * (0.2 + 0.75 * s);
    const x = b.x + b.w / 2;
    const dir = i % 2 ? -1 : 1;
    return { a: [x - (dir * l) / 2, y], b: [x + (dir * l) / 2, y], wide: Math.min(b.h / n / 2.6, small * 0.06) };
  });
  return centers.flatMap((c) => Array.from({ length: n }, (_, i) => {
    const a = c.turn + (Math.PI * 2 * i) / n;
    const r = c.rings * c.gap;
    const wide = Math.max(1.5, Math.min(r * 0.12, (r * 2.2) / n));
    const inner = r * (0.95 - 0.75 * s);
    return { a: [c.x + Math.cos(a) * r * 1.05, c.y + Math.sin(a) * r * 1.05], b: [c.x + Math.cos(a) * inner, c.y + Math.sin(a) * inner], wide };
  }));
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const seed = Math.round(p.sumiVariation) * 53;
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const motif = tone(p);
  const colors = motif ? 1 : Math.round(p.colors);
  const vary = p.sizeVaryPct / 100;
  const centers = dropPlaces(b, Math.round(p.places), rng).map((c) => ({
    ...c, turn: rng.range(0, Math.PI * 2), gap: p.ringMm,
    rings: p.places > 1 ? Math.max(1, Math.round(p.rings * (1 - vary * rng.range(0, 0.85)))) : Math.round(p.rings),
  }));
  const dream = p.fantasy / 100;
  const petals = Math.round(p.petals) || (dream > 0 ? 5 + (seed % 4) : 0);
  const drops = brushDrops(centers, { ink: p.inkPct / 100, even: p.evenPct / 100, together: p.together, petals, depth: p.petals > 0 ? p.petalPct / 100 : 0.7 * dream, colors });
  const air = breath({ noise, size: p.waveMm, amount: p.unrestPct / 100, seed: seed % 97 });
  const pull = p.drag === 'none' ? null : drags(strokesOf(p, b, centers, rng));
  const spin = dream > 0 ? swirls(centers.map((c, i) => {
    const [x, y] = air ? air([c.x, c.y]) : [c.x, c.y];
    return { x, y, size: Math.max(5, c.rings * c.gap * 0.75), turn: (i % 2 ? -1 : 1) * 3.4 * dream };
  })) : null;
  const moves = [air, spin, pull].filter(Boolean);
  const flow = moves.length ? (q) => moves.reduce((r, f) => f(r), q) : null;

  // Kanten av hver blekkring først, så strekene inne i blekket. Alle følger vannet, så ingen krysser hverandre.
  const n = Math.round(p.strokes);
  const groups = [];
  const outer = new Map();
  const inks = drops.map((d, i) => i).filter((i) => drops[i].ink);
  for (let m = 0; m < n; m++) {
    const lists = INKS.slice(0, colors).map(() => []);
    inks.forEach((i, k) => {
      if (k % 8 === 0) ctx.progress?.((m + k / inks.length) / n);
      // Den innerste streken er kanten mot det klare vannet innenfor
      const line = dropRing(drops, i, { share: n > 1 ? 1 - (0.998 * m) / (n - 1) : 1, flow });
      if (m === 0) outer.set(i, line);
      lists[drops[i].color].push(...clipPolyline(line, b));
    });
    groups.push(...lists);
  }
  const img = ctx.imageSampler;
  const dark = motif && img ? (x, y) => img.sampleDarkness(x, y) : null;
  const drawn = thinOut(dark ? groups.map((g, m) => toneLines(g, m, n, dark, { base: p.palePct / 100 })) : groups, p.minGapMm, 4);

  const own = ownFiller(ctx);
  const fills = INKS.map(() => []);
  if (filled(p)) {
    const parents = dropParents(drops);
    const holes = new Map(inks.map((i) => [i, []]));
    parents.forEach((q, j) => holes.get(q)?.push(j));
    const [pattern, sp, deg] = [p.inkFill, p.inkFillSpacingMm, p.inkFillAngleDeg];
    const edge = (i) => cutRing(outer.get(i) ?? dropRing(drops, i, { flow }), b);
    for (const i of inks) {
      const ring = edge(i);
      if (!ring) continue;
      const rings = [ring, ...holes.get(i).map(edge).filter(Boolean)];
      const c = drops[i].color;
      own.fill({
        to: fills[c], layer: p.partLayers ? 3 + c : 0, name: p.partLayers ? (c ? `Fyll ${c + 1}` : 'Fyll') : INKS[0][0], color: INKS[p.partLayers ? c : 0][1], rings, pattern, spacing: sp, angle: (deg * Math.PI) / 180,
        draw: () => (pattern === 'grain' ? longGrain(rings, { spacing: sp, angle: (deg * Math.PI) / 180, noise: createNoise(seed) }) : fillRings(rings, { pattern, spacingMm: sp, angleDeg: deg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: pattern === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed))),
      });
    }
  }
  const layers = [
    ...INKS.map(([name, color], c) => ({ layerIndex: c, name, color, polylines: drawn.filter((_, g) => g % colors === c && c < colors).flat() })),
    ...INKS.map(([, color], c) => ({ layerIndex: 3 + c, name: c ? `Fyll ${c + 1}` : 'Fyll', color, polylines: fills[c] })),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l, i) => i === 0 || l.polylines.length), ...own.guides];
}
