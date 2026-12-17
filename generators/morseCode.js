// generators/morseCode.js
// Morsekode: en tekst (skrevet eller snakket inn) som prikker og streker. Kodene følger den
// internasjonale standarden (ITU-R M.1677-1) med Æ, Ø og Å. Tidsenheter: prikk 1, strek 3,
// luke i et tegn 1, mellom bokstaver 3, mellom ord 7. Plasseres i rader, i ringer eller i en spiral,
// som streker, fylte prikker og streker, omriss eller søyler (strekkode).

import { textPolylines, textWidth } from '../core/strokeFont.js';

const TAU = Math.PI * 2;

/** Morsetabell (ITU) med nordiske bokstaver. */
export const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  Æ: '.-.-', Ø: '---.', Å: '.--.-', Ä: '.-.-', Ö: '---.', Ü: '..--', É: '..-..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-',
  '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '"': '.-..-.', '@': '.--.-.',
};

/** Tekst → morse som streng ("... --- ...", ord skilles med " / "). Ukjente tegn hoppes over. */
export function toMorse(text) {
  return String(text ?? '')
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => [...w].map((c) => MORSE[c]).filter(Boolean).join(' '))
    .filter(Boolean)
    .join(' / ');
}

export const meta = {
  id: 'morseCode',
  name: 'Morsekode',
  category: 'Mønster og ornament',
  seedless: true,
  params: [
    { key: 'text', label: 'Tekst', type: 'text', default: 'Hei verden', speech: true, help: 'Skriv teksten, eller trykk «🎤 Snakk inn». Bokstaver uten morsekode hoppes over. Æ, Ø og Å har egne koder.' },
    { key: 'layout', label: 'Plassering', type: 'select', options: ['rows', 'rings', 'spiral'], labels: { rows: 'Rader (som et telegram)', rings: 'Ringer', spiral: 'Spiral' }, default: 'rows' },
    { key: 'markStyle', label: 'Tegn', type: 'select', options: ['lines', 'filled', 'outline', 'bars'], labels: { lines: 'Streker (prikk = kort strek)', filled: 'Fylte prikker og streker', outline: 'Omriss av prikker og streker', bars: 'Søyler på tvers (som en strekkode)' }, default: 'filled' },
    { key: 'autoSize', label: 'Tilpass størrelsen så teksten fyller arket', type: 'checkbox', default: true, showIf: { repeat: false } },
    { key: 'unitMm', label: 'Størrelse på én prikk (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 3, showIf: (p) => !p.autoSize || p.repeat },
    { key: 'markHeight', label: 'Tykkelse på prikker og streker (× prikk)', type: 'range', min: 0.3, max: 1.5, step: 0.05, default: 0.9, showIf: { markStyle: ['filled', 'outline'] } },
    { key: 'rowSpacing', label: 'Avstand mellom rader (× prikk)', type: 'range', min: 1.5, max: 10, step: 0.1, default: 3 },
    { key: 'barHeight', label: 'Søylehøyde (× radavstand)', type: 'range', min: 0.2, max: 1, step: 0.05, default: 0.75, showIf: { markStyle: 'bars' } },
    { key: 'fillSpacingMm', label: 'Avstand mellom fyllstreker (mm)', type: 'range', min: 0.2, max: 2, step: 0.05, default: 0.4, showIf: { markStyle: ['filled', 'bars'] } },
    { key: 'repeat', label: 'Gjenta teksten til arket er fullt', type: 'checkbox', default: false },
    { key: 'showLetters', label: 'Skriv bokstavene under kodene', type: 'checkbox', default: false, showIf: { layout: 'rows' } },
    { key: 'centerRows', label: 'Midtstill (sideveis og i høyden)', type: 'checkbox', default: true, showIf: { layout: 'rows' } },
    { key: 'spiralFrom', label: 'Spiralen starter', type: 'select', options: ['outside', 'inside'], labels: { outside: 'Ytterst', inside: 'I midten' }, default: 'outside', showIf: { layout: 'spiral' } },
    { key: 'innerRadiusPct', label: 'Hull i midten (%)', type: 'range', min: 0, max: 80, step: 1, default: 15, showIf: { layout: ['rings', 'spiral'] } },
    { key: 'centerX', label: 'Midtpunkt, vannrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { layout: ['rings', 'spiral'] } },
    { key: 'centerY', label: 'Midtpunkt, loddrett (0–1)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { layout: ['rings', 'spiral'] } },
  ],
  presets: {
    Telegram: { layout: 'rows', markStyle: 'lines', showLetters: true, rowSpacing: 4 },
    'Strekkode-mønster': { layout: 'rows', markStyle: 'bars', repeat: true, rowSpacing: 3 },
    'Morse-spiral': { layout: 'spiral', markStyle: 'filled', repeat: true, rowSpacing: 2.5 },
    Ringer: { layout: 'rings', markStyle: 'outline', repeat: true },
  },
};

// ------------------------------------------------------------------ tape (tidsenheter)

/**
 * Ord som lister av tegn: { letter, marks: [{s, len}] } der s og len er i tidsenheter fra ordets start.
 */
function words(text) {
  const out = [];
  for (const w of String(text ?? '').toUpperCase().split(/\s+/)) {
    let s = 0;
    const letters = [];
    for (const c of w) {
      const code = MORSE[c];
      if (!code) continue;
      if (letters.length) s += 2; // 1 + 2 = 3 enheter mellom bokstaver
      const marks = [];
      const s0 = s;
      [...code].forEach((m, i) => {
        if (i) s += 1;
        const len = m === '-' ? 3 : 1;
        marks.push({ s, len, dash: m === '-' });
        s += len;
      });
      letters.push({ letter: c, s0, s1: s, marks });
    }
    if (letters.length) out.push({ letters, len: s });
  }
  return out;
}

// ------------------------------------------------------------------ baner

/** Polyline med buelengde. at(s) gir [x, y, tx, ty]; sub(s0, s1) gir delen mellom. */
function makePath(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  const seg = (s) => {
    let lo = 0;
    let hi = cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (cum[m] <= s) lo = m;
      else hi = m;
    }
    return lo;
  };
  const at = (s) => {
    s = Math.max(0, Math.min(L, s));
    const i = Math.min(pts.length - 2, seg(s));
    const d = cum[i + 1] - cum[i] || 1;
    const t = (s - cum[i]) / d;
    const tx = (pts[i + 1][0] - pts[i][0]) / d;
    const ty = (pts[i + 1][1] - pts[i][1]) / d;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, tx, ty];
  };
  const sub = (s0, s1, off = 0) => {
    const out = [];
    const push = (s) => {
      const [x, y, tx, ty] = at(s);
      out.push([x - ty * off, y + tx * off]);
    };
    push(s0);
    const i0 = seg(s0) + 1;
    for (let i = i0; i < cum.length && cum[i] < s1; i++) if (cum[i] > s0) push(cum[i]);
    push(s1);
    return out;
  };
  return { L, at, sub };
}

function circlePts(cx, cy, r, step = 0.5) {
  const n = Math.max(24, Math.ceil((TAU * r) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * TAU - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}

// ------------------------------------------------------------------ tegn

/** Tegner ett tegn (prikk/strek) langs banen fra s0 til s1 (mm). */
function drawMark(path, s0, s1, dash, o, out) {
  const { style, h, fill, barH, unit } = o;
  if (style === 'lines') {
    out.push(path.sub(s0, s1));
    return;
  }
  if (style === 'bars') {
    // Søyle på tvers av banen, fylt med streker på tvers, fram og tilbake
    const n = Math.max(1, Math.round((s1 - s0) / fill));
    const pl = [];
    for (let k = 0; k <= n; k++) {
      const s = n === 0 ? (s0 + s1) / 2 : s0 + ((s1 - s0) * k) / n;
      const [x, y, tx, ty] = path.at(s);
      const a = [x + ty * barH / 2, y - tx * barH / 2];
      const b = [x - ty * barH / 2, y + tx * barH / 2];
      if (k % 2) pl.push(b, a);
      else pl.push(a, b);
    }
    out.push(pl);
    return;
  }
  const r = h / 2;
  if (!dash) {
    // Prikk: sirkel, fylt med en spiral innover
    const sm = (s0 + s1) / 2;
    const [cx, cy] = path.at(sm);
    const rr = Math.min(r, unit * 0.75);
    if (style === 'outline') {
      out.push(circlePts(cx, cy, rr, 0.3));
      return;
    }
    const turns = Math.max(1, Math.ceil(rr / fill));
    const pl = [];
    const n = turns * 40;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const rad = rr * (1 - t);
      const a = t * turns * TAU - Math.PI / 2;
      pl.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
    }
    out.push([...circlePts(cx, cy, rr, 0.3), ...pl]);
    return;
  }
  // Strek: et bånd med runde ender langs banen, like langt som tegnet
  const mid = (s0 + s1) / 2;
  const e0 = Math.min(s0 + r, mid);
  const e1 = Math.max(s1 - r, mid);
  if (style === 'outline') {
    const top = path.sub(e0, e1, -r);
    const bot = path.sub(e0, e1, r).reverse();
    out.push([...top, ...endCap(path, e1, r, 1), ...bot, ...endCap(path, e0, r, -1), top[0]]);
    return;
  }
  // Fylt: parallelle streker fram og tilbake; endepunktene ligger på de runde endene
  const n = Math.max(1, Math.ceil((2 * r) / fill));
  const pl = [];
  for (let k = 0; k <= n; k++) {
    const off = -r + (2 * r * k) / n;
    const ext = Math.sqrt(Math.max(0, r * r - off * off));
    const line = path.sub(e0 - ext, e1 + ext, off);
    if (k % 2) line.reverse();
    pl.push(...line);
  }
  out.push(pl);
}

/** Halvsirkel som runder av enden av et bånd (retning +1 = slutt, -1 = start). */
function endCap(path, s, r, dir) {
  const [x, y, tx, ty] = path.at(s);
  const base = Math.atan2(ty, tx) + (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
  const pts = [];
  for (let i = 1; i < 12; i++) {
    const a = base + (i / 12) * Math.PI;
    pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return pts;
}

// ------------------------------------------------------------------ plassering

/**
 * Fordeler ordene på banene (rader/ringer/spiral). Returnerer plasserte ord eller null hvis
 * teksten ikke får plass (og `repeat` er av).
 */
function place(paths, ws, unit, repeat, allowSplit = true) {
  const placed = [];
  if (!ws.length) return placed;
  let wi = 0;
  let rounds = 0;
  for (let pi = 0; pi < paths.length; pi++) {
    const L = paths[pi].L;
    let s = 0;
    let any = false;
    while (true) {
      if (wi >= ws.length) {
        if (!repeat) return placed;
        wi = 0;
        rounds++;
        if (rounds > 2000) return placed;
      }
      const w = ws[wi];
      const gap = any ? 7 * unit : 0;
      if (s + gap + w.len * unit <= L + 1e-6) {
        s += gap;
        placed.push({ path: paths[pi], pi, s, w });
        s += w.len * unit;
        any = true;
        wi++;
        continue;
      }
      if (!any && w.len * unit > L) {
        // Ordet er lengre enn hele raden: del det mellom bokstavene
        if (!allowSplit) return null;
        const keep = [];
        for (const l of w.letters) if ((l.s1 - (keep[0]?.s0 ?? l.s0)) * unit <= L) keep.push(l);
        if (!keep.length) return null;
        const s0 = keep[0].s0;
        const part = { letters: keep.map((l) => ({ ...l, s0: l.s0 - s0, s1: l.s1 - s0, marks: l.marks.map((m) => ({ ...m, s: m.s - s0 })) })), len: keep[keep.length - 1].s1 - s0 };
        placed.push({ path: paths[pi], pi, s: 0, w: part });
        const rest = w.letters.slice(keep.length);
        const r0 = rest[0].s0;
        ws = [...ws];
        ws[wi] = { letters: rest.map((l) => ({ ...l, s0: l.s0 - r0, s1: l.s1 - r0, marks: l.marks.map((m) => ({ ...m, s: m.s - r0 })) })), len: w.len - r0 };
        break;
      }
      break;
    }
  }
  return repeat ? placed : wi >= ws.length ? placed : null;
}

function buildPaths(b, p, unit) {
  const gap = unit * p.rowSpacing;
  const letterH = p.showLetters && p.layout === 'rows' ? Math.min(unit * 2.2, gap * 0.9) : 0;
  const rowH = gap + letterH;
  if (p.layout === 'rows') {
    const paths = [];
    const n = Math.floor((b.h - unit - letterH) / rowH) + 1;
    for (let i = 0; i < n; i++) {
      const y = b.y + unit / 2 + i * rowH + (p.markStyle === 'bars' ? gap * p.barHeight * 0.5 - unit / 2 : 0);
      if (y > b.y + b.h) break;
      paths.push(Object.assign(makePath([[b.x, y], [b.x + b.w, y]]), { y }));
    }
    return { paths, letterH };
  }
  const cx = b.x + b.w * (p.centerX ?? 0.5);
  const cy = b.y + b.h * (p.centerY ?? 0.5);
  const R = Math.min(b.w, b.h) / 2 - unit;
  const r0 = Math.max(unit * 2, (R * p.innerRadiusPct) / 100);
  if (R <= r0) return { paths: [], letterH };
  if (p.layout === 'rings') {
    const paths = [];
    for (let r = R; r >= r0; r -= gap) paths.push(makePath(circlePts(cx, cy, r, Math.max(0.3, unit / 4))));
    return { paths, letterH };
  }
  // Arkimedisk spiral med radavstanden som stigning
  const turns = (R - r0) / gap;
  const pts = [];
  const step = Math.max(0.3, unit / 4);
  let a = 0;
  const end = turns * TAU;
  while (a <= end) {
    const r = R - (a / TAU) * gap;
    pts.push([cx + r * Math.cos(a - Math.PI / 2), cy + r * Math.sin(a - Math.PI / 2)]);
    a += step / Math.max(r, 1);
  }
  if (p.spiralFrom === 'inside') pts.reverse();
  return { paths: pts.length > 1 ? [makePath(pts)] : [], letterH };
}

export function generate({ boundsMm: b, params: p }) {
  const ws = words(p.text);
  if (!ws.length) return [];
  // Størrelse: fast, eller den største som får plass (binærsøk)
  let unit = p.unitMm;
  let placed = null;
  let built = null;
  const tryUnit = (u, split) => {
    const bp = buildPaths(b, p, u);
    if (!bp.paths.length) return null;
    const pl = place(bp.paths, ws, u, false, split);
    return pl ? { bp, pl } : null;
  };
  if (p.autoSize && !p.repeat) {
    let lo = 0.3;
    let hi = Math.min(b.w, b.h) / 4;
    // Hele ord på hver rad hvis det går; ellers deles lange ord mellom bokstavene
    const split = !tryUnit(lo, false);
    let best = tryUnit(lo, split);
    let bestU = lo;
    for (let it = 0; it < 26; it++) {
      const m = (lo + hi) / 2;
      const r = tryUnit(m, split);
      if (r) {
        best = r;
        bestU = m;
        lo = m;
      } else hi = m;
    }
    unit = bestU;
    if (best) built = best.bp;
  }
  if (!built) built = buildPaths(b, p, unit);
  placed = place(built.paths, ws, unit, !!p.repeat) || place(built.paths, ws, unit, true) || [];
  const o = {
    style: p.markStyle,
    unit,
    h: unit * (p.markHeight ?? 0.9),
    fill: Math.max(0.15, p.fillSpacingMm),
    barH: unit * p.rowSpacing * (p.barHeight ?? 0.75),
  };
  // Midtstilte rader: forskyv hver rad med halvparten av ledig plass
  const shift = new Map();
  if (p.layout === 'rows' && p.centerRows) {
    for (const it of placed) shift.set(it.pi, Math.max(shift.get(it.pi) ?? 0, it.s + it.w.len * unit));
    for (const [pi, used] of shift) shift.set(pi, (built.paths[pi].L - used) / 2);
  }
  const marks = [];
  const letters = [];
  for (const it of placed) {
    const dx = shift.get(it.pi) ?? 0;
    for (const l of it.w.letters) {
      for (const m of l.marks) {
        const s0 = dx + it.s + m.s * unit;
        drawMark(it.path, s0, s0 + m.len * unit, m.dash, o, marks);
      }
      if (built.letterH > 0) {
        const size = built.letterH * 0.7;
        const xm = it.path.at(dx + it.s + ((l.s0 + l.s1) / 2) * unit)[0];
        const y = it.path.y + (p.markStyle === 'bars' ? o.barH / 2 : Math.max(o.h / 2, unit / 2)) + size * 0.25 + size;
        const wdt = textWidth(l.letter, size);
        letters.push(...textPolylines(l.letter, xm - wdt / 2, y, size));
      }
    }
  }
  // Midtstilt: flytt hele blokken så den står midt på arket i høyden også
  if (p.layout === 'rows' && p.centerRows) {
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const pl of [...marks, ...letters]) for (const q of pl) (y0 = Math.min(y0, q[1])), (y1 = Math.max(y1, q[1]));
    const dy = b.y + b.h / 2 - (y0 + y1) / 2;
    if (Number.isFinite(dy) && dy > 0) for (const pl of [...marks, ...letters]) for (const q of pl) q[1] += dy;
  }
  const layers = [{ layerIndex: 0, name: 'Morse', polylines: marks }];
  if (letters.length) layers.push({ layerIndex: 1, name: 'Bokstaver', polylines: letters });
  return layers;
}
