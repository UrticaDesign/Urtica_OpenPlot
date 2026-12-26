// core/light.js
// Lys og skygge: hvor mørk en flate er når lyset kommer fra en bestemt retning, og streker som viser det.
// Brukes av mønstrene som har form i rommet. DOM-fri.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Retningen mot lyset. deg: 0 = rett ovenfra på arket, 90 = fra høyre, 270 = fra venstre.
 * height: 0 = helt lavt, langs arket, 90 = rett mot arket.
 */
export function lightFrom(deg, height) {
  const [a, h] = [(deg * Math.PI) / 180, (height * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(h), -Math.cos(a) * Math.cos(h), Math.sin(h)];
}

/** Hvor mørk flaten er (0 = fullt lys, 1 = helt i skygge). n er retningen flaten vender. */
export function darkness([x, y, z], light, hollow = false) {
  const l = Math.hypot(x, y, z) || 1;
  const lit = (x * light[0] + y * light[1] + z * light[2]) / l;
  const d = 1 - clamp(lit * 0.92 + 0.08, 0, 1);
  return hollow ? clamp(0.45 + d * 0.6, 0, 1) : d;
}

/** Er lys og skygge slått på? */
export const isLit = (p) => !!p.shade && p.shade !== 'none';

/** Feltene for lys og skygge. Nøklene er de samme i alle mønstre, så «☀ Lys» på tegningen virker overalt. */
export function lightFields(when = () => true, { shade = 'none' } = {}) {
  const on = (p) => when(p) && isLit(p);
  return [
    { type: 'heading', label: 'Lys og skygge' },
    { key: 'shade', label: 'Skyggelegging', type: 'select', options: ['none', 'form', 'straight', 'cross', 'dots'], labels: { none: 'Ingen', form: 'Streker som følger formen', straight: 'Rette streker', cross: 'Krysskravering', dots: 'Prikker' }, default: shade, showIf: when, help: 'Der flaten vender bort fra lyset, blir strekene tettere. Trykk «☀ Lys» på tegningen for å dra lyskilden dit du vil.' },
    { key: 'lightDeg', label: 'Lyset kommer fra (°)', type: 'range', min: 0, max: 359, step: 1, default: 315, showIf: on, help: '0 er rett ovenfra på arket, 90 er fra høyre, 180 er nedenfra og 270 er fra venstre.' },
    { key: 'lightHeightDeg', label: 'Høyde på lyset (°)', type: 'range', min: 5, max: 90, step: 1, default: 40, showIf: on, help: 'Lavt lys gir lange, tydelige skygger. 90 er rett mot arket.' },
    { key: 'shadePct', label: 'Styrke på skyggen (%)', type: 'range', min: 10, max: 200, step: 5, default: 100, showIf: on },
    { key: 'shadeSpacingMm', label: 'Tetteste avstand i skyggen (mm)', type: 'range', min: 0.3, max: 4, step: 0.05, default: 0.7, showIf: on },
    { key: 'shadeAngleDeg', label: 'Retning på strekene (°)', type: 'range', min: -90, max: 90, step: 1, default: 30, showIf: (p) => on(p) && p.shade !== 'dots' },
    { key: 'castShadow', label: 'Kastet skygge på arket', type: 'checkbox', default: false, showIf: on },
  ];
}
