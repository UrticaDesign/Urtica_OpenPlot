// generators/cones.js
// Kongler: skjellene sitter i spiraler som krysser hverandre med Fibonacci-tall. Tegnes i tre dimensjoner etter
// art, åpning og helling, eller leses fra et foto. Skjell, skjold, riller og spiraler får hvert sitt lag.

import { CONES, CONE_FANTASIES, CONE_TIPS, makeCone } from '../core/cones.js';
import { echoRings } from '../core/echoRings.js';
import { FILL_LABELS, FILL_PATTERNS, fillRings } from '../core/fillEngine.js';
import { awayFrom, dropEchoes } from '../core/fold.js';
import { gridSpots } from '../core/gridSpots.js';
import { createNoise } from '../core/noise.js';
import { coverFill, ownFiller } from '../core/ownFill.js';
import { readLines } from '../core/photoLines.js';
import { cellAt } from '../core/photoPlace.js';
import { createRng } from '../core/prng.js';
import { fitTo, sides, subjectBox } from '../core/splitPhoto.js';
import { cutAway } from '../core/woodDetails.js';
import { divide } from '../core/woodFiction.js';
import { lightFields } from '../core/light.js';
import { relief } from '../core/relief.js';
import { shadeLayer } from '../core/shade.js';

const photo = (p) => p.source === 'photo';
const drawn = (p) => p.source !== 'photo';
const grows = (p) => photo(p) && (p.fiction ?? 'none') !== 'none';
const shaped = (p) => drawn(p) || p.fiction === 'split'; // det tegnes en kongle
const LABELS = { pine: 'Furu: skjell med skjold og navle', corsican: 'Korsikansk furu: stor og skjev kongle', lodgepole: 'Vrifuru: skjell med pigg', spruce: 'Gran: lang kongle med tynne skjell', sitka: 'Sitkagran: kortere, med krøllete kant', larch: 'Lerk: liten kongle med runde skjell', japlarch: 'Japansk lerk: kanten bøyer seg utover', douglas: 'Douglasgran: tretungede dekkblad', noblefir: 'Nobeledelgran: store dekkblad som bøyer seg ned', hemlock: 'Hemlokk: liten kongle med få skjell', cedar: 'Seder: tønneformet med brede skjell', mixed: 'Ulike kongler på samme ark' };
const PAIRS = { auto: null, '3:5': [3, 5], '5:8': [5, 8], '8:13': [8, 13], '13:21': [13, 21] };

export const meta = {
  id: 'cones',
  name: 'Kongler',
  category: 'Natur og kultur',
  maxLayers: 7, // også «Lys og skygge»
  seedless: true, // «Variant av kongla» bestemmer i stedet
  usesImage: photo,
  wholeSheet: grows,
  readsRawImage: true,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Furukongle', params: {} },
    { name: 'Åpen grankongle', params: { species: 'spruce', openPct: 60, detail: '2', shade: 'form' } },
    { name: 'Gammel, slitt kongle', params: { species: 'corsican', openPct: 45, naturalPct: 100, wornPct: 60 } },
    { name: 'Elleve arter', params: { species: 'mixed', count: 11, detail: '2' } },
    { name: 'Kongle med ruller', params: { fantasy: 100, detail: '2' } },
    { name: 'Kongle som blomst', params: { fantasy: 100, fantasyForm: 'petal', openPct: 60, tiltDeg: 60 } },
    { name: 'Eget foto av en kongle', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Kongla kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut etter art', photo: 'Leses fra et foto' }, default: 'drawn', noRandom: true },
    { key: 'species', label: 'Art', type: 'select', options: [...Object.keys(CONES), 'mixed'], labels: LABELS, default: 'pine', onPick: { mixed: { count: { min: 11 } } }, showIf: shaped, help: 'Spiralene er målt i kilden for svartfuru (8 og 13) og lerk (5 og 8). Resten av formen er anslag.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare skjellene', 2: 'Nivå 2: også skjold og dekkblad', 3: 'Nivå 3: også riller', 4: 'Nivå 4: tette riller som skygge' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj og kutting. Nivå 4 passer til en tynn penn og store kongler.',
    },
    { key: 'count', label: 'Antall kongler', type: 'range', min: 1, max: 20, step: 1, default: 1, showIf: drawn },
    { key: 'openPct', label: 'Hvor åpen kongla er (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped, help: 'Kongler er lukket når de er våte og åpner seg når de tørker.' },
    { key: 'tiltDeg', label: 'Se kongla fra (0° = siden, 90° = stilken)', type: 'range', min: 0, max: 90, step: 1, default: 0, showIf: shaped },
    { key: 'naturalPct', label: 'Naturlige ulikheter (%)', type: 'range', min: 0, max: 100, step: 1, default: 50, showIf: shaped, help: 'Skjellene får ulik størrelse, retning og kant. 0 gir helt like skjell.' },
    { key: 'coneVariation', label: 'Variant av kongla', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: shaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped, help: 'Skjellene får ruller, blad eller pigger, og kongla vrir seg.' },
    { key: 'fantasyForm', label: 'Fantasien går mot', type: 'select', options: CONE_FANTASIES, labels: { curl: 'Ruller', petal: 'Kronblader', spike: 'Pigger', twist: 'Vridd kongle' }, default: 'curl', showIf: (p) => shaped(p) && p.fantasy > 0 },

    { type: 'heading', label: 'Form på kongla', showIf: shaped },
    { key: 'tip', label: 'Kanten på skjellene', type: 'select', options: CONE_TIPS, labels: { auto: 'Som hos arten', round: 'Rund', point: 'Spiss, med skjold', square: 'Bred og rett', crinkle: 'Krøllete', prickle: 'Spiss, med pigg' }, default: 'auto', showIf: shaped },
    { key: 'fatPct', label: 'Hvor kongla er bredest (%, 0 = som hos arten)', type: 'range', min: 0, max: 80, step: 1, default: 0, showIf: shaped, help: 'Lave tall gir bred bunn, høye tall gir bred topp.' },
    { key: 'bendPct', label: 'Bøyd kongle (%)', type: 'range', min: -100, max: 100, step: 1, default: 0, showIf: shaped },
    { key: 'unevenPct', label: 'Åpner seg mest på én side (%)', type: 'range', min: -100, max: 100, step: 1, default: 0, showIf: (p) => shaped(p) && p.openPct > 0 },
    { key: 'wornPct', label: 'Slitte og manglende skjell (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: shaped },
    { key: 'shadowPct', label: 'Skygge mellom skjellene (%)', type: 'range', min: 0, max: 100, step: 1, default: 45, showIf: (p) => shaped(p) && Number(p.detail) > 2 },
    { key: 'varyPct', label: 'Hvor ulike konglene er (%)', type: 'range', min: 0, max: 100, step: 1, default: 40, showIf: (p) => drawn(p) && p.count > 1, help: 'Åpning, lengde og bøy varierer fra kongle til kongle.' },

    { type: 'heading', label: 'Spiraler og skjell' },
    { key: 'pair', label: 'Antall spiraler hver vei', type: 'select', options: Object.keys(PAIRS), labels: { auto: 'Som hos arten', '3:5': '3 og 5 (store skjell)', '5:8': '5 og 8', '8:13': '8 og 13', '13:21': '13 og 21 (små skjell)' }, default: 'auto', showIf: shaped },
    { key: 'spirals', label: 'Tegn spiralene', type: 'select', options: ['none', 'few', 'many', 'both'], labels: { none: 'Nei', few: 'Den ene veien (få spiraler)', many: 'Den andre veien (flest spiraler)', both: 'Begge veier' }, default: 'none', showIf: shaped },
    { key: 'longPct', label: 'Lengde på kongla (%)', type: 'range', min: 50, max: 200, step: 5, default: 100, showIf: shaped },
    { key: 'stripeMm', label: 'Avstand mellom rillene (mm)', type: 'range', min: 0.3, max: 6, step: 0.1, default: 1, showIf: (p) => shaped(p) && Number(p.detail) > 2 },
    { key: 'stem', label: 'Tegn stilken', type: 'checkbox', default: true, showIf: shaped },
    { key: 'turnDeg', label: 'Drei hver kongle (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: drawn, help: 'Grankongler henger på treet: 180° snur dem opp ned.' },
    { key: 'airPct', label: 'Luft mellom konglene (%)', type: 'range', min: 0, max: 60, step: 1, default: 10, showIf: (p) => drawn(p) && p.count > 1 },

    { type: 'heading', label: 'Lese kongla i fotoet' },
    { key: 'sensitivity', label: 'Følsomhet for svake linjer', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: photo },
    { key: 'finePx', label: 'Tykkelse på de fineste linjene (piksler)', type: 'range', min: 1, max: 6, step: 0.1, default: 2.5, showIf: photo },
    { key: 'tone', label: 'Linjene er', type: 'select', options: ['auto', 'light', 'dark'], labels: { auto: 'Finn det ut av bildet', light: 'Lysere enn resten', dark: 'Mørkere enn resten' }, default: 'dark', showIf: photo },
    { key: 'area', label: 'Bildet viser', type: 'select', options: ['auto', 'subject', 'whole'], labels: { auto: 'Finn det ut av bildet', subject: 'Hele motivet mot en bakgrunn', whole: 'Et nærbilde uten bakgrunn' }, default: 'auto', showIf: photo },
    { key: 'minLengthMm', label: 'Korteste linje (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 1.5, showIf: photo },

    { type: 'heading', label: 'Kun bilde eller fiktiv del' },
    { key: 'fiction', label: 'Tegningen viser', type: 'select', options: ['none', 'echo', 'split'], labels: { none: 'Kun bilde: bare det fotoet viser', echo: 'Fiktiv del: nye lag vokser utenpå', split: 'Fiktiv del: foto og fantasi på hver sin side' }, default: 'none', showIf: photo, help: 'Det som er lest i fotoet, ligger alltid urørt i det første laget. Den fiktive delen får sine egne lag.' },
    { key: 'photoPct', label: 'Størrelse på fotoet (%)', type: 'range', min: 15, max: 100, step: 1, default: 75, showIf: grows },
    { key: 'echoMm', label: 'Avstand mellom lagene (mm)', type: 'range', min: 0.8, max: 20, step: 0.1, default: 3, showIf: (p) => photo(p) && p.fiction === 'echo' },
    { key: 'echoCount', label: 'Antall nye lag', type: 'range', min: 1, max: 80, step: 1, default: 12, showIf: (p) => photo(p) && p.fiction === 'echo' },

    ...lightFields(),

    { type: 'heading', label: 'Fyll' },
    { key: 'coneFill', label: 'Fyll i skjellene', type: 'select', options: ['none', ...FILL_PATTERNS], labels: { none: 'Ingen', ...FILL_LABELS }, default: 'none' },
    { key: 'coneFillArea', label: 'Hva fylles', type: 'select', options: ['all', 'arms'], labels: { all: 'Alle skjellene', arms: 'Annenhver spiral' }, default: 'arms', showIf: (p) => drawn(p) && p.coneFill !== 'none' },
    { key: 'coneFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 10, step: 0.05, default: 0.9, showIf: { coneFill: '!none' } },
    { key: 'coneFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: -90, max: 90, step: 1, default: 45, showIf: { coneFill: '!none' } },
    { key: 'partLayers', label: 'Eget lag for hver del', type: 'checkbox', default: true, advanced: true },
  ],
};

/** Én kongle, så stor som mulig i ruten. */
function oneCone(p, species, { x, y, w, h }, i, turnDeg = 0) {
  const [m, n] = PAIRS[p.pair] ?? [];
  const seed = Math.round(p.coneVariation) * 113 + i * 19;
  // Flere kongler på arket blir litt ulike
  const dice = createRng(seed + 9);
  const v = drawn(p) && p.count > 1 ? p.varyPct / 100 : 0;
  const open = Math.min(1, Math.max(0, p.openPct / 100 + v * dice.range(-0.45, 0.45) * (p.openPct > 0 ? 1 : 0.6)));
  const long = (p.longPct / 100) * (1 + v * dice.range(-0.28, 0.28));
  const bend = p.bendPct / 100 + v * dice.range(-0.5, 0.5);
  const make = (size, level) => makeCone({ species, m, n, size, open, tilt: p.tiltDeg / 90, level, long, fantasy: p.fantasy / 100, form: p.fantasyForm, stripeMm: p.stripeMm, stem: p.stem, natural: p.naturalPct / 100, worn: p.wornPct / 100, bend, uneven: p.unevenPct / 100, fat: p.fatPct / 100, tip: p.tip, shadow: p.shadowPct / 100, rng: createRng(seed) });
  const a = (turnDeg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const room = ([x0, y0, x1, y1]) => {
    const [bw, bh] = [x1 - x0, y1 - y0];
    return Math.min(w / (bw * Math.abs(c) + bh * Math.abs(s)), h / (bw * Math.abs(s) + bh * Math.abs(c)));
  };
  // Først i grov utgave for å finne størrelsen, så i riktig størrelse, så rillene får rett avstand
  const cone = make(100 * room(make(100, 2).box), Number(p.detail));
  const k = Math.min(1, room(cone.box));
  const mid = [(cone.box[0] + cone.box[2]) / 2, (cone.box[1] + cone.box[3]) / 2];
  const put = ([u, v]) => {
    const [dx, dy] = [(u - mid[0]) * k, (v - mid[1]) * k];
    return [x + dx * c - dy * s, y + dx * s + dy * c];
  };
  const move = (l) => l.map((pl) => pl.map(put));
  const arms = p.spirals === 'both' ? [0, 1] : p.spirals === 'few' ? [0] : p.spirals === 'many' ? [1] : [];
  const scales = cone.scales.map((q) => ({ k: q.k, ring: q.ring.map(put), front: q.front.map((f) => ({ ring: f.ring.map(put) })) }));
  return { lines: move(cone.lines), detail: move(cone.detail), shade: move(cone.shade), stem: move(cone.stem), spirals: arms.flatMap((j) => move(cone.spirals[j])), scales, step: m || CONES[species].m };
}

export function generate(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const own = ownFiller(ctx);
  const seed = Math.round(p.coneVariation);
  const sheet = (x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
  const clip = (list) => (list.every((pl) => pl.every((q) => sheet(...q))) ? list : divide(list, sheet, 0.6).yes);
  const all = Object.keys(CONES);
  const kindAt = (i) => (p.species === 'mixed' ? all[(i + seed - 1) % all.length] : p.species);
  const out = { lines: [], detail: [], shade: [], stem: [], spirals: [], fills: [], fiction: [] };
  const fill = (rings, front = []) => {
    const sp = p.coneFillSpacingMm;
    const guide = own.fill({
      to: out.fills, layer: p.partLayers ? 4 : 0, name: p.partLayers ? 'Fyll' : 'Kongleskjell', color: p.partLayers ? '#c49a6c' : undefined, rings, pattern: p.coneFill, spacing: sp, angle: (p.coneFillAngleDeg * Math.PI) / 180,
      draw: () => cutAway(fillRings(rings, { pattern: p.coneFill, spacingMm: sp, angleDeg: p.coneFillAngleDeg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.coneFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, createRng(seed), createNoise(seed)), front, 0.2),
    });
    if (guide) for (const f of front) coverFill(guide, f.ring);
  };
  let plates = [];
  let info;
  if (drawn(p)) {
    const n = Math.round(p.count);
    const flat = p.tiltDeg / 90;
    const long = (k) => (CONES[k].long * p.longPct) / 100;
    const ratio = p.species === 'mixed' ? 1.8 : Math.max(1, long(p.species) * (1 - flat));
    gridSpots(b, n, Math.abs(Math.sin((p.turnDeg * Math.PI) / 180)) > 0.7 ? 1 / ratio : ratio, n > 1 ? 1 - p.airPct / 100 : 1).forEach((q, i) => {
      const one = oneCone(p, kindAt(i), q, i, p.turnDeg);
      for (const k of ['lines', 'detail', 'shade', 'stem', 'spirals']) out[k].push(...one[k]);
      // Skjellene ligger forfra og bakover, så de skyggelegges i motsatt rekkefølge
      plates.push([...one.scales].reverse().map((s) => ({ rings: [s.ring] })));
      if (p.coneFill !== 'none') for (const s of one.scales) if (p.coneFillArea === 'all' || (s.k % one.step) % 2 === 1) fill([s.ring], s.front);
      ctx.progress?.((i + 1) / n);
    });
  } else {
    const got = readLines(p, b, ctx.imageSampler, { share: grows(p) ? p.photoPct / 100 : null, kind: 'cone', solid: true, progress: ctx.progress });
    info = got.info;
    // Den mørke kanten er allerede tegnet som omriss
    if (got.rims.length) for (const k of ['main', 'side', 'fine']) got[k] = awayFrom(got[k], got.rims, got.place.perPx * 9);
    got.fine = dropEchoes(got.fine, [...got.main, ...got.side], got.place.perPx * 9);
    Object.assign(out, { lines: [...got.rims, ...got.main], detail: got.side, shade: got.fine });
    if (got.rims.length) plates = [[{ rings: got.rims, furrows: [...got.main, ...got.side] }]];
    if (p.fiction === 'echo') {
      out.fiction = echoRings(b, (x, y) => {
        const i = cellAt(got.place, got.W, got.H, x, y);
        return i >= 0 && got.mask[i] === 1;
      }, { gap: p.echoMm, count: Math.round(p.echoCount) });
    } else if (p.fiction === 'split') {
      // Venstre side er fotoet, høyre side en tegnet kongle i samme størrelse
      plates = [];
      const to = subjectBox(got);
      const mid = (to[0] + to[2]) / 2;
      const made = oneCone(p, kindAt(0), { x: mid, y: (to[1] + to[3]) / 2, w: to[2] - to[0], h: to[3] - to[1] }, 0);
      const fit = fitTo(subjectBox({ rims: [...made.lines, ...made.stem] }), to);
      for (const k of ['lines', 'detail', 'shade']) out[k] = sides(out[k], mid).left;
      out.fiction = sides([...made.lines, ...made.detail, ...made.shade, ...made.stem, ...made.spirals].map((pl) => pl.map(fit)), mid).right;
    }
    if (p.coneFill !== 'none' && p.fiction !== 'split' && got.rims.length) fill(got.rims);
  }
  const layers = [
    { layerIndex: 0, name: 'Kongleskjell', polylines: clip([...out.lines, ...out.stem]), ...(info && { photo: info }) },
    { layerIndex: 1, name: 'Skjold og ruller', color: '#8a5a2b', polylines: clip(out.detail) },
    { layerIndex: 2, name: 'Riller', color: '#b08a5e', polylines: clip(out.shade) },
    { layerIndex: 3, name: 'Spiraler', color: '#c0392b', polylines: clip(out.spirals) },
    { layerIndex: 4, name: 'Fyll', color: '#c49a6c', polylines: clip(out.fills) },
    { layerIndex: 5, name: 'Fiktiv del', color: '#1f6f8b', polylines: clip(out.fiction) },
    ...shadeLayer(p, () => plates.flatMap((list) => relief(list, { body: 0.8 })), { layerIndex: 6, seed, clip }),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }, ...own.guides];
  return [...layers.filter((l) => l.photo || l.polylines.length), ...own.guides];
}
