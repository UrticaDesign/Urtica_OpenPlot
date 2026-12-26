// generators/crossStitch.js
// Korssting fra bilde: et rutenett av kryss som i broderi. Fargene hentes fra bildet, ett lag per
// farge, eller alt tegnes i én farge der mørke ruter får fullt kryss og mellomtoner halvt kryss.
// Avstanden mellom kryssene går fra 0 (nabokryss møtes i samme punkt, som i ekte broderi) til flere mm.
// Valgfri «baksting» (konturlinje) langs kantene mellom lyst og mørkt, som i broderimønstre.
// Metoden kommer fra tradisjonelt korssting og maskinbroderi (f.eks. Ink/Stitch).

import { backgroundMask, findBackground, findPalette, paletteIndex, toLab } from '../core/imagePalette.js';
import { mergeSmallRegions } from '../core/paintSegment.js';

const MAX_COLORS = 12;
const tonal = (p) => p.colorMode === 'tone' || p.colorStitch === 'tone';

export const meta = {
  id: 'crossStitch',
  name: 'Korssting (broderi)',
  category: 'Bilde til plotter',
  usesImage: true,
  maxLayers: MAX_COLORS,
  zoomInPanel: true, // «Forstør og flytt bildet» vises øverst i panelet
  params: [
    { key: 'colorMode', label: 'Farger', type: 'select', options: ['image', 'tone'], labels: { image: 'Farger fra bildet (ett lag per farge)', tone: 'Én farge, etter lys og mørke' }, default: 'image', noRandom: true },
    { key: 'colorCount', label: 'Antall farger fra bildet (lag)', type: 'range', min: 1, max: MAX_COLORS, step: 1, default: 6, noRandom: true, showIf: { colorMode: 'image' }, help: 'Bildet deles i så mange farger som finnes, opptil dette tallet. Hver farge kan byttes under pennefarger. Med baksting er det plass til 11 farger.' },
    { key: 'skipBackground', label: 'La jevn bakgrunn stå tom', type: 'checkbox', default: true, noRandom: true, showIf: { colorMode: 'image' } },
    { key: 'paperLimit', label: 'Hvitt og nesten hvitt får ingen sting (mindre ← → mer)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.2, showIf: { colorMode: 'image' } },
    { key: 'minPatch', label: 'Fjern enslige sting (minste gruppe, antall sting)', type: 'range', min: 1, max: 30, step: 1, default: 2, showIf: { colorMode: 'image' }, help: 'Mindre grupper får fargen til naboene, så det blir færre pennebytter og et roligere mønster.' },

    { type: 'heading', label: 'Kryssene' },
    { key: 'stitchMm', label: 'Størrelse på kryssene (mm)', type: 'range', min: 0.5, max: 10, step: 0.05, default: 2 },
    { key: 'gapMm', label: 'Avstand mellom kryssene (mm)', type: 'range', min: 0, max: 8, step: 0.05, default: 0, help: 'Ved 0 møtes nabokryssene i samme punkt, som i ekte broderi. Større avstand gir luft mellom dem og færre kryss på arket.' },
    { key: 'colorStitch', label: 'Kryssene i hver farge', type: 'select', options: ['full', 'tone'], labels: { full: 'Hele kryss overalt', tone: 'Halve, hele og doble etter lys og mørke' }, default: 'full', showIf: { colorMode: 'image' } },
    { key: 'levels', label: 'Tonetrinn', type: 'select', options: ['2', '3', '4'], labels: { 2: 'To (kryss eller ingenting)', 3: 'Tre (halvt og helt kryss)', 4: 'Fire (halvt, helt og dobbelt)' }, default: '3', showIf: tonal },
    { key: 'threshold', label: 'Lysere enn dette får ingen sting', type: 'range', min: 0.05, max: 0.9, step: 0.01, default: 0.25, showIf: { colorMode: 'tone' } },

    { type: 'heading', label: 'Kontur og rekkefølge' },
    { key: 'backstitch', label: 'Baksting (kontur langs mørke kanter)', type: 'checkbox', default: false },
    { key: 'backstitchLevel', label: 'Kontur der mørkheten krysser', type: 'range', min: 0.1, max: 0.9, step: 0.01, default: 0.5, showIf: { backstitch: true } },
    { key: 'longLines', label: 'Tegn kryss som møtes, med lange streker (færre løft)', type: 'checkbox', default: true, showIf: (p) => touching(p), help: 'Gir samme tegning, men pennen går rett gjennom alle kryssene på rad i stedet for å løftes for hvert av dem.' },
    { key: 'serpentine', label: 'Sy rad for rad frem og tilbake (færre løft)', type: 'checkbox', default: true, showIf: (p) => !touching(p) || !p.longLines },
  ],
};

/** Møtes nabokryssene i samme punkt? */
function touching(p) {
  return (p.gapMm ?? 0) < 0.005;
}

/** Oppsett fra før farger og avstand kom skal gi samme tegning som før. */
export function upgradeParams(params) {
  if (params.cellMm == null) return params;
  const { cellMm, stitchInset = 0.12, ...rest } = params;
  const gapMm = 2 * stitchInset * cellMm;
  return { ...rest, colorMode: 'tone', stitchMm: cellMm - gapMm, gapMm, longLines: false };
}

export function generate({ boundsMm: b, params, imageSampler: img, progress }) {
  const p = upgradeParams(params);
  const stitch = Math.max(0.3, p.stitchMm ?? 2);
  const gap = Math.max(0, p.gapMm ?? 0);
  const s = stitch + gap;
  const cols = Math.max(1, Math.floor(b.w / s + 1e-6)), rows = Math.max(1, Math.floor(b.h / s + 1e-6));
  const grid = { cols, rows, s, m: gap / 2, x0: b.x + (b.w - cols * s) / 2, y0: b.y + (b.h - rows * s) / 2 };
  const n = cols * rows;
  const colored = p.colorMode !== 'tone';
  const L = Number(p.levels ?? 3);

  const dark = cellMeans(grid, 2, (x, y) => img.sampleDarkness(x, y));
  progress?.(0.3);

  // Hvilket lag hver rute hører til (−1 = ingen sting), og fargene på lagene
  let owner = new Int8Array(n).fill(-1);
  let palette = [null];
  if (colored) ({ owner, palette } = colorCells(grid, img, p));
  else for (let i = 0; i < n; i++) if (dark[i] >= (p.threshold ?? 0.25)) owner[i] = 0;
  progress?.(0.7);

  // 1 = halvt kryss, 2 = helt, 3 = dobbelt
  const th = colored ? 0 : p.threshold ?? 0.25;
  const level = (i) => {
    if (!tonal(p)) return 2;
    if (L === 2) return 2;
    return Math.min(L - 1, Math.floor(((dark[i] - th) / Math.max(1e-6, 1 - th)) * L * 0.999) + 1);
  };
  const long = touching(p) && p.longLines !== false;
  const layers = palette.map((c, k) => {
    const has = (min) => (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && owner[j * cols + i] === k && level(j * cols + i) >= min;
    const polylines = long ? longStitches(grid, has) : rowStitches(grid, has, p.serpentine !== false);
    // Helt svart betyr «standardfarge» i lagstabelen, derfor nesten svart
    return c ? { layerIndex: k, name: `Farge ${k + 1}`, color: c.hex === '#000000' ? '#010101' : c.hex, polylines } : { layerIndex: 0, name: 'Kryss', polylines };
  });

  if (p.backstitch) {
    const back = outline(grid, dark, p.backstitchLevel ?? 0.5);
    if (back.length) layers.push({ layerIndex: layers.length, name: 'Baksting', ...(colored ? { color: '#111111' } : {}), polylines: back });
  }
  progress?.(1);
  return layers;
}

/** Gjennomsnittet i hver rute, av k × k punkter. */
function cellMeans({ cols, rows, s, x0, y0 }, k, sample) {
  const out = new Float32Array(cols * rows);
  const at = k === 2 ? [0.3, 0.7] : Array.from({ length: k }, (_, q) => (q + 0.5) / k);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      let sum = 0;
      for (const v of at) for (const u of at) sum += sample(x0 + (i + u) * s, y0 + (j + v) * s);
      out[j * cols + i] = sum / (k * k);
    }
  return out;
}

// Fargene i korssting skiller også lys og mørk utgave av samme kulør, derfor vanlig Lab-avstand
const LAB = (l, a, b) => [l, a, b];

/** Fordeler rutene på fargene i bildet. Lysest farge først. */
function colorCells(grid, img, p) {
  const { cols, rows, s } = grid;
  const n = cols * rows;
  const k = Math.max(2, Math.min(5, Math.ceil(s / Math.max(1e-6, img.mmPerPx))));
  const rgb = ['r', 'g', 'b'].map((c) => cellMeans(grid, k, (x, y) => img.sampleChannel(x, y, c)));
  const lab = toLab(...rgb);
  const skip = p.skipBackground === false ? new Uint8Array(n) : backgroundMask(lab, cols, rows, findBackground(lab, cols, rows));
  const paper = 50 * (p.paperLimit ?? 0.2);
  for (let i = 0; i < n; i++) if (Math.hypot(100 - lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]) < paper) skip[i] = 1;
  const want = Math.max(1, Math.min(MAX_COLORS - (p.backstitch ? 1 : 0), Math.round(p.colorCount ?? 6)));
  const found = findPalette(rgb, lab, skip, want, LAB);
  // 0 = ingen sting, 1 … = fargene
  let labels = new Uint8Array(n);
  if (found.length) for (let i = 0; i < n; i++) if (!skip[i]) labels[i] = paletteIndex(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2], found, LAB) + 1;
  labels = mergeSmallRegions(labels, cols, rows, Math.round(p.minPatch ?? 2));
  // Farger som ikke fikk noen ruter, tar ikke opp et lag
  const used = found.map((_, c) => c).filter((c) => labels.includes(c + 1));
  const layerOf = new Int8Array(found.length + 1).fill(-1);
  used.forEach((c, layer) => (layerOf[c + 1] = layer));
  return { owner: Int8Array.from(labels, (v) => layerOf[v]), palette: used.map((c) => found[c]) };
}

/** Ett kryss om gangen: først alle «/» i raden, så alle «\» tilbake, som når man syr for hånd. */
function rowStitches({ cols, rows, s, m, x0, y0 }, has, serpentine) {
  const half = has(1), full = has(2), dbl = has(3);
  const out = [], extra = [];
  for (let j = 0; j < rows; j++) {
    const rowA = [], rowB = [];
    for (let q = 0; q < cols; q++) {
      const i = serpentine && j % 2 ? cols - 1 - q : q;
      if (!half(i, j)) continue;
      const x = x0 + i * s, y = y0 + j * s;
      rowA.push([[x + m, y + s - m], [x + s - m, y + m]]);
      if (full(i, j)) rowB.push([[x + m, y + m], [x + s - m, y + s - m]]);
      if (dbl(i, j)) extra.push([[x + s / 2, y + m], [x + s / 2, y + s - m]], [[x + m, y + s / 2], [x + s - m, y + s / 2]]);
    }
    for (const l of rowA) out.push(l);
    for (const l of rowB.reverse()) out.push(l);
  }
  return out.concat(extra);
}

/** Kryss som møtes i hjørnene: hver rekke av skråstreker på linje blir én rett strek. */
function longStitches({ cols, rows, s, x0, y0 }, has) {
  const out = [];
  const run = (on, di, dj, from, to) => {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        if (!on(i, j) || on(i - di, j - dj)) continue;
        let a = i, c = j;
        while (on(a + di, c + dj)) (a += di), (c += dj);
        out.push([[x0 + (i + from[0]) * s, y0 + (j + from[1]) * s], [x0 + (a + to[0]) * s, y0 + (c + to[1]) * s]]);
      }
  };
  run(has(1), 1, -1, [0, 1], [1, 0]);
  run(has(2), 1, 1, [0, 0], [1, 1]);
  run(has(3), 0, 1, [0.5, 0], [0.5, 1]);
  run(has(3), 1, 0, [0, 0.5], [1, 0.5]);
  return out;
}

/** Baksting: linjene mellom ruter på hver sin side av mørkhetsgrensen, rette stykker i ett. */
function outline({ cols, rows, s, x0, y0 }, dark, lv) {
  const on = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && dark[j * cols + i] >= lv;
  const out = [];
  const lines = (count, len, edge, point) => {
    for (let q = 0; q <= count; q++)
      for (let t = 0; t < len; t++) {
        if (!edge(q, t)) continue;
        const start = t;
        while (t + 1 < len && edge(q, t + 1)) t++;
        out.push([point(q, start), point(q, t + 1)]);
      }
  };
  lines(rows, cols, (j, i) => on(i, j) !== on(i, j - 1), (j, i) => [x0 + i * s, y0 + j * s]);
  lines(cols, rows, (i, j) => on(i, j) !== on(i - 1, j), (i, j) => [x0 + i * s, y0 + j * s]);
  return out;
}
