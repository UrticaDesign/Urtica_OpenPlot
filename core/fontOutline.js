// core/fontOutline.js
// Leser en skriftfil (TTF, OTF eller WOFF) med opentype.js (MIT) og gjør bokstavene om til
// polylinjer i em-enheter, så generatorene kan tegne omriss og fyll av hvilken som helst skrift
// (Urtica 25. des., steg 7). Resultatet er vanlig JSON og kan sendes til arbeidstråden.

import { parse } from '../vendor/opentype.mjs';

/** Tegnene som gjøres klare: vanlig ASCII og de vanligste nordiske og europeiske tegnene. */
export const FONT_CHARSET = (() => {
  let s = '';
  for (let c = 32; c < 127; c++) s += String.fromCharCode(c);
  return s + 'ÆØÅæøåÄÖÜäöüßéèêëáàâíìîóòôúùûñçÉÈÁÀÓÚÑÇ€£§«»–—‘’“”…·°×÷±½¼¾©®™';
})();

/** Flater ut en opentype-sti til lukkede/åpne konturer. Enheter: em, y nedover, grunnlinje 0. */
function pathToContours(path, upm, tol = 0.004) {
  const out = [];
  let cur = null;
  let px = 0, py = 0;
  const P = (x, y) => [x / upm, y / upm]; // getPath gir allerede y nedover
  const steps = (len) => Math.max(2, Math.min(24, Math.ceil(len / (tol * upm * 6))));
  for (const c of path.commands) {
    if (c.type === 'M') {
      if (cur && cur.length > 1) out.push(cur);
      cur = [P(c.x, c.y)];
      px = c.x; py = c.y;
    } else if (c.type === 'L') {
      cur?.push(P(c.x, c.y));
      px = c.x; py = c.y;
    } else if (c.type === 'Q') {
      const n = steps(Math.hypot(c.x - px, c.y - py) + Math.hypot(c.x1 - px, c.y1 - py));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        cur?.push(P(u * u * px + 2 * u * t * c.x1 + t * t * c.x, u * u * py + 2 * u * t * c.y1 + t * t * c.y));
      }
      px = c.x; py = c.y;
    } else if (c.type === 'C') {
      const n = steps(Math.hypot(c.x - px, c.y - py) + Math.hypot(c.x1 - px, c.y1 - py) + Math.hypot(c.x2 - c.x1, c.y2 - c.y1));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        cur?.push(P(u * u * u * px + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x, u * u * u * py + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y));
      }
      px = c.x; py = c.y;
    } else if (c.type === 'Z') {
      if (cur && cur.length > 1) {
        const a = cur[0], z = cur[cur.length - 1];
        if (a[0] !== z[0] || a[1] !== z[1]) cur.push([a[0], a[1]]);
        out.push(cur);
      }
      cur = null;
    }
  }
  if (cur && cur.length > 1) out.push(cur);
  return out.map((pl) => pl.map(([x, y]) => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]));
}

/**
 * Leser skriftfilen. Gir { id, name, kind: 'outline', capHeight, glyphs: { tegn: { adv, contours } }, kern }.
 * WOFF2 støttes ikke av opentype.js: da kommer en tydelig feilmelding.
 */
export function parseFontFile(buffer, filename = 'skrift') {
  const head = new Uint8Array(buffer.slice(0, 4));
  if (head[0] === 0x77 && head[1] === 0x4f && head[2] === 0x46 && head[3] === 0x32) {
    throw new Error('WOFF2 kan ikke leses her. Bruk TTF, OTF eller WOFF (for eksempel fra Google Fonts sin nedlasting).');
  }
  const font = parse(buffer);
  const upm = font.unitsPerEm || 1000;
  const os2 = font.tables.os2 || {};
  const capHeight = (os2.sCapHeight || font.charToGlyph('H')?.getBoundingBox?.().y2 || upm * 0.7) / upm;
  const glyphs = {};
  for (const ch of FONT_CHARSET) {
    const g = font.charToGlyph(ch);
    if (!g || (g.index === 0 && ch !== ' ')) continue;
    glyphs[ch] = { adv: (g.advanceWidth || upm * 0.5) / upm, contours: ch === ' ' ? [] : pathToContours(g.getPath(0, 0, upm), upm) };
  }
  // Kerning for vanlige par (bare når skriften har det)
  const kern = {};
  if (font.kerningPairs || font.tables.gpos) {
    const letters = 'AVTWYPLFKXOCDGQRaeovwyrt.,';
    for (const a of letters) for (const b of letters) {
      const ga = font.charToGlyph(a), gb = font.charToGlyph(b);
      const k = ga && gb ? font.getKerningValue(ga, gb) : 0;
      if (k) kern[a + b] = Math.round((k / upm) * 1000) / 1000;
    }
  }
  const name = font.names?.fullName?.en || font.names?.fontFamily?.en || filename.replace(/\.[^.]+$/, '');
  const license = font.names?.license?.en || font.names?.licenseURL?.en || '';
  return { id: `${name}-${buffer.byteLength}`, name, kind: 'outline', capHeight, glyphs, kern, license: String(license).replace(/[-=_*~]{3,}/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300) };
}
