// core/signature.js
// Signatur i margen (Hershey-aktig plotterskrift): tekst, ev. seed, valgfri skrift, størrelse og plassering.
// DOM-fri; brukes av core/pipeline.js etter klipping, siden signaturen ligger utenfor tegneområdet.

import { textPolylines, textWidth } from './strokeFont.js';

/** Signaturteksten slik den skrives: egen tekst + ev. seed, med {date} og {seed} som flettefelt. */
export function signatureString(globals, seed, date = new Date()) {
  const d = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  let s = String(globals.signatureText ?? '').replace(/\s+/g, ' ').trim();
  s = s.replace(/\{seed\}/gi, String(seed)).replace(/\{dato\}|\{date\}/gi, d).replace(/\{år\}|\{year\}/gi, String(date.getFullYear()));
  if (globals.includeSeedInSignature) s = s ? `${s} · ${seed}` : `Seed ${seed}`;
  return s;
}

/**
 * Polylinjer for signaturen. Ligger midt i bunnmargen når det er plass,
 * ellers like innenfor tegneområdets nederste kant.
 */
export function buildSignature(paper, globals, seed, date) {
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
