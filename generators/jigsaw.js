// generators/jigsaw.js
// Puslespill: et rutenett av brikker med klassiske knotter (tapper), som tegnes eller skjæres.
// Hver indre kant får en knott som peker tilfeldig inn eller ut, med litt variasjon i form og
// plassering så brikkene blir ulike. Kantene tegnes som lange, sammenhengende linjer (rad for rad
// og kolonne for kolonne), så pennen løftes sjelden. Formen er skrevet fra bunnen av her.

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
  params: [
    { key: 'kind', label: 'Type', type: 'select', options: Object.keys(PRESETS), labels: { classic: 'Klassisk (6 × 4)', kids: 'Barnepuslespill (store brikker)', many: 'Mange brikker (20 × 14)', wave: 'Bølgekanter' }, default: 'classic', preset: true },
    { key: 'cols', label: 'Brikker bortover', type: 'range', min: 2, max: 40, step: 1, default: 6 },
    { key: 'rows', label: 'Brikker nedover', type: 'range', min: 2, max: 40, step: 1, default: 4 },
    { key: 'squarePieces', label: 'Kvadratiske brikker (tilpass antallet)', type: 'checkbox', default: true, help: 'Antall brikker nedover justeres så brikkene blir omtrent kvadratiske.' },
    { key: 'tabStyle', label: 'Knotter', type: 'select', options: ['classic', 'round', 'wave', 'none'], labels: { classic: 'Klassiske knotter', round: 'Runde knotter', wave: 'Bølgekanter (ingen knotter)', none: 'Rette kanter (rutenett)' }, default: 'classic' },
    { key: 'tabSize', label: 'Knottstørrelse (% av brikken)', type: 'range', min: 10, max: 32, step: 1, default: 22, showIf: (p) => p.tabStyle === 'classic' || p.tabStyle === 'round' },
    { key: 'jitter', label: 'Variasjon (%)', type: 'range', min: 0, max: 100, step: 1, default: 45, help: 'Hvor ulike brikkene blir: knottens plassering, størrelse og skjeve kanter.' },
    { key: 'cornerRadiusMm', label: 'Avrundede ytre hjørner (mm)', type: 'range', min: 0, max: 20, step: 0.5, default: 3 },
    { key: 'drawFrame', label: 'Tegn ytterkanten', type: 'checkbox', default: true, help: 'Ytterkanten kommer på eget lag, så den kan tegnes eller skjæres sist.' },
    { key: 'numbers', label: 'Nummer på baksiden (speilvendt)', type: 'checkbox', default: false, help: 'Et eget lag med små tall midt i hver brikke, speilvendt så de kan tegnes på baksiden av et nytt ark.' },
  ],
  presets: PRESETS,
};

// Én kant fra (0,0) til (1,0) med knott opp (y < 0 er «ut» på venstre side av kanten).
// Kontrollpunktene beskriver hals og hode som kubiske Bézier-kurver.
function classicEdge(rng, size, jitter, round) {
  const j = (a) => (rng() * 2 - 1) * a * jitter;
  const c = 0.5 + j(0.08); // knottens plassering langs kanten
  const s = size * (1 + j(0.15)); // knottens størrelse
  const neck = s * (round ? 0.42 : 0.32);
  const head = s * (round ? 0.62 : 0.72);
  const h = s * (round ? 1.15 : 1.3);
  const w1 = j(0.025), w2 = j(0.025);
  return [
    [[0, 0], [0.2, w1], [c - neck - 0.06, w1 * 0.5], [c - neck, 0]],
    [[c - neck, 0], [c - neck + 0.02, -h * 0.25], [c - head, -h * 0.55], [c - head * 0.55, -h * 0.9]],
    [[c - head * 0.55, -h * 0.9], [c - head * 0.25, -h * 1.08], [c + head * 0.25, -h * 1.08], [c + head * 0.55, -h * 0.9]],
    [[c + head * 0.55, -h * 0.9], [c + head, -h * 0.55], [c + neck - 0.02, -h * 0.25], [c + neck, 0]],
    [[c + neck, 0], [c + neck + 0.06, w2 * 0.5], [0.8, w2], [1, 0]],
  ];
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

/** Kant mellom to punkter; flip = knotten peker til motsatt side. */
function edge(a, b, shape, flip) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const sg = flip ? -1 : 1;
  return shape.map(([u, v]) => [a[0] + dx * u - dy * v * sg, a[1] + dy * u + dx * v * sg]);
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

export function generate({ boundsMm: b, params: p, rng: R }) {
  const rng = typeof R === 'function' ? R : () => R.random();
  const cols = Math.max(2, Math.round(p.cols));
  const rows = p.squarePieces ? Math.max(2, Math.round((b.h / b.w) * cols)) : Math.max(2, Math.round(p.rows));
  const cw = b.w / cols, ch = b.h / rows;
  const jitter = (p.jitter ?? 45) / 100;
  const size = (p.tabSize ?? 22) / 100;
  const style = p.tabStyle || 'classic';

  // Hjørnepunkter med litt forskyvning (ikke på ytterkanten), så linjene ikke blir helt rette
  const pt = [];
  for (let r = 0; r <= rows; r++) {
    pt.push([]);
    for (let c = 0; c <= cols; c++) {
      const inner = r > 0 && r < rows && c > 0 && c < cols;
      const jx = inner ? (rng() * 2 - 1) * cw * 0.06 * jitter : 0;
      const jy = inner ? (rng() * 2 - 1) * ch * 0.06 * jitter : 0;
      pt[r].push([b.x + c * cw + jx, b.y + r * ch + jy]);
    }
  }
  const shapeFor = () => {
    if (style === 'none') return [[0, 0], [1, 0]];
    if (style === 'wave') return bezierPoints(waveEdge(rng, jitter));
    return bezierPoints(classicEdge(rng, size, jitter, style === 'round'));
  };
  const join = (line, part) => {
    if (!line.length) line.push(...part);
    else line.push(...part.slice(1));
  };

  const cuts = [];
  // Vannrette linjer (mellom radene), hver rad som én lang linje
  for (let r = 1; r < rows; r++) {
    const line = [];
    for (let c = 0; c < cols; c++) join(line, edge(pt[r][c], pt[r][c + 1], shapeFor(), rng() < 0.5));
    cuts.push(line);
  }
  // Loddrette linjer (mellom kolonnene)
  for (let c = 1; c < cols; c++) {
    const line = [];
    for (let r = 0; r < rows; r++) join(line, edge(pt[r][c], pt[r + 1][c], shapeFor(), rng() < 0.5));
    cuts.push(line);
  }
  const layers = [{ layerIndex: 0, name: 'Brikker', polylines: cuts }];
  if (p.drawFrame !== false) layers.push({ layerIndex: 1, name: 'Ytterkant', polylines: [roundedRect(b.x, b.y, b.w, b.h, p.cornerRadiusMm ?? 3)] });
  if (p.numbers) {
    // Speilvendt: tall som leses riktig fra baksiden
    const nums = [];
    const ts = Math.max(2, Math.min(cw, ch) * 0.18);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const n = String(r * cols + c + 1);
        const mx = b.x + b.w - (c + 0.5) * cw, my = b.y + (r + 0.5) * ch;
        nums.push(...digitLines(n, mx, my, ts).map((pl) => pl.map(([x, y]) => [2 * mx - x, y])));
      }
    layers.push({ layerIndex: 2, name: 'Nummer (bakside)', polylines: nums });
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
