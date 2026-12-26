// generators/shells.js
// Skjell og sneglehus av 16 slag, bygget i rommet etter hvordan de vokser (core/shells.js), eller lest fra et foto.

import { gridSpots } from '../core/gridSpots.js';
import { fillFields, isDrawn, isPhoto, isShaped, naturePattern, photoFields } from '../core/naturePattern.js';
import { lightFields } from '../core/light.js';
import { createNoise } from '../core/noise.js';
import { surfaceGrows } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { SHELL_FANTASIES, SHELL_KINDS, SHELL_MARKS, SHELL_VIEWS, placeShell, shell } from '../core/shells.js';

const LABELS = {
  scallop: 'Kamskjell: vifte med ører', cockle: 'Hjerteskjell: hvelvet, med mange ribber', mussel: 'Blåskjell: lang og glatt', oyster: 'Østers: ujevn, i mange lag', cyprine: 'Kuskjell: rund, med tette årslinjer', razor: 'Knivskjell: lang og smal', limpet: 'Albueskjell: en flat kjegle',
  whelk: 'Kongsnegl: høyt hus med folder', periwinkle: 'Strandsnegl: lite, spisst hus', dogwhelk: 'Purpursnegl: tykt skall med lister', tower: 'Tårnsnegl: høyt og smalt, mange omganger', wentletrap: 'Trappesnegl: høye ribber på tvers', pelican: 'Pelikanfot: leppe med fingre', topshell: 'Toppsnegl: som en kjegle', snail: 'Vinbergsnegl, sett ovenfra', nautilus: 'Nautil delt i to, med kamre',
  mixed: 'Ulike skjell på samme ark',
};
const solid = (p) => isShaped(p) && p.species !== 'nautilus';
const drawnMany = (p) => !isPhoto(p) && p.count > 1;

export const meta = {
  id: 'shells',
  name: 'Skjell',
  category: 'Natur og kultur',
  maxLayers: 8, // fem deler, fyll, fiktiv del og skygge
  seedless: true, // «Variant av skjellet» bestemmer i stedet
  usesImage: isPhoto,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Kamskjell', params: {} },
    { name: 'Kongsnegl i skrått lys', params: { species: 'whelk', shade: 'form', detail: '2' } },
    { name: 'Nautil med kamre', params: { species: 'nautilus' } },
    { name: 'Skjellsamling', params: { species: 'mixed', count: 16 } },
    { name: 'Skjell på stranda', params: { species: 'mixed', count: 26, arrange: 'beach', differPct: 100 } },
    { name: 'Skjell med pigger', params: { species: 'cockle', fantasy: 100, fantasyForm: 'spikes' } },
    { name: 'Eget foto av et skjell', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Skjellene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'species', label: 'Slags skjell', type: 'select', options: [...SHELL_KINDS, 'mixed'], labels: LABELS, default: 'scallop', onPick: { mixed: { count: { min: 16 } } }, showIf: isShaped, help: 'Skjellet vokser langs kanten, så hver vekstlinje viser hvor stort det en gang var. Formene er anslag, ikke målinger.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: omriss og ribber', 2: 'Nivå 2: også vekstlinjer', 3: 'Nivå 3: også fine ribber og bånd', 4: 'Nivå 4: også korte streker mellom vekstlinjene' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store skjell.',
    },
    { key: 'count', label: 'Antall skjell', type: 'range', min: 1, max: 60, step: 1, default: 1, showIf: isShaped },
    { key: 'arrange', label: 'Plassering', type: 'select', options: ['rows', 'beach'], labels: { rows: 'På rekke, som i en samling', beach: 'Strødd utover, som på en strand' }, default: 'rows', showIf: drawnMany },
    { key: 'lines', label: 'Antall vekstlinjer', type: 'range', min: 2, max: 60, step: 1, default: 12, showIf: (p) => solid(p) && Number(p.detail) > 1 },
    { key: 'shellVariation', label: 'Variant av skjellet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: isShaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped },
    { key: 'fantasyForm', label: 'Slags fantasi', type: 'select', options: [...SHELL_FANTASIES, 'mixed'], labels: { twist: 'Vridd: ribbene og åpningen vrir seg', spikes: 'Lange pigger', uncoil: 'Løs spiral: omgangene slipper hverandre', frill: 'Bølger og krusete kanter', mixed: 'Ulikt for hvert skjell' }, default: 'twist', showIf: (p) => isShaped(p) && p.fantasy > 0 },

    ...lightFields(),

    { type: 'heading', label: 'Form på skjellet' },
    { key: 'view', label: 'Skjellet sees', type: 'select', options: SHELL_VIEWS, labels: { species: 'Slik arten kjennes best igjen', front: 'Forfra', back: 'Bakfra eller fra innsiden', top: 'Rett ovenfra', tilted: 'På skrå' }, default: 'species', showIf: solid },
    { key: 'agePct', label: 'Alder (%)', type: 'range', min: 0, max: 100, step: 1, default: 60, showIf: isShaped, help: 'Eldre skjell har flere omganger og flere vekstlinjer, og de er mer hvelvet.' },
    { key: 'widthPct', label: 'Bredde (%)', type: 'range', min: 60, max: 150, step: 1, default: 100, showIf: solid },
    { key: 'ribs', label: 'Antall ribber, folder eller kamre (0 = som hos arten)', type: 'range', min: 0, max: 60, step: 1, default: 0, showIf: isShaped },
    { key: 'marks', label: 'Tegninger på skallet', type: 'select', options: SHELL_MARKS, labels: { none: 'Ingen', bands: 'Bånd', flames: 'Flammer', spots: 'Flekker', net: 'Nett' }, default: 'none', showIf: solid },
    { key: 'wobblePct', label: 'Ujevn vekst (%)', type: 'range', min: 0, max: 200, step: 5, default: 50, showIf: isShaped },
    { key: 'wornPct', label: 'Slitt av havet (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: solid, help: 'Kanten får hakk, og sneglehusene mister spissen. Mye slitasje gir også et lite, rundt hull, slik rovsnegler lager.' },
    { key: 'differPct', label: 'Forskjell mellom skjellene (%)', type: 'range', min: 0, max: 100, step: 1, default: 40, showIf: drawnMany, help: 'Alder, bredde, tegninger og slitasje blir ulike for hvert skjell.' },
    { key: 'turnDeg', label: 'Drei hvert skjell (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: isShaped },
    { key: 'airPct', label: 'Luft mellom skjellene (%)', type: 'range', min: 0, max: 60, step: 1, default: 14, showIf: drawnMany },

    ...photoFields({ heading: 'Lese skjellet i fotoet', area: 'auto', grow: 'Fiktiv del: flere skjell rundt fotoet' }),
    ...fillFields('shellFill', { share: true }),
  ],
};

function make(p, b, { alone }) {
  const seed = Math.round(p.shellVariation) * 43;
  const rng = createRng(seed);
  // Rundt et foto ligger det alltid flere skjell
  const n = alone ? 1 : Math.max(isPhoto(p) ? 12 : 1, Math.round(p.count));
  const beach = n > 1 && p.arrange === 'beach';
  // Omtrent så høyt blir hvert skjell på arket. Det styrer hvor tett linjene kan ligge.
  const tall = Math.max(4, Math.min(b.h, Math.sqrt((b.w * b.h) / n)));
  const made = Array.from({ length: n }, (_, i) => {
    const kind = p.species === 'mixed' ? SHELL_KINDS[(i + Math.round(p.shellVariation) - 1) % SHELL_KINDS.length] : p.species;
    // Hvert skjell får sin egen alder, bredde, slitasje og tegning
    const own = createRng(seed + i * 17 + 3);
    const differ = n > 1 ? p.differPct / 100 : 0;
    const vary = (v, by, lo, hi) => Math.max(lo, Math.min(hi, v + own.range(-by, by) * differ));
    const mark = own.pick(SHELL_MARKS);
    const form = own.pick(SHELL_FANTASIES);
    const s = shell(kind, {
      ribs: Math.round(p.ribs), lines: p.lines, level: Number(p.detail), mm: tall / (beach ? 1.3 : 1), cells: p.shellFill !== 'none',
      view: p.view, age: vary(p.agePct / 100, 0.5, 0, 1), fat: vary(p.widthPct / 100, 0.14, 0.5, 1.6), wobble: vary(p.wobblePct / 100, 0.5, 0, 2), worn: vary(p.wornPct / 100, 0.35, 0, 1),
      marks: p.marks === 'none' && own.random() < differ * 0.4 ? mark : p.marks, fantasy: p.fantasy / 100, fantasyForm: p.fantasyForm === 'mixed' ? form : p.fantasyForm,
      rng: createRng(seed + i * 17), noise: createNoise(seed + i * 17),
    });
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
  const out = { rim: [], ribs: [], growth: [], marks: [], fine: [], cells: [], solids: [] };
  const add = (q) => {
    for (const key of ['rim', 'ribs', 'growth', 'marks', 'fine', 'cells']) out[key].push(...q[key]);
    out.solids.push(q);
  };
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
  parts: [['rim', 'Omriss'], ['ribs', 'Ribber og vegger', '#6b5646'], ['growth', 'Vekstlinjer', '#b07a4a'], ['fine', 'Fine detaljer', '#5f7f95'], ['marks', 'Tegninger på skallet', '#8a4f3d']],
  make, kind: 'shell', fillKey: 'shellFill', seedKey: 'shellVariation', minCell: 1.5, joined: true, photoRelief: { body: 0.8 },
});
