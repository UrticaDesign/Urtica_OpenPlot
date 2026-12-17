// generators/guilloche.js
// Guilloché-bånd og rosetter (Kategori 13 #5): flere faseforskjøvede høyfrekvente bølger (sinus
// eller trokoide løkker) viklet langs en sirkel, ellipse eller avrundet rektangel, med valgfri
// modulasjon av båndbredden. Gir vevde moirébånd som på pengesedler og urskiver.

import { TAU, DEG } from '../core/machine.js';

export const meta = {
  id: 'guilloche',
  name: 'Guilloché-bånd og rosetter',
  category: 'Tegnemaskiner',
  seedless: true, // samme tegning uansett seed
  params: [
    { key: 'baseShape', label: 'Grunnform', type: 'select', options: ['circle', 'ellipse', 'rounded-rect'], labels: { circle: 'Sirkel (rosett)', ellipse: 'Ellipse', 'rounded-rect': 'Avrundet rektangel (ramme)' }, default: 'circle' },
    { key: 'waveType', label: 'Bølge', type: 'select', options: ['sine', 'trochoid'], labels: { sine: 'Sinus', trochoid: 'Trokoide (løkker)' }, default: 'trochoid' },
    { key: 'bands', label: 'Antall bånd', type: 'range', min: 1, max: 5, step: 1, default: 3 },
    { key: 'strandCount', label: 'Tråder per bånd', type: 'range', min: 3, max: 24, step: 1, default: 9 },
    { key: 'waveFrequency', label: 'Bølger rundt', type: 'range', min: 10, max: 120, step: 1, default: 48 },
    { key: 'bandWidthMm', label: 'Båndbredde (mm)', type: 'range', min: 5, max: 35, step: 0.5, default: 14 },
    { key: 'phaseShiftDeg', label: 'Faseforskyvning mellom tråder (°)', type: 'range', min: 0, max: 360, step: 1, default: 40 },
    { key: 'envelopeModulation', label: 'Modulasjon av bredden', type: 'range', min: 0, max: 1, step: 0.01, default: 0.35 },
    { key: 'envelopeLobes', label: 'Bølger i modulasjonen', type: 'range', min: 1, max: 24, step: 1, default: 6 },
    { key: 'loopSize', label: 'Løkkestørrelse (trokoide)', type: 'range', min: 0.1, max: 1.5, step: 0.01, default: 0.6, showIf: { waveType: 'trochoid' } },
    { key: 'resolution', label: 'Punkter per tråd', type: 'range', min: 360, max: 3600, step: 10, default: 2400 },
    { key: 'bandsOnLayers', label: 'Hvert bånd på eget pennelag', type: 'checkbox', default: true },
  ],
};

/** Grunnkurve med lik buelengde: gir punkt og normal for u i [0,1). */
function baseCurve(shape, rx, ry) {
  if (shape !== 'rounded-rect') {
    return (u) => {
      const a = u * TAU;
      const x = rx * Math.cos(a);
      const y = ry * Math.sin(a);
      const nx = ry * Math.cos(a);
      const ny = rx * Math.sin(a);
      const L = Math.hypot(nx, ny) || 1;
      return [x, y, nx / L, ny / L];
    };
  }
  const r = Math.min(rx, ry) * 0.45;
  const sx = rx - r;
  const sy = ry - r;
  const segs = [
    ['l', [sx, -ry], [-sx, -ry], [0, -1]],
    ['a', [-sx, -sy], -Math.PI / 2, -Math.PI],
    ['l', [-rx, -sy], [-rx, sy], [-1, 0]],
    ['a', [-sx, sy], -Math.PI, -1.5 * Math.PI],
    ['l', [-sx, ry], [sx, ry], [0, 1]],
    ['a', [sx, sy], Math.PI / 2, 0],
    ['l', [rx, sy], [rx, -sy], [1, 0]],
    ['a', [sx, -sy], 0, -Math.PI / 2],
  ];
  const lens = segs.map((s) => (s[0] === 'l' ? Math.hypot(s[2][0] - s[1][0], s[2][1] - s[1][1]) : (r * Math.PI) / 2));
  const total = lens.reduce((a, c) => a + c, 0);
  return (u) => {
    let d = (((u % 1) + 1) % 1) * total;
    let i = 0;
    while (i < segs.length - 1 && d > lens[i]) d -= lens[i++];
    const s = segs[i];
    const t = d / lens[i];
    if (s[0] === 'l') return [s[1][0] + (s[2][0] - s[1][0]) * t, s[1][1] + (s[2][1] - s[1][1]) * t, s[3][0], s[3][1]];
    const a = s[2] + (s[3] - s[2]) * t;
    return [s[1][0] + r * Math.cos(a), s[1][1] + r * Math.sin(a), Math.cos(a), Math.sin(a)];
  };
}

export function generate({ boundsMm: b, params: p }) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const circle = p.baseShape === 'circle';
  const outerRx = (circle ? Math.min(b.w, b.h) / 2 : b.w / 2) - p.bandWidthMm * 0.75;
  const outerRy = (circle ? Math.min(b.w, b.h) / 2 : b.h / 2) - p.bandWidthMm * 0.75;
  const bands = Math.round(p.bands);
  const strands = Math.round(p.strandCount);
  const n = Math.round(p.resolution);
  const freq = Math.round(p.waveFrequency);
  const layers = [];
  for (let k = 0; k < bands; k++) {
    const shrink = k * p.bandWidthMm * 1.45;
    const rx = outerRx - shrink;
    const ry = outerRy - shrink;
    if (rx < p.bandWidthMm * 0.6 || ry < p.bandWidthMm * 0.6) break;
    const curve = baseCurve(p.baseShape, rx, ry);
    const w = p.bandWidthMm / 2;
    const f = Math.max(6, Math.round(freq * (rx + ry) / (outerRx + outerRy)));
    const polylines = [];
    for (let s = 0; s < strands; s++) {
      const phase = s * p.phaseShiftDeg * DEG + (k % 2) * Math.PI / strands;
      const pl = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const [x, y, nx, ny] = curve(u);
        const env = 1 - p.envelopeModulation * (0.5 + 0.5 * Math.cos(u * TAU * Math.round(p.envelopeLobes)));
        const ph = u * TAU * f + phase;
        let off = Math.sin(ph) * w * env;
        let along = 0;
        if (p.waveType === 'trochoid') along = Math.cos(ph) * w * env * p.loopSize;
        // Tangenten er normalen rotert 90°
        pl.push([cx + x + nx * off - ny * along, cy + y + ny * off + nx * along]);
      }
      polylines.push(pl);
    }
    layers.push({ layerIndex: p.bandsOnLayers ? Math.min(5, k) : 0, name: p.bandsOnLayers ? `Bånd ${k + 1}` : 'Guilloché', polylines });
  }
  return layers;
}
