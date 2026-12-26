// generators/skeletons.js
// Skjeletter av navngitte arter, hele eller i deler: fisk, fugl, dinosaurer, fiskeøgle, katt, slange og frosk. Tegnet knokkel for
// knokkel med lys fra valgt retning, eller lest fra et foto.

import { edgeShade, hollowShade } from '../core/boneShade.js';
import { gridSpots } from '../core/gridSpots.js';
import { fillFields, isPhoto, isShaped, naturePattern, photoFields } from '../core/naturePattern.js';
import { createNoise } from '../core/noise.js';
import { surfaceGrows } from '../core/photoSurface.js';
import { createRng } from '../core/prng.js';
import { SKELETONS, SKELETON_FANTASIES, SKELETON_KINDS, SKELETON_PARTS, skeleton } from '../core/skeletons.js';
import { cutAway } from '../core/woodDetails.js';

const LABELS = {
  cod: 'Torsk', herring: 'Sild', pigeon: 'Due', trex: 'Tyrannosaurus (dinosaur)', triceratops: 'Triceratops (dinosaur)', stegosaurus: 'Stegosaurus (dinosaur)', diplodocus: 'Diplodocus (dinosaur)',
  archaeopteryx: 'Archaeopteryx (urfugl)', ichthyosaur: 'Stenopterygius (fiskeøgle)', cat: 'Katt', adder: 'Hoggorm', frog: 'Frosk', mixed: 'Ulike arter på samme ark',
};
const PART_LABELS = { whole: 'Hele skjelettet', skull: 'Hodeskallen', chest: 'Ryggvirvler og ribbein', fore: 'Arm, vinge eller brystfinne', hind: 'Bekken og bein eller bukfinne', tail: 'Halen' };
const FORMS = { wings: 'Vinger som en drage', heads: 'Flere hoder', swap: 'Hode fra en annen art', spikes: 'Pigger langs ryggen' };
const drawnMany = (p) => !isPhoto(p) && p.count > 1;
const shaded = (p) => isShaped(p) && Number(p.detail) > 2;

export const meta = {
  id: 'skeletons',
  name: 'Skjeletter',
  category: 'Natur og kultur',
  seedless: true, // «Variant av skjelettet» bestemmer i stedet
  usesImage: isPhoto,
  wholeSheet: surfaceGrows,
  readsRawImage: true,
  maxLayers: 12,
  // «Kom i gang»-knappene (core/starts.js)
  starts: [
    { name: 'Tyrannosaurus', params: {} },
    { name: 'Fiskebein', params: { species: 'cod' } },
    { name: 'Hodeskaller på rekke', params: { species: 'mixed', part: 'skull', count: 12 } },
    { name: 'Slangeskjelett', params: { species: 'adder' } },
    { name: 'Fossil i stein', params: { species: 'ichthyosaur', stone: true, scatterPct: 12 } },
    { name: 'Drage', params: { species: 'trex', fantasy: 50, fantasyForm: 'wings' } },
    { name: 'Eget foto av et skjelett', params: { source: 'photo' } },
  ],
  params: [
    { key: 'source', label: 'Skjelettene kommer fra', type: 'select', options: ['drawn', 'photo'], labels: { drawn: 'Regnes ut', photo: 'Leses fra et foto' }, default: 'drawn' },
    { key: 'species', label: 'Art', type: 'select', options: [...SKELETON_KINDS, 'mixed'], labels: LABELS, default: 'trex', onPick: { mixed: { count: { min: 9 } } }, showIf: isShaped, help: 'Antall virvler, fingre og tenner følger kildene der de er oppgitt. Formene er tegnet for programmet, og er anslag.' },
    { key: 'part', label: 'Vis', type: 'select', options: ['whole', ...SKELETON_PARTS], labels: PART_LABELS, default: 'whole', showIf: isShaped, help: 'Mangler arten den delen, vises en annen. Slangen har for eksempel ingen bein.' },
    {
      key: 'detail', label: 'Detaljnivå', type: 'select', options: ['1', '2', '3', '4'],
      labels: { 1: 'Nivå 1: bare omriss', 2: 'Nivå 2: også sømmer og mørke hulrom', 3: 'Nivå 3: også skygge', 4: 'Nivå 4: tettere skygge og sprekker' }, default: '3', noRandom: true,
      help: 'Nivå 1 passer til tykk tusj. Nivå 4 passer til en tynn penn og store knokler.',
    },
    { key: 'count', label: 'Antall skjeletter', type: 'range', min: 1, max: 24, step: 1, default: 1, showIf: isShaped },
    { key: 'lightDeg', label: 'Lyset kommer fra (°)', type: 'range', min: 0, max: 360, step: 5, default: 315, showIf: shaded, help: '0 er rett ovenfra, 90 er fra høyre, 180 er nedenfra og 270 er fra venstre.' },
    { key: 'skeletonVariation', label: 'Variant av skjelettet', type: 'range', min: 1, max: 99, step: 1, default: 1, showIf: isShaped },
    { key: 'fantasy', label: 'Fra virkelighet til fantasi (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped },
    { key: 'fantasyForm', label: 'Slags fantasi', type: 'select', options: SKELETON_FANTASIES, labels: FORMS, default: 'wings', showIf: (p) => isShaped(p) && p.fantasy > 0 },

    { type: 'heading', label: 'Skygge' },
    { key: 'shadePct', label: 'Hvor mye skygge (%)', type: 'range', min: 0, max: 100, step: 5, default: 60, showIf: shaded },
    { key: 'shadeMm', label: 'Avstand mellom skyggestrekene (mm)', type: 'range', min: 0.25, max: 3, step: 0.05, default: 0.6, showIf: (p) => isShaped(p) && Number(p.detail) > 1 },

    { type: 'heading', label: 'Form og funn' },
    { key: 'naturalPct', label: 'Naturlig variasjon (%)', type: 'range', min: 0, max: 200, step: 5, default: 60, showIf: isShaped, help: 'Hvor ulike dyrene er i størrelsesforhold og stilling.' },
    { key: 'scatterPct', label: 'Knoklene er spredt (%)', type: 'range', min: 0, max: 100, step: 1, default: 0, showIf: isShaped, help: 'Som et funn der knoklene har flyttet seg før de ble dekket til.' },
    { key: 'missingPct', label: 'Knokler som mangler (%)', type: 'range', min: 0, max: 80, step: 1, default: 0, showIf: isShaped },
    { key: 'stone', label: 'Fossil i en steinplate', type: 'checkbox', default: false, showIf: isShaped },
    { key: 'turnDeg', label: 'Drei hvert skjelett (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: isShaped },
    { key: 'airPct', label: 'Luft mellom skjelettene (%)', type: 'range', min: 0, max: 60, step: 1, default: 12, showIf: drawnMany },

    ...photoFields({ heading: 'Lese skjelettet i fotoet', area: 'auto', grow: 'Fiktiv del: flere skjeletter rundt fotoet' }),
    ...fillFields('boneFill'),
  ],
};

const frameOf = (pts) => pts.reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const spin = (a, [x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const shift = (q, move) => ({ ...q, ...(q.ring && { ring: q.ring.map(move) }), ...(q.line && { line: q.line.map(move) }), ...(q.axis && { axis: q.axis.map(move) }), holes: q.holes.map((h) => h.map(move)), lines: q.lines.map((l) => l.map(move)) });

/** Ett dyr: knoklene med naturlig variasjon, spredning og hull i funnet, i artens egne mål. */
function animal(p, kind, seed) {
  const rng = createRng(seed);
  const noise = createNoise(seed);
  const natural = p.naturalPct / 100;
  const size = SKELETONS[kind].length;
  const pose = [rng.range(-1, 1) * natural, rng.range(-1, 1) * natural];
  const slim = 1 + rng.range(-0.06, 0.06) * natural;
  let bones = skeleton(kind, { part: p.part, fantasy: p.fantasy / 100, form: p.fantasyForm, rng, pose });
  // En myk forskyvning gjør hvert dyr litt forskjellig uten at ledd slipper hverandre
  const soft = (q, k) => noise.simplex2((q[0] / size) * 2.2 + k, (q[1] / size) * 2.2 - k) * size * 0.012 * natural;
  bones = bones.map((q) => shift(q, (v) => [v[0] + soft(v, 3), v[1] * slim + soft(v, 40)]));
  const dice = createRng(seed + 9);
  const loose = p.scatterPct / 100;
  const head = [dice.range(-1, 1), dice.range(-1, 1), dice.range(-1, 1)];
  return bones.filter((q) => {
    const gone = dice.random() < p.missingPct / 100;
    return !gone || (q.part === 'skull' && q.big);
  }).map((q) => {
    // Skallen holder sammen, resten flytter seg hver for seg
    const r = [dice.range(-1, 1), dice.range(-1, 1), dice.range(-1, 1)];
    if (!loose) return q;
    const [dx, dy, da] = q.part === 'skull' && p.part !== 'skull' ? head : r;
    const c = frameOf(q.part === 'skull' ? bones.filter((o) => o.part === 'skull' && o.ring).flatMap((o) => o.ring) : q.ring ?? q.line);
    const mid = [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2];
    const far = size * 0.11 * loose ** 1.3 * (p.part === 'whole' ? 1 : 0.4);
    return shift(q, (v) => {
      const [x, y] = spin(da * loose * 1.4, [v[0] - mid[0], v[1] - mid[1]]);
      return [mid[0] + x + dx * far, mid[1] + y + dy * far];
    });
  });
}

/** Midtlinjen i et smalt omriss: gjennomsnittet av de to sidene mellom endene. */
function midline(ring) {
  let far = [0, 0, -1];
  const pts = ring.slice(0, -1);
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2;
    if (d > far[2]) far = [i, j, d];
  }
  const [i, j] = far;
  const [one, two] = [pts.slice(i, j + 1), [...pts.slice(j), ...pts.slice(0, i + 1)].reverse()];
  const at = (l, t) => l[Math.round(t * (l.length - 1))];
  return Array.from({ length: 7 }, (_, k) => [0, 1].map((c) => (at(one, k / 6)[c] + at(two, k / 6)[c]) / 2));
}
/** Vanlig tykkelse på et avlangt omriss. */
function thickness(ring) {
  let [area, around] = [0, 0];
  for (let i = 1; i < ring.length; i++) {
    area += (ring[i - 1][0] * ring[i][1] - ring[i - 1][1] * ring[i][0]) / 2;
    around += Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]);
  }
  return around ? (2 * Math.abs(area)) / around : 0;
}
const FINE = 0.45; // mm. Smalere knokler tegnes som én strek
const TIGHT = 0.75; // mm. Står virvler og ribbein tettere, tas noen bort

/** Steinplaten: en ujevn kant, sprekker og korn rundt knoklene. */
function slab(b, holes, seed, level) {
  const rng = createRng(seed);
  const noise = createNoise(seed);
  const at = (t) => {
    const a = t * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = 1 / (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (1 / 7);
    const rough = 0.955 + 0.03 * noise.simplex2(c * 2.4, s * 2.4) + 0.012 * noise.simplex2(c * 11, s * 11);
    return [b.x + b.w / 2 + (b.w / 2) * c * k * rough, b.y + b.h / 2 + (b.h / 2) * s * k * rough];
  };
  const rim = Array.from({ length: 241 }, (_, i) => at((i % 240) / 240));
  const lines = [];
  if (level > 1) {
    for (let i = 0; i < 4; i++) {
      // Sprekker som starter i kanten og vandrer innover
      const from = at(rng.random());
      let a = Math.atan2(b.y + b.h / 2 - from[1], b.x + b.w / 2 - from[0]) + rng.range(-0.5, 0.5);
      const crack = [from];
      const steps = Math.round(rng.range(10, 24));
      for (let k = 0; k < steps; k++) {
        a += rng.range(-0.45, 0.45);
        const far = Math.min(b.w, b.h) * 0.022;
        crack.push([crack[k][0] + Math.cos(a) * far, crack[k][1] + Math.sin(a) * far]);
      }
      lines.push(crack);
    }
    const step = level > 3 ? 2.4 : 3.2;
    for (let y = b.y + step; y < b.y + b.h; y += step) for (let x = b.x + step; x < b.x + b.w; x += step) {
      const [u, v, l] = [x + rng.range(-0.5, 0.5) * step, y + rng.range(-0.5, 0.5) * step, rng.range(0.3, 1.5)];
      const c = Math.hypot((u - b.x - b.w / 2) / (b.w / 2), (v - b.y - b.h / 2) / (b.h / 2));
      const edge = Math.max(Math.abs(u - b.x - b.w / 2) / (b.w / 2), Math.abs(v - b.y - b.h / 2) / (b.h / 2));
      if (edge < 0.9 && c < 1.24 && noise.simplex2(u * 0.02, v * 0.02) > -0.35) lines.push([[u, v], [u + l, v + rng.range(-0.25, 0.25)]]);
    }
  }
  return [rim, ...cutAway(lines, holes, 0.25)];
}

function make(p, b, { alone }) {
  const seed = Math.round(p.skeletonVariation) * 71;
  const n = alone ? 1 : Math.round(p.count);
  const level = Number(p.detail);
  const turn = (p.turnDeg * Math.PI) / 180;
  const inner = p.stone ? { x: b.x + b.w * 0.07, y: b.y + b.h * 0.07, w: b.w * 0.86, h: b.h * 0.86 } : b;
  const made = Array.from({ length: n }, (_, i) => {
    const kind = p.species === 'mixed' ? SKELETON_KINDS[(i * 5 + Math.round(p.skeletonVariation) + 2) % SKELETON_KINDS.length] : p.species;
    const bones = animal(p, kind, seed + i * 13).map((q) => shift(q, (v) => spin(turn, v)));
    return { bones, box: frameOf(bones.flatMap((q) => q.ring ?? q.line)) };
  });
  const spots = gridSpots(inner, n, made.reduce((s, { box }) => s + (box[3] - box[1]) / (box[2] - box[0]), 0) / n, n > 1 ? 1 - p.airPct / 100 : 1);
  const a = (p.lightDeg * Math.PI) / 180;
  const light = [Math.sin(a), -Math.cos(a)];
  const spacing = p.shadeMm * (level > 3 ? 0.75 : 1);
  const out = { main: [], sharp: [], shade: [], fine: [], stone: [], cells: [] };
  const every = [];
  made.forEach(({ bones, box }, i) => {
    const k = Math.min(spots[i].w / (box[2] - box[0]), spots[i].h / (box[3] - box[1])) * 0.985;
    const place = ([x, y]) => [spots[i].x + (x - (box[0] + box[2]) / 2) * k, spots[i].y + (y - (box[1] + box[3]) / 2) * k];
    const front = [];
    const rng = createRng(seed + 300 + i);
    const noise = createNoise(seed + 300 + i);
    for (const raw of bones) {
      const crowd = raw.pitch * k < TIGHT;
      if (crowd && !raw.axis && raw.step % Math.ceil(TIGHT / (raw.pitch * k))) continue;
      const q = shift(raw, place);
      const put = (key, lines, shortest = 0.25) => out[key].push(...cutAway(lines, front, shortest));
      if (q.line) {
        if (level > 1) put('fine', [q.line]);
        continue;
      }
      if ((crowd && q.axis) || (!q.big && thickness(q.ring) < FINE)) {
        put(q.sharp ? 'sharp' : 'main', [q.axis ?? midline(q.ring)]);
        if (!q.axis) continue;
        front.push({ ring: q.ring, box: frameOf(q.ring) });
        continue;
      }
      put(q.sharp ? 'sharp' : 'main', [q.ring, ...q.holes]);
      if (level > 1) {
        put('fine', q.lines);
        for (const h of q.holes) put('shade', hollowShade(h, { light, spacing: p.shadeMm, rng, noise }));
      }
      if (level > 2 && p.shadePct > 0) put('shade', cutAway(edgeShade(q.ring, { light, spacing, tone: p.shadePct / 100, flat: q.big, rng }), q.holes.map((ring) => ({ ring }))));
      if (level > 3 && q.big) {
        // Fine sprekker i de store platene
        const c = frameOf(q.ring);
        for (let j = 0; j < 3; j++) {
          let [x, y] = [rng.range(c[0], c[2]), rng.range(c[1], c[3])];
          let t = rng.range(0, 6.3);
          const crack = [[x, y]];
          for (let m = 0; m < 7; m++) {
            t += rng.range(-0.6, 0.6);
            crack.push([x += Math.cos(t) * (c[2] - c[0]) * 0.02, y += Math.sin(t) * (c[2] - c[0]) * 0.02]);
          }
          if (crack.every((v) => inside(q.ring, v) && !q.holes.some((h) => inside(h, v)))) put('fine', [crack]);
        }
      }
      if (p.boneFill !== 'none') out.cells.push([q.ring, ...front.filter((f) => touches(f.box, frameOf(q.ring))).map((f) => f.ring), ...q.holes]);
      front.push({ ring: q.ring, box: frameOf(q.ring) });
    }
    every.push(...front);
  });
  if (p.stone && every.length) {
    const c = frameOf([...every.flatMap((f) => [[f.box[0], f.box[1]], [f.box[2], f.box[3]]])]);
    // Platen er litt større enn knoklene, og aldri veldig smal
    const [mw, mh] = [(c[2] - c[0]) * 1.17, (c[3] - c[1]) * 1.17];
    const w = Math.min(b.w, Math.max(mw + 6, mh * 0.6));
    const h = Math.min(b.h, Math.max(mh + 6, mw * 0.6));
    out.stone = slab({ x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h }, every, seed + 800, level);
  }
  return out;
}
const touches = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
function inside(ring, [x, y]) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > y) !== (ring[j][1] > y) && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit;
  return hit;
}

export const generate = naturePattern({
  parts: [['main', 'Knokler'], ['sharp', 'Tenner, klør og horn', '#7a5a34'], ['shade', 'Skygge', '#6f6458'], ['fine', 'Fine detaljer', '#8a7d6c'], ['stone', 'Stein', '#a08a6c']],
  make, kind: 'bones', fillKey: 'boneFill', seedKey: 'skeletonVariation', minCell: 1.5, joined: true,
});
