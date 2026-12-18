// generators/cycloidMachine.js
// Tannhjulsmaskin (Kategori 13 #3), som den klassiske «cycloid drawing machine»: et roterende
// tegnebord, et drivhjul med eksentrisk tapp som skyver pennearmen, og et støttepunkt (fast eller
// på et andre tannhjul). Pennens posisjon regnes om til bordets roterende koordinater.

import { fitToBounds, splitIntoLayers, trimToCrossings, TAU } from '../core/machine.js';

export const meta = {
  id: 'cycloidMachine',
  name: 'Tannhjulsmaskin (guilloché)',
  category: 'Tegnemaskiner',
  seedless: true, // samme tegning uansett seed
  params: [
    { key: 'turntableTeeth', label: 'Tenner på tegnebordet', type: 'range', min: 60, max: 150, step: 1, default: 120 },
    { key: 'driveGearTeeth', label: 'Tenner på drivhjulet', type: 'range', min: 18, max: 60, step: 1, default: 47 },
    { key: 'fulcrumMode', label: 'Støttepunkt', type: 'select', options: ['fixed-pivot', 'second-gear'], labels: { 'fixed-pivot': 'Fast dreiepunkt', 'second-gear': 'Andre tannhjul' }, default: 'second-gear' },
    { key: 'secondGearTeeth', label: 'Tenner på andre tannhjul', type: 'range', min: 18, max: 60, step: 1, default: 31, showIf: { fulcrumMode: 'second-gear' } },
    { key: 'penArmLengthMm', label: 'Pennearm (mm)', type: 'range', min: 50, max: 150, step: 1, default: 110 },
    { key: 'eccentricityMm', label: 'Eksentrisitet drivhjul (mm)', type: 'range', min: 5, max: 35, step: 0.5, default: 18 },
    { key: 'eccentricity2Mm', label: 'Eksentrisitet andre hjul (mm)', type: 'range', min: 0, max: 35, step: 0.5, default: 10, showIf: { fulcrumMode: 'second-gear' } },
    { key: 'rotations', label: 'Runder (drivhjul)', type: 'range', min: 10, max: 120, step: 1, default: 60 },
    { key: 'stepsPerRotation', label: 'Punkter per runde', type: 'range', min: 60, max: 360, step: 10, default: 240 },
    { key: 'endsOnLine', label: 'Endene stopper på en linje de krysser', type: 'checkbox', default: true, help: 'Starten og slutten klippes der banen krysser seg selv, så ingen ender henger løst ute i luften.' },
    { key: 'splitTimeToLayers', label: 'Del i pennelag over tid', type: 'range', min: 1, max: 4, step: 1, default: 1 },
  ],
};

export function generate({ boundsMm: b, params: p }) {
  // Bordet (radius 100) i origo; drivhjulet under, støttepunktet over til venstre
  const G1 = [0, -150];
  const G2 = [-70, 120];
  const steps = Math.min(60000, Math.round(p.rotations * p.stepsPerRotation));
  const pl = [];
  for (let i = 0; i <= steps; i++) {
    const phi = (TAU * i) / p.stepsPerRotation; // drivhjulets vinkel
    const table = (phi * p.driveGearTeeth) / p.turntableTeeth; // bordet går saktere
    const E = [G1[0] + p.eccentricityMm * Math.cos(phi), G1[1] + p.eccentricityMm * Math.sin(phi)];
    let F = G2;
    if (p.fulcrumMode === 'second-gear') {
      const phi2 = (phi * p.driveGearTeeth) / p.secondGearTeeth;
      F = [G2[0] + p.eccentricity2Mm * Math.cos(phi2), G2[1] + p.eccentricity2Mm * Math.sin(phi2)];
    }
    // Armen går fra tappen gjennom støttepunktet; pennen sitter penArmLength fra tappen
    const dx = F[0] - E[0];
    const dy = F[1] - E[1];
    const L = Math.hypot(dx, dy) || 1;
    const x = E[0] + (dx / L) * p.penArmLengthMm;
    const y = E[1] + (dy / L) * p.penArmLengthMm;
    // Inn i bordets koordinater (bordet roterer under pennen)
    const c = Math.cos(-table);
    const s = Math.sin(-table);
    pl.push([x * c - y * s, x * s + y * c]);
  }
  const [fitted] = fitToBounds([p.endsOnLine === false ? pl : trimToCrossings(pl)], b);
  return splitIntoLayers(fitted, p.splitTimeToLayers, 'Tannhjulsmaskin');
}
