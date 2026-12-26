// generators/feathers.js
// Fjær fra navngitte fugler og to fjærkledde dinosaurer, tegnet stråle for stråle ut fra skaftet, eller lest fra et foto.

import { boneSolid } from '../core/boneShade.js';
import { FEATHERS, FEATHER_FANTASIES, FEATHER_KINDS, feather, moveFeather, placeFeather } from '../core/feathers.js';
import { gridSpots } from '../core/gridSpots.js';
import { fillFields, isPhoto, isShaped, naturePattern, photoFields } from '../core/naturePattern.js';
import { isLit, lightFields } from '../core/light.js';
import { createNoise } from '../core/noise.js';
import { surfaceGrows } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { cutAway } from '../core/woodDetails.js';

const LABELS = {
  jay: 'Nøtteskrike: blå, stripet dekkfjær', magpie: 'Skjære: lang håndsvingfjær med hvitt felt', woodpigeon: 'Ringdue: halefjær med mørkt bånd', woodpecker: 'Flaggspett: svart med hvite flekker',
  greenwoodpecker: 'Grønnspett: grønn og svart med hvite bånd', goldfinch: 'Stillits: gult vingebånd', mallard: 'Stokkand: blått vingespeil', pheasant: 'Fasan: lang, spiss halefjær med tverrbånd',
  tawnyowl: 'Kattugle: brede bånd og myk kant', eagleowl: 'Hubro: bånd og kam på forkanten', buzzard: 'Musvåk: innsnitt i fanen og mørk ende', peacock: 'Påfugl: løse stråler og øye',
  ostrich: 'Struts: løs og bølgende', down: 'Ærfugl: dun uten fane', microraptor: 'Microraptor: dinosaur med svingfjær', caudipteryx: 'Caudipteryx: dinosaur med båndet halefjær', mixed: 'Ulike fjær på samme ark',
};
const FORMS = { curl: 'Endene ruller seg til spiraler', fern: 'Fanen deler seg som et bregneblad', flame: 'Fjæren slår som en flamme', eyes: 'Påfugløyne i fanen' };
const drawnMany = (p) => !isPhoto(p) && p.count > 1;
const arranged = (...kinds) => (p) => drawnMany(p) && kinds.includes(p.arrange);
// Fargelagene når ulike arter ligger på samme ark
const HUES = [
  ['blue', 'Blå felt', '#2b5fb0', ['jay', 'mallard', 'microraptor']],
  ['green', 'Grønne felt', '#3f7f52', ['magpie', 'greenwoodpecker', 'peacock']],
  ['warm', 'Gule og brune felt', '#b5732c', []],
  ['grey', 'Grå felt', '#6f7f90', ['woodpigeon']],
];
const hueOf = (kind) => (HUES.find((h) => h[3].includes(kind)) ?? HUES[2])[0];
const mixedColors = (p) => p.species === 'mixed' && p.manyColors;

export const meta = {
  id: 'feathers',
  name: 'Fjær',
  category: 'Natur og kultur',
  seedless: true, // «Variant av fjæren» bestemmer i stedet
  usesImage: isPhoto,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  maxLayers: 12,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Fjær fra nøtteskrike', params: {} },
    { name: 'Uglefjær', params: { species: 'tawnyowl' } },
    { name: 'Påfuglfjær', params: { species: 'peacock' } },
    { name: 'Fjærsamling', params: { species: 'mixed', count: 12, barbMm: 0.9 } },
    { name: 'Krans av fjær', params: { species: 'woodpecker', count: 22, arrange: 'wreath', overlapPct: 70 } },
    { name: 'Fantasifjær', params: { species: 'greenwoodpecker', fantasy: 80, fantasyForm: 'curl' } },
    { name: 'Eget foto av en fjær', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Fjærene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn' },
    { key: 'species', label: 'Art', type: 'select', options: [...FEATHER_KINDS, 'mixed'], labels: LABELS, default: 'jay', onPick: { mixed: { count: { min: 9 } } }, showIf: isShaped, help: 'Formen og mønsteret følger beskrivelser av arten. Målene er anslag, og fargene på dinosaurene er bare delvis kjent.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: omriss og mønster', 2: 'Nivå 2: også stråler og dun', 3: 'Nivå 3: tettere stråler', 4: 'Nivå 4: også fine bistråler i dunene' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj. Nivå 4 passer til en tynn penn og store fjær.',
    },
    { key: 'count', label: 'Antall fjær', type: 'range', min: 1, max: 40, step: 1, default: 1, showIf: isShaped },
    { key: 'arrange', label: 'Plassering', type: 'select', options: ['rows', 'fan', 'wreath', 'fallen'], labels: { rows: 'På rekke, som i en samling', fan: 'Vifte, som i en vinge eller hale', wreath: 'Krans', fallen: 'Strødd utover' }, default: 'rows', showIf: drawnMany },
    { key: 'barbMm', label: 'Avstand mellom strålene (mm)', type: 'range', min: 0.4, max: 4, step: 0.05, default: 1.1, showIf: isShaped },
    { key: 'featherVariation', label: 'Variant av fjæren', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: isShaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped },
    { key: 'fantasyForm', label: 'Slags fantasi', type: 'select', options: FEATHER_FANTASIES, labels: FORMS, default: 'curl', showIf: (p) => isShaped(p) && p.fantasy > 0 },

    ...lightFields(),

    { type: 'heading', label: 'Form på fjæren' },
    { key: 'naturalPct', label: 'Naturlig variasjon (%)', type: 'range', min: 0, max: 200, step: 5, default: 60, showIf: isShaped, help: 'Hvor ulike fjærene er i bredde, bøy og mønster.' },
    { key: 'wornPct', label: 'Slitasje og glipper i fanen (%)', type: 'range', min: 0, max: 100, step: 1, default: 10, showIf: isShaped },
    { key: 'bendDeg', label: 'Ekstra bøy (°)', type: 'range', min: -90, max: 90, step: 1, default: 0, showIf: isShaped },
    { key: 'widePct', label: 'Bredde på fanen (%)', type: 'range', min: 40, max: 220, step: 5, default: 100, showIf: isShaped },
    { key: 'fluffPct', label: 'Dun nederst (%)', type: 'range', min: 0, max: 200, step: 5, default: 100, showIf: (p) => isShaped(p) && !['peacock', 'ostrich', 'down'].includes(p.species) },
    { key: 'dense', label: 'Tetthet i mørke felt', type: 'range', min: 2, max: 5, step: 1, default: 3, showIf: isShaped, help: 'Hvor mange ganger tettere strålene ligger i mørke felt og fargefelt.' },
    { key: 'manyColors', label: 'Flere farger i fargefeltene', type: 'checkbox', default: true, showIf: (p) => isShaped(p) && p.species === 'mixed', help: 'Blått, grønt, brunt og grått får hvert sitt lag. Slå av for å tegne alle fargefeltene med én penn.' },
    { key: 'turnDeg', label: 'Drei hver fjær (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: isShaped },
    { key: 'airPct', label: 'Luft mellom fjærene (%)', type: 'range', min: 0, max: 60, step: 1, default: 10, showIf: arranged('rows') },
    { key: 'spreadDeg', label: 'Åpning på viften (°)', type: 'range', min: 10, max: 320, step: 5, default: 130, showIf: arranged('fan') },
    { key: 'overlapPct', label: 'Overlapp (%)', type: 'range', min: 0, max: 100, step: 1, default: 50, showIf: arranged('wreath', 'fallen') },

    ...photoFields({ heading: 'Lese fjæren i fotoet', area: 'auto', grow: 'Fiktiv del: flere fjær rundt fotoet' }),
    ...fillFields('featherFill'),
  ],
};

const PARTS = ['main', 'barbs', 'dark', 'gleam', 'down'];
const RAD = Math.PI / 180;
const spin = (a, [x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

function make(p, b, { alone }) {
  const seed = Math.round(p.featherVariation) * 59;
  const n = alone ? 1 : Math.round(p.count);
  const arrange = n > 1 ? p.arrange : 'rows';
  const kindOf = (i) => (p.species === 'mixed' ? FEATHER_KINDS[(i * 5 + Math.round(p.featherVariation) - 1) % FEATHER_KINDS.length] : p.species);
  const one = (i, size, quick) => feather(kindOf(i), {
    size, level: quick ? 1 : Number(p.detail), barbMm: quick ? size / 25 : p.barbMm, natural: p.naturalPct / 100, worn: p.wornPct / 100, bend: p.bendDeg * RAD, wide: p.widePct / 100,
    fluff: p.fluffPct / 100, dense: Math.round(p.dense), fantasy: p.fantasy / 100, form: p.fantasyForm, rng: createRng(seed + i * 17), noise: createNoise(seed + i * 17),
  });
  // Grove utgaver med lengde 1 sier hvor stor plass hver fjær tar. Dunene stikker litt lenger ut enn omrisset.
  const rough = Array.from({ length: n }, (_, i) => one(i, 1, true));
  const points = (f) => [f.ring, ...f.main, ...f.barbs, ...f.dark, ...f.down].flat();
  const frame = (pts) => pts.reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
  const turn = p.turnDeg * RAD;
  const dice = createRng(seed + 5);
  let placed;
  let above = (i) => Array.from({ length: n - 1 - i }, (_, k) => i + 1 + k); // hvilke fjær ligger oppå fjær i?

  if (arrange === 'rows') {
    const frames = rough.map((f) => frame(points(placeFeather(f, { x: 0, y: 0, a: turn })))).map(([x0, y0, x1, y1]) => ({ w: x1 - x0, h: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2 }));
    const spots = gridSpots(b, n, frames.reduce((m, f) => m + f.h / f.w, 0) / n, n > 1 ? 1 - p.airPct / 100 : 1);
    above = () => [];
    placed = frames.map((f, i) => {
      const L = Math.min(spots[i].w / f.w, spots[i].h / f.h) * 0.97;
      const q = one(i, L);
      const [cx, cy] = [(rough[i].box[0] + rough[i].box[2]) / 2, (rough[i].box[1] + rough[i].box[3]) / 2];
      return moveFeather(q, ([x, y]) => {
        const [u, v] = spin(turn, [x - cx * L, y - cy * L]);
        return [spots[i].x + u - f.x * L, spots[i].y + v - f.y * L];
      });
    });
  } else {
    // Hver fjær får et sted, en vinkel og en lengde i fjærlengder. Så passes helheten inn i rammen.
    let spots;
    if (arrange === 'fan') {
      const spread = p.spreadDeg * RAD;
      const list = Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * spread + dice.range(-1, 1) * (spread / n) * 0.12 * (p.naturalPct / 100));
      // De ytterste ligger underst, og den midterste øverst
      list.sort((q, r) => Math.abs(r) - Math.abs(q));
      spots = list.map((a) => ({ x: Math.sin(a) * 0.12, y: -Math.cos(a) * 0.12, a: a + turn, size: 1 }));
    } else if (arrange === 'wreath') {
      const step = 0.5 - 0.42 * (p.overlapPct / 100);
      const R = Math.max(0.3, (n * step) / (Math.PI * 2));
      spots = Array.from({ length: n }, (_, i) => {
        const t = (i / n) * Math.PI * 2 + dice.range(-1, 1) * 0.04 * (p.naturalPct / 100);
        // Fjæren følger ringen og heller litt utover. Neste fjær ligger under posen til den forrige.
        return { x: Math.cos(t) * R, y: Math.sin(t) * R, a: t + Math.PI - 0.28 + turn + dice.range(-1, 1) * 0.07 * (p.naturalPct / 100), size: 1 };
      });
      above = (i) => Array.from({ length: Math.floor((n - 1) / 2) }, (_, k) => (i + 1 + k) % n);
    }
    if (spots) {
      const all = frame(spots.flatMap((s, i) => points(rough[i]).map((q) => spin(s.a, q)).map(([x, y]) => [x + s.x, y + s.y])));
      const L = Math.min(b.w / (all[2] - all[0]), b.h / (all[3] - all[1])) * 0.97;
      const [ox, oy] = [b.x + b.w / 2 - ((all[0] + all[2]) / 2) * L, b.y + b.h / 2 - ((all[1] + all[3]) / 2) * L];
      placed = spots.map((s, i) => moveFeather(one(i, L), (q) => {
        const [x, y] = spin(s.a, q);
        return [x + s.x * L + ox, y + s.y * L + oy];
      }));
    } else {
      // Strødd: hver fjær får sin egen vinkel, og holder avstand så langt det går
      const base = Math.min(Math.sqrt((b.w * b.h) / n) * (0.85 + 0.9 * (p.overlapPct / 100)), Math.max(b.w, b.h));
      const taken = [];
      placed = rough.map((f, i) => {
        const a = dice.range(-Math.PI, Math.PI) + turn;
        const [x0, y0, x1, y1] = frame(points(placeFeather(f, { x: 0, y: 0, a })));
        const L = Math.min(base * dice.range(0.8, 1.15), (b.w * 0.97) / (x1 - x0), (b.h * 0.97) / (y1 - y0));
        const axis = [Math.sin(a) * L * 0.3, -Math.cos(a) * L * 0.3];
        let best = null;
        for (let k = 0; k < 60; k++) {
          const at = [dice.range(b.x - x0 * L, b.x + b.w - x1 * L), dice.range(b.y - y0 * L, b.y + b.h - y1 * L)];
          const own = [-1, 0, 1].map((s) => [at[0] + axis[0] * s, at[1] + axis[1] * s]);
          const free = Math.min(...taken.flatMap((q) => own.map((o) => Math.hypot(o[0] - q[0], o[1] - q[1]))), 1e6);
          if (!best || free > best.free) best = { free, at, own };
        }
        taken.push(...best.own);
        const [cx, cy] = [(f.box[0] + f.box[2]) / 2, (f.box[1] + f.box[3]) / 2];
        return moveFeather(one(i, L), ([x, y]) => {
          const [u, v] = spin(a, [x - cx * L, y - cy * L]);
          return [best.at[0] + u, best.at[1] + v];
        });
      });
    }
  }

  // Fjæren er svakt hvelvet: høyest langs skaftet og lavest i kanten
  const solids = isLit(p) ? [boneSolid(placed.map((f) => ({ ring: f.ring, holes: [], big: false, relief: 0.6 })).reverse())] : [];
  const out = { cells: [], solids };
  placed.forEach((f, i) => {
    const covers = above(i).map((k) => placed[k].ring);
    const holes = covers.map((ring) => ({ ring }));
    for (const key of PARTS) {
      const to = key === 'gleam' && mixedColors(p) ? hueOf(kindOf(i)) : key;
      out[to] = [...(out[to] ?? []), ...cutAway(f[key], holes, 0.3)];
    }
    out.cells.push(...f.cells.map((ring) => [ring, ...covers]));
  });
  return out;
}

const partsOf = (p) => [
  ['main', 'Skaft og omriss'], ['barbs', 'Fjærstråler', '#8a8176'], ['dark', 'Mørke felt', '#2b2622'],
  ...(mixedColors(p) ? HUES : [['gleam', 'Fargefelt', FEATHERS[p.species]?.gleam ?? '#96622f']]),
  ['down', 'Dun', '#a7a096'],
];

export const generate = (ctx) => naturePattern({ parts: partsOf(ctx.params), make, kind: 'feather', fillKey: 'featherFill', seedKey: 'featherVariation', minCell: 1.5, joined: true, photoRelief: { body: 0.3 } })(ctx);
