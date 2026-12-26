// core/naturePattern.js
// Felles for naturmønstre som kan tegnes eller leses fra et foto (barkbillespor, lav og skjell): feltene for lesing av
// foto og fyll, og selve sammensetningen av lagene. DOM-fri.

import { FILL_LABELS, FILL_PATTERNS, fillRings, insideRings } from './fillEngine.js';
import { isLit } from './light.js';
import { longGrain } from './longGrain.js';
import { createNoise } from './noise.js';
import { coverFill, ownFiller } from './ownFill.js';
import { joinSurface, readSurface, surfaceGrows } from './photoSurface.js';
import { subjectBox } from './splitPhoto.js';
import { createRng } from './prng.js';
import { relief } from './relief.js';
import { shadeLines } from './shade.js';
import { cutAway } from './woodDetails.js';
import { divide } from './woodFiction.js';

export const isPhoto = (p) => p.source === 'photo';
export const isDrawn = (p) => p.source !== 'photo';
/** Det tegnes et mønster, enten alene eller sammen med et foto. */
export const isShaped = (p) => isDrawn(p) || surfaceGrows(p);

const turned = (r) => r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - y * r[(i + 1) % r.length][0], 0) / 2;

/** Et felt som går rundt andre felt, får dem som hull, så fyllet ikke legges dobbelt. Ringer med motsatt retning er hull. */
export function withHoles(rings) {
  const list = rings.map((ring) => ({ ring, area: turned(ring) })).sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  const turn = Math.sign(list[0]?.area);
  return list.flatMap(({ ring, area }, i) => (Math.sign(area) !== turn ? [] : [[ring, ...list.slice(i + 1).filter((q) => insideRings([ring], ...q.ring[0])).map((q) => q.ring)]]));
}

/** Feltene for å lese et foto. heading: overskriften. area og tone: standardvalg. */
export const photoFields = ({ heading, area = 'whole', tone = 'auto', grow = 'Fiktiv del: mønsteret fortsetter utenfor fotoet', photoPct = 65 }) => [
  { type: 'heading', label: heading },
  { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: isPhoto },
  { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2.5, showIf: isPhoto },
  { key: 'tone', label: 'Linjene er', type: 'select', options: ['auto', 'light', 'dark'], labels: { auto: 'Finn det ut av bildet', light: 'Lysere enn resten', dark: 'Mørkere enn resten' }, default: tone, showIf: isPhoto },
  { key: 'area', label: 'Bildet viser', type: 'select', options: ['auto', 'subject', 'whole'], labels: { auto: 'Finn det ut av bildet', subject: 'Hele motivet mot en bakgrunn', whole: 'Et nærbilde uten bakgrunn' }, default: area, showIf: isPhoto },
  { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 2, showIf: isPhoto },

  { type: 'heading', label: 'Kun bilde eller fiktiv del' },
  { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'grow', 'split'], labels: { none: 'Kun bilde: bare det fotoet viser', grow, split: 'Fiktiv del: foto og fantasi på hver sin side' }, default: 'none', showIf: isPhoto, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
  { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: photoPct, showIf: surfaceGrows },
];

/** Feltene for fyll. key: for eksempel 'trackFill'. when(p): kan fyllet brukes nå? */
export const fillFields = (key, { share = false, when = () => true } = {}) => {
  const on = (p) => when(p) && p[key] !== 'none';
  return [
    { type: 'heading', label: 'Fyll' },
    { key, label: 'Fyll', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none', showIf: when },
    ...(share ? [{ key: `${key}Pct`, label: 'Andel felt som fylles (%)', type: 'range', min: 1, max: 100, step: 1, default: 50, showIf: on }] : []),
    { key: `${key}SpacingMm`, label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 0.8, showIf: on },
    { key: `${key}AngleDeg`, label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: on },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ];
};

/**
 * Lager generate(ctx) for et mønster.
 * @param {object} o
 *   parts: lagene i tegningen, [[nøkkel, navn, farge], …]. Det første er hovedlaget.
 *   make(p, b, { size, alone }): tegner i rammen b og gir { [nøkkel]: polylines, cells }. alone: ett motiv som fyller rammen.
 *   Med feltene fra lightFields gir make også solids: legemene som skyggelegges (core/shade.js), og eventuelt shadow: ferdige skyggestreker.
 *   photoRelief: valg til relief() for feltene som er lest i et foto, så de også kan skyggelegges.
 *   kind: navnet på det som leses, til info-boksen. fillKey, seedKey: navnene på parametrene. minCell: minste felt i fotoet (mm). joined: se subjectMask
 */
export function naturePattern({ parts, make, kind, fillKey, seedKey, minCell = 2.5, joined = false, photoRelief = null }) {
  return function generate(ctx) {
    const p = ctx.params;
    const b = ctx.boundsMm;
    const own = ownFiller(ctx);
    const seed = Math.round(p[seedKey]);
    const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
    const clip = (list) => (list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
    let lists;
    let cells = [];
    let fiction = [];
    let info;
    let shade = [];
    if (isDrawn(p)) {
      const q = make(p, b, { size: null, alone: false });
      lists = parts.map(([key]) => q[key] ?? []);
      cells = q.cells;
      if (isLit(p)) shade = [...(q.shadow ?? []), ...shadeLines(p, q.solids ?? [], { seed })];
    } else {
      const got = readSurface(p, b, ctx.imageSampler, { kind, gap: 0.4, minSize: minCell, cells: p[fillKey] !== 'none' || (photoRelief && isLit(p)), joined, progress: ctx.progress });
      info = got.info;
      lists = [[...got.rims, ...got.main], got.side, got.fine];
      if (p.fiction !== 'split') cells = withHoles(got.cells);
      if (photoRelief && isLit(p)) shade = shadeLines(p, relief(cells.map((rings) => ({ rings })), photoRelief), { seed });
      if (surfaceGrows(p)) ({ lists, fiction } = joinSurface(p, b, got, lists, (box) => {
        // Den fiktive halvdelen legges over motivet i fotoet, så de to sidene møtes
        const split = p.fiction === 'split';
        const [x0, y0, x1, y1] = split ? subjectBox(got) : [box.x, box.y, box.x + box.w, box.y + box.h];
        const q = make(p, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { size: got.size, alone: split });
        return divide(parts.flatMap(([key]) => q[key] ?? []), (x, y) => x >= box.x && y >= box.y && x <= box.x + box.w && y <= box.y + box.h, 0.6).yes;
      }));
    }
    const fills = [];
    const n = parts.length;
    if (p[fillKey] !== 'none') {
      const sp = p[`${fillKey}SpacingMm`];
      const deg = p[`${fillKey}AngleDeg`];
      const pattern = p[fillKey];
      const pick = createRng(seed + 700);
      for (const [ring, ...covers] of cells) {
        if (`${fillKey}Pct` in p && pick.random() >= p[`${fillKey}Pct`] / 100) continue;
        const guide = own.fill({
          to: fills, layer: p.partLayers ? n : 0, name: p.partLayers ? 'Fyll' : parts[0][1], color: p.partLayers ? '#9a8f80' : undefined, rings: [ring], pattern, spacing: sp, angle: (deg * Math.PI) / 180,
          draw: () => cutAway(pattern === 'grain' ? longGrain([ring], { spacing: sp, angle: (deg * Math.PI) / 180, noise: createNoise(seed) }) : fillRings([ring], { pattern, spacingMm: sp, angleDeg: deg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: pattern === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)), covers.map((q) => ({ ring: q }))),
        });
        if (guide) for (const q of covers) coverFill(guide, q);
      }
    }
    const weak = ['Svakere linjer', 'Fine detaljer'];
    const layers = [
      ...parts.map(([, name, color], i) => ({ layerIndex: i, name: isPhoto(p) && i ? weak[i - 1] : name, color, polylines: clip(lists[i] ?? []), ...(info && i === 0 && { photo: info }) })),
      { layerIndex: n, name: 'Fyll', color: '#9a8f80', polylines: clip(fills) },
      { layerIndex: n + 1, name: 'Fiktiv del', color: '#1f6f8b', polylines: clip(fiction) },
      { layerIndex: n + 2, name: 'Lys og skygge', color: '#4a4f57', polylines: clip(shade) },
    ];
    if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
    return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
  };
}
