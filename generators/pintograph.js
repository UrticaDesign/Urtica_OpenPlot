// generators/pintograph.js
// Pintograf (Kategori 13 #2): to roterende drivskiver med hver sin stive arm som møtes i et ledd.
// Pennens posisjon finnes eksakt med sirkel–sirkel-skjæring i hvert steg; strakte (umulige)
// stillinger hoppes over. Valgfritt roterer papiret sakte under pennen.

import { fitToBounds, splitIntoLayers, trimToCrossings, TAU } from '../core/machine.js';

export const meta = {
  id: 'pintograph',
  name: 'Pintograf',
  category: 'Tegnemaskiner',
  seedless: true, // samme tegning uansett seed
  params: [
    { key: 'wheelDistanceMm', label: 'Avstand mellom skivene (mm)', type: 'range', min: 40, max: 120, step: 1, default: 80 },
    { key: 'radius1Mm', label: 'Radius skive 1 (mm)', type: 'range', min: 5, max: 40, step: 0.5, default: 22 },
    { key: 'radius2Mm', label: 'Radius skive 2 (mm)', type: 'range', min: 5, max: 40, step: 0.5, default: 16 },
    { key: 'speedRatio', diceStep: 0.25, diceOffset: 0.002, diceMin: 1, diceMax: 2.5, label: 'Fartsforhold (skive 2 / skive 1)', type: 'range', min: 0.5, max: 4, step: 0.001, default: 1.502 },
    { key: 'armLength1Mm', label: 'Arm 1 (mm)', type: 'range', min: 40, max: 140, step: 1, default: 95 },
    { key: 'armLength2Mm', label: 'Arm 2 (mm)', type: 'range', min: 40, max: 140, step: 1, default: 90 },
    { key: 'penExtensionMm', label: 'Pennens forlengelse forbi leddet (mm)', type: 'range', min: 0, max: 40, step: 0.5, default: 12 },
    { key: 'paperTurns', diceMax: 1, label: 'Papirets rotasjon (runder)', type: 'range', min: 0, max: 3, step: 0.01, default: 0.5 },
    { key: 'rotations', label: 'Antall runder (skive 1)', type: 'range', min: 10, max: 150, step: 1, default: 70 },
    { key: 'damping', label: 'Demping (skivene krymper)', type: 'range', min: 0, max: 0.01, step: 0.0001, default: 0.002 },
    { key: 'stepsPerRotation', label: 'Punkter per runde', type: 'range', min: 60, max: 720, step: 10, default: 360 },
    { key: 'endsOnLine', label: 'Endene stopper på en linje de krysser', type: 'checkbox', default: true, help: 'Starten og slutten klippes der banen krysser seg selv, så ingen ender henger løst ute i luften.' },
    { key: 'splitTimeToLayers', label: 'Del i pennelag over tid', type: 'range', min: 1, max: 4, step: 1, default: 1 },
  ],
};

export function generate({ boundsMm: b, params: p }) {
  const D = p.wheelDistanceMm;
  const L1 = p.armLength1Mm;
  const L2 = p.armLength2Mm;
  const steps = Math.min(80000, Math.round(p.rotations * p.stepsPerRotation));
  const lines = [];
  let cur = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / p.stepsPerRotation; // runder for skive 1
    const decay = Math.exp(-p.damping * t * 10);
    const a1 = TAU * t;
    const a2 = TAU * t * p.speedRatio;
    const P1 = [-D / 2 + p.radius1Mm * decay * Math.cos(a1), p.radius1Mm * decay * Math.sin(a1)];
    const P2 = [D / 2 + p.radius2Mm * decay * Math.cos(a2), p.radius2Mm * decay * Math.sin(a2)];
    // Leddet: skjæringen mellom sirklene om P1 (radius L1) og P2 (radius L2), den øverste
    const dx = P2[0] - P1[0];
    const dy = P2[1] - P1[1];
    const d = Math.hypot(dx, dy);
    if (d > L1 + L2 || d < Math.abs(L1 - L2) || d === 0) {
      if (cur.length > 1) lines.push(cur);
      cur = [];
      continue;
    }
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const mx = P1[0] + (a * dx) / d;
    const my = P1[1] + (a * dy) / d;
    const J = [mx + (h * dy) / d, my - (h * dx) / d];
    // Pennen sitter på arm 1, forlenget forbi leddet
    const ux = (J[0] - P1[0]) / L1;
    const uy = (J[1] - P1[1]) / L1;
    let x = J[0] + ux * p.penExtensionMm;
    let y = J[1] + uy * p.penExtensionMm;
    if (p.paperTurns) {
      // Papiret roterer om et punkt midt over skivene; pennens spor i papirets koordinater
      const cy = -(L1 + L2) * 0.6;
      const ang = (-TAU * p.paperTurns * i) / steps;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const rx = x;
      const ry = y - cy;
      x = rx * c - ry * s;
      y = rx * s + ry * c;
    }
    cur.push([x, y]);
  }
  if (cur.length > 1) lines.push(cur);
  if (!lines.length) return [];
  const fitted = fitToBounds(p.endsOnLine === false ? lines : lines.map(trimToCrossings), b);
  if (fitted.length === 1) return splitIntoLayers(fitted[0], p.splitTimeToLayers, 'Pintograf');
  return [{ layerIndex: 0, name: 'Pintograf', polylines: fitted }];
}
