// core/strokeFont.js
// Enkel énstreks-skrift (Hershey-aktig) for plotter: hver bokstav er noen få linjer pennen kan
// følge, uten fyll. Store bokstaver, tall, ÆØÅ/ÄÖÜ, ß, bokstaver med aksent og vanlige tegn. Rutenett: bredde 4,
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
  ẞ: '0,6 0,1 1,0 3,0 4,1 2.2,2.4 3.2,2.7 4,3.6 4,5 3,6 1.4,6',
  '&': '4,6 0.8,1.8 0.8,0.8 1.6,0 2.4,0 3,0.8 3,1.6 0.4,3.6 0,4.4 0,5.2 0.8,6 2,6 3.2,5.2 4,3.6',
  '%': '0.4,6 3.6,0|0.8,0 1.6,0.8 0.8,1.6 0,0.8 0.8,0|3.2,4.4 4,5.2 3.2,6 2.4,5.2 3.2,4.4',
  '@': ['3.4,4 2.6,4.4 1.8,4 1.6,3 2,2 2.8,1.7 3.6,2.1 3.4,4 4.2,4.4 5,3.6 5,1.8 4.2,0.6 3,0 1.8,0.2 0.6,1.2 0,2.8 0.2,4.4 1.2,5.6 2.6,6 4,5.8', 5],
  '#': '1.4,0.6 0.8,5.4|3.2,0.6 2.6,5.4|0.2,2.1 4,2.1|0,3.9 3.8,3.9', '*': ['1.3,0.2 1.3,2.8|0.2,0.8 2.4,2.2|2.4,0.8 0.2,2.2', 2.6], _: ['0,6.6 4,6.6', 4],
  '"': ['0.4,0 0.4,1.5|1.4,0 1.4,1.5', 1.8], '«': ['1.5,1.8 0.2,3.2 1.5,4.6|3,1.8 1.7,3.2 3,4.6', 3.2], '»': ['0.2,1.8 1.5,3.2 0.2,4.6|1.7,1.8 3,3.2 1.7,4.6', 3.2],
  '’': ['0.7,0 0.7,0.5 0.3,1.4', 1], '‘': ['0.7,0 0.3,0.9 0.3,1.4', 1], '‚': ['0.7,5.6 0.7,6.1 0.3,7', 1],
  '”': ['0.7,0 0.7,0.5 0.3,1.4|1.7,0 1.7,0.5 1.3,1.4', 2], '“': ['0.7,0 0.3,0.9 0.3,1.4|1.7,0 1.3,0.9 1.3,1.4', 2], '„': ['0.7,5.6 0.7,6.1 0.3,7|1.7,5.6 1.7,6.1 1.3,7', 2],
  '<': ['3,1.2 0,3 3,4.8', 3], '>': ['0,1.2 3,3 0,4.8', 3], '[': ['1.5,0 0.5,0 0.5,6 1.5,6', 1.8], ']': ['0.3,0 1.3,0 1.3,6 0.3,6', 1.8], '—': ['0,3 5.5,3', 5.5], '×': ['0.3,1.7 2.7,4.1|2.7,1.7 0.3,4.1', 3],
  '…': ['0.5,5.6 0.5,6|2.2,5.6 2.2,6|3.9,5.6 3.9,6', 4.4], '€': '4,1 3,0 2,0 1,1 1,5 2,6 3,6 4,5|0,2.4 3,2.4|0,3.6 3,3.6', '§': ['2.8,0.6 2.2,0 1,0 0.4,0.7 0.8,1.5 2.6,2.6 3,3.4 2.4,4.2 1,3.6 0.2,2.8 0.6,1.9|2.4,4.2 2.8,5.2 2.2,6 1,6 0.4,5.4', 3.2],
};

// Små bokstaver: x-høyde fra 2.4 til grunnlinjen 6, oppstrek til 0, nedstrek til 8.
const la = '3,2.4 3,6|3,3.2 2.2,2.4 0.8,2.4 0,3.3 0,5.1 0.8,6 2.2,6 3,5.2';
const lo = '0.8,2.4 2.2,2.4 3,3.3 3,5.1 2.2,6 0.8,6 0,5.1 0,3.3 0.8,2.4';
const lu = '0,2.4 0,5.1 0.8,6 2.1,6 3,5.1|3,2.4 3,6';
const le = '0,4.2 3,4.2 3,3.3 2.2,2.4 0.8,2.4 0,3.3 0,5.1 0.8,6 2.3,6 3,5.4';
const ldots = '|0.9,1.2 0.9,1.5|2.1,1.2 2.1,1.5';
const LOWER = {
  a: [la, 3], b: ['0,0 0,6|0,3.2 0.8,2.4 2.2,2.4 3,3.3 3,5.1 2.2,6 0.8,6 0,5.2', 3], c: ['3,3.1 2.3,2.4 0.8,2.4 0,3.3 0,5.1 0.8,6 2.3,6 3,5.3', 3],
  d: ['3,0 3,6|3,3.2 2.2,2.4 0.8,2.4 0,3.3 0,5.1 0.8,6 2.2,6 3,5.2', 3], e: [le, 3], f: ['2.6,0.3 2.1,0 1.5,0 1,0.6 1,6|0,2.4 2.4,2.4', 2.6],
  g: ['3,2.4 3,7.2 2.2,8 0.8,8 0.1,7.4|3,3.2 2.2,2.4 0.8,2.4 0,3.3 0,5 0.8,5.8 2.2,5.8 3,5', 3], h: ['0,0 0,6|0,3.3 0.9,2.4 2.2,2.4 3,3.2 3,6', 3],
  i: ['0.5,2.4 0.5,6|0.5,0.9 0.5,1.3', 1], j: ['1.5,2.4 1.5,7.3 0.8,8 0,7.8|1.5,0.9 1.5,1.3', 1.5], k: ['0,0 0,6|2.8,2.4 0,4.8|1,4 3,6', 3],
  l: ['0.5,0 0.5,5.4 1,6', 1.2], m: ['0,6 0,2.4|0,3.2 0.7,2.4 1.6,2.4 2.2,3.1 2.2,6|2.2,3.1 2.9,2.4 3.8,2.4 4.4,3.1 4.4,6', 4.4],
  n: ['0,6 0,2.4|0,3.3 0.9,2.4 2.2,2.4 3,3.2 3,6', 3], o: [lo, 3], p: ['0,2.4 0,8|0,3.2 0.8,2.4 2.2,2.4 3,3.3 3,5.1 2.2,6 0.8,6 0,5.2', 3],
  q: ['3,2.4 3,8|3,3.2 2.2,2.4 0.8,2.4 0,3.3 0,5.1 0.8,6 2.2,6 3,5.2', 3], r: ['0,6 0,2.4|0,3.4 1,2.4 2.2,2.4', 2.2],
  s: ['2.9,3 2.2,2.4 0.8,2.4 0.1,3 0.3,3.8 2.7,4.6 3,5.3 2.2,6 0.8,6 0,5.4', 3], t: ['1,0.8 1,5.4 1.6,6 2.3,6|0,2.4 2.2,2.4', 2.3],
  u: [lu, 3], v: ['0,2.4 1.5,6 3,2.4', 3], w: ['0,2.4 1,6 2,3.2 3,6 4,2.4', 4], x: ['0,2.4 3,6|3,2.4 0,6', 3],
  y: ['0,2.4 1.5,6|3,2.4 1.2,7.4 0.6,8 0,8', 3], z: ['0,2.4 3,2.4 0,6 3,6', 3],
  æ: ['2.3,2.4 2.3,6|2.3,3.2 1.6,2.4 0.6,2.4 0,3.3 0,5.1 0.6,6 1.6,6 2.3,5.2|2.3,4.2 4.6,4.2 4.6,3.3 3.9,2.4 3,2.4 2.3,3|2.3,5.2 3,6 4,6 4.6,5.4', 4.6],
  ø: [lo + '|0,6.2 3,2.2', 3], å: [la + '|1.5,0.2 1,0.7 1.5,1.2 2,0.7 1.5,0.2', 3], ä: [la + ldots, 3], ö: [lo + ldots, 3], ü: [lu + ldots, 3],
  é: [le + '|1.2,1.7 2.1,0.8', 3],
};

LOWER.ß = ['0,6 0,1 0.7,0.1 1.7,0 2.5,0.7 2.4,1.8 1.5,2.6 1.7,3.2 2.9,4 3,5.1 2.2,6 1.2,5.8', 3];

// Andre bokstaver med tegn over eller under settes sammen av bokstaven og tegnet: [strek, midten av den (x)].
// Høyden er tilpasset små bokstaver; over store bokstaver flyttes tegnet opp.
const MARKS = {
  '\u0300': '0.9,0.8 1.8,1.7', '\u0301': '1.2,1.7 2.1,0.8', '\u0302': '0.7,1.7 1.5,0.8 2.3,1.7', '\u0303': '0.5,1.5 1,1 1.9,1.6 2.5,1.1',
  '\u0308': '0.9,1.2 0.9,1.5|2.1,1.2 2.1,1.5', '\u030a': '1.5,0.3 1,0.8 1.5,1.3 2,0.8 1.5,0.3', '\u030c': '0.7,0.8 1.5,1.7 2.3,0.8', '\u0304': '0.7,1.3 2.3,1.3', '\u0327': '1.5,6 1.7,6.8 1.1,7.4 0.7,7.3',
};
const shift = (def, dx, dy) => def.split('|').map((s) => s.trim().split(/\s+/).map((q) => q.split(',').map(Number)).map(([x, y]) => `${x + dx},${y + dy}`).join(' ')).join('|');
/** Tegnet satt sammen av bokstav og aksent, eller undefined. */
function composed(ch, lower) {
  const [base, mark, more] = ch.normalize('NFD');
  if (!mark || more || !MARKS[mark]) return undefined;
  const g = (lower ? LOWER : GLYPHS)[base];
  if (!g) return undefined;
  const [def, width] = Array.isArray(g) ? g : [g, 4];
  // Prikken over i og j viker for aksenten
  const body = lower && (base === 'i' || base === 'j') && mark !== '\u0327' ? def.split('|')[0] : def;
  return [`${body}|${shift(MARKS[mark], width / 2 - 1.5, mark === '\u0327' || lower ? 0 : -2.3)}`, width];
}

const parsed = {};
function glyph(ch, keepCase = false) {
  // Uten keepCase skrives alt med store bokstaver (slik tidligere tekst i kart og etiketter ser ut)
  const lowerDef = keepCase ? LOWER[ch] ?? (ch !== ch.toUpperCase() ? composed(ch, true) : undefined) : undefined;
  const c = lowerDef ? ch : ch === 'ß' ? 'ẞ' : ch.toUpperCase();
  const key = (lowerDef ? 'l:' : 'u:') + c;
  if (parsed[key]) return parsed[key];
  const g = lowerDef ?? GLYPHS[c] ?? composed(c, false) ?? GLYPHS['?'];
  const [def, width] = Array.isArray(g) ? g : [g, 4];
  const strokes = def ? def.split('|').map((s) => s.trim().split(/\s+/).map((p) => p.split(',').map(Number))) : [];
  return (parsed[key] = { strokes, width });
}

const GAP = 1.4;

/** Bredde i mm for tekst med versalhøyde sizeMm. */
export function textWidth(str, sizeMm, { keepCase = false, style = 'simplex' } = {}) {
  const k = sizeMm / 6;
  let w = 0;
  for (const ch of String(str)) w += (glyph(ch, keepCase).width + GAP) * k;
  if (style === 'script') w += sizeMm * 0.22;
  if (style === 'broadnib') w += sizeMm * 0.09;
  return Math.max(0, w - GAP * k);
}

/** Skriftstiler: enkel strek, dobbel (fet), kursiv (skrå og avrundet) og bredpenn (kalligrafisk). */
export const FONT_STYLES = ['simplex', 'duplex', 'script', 'broadnib'];
export const FONT_STYLE_LABELS = { simplex: 'Enkel strek', duplex: 'Dobbel strek (fet)', script: 'Kursiv', broadnib: 'Bredpenn (gotisk preg)' };

/**
 * Tekst som polylinjer. (x, y) er grunnlinjen; align: 'left' | 'center' | 'right'.
 * letterSpacing legges til mellom bokstavene (mm). keepCase: små bokstaver beholdes.
 * style: se FONT_STYLES.
 */
export function textPolylines(str, x, y, sizeMm, { align = 'left', letterSpacing = 0, keepCase = false, style = 'simplex' } = {}) {
  const k = sizeMm / 6;
  const chars = [...String(str)];
  const total = textWidth(str, sizeMm, { keepCase, style }) + letterSpacing * Math.max(0, chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const top = y - sizeMm;
  const out = [];
  const slant = style === 'script' ? 0.22 : 0;
  for (const ch of chars) {
    const g = glyph(ch, keepCase);
    for (const s of g.strokes)
      if (s.length >= 2) out.push(s.map(([gx, gy]) => [cx + gx * k + (6 - gy) * k * slant, top + gy * k]));
    cx += (g.width + GAP) * k + letterSpacing;
  }
  if (style === 'duplex') {
    const d = Math.max(0.12, sizeMm * 0.04);
    return [...out, ...out.map((pl) => pl.map(([px, py]) => [px + d, py]))];
  }
  if (style === 'script') return out.map((pl) => (pl.length > 2 ? rounded(pl) : pl));
  if (style === 'broadnib') {
    // En skrå penn (45°) gir tykke og tynne strøk: flere parallelle kopier langs pennebladet
    const nib = sizeMm * 0.09;
    const n = Math.max(2, Math.min(6, Math.round(nib / 0.25) + 1));
    const res = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      res.push(...out.map((pl) => pl.map(([px, py]) => [px + nib * t * 0.7071, py - nib * t * 0.7071])));
    }
    return res;
  }
  return out;
}

// Chaikin-avrunding som beholder endepunktene
function rounded(pl) {
  let cur = pl;
  for (let it = 0; it < 2; it++) {
    const nxt = [cur[0]];
    for (let i = 0; i + 1 < cur.length; i++) {
      const [ax, ay] = cur[i];
      const [bx, by] = cur[i + 1];
      nxt.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    nxt.push(cur[cur.length - 1]);
    cur = nxt;
  }
  return cur;
}

/**
 * Tekst langs en sirkelbue med sentrum (cx, cy) og radius r (grunnlinjen). angleDeg er midten av
 * teksten (0 = øverst, med klokka). Bokstavene står utenfor radien. bottom: true gir tekst langs
 * undersiden som leses fra venstre mot høyre med toppen inn mot sentrum, slik det er vanlig på segl.
 */
export function textOnArc(str, cx, cy, r, angleDeg, sizeMm, { bottom = false, letterSpacing = 0, keepCase = false, style = 'simplex' } = {}) {
  const chars = [...String(str)];
  const widths = chars.map((ch) => textWidth(ch, sizeMm, { keepCase, style }));
  const gap = (GAP * sizeMm) / 6 + letterSpacing;
  const total = widths.reduce((s, w) => s + w, 0) + gap * Math.max(0, chars.length - 1);
  const out = [];
  let s = -total / 2;
  chars.forEach((ch, i) => {
    const mid = s + widths[i] / 2;
    const a = ((angleDeg * Math.PI) / 180) + (bottom ? -mid / r : mid / r);
    // Tegnet lages rundt (0, 0) med grunnlinjen på y = 0, og roteres på plass
    const glyphs = textPolylines(ch, 0, bottom ? sizeMm : 0, sizeMm, { align: 'center', keepCase, style });
    const rot = bottom ? a + Math.PI : a;
    const px = cx + Math.sin(a) * r, py = cy - Math.cos(a) * r;
    const c = Math.cos(rot), sn = Math.sin(rot);
    for (const pl of glyphs) out.push(pl.map(([x, y]) => [px + x * c - y * sn, py + x * sn + y * c]));
    s += widths[i] + gap;
  });
  return out;
}
