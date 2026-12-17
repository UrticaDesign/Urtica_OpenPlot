// generators/moire.js
// Moiré og interferens (Kategori 2 #2): to til fire lag med tette linjer, sirkler, stråler, rutenett
// eller bølgelinjer, litt forskjøvet, rotert eller skalert i forhold til hverandre. Hvert lag kan få
// sin egen penn.

import { clipPolyline } from '../core/clipper.js';

export const meta = {
  id: 'moire',
  name: 'Moiré og interferens',
  category: 'Flyt og felter',
  params: [
    { key: 'patternType', label: 'Mønster', type: 'select', options: ['lines', 'circles', 'spiral', 'log-spiral', 'radial', 'grid', 'wave-lines'], labels: { lines: 'Parallelle linjer', circles: 'Konsentriske sirkler', spiral: 'Spiral (jevn avstand)', 'log-spiral': 'Logaritmisk spiral (vokser utover)', radial: 'Stråler', grid: 'Rutenett', 'wave-lines': 'Bølgelinjer' }, default: 'circles' },
    { key: 'spiralArms', label: 'Antall spiralarmer', type: 'range', min: 1, max: 12, step: 1, default: 1, showIf: { patternType: ['spiral', 'log-spiral'] } },
    { key: 'spiralAlternate', label: 'Annethvert lag snurrer motsatt vei', type: 'checkbox', default: true, showIf: { patternType: ['spiral', 'log-spiral'] } },
    { key: 'spiralHoleMm', label: 'Hull i midten av spiralen (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 1, showIf: { patternType: ['spiral', 'log-spiral'] } },
    { key: 'moireLayers', label: 'Antall lag', type: 'range', min: 2, max: 4, step: 1, default: 2 },
    { key: 'lineSpacingMm', label: 'Linjeavstand (mm)', type: 'range', min: 0.5, max: 6, step: 0.05, default: 1.6, showIf: { patternType: '!radial' } },
    { key: 'offsetXMm', label: 'Forskyvning x per lag (mm)', type: 'range', min: -40, max: 40, step: 0.5, default: 9 },
    { key: 'offsetYMm', label: 'Forskyvning y per lag (mm)', type: 'range', min: -40, max: 40, step: 0.5, default: 4 },
    { key: 'angleOffsetDeg', label: 'Rotasjon per lag (°)', type: 'range', min: -45, max: 45, step: 0.25, default: 3 },
    { key: 'scaleStepRatio', label: 'Skalering per lag', type: 'range', min: 0.9, max: 1.1, step: 0.002, default: 1 },
    { key: 'centerXRatio', label: 'Senter vannrett', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'centerYRatio', label: 'Senter loddrett', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5 },
    { key: 'arcStepMm', label: 'Punktavstand (mm)', type: 'range', min: 0.3, max: 3, step: 0.1, default: 1, showIf: { patternType: '!radial' } },
    { key: 'waveAmplitudeMm', label: 'Bølgehøyde (mm)', type: 'range', min: 0, max: 15, step: 0.25, default: 4, showIf: { patternType: 'wave-lines' } },
    { key: 'waveFreq', label: 'Bølgefrekvens', type: 'range', min: 0.01, max: 0.5, step: 0.005, default: 0.06, showIf: { patternType: 'wave-lines' } },
    { key: 'radialSpokes', label: 'Antall stråler', type: 'range', min: 24, max: 720, step: 1, default: 240, showIf: { patternType: 'radial' } },
    { key: 'radialHoleMm', label: 'Hull i midten av strålene (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 3, showIf: { patternType: 'radial' } },
    { key: 'separatePenLayers', label: 'Hvert lag på egen penn', type: 'checkbox', default: true },
  ],
  seedless: true,
};

export function generate({ boundsMm: b, params: p }) {
  const cx = b.x + b.w * p.centerXRatio;
  const cy = b.y + b.h * p.centerYRatio;
  const R = Math.hypot(Math.max(cx - b.x, b.x + b.w - cx), Math.max(cy - b.y, b.y + b.h - cy)) + 60;
  const sp = p.lineSpacingMm;
  const st = p.arcStepMm;
  const base = [];
  if (p.patternType === 'lines' || p.patternType === 'grid' || p.patternType === 'wave-lines') {
    const dirs = p.patternType === 'grid' ? [0, Math.PI / 2] : [0];
    for (const a of dirs) {
      const u = [Math.cos(a), Math.sin(a)];
      const v = [-u[1], u[0]];
      for (let o = -R; o <= R; o += sp) {
        const pl = [];
        for (let s = -R; s <= R; s += st) {
          const w = p.patternType === 'wave-lines' ? p.waveAmplitudeMm * Math.sin(s * p.waveFreq) : 0;
          pl.push([u[0] * s + v[0] * (o + w), u[1] * s + v[1] * (o + w)]);
        }
        base.push(pl);
      }
    }
  } else if (p.patternType === 'spiral' || p.patternType === 'log-spiral') {
    const arms = Math.max(1, Math.round(p.spiralArms ?? 1));
    const hole = Math.max(0.3, p.spiralHoleMm ?? 1);
    for (let a = 0; a < arms; a++) {
      const a0 = (a / arms) * 2 * Math.PI;
      const pl = [];
      if (p.patternType === 'spiral') {
        // r = hull + avstand·armer·θ/2π: nabolinjene ligger «linjeavstand» fra hverandre
        const pitch = sp * arms;
        for (let th = 0, r = hole; r <= R; ) {
          pl.push([r * Math.cos(th + a0), r * Math.sin(th + a0)]);
          th += Math.min(0.3, st / Math.max(r, 0.5));
          r = hole + (pitch * th) / (2 * Math.PI);
        }
      } else {
        // Logaritmisk: avstanden mellom omløpene vokser med radius
        const g = Math.log(1 + (sp * arms) / 40) / (2 * Math.PI);
        // Start der linjene ligger minst 0,4 mm fra hverandre, ellers blir midten en klatt
        const r0 = Math.max(hole, 16 / sp);
        for (let th = 0, r = r0; r <= R; ) {
          pl.push([r * Math.cos(th + a0), r * Math.sin(th + a0)]);
          th += Math.min(0.3, st / Math.max(r, 0.5));
          r = r0 * Math.exp(g * th);
        }
      }
      base.push(pl);
    }
  } else if (p.patternType === 'circles') {
    for (let r = sp; r <= R; r += sp) {
      const n = Math.max(12, Math.ceil((2 * Math.PI * r) / st));
      base.push(Array.from({ length: n + 1 }, (_, k) => [r * Math.cos((k / n) * 2 * Math.PI), r * Math.sin((k / n) * 2 * Math.PI)]));
    }
  } else {
    const n = Math.round(p.radialSpokes);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI;
      const h = Math.max(0.3, p.radialHoleMm ?? 3);
      base.push([[Math.cos(a) * h, Math.sin(a) * h], [Math.cos(a) * R, Math.sin(a) * R]]);
    }
  }
  const layers = [];
  const L = Math.round(p.moireLayers);
  for (let i = 0; i < L; i++) {
    const a = (p.angleOffsetDeg * i * Math.PI) / 180;
    const k = p.scaleStepRatio ** i;
    const ox = cx + p.offsetXMm * (i - (L - 1) / 2);
    const oy = cy + p.offsetYMm * (i - (L - 1) / 2);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pls = [];
    // Speilvendt spiral på annethvert lag gir det sterkeste moiré-mønsteret
    const flip = (p.patternType === 'spiral' || p.patternType === 'log-spiral') && p.spiralAlternate !== false && i % 2 === 1 ? -1 : 1;
    for (const pl of base) for (const q of clipPolyline(pl.map(([x, y0]) => { const y = y0 * flip; return [ox + (x * ca - y * sa) * k, oy + (x * sa + y * ca) * k]; }), b)) pls.push(q);
    layers.push({ layerIndex: p.separatePenLayers ? i : 0, name: p.separatePenLayers ? `Lag ${i + 1}` : 'Moiré', polylines: pls });
  }
  if (!p.separatePenLayers) return [{ layerIndex: 0, name: 'Moiré', polylines: layers.flatMap((l) => l.polylines) }];
  return layers;
}
