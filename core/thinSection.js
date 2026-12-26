// core/thinSection.js
// Tynnslip i polarisasjonsmikroskop: mineralkorn med tvillinger, kløv og sprekker, og interferensfargene regnet ut
// av tykkelsen, dobbeltbrytningen og hvordan kornet er dreid. Tallene er anslag innenfor det kildene oppgir. DOM-fri.

import { area, centroid, clipHalfPlane, hatchConvex, inset } from './convex.js';
import { frame, pointCells } from './crackNet.js';
import { fillRings } from './fillEngine.js';
import { resample } from './polyline.js';
import { createRng } from './prng.js';
import { clipToShape } from './shapes.js';
import { SpatialHash } from './spatialHash.js';
import { textPolylines, textWidth } from './strokeFont.js';
import { cutAway } from './woodDetails.js';

const rad = Math.PI / 180;

/**
 * bire: største dobbeltbrytning. out: vinkel mellom krystallens lengde og utslokning (grader). relief: hvor tydelig
 * kantene er (0–1). group: laget når hver mineralgruppe får sin farge. own: egen farge i vanlig polarisert lys.
 */
export const MINERALS = {
  quartz: { group: 0, bire: 0.009, relief: 0.1, undulose: true, names: ['Kvarts', 'Kvarts', 'Quartz', 'Kvarts', 'Quarz'] },
  plagioclase: { group: 1, bire: 0.01, relief: 0.1, out: 18, twin: 'bands', names: ['Plagioklas', 'Plagioklas', 'Plagioclase', 'Plagioklas', 'Plagioklas'] },
  microcline: { group: 1, bire: 0.007, relief: 0.1, out: 12, twin: 'tartan', names: ['Mikroklin', 'Mikroklin', 'Microcline', 'Mikroklin', 'Mikroklin'] },
  biotite: { group: 2, bire: 0.04, relief: 0.4, out: 0, cleave: [0], tight: true, own: 'brown', names: ['Biotitt', 'Biotit', 'Biotite', 'Biotit', 'Biotit'] },
  muscovite: { group: 2, bire: 0.04, relief: 0.3, out: 0, cleave: [0], tight: true, names: ['Muskovitt', 'Muskovit', 'Muscovite', 'Muskovit', 'Muskovit'] },
  hornblende: { group: 3, bire: 0.022, relief: 0.6, out: 18, cleave: [28, -28], own: 'green', names: ['Hornblende', 'Hornblende', 'Hornblende', 'Hornblände', 'Hornblende'] },
  augite: { group: 3, bire: 0.025, relief: 0.7, out: 40, cleave: [45, -45], names: ['Augitt', 'Augit', 'Augite', 'Augit', 'Augit'] },
  olivine: { group: 4, bire: 0.04, relief: 0.8, out: 0, cracks: 'curved', names: ['Olivin', 'Olivin', 'Olivine', 'Olivin', 'Olivin'] },
  garnet: { group: 4, bire: 0, relief: 1, cracks: 'curved', own: 'pink', names: ['Granat', 'Granat', 'Garnet', 'Granat', 'Granat'] },
  calcite: { group: 5, bire: 0.172, relief: 0.6, out: 0, cleave: [37, -37], twin: 'lamellae', names: ['Kalkspat', 'Kalkspat', 'Calcite', 'Kalkspat', 'Calcit'] },
  opaque: { group: 0, bire: 0, relief: 1, own: 'black', names: ['Malmkorn', 'Malmkorn', 'Ore grains', 'Malmkorn', 'Erzkörner'] },
};
export const MINERAL_KEYS = Object.keys(MINERALS);
const LANGS = ['nb', 'da', 'en', 'sv', 'de'];
export const mineralName = (key, lang) => MINERALS[key].names[Math.max(0, LANGS.indexOf(lang))];

/**
 * matrix: mineralene som fyller flaten, med andeler. crystals: korn med egen form, øverst i bunken først:
 * [mineral, form, andel av flaten, størrelse]. stretch: hvor flattrykte kornene er langs lagene.
 */
export const ROCKS = {
  granite: { size: 1, even: 1, names: ['Granitt', 'Granit', 'Granite', 'Granit', 'Granit'], matrix: { quartz: 0.45, microcline: 0.55 }, crystals: [['opaque', 'cube', 0.006, 0.22], ['biotite', 'flake', 0.1, 0.75], ['plagioclase', 'tablet', 0.24, 1.15]] },
  gabbro: { size: 1.1, even: 1, names: ['Gabbro', 'Gabbro', 'Gabbro', 'Gabbro', 'Gabbro'], matrix: { augite: 0.82, olivine: 0.18 }, crystals: [['opaque', 'cube', 0.015, 0.3], ['plagioclase', 'lath', 0.52, 0.95]] },
  basalt: { size: 0.42, even: 1, names: ['Basalt', 'Basalt', 'Basalt', 'Basalt', 'Basalt'], matrix: { augite: 0.9, olivine: 0.1 }, crystals: [['opaque', 'cube', 0.02, 0.45], ['olivine', 'prism', 0.06, 2.8], ['augite', 'prism', 0.05, 2.6], ['plagioclase', 'lath', 0.42, 0.9]] },
  peridotite: { size: 1, even: 2, names: ['Peridotitt', 'Peridotit', 'Peridotite', 'Peridotit', 'Peridotit'], matrix: { olivine: 0.78, augite: 0.22 }, crystals: [['opaque', 'cube', 0.012, 0.32]] },
  micaSchist: { size: 0.8, even: 1, stretch: 2, aligned: true, names: ['Glimmerskifer', 'Glimmerskifer', 'Mica schist', 'Glimmerskiffer', 'Glimmerschiefer'], matrix: { quartz: 0.85, plagioclase: 0.15 }, crystals: [['garnet', 'round', 0.07, 2.3], ['biotite', 'flake', 0.14, 1.15], ['muscovite', 'flake', 0.2, 1.2]] },
  amphibolite: { size: 0.85, even: 1, stretch: 1.3, aligned: true, names: ['Amfibolitt', 'Amfibolit', 'Amphibolite', 'Amfibolit', 'Amphibolit'], matrix: { plagioclase: 0.85, quartz: 0.15 }, crystals: [['opaque', 'cube', 0.01, 0.25], ['hornblende', 'prism', 0.5, 1.05]] },
  marble: { size: 1.15, even: 3, names: ['Marmor', 'Marmor', 'Marble', 'Marmor', 'Marmor'], matrix: { calcite: 1 }, crystals: [] },
  sandstone: { size: 0.9, even: 2, sand: true, names: ['Sandstein', 'Sandsten', 'Sandstone', 'Sandsten', 'Sandstein'], matrix: { quartz: 0.82, microcline: 0.1, plagioclase: 0.08 }, crystals: [] },
};
export const rockName = (key, lang) => ROCKS[key].names[Math.max(0, LANGS.indexOf(lang))];
/** Formen mineralene helst får når brukeren blander selv. */
const OWN_SHAPE = { biotite: ['flake', 1], muscovite: ['flake', 1.1], hornblende: ['prism', 1], plagioclase: ['tablet', 1.1], garnet: ['round', 1.6], opaque: ['cube', 0.35] };

/** Blandingen brukeren har valgt: { mineral: andel }. */
export function mixedRock(shares) {
  const on = Object.entries(shares).filter(([, v]) => v > 0);
  const total = on.reduce((s, [, v]) => s + v, 0) || 1;
  const matrix = {};
  const crystals = [];
  for (const [key, v] of on) {
    if (OWN_SHAPE[key] && on.length > 1) crystals.push([key, OWN_SHAPE[key][0], v / total, OWN_SHAPE[key][1]]);
    else matrix[key] = v / total;
  }
  // Noe må fylle flaten mellom krystallene: det største av de andre, eller kvarts når ingenting er valgt
  if (!Object.keys(matrix).length) {
    const big = crystals.sort((a, b) => a[2] - b[2]).pop();
    matrix[big ? big[0] : 'quartz'] = 1;
  }
  return { size: 1, even: 1, matrix, crystals: crystals.sort((a, b) => a[3] - b[3]) };
}

/** Veiforskjellen mellom de to strålene (nm): tykkelse (µm) ganger dobbeltbrytning. */
export const retardation = (um, bire) => um * 1000 * bire;
const BANDS = [[610, 650], [530, 560], [440, 470]];
/** Fargen mellom kryssede polarisatorer, som [r, g, b] fra 0 til 1. */
export const interference = (nm) => BANDS.map((waves) => (waves.reduce((s, w) => s + Math.sin((Math.PI * nm) / w) ** 2, 0) / waves.length) ** 0.6);
export const COLOURS = ['Grå og hvit', 'Gul og brun', 'Rød og fiolett', 'Blå', 'Grønn', 'Blek, av høy orden'];
/** Hvilket fargelag en veiforskjell hører til. Hver orden er 550 nm. */
export function colourOf(nm) {
  if (nm > 1700) return 5;
  if (nm < 290) return 0;
  const f = (nm % 550) / 550;
  if (nm < 550) return f < 0.8 ? 1 : 2;
  return f < 0.06 ? 2 : f < 0.32 ? 3 : f < 0.58 ? 4 : f < 0.76 ? 1 : 2;
}

const turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const put = (ring, x, y, a) => ring.map((q) => { const [u, v] = turn(q, a); return [u + x, v + y]; });
const loop = (ring) => [...ring, ring[0]];

/** Omrisset av en krystall med midten i (0, 0) og lengden langs x. size: tverrmålet på et vanlig korn. */
function crystal(shape, size, uneven, rng) {
  const k = size * (1 + uneven * rng.range(-0.4, 0.45));
  if (shape === 'cube') {
    const h = k / 2;
    return [[-h, -h], [h, -h * 0.92], [h * 0.95, h], [-h * 0.9, h * 0.97]];
  }
  if (shape === 'round') {
    // Granat: tolv flater, så snittet blir nesten rundt
    const n = 9;
    const at = rng.range(0, 6);
    return Array.from({ length: n }, (_, i) => { const a = at + ((i + uneven * rng.range(-0.18, 0.18)) / n) * 2 * Math.PI; const r = (k / 2) * (1 + uneven * rng.range(-0.08, 0.08)); return [r * Math.cos(a), r * Math.sin(a)]; });
  }
  if (shape === 'prism') {
    // Noen er kuttet på tvers og viser seks sider, andre er kuttet på langs
    const long = rng.random() < 0.5 ? 0.62 * k : k * rng.range(0.9, 1.3);
    const h = 0.42 * k;
    const tip = h * rng.range(0.5, 0.8);
    const lean = uneven * rng.range(-0.15, 0.15) * k;
    return [[-long, lean], [-long + tip, -h], [long - tip, -h], [long, -lean], [long - tip, h], [-long + tip, h]];
  }
  const [l, h] = shape === 'flake' ? [k * rng.range(0.7, 1.15), k * rng.range(0.13, 0.24)] : shape === 'lath' ? [k * rng.range(0.75, 1.25), k * rng.range(0.16, 0.28)] : [k * rng.range(0.55, 0.8), k * rng.range(0.32, 0.46)];
  const cut = () => h * uneven * rng.range(-0.5, 0.5);
  const [a, c] = [cut(), cut()];
  if (shape !== 'flake' || uneven < 0.05) return [[-l + a, -h], [l + c, -h], [l - c, h], [-l - a, h]];
  // Glimmer flises opp i endene
  const steps = 3;
  const end = (s) => Array.from({ length: steps * 2 }, (_, i) => [s * l + rng.range(-0.14, 0.14) * l * uneven, (-h + (2 * h * Math.ceil(i / 2)) / steps) * s]);
  return [...end(1), ...end(-1)];
}

/** Punkter uten rutemønster, som aldri ligger tett inntil hverandre. uneven gir større og mindre rom mellom dem. */
function points(box, gap, uneven, rng) {
  const out = [];
  const hash = new SpatialHash(gap);
  const want = Math.min(4000, Math.max(3, Math.round((box.w * box.h) / (gap * gap))));
  for (let tries = 0; out.length < want && tries < want * 14; tries++) {
    const [x, y] = [box.x + rng.random() * box.w, box.y + rng.random() * box.h];
    if (hash.hasNear(x, y, gap * Math.max(0.3, 0.78 - uneven * 0.4 * rng.random()))) continue;
    hash.insert(x, y, 1);
    out.push([x, y]);
  }
  return out;
}

const weighted = (shares, rng) => {
  const list = Object.entries(shares);
  let r = rng.random() * list.reduce((s, q) => s + q[1], 0);
  return (list.find((q) => (r -= q[1]) <= 0) ?? list[0])[0];
};

/**
 * Kornene i steinen over rammen b: [{ mineral, ring, flat, axis, tilt, covers }]. flat: omrisset før det gjøres ujevnt.
 * De første ligger øverst, og covers er kornene som ligger over.
 */
export function grains(b, rock, { size, natural = 1, layerDeg = 0, foldPct = 0, rng, noise, seed = 1 }) {
  const mean = Math.max(1.2, size * rock.size);
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const lean = rock.aligned ? layerDeg * rad : 0;
  const stretch = rock.stretch ?? 1;
  // Regnes i et rom der lagene er vannrette, og legges så på plass
  const reach = [Math.abs(Math.cos(lean)) * b.w + Math.abs(Math.sin(lean)) * b.h, Math.abs(Math.sin(lean)) * b.w + Math.abs(Math.cos(lean)) * b.h];
  const fold = rock.aligned ? (foldPct / 100) * mean * 2.2 : 0;
  const waveLen = Math.max(30, mean * 9);
  const rough = mean * 0.05 * natural;
  const wild = (x, y, k, s) => noise.simplex2(x / s + k, y / s - k * 1.7);
  const place = ([x, y], own = 1) => {
    const u = [x + (wild(x, y, seed, mean * 0.55) + 0.5 * wild(x, y, seed + 9, mean * 0.2)) * rough * own, y + (wild(x, y, seed + 31, mean * 0.55) + 0.5 * wild(x, y, seed + 47, mean * 0.2)) * rough * own];
    if (fold) u[1] += fold * (noise.simplex2(u[0] / waveLen + seed * 1.3, u[1] / (waveLen * 3)) * 1.4);
    const [p, q] = turn(u, lean);
    return [p + cx, q + cy];
  };
  const pad = mean * 1.6 + fold * 1.5;
  const box = { x: -reach[0] / 2 - pad, y: -reach[1] / 2 - pad, w: reach[0] + 2 * pad, h: reach[1] + 2 * pad };
  // Granatene er harde: lagene bøyer seg rundt dem, og selv beholder de formen
  const stiff = (x, y) => { const [u, v] = place([x, y], 0); const [p0, q0] = turn([x, y], lean); return ([px, py]) => { const [p, q] = turn([px, py], lean); return [p + u - p0, q + v - q0]; }; };
  const finish = (ring, own = 1) => resample(loop(ring), Math.max(0.35, mean / 14)).map((q) => place(q, own));
  const tilt = () => { const c = rng.random(); return 0.12 + 0.88 * (1 - c * c); }; // hvor mye av dobbeltbrytningen snittet viser
  const out = [];
  const total = rock.crystals.reduce((s, q) => s + q[2], 0);
  for (const [mineral, shape, share, scale] of rock.crystals) {
    const k = mean * scale;
    const sample = Array.from({ length: 24 }, () => Math.abs(area(crystal(shape, k, 0, rng)))).reduce((s, v) => s + v, 0) / 24;
    // Krystallene skjuler hverandre litt, så det trengs noen flere enn andelen skulle tilsi
    const count = Math.min(4000, Math.round(((box.w * box.h * share) / sample) * (1 + total * 0.5)));
    const hash = new SpatialHash(k);
    for (let i = 0, tries = 0; i < count && tries < count * 6; tries++) {
      const [x, y] = [box.x + rng.random() * box.w, box.y + rng.random() * box.h];
      const free = Math.sqrt(sample) * 0.55;
      if (hash.hasNear(x, y, free)) continue;
      hash.insert(x, y, i);
      i++;
      const angle = rock.aligned && shape !== 'round' ? rng.gaussian(0, 0.13 + 0.1 * natural) : rng.range(0, Math.PI);
      const flat = put(crystal(shape, k, natural, rng), x, y, angle);
      out.push({ mineral, shape, flat, ...(shape === 'round' ? { hard: stiff(x, y), ring: loop(flat).map(stiff(x, y)) } : { ring: finish(flat, shape === 'cube' ? 0.2 : 0.5) }), axis: angle, tilt: tilt(), cross: shape === 'prism' && Math.hypot(flat[0][0] - flat[3][0], flat[0][1] - flat[3][1]) < k * 1.4 });
    }
  }
  const tall = { ...box, y: box.y * stretch, h: box.h * stretch };
  const cells = pointCells(frame(tall), points(tall, mean * Math.sqrt(stretch), natural, rng), rock.even + (natural < 0.3 ? 3 : 0));
  for (const cell of cells) {
    let flat = cell.map(([x, y]) => [x, y / stretch]);
    if (rock.sand) {
      flat = inset(flat, mean * rng.range(0.02, 0.09));
      if (flat.length < 3) continue;
    }
    const mineral = weighted(rock.matrix, rng);
    out.push({ mineral, shape: rock.sand ? 'sand' : 'cell', flat, ring: finish(flat), axis: rng.range(0, Math.PI), tilt: tilt(), base: true });
  }
  // Det som ligger utenfor rammen, trengs ikke. Det som ligger over et annet korn, skjuler det.
  const boxOf = (r) => r.reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
  const meets = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
  const sheet = [b.x, b.y, b.x + b.w, b.y + b.h];
  const list = out.map((g) => ({ ...g, box: boxOf(g.ring), place: g.hard ?? place, lean, wide: mean })).filter((g) => meets(g.box, sheet));
  const tops = list.filter((g) => !g.base);
  tops.forEach((g, i) => { g.rank = i; });
  // Rutenett, så ikke alle korn må sammenlignes med alle
  const step = mean * 3;
  const nets = new Map();
  for (const g of tops) for (let i = Math.floor(g.box[0] / step); i <= g.box[2] / step; i++) for (let j = Math.floor(g.box[1] / step); j <= g.box[3] / step; j++) {
    const key = `${i},${j}`;
    if (!nets.has(key)) nets.set(key, []);
    nets.get(key).push(g);
  }
  for (const g of list) {
    const over = new Set();
    if (tops.length) for (let i = Math.floor(g.box[0] / step); i <= g.box[2] / step; i++) for (let j = Math.floor(g.box[1] / step); j <= g.box[3] / step; j++) for (const t of nets.get(`${i},${j}`) ?? []) if ((g.base || t.rank < g.rank) && meets(g.box, t.box)) over.add(t);
    g.covers = [...over].map((t) => ({ ring: t.ring }));
  }
  return list;
}

/** Deler et korn i tvillingbånd. Annethvert bånd slokner i en annen stilling. */
function twinBands(flat, angle, gap, rng) {
  const n = [-Math.sin(angle), Math.cos(angle)];
  const along = flat.map((q) => q[0] * n[0] + q[1] * n[1]);
  const [lo, hi] = [Math.min(...along), Math.max(...along)];
  const cuts = [lo];
  while (cuts.at(-1) < hi) cuts.push(cuts.at(-1) + gap * (cuts.length % 2 ? rng.range(0.8, 1.7) : rng.range(0.3, 0.9)));
  return cuts.slice(1).map((to, i) => {
    let part = clipHalfPlane(flat, [n[0] * to, n[1] * to], n);
    if (part.length > 2 && i) part = clipHalfPlane(part, [n[0] * cuts[i], n[1] * cuts[i]], [-n[0], -n[1]]);
    return { part, odd: i % 2 === 1, edge: to < hi ? to : null };
  }).filter((q) => q.part.length > 2);
}

/**
 * Tegner kornene.
 * o: { level, light: 'crossed'|'plane', turnDeg, um, fill, spacing, angle, follow, colour: 'interference'|'mineral'|'none', fantasy, form, seed, noise, natural }
 * Gir { rims, marks, fine, dark, colours: [6 lister] }.
 */
export function drawGrains(list, o) {
  const { level, noise } = o;
  // Bordet i mikroskopet går igjen for hver kvarte omdreining
  const stage = ((((o.turnDeg % 90) + 90) % 90) * Math.PI) / 180;
  let rng;
  let fillRng;
  const crossed = o.light !== 'plane';
  const out = { rims: [], marks: [], fine: [], dark: [], colours: [[], [], [], [], [], []] };
  const seen = new SpatialHash(0.5);
  const cut = (lines, g) => (g.covers.length ? cutAway(lines, g.covers, 0.25) : lines);
  const fill = (rings, angle, spacing) => {
    const sp = Math.max(0.2, spacing);
    return fillRings(rings, { pattern: o.fill, spacingMm: sp, angleDeg: angle / rad, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: o.fill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, fillRng, noise);
  };
  for (const [index, g] of list.entries()) {
    // Hvert korn har sine egne tilfeldige tall, så sprekkene ligger i ro når lyset eller bordet endres
    rng = createRng(o.seed * 1009 + index);
    fillRng = createRng(o.seed * 1009 + index + 500009);
    const [odd1, odd2] = [rng.range(0.6, 3), rng.random()];
    const m = MINERALS[g.mineral];
    const place = (pl) => pl.map((q) => g.place(q, g.base ? 1 : 0.5));
    // Linjer over kornet: rette i krystallen, og med de samme ujevnhetene som kanten
    const across = (angle, gap, { gaps = 0, phase = rng.range(0, gap) } = {}) => hatchConvex(g.flat, angle, gap, phase).flatMap((s) => {
      const [[x0, y0], [x1, y1]] = s;
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len < gap * 0.4) return [];
      let parts = [[0, 1]];
      if (gaps > 0) {
        const t = rng.random();
        parts = rng.random() < gaps ? [[0, t * 0.75], [Math.min(1, t * 0.75 + 0.18), 1]] : t < 0.5 ? [[0, 1 - gaps * rng.random()]] : [[gaps * rng.random(), 1]];
      }
      return parts.filter(([a, c]) => (c - a) * len > 0.4).map(([a, c]) => place(resample([[x0 + (x1 - x0) * a, y0 + (y1 - y0) * a], [x0 + (x1 - x0) * c, y0 + (y1 - y0) * c]], 1)));
    });
    // Omrisset. To korn som deler en kant, får den tegnet én gang.
    if (g.shape === 'cell') {
      g.flat.forEach((P, i) => {
        const Q = g.flat[(i + 1) % g.flat.length];
        const [mx, my] = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2];
        const len = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
        if (len < 0.02) return;
        if (seen.hasNear(mx, my, 0.05)) return;
        seen.insert(mx, my, 1);
        out.rims.push(...cut([place(resample([P, Q], Math.max(0.35, g.wide / 14)))], g));
      });
    } else out.rims.push(...cut([g.ring], g));
    const width = Math.sqrt(Math.abs(area(g.flat)));
    const strange = rng.random() < o.fantasy;
    const [c0, c1] = centroid(g.flat);
    // Høyt relieff gir en mørk kant på innsiden
    if (level > 2 && m.relief > 0.65 && width > 4 && !strange && g.mineral !== 'opaque') {
      const inner = inset(g.flat, Math.min(0.55, width * 0.04));
      if (inner.length > 2) out.fine.push(...cut([place(resample(loop(inner), 1))], g));
    }
    // Tvillinger deler kornet i felt med hver sin stilling
    const vib = g.axis + (m.out ?? 0) * rad;
    let parts = [{ part: g.flat, vib }];
    if (m.twin === 'bands' && !strange) {
      const bands = twinBands(g.flat, g.axis, Math.max(0.9, Math.min(width * 0.14, 5)), rng);
      parts = bands.map((q) => ({ part: q.part, vib: g.axis + (q.odd ? -1 : 1) * m.out * rad }));
      if (level > 1 && crossed) for (const q of bands) if (q.edge !== null) {
        const dir = [Math.cos(g.axis), Math.sin(g.axis)];
        const far = 4 * width + 10;
        const mid = [-dir[1] * q.edge, dir[0] * q.edge];
        const at = c0 * dir[0] + c1 * dir[1];
        const line = clipToShape([[[mid[0] + dir[0] * (at - far), mid[1] + dir[1] * (at - far)], [mid[0] + dir[0] * (at + far), mid[1] + dir[1] * (at + far)]]], [loop(g.flat)]);
        out.marks.push(...cut(line.map((pl) => place(resample(pl, 1))), g));
      }
    }
    if (level > 3 && m.undulose && crossed && width > 5 && !strange) {
      // Kvarts som har vært under trykk, slokner som et skygge som glir over kornet
      const bands = twinBands(g.flat, g.axis, width * 0.34, rng);
      parts = bands.map((q, i) => ({ part: q.part, vib: vib + (i - bands.length / 2) * 5 * rad }));
    }
    // Fargene
    if (o.fill !== 'none' && o.colour !== 'none') for (const { part, vib: v } of parts) {
      const ring = parts.length > 1 ? resample(loop(part), Math.max(0.4, g.wide / 10)).map((q) => g.place(q, g.base ? 1 : 0.5)) : g.ring;
      const theta = v + g.lean - stage;
      const bright = Math.sin(2 * theta) ** 2;
      let [to, dense] = [null, 1];
      if (g.mineral === 'opaque') [to, dense] = [out.dark, 0.5];
      else if (crossed) {
        const nm = retardation(o.um, m.bire * g.tilt) * (strange ? odd1 : 1);
        const shine = bright * Math.max(...interference(nm));
        if (shine < 0.1) [to, dense] = [out.dark, 0.72];
        else {
          const which = m.own && m.own !== 'pink' && o.colour !== 'mineral' && colourOf(nm) > 0 && !strange && odd2 < 0.45 ? (m.own === 'brown' ? 1 : 4) : colourOf(nm);
          to = out.colours[o.colour === 'mineral' ? m.group : which];
          dense = which === 0 ? 0.95 + 1.5 * shine : 1 + 0.7 * shine;
        }
      } else if (m.own || o.colour === 'mineral') {
        // Pleokroisme: fargen er sterkest når krystallen ligger langs lyset
        const strong = m.own === 'pink' ? 0.3 : m.own ? 0.25 + 0.75 * Math.cos(theta) ** 2 : 0.15;
        to = out.colours[o.colour === 'mineral' ? m.group : m.own === 'brown' ? 1 : m.own === 'green' ? 4 : 2];
        dense = 2.6 - 1.8 * strong;
      }
      if (to) to.push(...cut(fill([ring], (o.follow ? g.axis + g.lean : 0) + o.angle, o.spacing * dense), g));
    }
    if (strange) {
      out.fine.push(...cut(fantasyLines(g, { ...o, rng }, width, [c0, c1]).map(place), g));
      continue;
    }
    if (g.mineral === 'opaque') continue;
    // Kløv: tett i glimmer, to retninger i augitt og hornblende
    if (level > 1 && m.cleave) {
      const gap = m.tight ? Math.max(0.6, width * 0.1) : Math.max(1.1, width * 0.17);
      const both = m.cleave.length > 1 && (g.base || g.cross || g.mineral === 'calcite');
      const angles = m.cleave.length > 1 && !both ? [0] : m.cleave;
      angles.forEach((a, i) => out[i ? 'fine' : 'marks'].push(...(i && level < 3 ? [] : cut(across(g.axis + a * rad, gap, { gaps: 0.25 + 0.4 * o.natural }), g))));
    }
    if (level > 2 && m.twin === 'tartan' && crossed) {
      // Mikroklin: korte, tynne tvillinger i to retninger, som et skotskrutet stoff
      const gap = Math.max(0.7, width * 0.09);
      for (const a of [0, Math.PI / 2]) out.fine.push(...cut(across(g.axis + a, gap, { gaps: 0.8 }), g));
    }
    if (level > 2 && m.twin === 'lamellae') for (const at of [0.35, 0.68]) if (rng.random() < 0.7) {
      const gap = width * 2;
      const n = [-Math.sin(g.axis), Math.cos(g.axis)];
      const v = g.flat.map((q) => q[0] * n[0] + q[1] * n[1]);
      const base = Math.min(...v) + (Math.max(...v) - Math.min(...v)) * at;
      for (const d of [0, Math.max(0.5, width * 0.045)]) out.fine.push(...cut(across(g.axis, gap, { phase: base + d }), g));
    }
    // Buede sprekker i olivin og granat, og noen få i de andre
    const cracks = m.cracks ? 2 + Math.round(2 * o.natural * rng.random()) : level > 3 && width > 6 && rng.random() < 0.3 * o.natural ? 1 : 0;
    if (level > 2) for (let i = 0; i < cracks; i++) {
      const a = rng.range(0, 2 * Math.PI);
      let [x, y, dir] = [c0 + Math.cos(a) * width * rng.range(0.05, 0.4), c1 + Math.sin(a) * width * rng.range(0.05, 0.4), a + Math.PI / 2 + rng.range(-0.6, 0.6)];
      const bend = rng.range(-0.18, 0.18);
      const pl = [[x, y]];
      for (let s = 0; s < 16; s++) {
        dir += bend + rng.range(-0.22, 0.22);
        x += Math.cos(dir) * width * 0.06;
        y += Math.sin(dir) * width * 0.06;
        pl.push([x, y]);
      }
      out.fine.push(...cut(clipToShape([pl], [loop(g.flat)]).map(place), g));
    }
    if (level > 3) {
      // Bittesmå inneslutninger på rad, og soner i de store feltspatkrystallene
      if (g.mineral === 'quartz' && width > 5 && rng.random() < 0.5) for (const s of hatchConvex(g.flat, g.axis + 0.5, width * 3, 0).slice(0, 1)) for (const [x, y] of resample(s, Math.max(1, width * 0.09))) out.fine.push(...cut([place([[x, y], [x + 0.22, y + rng.range(-0.1, 0.1)]])], g));
      if (g.mineral === 'biotite' && width > 4 && rng.random() < 0.4) {
        const r = Math.min(0.9, width * 0.09);
        for (const k of [0.45, 1]) out.fine.push(...cut([place(Array.from({ length: 13 }, (_, i) => [c0 + Math.cos((i / 6) * Math.PI) * r * k, c1 + Math.sin((i / 6) * Math.PI) * r * k]))], g));
      }
      if (g.mineral === 'plagioclase' && !g.base && width > 8) for (const d of [0.1, 0.2]) {
        const q = inset(g.flat, width * d);
        if (q.length > 2) out.fine.push(...cut([place(resample(loop(q), 1))], g));
      }
    }
  }
  return out;
}

/** Fantasi: kornet fylles med agatringer, blader eller stjerner. */
function fantasyLines(g, o, width, [cx, cy]) {
  const { rng } = o;
  const ring = resample(loop(g.flat), Math.max(0.6, width / 16));
  const step = Math.max(0.9, width * 0.09);
  if (o.form === 'stars') {
    const n = Math.max(8, Math.min(40, Math.round((width * 3) / step)));
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 2 * Math.PI + g.axis;
      const from = width * (i % 2 ? 0.22 : 0.08);
      return clipToShape([[[cx + Math.cos(a) * from, cy + Math.sin(a) * from], [cx + Math.cos(a) * width * 2, cy + Math.sin(a) * width * 2]]], [ring])[0];
    }).filter(Boolean);
  }
  if (o.form === 'leaves') {
    const u = [Math.cos(g.axis), Math.sin(g.axis)];
    const lines = [[[cx - u[0] * width * 2, cy - u[1] * width * 2], [cx + u[0] * width * 2, cy + u[1] * width * 2]]];
    for (let t = -1.4 * width; t < 1.4 * width; t += step * 1.4) for (const s of [-1, 1]) lines.push(Array.from({ length: 9 }, (_, i) => {
      const d = (i / 8) * width;
      const along = t + d * 0.75 - (d * d) / (width * 4);
      return [cx + u[0] * along - u[1] * d * s, cy + u[1] * along + u[0] * d * s];
    }));
    return clipToShape(lines, [ring]);
  }
  const lines = [];
  // Agat: ringene følger kanten, og midten ligger litt skjevt
  const [mx, my] = [cx + rng.range(-0.12, 0.12) * width, cy + rng.range(-0.12, 0.12) * width];
  for (let k = 1 - step / (width * 0.55); k > 0.08; k -= (step / (width * 0.55)) * rng.range(0.6, 1.3)) lines.push(ring.map(([x, y]) => { const f = k * (1 + 0.05 * Math.sin(5 * Math.atan2(y - my, x - mx) + k * 6)); return [mx + (x - mx) * f, my + (y - my) * f]; }));
  return lines;
}

/** Runde synsfelt side om side, ett for hvert mineral. */
export function sampleFields(b, count, textMm) {
  let best = null;
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const [w, h] = [b.w / cols, b.h / rows];
    const r = Math.min(w * 0.46, (h - textMm * 2.4) * 0.48);
    if (!best || r > best.r) best = { cols, rows, w, h, r };
  }
  const { cols, rows, w, h, r } = best;
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? count - cols * (rows - 1) : cols;
    return { x: b.x + b.w / 2 + ((i % cols) - (inRow - 1) / 2) * w, y: b.y + row * h + (h - textMm * 2.4) / 2, r };
  }).filter((q) => q.r > 1);
}

export const circle = (x, y, r) => Array.from({ length: 121 }, (_, i) => [x + r * Math.cos((i / 60) * Math.PI), y + r * Math.sin((i / 60) * Math.PI)]);

/** Tekst midtstilt om x, krympet når den er bredere enn plassen. */
export function centredText(text, x, y, size, room) {
  const s = Math.min(size, (size * room) / Math.max(1, textWidth(text, size, { keepCase: true })));
  return textPolylines(text, x - textWidth(text, s, { keepCase: true }) / 2, y, s, { keepCase: true });
}

export const inView = (list, view) => (view ? clipToShape(list, [view]) : list);
