// core/signature.js
// Signatur i margen (Hershey-aktig plotterskrift): tekst, ev. seed, valgfri skrift, størrelse og plassering.
// DOM-fri; brukes av core/pipeline.js etter klipping, siden signaturen ligger utenfor tegneområdet.

import { textPolylines, textWidth } from './strokeFont.js';
import { formatDate } from './i18n.js';

/** Signaturteksten slik den skrives: egen tekst + ev. seed, med {date} og {seed} som flettefelt. */
export function signatureString(globals, seed, date = new Date()) {
  // Datoen skrives slik det er vanlig på språket som er valgt, eller i et fast format
  const d = formatDate(date, globals.signatureDateFormat || 'auto', globals.uiLang || 'nb');
  let s = String(globals.signatureText ?? '').replace(/\s+/g, ' ').trim();
  s = s.replace(/\{seed\}/gi, String(seed)).replace(/\{dato\}|\{date\}|\{datum\}/gi, d).replace(/\{år\}|\{year\}|\{jahr\}/gi, String(date.getFullYear()));
  if (globals.includeSeedInSignature) s = s ? `${s} · ${seed}` : `Seed ${seed}`;
  return s;
}

/**
 * Polylinjer for signaturen. Ligger midt i bunnmargen når det er plass,
 * ellers like innenfor tegneområdets nederste kant.
 */
export function buildSignature(paper, globals, seed, date) {
  const lines = globals.signatureSource === 'svg' && globals.signatureSvg?.lines?.length ? svgSignature(paper, globals) : textSignature(paper, globals, seed, date);
  return adjust(lines, globals);
}

// Flytt og roter signaturen med knappene (forskyvning i mm og vinkel rundt midten)
function adjust(lines, g) {
  const dx = g.signatureOffsetXMm ?? 0, dy = g.signatureOffsetYMm ?? 0;
  const a = ((g.signatureAngleDeg ?? 0) * Math.PI) / 180;
  if (!lines.length || (!dx && !dy && !a)) return lines;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pl of lines) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const c = Math.cos(a), s = Math.sin(a);
  return lines.map((pl) => pl.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy]));
}

/** Plassering av en signatur med bredde w og høyde h (samme regler som tekstsignaturen). */
function placeBox(paper, globals, w, h) {
  const b = paper.boundsMm;
  const pos = globals.signaturePosition || 'bottomRight';
  const frameOut = globals.showFrame ? (globals.frameOffsetMm ?? 3) + (globals.frameStyle === 'double' ? globals.frameDoubleGapMm ?? 1.5 : 0) : 0;
  const x = pos === 'bottomLeft' ? b.x - frameOut : pos === 'bottomCenter' ? b.x + b.w / 2 - w / 2 : b.x + b.w + frameOut - w;
  const top = b.y + b.h + frameOut;
  const room = paper.heightMm - top;
  let y;
  if (room >= h + 4) y = Math.min(top + (room - h) / 2, top + 2 + Math.max(0, globals.signatureGapMm ?? 4));
  else y = b.y + b.h - h - 1;
  return { x, y };
}

// Håndskrevet signatur fra en opplastet SVG (lagret normalisert: høyde 1, start i 0,0)
function svgSignature(paper, globals) {
  const src = globals.signatureSvg;
  const h = Math.max(1, globals.signatureSizeMm ?? 4) * 2.2;
  const w = h * (src.aspect || 1);
  const scale = Math.min(1, paper.boundsMm.w / w);
  const { x, y } = placeBox(paper, globals, w * scale, h * scale);
  return src.lines.map((pl) => pl.map(([u, v]) => [x + u * h * scale, y + v * h * scale]));
}

function textSignature(paper, globals, seed, date) {
  const text = signatureString(globals, seed, date);
  if (!text) return [];
  const b = paper.boundsMm;
  const style = globals.signatureFont || 'simplex';
  let size = Math.max(1, globals.signatureSizeMm ?? 4);
  const opts = { keepCase: true, style };
  // Krymp hvis teksten er bredere enn tegneområdet
  const w = textWidth(text, size, opts);
  if (w > b.w) size *= b.w / w;
  const pos = globals.signaturePosition || 'bottomRight';
  const align = pos === 'bottomLeft' ? 'left' : pos === 'bottomCenter' ? 'center' : 'right';
  // Rammen ligger rundt motivet: signaturen må under den, og flukter med rammekanten
  const frameOut = globals.showFrame ? (globals.frameOffsetMm ?? 3) + (globals.frameStyle === 'double' ? globals.frameDoubleGapMm ?? 1.5 : 0) : 0;
  const x = align === 'left' ? b.x - frameOut : align === 'center' ? b.x + b.w / 2 : b.x + b.w + frameOut;
  const top = b.y + b.h + frameOut;
  const room = paper.heightMm - top;
  const descender = size * 0.34;
  const need = size + descender + 4;
  let baseline;
  if (room >= need) {
    // Midt i ledig margin, men aldri mer enn ~12 mm under motivet
    const centered = top + (room - size - descender) / 2 + size;
    baseline = Math.min(centered, top + 2 + size + Math.max(0, globals.signatureGapMm ?? 4));
    baseline = Math.max(baseline, top + 2 + size);
  } else {
    baseline = b.y + b.h - descender - 1;
  }
  return textPolylines(text, x, baseline, size, { align, ...opts, letterSpacing: size * 0.04 });
}

/**
 * Gjør polylinjer fra en SVG om til en lagret signatur: høyde 1, øverste venstre hjørne i 0,0,
 * og færre punkter (Ramer–Douglas–Peucker), så den er liten nok til å lagres i innstillingene.
 */
export function normalizeSignature(polylines, name = 'signatur') {
  const pls = polylines.filter((pl) => pl.length >= 2);
  if (!pls.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pl of pls) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const H = Math.max(1e-6, y1 - y0);
  const lines = pls
    .map((pl) => simplify(pl.map(([x, y]) => [(x - x0) / H, (y - y0) / H]), 0.004))
    .map((pl) => pl.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]));
  return { name, aspect: (x1 - x0) / H, lines };
}

function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay;
    const L = Math.hypot(dx, dy) || 1e-9;
    let best = -1, bd = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L;
      if (d > bd) {
        bd = d;
        best = i;
      }
    }
    if (bd > eps && best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
