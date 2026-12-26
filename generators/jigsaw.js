// generators/jigsaw.js
// Puslespill: et rutenett av brikker med klassiske knotter (tapper), som tegnes eller skjæres.
// Hver indre kant får en knott som peker tilfeldig inn eller ut, med litt variasjon i form og
// plassering så brikkene blir ulike. Kantene tegnes som lange, sammenhengende linjer (rad for rad
// og kolonne for kolonne), så pennen løftes sjelden. Formen er skrevet fra bunnen av her.
// Når en form er valgt i «Form», bygges brikkene etter den (core/shapePieces.js).

import { cutPieces, shapeParts, bboxOf } from '../core/shapePieces.js';
import { clipPolyline } from '../core/clipper.js';
import { clipToShape } from '../core/shapes.js';

const PRESETS = {
  classic: { cols: 6, rows: 4, tabStyle: 'classic', tabSize: 22, jitter: 45, cornerRadiusMm: 3 },
  kids: { cols: 4, rows: 3, tabStyle: 'round', tabSize: 26, jitter: 30, cornerRadiusMm: 6 },
  many: { cols: 20, rows: 14, tabStyle: 'classic', tabSize: 22, jitter: 50, cornerRadiusMm: 2 },
  wave: { cols: 8, rows: 6, tabStyle: 'wave', jitter: 60, cornerRadiusMm: 3 },
};

export const meta = {
  id: 'jigsaw',
  name: 'Puslespill',
  category: 'Tekst, lyd og verktøy',
  // Brikkene følger formen fra «Form» nøyaktig, også som ett av flere lag (core/pipeline.js)
  shapeExact: true,
  drawsShapeEdge: (p) => p.drawFrame !== false,
  params: [
    { key: 'kind', label: 'Type', type: 'select', options: Object.keys(PRESETS), labels: { classic: 'Klassisk (6 × 4)', kids: 'Barnepuslespill (store brikker)', many: 'Mange brikker (20 × 14)', wave: 'Bølgekanter' }, default: 'classic', preset: true },
    { key: 'cols', label: 'Brikker bortover', type: 'range', min: 2, max: 40, step: 1, default: 6 },
    { key: 'rows', label: 'Brikker nedover', type: 'range', min: 2, max: 40, step: 1, default: 4 },
    { key: 'squarePieces', label: 'Kvadratiske brikker (tilpass antallet)', type: 'checkbox', default: true, help: 'Antall brikker nedover justeres så brikkene blir omtrent kvadratiske.' },
    { key: 'tabStyle', label: 'Knotter', type: 'select', options: ['classic', 'round', 'wave', 'none'], labels: { classic: 'Klassiske knotter', round: 'Runde knotter', wave: 'Bølgekanter (ingen knotter)', none: 'Rette kanter (rutenett)' }, default: 'classic' },
    { key: 'tabSize', label: 'Knottstørrelse (% av brikken)', type: 'range', min: 10, max: 32, step: 1, default: 22, showIf: (p) => p.tabStyle === 'classic' || p.tabStyle === 'round' },
    { key: 'jitter', label: 'Variasjon (%)', type: 'range', min: 0, max: 100, step: 1, default: 45, help: 'Hvor ulike brikkene blir: 0 gir like knotter, 100 gir hver knott sin egen plassering, størrelse, bredde og helling, og buede kanter.' },
    { key: 'cornerRadiusMm', label: 'Avrundede ytre hjørner (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 3 },
    { key: 'minEdgePct', label: 'Minste kantbrikke når en form er valgt (% av en hel brikke)', type: 'range', min: 0, max: 80, step: 1, default: 35, help: 'Velger du en form i «Form», blir kanten av formen kanten av puslespillet. Biter som er mindre enn dette, slås sammen med nabobrikken.' },
    { key: 'drawFrame', label: 'Tegn ytterkanten', type: 'checkbox', default: true, help: 'Ytterkanten kommer på eget lag, så den kan tegnes eller skjæres sist.' },
    { key: 'numbers', label: 'Nummer på baksiden (speilvendt)', type: 'checkbox', default: false, help: 'Et eget lag med små tall midt i hver brikke, speilvendt så de kan tegnes på baksiden av et nytt ark.' },
  ],
  presets: PRESETS,
};

// Én kant fra (0,0) til (1,0) med knott opp (y < 0 er «ut» på venstre side av kanten), som punkter.
// Hodet er en ellipse (en sirkel i «Runde knotter») på en smalere hals, så brikkene alltid griper
// i hverandre. Med variasjon 0 er alle knottene like. Med mer variasjon får hver knott sin egen
// plassering, størrelse, bredde, høyde, hals og helling, og kantene mellom dem buer mer.
function knobEdge(rng, size, jitter, round) {
  const j = (a) => (rng() * 2 - 1) * a * jitter;
  const s = size * (1 + j(0.32));
  const flat = round ? 1 : 1.2 * (1 + j(0.32)); // bredde mot høyde
  const rx = s * 0.66 * Math.sqrt(flat), ry = (s * 0.66) / Math.sqrt(flat);
  const neck = Math.min(rx, ry) * (round ? 0.52 : 0.62) * (1 + j(0.25)); // halve halsen
  const stem = s * (round ? 0.34 : 0.4) * (1 + j(0.4));
  const turn = j(round ? 0.3 : 0.45), lean = j(0.25) * s;
  const foot = neck + s * 0.1;
  const reach = Math.max(rx, foot) + Math.abs(lean) + 0.06;
  const c = Math.max(reach, Math.min(1 - reach, 0.5 + j(0.17)));
  const hx = c + lean, hy = -(stem + ry), co = Math.cos(turn), si = Math.sin(turn);
  // Punkt og retning på hodet; vinkelen måles fra bunnen av ellipsen, mot venstre
  const at = (t) => { const x = -rx * Math.sin(t), y = ry * Math.cos(t); return [hx + x * co - y * si, hy + x * si + y * co]; };
  const dir = (t) => { const x = -rx * Math.cos(t), y = -ry * Math.sin(t), l = Math.hypot(x, y); return [(x * co - y * si) / l, (x * si + y * co) / l]; };
  const open = Math.asin(neck / rx), from = open, to = 2 * Math.PI - open;
  const A = at(from), B = at(to), da = dir(from), db = dir(to), k = s * 0.26;
  const w1 = j(0.09), w2 = j(0.09);
  const left = bezierPoints([
    [[0, 0], [(c - foot) * 0.4, w1], [(c - foot) * 0.75, 0], [c - foot, 0]],
    [[c - foot, 0], [c - foot + k * 0.8, 0], [A[0] - da[0] * k, A[1] - da[1] * k], A],
  ]);
  const right = bezierPoints([
    [B, [B[0] + db[0] * k, B[1] + db[1] * k], [c + foot - k * 0.8, 0], [c + foot, 0]],
    [[c + foot, 0], [c + foot + (1 - c - foot) * 0.25, 0], [c + foot + (1 - c - foot) * 0.6, w2], [1, 0]],
  ]);
  const head = [];
  for (let i = 1; i < 28; i++) head.push(at(from + ((to - from) * i) / 28));
  return [...left, ...head, ...right];
}

function waveEdge(rng, jitter) {
  const a = 0.08 + rng() * 0.06 * jitter;
  const ph = rng() < 0.5 ? 1 : -1;
  return [[[0, 0], [0.3, a * ph], [0.7, -a * ph], [1, 0]]];
}

function bezierPoints(segs, n = 12) {
  const out = [];
  segs.forEach((s, k) => {
    for (let i = k === 0 ? 0 : 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      out.push([
        u * u * u * s[0][0] + 3 * u * u * t * s[1][0] + 3 * u * t * t * s[2][0] + t * t * t * s[3][0],
        u * u * u * s[0][1] + 3 * u * u * t * s[1][1] + 3 * u * t * t * s[2][1] + t * t * t * s[3][1],
      ]);
    }
  });
  return out;
}

function roundedRect(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (r < 0.01) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  const out = [];
  const arc = (cx, cy, a0) => {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2);
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  arc(x + w - r, y + r, -Math.PI / 2);
  arc(x + w - r, y + h - r, 0);
  arc(x + r, y + h - r, Math.PI / 2);
  arc(x + r, y + r, Math.PI);
  out.push(out[0]);
  return out;
}

export function generate({ boundsMm: b, params: p, rng: R, shapeWall = null }) {
  const rng = typeof R === 'function' ? R : () => R.random();
  // Uten form er det rektangelet i «Avrundede ytre hjørner» som er kanten
  const plain = { mode: 'inside', rings: [roundedRect(b.x, b.y, b.w, b.h, p.cornerRadiusMm ?? 3).slice(0, -1)], edge: true, gapMm: 0 };
  return puzzle(b, p, rng, shapeWall?.exact ? shapeWall : plain);
}

/** Puslespillet: brikker inne i formen, utenfor den eller begge deler. */
function puzzle(b, p, rng, wall) {
  const jitter = (p.jitter ?? 45) / 100;
  const size = (p.tabSize ?? 22) / 100;
  const style = p.tabStyle || 'classic';
  const tab = style === 'none' ? null : (k) => (style === 'wave' ? bezierPoints(waveEdge(rng, jitter)) : knobEdge(rng, size * k, jitter, style === 'round'));
  const cols = Math.max(2, Math.round(p.cols)), rows = Math.max(2, Math.round(p.rows));
  const cuts = [], edge = [], pieces = [];
  let unit = Infinity;
  const add = (o, cw, ch) => {
    const box = o.outside ? b : bboxOf(o.rings);
    const r = cutPieces({ ...o, cols: Math.max(1, Math.round(box.w / cw)), rows: Math.max(1, Math.round(box.h / ch)), jitter, minPiece: (p.minEdgePct ?? 35) / 100, rng, tab, centers: !!p.numbers });
    for (const c of r.cuts) cuts.push(c);
    pieces.push(...r.pieces.map((q) => ({ ...q, row: Math.floor((q.cy - b.y) / ch) })));
    unit = Math.min(unit, r.cw || Infinity, r.ch || Infinity);
  };
  const rect = (r) => roundedRect(b.x, b.y, b.w, b.h, r);
  const grow = (pts, e) => pts.slice(0, -1).map(([x, y]) => [x + Math.sign(x - b.x - b.w / 2) * e, y + Math.sign(y - b.y - b.h / 2) * e]);
  const closed = (r) => [...r, r[0]];

  if (wall.mode === 'inside') {
    // Flere former på arket (eller bokstaver) blir hvert sitt puslespill, med like store brikker
    const all = bboxOf(wall.rings);
    const over = all.x < b.x - 1e-6 || all.y < b.y - 1e-6 || all.x + all.w > b.x + b.w + 1e-6 || all.y + all.h > b.y + b.h + 1e-6;
    const cw = all.w / cols, ch = p.squarePieces ? cw : all.h / rows;
    for (const rings of shapeParts(wall.rings)) add({ rings, rect: over ? rect(0).slice(0, -1) : null }, cw, ch);
    if (wall.edge) edge.push(...wall.rings.map(closed).flatMap((r) => (over ? clipPolyline(r, b) : [r])));
    // Formen går ut over margen: puslespillet lukkes langs margen
    if (over) edge.push(...clipToShape([rect(0)], wall.rings, 'inside'));
  }
  const outer = wall.mode === 'outside' ? wall.rings : wall.outerRings;
  if (outer) {
    const frame = rect(p.cornerRadiusMm ?? 3);
    const cw = b.w / cols, ch = p.squarePieces ? cw : b.h / rows;
    add({ rings: outer, rect: grow(frame, 1e-3), outside: true }, cw, ch);
    if (wall.edge && (wall.mode === 'outside' || wall.gapMm > 0)) edge.push(...clipToShape(outer.map(closed).flatMap((r) => clipPolyline(r, b)), [frame.slice(0, -1)], 'inside'));
    edge.push(...clipToShape([frame], outer, 'outside'));
  }

  const layers = [{ layerIndex: 0, name: 'Brikker', polylines: cuts }];
  if (p.drawFrame !== false) layers.push({ layerIndex: 1, name: 'Ytterkant', polylines: edge });
  if (p.numbers) {
    const nums = [];
    const ts = Math.max(2, unit * 0.18);
    // Nummerert rad for rad ovenfra; speilvendt om midten av arket, som når det snus
    const order = pieces.filter((q) => q.center).sort((m, n) => m.row - n.row || m.cx - n.cx);
    order.forEach((q, i) => {
      const n = String(i + 1);
      const w = n.length * 0.5 + (n.length - 1) * 0.25; // bredden når høyden er 1
      const h = Math.min(ts, (q.room * 1.7) / Math.hypot(w, 1));
      if (h < 0.8) return; // ikke lesbart
      const mx = 2 * b.x + b.w - q.center[0];
      nums.push(...digitLines(n, mx, q.center[1], h).map((pl) => pl.map(([x, y]) => [2 * mx - x, y])));
    });
    layers.push({ layerIndex: 2, name: 'Nummer (bakside)', polylines: nums, shapeFree: true });
  }
  return layers;
}

// Enkle sjusegment-tall, så generatoren ikke trenger skrifta (og tallene blir tydelige i små størrelser)
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function digitLines(str, cx, cy, h) {
  const w = h * 0.5, gap = h * 0.25;
  const total = str.length * w + (str.length - 1) * gap;
  let x = cx - total / 2;
  const y = cy - h / 2;
  const out = [];
  for (const ch of str) {
    const s = SEG[ch] || '';
    const P = { a: [[x, y], [x + w, y]], b: [[x + w, y], [x + w, y + h / 2]], c: [[x + w, y + h / 2], [x + w, y + h]], d: [[x, y + h], [x + w, y + h]], e: [[x, y + h / 2], [x, y + h]], f: [[x, y], [x, y + h / 2]], g: [[x, y + h / 2], [x + w, y + h / 2]] };
    for (const k of s) out.push(P[k]);
    x += w + gap;
  }
  return out;
}
