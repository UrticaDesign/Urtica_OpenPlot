// core/thinSlide.js
// Setter sammen tegningen av et tynnslip: hele arket, et rundt synsfelt eller prøver av hvert mineral, og leser kornene
// i et eget mikroskopfoto. DOM-fri.

import { clipPolyline } from './clipper.js';
import { sampleGrid } from './edgeTrace.js';
import { fillRings } from './fillEngine.js';
import { createNoise } from './noise.js';
import { boundaryPolylines, rgbHex } from './paintSegment.js';
import { grainRings, splitGrains } from './photoGrains.js';
import { photoPlace } from './photoPlace.js';
import { joinSurface, surfaceGrows } from './photoSurface.js';
import { createRng } from './prng.js';
import { centredText, circle, COLOURS, drawGrains, grains, inView, MINERAL_KEYS, mineralName, mixedRock, rockName, ROCKS, sampleFields } from './thinSection.js';
import { deepen } from '../generators/mapFromImage.js';

const HEX = ['#7b8188', '#c98a12', '#c23a5e', '#2f62b8', '#2f8f5b', '#c98fae'];
const GROUPS = ['Kvarts', 'Feltspat', 'Glimmer', 'Pyroksen og hornblende', 'Olivin og granat', 'Kalkspat'];
const GROUP_HEX = ['#7b8188', '#c98fae', '#8a5a2c', '#2f8f5b', '#c98a12', '#2f62b8'];

const own = (p) => mixedRock(Object.fromEntries(MINERAL_KEYS.map((k) => [k, p[`mix${k[0].toUpperCase()}${k.slice(1)}`]])));
const rockOf = (p) => (p.thinRock === 'own' ? own(p) : ROCKS[p.thinRock] ?? ROCKS.granite);

/** size: størrelsen på kornene (mm). */
function slide(p, b, rock, size, seed) {
  const [rng, noise] = [createRng(seed), createNoise(seed)];
  const natural = p.thinNaturalPct / 100;
  const list = grains(b, rock, { size, natural, layerDeg: p.layerDeg, foldPct: p.foldPct, rng, noise, seed: (seed % 97) * 3.7 });
  return drawGrains(list, {
    level: Number(p.detail), light: p.thinLight, turnDeg: p.thinTurnDeg, um: p.thinUm, natural,
    fill: p.thinFill, spacing: p.thinGapMm, angle: (p.thinDeg * Math.PI) / 180, follow: p.thinFollow, colour: p.thinColour,
    fantasy: p.fantasy / 100, form: p.thinForm, seed, noise,
  });
}

const PARTS = (q) => [q.rims, q.marks, q.fine, q.dark, ...q.colours];
const blank = () => ({ rims: [], marks: [], fine: [], dark: [], colours: [[], [], [], [], [], []], frame: [], text: [] });
const add = (to, q, view) => {
  const from = PARTS(q).map((list) => inView(list, view));
  PARTS(to).forEach((list, i) => { for (const pl of from[i]) list.push(pl); });
};
const cross = ({ x, y, r }) => [[[x - r, y], [x + r, y]], [[x, y - r], [x, y + r]]];

function drawn(p, b, lang) {
  const seed = Math.round(p.stoneVariation) * 53 + 11;
  const out = blank();
  const mm = p.thinLabel ? p.thinLabelMm : 0;
  if (p.thinRock === 'samples') {
    sampleFields(b, MINERAL_KEYS.length, mm).forEach((f, i) => {
      const key = MINERAL_KEYS[i];
      const box = { x: f.x - f.r, y: f.y - f.r, w: 2 * f.r, h: 2 * f.r };
      // Glimmer, hornblende, granat og malm får sin egen form i en grunn av kvarts
      const shape = { biotite: ['flake', 0.55, 1.5], muscovite: ['flake', 0.55, 1.5], hornblende: ['prism', 0.6, 1.15], plagioclase: ['tablet', 0.6, 1.3], garnet: ['round', 0.4, 1.35], opaque: ['cube', 0.12, 0.55] }[key];
      const rock = { size: 1, even: 1, matrix: shape ? { quartz: 1 } : { [key]: 1 }, crystals: shape ? [[key, ...shape]] : [] };
      const view = circle(f.x, f.y, f.r);
      add(out, slide(p, box, rock, f.r * 0.62, seed + i * 7), view);
      out.frame.push(view, ...(p.thinCross ? cross(f) : []));
      if (mm) out.text.push(...centredText(mineralName(key, lang), f.x, f.y + f.r + mm * 1.6, mm, b.w / 3));
    });
    return out;
  }
  const rock = rockOf(p);
  const foot = mm ? mm * 3.6 : 0;
  const area = { x: b.x, y: b.y, w: b.w, h: b.h - foot };
  let view = null;
  let box = area;
  if (p.thinView === 'circle') {
    const r = Math.min(area.w, area.h) / 2 - 0.3;
    const f = { x: area.x + area.w / 2, y: area.y + area.h / 2, r };
    view = circle(f.x, f.y, r);
    box = { x: f.x - r, y: f.y - r, w: 2 * r, h: 2 * r };
    out.frame.push(view, ...(p.thinCross ? cross(f) : []));
  }
  const q = slide(p, box, rock, p.thinGrainMm, seed);
  if (view) add(out, q, view);
  else PARTS(q).forEach((list, i) => { for (const pl of list) for (const part of clipPolyline(pl, area)) PARTS(out)[i].push(part); });
  if (mm) {
    const has = [...rock.crystals.map((c) => [c[0], c[2]]), ...Object.entries(rock.matrix).map(([k, v]) => [k, v * (1 - rock.crystals.reduce((s, c) => s + c[2], 0))])];
    const total = Object.entries(has.reduce((s, [k, v]) => ({ ...s, [k]: (s[k] ?? 0) + v }), {})).sort((c, d) => d[1] - c[1]).map(([k]) => mineralName(k, lang));
    const x = b.x + b.w / 2;
    if (p.thinRock !== 'own') out.text.push(...centredText(rockName(p.thinRock, lang), x, b.y + b.h - mm * 1.9, mm * 1.25, b.w));
    out.text.push(...centredText(total.join(' · '), x, b.y + b.h - mm * 0.35, mm, b.w));
  }
  return out;
}

/** Leser kornene i et mikroskopfoto: hvert felt med jevn farge blir et korn (core/photoGrains.js). */
function readSlide(p, b, img, seed) {
  const place = photoPlace(img, b, surfaceGrows(p) ? p.photoPct / 100 : null);
  const { width: W, height: H } = img;
  const raw = Object.fromEntries(['r', 'g', 'b'].map((c) => [c, img.grids.raw(c)]));
  const at = {
    sampleChannel(x, y, c) {
      const u = (x - place.x) / place.perPx;
      const px = Math.max(0, Math.min(W - 1, Math.floor(place.flip ? W - u : u)));
      return raw[c][Math.max(0, Math.min(H - 1, Math.floor((y - place.y) / place.perPx))) * W + px];
    },
  };
  const level = Number(p.detail);
  const box = { x: place.x, y: place.y, w: place.w, h: place.h };
  const least = p.thinLeastMm * [2, 1.4, 1, 0.7][level - 1];
  const res = Math.max(place.perPx, Math.max(place.w, place.h) / 480);
  const grid = ['r', 'g', 'b'].map((c) => sampleGrid(box, res, (x, y) => at.sampleChannel(x, y, c)));
  const { cols: w, rows: h } = grid[0];
  const seg = splitGrains(grid.map((g) => g.data), w, h, { sensitivity: p.sensitivity, least: (least / res) ** 2 });
  const spot = { res, x0: place.x, y0: place.y };
  const rims = boundaryPolylines({ W: w, H: h, labels: seg.labels, ...spot }, { tolMm: 0.08 }).filter((pl) => pl.length > 1);
  const cells = seg.list.map((g, i) => ({ ...g, rings: grainRings(seg, w, i, spot) })).filter((g) => g.rings.length);
  const sizes = cells.map((g) => Math.sqrt(g.count) * res).sort((x, y) => x - y);
  const info = { place: { ...box, flip: place.flip }, stone: true, thin: true, clarity: 1, grains: cells.length, veins: cells.length, whole: true };
  return { place, rims, cells, info, size: sizes.length > 2 ? sizes[sizes.length >> 1] : null };
}

/** Hvilket av de seks fargelagene en farge fra fotoet hører til, og om den er så mørk at kornet er slokt. */
export function layerOfColour([l, a, b]) {
  if (l < 24) return -1;
  const strength = Math.hypot(a, b);
  if (strength < 14) return 0;
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  if (strength < 26 && l > 72) return 5;
  if (hue > 50 && hue < 105) return 1;
  if (hue >= 105 && hue < 200) return 4;
  return hue >= 200 && hue < 300 ? 3 : 2;
}

export function thinSection(ctx) {
  const p = ctx.params;
  const b = ctx.boundsMm;
  const seed = Math.round(p.stoneVariation);
  let out = blank();
  let fiction = [];
  let info;
  let hex = p.thinColour === 'mineral' ? GROUP_HEX : HEX;
  let names = p.thinColour === 'mineral' ? GROUPS : COLOURS;
  if (p.source !== 'photo') out = drawn(p, b, ctx.uiLang);
  else {
    const got = readSlide(p, b, ctx.imageSampler, seed);
    ({ info } = got);
    out.rims = got.rims;
    [hex, names] = [[...HEX], COLOURS];
    // Laget får den fargen som dekker mest i fotoet
    const most = [0, 0, 0, 0, 0, 0];
    if (p.thinFill !== 'none') {
      const [rng, noise] = [createRng(seed), createNoise(seed)];
      for (const c of got.cells) {
        const k = layerOfColour(c.lab);
        if (k >= 0 && c.count > most[k]) [most[k], hex[k]] = [c.count, rgbHex(deepen(c.rgb))];
        const sp = Math.max(0.2, p.thinGapMm * (0.6 + (1.5 * Math.max(0, c.lab[0] - 10)) / 90));
        const deg = p.thinDeg + (p.thinFollow ? rng.range(0, 180) : 0);
        const lines = fillRings(c.rings, { pattern: p.thinFill, spacingMm: sp, angleDeg: deg, waveAmpMm: sp * 0.45, waveLenMm: sp * 4, dotSizeMm: p.thinFill === 'circles' ? sp * 0.6 : Math.min(0.5, sp * 0.35), tileMm: sp * 5 }, rng, noise);
        for (const pl of lines) (k < 0 ? out.dark : out.colours[k]).push(pl);
      }
    }
    if (surfaceGrows(p)) {
      const size = Math.max(4, (p.sizeFromPhoto && got.size) || p.thinGrainMm);
      const flat = (box) => PARTS(slide(p, box, p.thinRock === 'samples' ? ROCKS.granite : rockOf(p), size, seed * 53 + 11)).flat().flatMap((pl) => clipPolyline(pl, box));
      const joined = joinSurface(p, b, got, PARTS(out), flat);
      const l = joined.lists;
      out = { ...blank(), rims: l[0], marks: l[1], fine: l[2], dark: l[3], colours: l.slice(4) };
      fiction = joined.fiction;
    }
    const clip = (list) => list.flatMap((pl) => clipPolyline(pl, b));
    out = { ...out, rims: clip(out.rims), dark: clip(out.dark), colours: out.colours.map(clip) };
  }
  const layers = [
    { layerIndex: 0, name: 'Korngrenser', polylines: [...out.frame, ...out.text, ...out.rims], ...(info && { photo: info }) },
    { layerIndex: 1, name: 'Tvillinger og kløv', color: '#5b4a3f', polylines: out.marks },
    { layerIndex: 2, name: 'Fine detaljer', color: '#6f7d88', polylines: out.fine },
    { layerIndex: 3, name: 'Mørke korn', color: '#23262b', polylines: out.dark },
    { layerIndex: 4, name: 'Fiktiv del', color: '#1f6f8b', polylines: fiction },
    ...out.colours.map((polylines, i) => ({ layerIndex: 6 + i, name: names[i], color: hex[i], polylines })),
  ];
  if (!p.partLayers) return [{ ...layers[0], polylines: layers.flatMap((l) => l.polylines) }];
  return layers.filter((l) => l.photo || l.polylines.length);
}
