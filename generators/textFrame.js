// generators/textFrame.js
// Tekst og rammer (Kategori 9 #3): flerlinjet tekst i énstreks plotterskrift, plassert i ni
// posisjoner med rotasjon og valgfri «fet» skrift (ekstra strøk), og rammer – enkel, dobbel,
// hjørnemerker, ornamentkant eller teknisk tegningsramme med soner og tittelfelt.
// Fungerer godt lagt oppå andre motiver med «Legg til lag».

import { textPolylines, textWidth, FONT_STYLES, FONT_STYLE_LABELS } from '../core/strokeFont.js';
import { DEG, TAU } from '../core/machine.js';
import { clipPolyline } from '../core/clipper.js';
import { glyphTextPolylines, glyphTextWidth } from '../core/glyphText.js';
import { fillRings, FILL_PATTERNS, FILL_LABELS } from '../core/fillEngine.js';
import { ownFiller } from '../core/ownFill.js';
import { formatDate } from '../core/i18n.js';

const STYLES = [...FONT_STYLES, 'uploaded', 'hand'];
const STYLE_LABELS = { ...FONT_STYLE_LABELS, uploaded: 'Skrift fra fil (TTF, OTF, WOFF)', hand: 'Egen håndskrift' };
const LETTER_FILLS = ['none', ...FILL_PATTERNS];
const TEMPLATES = ['free', 'letter', 'card', 'envelope'];
const TEMPLATE_LABELS = { free: 'Fri tekst', letter: 'Brev', card: 'Kort (brettes på midten)', envelope: 'Konvolutt' };
const OUTLINE = { fontStyle: 'uploaded' };

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

export const meta = {
  id: 'textFrame',
  name: 'Tekst og rammer',
  category: 'Mønster og ornament',
  seedless: true,
  usesFont: true,
  params: [
    { key: 'template', label: 'Mal', type: 'select', options: TEMPLATES, labels: TEMPLATE_LABELS, default: 'free', onPick: { free: { sizeMm: 14, align: 'center' }, letter: { sizeMm: 4.5, lineSpacing: 1.5, align: 'left', border: 'none', text: 'Kjære {mottaker}!\n\nHer kommer brevteksten. Lange linjer brytes av seg selv.' }, card: { sizeMm: 12, align: 'center', text: 'God jul' }, envelope: { sizeMm: 6, lineSpacing: 1.4, border: 'none', text: 'Navn Navnesen\nGateveien 1\n0000 Sted' } } },
    { key: 'text', label: 'Tekst (flere linjer går fint)', type: 'text', default: 'PENPLOTTER\nSVG-GENERATOR', speech: true, drafts: true },
    { key: 'sender', label: 'Avsender (flettefelt {avsender})', type: 'text', default: '', showIf: { template: ['letter', 'envelope'] }, drafts: true },
    { key: 'recipient', label: 'Mottaker (flettefelt {mottaker})', type: 'text', default: '', showIf: { template: 'letter' }, drafts: true },
    { key: 'signOff', label: 'Hilsen nederst', type: 'text', default: '', showIf: { template: 'letter' } },
    { key: 'stampBox', label: 'Rute for frimerke', type: 'checkbox', default: true, showIf: { template: 'envelope' } },
    { key: 'cardFold', label: 'Brett', type: 'select', options: ['auto', 'vertical', 'horizontal'], labels: { auto: 'Langs den lengste siden', vertical: 'Loddrett (forsiden til høyre)', horizontal: 'Vannrett (forsiden øverst)' }, default: 'auto', showIf: { template: 'card' } },
    { key: 'cardBackText', label: 'Liten tekst på baksiden', type: 'text', default: '', singleLine: true, showIf: { template: 'card' } },
    { key: 'fontStyle', label: 'Skrift', type: 'select', options: STYLES, labels: STYLE_LABELS, default: 'simplex' },
    { key: 'fontOutline', label: 'Kant rundt bokstavene', type: 'checkbox', default: true, showIf: OUTLINE },
    { key: 'fontFill', label: 'Fyll i bokstavene', type: 'select', options: LETTER_FILLS, labels: { none: 'Ingen fyll', ...FILL_LABELS }, default: 'none', showIf: OUTLINE },
    { key: 'fontFillSpacingMm', label: 'Avstand i fyllet (mm)', type: 'range', min: 0.2, max: 5, step: 0.05, default: 0.6, showIf: { fontStyle: 'uploaded', fontFill: '!none' } },
    { key: 'fontFillAngleDeg', label: 'Vinkel på fyllet (°)', type: 'range', min: 0, max: 180, step: 1, default: 45, showIf: { fontStyle: 'uploaded', fontFill: '!none' } },
    { key: 'fontFillInsetMm', label: 'Fyllet trekkes inn fra kanten (mm)', type: 'range', min: 0, max: 2, step: 0.05, default: 0.2, showIf: { fontStyle: 'uploaded', fontFill: '!none' } },
    { key: 'connectLetters', label: 'Sammenhengende skrift (bokstavene i et ord henger sammen)', type: 'checkbox', default: false, showIf: { fontStyle: 'hand' } },
    { key: 'keepCase', label: 'Små bokstaver slik de er skrevet', type: 'checkbox', default: true },
    { key: 'sizeMm', label: 'Tekststørrelse (mm)', type: 'range', min: 2, max: 80, step: 0.5, default: 14 },
    { key: 'lineSpacing', label: 'Linjeavstand', type: 'range', min: 1, max: 3, step: 0.05, default: 1.6 },
    { key: 'letterSpacingMm', label: 'Bokstavavstand (mm)', type: 'range', min: -2, max: 20, step: 0.1, default: 0.5 },
    { key: 'align', label: 'Justering', type: 'select', options: ['left', 'center', 'right'], labels: { left: 'Venstre', center: 'Midtstilt', right: 'Høyre' }, default: 'center' },
    { key: 'position', label: 'Plassering', type: 'select', options: ['center', 'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'], labels: { center: 'Midt på', top: 'Øverst', bottom: 'Nederst', left: 'Venstre', right: 'Høyre', 'top-left': 'Øverst til venstre', 'top-right': 'Øverst til høyre', 'bottom-left': 'Nederst til venstre', 'bottom-right': 'Nederst til høyre' }, default: 'center', showIf: { template: 'free' } },
    { key: 'insetMm', label: 'Avstand fra kanten (mm)', type: 'range', min: 0, max: 60, step: 0.5, default: 10 },
    { key: 'rotationDeg', label: 'Rotasjon (°)', type: 'range', min: -180, max: 180, step: 1, default: 0, showIf: { template: 'free' } },
    { key: 'boldPasses', label: 'Fet skrift (ekstra strøk)', type: 'range', min: 0, max: 4, step: 1, default: 0 },
    { key: 'textBox', label: 'Boks rundt teksten', type: 'checkbox', default: false, showIf: { template: 'free' } },
    { key: 'shrinkToFit', label: 'Krymp teksten så den får plass', type: 'checkbox', default: true },
    { key: 'heading1', label: 'Ramme', type: 'heading' },
    { key: 'border', label: 'Ramme', type: 'select', options: ['none', 'single', 'double', 'corner-ticks', 'ornament', 'technical'], labels: { none: 'Ingen', single: 'Enkel', double: 'Dobbel', 'corner-ticks': 'Hjørnemerker', ornament: 'Ornamentkant (bølge)', technical: 'Teknisk tegning (soner og tittelfelt)' }, default: 'double' },
    { key: 'borderGapMm', label: 'Avstand i dobbel ramme / ornament (mm)', type: 'range', min: 0.5, max: 20, step: 0.1, default: 3, showIf: { border: '!none' } },
    { key: 'titleBlockText', label: 'Tittelfelt (teknisk ramme)', type: 'text', default: 'TITTEL\nTEGNET AV\nMÅLESTOKK 1:1', showIf: { border: 'technical' } },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['single', 'text-frame'], labels: { single: 'Ett lag', 'text-frame': 'Tekst og ramme hver for seg' }, default: 'text-frame' },
  ],
};

/** Bytter flettefelt: {dato}, {år}, {mottaker}, {avsender}, {navn}. */
export function fillVariables(str, p, lang = 'nb', date = new Date()) {
  const first = (t) => String(t ?? '').split(/\r?\n/)[0].trim();
  return String(str ?? '')
    .replace(/\{dato\}|\{date\}|\{datum\}/gi, formatDate(date, 'auto', lang))
    .replace(/\{år\}|\{year\}|\{jahr\}/gi, String(date.getFullYear()))
    .replace(/\{mottaker\}|\{recipient\}|\{mottagare\}|\{empfänger\}|\{navn\}|\{name\}|\{namn\}/gi, first(p.recipient))
    .replace(/\{avsender\}|\{sender\}|\{avsändare\}|\{absender\}/gi, first(p.sender));
}

/** Skriftmotoren for valgt skrift: mål og polylinjer, med omriss (ringer) for skrift fra fil. */
function fontEngine(p, fontData) {
  const style = p.fontStyle || 'simplex';
  const fd = style === 'uploaded' ? fontData?.uploaded : style === 'hand' ? fontData?.hand : null;
  if (fd && fd.glyphs) {
    return {
      outline: fd.kind === 'outline',
      width: (l, size) => glyphTextWidth(l, size, fd, p.letterSpacingMm),
      lines: (l, x, y, size) => glyphTextPolylines(l, x, y, size, fd, { align: p.align, letterSpacing: p.letterSpacingMm, connect: !!p.connectLetters }),
    };
  }
  // Innebygd énstreksskrift (også når skriftfilen eller håndskriften mangler)
  const fo = { keepCase: p.keepCase !== false, style: FONT_STYLES.includes(style) ? style : 'simplex' };
  return {
    outline: false,
    width: (l, size) => textWidth(l, size, fo) + p.letterSpacingMm * Math.max(0, [...l].length - 1),
    lines: (l, x, y, size) => {
      const all = textPolylines(l, x, y, size, { align: p.align, letterSpacing: p.letterSpacingMm, ...fo });
      return { all, letters: [{ pls: all }] };
    },
  };
}

/** Bryter lange linjer ved ordgrenser så de får plass i bredden maxW. */
export function wrapLines(lines, maxW, measure) {
  if (!(maxW > 0)) return lines;
  const out = [];
  for (const line of lines) {
    const words = line.split(/(\s+)/);
    let cur = '';
    for (const w of words) {
      const next = cur + w;
      if (cur.trim() && measure(next.trimEnd()) > maxW) {
        out.push(cur.trimEnd());
        cur = w.trimStart();
      } else cur = next;
    }
    out.push(cur.trimEnd());
  }
  return out;
}

/**
 * Tekstblokk i lokale koordinater (øvre venstre hjørne i 0,0). Gir strek-polylinjer (pls),
 * omriss-ringer per bokstav (rings, bare for skrift fra fil), bredde W og høyde H.
 */
function textBlock(str, size, p, fontData, wrapW = 0, align = p.align) {
  const eng = fontEngine({ ...p, align }, fontData);
  let lines = String(str ?? '').split(/\r?\n/);
  if (wrapW > 0) lines = wrapLines(lines, wrapW, (l) => eng.width(l, size));
  const lh = size * p.lineSpacing;
  const widths = lines.map((l) => eng.width(l, size));
  const W = Math.max(0, wrapW || 0, ...widths);
  const H = size + lh * (lines.length - 1);
  const pls = [];
  const rings = [];
  lines.forEach((l, i) => {
    const x = align === 'center' ? W / 2 : align === 'right' ? W : 0;
    const r = eng.lines(l, x, size + i * lh, size);
    if (eng.outline) {
      for (const lt of r.letters) if (lt.pls.length) rings.push(lt.pls);
    } else pls.push(...r.all);
  });
  if (eng.outline) for (const lt of rings) pls.push(...lt);
  return { pls, rings, W, H, outline: eng.outline, lines: lines.length };
}

export function generate(ctx) {
  const { boundsMm: b, params: p, widthMm, heightMm, fontData, rng, noise, uiLang } = ctx;
  const own = ownFiller(ctx);
  const text = [];
  const frame = [];
  const fill = [];
  const W0 = widthMm || b.x * 2 + b.w;
  const H0 = heightMm || b.y * 2 + b.h;
  const tpl = TEMPLATES.includes(p.template) ? p.template : 'free';
  // Kort: brettes på midten av arket; forsiden får teksten (og rammen)
  const fold = tpl === 'card' ? (p.cardFold === 'vertical' || (p.cardFold !== 'horizontal' && W0 >= H0) ? 'v' : 'h') : null;
  const front = !fold ? b : fold === 'v' ? intersect(b, { x: W0 / 2, y: 0, w: W0 / 2, h: H0 }) : intersect(b, { x: 0, y: 0, w: W0, h: H0 / 2 });
  const back = !fold ? null : fold === 'v' ? intersect(b, { x: 0, y: 0, w: W0 / 2, h: H0 }) : intersect(b, { x: 0, y: H0 / 2, w: W0, h: H0 / 2 });
  const fb = fold ? inset(front, Math.min(8, front.w * 0.06)) : b;

  // --- Ramme ---
  const g = p.borderGapMm;
  let inner = fb; // området teksten plasseres i
  if (p.border === 'single') frame.push(rect(fb.x, fb.y, fb.w, fb.h));
  else if (p.border === 'double') {
    frame.push(rect(fb.x, fb.y, fb.w, fb.h), rect(fb.x + g, fb.y + g, fb.w - 2 * g, fb.h - 2 * g));
    inner = { x: fb.x + g, y: fb.y + g, w: fb.w - 2 * g, h: fb.h - 2 * g };
  } else if (p.border === 'corner-ticks') {
    const t = Math.min(12, fb.w / 4, fb.h / 4);
    const { x, y, w, h } = b;
    frame.push(
      [[x, y + t], [x, y], [x + t, y]],
      [[x + w - t, y], [x + w, y], [x + w, y + t]],
      [[x + w, y + h - t], [x + w, y + h], [x + w - t, y + h]],
      [[x + t, y + h], [x, y + h], [x, y + h - t]],
    );
  } else if (p.border === 'ornament') {
    frame.push(rect(fb.x, fb.y, fb.w, fb.h));
    const i0 = { x: fb.x + g * 2, y: fb.y + g * 2, w: fb.w - 4 * g, h: fb.h - 4 * g };
    frame.push(rect(i0.x, i0.y, i0.w, i0.h));
    // Sammenflettet bølge i båndet mellom rammene, langs hele omkretsen
    const band = { x: fb.x + g, y: fb.y + g, w: fb.w - 2 * g, h: fb.h - 2 * g };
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
    const m = Math.min(10, fb.w * 0.05, fb.h * 0.05);
    const ib = { x: fb.x + m, y: fb.y + m, w: fb.w - 2 * m, h: fb.h - 2 * m };
    frame.push(rect(fb.x, fb.y, fb.w, fb.h), rect(ib.x, ib.y, ib.w, ib.h));
    // Soner: tall bortover, bokstaver nedover
    const cols = Math.max(2, Math.round(ib.w / 50));
    const rows = Math.max(2, Math.round(ib.h / 50));
    const ts = Math.min(3.5, m * 0.45);
    for (let i = 0; i <= cols; i++) {
      const x = ib.x + (i / cols) * ib.w;
      if (i > 0 && i < cols) frame.push([[x, fb.y], [x, ib.y]], [[x, ib.y + ib.h], [x, fb.y + fb.h]]);
      if (i < cols) {
        const cx = ib.x + ((i + 0.5) / cols) * ib.w;
        text.push(...textPolylines(String(i + 1), cx, fb.y + m / 2 + ts / 2, ts, { align: 'center' }));
        text.push(...textPolylines(String(i + 1), cx, fb.y + fb.h - m / 2 + ts / 2, ts, { align: 'center' }));
      }
    }
    for (let j = 0; j <= rows; j++) {
      const y = ib.y + (j / rows) * ib.h;
      if (j > 0 && j < rows) frame.push([[fb.x, y], [ib.x, y]], [[ib.x + ib.w, y], [fb.x + fb.w, y]]);
      if (j < rows) {
        const cy = ib.y + ((j + 0.5) / rows) * ib.h + ts / 2;
        const L = String.fromCharCode(65 + (j % 26));
        text.push(...textPolylines(L, fb.x + m / 2, cy, ts, { align: 'center' }));
        text.push(...textPolylines(L, fb.x + fb.w - m / 2, cy, ts, { align: 'center' }));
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
  const lang = uiLang || 'nb';
  const V = (t) => fillVariables(t, p, lang);
  const outlineOn = p.fontOutline !== false;
  const passes = Math.round(p.boldPasses);
  // Tegner en tekstblokk med transformasjonen place (lokale mm → arket)
  const emit = (blk, place) => {
    const strokes = blk.outline && !outlineOn ? [] : blk.pls;
    for (let k = 0; k <= passes; k++) {
      const a = (k / Math.max(1, passes)) * TAU;
      const ox = k === 0 ? 0 : 0.22 * Math.cos(a);
      const oy = k === 0 ? 0 : 0.22 * Math.sin(a);
      for (const pl of strokes) text.push(pl.map(([x, y]) => place([x + ox, y + oy])));
    }
    if (blk.outline && p.fontFill && p.fontFill !== 'none') {
      const fo = { pattern: p.fontFill, spacingMm: p.fontFillSpacingMm ?? 0.6, angleDeg: p.fontFillAngleDeg ?? 45, insetMm: p.fontFillInsetMm ?? 0.2, dotSizeMm: 0.3 };
      const split = p.layerMode === 'text-frame';
      const o = place([0, 0]), q = place([1, 0]);
      const turned = Math.atan2(q[1] - o[1], q[0] - o[0]); // blokken kan stå på skrå
      for (const rings of blk.rings) own.fill({
        to: fill, layer: split ? 2 : 0, name: split ? 'Fyll i bokstavene' : 'Tekst og ramme', rings: rings.map((r) => r.map(place)), pattern: fo.pattern, spacing: fo.spacingMm, angle: (fo.angleDeg * Math.PI) / 180 + turned, extra: { insetMm: fo.insetMm, dotSizeMm: fo.dotSizeMm },
        draw: () => fillRings(rings, fo, rng, noise).map((pl) => pl.map(place)),
      });
    }
  };
  const at = (x0, y0) => ([x, y]) => [x0 + x, y0 + y];
  const block = (str, size, wrapW = 0, align = p.align) => textBlock(V(str), size, p, fontData, wrapW, align);
  const has = (t) => String(t ?? '').trim().length > 0;

  if (tpl === 'letter') {
    const area = inset(inner, p.insetMm);
    const layout = (size) => {
      const small = size * 0.9;
      const parts = [];
      let y = area.y;
      const date = block('{dato}', small, 0, 'right');
      parts.push([date, area.x + area.w - date.W, y]);
      let top = date.H;
      if (has(p.sender)) {
        const s1 = block(p.sender, small, 0, 'left');
        parts.push([s1, area.x, y]);
        top = Math.max(top, s1.H);
      }
      y += top + size * 2;
      if (has(p.recipient)) {
        const r1 = block(p.recipient, size, 0, 'left');
        parts.push([r1, area.x, y]);
        y += r1.H + size * 2;
      }
      const body = block(p.text, size, area.w, p.align);
      parts.push([body, area.x, y]);
      y += body.H;
      if (has(p.signOff)) {
        y += size * 1.6;
        const so = block(p.signOff, size, 0, 'left');
        parts.push([so, area.x, y]);
        y += so.H;
      }
      return { parts, h: y - area.y };
    };
    let size = p.sizeMm;
    let L = layout(size);
    for (let i = 0; i < 6 && p.shrinkToFit && L.h > area.h; i++) {
      size = Math.max(1, size * Math.max(0.5, Math.min(0.97, Math.sqrt(area.h / L.h))));
      L = layout(size);
    }
    for (const [blk, x, y] of L.parts) emit(blk, at(x, y));
  } else if (tpl === 'envelope') {
    const area = inset(inner, p.insetMm);
    if (p.stampBox) {
      const sw = Math.min(25, area.w * 0.2), sh = Math.min(30, area.h * 0.35);
      frame.push(rect(area.x + area.w - sw, area.y, sw, sh));
    }
    if (has(p.sender)) {
      const sz = Math.min(p.sizeMm * 0.7, area.h * 0.08);
      const s1 = block(p.sender, sz, 0, 'left');
      emit(s1, at(area.x, area.y));
    }
    const box = { x: area.x + area.w * 0.42, y: area.y + area.h * 0.45, w: area.w * 0.58, h: area.h * 0.55 };
    let size = p.sizeMm;
    let r1 = block(p.text, size, 0, 'left');
    if (p.shrinkToFit && (r1.W > box.w || r1.H > box.h)) {
      size = Math.max(1, size * Math.min(box.w / Math.max(1e-6, r1.W), box.h / Math.max(1e-6, r1.H)) * 0.98);
      r1 = block(p.text, size, 0, 'left');
    }
    emit(r1, at(box.x, box.y));
  } else if (tpl === 'card') {
    // Brettemerker ytterst på brettelinjen
    const t = 5;
    if (fold === 'v') frame.push([[W0 / 2, b.y], [W0 / 2, b.y + t]], [[W0 / 2, b.y + b.h - t], [W0 / 2, b.y + b.h]]);
    else frame.push([[b.x, H0 / 2], [b.x + t, H0 / 2]], [[b.x + b.w - t, H0 / 2], [b.x + b.w, H0 / 2]]);
    const area = inset(inner, p.insetMm);
    let size = p.sizeMm;
    let blk = block(p.text, size);
    if (p.shrinkToFit && (blk.W > area.w || blk.H > area.h)) {
      size = Math.max(1, size * Math.min(area.w / Math.max(1e-6, blk.W), area.h / Math.max(1e-6, blk.H)) * 0.98);
      blk = block(p.text, size);
    }
    emit(blk, at(area.x + (area.w - blk.W) / 2, area.y + (area.h - blk.H) / 2));
    if (has(p.cardBackText) && back) {
      const sz = Math.max(2.5, Math.min(5, p.sizeMm * 0.3));
      const bk = block(p.cardBackText, sz, 0, 'center');
      emit(bk, at(back.x + (back.w - bk.W) / 2, back.y + back.h - bk.H - Math.min(10, back.h * 0.08)));
    }
  } else {
    const r = p.rotationDeg * DEG;
    const pad = (sz) => Math.max(1.5, sz * 0.35);
    const boxOf = (blk, sz) => {
      const e = p.textBox ? 2 * pad(sz) : 0;
      return [Math.abs((blk.W + e) * Math.cos(r)) + Math.abs((blk.H + e) * Math.sin(r)), Math.abs((blk.W + e) * Math.sin(r)) + Math.abs((blk.H + e) * Math.cos(r))];
    };
    let size = p.sizeMm;
    let blk = block(p.text, size);
    if (p.shrinkToFit && blk.pls.length) {
      const [bw0, bh0] = boxOf(blk, size);
      const k = Math.min(1, (inner.w - 2 * p.insetMm) / Math.max(1e-6, bw0), (inner.h - 2 * p.insetMm) / Math.max(1e-6, bh0));
      if (k < 1) {
        size = Math.max(1, size * k * 0.98);
        blk = block(p.text, size);
      }
    }
    const { W, H } = blk;
    if (blk.pls.length) {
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
      emit(blk, place);
      if (p.textBox) frame.push(rect(-pd, -pd, W + 2 * pd, H + 2 * pd).map(place));
    }
  }

  const clip = (arr) => arr.flatMap((pl) => clipPolyline(pl, b)).filter((pl) => pl.length > 1);
  if (p.layerMode === 'text-frame')
    return [
      { layerIndex: 0, name: 'Tekst', polylines: clip(text) },
      { layerIndex: 1, name: 'Ramme', polylines: clip(frame) },
      { layerIndex: 2, name: 'Fyll i bokstavene', polylines: clip(fill) },
    ].filter((l) => l.polylines.length).concat(own.guides);
  return [{ layerIndex: 0, name: 'Tekst og ramme', polylines: clip([...text, ...fill, ...frame]) }, ...own.guides];
}

function intersect(a, c) {
  const x = Math.max(a.x, c.x), y = Math.max(a.y, c.y);
  return { x, y, w: Math.max(1, Math.min(a.x + a.w, c.x + c.w) - x), h: Math.max(1, Math.min(a.y + a.h, c.y + c.h) - y) };
}
function inset(r, d) {
  const e = Math.max(0, Math.min(d, r.w / 2 - 1, r.h / 2 - 1));
  return { x: r.x + e, y: r.y + e, w: r.w - 2 * e, h: r.h - 2 * e };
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
