// core/pngDpi.js
// Skriver oppløsningen (pHYs) inn i en PNG. Nettleserens canvas.toBlob utelater den, og da åpnes
// en 300 dpi-fil som 72 eller 96 dpi i Silhouette Studio, Inkscape og trykkprogrammer: feil størrelse.

import { crc32 } from './zip.js';

/** bytes: Uint8Array med en PNG. Gir en ny Uint8Array med pHYs rett etter IHDR (en eldre pHYs tas ut). */
export function setPngDpi(bytes, dpi) {
  const isPng = bytes.length > 33 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!isPng || !(dpi > 0)) return bytes;
  const chunk = new Uint8Array(21);
  const v = new DataView(chunk.buffer);
  const perMetre = Math.round(dpi / 0.0254);
  v.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // «pHYs»
  v.setUint32(8, perMetre);
  v.setUint32(12, perMetre);
  chunk[16] = 1; // enhet: meter
  v.setUint32(17, crc32(chunk.subarray(4, 17)));
  const src = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts = [bytes.subarray(0, 33), chunk];
  for (let p = 33; p + 12 <= bytes.length; ) {
    const len = src.getUint32(p) + 12;
    if (String.fromCharCode(...bytes.subarray(p + 4, p + 8)) !== 'pHYs') parts.push(bytes.subarray(p, p + len));
    p += len;
  }
  const out = new Uint8Array(parts.reduce((s, a) => s + a.length, 0));
  let o = 0;
  for (const a of parts) {
    out.set(a, o);
    o += a.length;
  }
  return out;
}

/** Canvas → PNG-blob med riktig oppløsning. */
export async function canvasToPng(canvas, dpi) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  return blob && new Blob([setPngDpi(new Uint8Array(await blob.arrayBuffer()), dpi)], { type: 'image/png' });
}
