// generators/shells.js
// Skjell og sneglehus: kamskjell, hjerteskjell, blåskjell, kongsnegl, strandsnegl, flatt sneglehus og nautil,
// tegnet etter hvordan de vokser, eller lest fra et foto.

import { gridSpots } from '../core/gridSpots.js';
import { fillFields, isPhoto, isShaped, naturePattern, photoFields } from '../core/naturePattern.js';
import { createNoise } from '../core/noise.js';
import { surfaceGrows } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { SHELL_KINDS, placeShell, shell } from '../core/shells.js';

const LABELS = { scallop: 'Kamskjell: vifte med ører', cockle: 'Hjerteskjell: tette ribber', mussel: 'Blåskjell: lang og glatt', whelk: 'Kongsnegl: høyt hus med folder', periwinkle: 'Strandsnegl: lite, spisst hus', snail: 'Flatt sneglehus sett ovenfra', nautilus: 'Nautil delt i to, med kamre', mixed: 'Ulike skjell på samme ark' };
const drawnMany = (p) => !isPhoto(p) && p.count > 1;

export const meta = {
  id: 'shells',
  name: 'Skjell',
  category: 'Natur og kultur',
  seedless: true, // «Variant av skjellet» bestemmer i stedet
  usesImage: isPhoto,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Kamskjell', params: {} },
    { name: 'Kongsnegl', params: { species: 'whelk' } },
    { name: 'Nautil med kamre', params: { species: 'nautilus' } },
    { name: 'Skjellsamling', params: { species: 'mixed', count: 12 } },
    { name: 'Skjell på stranda', params: { species: 'mixed', count: 26, arrange: 'beach' } },
    { name: 'Vridd skjell', params: { species: 'cockle', fantasy: 100 } },
    { name: 'Eget foto av et skjell', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Skjellene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'species', label: 'Slags skjell', type: 'select', options: [...SHELL_KINDS, 'mixed'], labels: LABELS, default: 'scallop', onPick: { mixed: { count: { min: 9 } } }, showIf: isShaped, help: 'Skjellet vokser langs kanten, så hver vekstlinje viser hvor stort det en gang var. Formene er anslag, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: omriss og ribber', 2: 'Nivå 2: også vekstlinjer', 3: 'Nivå 3: også fine ribber og bånd', 4: 'Nivå 4: også korte streker mellom vekstlinjene' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store skjell.',
    },
    { key: 'count', label: 'Antall skjell', type: 'range', min: 1, max: 60, step: 1, default: 1, showIf: isShaped },
    { key: 'arrange', label: 'Plassering', type: 'select', options: ['rows', 'beach'], labels: { rows: 'På rekke, som i en samling', beach: 'Strødd utover, som på en strand' }, default: 'rows', showIf: drawnMany },
    { key: 'lines', label: 'Antall vekstlinjer', type: 'range', min: 2, max: 60, step: 1, default: 12, showIf: (p) => isShaped(p) && p.species !== 'nautilus' && Number(p.detail) > 1 },
    { key: 'shellVariation', label: 'Variant av skjellet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: isShaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped, help: 'Ribbene vrir seg, kanten får lange tagger, og spiralene får flere omganger.' },

    { type: 'heading', label: 'Form på skjellet' },
    { key: 'ribs', label: 'Antall ribber, folder eller kamre (0 = som hos arten)', type: 'range', min: 0, max: 60, step: 1, default: 0, showIf: (p) => isShaped(p) && !['mussel', 'periwinkle'].includes(p.species) },
    { key: 'wobblePct', label: 'Ujevn vekst (%)', type: 'range', min: 0, max: 200, step: 5, default: 50, showIf: isShaped },
    { key: 'turnDeg', label: 'Drei hvert skjell (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: isShaped },
    { key: 'airPct', label: 'Luft mellom skjellene (%)', type: 'range', min: 0, max: 60, step: 1, default: 14, showIf: drawnMany },

    ...photoFields({ heading: 'Lese skjellet i fotoet', area: 'auto', grow: 'Fiktiv del: flere skjell rundt fotoet' }),
    ...fillFields('shellFill', { share: true }),
  ],
};

function make(p, b, { alone }) {
  const seed = Math.round(p.shellVariation) * 43;
  const rng = createRng(seed);
  const n = alone ? 1 : Math.round(p.count);
  const beach = n > 1 && p.arrange === 'beach';
  const made = Array.from({ length: n }, (_, i) => {
    const kind = p.species === 'mixed' ? SHELL_KINDS[(i + Math.round(p.shellVariation) - 1) % SHELL_KINDS.length] : p.species;
    const s = shell(kind, { ribs: Math.round(p.ribs), lines: p.lines, level: Number(p.detail), wobble: p.wobblePct / 100, fantasy: p.fantasy / 100, rng: createRng(seed + i * 17), noise: createNoise(seed + i * 17) });
    return { s, a: (p.turnDeg * Math.PI) / 180 + (beach ? rng.range(-Math.PI, Math.PI) : 0) };
  });
  // Rammen rundt et dreid skjell med høyde 1
  const frame = ({ s, a }) => {
    let [w, h] = [0, 0];
    for (const pl of s.rim) for (const [x, y] of pl) {
      w = Math.max(w, Math.abs(x * Math.cos(a) - y * Math.sin(a)) * 2);
      h = Math.max(h, Math.abs(x * Math.sin(a) + y * Math.cos(a)) * 2);
    }
    return [w, h];
  };
  const air = n > 1 ? 1 - p.airPct / 100 : 1;
  const out = { rim: [], ribs: [], growth: [], fine: [], cells: [] };
  const add = (q) => Object.keys(out).forEach((key) => out[key].push(...q[key]));
  if (beach) {
    // Store skjell først, så mindre i mellomrommene. Blir det for trangt, gjøres alle mindre.
    const round = made.map(({ s }) => Math.max(...s.rim.flat().map(([x, y]) => Math.hypot(x, y))));
    for (let base = Math.sqrt((b.w * b.h) / n) * 0.95; base > 1; base *= 0.93) {
      const put = [];
      const dice = createRng(seed + 5);
      for (let i = 0; i < n; i++) {
        const h = (base * (1.25 - (0.8 * i) / n)) / (round[i] * 2);
        const r = base * (1.25 - (0.8 * i) / n) * 0.5;
        let spot = null;
        for (let k = 0; k < 220 && !spot; k++) {
          const q = [dice.range(b.x + r, b.x + b.w - r), dice.range(b.y + r, b.y + b.h - r)];
          if (b.w > r * 2 && b.h > r * 2 && put.every((o) => Math.hypot(o.x - q[0], o.y - q[1]) > (o.r + r) * (0.86 + p.airPct / 100))) spot = q;
        }
        if (!spot) break;
        put.push({ x: spot[0], y: spot[1], r, h });
      }
      if (put.length < n) continue;
      put.forEach((q, i) => add(placeShell(made[i].s, { ...q, a: made[i].a })));
      return out;
    }
    return out;
  }
  const frames = made.map(frame);
  const spots = gridSpots(b, n, frames.reduce((m, [w, h]) => m + h / w, 0) / n, air);
  made.forEach((m, i) => {
    const [w, h] = frames[i];
    add(placeShell(m.s, { x: spots[i].x, y: spots[i].y, h: Math.min(spots[i].w / w, spots[i].h / h), a: m.a }));
  });
  return out;
}

export const generate = naturePattern({
  parts: [['rim', 'Omriss'], ['ribs', 'Ribber og vegger', '#6b5646'], ['growth', 'Vekstlinjer', '#b07a4a'], ['fine', 'Fine detaljer', '#5f7f95']],
  make, kind: 'shell', fillKey: 'shellFill', seedKey: 'shellVariation', minCell: 1.5, joined: true,
});
