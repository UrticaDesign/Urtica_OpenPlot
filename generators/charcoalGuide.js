// generators/charcoalGuide.js
// Støttet kulltegning (Urtica 26. des.): plotteren tegner tynne blyantstreker, og hver strek står for
// en tykk kullstrek som tegnes over for hånd med en hjemmelaget kullstift. Tonene (eller fargene) er
// nummerert som i maling etter tall. Strekene deles i grupper fra små til store, med god avstand
// inne i hver gruppe, så plotteren og hånden kan tegne annenhver gang uten å gni utover kullet.

import { sampleGrid, detectEdgeLines } from '../core/edgeTrace.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { segmentImage, mergeSmallRegions, chop, rgbHex } from '../core/paintSegment.js';
import { strokeDirections, layCharcoal, layDetails, groupStrokes, strokeArea } from '../core/charcoal.js';
import { chaikin, length, simplify } from '../core/polyline.js';
import { textPolylines, textWidth } from '../core/strokeFont.js';
import { majority, srgbToLab } from './mapFromImage.js';

export const meta = {
  id: 'charcoalGuide',
  name: 'Støttet kulltegning',
  category: 'Foto: konturer og skisser',
  usesImage: true,
  maxLayers: 12,
  suggestGlobals: { penType: 'pencil' },
  params: [
    { key: 'colorMode', label: 'Tegnes med', type: 'select', options: ['tone', 'color'], labels: { tone: 'Kull (toner fra lys til mørk)', color: 'Fargede kritt (farger fra bildet)' }, default: 'tone' },
    { key: 'levels', label: 'Antall toner eller farger', type: 'range', min: 1, max: 8, step: 1, default: 4, help: 'Tone 1 er lysest og tegnes med lett hånd. Den høyeste er mørkest og tegnes med hardt trykk. Med kritt er hvert tall én farge.' },
    { key: 'paperPct', label: 'Hvor mye av det lyse som blir stående som papir (%)', type: 'range', min: 0, max: 80, step: 1, default: 25, showIf: { colorMode: 'tone' } },
    { key: 'skipPaper', label: 'Lyseste farge er papiret (tegnes ikke)', type: 'checkbox', default: true, showIf: { colorMode: 'color' } },
    { key: 'detail', label: 'Detaljer fra bildet (få ← → mange)', type: 'range', min: 0, max: 1, step: 0.05, default: 0.7, help: 'Tydeligere forskjell mellom lyst og mørkt, og små, smale streker der de brede ikke får med øyne, kanter og mønster. 0 gir bare de store flatene.' },
    { key: 'detailWidthMm', label: 'Bredde på detaljstrekene (mm)', type: 'range', min: 0.8, max: 6, step: 0.1, default: 1.5, help: 'Tegnes med spissen eller kanten av kullstiften.', showIf: { detail: (v) => v > 0 } },
    { key: 'smoothMm', label: 'Forenkle bildet (mm)', type: 'range', min: 0, max: 8, step: 0.1, default: 1.5, help: 'Høyere verdi gir større og roligere flater og færre streker.' },
    { key: 'minAreaMm2', label: 'Minste flate (mm²)', type: 'range', min: 5, max: 600, step: 5, default: 60 },

    { type: 'heading', label: 'Kullstrekene' },
    { key: 'maxWidthMm', label: 'Bredeste kullstrek (mm)', type: 'range', min: 2, max: 40, step: 0.5, default: 10, help: 'Hvor bred strek kullstiften gir når den legges på siden. Prøv på et løst ark og mål.' },
    { key: 'minWidthMm', label: 'Smaleste kullstrek (mm)', type: 'range', min: 1, max: 20, step: 0.5, default: 3, help: 'Hvor smal strek kullstiften gir med spissen.' },
    { key: 'widthCount', label: 'Antall bredder', type: 'range', min: 1, max: 5, step: 1, default: 4 },
    { key: 'maxLenMm', label: 'Lengste kullstrek (mm)', type: 'range', min: 10, max: 250, step: 5, default: 70 },
    { key: 'minLenMm', label: 'Korteste kullstrek (mm)', type: 'range', min: 2, max: 40, step: 1, default: 6 },
    { key: 'overlapPct', label: 'Overlapp mellom strekene (%)', type: 'range', min: -60, max: 60, step: 5, default: 10, help: 'Under null blir det luft mellom kullstrekene.' },
    { key: 'follow', label: 'Følg formene i bildet (rette strøk ← → langs formen)', type: 'range', min: 0, max: 1, step: 0.05, default: 0.8 },
    { key: 'angleDeg', label: 'Vinkel for strøkene (°)', type: 'range', min: -90, max: 90, step: 1, default: -50 },
    { key: 'contours', label: 'Egne konturstreker i mørkeste tone', type: 'checkbox', default: true },
    { key: 'contourDetail', label: 'Hvor mange konturer', type: 'range', min: 0, max: 1, step: 0.05, default: 0.35, showIf: { contours: true } },
    { key: 'contourWidthMm', label: 'Bredde på konturstrekene (mm)', type: 'range', min: 1, max: 15, step: 0.5, default: 1.5, showIf: { contours: true } },

    { type: 'heading', label: 'Tegne på skift: grupper' },
    { key: 'groups', label: 'Antall grupper', type: 'range', min: 1, max: 10, step: 1, default: 6, help: 'Plotteren tegner én gruppe, du fyller den med kull, og så tegner plotteren neste. Flere grupper gir større avstand mellom strekene i hver gruppe.' },
    { key: 'groupGapMm', label: 'Ønsket avstand mellom strekene i en gruppe (mm)', type: 'range', min: 2, max: 60, step: 1, default: 8 },
    { key: 'sizeWeight', label: 'Hva som teller mest (avstand ← → størrelse)', type: 'range', min: 0, max: 1, step: 0.05, default: 0.5 },
    { key: 'groupOrder', label: 'Rekkefølge', type: 'select', options: ['small', 'large'], labels: { small: 'Små streker først, så større og større', large: 'Store streker først, så mindre og mindre' }, default: 'small' },
    { key: 'layerBy', label: 'Lag i Inkscape', type: 'select', options: ['group', 'both', 'tone'], labels: { group: 'Ett lag for hver gruppe', both: 'Ett lag for hver tone i hver gruppe', tone: 'Ett lag for hver tone eller farge' }, default: 'group', help: 'Lagene får hver sin farge på skjermen og i filen. Det er høyst 12 lag, så med mange grupper deler nabotoner lag.' },
    { key: 'pauseGroups', label: 'Pause før hver gruppe', type: 'checkbox', default: true, help: 'Setter «!» først i lagnavnet, som er pausetegnet i AxiDraw-utvidelsen. Prøv på et løst ark om din plotter følger det, eller plott ett lag om gangen.' },

    { type: 'heading', label: 'Blyantstrekene' },
    { key: 'mark', label: 'Hver kullstrek vises som', type: 'select', options: ['line', 'ticks', 'outline'], labels: { line: 'Én linje midt i streken', ticks: 'Linje med tverrstrek som viser bredden', outline: 'Omriss av hele streken' }, default: 'line' },
    { key: 'numbers', label: 'Tall for tone eller farge ved hver strek', type: 'checkbox', default: true },
    { key: 'numberMm', label: 'Størrelse på tallene (mm)', type: 'range', min: 1, max: 6, step: 0.1, default: 2.2, showIf: { numbers: true } },
    { key: 'keyRow', label: 'Prøvefelt med tall under bildet', type: 'checkbox', default: true, help: 'Ett felt for hver tone eller farge, så du kan prøve trykket før du begynner. Feltene tegnes sammen med første gruppe.' },
  ],
};

const KEY_H = 16;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function generate({ boundsMm, params, imageSampler, rng, progress }) {
  // Flere detaljer betyr også mindre forenkling og mindre flater
  const less = clamp01(params.detail ?? 0);
  const p = { ...params, smoothMm: params.smoothMm * (1 - 0.6 * less), minAreaMm2: params.minAreaMm2 * (1 - 0.7 * less) };
  progress?.(0.02);
  const keyH = p.keyRow ? Math.min(KEY_H, boundsMm.h * 0.15) : 0;
  // Med prøvefelt under krympes bildet litt, så ingenting av det blir kuttet
  const k = (boundsMm.h - keyH) / boundsMm.h;
  const area = { x: boundsMm.x + (boundsMm.w * (1 - k)) / 2, y: boundsMm.y, w: boundsMm.w * k, h: boundsMm.h * k };
  const img = shrunk(imageSampler, area, boundsMm, k);
  const wMax = Math.max(p.minWidthMm, p.maxWidthMm), wMin = Math.min(p.minWidthMm, p.maxWidthMm);
  const detail = clamp01(p.detail ?? 0);
  const res = Math.max(0.4, Math.min(1.5, wMin / 6, 1, detail > 0 ? Math.max(0.4, p.detailWidthMm / 3) : 1), Math.sqrt((area.w * area.h) / 400000));
  const seg = p.colorMode === 'color' ? colourLevels(img, area, res, p, rng) : toneLevels(img, area, res, p);
  progress?.(0.3);

  // Kullstrekene
  const nW = wMax === wMin ? 1 : Math.max(1, Math.round(p.widthCount));
  const widths = Array.from({ length: nW }, (_, i) => (nW === 1 ? wMax : wMin * Math.pow(wMax / wMin, i / (nW - 1))));
  const dirs = strokeDirections(seg.lum, seg.W, seg.H, { angleDeg: p.angleDeg, follow: p.follow, smoothCells: Math.max(2, (wMin * 0.7) / res) });
  let strokes = layCharcoal(seg, dirs, {
    widths, maxLenMm: Math.max(p.maxLenMm, p.minLenMm), minLenMm: p.minLenMm, overlap: p.overlapPct / 100, strict: detail, rng,
    miss: detail > 0 ? seg.fine.map((d, i) => (seg.labels[i] ? (d - seg.value[seg.labels[i]]) ** 2 : 0)) : null, missMax: ((seg.missStep || 0.1) * (2.4 - 1.5 * detail)) ** 2,
    progress: (f) => progress?.(0.3 + 0.45 * f),
  });
  if (p.contours) strokes = strokes.concat(contourStrokes(seg, p));
  strokes = strokes.filter((s) => s.pts.length > 1);
  if (detail > 0) {
    const along = strokeDirections(seg.fine, seg.W, seg.H, { angleDeg: p.angleDeg, follow: 1, smoothCells: Math.max(1, (p.detailWidthMm * 0.6) / seg.res) });
    strokes = strokes.concat(layDetails(seg, along, strokes, {
      target: seg.fine, value: seg.value, widthMm: p.detailWidthMm, levelAt: seg.levelAt,
      maxLenMm: Math.min(p.maxLenMm, 40), minLenMm: Math.max(1.5, p.detailWidthMm * (3 - 1.6 * detail)), threshold: 0.3 - 0.22 * detail,
    }));
  }

  // Gruppene
  const N = Math.max(1, Math.min(10, Math.round(p.groups)));
  const { group, info } = groupStrokes(strokes, { groups: N, gapMm: p.groupGapMm, sizeWeight: p.sizeWeight, order: p.groupOrder });
  progress?.(0.9);

  // Lagene: per gruppe, per tone, eller begge deler (høyst 11, så det er plass til en ramme)
  const K = seg.colors.length;
  const perGroup = p.layerBy === 'both' ? Math.min(K, Math.floor(11 / N)) : 1;
  const split = (level) => Math.floor(((level - 1) * perGroup) / K);
  const slotOf = (g, level) => (p.layerBy === 'tone' ? level - 1 : g * perGroup + split(level));
  const layers = new Map();
  const slot = (g, level) => {
    const idx = slotOf(g, level);
    if (!layers.has(idx)) {
      const l = { layerIndex: idx, polylines: [] };
      if (p.layerBy === 'tone') Object.assign(l, { name: toneName(p, level), color: seg.colors[level - 1].line });
      else {
        const mine = seg.colors.map((_, i) => i + 1).filter((q) => split(q) === split(level));
        l.turn = g + 1;
        l.name = perGroup === 1 ? `Gruppe ${g + 1}` : `Gruppe ${g + 1}, ${toneName(p, mine[0], mine[mine.length - 1]).toLowerCase()}`;
        l.color = groupColour(g, N, perGroup === 1 ? 0.5 : split(level) / Math.max(1, perGroup - 1));
      }
      layers.set(idx, l);
    }
    return layers.get(idx);
  };
  const coal = new Map();
  const addCoal = (g, level, widthMm, pts, flat = false) => {
    const k = `${g}|${level}|${widthMm.toFixed(2)}|${flat}`;
    if (!coal.has(k)) coal.set(k, { layerIndex: slotOf(g, level), guide: 'charcoal', polylines: [], charcoal: { group: g + 1, level, widthMm, flat, color: seg.colors[level - 1].hex, alpha: seg.colors[level - 1].alpha } });
    coal.get(k).polylines.push(pts);
  };
  const ids = strokes.map((_, i) => i).sort((a, b) => group[a] - group[b] || strokeArea(strokes[a]) - strokeArea(strokes[b]));
  for (const i of ids) {
    const s = strokes[i], g = group[i];
    for (const pl of pencilMarks(s, p, K)) slot(g, s.level).polylines.push(pl);
    addCoal(g, s.level, s.widthMm, s.pts);
  }
  if (keyH && strokes.length) {
    // Prøvefeltene hører til første gruppe
    const first = group.length ? Math.min(...group) : 0;
    const cell = Math.min(24, area.w / K), y = boundsMm.y + boundsMm.h - keyH + 5, h = keyH - 6;
    const left = area.x + (area.w - cell * K) / 2;
    for (let k = 1; k <= K; k++) {
      const x = left + (k - 1) * cell + 1, w = cell - 2;
      const l = slot(first, k);
      l.polylines.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], ...textPolylines(String(k), x + w / 2, y - 1, 2.6, { align: 'center' }));
      addCoal(first, k, h * 0.8, [[x + 1, y + h / 2], [x + w - 1, y + h / 2]], true);
    }
  }
  const out = [...layers.values()].sort((a, b) => a.layerIndex - b.layerIndex);
  if (p.layerBy !== 'tone') {
    let last = null;
    for (const l of out) {
      // Tallene for gruppen, til listen i panelet
      if (l.turn !== last) l.turnInfo = { ...info[l.turn - 1], wantMm: p.groupGapMm };
      if (p.pauseGroups && last !== null && l.turn !== last) l.pauseBefore = true;
      last = l.turn;
    }
  }
  progress?.(1);
  return [...out, ...coal.values()];
}

/** Bildet lest gjennom et mindre felt. */
function shrunk(img, area, full, k) {
  if (k === 1) return img;
  const at = (x, y) => [full.x + (x - area.x) / k, full.y + (y - area.y) / k];
  return {
    sampleDarkness: (x, y) => img.sampleDarkness(...at(x, y)),
    sampleChannel: (x, y, c) => img.sampleChannel(...at(x, y), c),
    ...(img.insideImage ? { insideImage: (x, y) => img.insideImage(...at(x, y)) } : {}),
  };
}

function toneName(p, a, b = a) {
  const word = p.colorMode === 'color' ? 'Farge' : 'Tone';
  return a === b ? `${word} ${a}` : `${word} ${a}–${b}`;
}

/** Tydelig ulike farger for gruppene, fra varmt til kaldt. shade 0..1 gir lys til mørk nyanse. */
function groupColour(g, n, shade) {
  const h = n === 1 ? 215 : 15 + (285 * g) / (n - 1);
  const l = 0.62 - 0.34 * shade, a = 0.75 * Math.min(l, 1 - l);
  const f = (q) => {
    const k = (q + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return rgbHex([f(0), f(8), f(4)]);
}

/** Bildet i toner: 0 er papiret, 1 lysest, og den siste mørkest. */
function toneLevels(img, area, res, p) {
  const g = sampleGrid(area, res, (x, y) => img.sampleDarkness(x, y));
  const { cols: W, rows: H } = g;
  const dark = p.smoothMm > 0 ? gaussianBlur(g.data, W, H, Math.max(0.3, (p.smoothMm / res) * 0.6)) : g.data;
  const outline = p.detail > 0 ? dark.map((d) => 1 - d) : null;
  const share = (list, q) => list[Math.min(list.length - 1, Math.floor(list.length * q))];
  const v = Float32Array.from(dark).sort();
  const lo = share(v, 0.02), hi = share(v, 0.98);
  const K = Math.max(1, Math.round(p.levels));
  // Grensene ligger mellom det lyseste og det mørkeste i bildet, så alle tonene blir brukt
  const from = Math.max(0.04, lo + (hi - lo) * (p.paperPct / 100));
  const span = Math.max(1e-6, hi - from);
  let fine = g.data;
  if (p.detail > 0) {
    fine = localContrast(gaussianBlur(g.data, W, H, Math.max(0.4, 0.3 / res)), W, H, res, p.detail, from);
    const soft = localContrast(dark, W, H, res, p.detail * 0.7, from);
    // Halvveis mot like mye av hver tone, så et motiv som mest er mørkt, ikke blir én svart flate
    const drawn = Float32Array.from(soft.filter((d) => d > from)).sort();
    const even = 0.6 * p.detail, top = drawn.length ? Math.max(from + 1e-3, share(drawn, 0.95)) - from : span;
    const map = Float32Array.from({ length: 257 }, (_, i) => {
      const t = i / 256, d = from + t * top;
      let a = 0, b = drawn.length;
      while (a < b) (drawn[(a + b) >> 1] < d ? (a = ((a + b) >> 1) + 1) : (b = (a + b) >> 1));
      return from + span * (t * (1 - even) + (drawn.length ? a / drawn.length : t) * even);
    });
    const spread = (d) => (d <= from ? d : map[Math.min(256, Math.round(((d - from) / top) * 256))]);
    fine = fine.map(spread);
    for (let i = 0; i < dark.length; i++) dark[i] = spread(soft[i]);
  }
  let labels = new Uint8Array(W * H);
  for (let i = 0; i < labels.length; i++) labels[i] = dark[i] <= from ? 0 : Math.min(K, 1 + Math.floor(((dark[i] - from) / span) * K));
  labels = tidy(labels, W, H, K + 1, res, p);
  const colors = Array.from({ length: K }, (_, k) => {
    const t = K === 1 ? 1 : k / (K - 1);
    const grey = 0.68 - 0.55 * t;
    return { hex: '#1c1a19', alpha: K === 1 ? 0.85 : 0.22 + 0.73 * t, line: rgbHex([grey, grey, grey]) };
  });
  return { W, H, res, x0: g.x0, y0: g.y0, labels, lum: dark.map((d) => 1 - d), colors, fine, outline, missStep: span / K, value: [from, ...colors.map((_, k) => from + ((k + 0.5) / K) * span)] };
}

/**
 * Løfter fram det som skiller seg fra området rundt (omtrent 8 mm), så små ting synes i lyse og mørke
 * partier. Papiret (lysere enn paper) teller ikke med i området, ellers blir motivet mørkt langs kanten.
 */
function localContrast(dark, W, H, res, amount, paper) {
  const mask = dark.map((d) => (d > paper ? 1 : 0));
  const sum = gaussianBlur(dark.map((d, i) => d * mask[i]), W, H, 8 / res), weight = gaussianBlur(mask, W, H, 8 / res);
  return dark.map((d, i) => (mask[i] ? clamp01(d + 1.2 * amount * (d - sum[i] / Math.max(1e-3, weight[i]))) : d));
}

/** Bildet i farger, lysest først. Papiret er 0. */
function colourLevels(img, area, res, p, rng) {
  const K = Math.max(1, Math.round(p.levels));
  const skip = p.skipPaper ? 1 : 0;
  const s = segmentImage(img, area, { resMm: res, colors: Math.max(2, K + skip), blur: (p.smoothMm / res) * 0.6, cleanup: 1, minAreaMm2: p.minAreaMm2, rng });
  // Utenfor bildet er det papir, også når lyseste farge tegnes
  const labels = s.labels.map((l, i) => (img.insideImage && !img.insideImage(s.x0 + ((i % s.W) + 0.5) * res, s.y0 + (Math.floor(i / s.W) + 0.5) * res) ? 0 : l + 1 - skip));
  const colors = s.centers.slice(skip).map((c) => ({ hex: c.hex, alpha: 0.85, line: c.hex === '#000000' ? '#010101' : c.hex }));
  const labs = s.centers.map((c) => c.lab);
  const nearest = (i) => {
    const q = srgbToLab(s.R[i], s.G[i], s.B[i]);
    let best = 0, bd = Infinity;
    labs.forEach((c, k) => {
      const d = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2;
      if (d < bd) [bd, best] = [d, k];
    });
    return best + 1 - skip;
  };
  const value = labs.map((c) => 1 - c[0] / 100);
  if (!skip) value.unshift(0);
  if (value.length < 2) value.push(1);
  return { ...s, labels, fine: s.lum.map((l) => 1 - l), value, levelAt: nearest, colors: colors.length ? colors : [{ hex: '#1c1a19', alpha: 0.85, line: '#333333' }] };
}

function tidy(labels, W, H, n, res, p) {
  const r = Math.min(4, Math.round((p.smoothMm / res) * 0.5));
  const l = r > 0 ? majority(labels, W, H, n, r) : labels;
  return mergeSmallRegions(l, W, H, Math.round(p.minAreaMm2 / (res * res)));
}

/** Konturene i bildet som egne, smale streker i den mørkeste tonen. */
function contourStrokes(seg, p) {
  const lines = detectEdgeLines({ cols: seg.W, rows: seg.H, cellMm: seg.res, x0: seg.x0, y0: seg.y0, data: seg.outline || seg.lum }, { method: 'canny', sensitivity: 0.35 + 0.6 * clamp01(p.contourDetail), blurCells: Math.max(1, 1 / seg.res) });
  const min = Math.max(p.minLenMm, 8 + 22 * (1 - clamp01(p.contourDetail)));
  return lines
    .filter((pl) => length(pl) >= min)
    .flatMap((pl) => chop(chaikin(simplify(pl, seg.res * 0.8), 2), p.maxLenMm))
    .filter((pl) => pl.length > 1 && length(pl) >= p.minLenMm)
    .map((pts) => ({ pts: simplify(pts, 0.05), widthMm: p.contourWidthMm, level: seg.colors.length }));
}

/** Blyantmerkene for én kullstrek. Alt ligger inne i streken, så kullet dekker det. */
function pencilMarks(s, p, K) {
  const w = s.widthMm, half = (w / 2) * 0.85, len = length(s.pts);
  let pts = s.pts;
  const out = [];
  const label = String(s.level);
  if (p.numbers && K > 1) {
    // Tallet står først i streken, og linjen begynner etter det
    const size = Math.max(1, Math.min(p.numberMm, w * 0.7));
    const tw = textWidth(label, size);
    const room = Math.max(size, tw) + 0.6;
    const [a, b] = [pts[0], pointAt(pts, Math.min(room, len * 0.5))];
    const fits = len > room * 2.2;
    const at = fits ? pointAt(pts, room / 2 - 0.3) : [(a[0] + b[0]) / 2 - 0, (a[1] + b[1]) / 2];
    if (fits) {
      out.push(...textPolylines(label, at[0], at[1] + size / 2, size, { align: 'center' }));
      if (p.mark !== 'outline') pts = after(pts, room);
    } else {
      // For kort strek: tallet ved siden av linjen
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const m = pointAt(pts, len / 2), off = size * 0.75 + 0.3;
      out.push(...textPolylines(label, m[0] - ((b[1] - a[1]) / d) * off, m[1] + ((b[0] - a[0]) / d) * off + size / 2, size, { align: 'center' }));
    }
  }
  if (p.mark === 'outline') {
    out.push(capsule(s.pts, w / 2));
    return out;
  }
  out.push(pts);
  if (p.mark === 'ticks') {
    out.push(tick(s.pts[0], s.pts[1], half));
    out.push(tick(s.pts[s.pts.length - 1], s.pts[s.pts.length - 2], half));
  }
  return out;
}

const tick = ([x, y], [qx, qy], h) => {
  const d = Math.hypot(qx - x, qy - y) || 1, nx = -(qy - y) / d, ny = (qx - x) / d;
  return [[x + nx * h, y + ny * h], [x - nx * h, y - ny * h]];
};

/** Punktet s mm inn i linjen. */
function pointAt(pl, s) {
  for (let i = 1; i < pl.length; i++) {
    const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    if (s <= d && d > 0) return [pl[i - 1][0] + ((pl[i][0] - pl[i - 1][0]) * s) / d, pl[i - 1][1] + ((pl[i][1] - pl[i - 1][1]) * s) / d];
    s -= d;
  }
  return pl[pl.length - 1];
}

/** Resten av linjen etter s mm. */
function after(pl, s) {
  const p = pointAt(pl, s);
  let run = 0;
  for (let i = 1; i < pl.length; i++) {
    run += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    if (run > s + 1e-6) return [p, ...pl.slice(i)];
  }
  return pl;
}

/** Omriss av en strek med runde ender. */
function capsule(pl, r) {
  const left = [], right = [];
  for (let i = 0; i < pl.length; i++) {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / d) * r, ny = ((b[0] - a[0]) / d) * r;
    left.push([pl[i][0] + nx, pl[i][1] + ny]);
    right.push([pl[i][0] - nx, pl[i][1] - ny]);
  }
  const cap = (c, from) => {
    const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    return Array.from({ length: 7 }, (_, k) => {
      const a = a0 - ((k + 1) / 8) * Math.PI;
      return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
    });
  };
  const n = pl.length - 1;
  return [...left, ...cap(pl[n], left[n]), ...right.reverse(), ...cap(pl[0], right[n]), left[0]];
}
