// core/strokeFont.js
// Enkel énstreks-skrift (Hershey-aktig) for plotter: hver bokstav er noen få linjer pennen kan
// følge, uten fyll. Store bokstaver, tall, ÆØÅ/ÄÖÜ/É og vanlige tegn. Rutenett: bredde 4,
// høyde 6 (0 = topp, 6 = grunnlinje). DOM-fri.

const O = '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0';
const A = '0,6 2,0 4,6|0.7,4 3.3,4';
const U = '0,0 0,5 1,6 3,6 4,5 4,0';
const DOTS = '|1.2,-1 1.2,-0.6|2.8,-1 2.8,-0.6';
const P = '0,6 0,0 3,0 4,1 4,2 3,3 0,3';
const E = '4,0 0,0 0,6 4,6|0,3 3,3';

const GLYPHS = {
  A, B: '0,6 0,0 3,0 4,0.8 4,2.2 3,3 0,3|3,3 4,3.8 4,5.2 3,6 0,6', C: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5',
  D: '0,0 0,6 2.5,6 4,4.5 4,1.5 2.5,0 0,0', E, F: '4,0 0,0 0,6|0,3 3,3', G: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.5 2.5,3.5',
  H: '0,0 0,6|4,0 4,6|0,3 4,3', I: ['2,0 2,6|1,0 3,0|1,6 3,6', 4], J: '4,0 4,5 3,6 1,6 0,5', K: '0,0 0,6|4,0 0,4|1.3,2.7 4,6',
  L: '0,0 0,6 4,6', M: '0,6 0,0 2,3.5 4,0 4,6', N: '0,6 0,0 4,6 4,0', O, P, Q: O + '|2.5,4.5 4,6', R: P + '|2,3 4,6',
  S: '4,1 3,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 1,6 0,5', T: '0,0 4,0|2,0 2,6', U, V: '0,0 2,6 4,0', W: '0,0 1,6 2,2.5 3,6 4,0',
  X: '0,0 4,6|4,0 0,6', Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 4,0 0,6 4,6',
  Æ: ['0,6 2,0 6,0|1,3.5 3.2,3.5|3.2,0 3.2,6 6,6|3.2,3 5.5,3', 6], Ø: O + '|0.2,5.8 3.8,0.2',
  Å: '0,6 2,0 4,6|0.7,4 3.3,4|2,-0.4 1.4,-1 2,-1.6 2.6,-1 2,-0.4', Ä: A + DOTS, Ö: O + DOTS, Ü: U + DOTS, É: E + '|1.5,-0.6 2.5,-1.4',
  0: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', 1: '1,1 2,0 2,6|1,6 3,6', 2: '0,1 1,0 3,0 4,1 4,2 0,6 4,6',
  3: '0,0 4,0 2,2.5 3,2.5 4,3.5 4,5 3,6 1,6 0,5', 4: '3,6 3,0 0,4 4,4', 5: '4,0 0,0 0,2.5 3,2.5 4,3.5 4,5 3,6 1,6 0,5',
  6: '3.5,0 2,0 0,2 0,5 1,6 3,6 4,5 4,3.8 3,2.8 1,2.8 0,3.8', 7: '0,0 4,0 1.5,6',
  8: '1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3 1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3', 9: '0.5,6 2,6 4,4 4,1 3,0 1,0 0,1 0,2.2 1,3.2 3,3.2 4,2.2',
  ' ': ['', 2.5], '.': ['0.5,5.6 0.5,6', 1], ',': ['0.6,5.6 0.6,6 0.2,6.8', 1], ':': ['0.5,2 0.5,2.4|0.5,5.6 0.5,6', 1],
  ';': ['0.5,2 0.5,2.4|0.6,5.6 0.6,6 0.2,6.8', 1], '-': ['0,3 3,3', 3], '°': ['1,0 1.6,0.6 1,1.2 0.4,0.6 1,0', 2],
  '/': ['0,6 3,0', 3], '(': ['1.5,0 0.5,1.5 0.5,4.5 1.5,6', 2], ')': ['0.5,0 1.5,1.5 1.5,4.5 0.5,6', 2], "'": ['0.5,0 0.5,1.5', 1],
  '+': ['0,3 3,3|1.5,1.5 1.5,4.5', 3], '=': ['0,2.3 3,2.3|0,3.7 3,3.7', 3], '?': '0,1 1,0 3,0 4,1 4,2 2,3.5 2,4.5|2,5.6 2,6',
  '!': ['0.5,0 0.5,4.2|0.5,5.6 0.5,6', 1], '–': ['0,3 4,3', 4], '·': ['0.5,2.8 0.5,3.2', 1],
};

const parsed = {};
function glyph(ch) {
  const c = ch.toUpperCase();
  if (parsed[c]) return parsed[c];
  let g = GLYPHS[c] ?? GLYPHS['?'];
  const [def, width] = Array.isArray(g) ? g : [g, 4];
  const strokes = def ? def.split('|').map((s) => s.trim().split(/\s+/).map((p) => p.split(',').map(Number))) : [];
  return (parsed[c] = { strokes, width });
}

const GAP = 1.4;

/** Bredde i mm for tekst med versalhøyde sizeMm. */
export function textWidth(str, sizeMm) {
  const k = sizeMm / 6;
  let w = 0;
  for (const ch of String(str)) w += (glyph(ch).width + GAP) * k;
  return Math.max(0, w - GAP * k);
}

/**
 * Tekst som polylinjer. (x, y) er grunnlinjen; align: 'left' | 'center' | 'right'.
 * letterSpacing legges til mellom bokstavene (mm).
 */
export function textPolylines(str, x, y, sizeMm, { align = 'left', letterSpacing = 0 } = {}) {
  const k = sizeMm / 6;
  const chars = [...String(str)];
  const total = textWidth(str, sizeMm) + letterSpacing * Math.max(0, chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const top = y - sizeMm;
  const out = [];
  for (const ch of chars) {
    const g = glyph(ch);
    for (const s of g.strokes) if (s.length >= 2) out.push(s.map(([gx, gy]) => [cx + gx * k, top + gy * k]));
    cx += (g.width + GAP) * k + letterSpacing;
  }
  return out;
}
