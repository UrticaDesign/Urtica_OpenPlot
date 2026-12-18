// generators/paintFromImage.js
// Mal fra bilde: bildet deles i 3–8 malingsfarger, én per lag. Lyse, store flater males først
// (også under de mørkere, så det ikke blir hvite glipper), mørke detaljer til slutt med en
// smalere pensel. Strøkene følger formene, følger bildet eller ligger parallelt.
// Dypping, skylling og tørkepauser styres av «Penntype, pensel og maling».

import { segmentImage, brushFill, boundaryPolylines, mixHint } from '../core/paintSegment.js';
import { gaussianBlur } from '../core/imageFilters.js';
import { isolines } from '../core/marchingSquares.js';
import { simplify, chaikin } from '../core/polyline.js';

export const meta = {
  id: 'paintFromImage',
  name: 'Mal fra bilde (pensel og maling)',
  category: 'Pensel og maling',
  usesImage: true,
  maxLayers: 12,
  // Anbefalte innstillinger for maling; appen spør før de tas i bruk
  suggestGlobals: { penType: 'brush', penWidthMm: 5, dipEnabled: true, dipWater: true, dipPaintPerLayer: true, paintLightFirst: true, paintDryPause: true },
  params: [
    { key: 'paintCount', label: 'Antall malingsfarger', type: 'range', min: 3, max: 8, step: 1, default: 5, help: 'Hver farge blir et eget lag med egen pensel og eget malingskar.' },
    { key: 'skipPaper', label: 'Lyseste farge er papiret (males ikke)', type: 'checkbox', default: true },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.4, max: 3, step: 0.05, default: 1 },
    { key: 'presmoothing', label: 'Utjevning av bildet (blur)', type: 'range', min: 0, max: 6, step: 0.1, default: 1.5 },
    { key: 'cleanupRadius', label: 'Rydd bort små flekker (ruter)', type: 'range', min: 0, max: 6, step: 1, default: 2 },
    { key: 'minAreaMm2', label: 'Minste flate (mm²)', type: 'range', min: 0, max: 400, step: 1, default: 30 },

    { type: 'heading', label: 'Pensel og strøk' },
    { key: 'strokeStyle', label: 'Strøkene', type: 'select', options: ['follow', 'flow', 'hatch'], labels: { follow: 'Følger formen (konturer innover)', flow: 'Følger bildet (strømlinjer)', hatch: 'Parallelle strøk' }, default: 'follow' },
    { key: 'hatchAngleDeg', label: 'Vinkel for strøkene (°)', type: 'range', min: -90, max: 90, step: 1, default: 35, showIf: (p) => p.strokeStyle !== 'follow' },
    { key: 'brushWidthMm', label: 'Penselbredde (mm)', type: 'range', min: 1, max: 15, step: 0.5, default: 5 },
    { key: 'overlapPct', label: 'Overlapp mellom strøkene (%)', type: 'range', min: 0, max: 70, step: 1, default: 25 },
    { key: 'detailBrushMm', label: 'Penselbredde for den mørkeste fargen (mm)', type: 'range', min: 0.5, max: 8, step: 0.5, default: 2, help: 'Mørke detaljer males til slutt med en smalere pensel.' },
    { key: 'strokeLenMm', label: 'Lengste strøk (mm)', type: 'range', min: 10, max: 200, step: 1, default: 45 },
    { key: 'underpaint', label: 'Lyse farger males også under de mørkere', type: 'checkbox', default: true, help: 'Som i et maleri: lyse flater legges først og dekker også der mørkere farger kommer senere, så det ikke blir hvite glipper.' },
    { key: 'layerColors', label: 'Lagfarger', type: 'select', options: ['original', 'deep'], labels: { original: 'Som i bildet', deep: 'Som i bildet, men mørkere' }, default: 'original' },

    { type: 'heading', label: 'Penneskisse oppå' },
    { key: 'sketch', label: 'Penneskisse', type: 'select', options: ['none', 'outlines', 'tones'], labels: { none: 'Ingen', outlines: 'Omriss av fargeflatene', tones: 'Tonekonturer (lys og skygge)' }, default: 'none', help: 'En tynn penn tegner til slutt, når malingen er tørr.' },
    { key: 'sketchLevels', label: 'Antall tonekonturer', type: 'range', min: 2, max: 8, step: 1, default: 4, showIf: { sketch: 'tones' } },
  ],
};

export function generate({ boundsMm, params: p, imageSampler: img, rng, progress }) {
  progress?.(0.05);
  const seg = segmentImage(img, boundsMm, { resMm: p.resolutionMm, colors: p.paintCount, blur: p.presmoothing, cleanup: p.cleanupRadius, minAreaMm2: p.minAreaMm2, rng });
  progress?.(0.3);
  const { W, H, labels, centers } = seg;
  const n = W * H;
  const first = p.skipPaper ? 1 : 0;
  const paintIdx = [];
  for (let k = first; k < centers.length; k++) paintIdx.push(k);
  const lumBlur = gaussianBlur(seg.lum, W, H, Math.max(1, (p.brushWidthMm / seg.res) * 0.6));
  const layers = [];
  paintIdx.forEach((k, slot) => {
    const darkest = slot === paintIdx.length - 1 && paintIdx.length > 1;
    const brush = darkest ? Math.min(p.brushWidthMm, p.detailBrushMm) : p.brushWidthMm;
    const spacing = brush * (1 - p.overlapPct / 100);
    const mask = new Uint8Array(n);
    let cnt = 0;
    for (let i = 0; i < n; i++) if (p.underpaint ? labels[i] >= k : labels[i] === k) { mask[i] = 1; cnt++; }
    if (!cnt) return;
    const polylines = brushFill(seg, mask, { spacingMm: spacing, style: p.strokeStyle, angleDeg: p.hatchAngleDeg, strokeLenMm: p.strokeLenMm, rng, lumBlur });
    const c = centers[k];
    const mix = mixHint(c.rgb);
    layers.push({ layerIndex: slot, name: `Maling ${slot + 1}`, color: p.layerColors === 'deep' ? c.deep : c.hex, polylines, paintKey: { n: slot + 1, hex: c.hex, mix: mix.text, mixHex: mix.hex } });
    progress?.(0.3 + (0.6 * (slot + 1)) / paintIdx.length);
  });

  if (p.sketch !== 'none') {
    let lines = [];
    if (p.sketch === 'outlines') {
      lines = boundaryPolylines(seg, { smooth: 2, tolMm: seg.res * 0.2, skip: p.skipPaper ? null : null });
    } else {
      const L = gaussianBlur(seg.lum, W, H, 1.2);
      const grid = { cols: W, rows: H, cellMm: seg.res, x0: seg.x0, y0: seg.y0, data: L.map((v) => 1 - v) };
      const N = Math.round(p.sketchLevels);
      for (let i = 1; i <= N; i++) {
        for (const pl of isolines(grid, i / (N + 1))) if (pl.length > 3) lines.push(simplify(chaikin(pl), seg.res * 0.2));
      }
    }
    const minLen = seg.res * 3;
    lines = lines.filter((pl) => pl.length > 1 && Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) + pl.length * seg.res > minLen);
    if (lines.length) layers.push({ layerIndex: layers.length, name: 'Penneskisse', color: '#222222', polylines: lines });
  }
  progress?.(1);
  return layers;
}
