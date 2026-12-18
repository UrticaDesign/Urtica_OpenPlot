// core/colorHelp.js
// Fargehjelp: fargeharmonier ut fra én penn, ferdige paletter (Itten, Albers, natur, ekte penner),
// og råd ut fra lagene: tone (hvor mørkt et lag blir med tettheten), kontrast mot papiret,
// penner som er for like, og rekkefølgen lyst før mørkt.
// Kilder: Johannes Itten «Kunst der Farbe» (1961), Josef Albers «Interaction of Color» (1963),
// CIE L*a*b* og ΔE (CIE 1976), WCAG-kontrast (W3C). Se Kreditering.

export function hexToRgb(hex) {
  let h = String(hex || '#000000').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hslToRgb([h, s, l]) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
const lin = (c) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** Relativ luminans (WCAG), 0 = sort, 1 = hvit. */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Kontrastforhold (WCAG): 1 = ingen, 21 = sort på hvitt. */
export function contrastRatio(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** CIE L*a*b* (D65). */
export function toLab(hex) {
  const [r, g, b] = hexToRgb(hex).map(lin);
  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  let y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  let z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** Fargeforskjell ΔE (CIE 1976). Under ca. 10 ser fargene nesten like ut i en tynn strek. */
export function deltaE(a, b) {
  const A = toLab(a), B = toLab(b);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}

/** Fargeharmonier: forskyvning i fargetone (grader på fargesirkelen). */
export const HARMONIES = {
  complementary: { label: 'Komplementær (motsatte farger)', hues: [0, 180] },
  analogous: { label: 'Analog (naboer på fargesirkelen)', hues: [0, 30, -30, 60, -60, 90] },
  triad: { label: 'Triade (tre med lik avstand)', hues: [0, 120, 240] },
  split: { label: 'Delt komplementær', hues: [0, 150, 210] },
  tetrad: { label: 'Tetrade (to komplementære par)', hues: [0, 60, 180, 240] },
  square: { label: 'Kvadrat (fire med lik avstand)', hues: [0, 90, 180, 270] },
  monochrome: { label: 'Monokrom (én farge, lys til mørk)', hues: null },
  warmcool: { label: 'Kald–varm kontrast (Itten)', hues: [0, 180, 30, 210] },
};
export const HARMONY_IDS = Object.keys(HARMONIES);
export const HARMONY_LABELS = Object.fromEntries(HARMONY_IDS.map((k) => [k, HARMONIES[k].label]));

/** n farger i harmonien, med baseHex som første. Lyshet holdes så strekene synes på papiret. */
export function harmonyColors(baseHex, kind, n = 3, paperHex = '#ffffff') {
  const [h, s0, l0] = rgbToHsl(hexToRgb(baseHex));
  const s = Math.max(0.45, s0);
  const darkPaper = luminance(paperHex) < 0.2;
  const out = [];
  if (kind === 'monochrome') {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const l = darkPaper ? 0.55 + 0.35 * t : 0.18 + 0.5 * t;
      out.push(rgbToHex(hslToRgb([h, s, l])));
    }
    // Penn 1 beholder sin farge: den erstatter tonen som ligger nærmest i lyshet
    let bi = 0;
    out.forEach((c, i) => { if (Math.abs(rgbToHsl(hexToRgb(c))[2] - l0) < Math.abs(rgbToHsl(hexToRgb(out[bi]))[2] - l0)) bi = i; });
    out[bi] = baseHex;
    return out;
  }
  const hues = (HARMONIES[kind] || HARMONIES.triad).hues;
  for (let i = 0; i < n; i++) {
    if (i === 0) { out.push(baseHex); continue; }
    const off = hues[i % hues.length] + Math.floor(i / hues.length) * 15;
    // Varm–kald: annenhver lys og mørk for Ittens kontrast
    const l = darkPaper ? Math.max(0.55, l0) : Math.min(0.5, Math.max(0.3, l0)) + (kind === 'warmcool' && i % 2 ? 0.08 : 0);
    out.push(rgbToHex(hslToRgb([h + off, s, l])));
  }
  return out;
}

/**
 * Ferdige paletter. Pennefargene er omtrentlige (skjermfarger), ikke offisielle fargeprøver.
 * Varemerkene tilhører eierne sine; appen er ikke knyttet til dem.
 */
export const COLOR_PALETTES = [
  { group: 'Itten og Albers', id: 'itten-primary', label: 'Itten: primærfargene gul, rød, blå', colors: ['#f2c200', '#d92b2b', '#1f4fb4'] },
  { group: 'Itten og Albers', id: 'itten-secondary', label: 'Itten: sekundærfargene oransje, grønn, fiolett', colors: ['#f08c00', '#2b8a3e', '#7048e8'] },
  { group: 'Itten og Albers', id: 'itten-warmcool', label: 'Itten: kald–varm kontrast', colors: ['#e8590c', '#1864ab', '#f59f00', '#0b7285'] },
  { group: 'Itten og Albers', id: 'itten-lightdark', label: 'Itten: lys–mørk kontrast', colors: ['#f2c200', '#5c3d99', '#1b2a6b'] },
  { group: 'Itten og Albers', id: 'albers-ochre', label: 'Albers: samme oker ser ulik ut på lyst og mørkt', colors: ['#c99a2e', '#7a6a58', '#e8e0cf'], paper: 'grey' },
  { group: 'Itten og Albers', id: 'albers-square', label: 'Albers: «Hyllest til kvadratet», varme gule', colors: ['#f6d55c', '#f2a93b', '#d9822b', '#a55a1e'], paper: 'cream' },
  { group: 'Natur', id: 'nature-autumn', label: 'Høstskog', colors: ['#8c2f0e', '#d9822b', '#c9a227', '#4a5a23'], paper: 'cream' },
  { group: 'Natur', id: 'nature-sea', label: 'Fjord og hav', colors: ['#0b3954', '#087e8b', '#6fb3b8', '#1b2a6b'] },
  { group: 'Natur', id: 'nature-heath', label: 'Lyng og mose', colors: ['#7b3f75', '#a5668b', '#5d7a3a', '#2f4a2a'], paper: 'ivory' },
  { group: 'Natur', id: 'nature-beach', label: 'Sandstrand og marehalm', colors: ['#c2a878', '#8f7e4f', '#5b7065', '#2f3e46'], paper: 'ivory' },
  { group: 'Natur', id: 'nature-aurora', label: 'Nordlys på mørk himmel', colors: ['#5cf2a0', '#3cc8c8', '#b37feb', '#ffffff'], paper: 'navy' },
  { group: 'Natur', id: 'nature-winter', label: 'Vinter: is og snø', colors: ['#1b2a6b', '#4a6fa5', '#9ab6d6', '#555555'] },
  { group: 'Ekte penner (omtrentlige farger)', id: 'pen-ballpoint4', label: 'Kulepenn med fire farger: blå, sort, rød, grønn', colors: ['#1f3fbf', '#111111', '#d42a2a', '#1f8a3a'] },
  { group: 'Ekte penner (omtrentlige farger)', id: 'pen-fineliner', label: 'Fineliner-sett: sort, blå, rød, grønn, lilla, oransje', colors: ['#111111', '#1c5fd6', '#e03131', '#2b8a3e', '#7048e8', '#f08c00'] },
  { group: 'Ekte penner (omtrentlige farger)', id: 'pen-pigment', label: 'Pigmentliner: sort, sepia, grå', colors: ['#111111', '#5b3a29', '#777777'] },
  { group: 'Ekte penner (omtrentlige farger)', id: 'pen-gel-dark', label: 'Gelpenner på sort: hvit, gull, sølv, rosa', colors: ['#ffffff', '#d4af37', '#c0c0c0', '#f783ac'], paper: 'black' },
  { group: 'Ekte penner (omtrentlige farger)', id: 'pen-paintmarker', label: 'Malingstusj på mørkt: hvit, gul, turkis, rosa', colors: ['#ffffff', '#ffd43b', '#3bc9db', '#f06595'], paper: 'navy' },
  { group: 'Ekte penner (omtrentlige farger)', id: 'pen-watercolor', label: 'Akvarell: indigo, kadmiumrød, gul oker, sap-grønn', colors: ['#2e3a6e', '#c92a2a', '#c99a2e', '#4f7f2a'], paper: 'ivory' },
];

/** Navn på fargetonen, til å beskrive harmonien. */
function hueOf(hex) {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  return s < 0.18 || l < 0.08 || l > 0.94 ? null : h;
}
function hueDist(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}
/** Hvilken harmoni pennene ligger nærmest (eller null). */
export function detectHarmony(colors) {
  const hs = [];
  for (const h of colors.map(hueOf)) if (h != null && !hs.some((x) => hueDist(x, h) < 15)) hs.push(h);
  if (hs.length < 2) return null;
  const pairs = [];
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) pairs.push(hueDist(hs[i], hs[j]));
  const near = (v, t, tol = 20) => Math.abs(v - t) <= tol;
  if (hs.length === 2 && near(pairs[0], 180, 25)) return 'complementary';
  if (pairs.every((d) => d <= 65)) return 'analogous';
  if (hs.length === 3 && pairs.every((d) => near(d, 120, 25))) return 'triad';
  if (hs.length === 3 && pairs.filter((d) => near(d, 150, 25)).length === 2) return 'split';
  if (hs.length === 4 && pairs.filter((d) => near(d, 90, 20)).length >= 4) return 'square';
  if (pairs.some((d) => near(d, 180, 25))) return 'complementary';
  return null;
}

function strokeLength(pl) {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
}

/**
 * Råd for fargene i lagene.
 * @returns {{ layers: {idx, color, coverage, tone, contrast}[], notes: {kind, text}[], order: number[] }}
 */
export function analyzeColors(layers, { paperHex = '#ffffff', penWidthMm = 0.4, boundsMm = null } = {}) {
  const used = layers.filter((l) => !l.screenOnly && l.polylines?.length && !/^Plassering av kar/.test(l.name || ''));
  const area = boundsMm ? Math.max(1, boundsMm.w * boundsMm.h) : 1;
  const res = used.map((l) => {
    const len = l.polylines.reduce((s, pl) => s + strokeLength(pl), 0);
    const coverage = Math.min(1, (len * penWidthMm) / area);
    const contrast = contrastRatio(l.color || '#111111', paperHex);
    // Tone: hvor mye laget mørkner (eller lysner) arket, 0–1
    const lp = toLab(paperHex)[0], lc = toLab(l.color || '#111111')[0];
    const tone = Math.min(1, coverage * Math.abs(lp - lc) / 100 * 2.5);
    return { idx: l.layerIndex, color: l.color || '#111111', coverage, contrast, tone, L: lc };
  });
  const notes = [];
  for (const r of res) {
    if (r.contrast < 1.35) notes.push({ kind: 'warn', text: `Lag ${r.idx + 1} synes nesten ikke på papiret. Velg en mørkere penn eller et annet papir.` });
    else if (r.contrast < 1.8) notes.push({ kind: 'info', text: `Lag ${r.idx + 1} har svak kontrast mot papiret og blir lyst, selv med tett strek. Fint til bakgrunn og lyse flater.` });
  }
  for (let i = 0; i < res.length; i++)
    for (let j = i + 1; j < res.length; j++)
      if (deltaE(res[i].color, res[j].color) < 10) notes.push({ kind: 'warn', text: `Lag ${res[i].idx + 1} og lag ${res[j].idx + 1} er nesten like farger og blir vanskelige å skille.` });
  for (const r of res) {
    if (r.coverage > 0.45) notes.push({ kind: 'info', text: `Lag ${r.idx + 1} dekker omtrent ${Math.round(r.coverage * 100)} % av flaten og blir en mørk tone. Vil du ha mer luft: større linjeavstand eller lysere penn.` });
  }
  // Rekkefølge: lyst før mørkt (lyse farger dekker ikke mørke)
  const light = luminance(paperHex) > 0.4;
  const order = res.slice().sort((a, b) => (light ? b.L - a.L : a.L - b.L)).map((r) => r.idx);
  if (res.length > 1 && order.some((v, i) => v !== res[i].idx)) {
    notes.push({ kind: 'tip', text: light ? 'Tips: plott lyse farger først. Rekkefølge, lag:' : 'Tips: plott mørke farger først. Rekkefølge, lag:', extra: order.map((i) => i + 1).join(' → ') });
  }
  const harm = detectHarmony(res.map((r) => r.color));
  if (harm) notes.push({ kind: 'ok', text: 'Pennene danner en harmoni:', label: HARMONIES[harm].label });
  if (luminance(paperHex) < 0.2 && res.some((r) => r.L < 35)) notes.push({ kind: 'warn', text: 'Mørke penner forsvinner på mørkt papir. Bruk hvit, gull, sølv eller malingstusj.' });
  if (res.length > 1 && res.every((r) => r.contrast >= 1.8) && !notes.some((n) => n.kind === 'warn')) notes.push({ kind: 'ok', text: 'Alle lagene synes godt og er lette å skille.' });
  return { layers: res, notes, order };
}
