// core/borders.js
// Kanter rundt et rektangel inne på arket (kalenderen, hver måned eller et design). Rammestilene kommer fra
// core/frame.js; her er i tillegg border med mønster: à la grecque, blader, trekanter, ruter, åttebladroser og hjerter.
// Alt holder seg innenfor rektangelet. DOM-fri.

import { buildFrame, FRAME_STYLES, FRAME_STYLE_LABELS } from './frame.js';

const PATTERN_LABELS = {
  meander: 'Gresk bord (à la grecque)',
  vine: 'Bladranke',
  triangles: 'Trekanter',
  diamonds: 'Ruter i rekke',
  roses: 'Åttebladroser (strikkemønster)',
  hearts: 'Hjerter',
};
export const BORDER_STYLES = ['none', ...FRAME_STYLES, ...Object.keys(PATTERN_LABELS)];
export const BORDER_LABELS = { none: 'Ingen', ...FRAME_STYLE_LABELS, ...PATTERN_LABELS };

const WAVES = new Set(['wavy', 'zigzag', 'scalloped', 'stamp', 'rope']);
const LINE_GAP = 1.5;

const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const curve = (f, n) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Blad fra a til b, med bredden w som del av lengden, og en midtnerve. */
function leaf([ax, ay], [bx, by], w = 0.28) {
  const dx = bx - ax, dy = by - ay;
  const side = (s) => curve((t) => { const k = Math.sin(Math.PI * t ** 0.8) * w * s; return [ax + dx * t - dy * k, ay + dy * t + dx * k]; }, 10);
  return [[...side(1), ...side(-1).reverse().slice(1)], [[ax, ay], [ax + dx * 0.7, ay + dy * 0.7]]];
}
/** Åttebladrose: åtte skrå ruter rundt (cx, cy), spissene r ut fra midten. */
function rose(cx, cy, r) {
  const a = r / 2;
  const out = [];
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    out.push([[0, 0], [a, a], [a, 2 * a], [0, a], [0, 0]].map(([x, y]) => [cx + x * sx, cy + y * sy]));
    out.push([[a, a], [2 * a, a], [a, 0], [0, 0]].map(([x, y]) => [cx + x * sx, cy + y * sy]));
  }
  return out;
}
const heart = (cx, cy, r) => curve((t) => {
  const a = t * Math.PI * 2;
  return [cx + (r * 16 * Math.sin(a) ** 3) / 17, cy - (r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))) / 17];
}, 32);

// Mønstrene i en rute: u langs kanten (0–aspect), v innover (0 = ytterst, 1 = innerst).
// rails: linjer langs hele kanten. corner: hjørneruten, der (0, 0) er arkets ytre hjørne. upright: figuren dreies ikke.
const PATTERNS = {
  meander: {
    aspect: 1, rails: [0, 1],
    cell: [[[0, 0.8], [0, 0.2], [0.8, 0.2], [0.8, 0.62], [0.4, 0.62], [0.4, 0.42]], [[0, 0.8], [1, 0.8]]],
    corner: [box(0, 0, 1, 1), box(0.2, 0.2, 0.6, 0.6), box(0.4, 0.4, 0.2, 0.2)],
  },
  vine: {
    aspect: 2, rails: [],
    cell: [curve((t) => [2 * t, 0.5 - 0.17 * Math.sin(t * Math.PI * 2)], 24), ...leaf([0.5, 0.33], [1.05, 0.02]), ...leaf([1.5, 0.67], [2.05, 0.98])],
    corner: [curve((t) => [1 - 0.5 * Math.sin((t * Math.PI) / 2), 1 - 0.5 * Math.cos((t * Math.PI) / 2)], 12), ...leaf([0.6, 0.6], [0.06, 0.06], 0.3)],
  },
  triangles: {
    aspect: 1, rails: [0, 1],
    cell: [[[0, 1], [0.5, 0], [1, 1]], [[0.25, 1], [0.5, 0.5], [0.75, 1]]],
    corner: [box(0, 0, 1, 1), [[0, 0], [1, 1]], [[1, 0], [0, 1]]],
  },
  diamonds: {
    aspect: 1.2, rails: [0, 1],
    cell: [[[0, 0.5], [0.6, 0.06], [1.2, 0.5], [0.6, 0.94], [0, 0.5]], [[0.3, 0.5], [0.6, 0.28], [0.9, 0.5], [0.6, 0.72], [0.3, 0.5]]],
    corner: [box(0, 0, 1, 1), [[0.5, 0.06], [0.94, 0.5], [0.5, 0.94], [0.06, 0.5], [0.5, 0.06]]],
  },
  roses: { aspect: 1.15, rails: [0, 1], cell: rose(0.575, 0.5, 0.42), corner: [box(0, 0, 1, 1), ...rose(0.5, 0.5, 0.42)] },
  hearts: { aspect: 1.1, rails: [], upright: (cx, cy, s) => [heart(cx, cy - s * 0.03, s * 0.4)] },
};

function patternBorder({ x, y, w, h }, s, pat) {
  const out = [];
  const x1 = x + w, y1 = y + h;
  // Hver side: startpunkt, retning langs kanten og retning innover
  const sides = [
    [[x, y], [1, 0], [0, 1], w],
    [[x1, y], [0, 1], [-1, 0], h],
    [[x1, y1], [-1, 0], [0, -1], w],
    [[x, y1], [0, -1], [1, 0], h],
  ];
  for (const [[ox, oy], d, n, len] of sides) {
    const run = len - 2 * s;
    const count = Math.max(1, Math.round(run / (s * pat.aspect)));
    const step = run / count;
    const at = (u, v) => [ox + d[0] * u + n[0] * v, oy + d[1] * u + n[1] * v];
    if (pat.upright) {
      for (let i = 0; i < count; i++) out.push(...pat.upright(...at(s + (i + 0.5) * step, s / 2), Math.min(s, step)));
      out.push(...pat.upright(...at(s / 2, s / 2), s));
      continue;
    }
    for (let i = 0; i < count; i++) for (const pl of pat.cell) out.push(pl.map(([u, v]) => at(s + (i + u / pat.aspect) * step, v * s)));
    for (const v of pat.rails) out.push([at(s, v * s), at(len - s, v * s)]);
    for (const pl of pat.corner) out.push(pl.map(([u, v]) => at(u * s, v * s)));
  }
  return out;
}

/**
 * Kant rundt et rektangel. Alt tegnes innenfor.
 * @param rect { x, y, w, h } i mm
 * @param o { style, sizeMm (størrelsen på mønsteret), lines (antall parallelle linjer) }
 * @returns { polylines, inner } der inner er rektangelet som er ledig innenfor kanten
 */
export function borderAround(rect, { style = 'none', sizeMm = 5, lines = 1 } = {}) {
  if (!style || style === 'none' || rect.w < 6 || rect.h < 6) return { polylines: [], inner: rect };
  const s = Math.max(1, Math.min(sizeMm, Math.min(rect.w, rect.h) / 6));
  const shrink = (d) => ({ x: rect.x + d, y: rect.y + d, w: rect.w - 2 * d, h: rect.h - 2 * d });
  const pat = PATTERNS[style];
  if (pat) return { polylines: patternBorder(rect, s, pat), inner: shrink(s) };
  const amp = WAVES.has(style) ? s / 4 : style === 'dotted' ? Math.max(0.15, s * 0.15) : 0; // hvor langt mønsteret går ut fra linjen
  const n = style === 'band' ? 1 : style === 'double' ? 2 : Math.max(1, Math.min(6, Math.round(lines)));
  const r = shrink(amp);
  // Rammen regnes ut i sitt eget koordinatsystem, så den aldri flyttes av arkkanten
  const M = 10;
  const polylines = buildFrame(
    { boundsMm: { x: M, y: M, w: r.w, h: r.h }, widthMm: r.w + 2 * M, heightMm: r.h + 2 * M },
    { frameStyle: style, frameLineCount: n, frameDoubleGapMm: LINE_GAP, frameCornerMm: s * 1.5, frameWaveAmpMm: amp, frameWaveLenMm: s * 1.6, frameBandMm: s, frameHatchMm: Math.max(0.6, s / 4), cornerTickMm: s * 2, frameDashMm: style === 'dotted' ? s * 0.3 : s * 0.6, frameDashGapMm: style === 'dotted' ? s * 0.6 : s * 0.4 },
  ).map((pl) => pl.map(([x, y]) => [x - M + r.x, y - M + r.y]));
  // Hjørner som går innover, trenger litt mer luft; hjørnemerkene legger linjene utover og må ikke ut av rektangelet
  const deep = { 'inner-round': s * 0.7, deco: s * 0.7, chamfer: s * 0.4, 'corner-brackets': s, band: s }[style] || 0;
  if (style === 'corner-ticks' && n > 1) return borderInset(rect, polylines, (n - 1) * LINE_GAP);
  return { polylines, inner: shrink(2 * amp + (n - 1) * LINE_GAP + deep) };
}

function borderInset(rect, polylines, d) {
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const move = (v, c) => v - Math.sign(v - c) * d;
  return { polylines: polylines.map((pl) => pl.map(([x, y]) => [move(x, cx), move(y, cy)])), inner: { x: rect.x + d, y: rect.y + d, w: rect.w - 2 * d, h: rect.h - 2 * d } };
}
