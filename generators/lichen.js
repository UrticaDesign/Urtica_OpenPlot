// generators/lichen.js
// Lav på stein: kartlav, ringlav og bladlav, tegnet eller lest fra et foto.

import { lichens } from '../core/lichens.js';
import { fillFields, isPhoto, isShaped, naturePattern, photoFields } from '../core/naturePattern.js';
import { createNoise } from '../core/noise.js';
import { surfaceGrows } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { isLit, lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';

const is = (...kinds) => (p) => isShaped(p) && kinds.includes(p.kind);

export const meta = {
  id: 'lichen',
  name: 'Lav på stein',
  category: 'Natur og kultur',
  maxLayers: 7, // også «Lys og skygge»
  seedless: true, // «Variant av laven» bestemmer i stedet
  usesImage: isPhoto,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Kartlav', params: {} },
    { name: 'Ringlav', params: { kind: 'rings', patchMm: 55 } },
    { name: 'Bladlav med skåler', params: { kind: 'leafy', patchMm: 50 } },
    { name: 'Tre slags lav', params: { kind: 'mixed', coverPct: 100 } },
    { name: 'Svart kart', params: { detail: '1', edgeMm: 0, lichenFill: 'parallel' } },
    { name: 'Lav i virvler', params: { kind: 'rings', patchMm: 80, fantasy: 90 } },
    { name: 'Eget foto av lav', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Laven kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'kind', label: 'Slags lav', type: 'select', options: ['map', 'rings', 'leafy', 'mixed'], labels: { map: 'Kartlav: små ruter med svart kant rundt', rings: 'Ringlav: fliker i ringer', leafy: 'Bladlav: runde fliker med skåler i midten', mixed: 'Alle tre på samme stein' }, default: 'map', showIf: isShaped, help: 'Når flekker med kartlav møtes, ligner de et kart med svarte grenser. Størrelser og antall er anslag.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare omrisset', 2: 'Nivå 2: store ruter og fliker', 3: 'Nivå 3: også små ruter og midtlinjer', 4: 'Nivå 4: også prikker på overflaten' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store ark.',
    },
    { key: 'patchMm', label: 'Størrelse på de største flekkene (mm)', type: 'range', min: 8, max: 250, step: 1, default: 65, showIf: isShaped },
    { key: 'coverPct', label: 'Hvor mye av steinen som er dekket (%)', type: 'range', min: 5, max: 100, step: 1, default: 90, showIf: isShaped },
    { key: 'areoleMm', label: 'Størrelse på rutene (mm)', type: 'range', min: 1.5, max: 20, step: 0.1, default: 4, showIf: is('map', 'mixed') },
    { key: 'lobeMm', label: 'Bredde på flikene (mm)', type: 'range', min: 1.5, max: 25, step: 0.1, default: 4.5, showIf: is('rings', 'leafy', 'mixed') },
    { key: 'fruitPct', label: 'Frukter, som svarte prikker eller skåler (%)', type: 'range', min: 0, max: 100, step: 1, default: 45, showIf: is('map', 'leafy', 'mixed') },
    { key: 'lichenVariation', label: 'Variant av laven', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: isShaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped, help: 'Rutene blir vekstringer, og flikene virvler rundt midten.' },

    { type: 'heading', label: 'Form på laven' },
    { key: 'edgeMm', label: 'Bredde på den svarte kanten (mm)', type: 'range', min: 0, max: 8, step: 0.1, default: 1.4, showIf: is('map', 'mixed'), help: 'Kanten tegnes med streker så tett at de flyter sammen.' },
    { key: 'unevenPct', label: 'Ulik størrelse (%)', type: 'range', min: 0, max: 100, step: 1, default: 60, showIf: isShaped },

    ...photoFields({ heading: 'Lese laven i fotoet', grow: 'Fiktiv del: laven vokser videre utenfor fotoet' }),
    ...lightFields(),
    ...fillFields('lichenFill', { share: true }),
  ],
};

function make(p, b) {
  const seed = Math.round(p.lichenVariation) * 61;
  return lichens(b, {
    kind: p.kind, size: p.patchMm / 2, cover: p.coverPct / 100, uneven: p.unevenPct / 100, areole: p.areoleMm, edge: p.edgeMm, fruits: p.fruitPct / 100, lobe: p.lobeMm,
    level: Number(p.detail), fantasy: p.fantasy / 100, shift: Math.round(p.lichenVariation) - 1, rng: createRng(seed), noise: createNoise(seed),
  });
}

export const generate = naturePattern({
  parts: [['main', 'Omriss'], ['parts', 'Ruter og fliker', '#7d8a2e'], ['dark', 'Svart kant og frukter', '#2b2b2b'], ['fine', 'Fine detaljer', '#8a8f80']],
  make: (p, b) => {
    const q = make(p, b);
    return { ...q, cells: q.cells.map((r) => [r]), solids: isLit(p) ? relief(q.cells.map((r) => ({ rings: [r] }))) : [] };
  },
  kind: 'lichen', photoRelief: {}, fillKey: 'lichenFill', seedKey: 'lichenVariation',
});
