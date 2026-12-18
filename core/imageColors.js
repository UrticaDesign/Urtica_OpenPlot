// core/imageColors.js
// De viktigste fargene i et bilde (k-means i CIELAB), sortert etter hvor mye de dekker.
// Brukes av «Farger fra bildet» i fargehjelpen. DOM-fri.

import { srgbToLab, kmeans } from '../generators/mapFromImage.js';
import { createRng } from './prng.js';
import { rgbToHex, deltaE } from './colorHelp.js';

/**
 * @param {{data: Uint8ClampedArray|number[], width: number, height: number}} img  RGBA-piksler
 * @param {number} k  antall farger
 * @param {{ paperHex?: string, skipPaper?: boolean }} o  papirfargen hoppes over (bakgrunnen)
 * @returns {{hex: string, share: number}[]}
 */
export function imageColors(img, k = 4, { paperHex = '#ffffff', skipPaper = true } = {}) {
  if (!img?.data || !img.width || !img.height) return [];
  const { data, width: W, height: H } = img;
  const total = W * H;
  const step = Math.max(1, Math.floor(Math.sqrt(total / 6000)));
  const samples = [];
  for (let y = 0; y < H; y += step)
    for (let x = 0; x < W; x += step) {
      const i = (y * W + x) * 4;
      if (data[i + 3] !== undefined && data[i + 3] < 128) continue; // gjennomsiktig
      const r = data[i], g = data[i + 1], b = data[i + 2];
      samples.push([...srgbToLab(r, g, b), r, g, b]);
    }
  if (!samples.length) return [];
  const want = Math.max(1, Math.min(12, Math.round(k)));
  // Én ekstra klynge, så bakgrunnen kan tas bort og det fortsatt blir nok farger
  const centers = kmeans(samples, Math.min(samples.length, want + (skipPaper ? 1 : 0)), createRng(7), 16).filter((c) => c.rgb && c.count);
  let list = centers
    .map((c) => ({ hex: rgbToHex(c.rgb.map((v) => Math.round(v))), share: c.count / samples.length }))
    .sort((a, b) => b.share - a.share);
  if (skipPaper && list.length > want) {
    // Fargen som ligner mest på papiret, regnes som bakgrunn
    let bi = 0;
    list.forEach((c, i) => {
      if (deltaE(c.hex, paperHex) < deltaE(list[bi].hex, paperHex)) bi = i;
    });
    if (deltaE(list[bi].hex, paperHex) < 25) list.splice(bi, 1);
  }
  return list.slice(0, want);
}
