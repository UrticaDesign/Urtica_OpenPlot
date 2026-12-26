// generators/seaUrchins.js
// Kråkeboller (søpindsvin) og slektningene: sjømus, sanddollar, sjøstjerner, slangestjerner og sjøliljer. Navngitte arter,
// nålevende og fossile, tegnet del for del med lys fra valgt retning, eller lest fra et foto.

import { boneSolid, edgeShade } from '../core/boneShade.js';
import { gridSpots } from '../core/gridSpots.js';
import { isLit, lightFields, lightFrom } from '../core/light.js';
import { fillFields, isPhoto, isShaped, naturePattern, photoFields } from '../core/naturePattern.js';
import { createNoise } from '../core/noise.js';
import { surfaceGrows } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { STARS, star } from '../core/seaStars.js';
import { URCHINS, URCHIN_VIEWS, urchin } from '../core/seaUrchins.js';
import { stoneAround } from '../core/stoneSlab.js';
import { cutAway } from '../core/woodDetails.js';

export const SEA_KINDS = [...Object.keys(URCHINS), ...Object.keys(STARS)];
export const SEA_FANTASIES = ['rays', 'twist', 'twigs', 'curls'];
const FOSSILS = SEA_KINDS.filter((k) => (URCHINS[k] ?? STARS[k]).fossil);
const MIXES = { urchins: Object.keys(URCHINS), stars: Object.keys(STARS), fossils: FOSSILS, mixed: SEA_KINDS };
const LABELS = {
  green: 'Grønn kråkebolle (Strongylocentrotus droebachiensis)', edible: 'Rød kråkebolle (Echinus esculentus)', diadema: 'Diademkråkebolle med lange pigger (Diadema setosum)', pencil: 'Piggkråkebolle med få, lange pigger (Cidaris cidaris)', slate: 'Griffelkråkebolle med tykke pigger (Heterocentrotus mamillatus)',
  tylocidaris: 'Tylocidaris, med klubbepigger (fossil)', heart: 'Sjømus (Echinocardium cordatum)', micraster: 'Micraster, en sjømus (fossil)', echinocorys: 'Echinocorys, høy som en hjelm (fossil)', dollar: 'Sanddollar med hull (Mellita quinquiesperforata)',
  asterias: 'Vanlig korstroll (Asterias rubens)', crossaster: 'Piggsolstjerne (Crossaster papposus)', ophiothrix: 'Slangestjerne (Ophiothrix fragilis)', medusa: 'Medusahode (Gorgonocephalus caputmedusae)', antedon: 'Fjærstjerne (Antedon bifida)',
  encrinus: 'Encrinus, en sjølilje (fossil)', pentacrinites: 'Pentacrinites, en sjølilje (fossil)',
  urchins: 'Ulike kråkeboller på samme ark', stars: 'Ulike stjerner og sjøliljer på samme ark', fossils: 'Ulike fossiler på samme ark', mixed: 'Alle artene på samme ark',
};
const FORMS = { rays: 'Et annet antall stråler enn fem', twist: 'Vridd som en spiral', twigs: 'Piggene og armene får kvister', curls: 'Piggene og armene ender i spiraler' };
const drawnMany = (p) => !isPhoto(p) && p.count > 1;
const hasTest = (p) => isShaped(p) && !STARS[p.species] && p.species !== 'stars';

export const meta = {
  id: 'seaUrchins',
  name: 'Kråkeboller og sjøstjerner',
  category: 'Natur og kultur',
  seedless: true, // «Variant av dyret» bestemmer i stedet
  usesImage: isPhoto,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  maxLayers: 12,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Kråkebolle med pigger', params: {} },
    { name: 'Skall uten pigger', params: { species: 'edible', spines: 'bare', shade: 'form' } },
    { name: 'Sanddollar', params: { species: 'dollar' } },
    { name: 'Medusahode', params: { species: 'medusa' } },
    { name: 'Sjøstjerner på rekke', params: { species: 'asterias', count: 9, naturalPct: 120 } },
    { name: 'Fossiler i stein', params: { species: 'fossils', count: 6, stone: true } },
    { name: 'Eget foto av en kråkebolle', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Dyrene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn' },
    { key: 'species', label: 'Art', type: 'select', options: [...SEA_KINDS, ...Object.keys(MIXES)], labels: LABELS, default: 'green', onPick: { urchins: { count: { min: 9 } }, stars: { count: { min: 6 } }, fossils: { count: { min: 6 } }, mixed: { count: { min: 12 } } }, showIf: isShaped, help: 'Alle er pigghuder, og nesten alle har fem stråler. Antall armer, blader og hull følger kildene. Formene er tegnet for programmet, og er anslag.' },
    { key: 'spines', label: 'Pigger på skallet', type: 'select', options: ['species', 'full', 'some', 'bare'], labels: { species: 'Slik arten kjennes best igjen', full: 'Med pigger', some: 'Pigger på den ene siden', bare: 'Uten pigger' }, default: 'species', showIf: hasTest, help: 'Tomme skall på stranda har mistet piggene. Da synes platene, knutene og porene.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: omriss og store pigger', 2: 'Nivå 2: også plater', 3: 'Nivå 3: også porer og små knuter', 4: 'Nivå 4: også de minste porene' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj eller mange dyr. Nivå 4 passer til en tynn penn og ett stort dyr.',
    },
    { key: 'count', label: 'Antall dyr', type: 'range', min: 1, max: 30, step: 1, default: 1, showIf: isShaped },
    { key: 'seaVariation', label: 'Variant av dyret', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: isShaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped },
    { key: 'fantasyForm', label: 'Slags fantasi', type: 'select', options: SEA_FANTASIES, labels: FORMS, default: 'rays', showIf: (p) => isShaped(p) && p.fantasy > 0 },

    ...lightFields(),

    { type: 'heading', label: 'Form på dyret' },
    { key: 'view', label: 'Skallet sees', type: 'select', options: URCHIN_VIEWS, labels: { species: 'Slik arten kjennes best igjen', top: 'Rett ovenfra', side: 'Fra siden', under: 'Fra undersiden, med munnen', tilted: 'På skrå' }, default: 'species', showIf: hasTest },
    { key: 'longPct', label: 'Lengde på pigger og armer (%)', type: 'range', min: 30, max: 200, step: 5, default: 100, showIf: isShaped },
    { key: 'naturalPct', label: 'Naturlig variasjon (%)', type: 'range', min: 0, max: 200, step: 5, default: 60, showIf: isShaped, help: 'Hvor ulike dyrene er i form og stilling. En sjøstjerne kan også ha en arm som er i ferd med å vokse ut igjen.' },
    { key: 'missingPct', label: 'Pigger og armer som mangler (%)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: isShaped },
    { key: 'stone', label: 'Fossil i en steinplate', type: 'checkbox', default: false, showIf: isShaped },
    { key: 'gapMm', label: 'Minste avstand mellom fine streker (mm)', type: 'range', min: 0.3, max: 2, step: 0.05, default: 0.55, showIf: isShaped },
    { key: 'turnDeg', label: 'Drei hvert dyr (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: isShaped },
    { key: 'airPct', label: 'Luft mellom dyrene (%)', type: 'range', min: 0, max: 60, step: 1, default: 12, showIf: drawnMany },

    ...photoFields({ heading: 'Lese dyret i fotoet', area: 'auto', grow: 'Fiktiv del: flere dyr rundt fotoet' }),
    ...fillFields('seaFill'),
  ],
};

const boxOf = (lists) => {
  const m = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pl of lists) for (const [x, y] of pl) {
    if (x < m[0]) m[0] = x;
    if (y < m[1]) m[1] = y;
    if (x > m[2]) m[2] = x;
    if (y > m[3]) m[3] = y;
  }
  return m;
};
const everyLine = (parts) => parts.flatMap((q) => [...(q.ring ? [q.ring] : []), ...q.lines.map(([, pl]) => pl)]);

function make(p, b, { alone }) {
  const seed = Math.round(p.seaVariation) * 67;
  const n = alone ? 1 : Math.round(p.count);
  const level = Number(p.detail);
  const turn = (p.turnDeg * Math.PI) / 180;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const spin = ([x, y]) => [x * c - y * s, x * s + y * c];
  const inner = p.stone ? { x: b.x + b.w * 0.07, y: b.y + b.h * 0.07, w: b.w * 0.86, h: b.h * 0.86 } : b;
  const kinds = MIXES[p.species];
  const kindOf = (i) => (kinds ? kinds[(i + Math.round(p.seaVariation) - 1) % kinds.length] : p.species);
  const one = (i, mm, quick) => {
    const kind = kindOf(i);
    const options = {
      mm, level: quick ? 1 : level, dressed: p.spines, view: p.view, missing: p.missingPct / 100, natural: p.naturalPct / 100, fantasy: p.fantasy / 100, form: p.fantasy > 0 ? p.fantasyForm : '', long: p.longPct / 100, gap: p.gapMm,
      rng: createRng(seed + i * 13), noise: createNoise(seed + i * 13),
    };
    return URCHINS[kind] ? urchin(kind, options) : star(kind, options);
  };
  const size = (box) => [box[2] - box[0], box[3] - box[1]];
  // Først en grov utgave som sier hvor stor plass dyret tar, så den endelige med riktig mengde detaljer
  const rough = Array.from({ length: n }, (_, i) => size(boxOf(everyLine(one(i, 16, true)).map((pl) => pl.map(spin)))));
  const spots = gridSpots(inner, n, rough.reduce((m, [w, h]) => m + h / w, 0) / n, n > 1 ? 1 - p.airPct / 100 : 1);

  const lit = isLit(p);
  const sun = lightFrom(p.lightDeg, p.lightHeightDeg);
  const low = Math.hypot(sun[0], sun[1]);
  const light = low > 0.01 ? [sun[0] / low, sun[1] / low] : [0, -1];
  const tone = lit ? Math.min(1.3, (0.78 * low * p.shadePct) / 100) : 0;
  const out = { main: [], knobs: [], spines: [], fine: [], stone: [], cells: [], shadow: [], solids: [] };
  const every = [];
  for (let i = 0; i < n; i++) {
    const { w, h, x, y } = spots[i];
    const guess = Math.min(w / rough[i][0], h / rough[i][1]) * 0.98;
    const parts = one(i, guess, false);
    const box = boxOf(everyLine(parts).map((pl) => pl.map(spin)));
    const k = Math.min(w / (box[2] - box[0]), h / (box[3] - box[1])) * 0.98;
    const [cx, cy] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const place = (q) => {
      const [u, v] = spin(q);
      return [x + (u - cx) * k, y + (v - cy) * k];
    };
    const rng = createRng(seed + 700 + i);
    const front = [];
    for (const q of parts.sort((a1, a2) => a2.z - a1.z)) {
      const ring = q.ring?.map(place);
      const holes = (q.holes ?? []).map((l) => l.map(place));
      const put = (key, lines, shortest = 0.25) => out[key].push(...cutAway(lines, front, shortest));
      if (ring && !q.body) put(q.key ?? 'main', [ring]);
      for (const [key, pl] of q.lines) put(key, [pl.map(place)]);
      if (!ring) continue;
      // Pigger og ledd får korte streker fra kanten. Skallet og de store flatene skraveres som en form i rommet.
      if (lit && p.shade !== 'dots' && !q.round) put('shadow', edgeShade(ring, { light, spacing: p.shadeSpacingMm, tone, rng }));
      if (p.seaFill !== 'none' && (q.round || q.key === 'spines')) {
        const mine = boxOf([ring]);
        out.cells.push([ring, ...front.filter((f) => f.box[0] <= mine[2] && mine[0] <= f.box[2] && f.box[1] <= mine[3] && mine[1] <= f.box[3]).map((f) => f.ring), ...holes]);
      }
      front.push({ ring, holes, box: boxOf([ring]), part: q });
    }
    if (lit && front.length) {
      const [dx, dy] = [cx, cy];
      const back = (X, Y) => {
        const [u, v] = [(X - x) / k + dx, (Y - y) / k + dy];
        return [u * c + v * s, -u * s + v * c];
      };
      const solid = front.map(({ ring, holes, part }) => {
        if (part.facing) {
          return { ring, holes, open: true, lift: k * part.base, facing: (X, Y) => {
            const got = part.facing(...back(X, Y));
            return got && { n: [...spin(got.n), got.n[2]], z: got.z * k };
          } };
        }
        // Piggene er høyere enn skallet under. Uten prikker har de allerede fått strekene sine.
        const lift = part.round ? 0 : liftOf(part.z, k);
        return { ring, holes, relief: part.round ? 0.55 : 0.9, lift, ...(p.shade !== 'dots' && !part.round && { n: sun }) };
      });
      out.solids.push(boneSolid(solid));
    }
    every.push(...front);
  }
  if (p.stone && every.length) out.stone = stoneAround(b, every, seed + 800, level);
  return out;
}
const liftOf = (z, k) => Math.max(0, Math.min(0.9, z > 1 ? z - 2 + 0.7 : 0.05)) * k;

export const generate = naturePattern({
  parts: [['main', 'Omriss og plater'], ['knobs', 'Små knuter', '#8a6a3c'], ['spines', 'Pigger og finner', '#4a5a78'], ['fine', 'Fine detaljer', '#8a7d6c'], ['stone', 'Stein', '#a08a6c']],
  make, kind: 'urchin', fillKey: 'seaFill', seedKey: 'seaVariation', minCell: 1.5, joined: true, photoRelief: { body: 0.8 },
});
