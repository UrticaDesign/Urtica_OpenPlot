// core/pdfExporter.js
// Lager en PDF uten eksterne biblioteker:
//   Side 1: vektortegningen (ekte linjer, ikke raster). A5/A4 i full størrelse, større formater
//           skaleres ned til A4.
//   Side 2+: innstillinger, statistikk og beskrivelse av originalbildet (med miniatyr).
// DOM-fri: bildet sendes inn som JPEG-bytes.

const MM = 72 / 25.4; // punkter per mm
const A4 = { w: 210, h: 297 };

// ---------------------------------------------------------------- tekst
// WinAnsi (CP1252) for standardfonten Helvetica: æ ø å og vanlige tegn
const CP1252_EXTRA = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91,
  0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98,
  0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};

function pdfString(str) {
  let out = '(';
  for (const ch of String(str)) {
    let c = ch.codePointAt(0);
    if (c >= 0x80 && c <= 0x9f) c = 0x3f;
    else if (c > 0xff) c = CP1252_EXTRA[c] ?? 0x3f;
    if (c === 0x28 || c === 0x29 || c === 0x5c) out += '\\' + String.fromCharCode(c);
    else if (c < 0x20) out += ' ';
    else if (c > 0x7e) out += '\\' + c.toString(8).padStart(3, '0');
    else out += String.fromCharCode(c);
  }
  return out + ')';
}

// Omtrentlige Helvetica-bredder (andel av fontstørrelse) for linjebryting
function textWidth(str, size) {
  let w = 0;
  for (const ch of String(str)) {
    if ('il.,:;|!\'`'.includes(ch)) w += 0.25;
    else if ('fjrtI()[] -'.includes(ch)) w += 0.33;
    else if ('mwMWæÆ'.includes(ch)) w += 0.85;
    else if (ch >= 'A' && ch <= 'Z') w += 0.67;
    else w += 0.55;
  }
  return w * size;
}

function wrap(str, size, maxWidthPt) {
  const words = String(str).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? cur + ' ' + word : word;
    if (textWidth(test, size) > maxWidthPt && cur) {
      lines.push(cur);
      cur = word;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

const fmt = (v) => (Math.round(v * 1000) / 1000).toString();

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// ---------------------------------------------------------------- side 1: tegning
function drawingPage(layers, paper, penWidthMm, fullSize = false) {
  const fit = fullSize ? 1 : Math.min(1, A4.w / Math.min(paper.widthMm, paper.heightMm), A4.h / Math.max(paper.widthMm, paper.heightMm));
  const pageW = paper.widthMm * fit;
  const pageH = paper.heightMm * fit;
  const k = fit * MM; // mm -> pt
  const ops = [];
  ops.push('1 J 1 j'); // runde ender og hjørner
  ops.push(`${fmt(Math.max(0.1, penWidthMm * k))} w`);
  for (const layer of layers) {
    const [r, g, b] = hexToRgb(layer.color);
    ops.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} RG`);
    for (const pl of layer.polylines) {
      if (pl.length < 2) continue;
      let s = `${fmt(pl[0][0] * k)} ${fmt((paper.heightMm - pl[0][1]) * k)} m`;
      for (let i = 1; i < pl.length; i++) s += ` ${fmt(pl[i][0] * k)} ${fmt((paper.heightMm - pl[i][1]) * k)} l`;
      ops.push(s + ' S');
    }
  }
  return { widthPt: pageW * MM, heightPt: pageH * MM, content: ops.join('\n'), scale: fit };
}

// ---------------------------------------------------------------- side 2+: tekst
/**
 * sections: Array<{ title, rows?: Array<[label, value]>, text?: string }>
 * image: { jpeg: Uint8Array, width, height } | null  – vises øverst til høyre i bildeseksjonen
 */
function textPages(title, subtitle, sections, image) {
  const W = A4.w * MM;
  const H = A4.h * MM;
  const margin = 18 * MM;
  const pages = [];
  let ops = [];
  let y = H - margin;
  const newPage = () => {
    pages.push(ops);
    ops = [];
    y = H - margin;
  };
  const text = (x, yy, size, str, bold = false, gray = 0) => {
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${fmt(gray)} g ${fmt(x)} ${fmt(yy)} Td ${pdfString(str)} Tj ET`);
  };
  const ensure = (h) => {
    if (y - h < margin) newPage();
  };

  text(margin, y - 16, 16, title, true);
  y -= 24;
  if (subtitle) {
    for (const line of wrap(subtitle, 9.5, W - margin * 2)) {
      text(margin, y - 10, 9.5, line, false, 0.35);
      y -= 12.5;
    }
    y -= 4;
  }

  const labelW = 62 * MM;
  const valueX = margin + labelW;
  const valueMax = W - margin - valueX;
  for (const sec of sections) {
    ensure(40);
    y -= 10;
    text(margin, y - 11, 11, sec.title, true);
    y -= 15;
    ops.push(`0.8 G 0.5 w ${fmt(margin)} ${fmt(y)} m ${fmt(W - margin)} ${fmt(y)} l S`);
    y -= 4;

    let textRight = W - margin;
    if (sec.image && image) {
      // Miniatyr av originalbildet til høyre
      const maxW = 60 * MM;
      const maxH = 60 * MM;
      const s = Math.min(maxW / image.width, maxH / image.height);
      const iw = image.width * s;
      const ih = image.height * s;
      ensure(ih + 8);
      const ix = W - margin - iw;
      const iy = y - ih - 4;
      ops.push(`q ${fmt(iw)} 0 0 ${fmt(ih)} ${fmt(ix)} ${fmt(iy)} cm /Im1 Do Q`);
      ops.push(`0.7 G 0.5 w ${fmt(ix)} ${fmt(iy)} ${fmt(iw)} ${fmt(ih)} re S`);
      textRight = ix - 6 * MM;
      sec._imageBottom = iy - 4;
    }
    if (sec.text) {
      for (const line of wrap(sec.text, 9, textRight - margin)) {
        ensure(12);
        text(margin, y - 10, 9, line, false, 0.15);
        y -= 12;
      }
      y -= 2;
    }
    // Faste linjer i full bredde (f.eks. innstillingskoden), uten ombrekking
    for (const line of sec.lines || []) {
      ensure(13);
      text(margin, y - 11, 10, line, false, 0);
      y -= 13;
    }
    if (sec.lines) y -= 2;
    for (const [label, value] of sec.rows || []) {
      const vmax = Math.min(valueMax, textRight - valueX);
      const lines = wrap(value, 9, vmax);
      ensure(12 * lines.length);
      text(margin, y - 10, 9, label, false, 0.4);
      lines.forEach((ln, i) => text(valueX, y - 10 - i * 11, 9, ln, false, 0.05));
      y -= 11 * lines.length + 1.5;
    }
    if (sec._imageBottom !== undefined && y > sec._imageBottom) y = sec._imageBottom;
  }
  pages.push(ops);
  return pages.map((p) => ({ widthPt: W, heightPt: H, content: p.join('\n') }));
}

// ---------------------------------------------------------------- PDF-fil
class PdfWriter {
  constructor() {
    this.chunks = [];
    this.offsets = [];
    this.length = 0;
    this.enc = new TextEncoder();
  }
  write(data) {
    const bytes = typeof data === 'string' ? latin1(data) : data;
    this.chunks.push(bytes);
    this.length += bytes.length;
  }
  object(id, body) {
    this.offsets[id] = this.length;
    this.write(`${id} 0 obj\n`);
    if (typeof body === 'string') this.write(body);
    else body.forEach((b) => this.write(b));
    this.write('\nendobj\n');
  }
  stream(id, dict, bytes) {
    this.object(id, [`<< ${dict} /Length ${bytes.length} >>\nstream\n`, bytes, '\nendstream']);
  }
  finish(rootId, infoId, count) {
    const xref = this.length;
    let s = `xref\n0 ${count}\n0000000000 65535 f \n`;
    for (let i = 1; i < count; i++) s += `${String(this.offsets[i] || 0).padStart(10, '0')} 00000 n \n`;
    s += `trailer\n<< /Size ${count} /Root ${rootId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    this.write(s);
    const out = new Uint8Array(this.length);
    let o = 0;
    for (const c of this.chunks) {
      out.set(c, o);
      o += c.length;
    }
    return out;
  }
}

function latin1(str) {
  const b = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i) & 0xff;
  return b;
}

/**
 * @param o.layers, o.paper, o.penWidthMm   tegningen
 * @param o.title, o.subtitle, o.sections    tekstsidene
 * @param o.image  { jpeg: Uint8Array, width, height } | null
 * @returns Uint8Array (application/pdf)
 */
export function exportPDF({ layers, paper, penWidthMm = 0.4, title = 'Penplotter', subtitle = '', sections = [], image = null, drawingOnly = false, background = null }) {
  const drawing = drawingPage(layers, paper, penWidthMm, drawingOnly);
  if (background) {
    const [r, g, b] = hexToRgb(background);
    drawing.content = `${fmt(r)} ${fmt(g)} ${fmt(b)} rg 0 0 ${fmt(drawing.widthPt)} ${fmt(drawing.heightPt)} re f\n` + drawing.content;
  }
  const scaleNote = drawing.scale < 0.999 ? ` Tegningen på side 1 er skalert til ${Math.round(drawing.scale * 100)} % for å passe på A4.` : '';
  // Bare tegningen, i full størrelse og uten innstillinger (for utskrift og deling)
  if (drawingOnly) image = null;
  const pages = drawingOnly ? [drawing] : [drawing, ...textPages(title, subtitle + scaleNote, sections, image)];

  const w = new PdfWriter();
  w.write('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  // Objekter: 1 Catalog, 2 Pages, 3 F1, 4 F2, 5 Info, 6 Image (valgfritt), deretter sider
  const imgId = image ? 6 : null;
  let next = image ? 7 : 6;
  const pageIds = [];
  const contentIds = [];
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(next++);
    contentIds.push(next++);
  }
  w.object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  w.object(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  w.object(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  w.object(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  // Info-ordboken bruker PDFDocEncoding: unngå tegn som tolkes annerledes der
  const safeTitle = title.replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
  w.object(5, `<< /Title ${pdfString(safeTitle)} /Producer (penplotter-generator) /Creator (penplotter-generator) >>`);
  if (image) {
    w.stream(imgId, `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, image.jpeg);
  }
  const res = `<< /Font << /F1 3 0 R /F2 4 0 R >>${image ? ` /XObject << /Im1 ${imgId} 0 R >>` : ''} >>`;
  pages.forEach((pg, i) => {
    w.object(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(pg.widthPt)} ${fmt(pg.heightPt)}] /Resources ${res} /Contents ${contentIds[i]} 0 R >>`);
    w.stream(contentIds[i], '', latin1(pg.content));
  });
  return w.finish(1, 5, next);
}

/** Beskrivelse av originalbildet ut fra pikslene: lysstyrke, kontrast, farge/gråtone, toner. */
export function describeImage(img) {
  const { data, width, height } = img;
  const n = width * height;
  let sum = 0;
  let sum2 = 0;
  let sat = 0;
  let dark = 0;
  let light = 0;
  const stride = Math.max(1, Math.floor(n / 200000));
  let count = 0;
  for (let i = 0; i < n; i += stride) {
    const p = i * 4;
    const r = data[p] / 255;
    const g = data[p + 1] / 255;
    const b = data[p + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += l;
    sum2 += l * l;
    sat += Math.max(r, g, b) - Math.min(r, g, b);
    if (l < 0.25) dark++;
    if (l > 0.8) light++;
    count++;
  }
  const mean = sum / count;
  const sd = Math.sqrt(Math.max(0, sum2 / count - mean * mean));
  const colorful = sat / count;
  const desc = [];
  desc.push(colorful < 0.04 ? 'Gråtonebilde' : colorful < 0.15 ? 'Bilde med dempede farger' : 'Fargebilde');
  desc.push(mean < 0.35 ? 'mørkt i helhet' : mean > 0.65 ? 'lyst i helhet' : 'middels lyst');
  desc.push(sd < 0.12 ? 'lav kontrast' : sd > 0.25 ? 'høy kontrast' : 'normal kontrast');
  const orient = width > height * 1.05 ? 'liggende' : height > width * 1.05 ? 'stående' : 'kvadratisk';
  return {
    summary: `${desc.join(', ')}. ${orient[0].toUpperCase() + orient.slice(1)} format, ${width} × ${height} piksler (etter nedskalering for behandling).`,
    meanBrightness: mean,
    contrast: sd,
    darkShare: dark / count,
    lightShare: light / count,
    colorfulness: colorful,
  };
}

/** data:image/jpeg;base64,... -> Uint8Array */
export function dataUrlToBytes(url) {
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
