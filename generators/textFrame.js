// generators/textFrame.js
// Tekst og rammer (Kategori 9 #3): flerlinjet tekst i énstreks plotterskrift, plassert i ni
// posisjoner med rotasjon og valgfri «fet» skrift (ekstra strøk), og rammer – enkel, dobbel,
// hjørnemerker, ornamentkant eller teknisk tegningsramme med soner og tittelfelt.
// Fungerer godt lagt oppå andre motiver med «Legg til lag».

import { textPolylines, textWidth, FONT_STYLES, FONT_STYLE_LABELS } from '../core/strokeFont.js';
import { DEG, TAU } from '../core/machine.js';
import { clipPolyline } from '../core/clipper.js';

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

export const meta = {
  id: 'textFrame',
  name: 'Tekst og rammer',
  category: 'Mønster og ornament',
  seedless: true,
  params: [
    { key: 'text', label: 'Tekst (flere linjer går fint)', type: 'text', default: 'PENPLOTTER\nSVG-GENERATOR', speech: true },
    { key: 'fontStyle', label: 'Skrift', type: 'select', options: FONT_STYLES, labels: FONT_STYLE_LABELS, default: 'simplex' },
    { key: 'keepCase', label: 'Små bokstaver slik de er skrevet', type: 'checkbox', default: true },
    { key: 'sizeMm', label: 'Tekststørrelse (mm)', type: 'range', min: 2, max: 80, step: 0.5, default: 14 },
    { key: 'lineSpacing', label: 'Linjeavstand', type: 'range', min: 1, max: 3, step: 0.05, default: 1.6 },
    { key: 'letterSpacingMm', label: 'Bokstavavstand (mm)', type: 'range', min: -2, max: 20, step: 0.1, default: 0.5 },
    { key: 'align', label: 'Justering', type: 'select', options: ['left', 'center', 'right'], labels: { left: 'Venstre', center: 'Midtstilt', right: 'Høyre' }, default: 'center' },
    { key: 'position', label: 'Plassering', type: 'select', options: ['center', 'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'], labels: { center: 'Midt på', top: 'Øverst', bottom: 'Nederst', left: 'Venstre', right: 'Høyre', 'top-left': 'Øverst til venstre', 'top-right': 'Øverst til høyre', 'bottom-left': 'Nederst til venstre', 'bottom-right': 'Nederst til høyre' }, default: 'center' },
    { key: 'insetMm', label: 'Avstand fra kanten (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 10 },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
    { key: 'boldPasses', label: 'Fet skrift (ekstra strøk)', type: 'range', min: 0, max: 4, step: 1, default: 0 },
    { key: 'textBox', label: 'Boks rundt teksten', type: 'checkbox', default: false },
    { key: 'shrinkToFit', label: 'Krymp teksten så den får plass', type: 'checkbox', default: true },
    { key: 'heading1', label: 'Ramme', type: 'heading' },
    { key: 'border', label: 'Ramme', type: 'select', options: ['none', 'single', 'double', 'corner-ticks', 'ornament', 'technical'], labels: { none: 'Ingen', single: 'Enkel', double: 'Dobbel', 'corner-ticks': 'Hjørnemerker', ornament: 'Ornamentkant (bølge)', technical: 'Teknisk tegning (soner og tittelfelt)' }, default: 'double' },
    { key: 'borderGapMm', label: 'Avstand i dobbel ramme / ornament (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 3, showIf: { border: '!none' } },
    { key: 'titleBlockText', label: 'Tittelfelt (teknisk ramme)', type: 'text', default: 'TITTEL\nTEGNET AV\nMÅLESTOKK 1:1', showIf: { border: 'technical' } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'text-frame'], labels: { single: 'Ett lag', 'text-frame': 'Tekst og ramme hver for seg' }, default: 'text-frame' },
  ],
};

function textBlock(str, size, p) {
  const lines = String(str ?? '').split(/\r?\n/);
  const lh = size * p.lineSpacing;
  const fo = { keepCase: p.keepCase !== false, style: p.fontStyle || 'simplex' };
  const widths = lines.map((l) => textWidth(l, size, fo) + p.letterSpacingMm * Math.max(0, [...l].length - 1));
  const W = Math.max(0, ...widths);
  const H = size + lh * (lines.length - 1);
  // Lokale koordinater: øvre venstre hjørne i (0,0)
  const pls = [];
  lines.forEach((l, i) => {
    const x = p.align === 'center' ? W / 2 : p.align === 'right' ? W : 0;
    pls.push(...textPolylines(l, x, size + i * lh, size, { align: p.align, letterSpacing: p.letterSpacingMm, ...fo }));
  });
  return { pls, W, H };
}

export function generate({ boundsMm: b, params: p }) {
  const text = [];
  const frame = [];

  // --- Ramme ---
  const g = p.borderGapMm;
  let inner = b; // området teksten plasseres i
  if (p.border === 'single') frame.push(rect(b.x, b.y, b.w, b.h));
  else if (p.border === 'double') {
    frame.push(rect(b.x, b.y, b.w, b.h), rect(b.x + g, b.y + g, b.w - 2 * g, b.h - 2 * g));
    inner = { x: b.x + g, y: b.y + g, w: b.w - 2 * g, h: b.h - 2 * g };
  } else if (p.border === 'corner-ticks') {
    const t = Math.min(12, b.w / 4, b.h / 4);
    const { x, y, w, h } = b;
    frame.push(
      [[x, y + t], [x, y], [x + t, y]],
      [[x + w - t, y], [x + w, y], [x + w, y + t]],
      [[x + w, y + h - t], [x + w, y + h], [x + w - t, y + h]],
      [[x + t, y + h], [x, y + h], [x, y + h - t]],
    );
  } else if (p.border === 'ornament') {
    frame.push(rect(b.x, b.y, b.w, b.h));
    const i0 = { x: b.x + g * 2, y: b.y + g * 2, w: b.w - 4 * g, h: b.h - 4 * g };
    frame.push(rect(i0.x, i0.y, i0.w, i0.h));
    // Sammenflettet bølge i båndet mellom rammene, langs hele omkretsen
    const band = { x: b.x + g, y: b.y + g, w: b.w - 2 * g, h: b.h - 2 * g };
    const per = 2 * (band.w + band.h);
    const waves = Math.max(8, Math.round(per / (g * 3)));
    for (const phase of [0, Math.PI]) {
      const pl = [];
      const N = waves * 24;
      for (let i = 0; i <= N; i++) {
        const s = (i / N) * per;
        const [px, py, nx, ny] = alongRect(band, s);
        const o = g * 0.7 * Math.sin((i / N) * waves * TAU + phase);
        pl.push([px + nx * o, py + ny * o]);
      }
      frame.push(pl);
    }
    inner = i0;
  } else if (p.border === 'technical') {
    const m = Math.min(10, b.w * 0.05, b.h * 0.05);
    const ib = { x: b.x + m, y: b.y + m, w: b.w - 2 * m, h: b.h - 2 * m };
    frame.push(rect(b.x, b.y, b.w, b.h), rect(ib.x, ib.y, ib.w, ib.h));
    // Soner: tall bortover, bokstaver nedover
    const cols = Math.max(2, Math.round(ib.w / 50));
    const rows = Math.max(2, Math.round(ib.h / 50));
    const ts = Math.min(3.5, m * 0.45);
    for (let i = 0; i <= cols; i++) {
      const x = ib.x + (i / cols) * ib.w;
      if (i > 0 && i < cols) frame.push([[x, b.y], [x, ib.y]], [[x, ib.y + ib.h], [x, b.y + b.h]]);
      if (i < cols) {
        const cx = ib.x + ((i + 0.5) / cols) * ib.w;
        text.push(...textPolylines(String(i + 1), cx, b.y + m / 2 + ts / 2, ts, { align: 'center' }));
        text.push(...textPolylines(String(i + 1), cx, b.y + b.h - m / 2 + ts / 2, ts, { align: 'center' }));
      }
    }
    for (let j = 0; j <= rows; j++) {
      const y = ib.y + (j / rows) * ib.h;
      if (j > 0 && j < rows) frame.push([[b.x, y], [ib.x, y]], [[ib.x + ib.w, y], [b.x + b.w, y]]);
      if (j < rows) {
        const cy = ib.y + ((j + 0.5) / rows) * ib.h + ts / 2;
        const L = String.fromCharCode(65 + (j % 26));
        text.push(...textPolylines(L, b.x + m / 2, cy, ts, { align: 'center' }));
        text.push(...textPolylines(L, b.x + b.w - m / 2, cy, ts, { align: 'center' }));
      }
    }
    // Tittelfelt nederst til høyre: én rad per linje
    const rowsT = String(p.titleBlockText ?? '').split(/\r?\n/).filter((s) => s.trim().length);
    if (rowsT.length) {
      const rh = Math.min(10, ib.h * 0.06);
      const tw = Math.min(ib.w * 0.45, 110);
      const th = rh * rowsT.length;
      const tx = ib.x + ib.w - tw;
      const ty = ib.y + ib.h - th;
      frame.push(rect(tx, ty, tw, th));
      rowsT.forEach((r, k) => {
        if (k > 0) frame.push([[tx, ty + k * rh], [tx + tw, ty + k * rh]]);
        const s = Math.min(rh * 0.45, (tw - 4) / Math.max(1, textWidth(r, 1)));
        text.push(...textPolylines(r, tx + 2, ty + k * rh + rh / 2 + s / 2, s));
      });
    }
    inner = ib;
  }

  // --- Tekst ---
  const r = p.rotationDeg * DEG;
  const pad = (sz) => Math.max(1.5, sz * 0.35);
  const boxOf = (blk, sz) => {
    const e = p.textBox ? 2 * pad(sz) : 0;
    return [Math.abs((blk.W + e) * Math.cos(r)) + Math.abs((blk.H + e) * Math.sin(r)), Math.abs((blk.W + e) * Math.sin(r)) + Math.abs((blk.H + e) * Math.cos(r))];
  };
  let size = p.sizeMm;
  let blk = textBlock(p.text, size, p);
  if (p.shrinkToFit && blk.pls.length) {
    const [bw0, bh0] = boxOf(blk, size);
    const k = Math.min(1, (inner.w - 2 * p.insetMm) / Math.max(1e-6, bw0), (inner.h - 2 * p.insetMm) / Math.max(1e-6, bh0));
    if (k < 1) {
      size = Math.max(1, size * k * 0.98);
      blk = textBlock(p.text, size, p);
    }
  }
  const { pls, W, H } = blk;
  if (pls.length) {
    const pd = pad(size);
    const ins = p.insetMm;
    const pos = p.position;
    const ax = pos.includes('left') ? 0 : pos.includes('right') ? 1 : 0.5;
    const ay = pos.includes('top') ? 0 : pos.includes('bottom') ? 1 : 0.5;
    // Størrelsen på den roterte boksen avgjør hvor nær kanten den kan stå
    const [bw, bh] = boxOf(blk, size);
    const cx = inner.x + ins + bw / 2 + ax * (inner.w - 2 * ins - bw);
    const cy = inner.y + ins + bh / 2 + ay * (inner.h - 2 * ins - bh);
    const place = ([x, y]) => {
      const dx = x - W / 2;
      const dy = y - H / 2;
      return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r)];
    };
    const passes = Math.round(p.boldPasses);
    const off = 0.22;
    for (let k = 0; k <= passes; k++) {
      const a = (k / Math.max(1, passes)) * TAU;
      const ox = k === 0 ? 0 : off * Math.cos(a);
      const oy = k === 0 ? 0 : off * Math.sin(a);
      for (const pl of pls) text.push(pl.map(([x, y]) => place([x + ox, y + oy])));
    }
    if (p.textBox) frame.push(rect(-pd, -pd, W + 2 * pd, H + 2 * pd).map(place));
  }

  const clip = (arr) => arr.flatMap((pl) => clipPolyline(pl, b)).filter((pl) => pl.length > 1);
  if (p.layerMode === 'text-frame')
    return [
      { layerIndex: 0, name: 'Tekst', polylines: clip(text) },
      { layerIndex: 1, name: 'Ramme', polylines: clip(frame) },
    ].filter((l) => l.polylines.length);
  return [{ layerIndex: 0, name: 'Tekst og ramme', polylines: clip([...text, ...frame]) }];
}

// Punkt og innovernormal en avstand s langs omkretsen av et rektangel (med klokka fra øvre venstre)
function alongRect(r, s) {
  const { x, y, w, h } = r;
  if (s < w) return [x + s, y, 0, 1];
  s -= w;
  if (s < h) return [x + w, y + s, -1, 0];
  s -= h;
  if (s < w) return [x + w - s, y + h, 0, -1];
  s -= w;
  return [x, y + h - Math.min(h, s), 1, 0];
}
