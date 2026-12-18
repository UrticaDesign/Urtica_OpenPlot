// generators/harmonograph.js
// Harmonograf (Kategori 13 #1): 2, 3 eller 4 dempede pendler. To sidependler (x og y), en tredje
// pendel som beveger bordet, og valgfritt et roterende bord. Musikalske intervaller med litt
// avstemming gir den langsomme fasevandringen.

import { splitIntoLayers, fitToBounds, trimToCrossings, TAU, DEG } from '../core/machine.js';

const INTERVALS = {
  unison: { freqX1: 2, freqY1: 2, freqX2: 2, freqY2: 2 },
  octave: { freqX1: 2, freqY1: 1, freqX2: 1, freqY2: 2 },
  fifth: { freqX1: 3, freqY1: 2, freqX2: 2, freqY2: 3 },
  fourth: { freqX1: 4, freqY1: 3, freqX2: 3, freqY2: 4 },
  third: { freqX1: 5, freqY1: 4, freqX2: 4, freqY2: 5 },
};

export const meta = {
  id: 'harmonograph',
  name: 'Harmonograf',
  category: 'Tegnemaskiner',
  seedless: true, // samme tegning uansett seed
  presets: INTERVALS,
  params: [
    { key: 'pendulumType', label: 'Pendler', type: 'select', options: ['lateral-2', 'lateral-3', 'rotary-4'], labels: { 'lateral-2': '2 sidependler', 'lateral-3': '3 pendler (bordet svinger)', 'rotary-4': '4 pendler (roterende bord)' }, default: 'lateral-3' },
    { key: 'intervalPreset', label: 'Intervall', type: 'select', options: ['unison', 'octave', 'fifth', 'fourth', 'third', 'custom'], labels: { unison: 'Unison 1:1', octave: 'Oktav 2:1', fifth: 'Kvint 3:2', fourth: 'Kvart 4:3', third: 'Stor ters 5:4', custom: 'Egne frekvenser' }, default: 'fifth', preset: true },
    { key: 'freqX1', diceStep: 1, noRandom: true, label: 'Frekvens x, pendel 1', type: 'range', min: 1, max: 8, step: 0.001, default: 3 },
    { key: 'freqY1', diceStep: 1, noRandom: true, label: 'Frekvens y, pendel 1', type: 'range', min: 1, max: 8, step: 0.001, default: 2 },
    { key: 'freqX2', diceStep: 1, noRandom: true, label: 'Frekvens x, pendel 2', type: 'range', min: 1, max: 8, step: 0.001, default: 2, showIf: { pendulumType: '!lateral-2' } },
    { key: 'freqY2', diceStep: 1, noRandom: true, label: 'Frekvens y, pendel 2', type: 'range', min: 1, max: 8, step: 0.001, default: 3, showIf: { pendulumType: '!lateral-2' } },
    { key: 'detune', diceMin: 0.002, diceMax: 0.01, label: 'Avstemming', type: 'range', min: 0, max: 0.05, step: 0.0005, default: 0.006 },
    { key: 'ampX1', label: 'Utslag x1', type: 'range', min: 0, max: 1, step: 0.01, default: 1 },
    { key: 'ampY1', label: 'Utslag y1', type: 'range', min: 0, max: 1, step: 0.01, default: 1 },
    { key: 'ampX2', label: 'Utslag x2', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { pendulumType: '!lateral-2' } },
    { key: 'ampY2', label: 'Utslag y2', type: 'range', min: 0, max: 1, step: 0.01, default: 0.5, showIf: { pendulumType: '!lateral-2' } },
    { key: 'phaseX1', diceStep: 15, label: 'Fase x1 (°)', type: 'range', min: 0, max: 360, step: 1, default: 0, showIf: { randomPhases: false } },
    { key: 'phaseY1', diceStep: 15, label: 'Fase y1 (°)', type: 'range', min: 0, max: 360, step: 1, default: 90, showIf: { randomPhases: false } },
    { key: 'phaseX2', diceStep: 15, label: 'Fase x2 (°)', type: 'range', min: 0, max: 360, step: 1, default: 45, showIf: { randomPhases: false, pendulumType: '!lateral-2' } },
    { key: 'phaseY2', diceStep: 15, label: 'Fase y2 (°)', type: 'range', min: 0, max: 360, step: 1, default: 0, showIf: { randomPhases: false, pendulumType: '!lateral-2' } },
    { key: 'randomPhases', label: 'Tilfeldige faser (fra seed)', type: 'checkbox', default: false },
    { key: 'rotaryTableSpeed', label: 'Bordets rotasjon (runder)', type: 'range', min: 0, max: 2, step: 0.01, default: 0.3, showIf: { pendulumType: 'rotary-4' } },
    { key: 'damping', diceMin: 0.0025, diceMax: 0.007, label: 'Demping', type: 'range', min: 0.0005, max: 0.02, step: 0.0005, default: 0.004 },
    { key: 'durationSec', diceMin: 130, diceMax: 240, label: 'Varighet (sekunder)', type: 'range', min: 30, max: 300, step: 1, default: 160 },
    { key: 'dt', noRandom: true, label: 'Tidssteg', type: 'range', min: 0.005, max: 0.05, step: 0.001, default: 0.01 },
    { key: 'endsOnLine', label: 'Endene stopper på en linje de krysser', type: 'checkbox', default: true, help: 'Starten og slutten klippes der banen krysser seg selv, så ingen ender henger løst ute i luften.' },
    { key: 'splitTimeToLayers', label: 'Del i pennelag over tid', type: 'range', min: 1, max: 4, step: 1, default: 1 },
  ],
};

export function generate({ boundsMm: b, params: p, rng }) {
  const three = p.pendulumType !== 'lateral-2';
  const rotary = p.pendulumType === 'rotary-4';
  const ph = (deg) => (p.randomPhases ? rng.range(0, TAU) : deg * DEG);
  const [px1, py1, px2, py2] = [ph(p.phaseX1), ph(p.phaseY1), ph(p.phaseX2), ph(p.phaseY2)];
  const d = p.damping;
  const det = 1 + p.detune;
  // Frekvensene er i svingninger per 10 sekunder, slik at varigheten gir passe mange runder
  const w = (f) => (TAU * f) / 10;
  const steps = Math.min(60000, Math.ceil(p.durationSec / p.dt));
  const turns = rotary ? p.rotaryTableSpeed : 0;
  const pl = new Array(steps + 1);
  for (let i = 0; i <= steps; i++) {
    const t = i * p.dt;
    const e = Math.exp(-d * t);
    let x = p.ampX1 * Math.sin(w(p.freqX1) * t + px1) * e;
    let y = p.ampY1 * Math.sin(w(p.freqY1) * det * t + py1) * e;
    if (three) {
      // Den tredje pendelen beveger bordet i begge retninger (litt avstemt den også)
      const e2 = Math.exp(-d * 1.3 * t);
      x += p.ampX2 * Math.sin(w(p.freqX2) * (2 - det) * t + px2) * e2;
      y += p.ampY2 * Math.sin(w(p.freqY2) * t + py2) * e2;
    }
    if (turns) {
      const a = (TAU * turns * t) / p.durationSec;
      const c = Math.cos(a);
      const s = Math.sin(a);
      [x, y] = [x * c - y * s, x * s + y * c];
    }
    pl[i] = [x, y];
  }
  const [fitted] = fitToBounds([p.endsOnLine === false ? pl : trimToCrossings(pl)], b);
  return splitIntoLayers(fitted, p.splitTimeToLayers, 'Pendelbane');
}
