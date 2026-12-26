// core/splitPhoto.js
// «Foto og fantasi på hver sin side»: det tegnede motivet legges over det avleste, og en loddrett linje gjennom
// midten av motivet skiller dem.

import { divide } from './woodFiction.js';

/** Rammen rundt motivet i fotoet (mm). Uten omriss brukes hele fotoet. */
export function subjectBox(part) {
  const pts = part.rims.flat();
  if (!pts.length) return [part.place.x, part.place.y, part.place.x + part.place.w, part.place.y + part.place.h];
  return pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
}

/** Flytter og skalerer linjer fra én ramme til en annen. */
export const fitTo = (from, to) => {
  const kx = (to[2] - to[0]) / Math.max(1e-6, from[2] - from[0]);
  const ky = (to[3] - to[1]) / Math.max(1e-6, from[3] - from[1]);
  return ([x, y]) => [to[0] + (x - from[0]) * kx, to[1] + (y - from[1]) * ky];
};

/** Det som ligger på hver side av x. */
export const sides = (lines, x) => {
  const { yes, no } = divide(lines, (a) => a <= x, 0.6);
  return { left: yes, right: no };
};
