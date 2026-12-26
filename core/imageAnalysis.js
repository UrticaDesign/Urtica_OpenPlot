// core/imageAnalysis.js
// Leser bildets egenskaper (lyshet, kontrast, kanter, bakgrunn, farger, hvor motivet ligger) og
// foreslår startinnstillinger for hver bildealgoritme. Forslagene er et utgangspunkt å justere fra,
// ikke et fasitsvar. DOM-fri.

import { cropImage } from './imageSampler.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v, step) => Number((Math.round(v / step) * step).toFixed(4));
const num = (v) => String(v).replace('.', ',');
const pct = (v) => `${Math.round(v * 100)} %`;
const labelOf = (gen, key, val) => gen.meta.params.find((d) => d.key === key)?.labels?.[val] ?? val;

/** Analyserer det beskårne bildet i lav oppløsning (maks 256 px). */
export function analyzeImage(image, globals = {}) {
  const img = cropImage(image, globals);
  const s = Math.min(1, 256 / Math.max(img.width, img.height));
  const W = Math.max(8, Math.round(img.width * s));
  const H = Math.max(8, Math.round(img.height * s));
  const L = new Float32Array(W * H);
  const C = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // Gjennomsnitt over kilden (boks) gir et rolig nedskalert bilde
      const x0 = Math.floor((x / W) * img.width);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) / W) * img.width));
      const y0 = Math.floor((y / H) * img.height);
      const y1 = Math.max(y0 + 1, Math.floor(((y + 1) / H) * img.height));
      let l = 0, c = 0, n = 0;
      for (let yy = y0; yy < y1; yy += Math.max(1, (y1 - y0) >> 2))
        for (let xx = x0; xx < x1; xx += Math.max(1, (x1 - x0) >> 2)) {
          const i = (yy * img.width + xx) * 4;
          const a = img.data[i + 3] / 255;
          // Gjennomsiktig = hvitt papir
          const r = (img.data[i] / 255) * a + (1 - a);
          const g = (img.data[i + 1] / 255) * a + (1 - a);
          const b = (img.data[i + 2] / 255) * a + (1 - a);
          l += 0.299 * r + 0.587 * g + 0.114 * b;
          c += Math.max(r, g, b) - Math.min(r, g, b);
          n++;
        }
      L[y * W + x] = l / n;
      C[y * W + x] = c / n;
    }

  const N = W * H;
  const sorted = Float32Array.from(L).sort();
  const q = (f) => sorted[clamp(Math.floor(f * (N - 1)), 0, N - 1)];
  let mean = 0, chroma = 0;
  for (let i = 0; i < N; i++) (mean += L[i]), (chroma += C[i]);
  mean /= N;
  chroma /= N;
  let v = 0;
  for (let i = 0; i < N; i++) v += (L[i] - mean) ** 2;
  const std = Math.sqrt(v / N);
  let white = 0, dark = 0;
  for (let i = 0; i < N; i++) {
    if (L[i] > 0.88) white++;
    if (L[i] < 0.3) dark++;
  }
  const whiteFrac = white / N;
  const darkFrac = dark / N;
  const midFrac = 1 - whiteFrac - darkFrac;

  // Kanttetthet (Sobel på det nedskalerte bildet)
  let edges = 0;
  let hv = 0;
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const p = (dx, dy) => L[(y + dy) * W + x + dx];
      const gx = p(1, -1) + 2 * p(1, 0) + p(1, 1) - p(-1, -1) - 2 * p(-1, 0) - p(-1, 1);
      const gy = p(-1, 1) + 2 * p(0, 1) + p(1, 1) - p(-1, -1) - 2 * p(0, -1) - p(1, -1);
      if (Math.hypot(gx, gy) > 1) {
        edges++;
        // Kanter som går vannrett eller loddrett (bygninger, tekniske motiver)
        const a = Math.abs(Math.atan2(gy, gx)) % (Math.PI / 2);
        if (a < 0.17 || a > Math.PI / 2 - 0.17) hv++;
      }
    }
  const edgeDensity = edges / ((W - 2) * (H - 2));
  const straightness = edges ? hv / edges : 0;

  // Bakgrunn: kanten av bildet
  let bSum = 0, bSq = 0, bN = 0;
  const addB = (i) => ((bSum += L[i]), (bSq += L[i] * L[i]), bN++);
  for (let x = 0; x < W; x++) addB(x), addB((H - 1) * W + x);
  for (let y = 1; y < H - 1; y++) addB(y * W), addB(y * W + W - 1);
  const borderMean = bSum / bN;
  const borderStd = Math.sqrt(Math.max(0, bSq / bN - borderMean ** 2));
  const plainBackground = borderStd < 0.08 && borderMean > 0.7;
  const paperTone = plainBackground && borderMean < 0.9;

  // Motivets tyngdepunkt og utstrekning (vektet med mørkhet over bakgrunnen)
  const base = plainBackground ? borderMean : 1;
  let sw = 0, sx = 0, sy = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const w = Math.max(0, base - L[y * W + x] - 0.05);
      sw += w;
      sx += w * (x + 0.5);
      sy += w * (y + 0.5);
    }
  const cx = sw > 0 ? sx / sw / W : 0.5;
  const cy = sw > 0 ? sy / sw / H : 0.5;

  // Motivet alene (når bakgrunnen er jevn): et lyst ark rundt et mørkt motiv skal ikke gjøre at
  // hele bildet regnes som «lyst», og antall punkter/streker skal følge motivets flate.
  let subN = 0, subSum = 0, subC = 0;
  if (plainBackground) {
    const lim = borderMean - 0.08;
    for (let i = 0; i < N; i++) if (L[i] < lim) (subN++, (subSum += L[i]), (subC += C[i]));
  }
  // Fargemetning i selve motivet: et fargerikt motiv på hvitt ark skal regnes som fargerikt
  const subjectChroma = plainBackground && subN ? subC / subN : chroma;
  const subjectFrac = plainBackground ? subN / N : 1;
  const subjectMean = plainBackground && subN ? subSum / subN : mean;
  // Andel av flaten som skal ha blekk (0..1): motivets størrelse × hvor mørkt det er
  const inkCoverage = plainBackground ? subjectFrac * clamp((borderMean - subjectMean) / Math.max(0.2, borderMean), 0.15, 1) : 1 - mean;

  const range = q(0.98) - q(0.02);
  // Strektegning: mest papir, lite mellomtoner, og blekket ligger langs kanter
  const ink = 1 - whiteFrac;
  const lineArt = whiteFrac > 0.45 && midFrac < 0.3 && edgeDensity > ink * 0.25;
  const colorful = chroma > 0.15 || subjectChroma > 0.18;
  const highKey = !lineArt && subjectMean > 0.68;
  const lowKey = subjectMean < 0.38;
  const flat = !lineArt && range < 0.55;

  let kind = 'photo';
  if (lineArt) kind = colorful ? 'colored-line-art' : 'line-art';
  else if (colorful && edgeDensity > 0.12 && std > 0.2) kind = 'illustration';
  else if (highKey) kind = 'high-key';
  else if (lowKey) kind = 'low-key';
  else if (flat) kind = 'flat';

  return {
    width: img.width, height: img.height, aspect: img.width / img.height,
    mean, std, range, p02: q(0.02), p50: q(0.5), p98: q(0.98),
    whiteFrac, darkFrac, midFrac, edgeDensity, straightness, chroma, subjectChroma,
    borderMean, plainBackground, paperTone, cx, cy, subjectFrac, subjectMean, inkCoverage,
    lineArt, colorful, highKey, lowKey, flat, kind,
  };
}

const KIND_TEXT = {
  'line-art': 'strektegning',
  'colored-line-art': 'strektegning med farger',
  illustration: 'fargerik illustrasjon',
  'high-key': 'lyst bilde',
  'low-key': 'mørkt bilde',
  flat: 'bilde med lite kontrast',
  photo: 'foto med vanlig kontrast',
};

/** Kort beskrivelse av det analysen fant. */
export function describeBits(st) {
  const detail = st.edgeDensity > 0.15 ? 'mange detaljer' : st.edgeDensity > 0.05 ? 'middels detaljer' : 'få detaljer';
  const bits = [`${KIND_TEXT[st.kind]}`, `lyshet ${pct(st.mean)}`, `toneomfang ${pct(st.range)}`, `hvitt ${pct(st.whiteFrac)}`, detail];
  if (st.straightness > 0.45) bits.push('mange rette linjer');
  if (st.paperTone) bits.push('papirtone i bakgrunnen');
  if (st.colorful) bits.push('mye farge');
  return bits;
}
export function describe(st) {
  return describeBits(st).join(', ');
}

/** Forslag til forbehandling (felles «Bilde & forbehandling»). */
function suggestGlobals(st) {
  const g = {};
  g.contrast = round(clamp(st.lineArt ? 1.2 : st.flat ? 1.1 + (0.6 - st.range) * 1.2 : 1.1, 0.9, 1.8), 0.05);
  // gamma > 1 lysner mellomtonene, < 1 mørkner dem
  g.gamma = round(st.highKey ? 0.8 : st.lowKey ? 1.3 : 1, 0.05);
  g.brightness = 0;
  // Fjern bakgrunn sammenligner med papiret rundt hvert punkt. Det passer strektegninger og boksider,
  // men visker ut store lyse flater i motivet på vanlige bilder (fisken ble borte, 25. des.)
  g.backgroundRemoval = st.lineArt && st.paperTone ? 0.5 : st.lineArt && !st.plainBackground ? 0.3 : 0;
  g.blurRadiusPx = st.lineArt ? 0.4 : st.edgeDensity > 0.2 ? 1.2 : 0.8;
  g.sharpenAmount = st.lineArt ? 0.2 : st.edgeDensity < 0.06 ? 0.5 : 0.3;
  return g;
}

/**
 * Forslag for én generator.
 * @param gen  generatormodulen (meta med params og eventuelle presets)
 * @param st   resultatet fra analyzeImage
 * @param b    tegneområdet i mm { w, h }
 * @returns { params, globals, notes: string[] }
 */
export function suggestSettings(gen, st, b = { w: 170, h: 257 }) {
  const id = gen.meta.id;
  const area = b.w * b.h;
  const short = Math.min(b.w, b.h);
  const ink = clamp(1 - st.mean, 0.05, 0.9);
  const notes = [];
  const p = {};
  // Felles størrelser
  const spacing = round(clamp(short / (st.edgeDensity > 0.15 ? 85 : 70), 1.2, 4), 0.1);
  const toneCurve = round(st.highKey ? 0.7 : st.lowKey ? 1.5 : st.flat ? 1.2 : 1, 0.05);
  const liftOnWhite = st.whiteFrac > 0.3;
  // Papirtone uten «Fjern bakgrunn»: ingen streker/prikker der det bare er papir
  const paperDark = st.paperTone && !st.lineArt ? round(clamp(1 - st.borderMean + 0.04, 0, 0.3), 0.01) : 0;
  const whiteThr = Math.max(paperDark, st.highKey ? 0.02 : 0.05);
  const fcx = round(clamp(st.cx, 0.2, 0.8), 0.01);
  const fcy = round(clamp(st.cy, 0.2, 0.8), 0.01);
  const toneLevels = st.std > 0.24 ? 5 : st.std > 0.15 ? 4 : 3;

  switch (id) {
    case 'photoSketch': {
      const style = st.lineArt ? 'technical-pen' : st.kind === 'illustration' ? 'comic-ink' : st.straightness > 0.45 && st.edgeDensity > 0.05 ? 'architectural-ink' : st.lowKey || st.std > 0.28 ? 'loose-charcoal' : 'portrait-pencil';
      Object.assign(p, gen.meta.presets?.[style] || {}, { sketchPreset: style });
      p.edgeSensitivity = round(clamp(0.7 - st.edgeDensity * 1.2, 0.3, 0.75), 0.05);
      p.toneLevels = toneLevels + (st.highKey ? 1 : 0);
      p.focusCenterX = fcx;
      p.focusCenterY = fcy;
      notes.push(`Stil: «${labelOf(gen, 'sketchPreset', style)}».`, 'Stilen passer til bildetypen; fokuspunktet er lagt der motivet er tyngst.');
      break;
    }
    case 'vectorize':
      if (st.lineArt && !st.colorful) {
        p.mode = 'threshold';
        // p02/p50 er lyshet; algoritmen bruker mørkhet (1 − lyshet). Terskelen legges midt mellom papir og blekk.
        p.thresholdLevel = round(clamp(1 - (st.p50 + st.p02) / 2, 0.15, 0.7), 0.01);
        p.fillMode = 'none';
        notes.push('Strektegning: én terskel gir rene flater. For selve strekene passer «Midtlinje-vektorisering (strektegning)» bedre (se forslagene under).');
      } else if (st.colorful) {
        p.mode = 'color';
        p.colorCount = st.kind === 'illustration' ? 5 : 4;
        notes.push('Mye farge: fargeseparasjon gir ett lag per farge.');
      } else {
        p.mode = 'multilevel';
        p.levels = toneLevels + 1;
        // Fra litt mørkere enn papiret til litt lysere enn det mørkeste (mørkhet = 1 − lyshet)
        const paperDark = st.plainBackground ? 1 - st.borderMean : 1 - st.p98;
        p.minLevel = round(clamp(paperDark + 0.06, 0.04, 0.45), 0.01);
        p.maxLevel = round(clamp(Math.max(1 - st.p02 - 0.05, p.minLevel + 0.25), 0.5, 0.95), 0.01);
        p.levelDistribution = 'equalize';
        notes.push('Foto: flere tonenivåer innenfor bildets eget toneomfang.');
      }
      p.hatchSpacingMm = round(clamp(short / 150, 0.8, 2), 0.1);
      // Rolige flater: mer utjevning og større minsteflate jo flere små detaljer (støy) bildet har
      // (tynne streker i strektegninger forsvinner hvis de jevnes ut, så der holdes det lavt)
      p.shapeSmoothMm = st.lineArt ? 0.1 : round(clamp(0.3 + st.edgeDensity * 2, 0.3, 0.8), 0.05);
      p.minAreaMm2 = st.lineArt ? 0.5 : round(clamp(2 + st.edgeDensity * 15, 2, 8), 0.5);
      p.fillInsetMm = 0.3;
      p.fillMinRunMm = 1.5;
      notes.push(`Kantene jevnes ut ${num(p.shapeSmoothMm)} mm, og flekker under ${num(p.minAreaMm2)} mm² fjernes, så fyllet blir roligere.`);
      break;
    case 'centerline': {
      const type = !st.lineArt ? 'ink-sketch' : st.paperTone ? 'book-photo' : st.colorful ? (st.whiteFrac > 0.6 ? 'colored-outline' : 'colored') : st.edgeDensity > 0.25 ? 'engraving' : 'clean';
      Object.assign(p, gen.meta.presets?.[type] || {}, { imageType: type });
      if (!st.lineArt) notes.push('Bildet ser ikke ut som en strektegning; Midtlinje fungerer best på streker. Prøv Foto-til-skisse for foto.');
      else notes.push(`Bildetype «${labelOf(gen, 'imageType', type)}».`);
      break;
    }
    case 'mapFromImage': {
      // Gammelt kart: jevn, lys bakgrunn med papirtone; trykt kart: rene farger; ellers flyfoto
      const type = st.paperTone || (st.plainBackground && !st.colorful) ? 'oldMap' : st.colorful && st.whiteFrac > 0.25 ? 'printedMap' : st.edgeDensity < 0.08 ? 'aerialLines' : 'aerial';
      Object.assign(p, gen.meta.presets?.[type] || {}, { imageType: type });
      p.resolutionMm = round(clamp(short / 700, 0.18, 0.6), 0.01);
      notes.push(`Bildetype «${labelOf(gen, 'imageType', type)}».`, 'Hver farge blir et eget lag; juster «Antall farger» hvis to ting som skal skilles havner i samme farge.');
      break;
    }
    case 'squiggleCam':
      p.lineCount = Math.round(clamp(b.h / spacing, 20, 220));
      p.maxAmplitudeMm = round(spacing * 0.5, 0.05);
      p.toneCurve = toneCurve;
      p.penLiftOnWhite = liftOnWhite;
      p.whiteThreshold = whiteThr;
      notes.push(`${p.lineCount} linjer med ${num(spacing)} mm avstand.`);
      break;
    case 'spiralPortrait':
    case 'concentricRings':
      p.centerXRatio = fcx;
      p.centerYRatio = fcy;
      p[id === 'spiralPortrait' ? 'spiralSpacingMm' : 'ringSpacingMm'] = spacing;
      p.maxAmplitudeMm = round(spacing * 0.45, 0.05);
      p.toneCurve = toneCurve;
      p.penLiftOnWhite = liftOnWhite;
      p.whiteThreshold = whiteThr;
      notes.push(`Senteret er lagt i motivets tyngdepunkt, ${num(spacing)} mm mellom rundene.`);
      if (!liftOnWhite) notes.push('Lite hvitt i bildet, så pennen går sammenhengende.');
      break;
    case 'halftone':
      p.cellSizeMm = round(clamp(short / (st.edgeDensity > 0.15 ? 60 : 48), 1.5, 6), 0.1);
      p.toneCurve = toneCurve;
      p.whiteThreshold = Math.max(paperDark, st.highKey ? 0.02 : 0.04);
      notes.push(`Rutestørrelse ${num(p.cellSizeMm)} mm.`);
      break;
    case 'stippling':
    case 'tspArt': {
      // Omtrent 1 punkt per mm² helt sort flate
      const cov = clamp(st.inkCoverage ?? ink, 0.03, 0.9);
      const n = area * cov * (st.lineArt ? 0.55 : 0.9);
      if (id === 'tspArt') {
        // Linjeavstanden bestemmer antallet punkter; små ark trenger tettere linjer for å vise detaljene
        p.densityMode = 'spacing';
        p.lineSpacingMm = round(clamp(short / 300, 0.45, 0.8), 0.05);
        p.toneCurve = round(st.highKey ? 1.3 : st.lowKey ? 2.1 : st.flat ? 2 : 1.8, 0.05);
        p.whiteThreshold = Math.max(paperDark, st.highKey ? 0.02 : 0.04);
        notes.push(`${num(p.lineSpacingMm)} mm mellom linjene der bildet er mørkest.`);
        break;
      }
      p.pointCount = Math.round(clamp(n, 1500, 20000) / 100) * 100;
      p.toneCurve = round(st.highKey ? 1 : st.lowKey ? 1.9 : st.flat ? 1.8 : 1.4, 0.05);
      p.whiteThreshold = Math.max(paperDark, st.highKey ? 0.02 : 0.04);
      notes.push(`${p.pointCount} punkter ut fra arkstørrelse og hvor mørkt bildet er.`);
      break;
    }
    case 'shortStrokes': {
      const cov = clamp(st.inkCoverage ?? ink, 0.03, 0.9);
      p.strokeCount = Math.round(clamp(area * cov * 0.35, 1500, 30000) / 100) * 100;
      p.toneCurve = round(st.highKey ? 1 : st.lowKey ? 1.7 : st.flat ? 1.8 : 1.3, 0.05);
      p.direction = st.edgeDensity > 0.02 ? 'contour' : 'cross';
      p.whiteThreshold = Math.max(paperDark, 0.06);
      notes.push(`${p.strokeCount} streker ut fra arkstørrelse og hvor mørkt bildet er.`);
      break;
    }
    case 'imageFlow':
      p.direction = st.edgeDensity > 0.05 ? 'contour' : 'gradient';
      p.minSpacingMm = round(clamp(short / 260, 0.5, 1.2), 0.05);
      p.maxSpacingMm = round(clamp(short / 40, 3, 7), 0.5);
      p.toneCurve = round(toneCurve * 0.8, 0.05);
      p.whiteThreshold = Math.max(paperDark, st.highKey ? 0.03 : 0.06);
      notes.push(`Linjene følger ${p.direction === 'contour' ? 'formene' : 'lysforskjellene'}, ${num(p.minSpacingMm)}–${num(p.maxSpacingMm)} mm mellom dem.`);
      break;
    case 'stringArt':
      p.shape = Math.abs(st.aspect - 1) < 0.25 ? 'circle' : 'rectangle';
      p.lineCount = Math.round(clamp(1500 + ink * 5000, 1200, 6000) / 100) * 100;
      p.toneCurve = round(st.highKey ? 1.4 : st.lowKey ? 2.5 : 2, 0.1);
      notes.push(`${p.shape === 'circle' ? 'Rund' : 'Rektangulær'} ramme etter bildets format, ${p.lineCount} tråder.`);
      break;
    case 'lowPoly':
      p.pointCount = Math.round(clamp(250 + st.edgeDensity * 4000, 250, 2500) / 10) * 10;
      p.edgeFocus = round(clamp(0.6 + st.edgeDensity, 0.6, 0.9), 0.05);
      p.toneCurve = toneCurve;
      p.whiteThreshold = Math.max(paperDark, st.highKey ? 0.06 : 0.12);
      notes.push(`${p.pointCount} punkter, flest langs kantene.`);
      break;
    case 'crossHatching':
    case 'flowHatching':
    case 'scribbleSketch':
    case 'greedyLines':
      p.toneLevels = clamp(toneLevels + (st.highKey ? 1 : 0), 2, 8);
      if (id !== 'greedyLines') p.hatchSpacingMaxMm = round(st.highKey ? 2 : st.lowKey ? 3.5 : 2.6, 0.1);
      p.enableHighlightProtection = !st.highKey;
      notes.push(`${p.toneLevels} tonenivåer${st.highKey ? '; lyse partier får også streker' : ''}.`);
      break;
    case 'charcoalGuide':
      p.levels = clamp(toneLevels, 3, 5);
      p.paperPct = Math.round(clamp(st.highKey ? 15 : st.lowKey ? 35 : 25, 10, 45));
      notes.push(`${p.levels} tonenivåer.`);
      break;
    case 'imageTopography':
      p.levels = Math.round(clamp(6 + st.std * 40, 8, 18));
      p.skipLightest = st.whiteFrac > 0.25 ? 1 : 0;
      p.smoothingCells = st.edgeDensity > 0.15 ? 2 : 3;
      p.gamma = round(st.highKey ? 0.8 : st.lowKey ? 1.3 : 1, 0.05);
      notes.push(`${p.levels} koter${p.skipLightest ? ', det lyseste nivået hoppes over' : ''}.`);
      break;
    default:
      break;
  }

  const globals = suggestGlobals(st);
  if (id === 'mapFromImage') {
    // Fargene skal skilles: ikke fjern papiret eller press kontrasten (det gjør algoritmen selv)
    globals.backgroundRemoval = 0;
    globals.contrast = Math.min(globals.contrast, 1.15);
  }
  if (globals.backgroundRemoval > 0) notes.push('Papirtone i bakgrunnen fjernes.');
  else if (paperDark > 0.05 && 'whiteThreshold' in p) notes.push('Papiret i bildet har en farge: det lyseste blir ikke tegnet.');
  if (globals.gamma !== 1) notes.push(globals.gamma < 1 ? 'Mellomtonene gjøres mørkere fordi bildet er lyst.' : 'Mellomtonene lysnes fordi bildet er mørkt.');
  if (globals.contrast > 1.2) notes.push('Kontrasten økes fordi toneomfanget er lite.');

  // Hold forslagene innenfor glidebrytergrensene og bare for parametere som finnes
  const defs = new Map(gen.meta.params.filter((d) => d.key).map((d) => [d.key, d]));
  const params = {};
  for (const [k, val] of Object.entries(p)) {
    const d = defs.get(k);
    if (!d) continue;
    if (d.type === 'range' && typeof val === 'number') params[k] = clamp(val, d.min, d.max);
    else if (d.type === 'select' && !d.options.includes(val)) continue;
    else params[k] = val;
  }
  return { params, globals, notes };
}

/**
 * Hvilke bildealgoritmer som passer dette bildet best (Urtica 25. des.: sjekk de andre algoritmene).
 * Gir [{ id, score, why }] sortert, høyest først. Score 0–1.
 */
export function rankAlgorithms(st) {
  const s = {};
  const why = {};
  const set = (id, v, w) => {
    if ((s[id] ?? -1) < v) {
      s[id] = v;
      why[id] = w;
    }
  };
  const photo = !st.lineArt;
  // Fargerike illustrasjoner passer også for tonealgoritmene, men litt svakere enn fargeseparasjon
  const k = st.kind === 'illustration' ? 0.8 : 1;
  if (st.lineArt) {
    set('centerline', 1, 'strektegning: følger midten av strekene');
    set('photoSketch', 0.75, 'gjør strekene om til en penneskisse');
    set('vectorize', st.colorful ? 0.8 : 0.6, st.colorful ? 'fargeflater med omriss, ett lag per farge' : 'flater og omriss');
    set('crossHatching', 0.35, 'skravering av de mørke partiene');
  }
  if (st.colorful) {
    set('vectorize', st.kind === 'illustration' ? 0.95 : 0.7, 'mye farge: ett lag per farge');
    set('paintByNumber', 0.7, 'fargeflater med nummer');
    set('paintFromImage', 0.65, 'maling med pensel, farge for farge');
    set('mapFromImage', st.straightness > 0.35 ? 0.6 : 0.35, 'fargeflater og linjer som et kart');
  }
  if (photo) {
    const clean = st.plainBackground;
    set('stippling', k * (clean ? 0.9 : 0.6), clean ? 'lys bakgrunn: prikkene samler seg på motivet' : 'punkter etter tonen');
    set('shortStrokes', k * (0.8), 'korte streker etter tonen, som en blyantskisse');
    set('flowHatching', k * (st.edgeDensity > 0.05 ? 0.8 : 0.6), 'skravering som følger formene');
    set('crossHatching', k * (0.7), 'klassisk kryss-skravering');
    set('tspArt', k * (clean ? 0.75 : 0.45), 'én sammenhengende linje');
    set('charcoalGuide', k * (clean ? 0.65 : 0.5), 'tynne streker du tegner over med kull');
    set('halftone', k * (st.flat ? 0.85 : 0.65), st.flat ? 'lite kontrast: tydelige prikker i raster' : 'prikker i raster');
    set('squiggleCam', k * (st.std > 0.2 ? 0.7 : 0.5), 'bølgelinjer etter tonen');
    set('photoSketch', k * (st.edgeDensity > 0.05 ? 0.75 : 0.55), 'tegner kontur og skygge');
    set('imageTopography', k * (st.flat ? 0.6 : 0.45), 'høydekurver etter tonen');
    const centred = Math.abs(st.cx - 0.5) < 0.12 && Math.abs(st.cy - 0.5) < 0.12;
    set('spiralPortrait', k * (centred ? 0.6 : 0.4), centred ? 'motivet står midt i bildet' : 'spiral etter tonen');
    set('concentricRings', k * (centred ? 0.6 : 0.35), 'ringer etter tonen');
    set('vectorize', k * (0.55), 'tonenivåer som flater');
  }
  if (st.straightness > 0.45 && st.edgeDensity > 0.05) {
    set('photoSketch', 0.85, 'mange rette linjer: arkitekturstil');
    set('centerline', Math.max(s.centerline ?? 0, 0.6), 'rette streker');
  }
  return Object.keys(s).map((id) => ({ id, score: Math.round(s[id] * 100) / 100, why: why[id] })).sort((a, b) => b.score - a.score);
}

/** Hva slags bilde hver bildealgoritme liker best (vises i panelet og i veiledningen). */
export const IMAGE_NEEDS = {
  preciseLines: 'Beste bilde: skarpt foto med tydelige detaljer og rolig bakgrunn.',
  colorLayer: 'Beste bilde: tydelige farger og jevn bakgrunn.',
  charcoalGuide: 'Beste bilde: ett stort motiv med tydelig lys og skygge og rolig bakgrunn. Små detaljer blir borte i de brede kullstrekene.',
  photoSketch: 'Beste bilde: tydelige kanter og rolig bakgrunn. Uskarpe foto gir rotete streker.',
  wood: 'Beste bilde: endeved eller planke fotografert rett ovenfra i jevnt lys. For endeved bør hele stokken være synlig, på en rolig bakgrunn. En pusset eller fuktet flate viser årringene best.',
  treeCrown: 'Beste bilde: ett tre mot en jevn, lys himmel, helst overskyet og uten vind. Unngå andre trær og hus rett bak kronen.',
  spiderWeb: 'Beste bilde: ett nett rett forfra mot mørk, rolig bakgrunn, gjerne med dugg og lys fra siden.',
  bulbCut: 'Beste bilde: et ferskt snitt tatt rett ovenfra i jevnt lys, mot en rolig bakgrunn. Tørk av fukten først.',
  cracks: 'Beste bilde: tørr leire eller is, tatt rett mot flaten. Lavt lys fra siden får fram sprekkene.',
  cobbles: 'Beste bilde: brostein tatt rett ovenfra. Lavt lys fra siden, eller mørke og fuktige fuger, gjør dem tydelige.',
  stone: 'Beste bilde: ren stein tatt rett mot flaten, i jevnt lys. Våt stein viser årene tydeligst.',
  water: 'Beste bilde: vann med tydelige lyse og mørke felt, skarpt og uten mye annet i bildet.',
  beetleTracks: 'Beste bilde: innsiden av barken eller veden under, tatt rett mot flaten i lavt lys fra siden.',
  lichen: 'Beste bilde: stein med lav, tatt rett mot flaten i jevnt lys. Tørr lav skiller seg best fra steinen.',
  shells: 'Beste bilde: ett skjell mot en rolig bakgrunn, i lavt lys fra siden, så ribbene kaster skygge.',
  feathers: 'Beste bilde: én fjær mot en rolig bakgrunn med en annen farge, tatt rett ovenfra i jevnt lys.',
  seaUrchins: 'Beste bilde: ett dyr rett ovenfra mot en rolig bakgrunn i en annen tone. Skall uten pigger leses best, i skrått lys.',
  skeletons: 'Beste bilde: lyse knokler mot en mørk og rolig bakgrunn, skarpt og i jevnt lys.',
  cones: 'Beste bilde: én kongle mot en rolig bakgrunn, i jevnt lys, tatt rett fra siden eller rett på stilken.',
  leafVeins: 'Beste bilde: ett blad holdt mot lyset, rett forfra, eller lagt på et lysbord eller hvitt papir.',
  seedHeads: 'Beste bilde: tørre planter mot lys himmel eller snø, skarpt og uten rot bak.',
  centerline: 'Beste bilde: strektegning, gravyr eller håndskrift med mørke linjer på lys bakgrunn.',
  vectorize: 'Beste bilde: tydelige flater og kanter, få farger. Logoer, silhuetter og illustrasjoner.',
  shortStrokes: 'Beste bilde: tydelig lys og skygge. Konturfølgende retning passer portretter og dyr; kryss passer flater.',
  stippling: 'Beste bilde: tydelig lys og skygge og ren hvit bakgrunn. Grå, strukturert bakgrunn gir prikker overalt (bruk rens av løse prikker).',
  tspArt: 'Beste bilde: sterk kontrast og ren bakgrunn. Motivet bør fylle bildet.',
  halftone: 'Beste bilde: myke overganger med både mørke og lyse partier. Bleke bilder: hev svartpunktet i tonekurven.',
  spiralPortrait: 'Beste bilde: ansikt eller motiv midt i bildet, sterk kontrast.',
  concentricRings: 'Beste bilde: motiv midt i bildet, sterk kontrast.',
  squiggleCam: 'Beste bilde: portrett eller motiv med store mørke og lyse felt.',
  crossHatching: 'Beste bilde: myke overganger og tydelig lys.',
  flowHatching: 'Beste bilde: tydelig form og lys, gjerne et portrett eller en gjenstand.',
  imageFlow: 'Beste bilde: tydelige former og retninger (hår, bølger, ved).',
  stringArt: 'Beste bilde: enkelt motiv med mørke omriss, gjerne portrett, beskåret tett.',
  greedyLines: 'Beste bilde: enkelt motiv med sterk kontrast.',
  lowPoly: 'Beste bilde: de fleste motiver. Svært lyse bilder blir tomme.',
  imageTopography: 'Beste bilde: myke overganger, gjerne ansikt eller landskap.',
  scribbleSketch: 'Beste bilde: de fleste motiver med tydelig lys og skygge.',
  crossStitch: 'Beste bilde: lite motiv med få tonetrinn, gjerne ikon eller silhuett.',
  mapFromImage: 'Beste bilde: skannet eller rett ovenfra fotografert kart med tydelige farger, eller et skarpt flyfoto. Skjev vinkel og gjenskinn gir rotete flater.',
};
