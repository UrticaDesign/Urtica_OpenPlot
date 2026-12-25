// core/glyphText.js
// Tekst med en lastet skrift (omriss fra skriftfil) eller egen håndskrift (strøk tegnet i programmet).
// fontData: { kind: 'outline' | 'strokes', capHeight, glyphs: { tegn: { adv, contours } }, kern? }
// Enheter i fontData: em (outline) eller versalhøyde = 1 (strokes), y nedover, grunnlinje 0. DOM-fri.

const scaleOf = (fontData, sizeMm) => sizeMm / (fontData.kind === 'strokes' ? 1 : fontData.capHeight || 0.7);

function glyphOf(fontData, ch) {
  const g = fontData.glyphs?.[ch];
  if (g) return g;
  // Mangler tegnet: prøv stor/liten bokstav, ellers et mellomrom
  const alt = fontData.glyphs?.[ch.toUpperCase()] || fontData.glyphs?.[ch.toLowerCase()];
  return alt || { adv: fontData.kind === 'strokes' ? 0.6 : 0.5, contours: [] };
}

/** Bredden av en tekstlinje i mm. */
export function glyphTextWidth(str, sizeMm, fontData, letterSpacing = 0) {
  const k = scaleOf(fontData, sizeMm);
  const chars = [...String(str)];
  let w = 0;
  chars.forEach((ch, i) => {
    w += glyphOf(fontData, ch).adv * k;
    if (i < chars.length - 1) w += letterSpacing + (fontData.kern?.[ch + chars[i + 1]] || 0) * k;
  });
  return w;
}

/**
 * Polylinjer for én tekstlinje med grunnlinje y. Gir { letters: [[polylinjer per bokstav]], all }.
 * connect: koble bokstavene i hvert ord til én sammenhengende strek (egen håndskrift).
 */
export function glyphTextPolylines(str, x, y, sizeMm, fontData, { align = 'left', letterSpacing = 0, connect = false } = {}) {
  const k = scaleOf(fontData, sizeMm);
  const w = glyphTextWidth(str, sizeMm, fontData, letterSpacing);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const chars = [...String(str)];
  const letters = [];
  chars.forEach((ch, i) => {
    const g = glyphOf(fontData, ch);
    const pls = g.contours.map((c) => c.map(([gx, gy]) => [cx + gx * k, y + gy * k]));
    letters.push({ ch, pls });
    cx += g.adv * k;
    if (i < chars.length - 1) cx += letterSpacing + (fontData.kern?.[ch + chars[i + 1]] || 0) * k;
  });
  let all = letters.flatMap((l) => l.pls);
  if (connect && fontData.kind === 'strokes') {
    // Sammenhengende skrift: siste strøk i en bokstav kobles til første strøk i neste (innen samme ord)
    all = [];
    let cur = null;
    for (const l of letters) {
      if (l.ch === ' ' || !l.pls.length) {
        if (cur) all.push(cur);
        cur = null;
        continue;
      }
      l.pls.forEach((pl, j) => {
        if (j === 0 && cur) cur = cur.concat(pl);
        else {
          if (cur) all.push(cur);
          cur = pl.slice();
        }
      });
    }
    if (cur) all.push(cur);
  }
  return { letters, all };
}
