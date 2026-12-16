// core/imageEraser.js
// Viskelær for bildet: en maske (1 = visket bort) i bildets egne piksler. Visket område blir hvitt
// før bildet går til generatorene, så ingen linjer tegnes der. Ren JS, ingen DOM.

import { cropRect, computePlacement } from './imageSampler.js';

export function createMask(width, height) {
  return { width, height, data: new Uint8Array(width * height), count: 0 };
}

/**
 * Maler en «kapsel» (penselstrøk) fra a til b med radius rx/ry i piksler.
 * value 1 = visk bort, 0 = gjenopprett. Returnerer antall endrede piksler.
 */
export function paintSegment(mask, ax, ay, bx, by, rx, ry, value = 1) {
  const { width: W, height: H, data } = mask;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - rx));
  const x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + rx));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by) - ry));
  const y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + ry));
  if (x0 > x1 || y0 > y1) return 0;
  // Regn i et koordinatsystem der penselen er en sirkel med radius 1
  const sx = 1 / Math.max(0.5, rx);
  const sy = 1 / Math.max(0.5, ry);
  const dx = (bx - ax) * sx;
  const dy = (by - ay) * sy;
  const l2 = dx * dx + dy * dy;
  let changed = 0;
  for (let y = y0; y <= y1; y++) {
    const py = (y + 0.5 - ay) * sy;
    for (let x = x0; x <= x1; x++) {
      const px = (x + 0.5 - ax) * sx;
      let t = l2 > 0 ? (px * dx + py * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - dx * t;
      const qy = py - dy * t;
      if (qx * qx + qy * qy <= 1) {
        const i = y * W + x;
        if (data[i] !== value) {
          data[i] = value;
          changed++;
        }
      }
    }
  }
  mask.count += value ? changed : -changed;
  return changed;
}

/** Bildedata med visket område satt til hvitt (ny kopi). */
export function applyMask(pixels, mask) {
  const out = new Uint8ClampedArray(pixels);
  const m = mask.data;
  for (let i = 0; i < m.length; i++) {
    if (m[i]) {
      const k = i * 4;
      out[k] = out[k + 1] = out[k + 2] = 255;
    }
  }
  return out;
}

export function recount(mask) {
  let n = 0;
  for (let i = 0; i < mask.data.length; i++) n += mask.data[i];
  mask.count = n;
  return n;
}

/**
 * Fra mm på arket til piksel i det opprinnelige (ubeskårne) bildet, med samme plassering som
 * bildemotoren bruker (beskjæring, utsnitt, zoom, forskyvning, speiling).
 * Returnerer { x, y, pxPerMmX, pxPerMmY }.
 */
export function mmToImagePx(xMm, yMm, imgW, imgH, boundsMm, settings) {
  const cr = cropRect(imgW, imgH, settings);
  const pl = computePlacement(cr.w, cr.h, boundsMm, settings);
  let u = (xMm - pl.x) / pl.w;
  if (pl.flip) u = 1 - u;
  const v = (yMm - pl.y) / pl.h;
  return { x: cr.x + u * cr.w, y: cr.y + v * cr.h, pxPerMmX: 1 / pl.mmPerPxX, pxPerMmY: 1 / pl.mmPerPxY };
}
