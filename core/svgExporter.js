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

  // Rekkefølgen i filen er rekkefølgen plotteren tegner i: plassering av kar først, og med maling
  // lyse farger før mørke
  const light = (c) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(c || '');
    if (!m) return 0;
    const v = parseInt(m[1], 16);
    return 0.2126 * ((v >> 16) & 255) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255);
  };
  const sorted = layers
    .filter((l) => l.polylines && l.polylines.length)
    .slice()
    .sort((a, b) => (b.plotFirst ? 1 : 0) - (a.plotFirst ? 1 : 0) || (a.lightFirst && b.lightFirst ? light(b.color) - light(a.color) : 0) || a.layerIndex - b.layerIndex);

  for (const layer of sorted) {
    const n = layer.layerIndex + 1;
    // AxiDraw-lagkoder (https://wiki.evilmadscientist.com/ALC): «!» først = pause før laget,
    // «+S» rett etter lagnummeret (eller etter «!») = fart når pennen er nede
    const name = layer.name || `Lag ${n}`;
    const sp = layer.speedPct ? `+S${Math.max(1, Math.min(100, layer.speedPct))}` : '';
    const label = layer.pauseBefore ? `!${sp} ${n} ${name}` : `${n}${sp} ${name}`;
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

export const DEFAULT_FILENAME_TEMPLATE = '{algoritme}_{format}-{retning}_seed{seed}_{dato}_{tid}';

/** Ferdige maler for filnavn. 'custom' = egen mal. */
export const FILENAME_PRESETS = {
  standard: DEFAULT_FILENAME_TEMPLATE,
  short: '{algoritme}_seed{seed}',
  dateFirst: '{dato}_{tid}_{algoritme}_seed{seed}',
  exhibition: '{tittel}_{år}_{algoritme}',
  plotting: '{algoritme}_{format}_{penn}_{papir}_{lag}_seed{seed}',
  setup: '{navn}_{algoritme}_{dato}',
  archive: '{år}/{dato}_{algoritme}_{stil}_{format}-{retning}_seed{seed}',
};
export const FILENAME_PRESET_LABELS = {
  standard: 'Standard: algoritme, format, seed, dato og tid',
  short: 'Kort: algoritme og seed',
  dateFirst: 'Dato først (sorteres etter tid)',
  exhibition: 'Utstilling: tittel, år og algoritme',
  plotting: 'Plotting: format, penn, papir og lag',
  setup: 'Lagret oppsett: navn og dato',
  archive: 'Arkiv: år, dato, stil og alt',
  custom: 'Egen mal',
};

/** Gjør en tekst trygg som filnavn: små bokstaver, æøå → ae/o/a, bindestrek mellom ord. */
export function slugify(t, max = 40) {
  const s = String(t ?? '')
    .toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s.slice(0, max).replace(/-+$/, '');
}

/**
 * Filnavn fra en mal. Felt: {algoritme} {id} {stil} {format} {retning} {seed} {dato} {tid} {lag} {navn}.
 * Tomme felt fjernes sammen med skilletegnet foran.
 * Uten mal: {id}_{format}_{orientering}_seed{seed}[_ÅÅÅÅMMDD-TTMMSS] (gammelt format).
 */
export function buildFilename({ generatorId, format, orientation, seed, ext = 'svg', date = null, template = null, names = null, style = '', layers = 0, setupName = '', title = '', pen = '', paperType = '' }) {
  if (!template) {
    // Med dato får hver nedlasting et unikt navn (ÅÅÅÅMMDD-TTMMSS, lokal tid)
    const stamp = date ? `_${timestamp(date)}` : '';
    return `${generatorId}_${format}_${orientation}_seed${seed}${stamp}.${ext}`;
  }
  const d = date || new Date();
  const p = (n) => String(n).padStart(2, '0');
  const list = (names && names.length ? names : [generatorId]).map((n) => slugify(n, 28)).filter(Boolean);
  const algo = list.length > 3 ? `${list.slice(0, 3).join('+')}+${list.length - 3}` : list.join('+');
  const fields = {
    algoritme: algo,
    id: generatorId,
    stil: slugify(style, 24),
    format: String(format ?? ''),
    retning: orientation === 'landscape' ? 'liggende' : 'staende',
    seed: String(seed ?? ''),
    dato: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    tid: `${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`,
    lag: layers > 0 ? `${layers}lag` : '',
    navn: slugify(setupName, 30),
    tittel: slugify(title, 40),
    år: String(d.getFullYear()),
    penn: slugify(pen, 20),
    papir: slugify(paperType, 20),
  };
  let name = String(template)
    .replace(/[\\/:*?"<>|\n\r\t]+/g, '_')
    // Felt som er tomme, tar med seg skilletegnet foran (f.eks. «_{stil}»)
    .replace(/([_\-. ]?)([^{}_\-. ]*)\{([\wæøå]+)\}/g, (m, sep, pre, key) => {
      if (!(key in fields)) return m;
      return fields[key] ? `${sep}${pre}${fields[key]}` : '';
    })
    .replace(/\s+/g, '-')
    .replace(/^[_\-.]+|[_\-.]+$/g, '');
  if (!name) name = `${generatorId}_${fields.dato}_${fields.tid}`;
  return `${name.slice(0, 150)}.${ext}`;
}

export function timestamp(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
