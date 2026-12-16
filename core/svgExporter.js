// core/svgExporter.js
// Serialiserer polylinjer direkte til ren SVG i millimeter (1 enhet = 1 mm).
// fill="none", ingen bakgrunn, ingen <clipPath>, Inkscape-lag per pennelag.
// Lagnavn starter med et tall ("1 Kontur") slik at iDraw/AxiDraw-utvidelsen i
// Inkscape kan plotte ett lag om gangen med "Layers"-modus.

const fmt = (v, d) => {
  const s = v.toFixed(d);
  // Fjern overflødige nuller for mindre filer
  return s.indexOf('.') >= 0 ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
};

const escapeXml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function polylineToPathData(pl, decimals = 3) {
  let d = `M${fmt(pl[0][0], decimals)} ${fmt(pl[0][1], decimals)}`;
  for (let i = 1; i < pl.length; i++) d += `L${fmt(pl[i][0], decimals)} ${fmt(pl[i][1], decimals)}`;
  return d;
}

/**
 * @param {object} o
 * @param {Array<{layerIndex:number,color:string,name?:string,polylines:Array<Array<[number,number]>>}>} o.layers
 * @param {{widthMm:number,heightMm:number,format:string,orientation:string}} o.paper
 * @param {number} [o.penWidthMm]
 * @param {object} [o.meta]  Lagres i <metadata> som JSON for å kunne gjenskape verket.
 * @param {number} [o.decimals]
 */
export function exportSVG({ layers, paper, penWidthMm = 0.5, meta = null, decimals = 3, background = null }) {
  const W = paper.widthMm;
  const H = paper.heightMm;
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8" standalone="no"?>');
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
      `xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" ` +
      `xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" ` +
      `width="${fmt(W, 3)}mm" height="${fmt(H, 3)}mm" viewBox="0 0 ${fmt(W, 3)} ${fmt(H, 3)}" version="1.1"` +
      // Mørkt papir vises som sidefarge (CSS/Inkscape), aldri som en figur som ville blitt plottet
      (background ? ` style="background-color:${escapeXml(background)}"` : '') +
      `>`
  );
  lines.push(
    background
      ? `  <sodipodi:namedview inkscape:document-units="mm" units="mm" pagecolor="${escapeXml(background)}" inkscape:pageopacity="1" inkscape:deskcolor="${escapeXml(background)}"/>`
      : `  <sodipodi:namedview inkscape:document-units="mm" units="mm"/>`
  );
  if (meta) {
    lines.push(`  <title>${escapeXml(meta.title || 'penplotter')}</title>`);
    lines.push(`  <metadata><![CDATA[${JSON.stringify(meta).replace(/]]>/g, ']] >')}]]></metadata>`);
  }

  const sorted = layers
    .filter((l) => l.polylines && l.polylines.length)
    .slice()
    .sort((a, b) => a.layerIndex - b.layerIndex);

  for (const layer of sorted) {
    const n = layer.layerIndex + 1;
    const label = `${n} ${layer.name || `Lag ${n}`}`;
    lines.push(
      `  <g id="layer${n}" inkscape:groupmode="layer" inkscape:label="${escapeXml(label)}" ` +
        `fill="none" stroke="${escapeXml(layer.color || '#000000')}" stroke-width="${fmt(penWidthMm, 3)}" ` +
        `stroke-linecap="round" stroke-linejoin="round">`
    );
    for (const pl of layer.polylines) {
      if (pl.length < 2) continue;
      lines.push(`    <path d="${polylineToPathData(pl, decimals)}"/>`);
    }
    lines.push('  </g>');
  }
  lines.push('</svg>');
  return lines.join('\n');
}

/** {generator}_{format}_{orientering}_seed{seed}.{ext} */
export function buildFilename({ generatorId, format, orientation, seed, ext = 'svg', date = null }) {
  // Med dato får hver nedlasting et unikt navn (ÅÅÅÅMMDD-TTMMSS, lokal tid)
  const stamp = date ? `_${timestamp(date)}` : '';
  return `${generatorId}_${format}_${orientation}_seed${seed}${stamp}.${ext}`;
}

export function timestamp(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
