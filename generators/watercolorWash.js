// generators/watercolorWash.js
// Akvarellflater: organiske flekker som males i flere tynne lag (glasering).
// Formen lages som hos Tyler Hobbs: en mangekant deles og forskyves gjentatte ganger,
// og hvert lag får en litt annen variant, så kantene blir myke og levende.
// Flatene fylles med penselstrøk frem og tilbake (som en lavering), ett lag per farge.

import { patternFill } from '../core/fillEngine.js';

export const meta = {
  id: 'watercolorWash',
  name: 'Akvarellflater',
  category: 'Pensel og maling',
  params: [
    { key: 'blobCount', label: 'Antall flekker', type: 'range', min: 1, max: 40, step: 1, default: 6 },
    { key: 'blobSizePct', label: 'Størrelse (%)', type: 'range', min: 5, max: 90, step: 1, default: 32 },
    { key: 'sizeVariation', label: 'Variasjon i størrelse', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.45 },
    { key: 'shape', label: 'Grunnform', type: 'select', options: ['round', 'oval', 'polygon', 'band'], labels: { round: 'Rund', oval: 'Oval', polygon: 'Mangekant', band: 'Bånd på tvers' }, default: 'round' },
    { key: 'deform', label: 'Hvor mye kanten brytes opp', type: 'range', min: 0, max: 1.5, step: 0.01, default: 0.6 },
    { key: 'deformDepth', label: 'Finhet i kanten', type: 'range', min: 1, max: 7, step: 1, default: 5 },
    { key: 'glazes', label: 'Lag med maling (glasering)', type: 'range', min: 1, max: 8, step: 1, default: 3 },
    { key: 'glazeShrink', label: 'Hvert lag litt mindre', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0.12 },
    { type: 'heading', label: 'Penselstrøk i flaten' },
    { key: 'washStyle', label: 'Strøk', type: 'select', options: ['zigzag', 'parallel', 'spiral', 'concentric'], labels: { zigzag: 'Frem og tilbake (lavering)', parallel: 'Parallelle strøk', spiral: 'Spiral', concentric: 'Langs kanten innover' }, default: 'zigzag' },
    { key: 'washSpacingMm', label: 'Avstand mellom strøkene (mm)', type: 'range', min: 0.5, max: 15, step: 0.1, default: 3 },
    { key: 'washAngleDeg', label: 'Vinkel (°)', type: 'range', min: -90, max: 90, step: 1, default: 20, showIf: { washStyle: ['zigzag', 'parallel'] } },
    { key: 'angleVariationDeg', label: 'Vinkel varierer per lag (°)', type: 'range', min: 0, max: 90, step: 1, default: 25, showIf: { washStyle: ['zigzag', 'parallel'] } },
    { key: 'outline', label: 'Tegn kanten', type: 'select', options: ['none', 'last', 'all'], labels: { none: 'Nei', last: 'Bare ytterste lag', all: 'Alle lag (myk kant)' }, default: 'none' },
    { key: 'colorMode', label: 'Farger (lag)', type: 'select', options: ['per-blob', 'per-glaze', 'one'], labels: { 'per-blob': 'Hver flekk sin farge', 'per-glaze': 'Hvert malingslag sin farge', one: 'Én farge' }, default: 'per-blob' },
  ],
};

export function generate({ boundsMm: b, params: p, rng, layerCount = 1 }) {
  const lc = Math.max(1, p.layerCount || layerCount || 1);
  const layers = Array.from({ length: lc }, (_, i) => ({ layerIndex: i, name: lc > 1 ? `Farge ${i + 1}` : 'Akvarell', polylines: [] }));
  const n = Math.round(p.blobCount ?? 6);
  const base = (Math.min(b.w, b.h) * (p.blobSizePct ?? 32)) / 100 / 2;
  const blobs = [];
  for (let t = 0; t < n * 80 && blobs.length < n; t++) {
    const r = base * (1 - (p.sizeVariation ?? 0.45) * rng.random());
    const x = b.x + r + rng.random() * Math.max(1, b.w - 2 * r);
    const y = b.y + r + rng.random() * Math.max(1, b.h - 2 * r);
    // Litt overlapp er lov: akvarell blander seg
    if (blobs.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.55)) continue;
    blobs.push({ x, y, r });
  }
  if (p.shape === 'band') {
    blobs.length = 0;
    for (let i = 0; i < n; i++) blobs.push({ x: b.x + b.w / 2, y: b.y + ((i + 0.5) / n) * b.h, r: Math.min(b.w / 2, base * 2), band: b.h / n / 2 });
  }
  const G = Math.max(1, Math.round(p.glazes ?? 3));
  blobs.forEach((bl, bi) => {
    const basePoly = basePolygon(bl, p, rng);
    const coarse = deformPoly(basePoly, Math.max(1, Math.round((p.deformDepth ?? 5) / 2)), (p.deform ?? 0.6) * bl.r * 0.35, rng);
    for (let g = 0; g < G; g++) {
      const shrink = 1 - (p.glazeShrink ?? 0.12) * g;
      const scaled = coarse.map(([x, y]) => [bl.x + (x - bl.x) * shrink, bl.y + (y - bl.y) * shrink]);
      const poly = deformPoly(scaled, Math.max(1, (p.deformDepth ?? 5) - Math.round((p.deformDepth ?? 5) / 2)), (p.deform ?? 0.6) * bl.r * 0.12, rng);
      const li = p.colorMode === 'per-glaze' ? g % lc : p.colorMode === 'one' ? 0 : bi % lc;
      const angle = (((p.washAngleDeg ?? 20) + rng.range(-1, 1) * (p.angleVariationDeg ?? 25)) * Math.PI) / 180;
      const sp = p.washSpacingMm ?? 3;
      let strokes;
      if (p.washStyle === 'zigzag') strokes = boustrophedon(patternFill(poly, 'parallel', sp, angle, rng), sp);
      else strokes = patternFill(poly, p.washStyle || 'parallel', sp, angle, rng);
      layers[li].polylines.push(...strokes);
      if (p.outline === 'all' || (p.outline === 'last' && g === 0)) layers[li].polylines.push([...poly, poly[0]]);
    }
  });
  return layers.filter((l) => l.polylines.length);
}

function basePolygon(bl, p, rng) {
  const pts = [];
  if (p.shape === 'band') {
    const h = bl.band;
    return [[bl.x - bl.r, bl.y - h], [bl.x + bl.r, bl.y - h * 0.8], [bl.x + bl.r, bl.y + h * 0.9], [bl.x - bl.r, bl.y + h]];
  }
  const k = p.shape === 'polygon' ? 5 + Math.floor(rng.random() * 4) : 12;
  const sx = p.shape === 'oval' ? 1.35 : 1, sy = p.shape === 'oval' ? 0.75 : 1;
  const rot = rng.random() * Math.PI;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    const x = Math.cos(a) * bl.r * sx, y = Math.sin(a) * bl.r * sy;
    pts.push([bl.x + x * Math.cos(rot) - y * Math.sin(rot), bl.y + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return pts;
}

// Del hver kant og flytt midtpunktet tilfeldig (gaussisk), med halv styrke for hvert nivå
function deformPoly(poly, depth, amount, rng) {
  let pts = poly;
  let amp = amount;
  for (let d = 0; d < depth; d++) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], c = pts[(i + 1) % pts.length];
      next.push(a);
      const dx = c[0] - a[0], dy = c[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      const m = rng.gaussian(0, amp * Math.min(1, L / (amount * 2 + 1e-6)));
      const t = 0.5 + rng.gaussian(0, 0.12);
      next.push([a[0] + dx * t + (-dy / L) * m, a[1] + dy * t + (dx / L) * m]);
    }
    pts = next;
    amp *= 0.5;
  }
  return pts;
}

// Parallelle strøk koblet sammen frem og tilbake, når neste strøk starter nær forrige slutt
function boustrophedon(lines, sp) {
  if (!lines.length) return lines;
  const out = [];
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    let pl = lines[i];
    if (cur) {
      const end = cur[cur.length - 1];
      const dA = Math.hypot(pl[0][0] - end[0], pl[0][1] - end[1]);
      const dB = Math.hypot(pl[pl.length - 1][0] - end[0], pl[pl.length - 1][1] - end[1]);
      if (dB < dA) {
        pl = pl.slice().reverse();
      }
      if (Math.min(dA, dB) < sp * 2.6) {
        cur = cur.concat(pl);
        continue;
      }
      out.push(cur);
    }
    cur = pl.slice();
  }
  if (cur) out.push(cur);
  return out;
}
