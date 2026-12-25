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

import { designFileName, versionLabel } from './designVersions.js';
import { plotOrder } from './plotExtras.js';
export function polylineToPathData(pl, decimals = 3) {
  let d = `M${fmt(pl[0][0], decimals)} ${fmt(pl[0][1], decimals)}`;
  for (let i = 1; i < pl.length; i++) d += `L${fmt(pl[i][0], decimals)} ${fmt(pl[i][1], decimals)}`;
  return d;
}

/**
 * Kurver gjennom nodene (Urtica 25. des.: nodetype i SVG-filen, som i Inkscape).
 * 'symmetric': Catmull-Rom, like lange håndtak på begge sider av hver node (Inkscape «z»).
 * 'smooth': håndtakene på linje, lengden følger nabobitene; skarpe hjørner (over 70°) blir hjørnenoder.
 * Gir { d, types } der types er Inkscapes sodipodi:nodetypes.
 */
export function polylineToCurveData(pl, kind = 'smooth', decimals = 3) {
  const n = pl.length;
  if (n < 3) return { d: polylineToPathData(pl, decimals), types: 'c'.repeat(n) };
  const closed = Math.abs(pl[0][0] - pl[n - 1][0]) < 1e-6 && Math.abs(pl[0][1] - pl[n - 1][1]) < 1e-6;
  const P = (i) => {
    if (closed) {
      const m = n - 1;
      return pl[((i % m) + m) % m];
    }
    return pl[Math.max(0, Math.min(n - 1, i))];
  };
  const f = (v) => fmt(v, decimals);
  const corner = (i) => {
    if (kind !== 'smooth' || (!closed && (i === 0 || i === n - 1))) return false;
    const a = P(i - 1), b = P(i), c = P(i + 1);
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    if (lu < 1e-9 || lv < 1e-9) return true;
    return (ux * vx + uy * vy) / (lu * lv) < Math.cos((70 * Math.PI) / 180);
  };
  // Håndtak ut fra node i mot neste (out) og inn fra forrige (in)
  const handle = (i, dir) => {
    const b = P(i);
    if (corner(i)) return b;
    if (!closed && (i === 0 || i === n - 1)) {
      const o = P(i + dir);
      return [b[0] + (o[0] - b[0]) / 3, b[1] + (o[1] - b[1]) / 3];
    }
    const a = P(i - 1), c = P(i + 1);
    let tx = c[0] - a[0], ty = c[1] - a[1];
    if (kind === 'symmetric') return [b[0] + (dir * tx) / 6, b[1] + (dir * ty) / 6];
    const lt = Math.hypot(tx, ty) || 1;
    tx /= lt;
    ty /= lt;
    const o = P(i + dir);
    const len = Math.hypot(o[0] - b[0], o[1] - b[1]) / 3;
    return [b[0] + dir * tx * len, b[1] + dir * ty * len];
  };
  let d = `M${f(pl[0][0])} ${f(pl[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const c1 = handle(i, 1), c2 = handle(i + 1, -1), e = pl[i + 1];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(e[0])} ${f(e[1])}`;
  }
  const t = kind === 'symmetric' ? 'z' : 's';
  let types = '';
  for (let i = 0; i < n; i++) types += !closed && (i === 0 || i === n - 1) ? 'c' : corner(i) ? 'c' : t;
  return { d, types };
}

/**
 * @param {object} o
 * @param {Array<{layerIndex:number,color:string,name?:string,polylines:Array<Array<[number,number]>>}>} o.layers
 * @param {{widthMm:number,heightMm:number,format:string,orientation:string}} o.paper
 * @param {number} [o.penWidthMm]
 * @param {object} [o.meta]  Lagres i <metadata> som JSON for å kunne gjenskape verket.
 * @param {number} [o.decimals]
 */
export function exportSVG({ layers, paper, penWidthMm = 0.5, meta = null, decimals = 3, background = null, nodeType = 'corner' }) {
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
  const sorted = plotOrder(layers);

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
      if (nodeType === 'smooth' || nodeType === 'symmetric') {
        const c = polylineToCurveData(pl, nodeType, decimals);
        lines.push(`    <path d="${c.d}" sodipodi:nodetypes="${c.types}"/>`);
      } else lines.push(`    <path d="${polylineToPathData(pl, decimals)}"/>`);
    }
    lines.push('  </g>');
  }
  lines.push('</svg>');
  return lines.join('\n');
}

// Stående/liggende er tatt ut (Urtica 18. des.): algoritmen står først, {retning} kan fortsatt brukes i egen mal
export const DEFAULT_FILENAME_TEMPLATE = '{algoritme}_{format}_seed{seed}_{dato}_{tid}';

/** Ferdige maler for filnavn. 'custom' = egen mal. */
export const FILENAME_PRESETS = {
  standard: DEFAULT_FILENAME_TEMPLATE,
  short: '{algoritme}_seed{seed}',
  dateFirst: '{dato}_{tid}_{algoritme}_seed{seed}',
  exhibition: '{tittel}_{år}_{algoritme}',
  plotting: '{algoritme}_{format}_{penn}_{papir}_{lag}_seed{seed}',
  setup: '{navn}_{algoritme}_{dato}',
  archive: '{år}/{dato}_{algoritme}_{stil}_{format}_seed{seed}',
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
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s.slice(0, max).replace(/-+$/, '');
}

/**
 * Filnavn fra en mal. Felt: {algoritme} {id} {stil} {format} {retning} {seed} {dato} {tid} {lag} {navn}
 * {tittel} {år} {penn} {papir} {designnavn} {versjon}.
 * Tomme felt fjernes sammen med skilletegnet foran.
 * Uten mal: {id}_{format}_{orientering}_seed{seed}[_ÅÅÅÅMMDD-TTMMSS] (gammelt format).
 */
export function buildFilename({ generatorId, format, orientation, seed, ext = 'svg', date = null, template = null, names = null, style = '', layers = 0, setupName = '', title = '', pen = '', paperType = '', designName = '', version = 0 }) {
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
    designnavn: designFileName(designName),
    versjon: versionLabel(version),
  };
  // Designnavn (Urtica 25. des.): med standardmalen blir filnavnet bare «Navn_v01»; med andre maler
  // står designnavnet i stedet for algoritmen, og versjonen kommer til slutt
  if (fields.designnavn && template && !/\{designnavn\}/.test(template)) {
    if (template === DEFAULT_FILENAME_TEMPLATE) template = '{designnavn}_{versjon}';
    else template = `${template.replace(/\{algoritme\}/g, '{designnavn}')}${/\{versjon\}/.test(template) ? '' : '_{versjon}'}`;
  }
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
