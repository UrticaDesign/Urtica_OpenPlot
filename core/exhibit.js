// core/exhibit.js
// Oppsett for utstilling og vegg: hvor motivet står på arket, og deling i paneler.
// Konvensjonelle valg (optisk midte, passepartout, gyllent snitt) og kreative valg
// (diptyk, triptyk, forskjøvne paneler, rutenett av paneler). Alt kan justeres.

import { append } from './polyline.js';
import { clipToShape } from './shapes.js';

const PHI = (1 + Math.sqrt(5)) / 2;

export const EXHIBIT_LAYOUTS = ['none', 'optical', 'passepartout', 'golden', 'square', 'panels', 'stagger', 'panel-grid'];
export const EXHIBIT_LABELS = {
  none: 'Vanlig (margene bestemmer)',
  optical: 'Optisk midte: litt høyere opp (klassisk for innramming)',
  passepartout: 'Passepartout: brede marger, motivet litt over midten',
  golden: 'Gyllent snitt: motivet står i det gylne snittet',
  square: 'Kvadratisk motiv på arket',
  panels: 'Paneler side om side (diptyk, triptyk …)',
  stagger: 'Forskjøvne paneler (kreativ)',
  'panel-grid': 'Rutenett av paneler (ett motiv delt opp)',
};

/** Nytt tegneområde for oppsettet. b = tegneområdet fra margene. */
export function exhibitBounds(paper, b, g) {
  const L = g.exhibitLayout || 'none';
  const W = paper.widthMm, H = paper.heightMm;
  const ratio = Math.max(1, g.exhibitBottomRatio ?? 1.3); // bunnmarg / toppmarg
  const place = (w, h, cx = null) => {
    const x = cx == null ? (W - w) / 2 : cx - w / 2;
    const free = H - h;
    const top = free / (1 + ratio);
    return { x, y: top, w, h };
  };
  if (L === 'optical') return place(b.w, b.h);
  if (L === 'passepartout') {
    const m = Math.min(W, H) * ((g.exhibitMarginPct ?? 18) / 100);
    return place(W - 2 * m, H - 2 * m - Math.min(W, H) * 0.03);
  }
  if (L === 'golden') {
    const s = (g.exhibitMotifPct ?? 55) / 100;
    const w = W * s, h = Math.min(H * s, w * (H / W));
    // Midten av motivet på gyllen deling av høyden (0,382 ovenfra)
    const cy = H * (1 - 1 / PHI);
    return { x: (W - w) / 2, y: Math.max(0, Math.min(H - h, cy - h / 2)), w, h };
  }
  if (L === 'square') {
    const s = Math.min(b.w, b.h) * ((g.exhibitMotifPct ?? 90) / 100);
    return place(s, s);
  }
  return b;
}

/** Panelene (rektangler) innenfor tegneområdet, eller null. */
export function exhibitPanels(b, g) {
  const L = g.exhibitLayout || 'none';
  if (L !== 'panels' && L !== 'stagger' && L !== 'panel-grid') return null;
  const gap = Math.max(0, g.exhibitPanelGapMm ?? 8);
  const out = [];
  if (L === 'panel-grid') {
    const cols = Math.max(1, Math.round(g.exhibitPanelCols ?? 2));
    const rows = Math.max(1, Math.round(g.exhibitPanelRows ?? 2));
    const w = (b.w - gap * (cols - 1)) / cols, h = (b.h - gap * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: b.x + c * (w + gap), y: b.y + r * (h + gap), w, h, dy: 0 });
    return out;
  }
  const n = Math.max(2, Math.round(g.exhibitPanelCount ?? 3));
  const vertical = (g.exhibitPanelDirection || 'side') === 'stacked';
  const stagger = L === 'stagger' ? g.exhibitStaggerMm ?? 15 : 0;
  // Ved forskyvning blir panelene kortere, så alt får plass på arket
  const span = vertical ? b.h : b.w;
  const size = (span - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const off = stagger ? ((i % 2 === 0 ? -1 : 1) * stagger) / 2 : 0;
    if (vertical) out.push({ x: b.x + Math.abs(stagger) / 2 + off, y: b.y + i * (size + gap), w: b.w - Math.abs(stagger), h: size, dx: 0 });
    else out.push({ x: b.x + i * (size + gap), y: b.y + Math.abs(stagger) / 2 + off, w: size, h: b.h - Math.abs(stagger), dy: 0 });
  }
  return out;
}

/** Klipper lagene til panelene. Tegningen går videre over mellomrommene (som ett bilde delt opp). */
export function applyPanels(layers, panels, withOutline = false) {
  if (!panels) return layers;
  const out = layers.map((l) => {
    const polylines = [];
    for (const p of panels) {
      const ring = [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]];
      append(polylines, clipToShape(l.polylines, [ring], 'inside'));
    }
    return { ...l, polylines };
  });
  if (withOutline && out.length) {
    const lines = panels.map((p) => [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h], [p.x, p.y]]);
    out[0] = { ...out[0], polylines: out[0].polylines.concat(lines) };
  }
  return out;
}
