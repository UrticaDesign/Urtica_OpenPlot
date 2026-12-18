// generators/paintByNumber.js
// Maling etter tall: bildet deles i fargeflater med nummer. Plotteren tegner omriss og tall
// til håndmaling, eller maler flatene selv med pensel og dyppekar. Fargenøkkel med blandingsråd.

import { segmentImage, components, distanceToBoundary, boundaryPolylines, brushFill, mixHint } from '../core/paintSegment.js';
import { textPolylines, textWidth } from '../core/strokeFont.js';

export const meta = {
  id: 'paintByNumber',
  name: 'Maling etter tall',
  category: 'Pensel og maling',
  usesImage: true,
  maxLayers: 12,
  suggestGlobalsIf: (p) => p.mode !== 'manual',
  suggestGlobals: { penType: 'brush', penWidthMm: 3, dipEnabled: true, dipWater: true, dipPaintPerLayer: true, paintLightFirst: true, paintDryPause: true },
  params: [
    { key: 'mode', label: 'Hvem maler', type: 'select', options: ['manual', 'plotter', 'both'], labels: { manual: 'Du maler for hånd (plotteren tegner omriss og tall)', plotter: 'Plotteren maler flatene', both: 'Plotteren maler, og tegner omriss til slutt' }, default: 'manual' },
    { key: 'colorCount', label: 'Antall farger', type: 'range', min: 3, max: 24, step: 1, default: 10 },
    { key: 'skipPaper', label: 'Lyseste farge er papiret (males ikke)', type: 'checkbox', default: true, showIf: (p) => p.mode !== 'manual' },
    { key: 'resolutionMm', label: 'Detalj (grov ← → fin; mm per rute)', reverse: true, type: 'range', min: 0.3, max: 2.5, step: 0.05, default: 0.7 },
    { key: 'presmoothing', label: 'Utjevning av bildet (blur)', type: 'range', min: 0, max: 6, step: 0.1, default: 1.5 },
    { key: 'cleanupRadius', label: 'Rydd bort små flekker (ruter)', type: 'range', min: 0, max: 6, step: 1, default: 2 },
    { key: 'minAreaMm2', label: 'Minste flate (mm²)', type: 'range', min: 4, max: 400, step: 1, default: 25, help: 'Mindre flater slås sammen med naboen, så hver flate får plass til et tall og en pensel.' },

    { type: 'heading', label: 'Omriss og tall' },
    { key: 'outlineSmooth', label: 'Glatte omriss', type: 'range', min: 0, max: 3, step: 1, default: 2 },
    { key: 'outlineBorder', label: 'Ramme rundt bildet', type: 'checkbox', default: true },
    { key: 'numberMaxMm', label: 'Største tall (mm)', type: 'range', min: 1.5, max: 10, step: 0.1, default: 3.5, showIf: (p) => p.mode === 'manual' },
    { key: 'numberMinMm', label: 'Minste tall (mm)', type: 'range', min: 0.8, max: 4, step: 0.1, default: 1.4, showIf: (p) => p.mode === 'manual' },
    { key: 'numbersOwnLayer', label: 'Tallene på eget lag (annen penn)', type: 'checkbox', default: true, showIf: (p) => p.mode === 'manual' },
    { key: 'swatchRow', label: 'Fargerute med tall langs kanten', type: 'checkbox', default: true, showIf: (p) => p.mode === 'manual', help: 'Små sirkler med nummer under bildet: mal dem i fargen, så har du fargenøkkelen på arket.' },

    { type: 'heading', label: 'Plotteren maler' },
    { key: 'strokeStyle', label: 'Strøkene', type: 'select', options: ['follow', 'flow', 'hatch'], labels: { follow: 'Følger formen (konturer innover)', flow: 'Følger bildet (strømlinjer)', hatch: 'Parallelle strøk' }, default: 'follow', showIf: (p) => p.mode !== 'manual' },
    { key: 'hatchAngleDeg', label: 'Vinkel for strøkene (°)', type: 'range', min: -90, max: 90, step: 1, default: 35, showIf: (p) => p.mode !== 'manual' && p.strokeStyle !== 'follow' },
    { key: 'brushWidthMm', label: 'Penselbredde (mm)', type: 'range', min: 0.5, max: 12, step: 0.5, default: 3, showIf: (p) => p.mode !== 'manual' },
    { key: 'overlapPct', label: 'Overlapp mellom strøkene (%)', type: 'range', min: 0, max: 70, step: 1, default: 25, showIf: (p) => p.mode !== 'manual' },
    { key: 'strokeLenMm', label: 'Lengste strøk (mm)', type: 'range', min: 10, max: 200, step: 1, default: 40, showIf: (p) => p.mode !== 'manual' },
  ],
};

export function generate({ boundsMm, params: p, imageSampler: img, rng, progress }) {
  progress?.(0.05);
  const manual = p.mode === 'manual';
  // Ved håndmaling trengs plass til fargeruten under bildet
  const swatchH = manual && p.swatchRow ? 14 : 0;
  const area = { ...boundsMm, h: Math.max(20, boundsMm.h - swatchH) };
  // Plotteren maler én farge per lag: høyst 12 lag (13 med papiret)
  const nColors = manual ? p.colorCount : Math.min(p.colorCount, p.skipPaper ? 13 : 12);
  const seg = segmentImage(img, area, { resMm: p.resolutionMm, colors: nColors, blur: p.presmoothing, cleanup: p.cleanupRadius, minAreaMm2: p.minAreaMm2, rng });
  progress?.(0.4);
  const { W, H, res, labels, centers } = seg;
  const layers = [];
  const keyFor = (k) => {
    const m = mixHint(centers[k].rgb);
    return { n: k + 1, hex: centers[k].hex, mix: m.text, mixHex: m.hex };
  };

  if (!manual) {
    const first = p.skipPaper ? 1 : 0;
    for (let k = first; k < centers.length; k++) {
      const mask = new Uint8Array(W * H);
      let cnt = 0;
      for (let i = 0; i < W * H; i++) if (labels[i] === k) { mask[i] = 1; cnt++; }
      if (!cnt) continue;
      const pl = brushFill(seg, mask, { spacingMm: p.brushWidthMm * (1 - p.overlapPct / 100), style: p.strokeStyle, angleDeg: p.hatchAngleDeg, strokeLenMm: p.strokeLenMm, rng });
      layers.push({ layerIndex: layers.length, name: `Farge ${k + 1}`, color: centers[k].hex, polylines: pl, paintKey: keyFor(k) });
      progress?.(0.4 + (0.45 * (k + 1)) / centers.length);
    }
  }

  if (manual || p.mode === 'both') {
    const outlines = boundaryPolylines(seg, { smooth: Math.round(p.outlineSmooth), tolMm: res * 0.15 });
    if (p.outlineBorder) {
      // Rammen tegnes rett (ikke glattet)
      const bx = seg.x0, by = seg.y0, bw = W * res, bh = H * res;
      outlines.push([[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh], [bx, by]]);
    }
    const outIdx = layers.length;
    layers.push({ layerIndex: outIdx, name: 'Omriss', color: manual ? '#8a8a8a' : '#222222', polylines: outlines });
    if (manual) {
      // Tall: i det punktet i hver flate som ligger lengst fra kanten
      const dist = distanceToBoundary(labels, W, H);
      const { comp, list } = components(labels, W, H);
      const best = list.map(() => ({ d: -1, i: -1 }));
      for (let i = 0; i < W * H; i++) {
        const b = best[comp[i]];
        if (dist[i] > b.d) { b.d = dist[i]; b.i = i; }
      }
      const nums = [];
      let tiny = 0;
      list.forEach((c, ci) => {
        const b = best[ci];
        if (b.i < 0) return;
        const label = String(c.label + 1);
        const room = (b.d + 0.5) * res * 2; // bredden som er ledig rundt punktet
        let size = Math.min(p.numberMaxMm, room * 0.55);
        const tw = textWidth(label, size);
        if (tw > room * 0.8) size *= (room * 0.8) / tw;
        if (size < p.numberMinMm) { tiny++; size = p.numberMinMm; }
        const x = seg.x0 + ((b.i % W) + 0.5) * res;
        const y = seg.y0 + (Math.floor(b.i / W) + 0.5) * res;
        nums.push(...textPolylines(label, x, y + size / 2, size, { align: 'center' }));
      });
      // Fargeruten: sirkler med nummer under bildet
      if (p.swatchRow) {
        const n = centers.length;
        const gap = Math.min(12, (boundsMm.w - 4) / n);
        const r = Math.min(4.5, gap * 0.4);
        const y = boundsMm.y + boundsMm.h - swatchH / 2;
        const x0 = boundsMm.x + (boundsMm.w - gap * (n - 1)) / 2;
        for (let k = 0; k < n; k++) {
          const cx = x0 + k * gap;
          const circ = [];
          for (let a = 0; a <= 48; a++) circ.push([cx + r * Math.cos((a / 48) * Math.PI * 2), y + r * Math.sin((a / 48) * Math.PI * 2)]);
          layers[outIdx].polylines.push(circ);
          const s = Math.min(3, r * 0.9);
          nums.push(...textPolylines(String(k + 1), cx, y + s / 2, s, { align: 'center' }));
        }
      }
      const numLayer = p.numbersOwnLayer ? { layerIndex: outIdx + 1, name: 'Tall', color: '#555555', polylines: nums } : null;
      if (numLayer) layers.push(numLayer);
      else layers[outIdx].polylines.push(...nums);
      // Fargenøkkelen følger med på omriss-laget
      layers[outIdx].paintKeys = centers.map((_, k) => keyFor(k));
      if (tiny) layers[outIdx].note = tiny;
    }
  }
  progress?.(1);
  return layers;
}
