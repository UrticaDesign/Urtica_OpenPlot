// generators/calendar.js
// Kalender i énstreks-skrift: hele året, én måned, tre måneder, uke, lister og rund kalender, med ukenummer
// (ISO 8601, mandag først) og valgfrie ruter. Månedsnavn på norsk, dansk, engelsk, svensk eller tysk.
// Kalenderen kan ha kant rundt seg, rundt hver måned og rundt et design som er lastet inn (ctx.designData:
// streker fra en SVG-fil, eller et lagret oppsett i JSON som tegnes i feltet).

import { textPolylines, textWidth, textOnArc, FONT_STYLES, FONT_STYLE_LABELS } from '../core/strokeFont.js';
import { borderAround, BORDER_STYLES, BORDER_LABELS } from '../core/borders.js';
import { knockout } from '../core/knockout.js';
import { fitInto } from '../core/placedDesign.js';
import { cornerRect } from '../core/frame.js';
import { clipToShape } from '../core/shapes.js';

const MONTHS = {
  nb: ['Januar', 'Februar', 'Mars', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Desember'],
  da: ['Januar', 'Februar', 'Marts', 'April', 'Maj', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'December'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  sv: ['Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni', 'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
};
const DAYS = { nb: ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø'], da: ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], sv: ['Må', 'Ti', 'On', 'To', 'Fr', 'Lö', 'Sö'], de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] };
const WEEK = { nb: 'Uke', da: 'Uge', en: 'Wk', sv: 'V', de: 'KW' };

const LONG_DAYS = {
  nb: ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'],
  da: ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  sv: ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'],
  de: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
};
const LONG_WEEK = { nb: 'Uke', da: 'Uge', en: 'Week', sv: 'Vecka', de: 'Woche' };

const thisYear = new Date().getFullYear();
const hasDesign = (p) => !!p.artPlace && p.artPlace !== 'none';
const besides = { artPlace: ['top', 'bottom', 'left', 'right', 'center', 'around'] };

export const meta = {
  id: 'calendar',
  name: 'Kalender',
  category: 'Tekst, lyd og verktøy',
  seedless: true,
  usesDesign: true,
  maxLayers: 10,
  params: [
    { key: 'layout', label: 'Oppsett', type: 'select', options: ['year', 'month', 'quarter', 'yearColumns', 'yearRows', 'circle', 'monthList', 'monthStrip', 'week'], labels: { year: 'Hele året (12 måneder)', month: 'Én måned stor', quarter: 'Tre måneder under hverandre', yearColumns: 'Årsplan med tolv kolonner', yearRows: 'Året i tolv rader', circle: 'Rund årskalender', monthList: 'Måned som liste', monthStrip: 'Måned på én rad', week: 'Ukeplan' }, default: 'year' },
    { key: 'year', label: 'År', type: 'range', min: 1900, max: 2200, step: 1, default: thisYear + (new Date().getMonth() >= 9 ? 1 : 0), noRandom: true },
    { key: 'month', label: 'Måned', type: 'select', options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], labels: Object.fromEntries(MONTHS.nb.map((m, i) => [i + 1, m])), default: 1, showIf: { layout: ['month', 'quarter', 'monthList', 'monthStrip'] }, noRandom: true },
    { key: 'week', label: 'Uke', type: 'range', min: 1, max: 53, step: 1, default: 1, showIf: { layout: 'week' }, noRandom: true },
    { key: 'lang', label: 'Språk i kalenderen', type: 'select', options: ['auto', 'nb', 'da', 'en', 'sv', 'de'], labels: { auto: 'Samme som i programmet', nb: 'Norsk', da: 'Dansk', en: 'Engelsk', sv: 'Svensk', de: 'Tysk' }, default: 'auto', noRandom: true },
    { key: 'yearCols', label: 'Måneder bortover', type: 'select', options: ['auto', 2, 3, 4, 6], labels: { auto: 'Automatisk' }, default: 'auto', showIf: (p) => p.layout === 'year' && p.artPlace !== 'center' },
    { key: 'showTitle', label: 'Tittel (år eller måned)', type: 'checkbox', default: true },
    { key: 'titleAlign', label: 'Plassering av tittelen', type: 'select', options: ['left', 'center', 'right'], labels: { left: 'Venstre', center: 'Midtstilt', right: 'Høyre' }, default: 'center', showIf: { showTitle: true } },
    { key: 'weekNumbers', label: 'Ukenummer', type: 'checkbox', default: true, showIf: { layout: ['year', 'month', 'quarter', 'yearColumns', 'circle', 'monthList'] } },
    { key: 'grid', label: 'Ruter og linjer', type: 'select', options: ['none', 'lines', 'boxes', 'rounded', 'circles'], labels: { none: 'Ingen', lines: 'Linjer mellom ukene', boxes: 'Rute rundt hver dag', rounded: 'Avrundet rute rundt hver dag', circles: 'Sirkel rundt hver dag' }, default: 'none', showIf: { layout: ['year', 'month', 'quarter', 'yearRows', 'circle', 'monthStrip'] } },
    { key: 'writeLines', label: 'Linjer å skrive på', type: 'checkbox', default: true, showIf: { layout: ['yearColumns', 'monthList', 'week'] } },
    { key: 'sundayLayer', label: 'Søndager på eget lag (annen farge)', type: 'checkbox', default: true },
    { key: 'textScale', label: 'Tekststørrelse', type: 'range', min: 0.5, max: 1.6, step: 0.05, default: 1 },
    { key: 'fontStyle', label: 'Skrift', type: 'select', options: FONT_STYLES, labels: FONT_STYLE_LABELS, default: 'simplex' },
    { type: 'heading', label: 'Kanter og rammer' },
    { key: 'border', label: 'Kant rundt kalenderen', type: 'select', options: BORDER_STYLES, labels: BORDER_LABELS, default: 'none' },
    { key: 'monthBorder', label: 'Kant rundt hver måned', type: 'select', options: BORDER_STYLES, labels: BORDER_LABELS, default: 'none', showIf: { layout: ['year', 'quarter'] } },
    { key: 'artBorder', label: 'Kant rundt designet', type: 'select', options: BORDER_STYLES, labels: BORDER_LABELS, default: 'none', showIf: { ...besides }, help: 'Når designet ligger rundt kalenderen, går kanten mellom designet og kalenderen. I en rund kalender blir kanten en sirkel.' },
    { key: 'borderSizeMm', label: 'Størrelse på kanten (mm)', type: 'range', min: 1, max: 25, step: 0.5, default: 6, showIf: anyBorder },
    { key: 'borderPadMm', label: 'Luft innenfor kanten (mm)', type: 'range', min: 0, max: 25, step: 0.5, default: 4, showIf: anyBorder },
    { key: 'borderLines', label: 'Antall parallelle linjer', type: 'range', min: 1, max: 6, step: 1, default: 1, showIf: anyBorder },
    { type: 'heading', label: 'Design i kalenderen' },
    { key: 'artPlace', label: 'Plass til et design', type: 'select', options: ['none', 'top', 'bottom', 'left', 'right', 'center', 'around', 'behind'], labels: { none: 'Ingen', top: 'Over kalenderen', bottom: 'Under kalenderen', left: 'Til venstre', right: 'Til høyre', center: 'Midt i (hele året og rund kalender)', around: 'Rundt kalenderen', behind: 'Bak kalenderen' }, default: 'none', noRandom: true, help: 'Last inn designet i seksjonen «Design i kalenderen» i panelet. Uten fil står feltet tomt, så det kan tegnes i for hånd.' },
    { key: 'artSharePct', label: 'Hvor mye plass designet får (%)', type: 'range', min: 10, max: 85, step: 1, default: 45, showIf: { ...besides }, noRandom: true },
    { key: 'artGapMm', label: 'Avstand mellom design og kalender (mm)', type: 'range', min: 0, max: 30, step: 0.5, default: 6, showIf: { ...besides }, noRandom: true },
    { key: 'artClearMm', label: 'Luft rundt teksten (mm)', type: 'range', min: 0, max: 8, step: 0.1, default: 2, showIf: { artPlace: 'behind' }, noRandom: true, help: 'Strekene i designet stopper så langt fra tall og bokstaver.' },
    { key: 'artRecompute', label: 'Design fra en JSON-fil', type: 'select', options: ['fit', 'saved'], labels: { fit: 'Tegnes på nytt så det fyller feltet', saved: 'Slik det er lagret (skaleres)' }, default: 'fit', showIf: hasDesign, noRandom: true, help: 'Tegnet på nytt får designet samme avstand mellom strekene som på et helt ark. Skalert blir det en liten kopi, og strekene kommer tettere.' },
    { key: 'artFit', label: 'Tilpasning til feltet', type: 'select', options: ['contain', 'cover'], labels: { contain: 'Vis hele designet', cover: 'Fyll feltet (kantene kuttes)' }, default: 'contain', showIf: hasDesign, noRandom: true, help: 'Gjelder SVG-filer og design som skaleres.' },
    { key: 'artRotateDeg', label: 'Snu designet (°)', type: 'select', options: [0, 90, 180, 270], default: 0, showIf: hasDesign, noRandom: true },
    { key: 'artLayers', label: 'Lag i designet', type: 'select', options: ['file', 'single'], labels: { file: 'Lag og farger fra filen (opptil 6)', single: 'Alt på ett lag' }, default: 'file', showIf: hasDesign, noRandom: true },
  ],
};

function anyBorder(p) {
  return [p.border, ['year', 'quarter'].includes(p.layout) && p.monthBorder, besides.artPlace.includes(p.artPlace) && p.artBorder].some((v) => v && v !== 'none');
}

const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const weekday = (y, m, d) => (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7; // 0 = mandag
function isoWeek(y, m, d) {
  const t = new Date(Date.UTC(y, m, d));
  t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
  const w1 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t - w1) / 864e5 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7);
}

/** Legger tekst på laget og husker hvor den står, så et design bak kan holde avstand. */
function put(out, target, pls) {
  if (!pls.length) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pl of pls) for (const [x, y] of pl) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  out.taken.push({ x0, y0, x1, y1 });
  target.push(...pls);
}
const alignX = (box, align) => (align === 'left' ? box.x : align === 'right' ? box.x + box.w : box.x + box.w / 2);
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const ring = (cx, cy, r, n = Math.max(24, Math.min(180, Math.ceil(r * 3)))) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.sin((i / n) * Math.PI * 2), cy - r * Math.cos((i / n) * Math.PI * 2)]);
const inset = (r, d) => { const e = Math.min(d, r.w / 2 - 1, r.h / 2 - 1); return { x: r.x + e, y: r.y + e, w: r.w - 2 * e, h: r.h - 2 * e }; };

/** Ruten rundt én dag: skarp, avrundet eller en sirkel rundt tallet (som står rundt 0,7 av høyden ned). */
function dayBox(out, x, y, w, h, kind, ts) {
  if (kind === 'boxes') out.grid.push(rect(x, y, w, h));
  else if (kind === 'rounded') {
    const g = Math.min(w, h) * 0.05;
    out.grid.push(cornerRect(x + g, y + g, x + w - g, y + h - g, 'rounded', Math.min(w, h) * 0.25));
  } else if (kind === 'circles') out.grid.push(ring(x + w / 2, y + h * 0.7 - ts / 2, Math.min(w * 0.48, h * 0.48, ts * 1.15)));
}

/** Én måned i boksen (x, y, w, h). Legger tekst i out.text, søndager i out.sun og ruter i out.grid. */
function drawMonth(out, y, m, box, p, withTitle, big) {
  const lang = p.lang;
  const style = p.fontStyle || 'simplex';
  const wk = p.weekNumbers !== false;
  const cols = 7 + (wk ? 1 : 0);
  const titleH = withTitle ? box.h * (big ? 0.12 : 0.16) : 0;
  const rowsN = 7; // ukedager + opptil 6 uker
  const cw = box.w / cols, rh = (box.h - titleH) / rowsN;
  const ts = Math.max(1.2, Math.min(cw * 0.42, rh * 0.5) * (p.textScale ?? 1));
  const T = (s, x, yy, size, opt = {}, target = out.text) => put(out, target, textPolylines(s, x, yy, size, { align: 'center', style, keepCase: true, ...opt }));
  if (withTitle) {
    const name = MONTHS[lang][m];
    const size = Math.min(titleH * 0.6, (box.w / Math.max(4, textWidth(name, 1, { keepCase: true }))) * 0.8) * (p.textScale ?? 1);
    const align = big ? p.titleAlign || 'center' : 'center';
    const text = big ? `${name} ${y}` : name;
    T(text, alignX(box, align), box.y + titleH * 0.75, Math.min(Math.max(1.5, size), box.w / textWidth(text, 1, { keepCase: true, style })), { align });
  }
  const top = box.y + titleH;
  const x0 = box.x + (wk ? cw : 0);
  // Ukedager
  DAYS[lang].forEach((d, i) => T(d, x0 + (i + 0.5) * cw, top + rh * 0.7, ts * 0.85, {}, i === 6 && p.sundayLayer !== false ? out.sun : out.text));
  if (wk) T(WEEK[lang], box.x + cw / 2, top + rh * 0.7, ts * 0.6);
  const first = weekday(y, m, 1);
  const n = daysIn(y, m);
  let row = 0;
  for (let d = 1; d <= n; d++) {
    const col = (first + d - 1) % 7;
    row = Math.floor((first + d - 1) / 7);
    const cx = x0 + (col + 0.5) * cw, cy = top + rh * (row + 1);
    if (col === 0 || d === 1) wk && T(String(isoWeek(y, m, d)), box.x + cw / 2, cy + rh * 0.65, ts * 0.6);
    const yb = p.grid === 'boxes' ? cy + rh * 0.45 : cy + rh * 0.7;
    T(String(d), p.grid === 'boxes' ? x0 + col * cw + cw * 0.1 + textWidth(String(d), ts * 0.8) / 2 : cx, yb, p.grid === 'boxes' ? ts * 0.8 : ts, {}, col === 6 && p.sundayLayer !== false ? out.sun : out.text);
    dayBox(out, x0 + col * cw, cy, cw, rh, p.grid, ts);
  }
  if (p.grid === 'lines') {
    for (let r = 0; r <= row + 1; r++) {
      const yy = top + rh * (r + 1);
      out.grid.push([[x0, yy], [x0 + 7 * cw, yy]]);
    }
  }
}

/** Skriver tittelen øverst og gir tilbake plassen under den. */
function withTitle(out, text, box, p) {
  if (p.showTitle === false) return box;
  const h = Math.min(box.h * 0.12, 22);
  const align = p.titleAlign || 'center';
  const style = p.fontStyle || 'simplex';
  const fit = (box.w * 0.96) / Math.max(1, textWidth(text, 1, { keepCase: true, style }));
  const size = Math.min(h * 0.6 * (p.textScale ?? 1), h * 0.8, fit);
  put(out, out.text, textPolylines(text, alignX(box, align), box.y + h * 0.65, size, { align, style, keepCase: true }));
  return { x: box.x, y: box.y + h, w: box.w, h: box.h - h };
}

/** En skrivefunksjon med skriften som er valgt. Teksten krympes når den er bredere enn maxW. */
function writer(out, p) {
  const style = p.fontStyle || 'simplex';
  return (s, x, y, size, { align = 'center', sunday = false, maxW = Infinity } = {}) => {
    const w = textWidth(s, size, { keepCase: true, style });
    const k = w > maxW ? maxW / w : 1;
    put(out, sunday && p.sundayLayer !== false ? out.sun : out.text, textPolylines(s, x, y, size * k, { align, style, keepCase: true }));
  };
}

/** Kant rundt et felt. Gir tilbake plassen innenfor. */
function framed(out, box, style, p, sizeMm = p.borderSizeMm ?? 6, padMm = p.borderPadMm ?? 4) {
  if (!style || style === 'none') return box;
  const { polylines, inner } = borderAround(box, { style, sizeMm, lines: p.borderLines ?? 1 });
  out.border.push(...polylines);
  return inset(inner, padMm);
}

const LAYOUTS = {
  year(out, y, box, p) {
    const titleH = p.showTitle !== false ? Math.min(box.h * 0.1, 24) : 0;
    const align = p.titleAlign || 'center';
    if (titleH) put(out, out.text, textPolylines(String(y), alignX(box, align), box.y + titleH * 0.8, titleH * 0.7 * (p.textScale ?? 1), { align, style: p.fontStyle || 'simplex' }));
    const around = p.artPlace === 'center';
    const cols = around ? 4 : p.yearCols === 'auto' || !p.yearCols ? (box.w > box.h * 1.2 ? 4 : 3) : Number(p.yearCols);
    const rows = around ? 4 : Math.ceil(12 / cols);
    const gap = Math.min(box.w, box.h) * 0.03;
    const w = (box.w - gap * (cols - 1)) / cols, h = (box.h - titleH - gap * rows) / rows;
    const cell = (c, r) => ({ x: box.x + c * (w + gap), y: box.y + titleH + gap + r * (h + gap), w, h });
    // Med designet i midten står månedene med klokka rundt: fire øverst, to på hver side og fire nederst
    const order = around ? [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1]] : null;
    for (let m = 0; m < 12; m++) {
      const b = order ? cell(...order[m]) : cell(m % cols, Math.floor(m / cols));
      drawMonth(out, y, m, framedMonth(out, b, p), p, true, false);
    }
    if (around) {
      const a = cell(1, 1);
      return { x: a.x, y: a.y, w: 2 * w + gap, h: 2 * h + gap };
    }
    return null;
  },
  month(out, y, box, p) {
    drawMonth(out, y, monthOf(p), box, p, p.showTitle !== false, true);
  },
  quarter(out, y, box, p) {
    // Den valgte måneden først, så de to neste (også over nyttår)
    const wide = box.w > box.h * 1.3;
    const gap = Math.min(box.w, box.h) * 0.04;
    const w = wide ? (box.w - 2 * gap) / 3 : box.w, h = wide ? box.h : (box.h - 2 * gap) / 3;
    for (let k = 0; k < 3; k++) {
      const m = monthOf(p) + k;
      const b = { x: box.x + (wide ? k * (w + gap) : 0), y: box.y + (wide ? 0 : k * (h + gap)), w, h };
      drawMonth(out, y + Math.floor(m / 12), m % 12, framedMonth(out, b, p), p, p.showTitle !== false, true);
    }
  },
  yearColumns(out, y, box, p) {
    const b = withTitle(out, String(y), box, p);
    const T = writer(out, p);
    const cw = b.w / 12, rh = b.h / 32;
    const ts = Math.max(1, Math.min(rh * 0.55, cw * 0.17) * (p.textScale ?? 1));
    for (let m = 0; m < 12; m++) {
      const x = b.x + m * cw;
      T(MONTHS[p.lang][m], x + cw / 2, b.y + rh * 0.7, ts * 1.1, { maxW: cw * 0.9 });
      for (let d = 1; d <= daysIn(y, m); d++) {
        const wd = weekday(y, m, d), yy = b.y + rh * d;
        const opt = { align: 'left', sunday: wd === 6 };
        T(String(d), x + cw * 0.05, yy + rh * 0.75, ts, opt);
        T(DAYS[p.lang][wd], x + cw * 0.05 + ts * 2.1, yy + rh * 0.75, ts * 0.75, opt);
        if (p.weekNumbers !== false && wd === 0) T(String(isoWeek(y, m, d)), x + cw * 0.95, yy + rh * 0.75, ts * 0.7, { align: 'right' });
        if (p.writeLines !== false) out.grid.push([[x, yy + rh], [x + cw, yy + rh]]);
      }
      if (p.writeLines !== false) out.grid.push([[x, b.y + rh], [x + cw, b.y + rh]]);
      if (p.writeLines !== false && m) out.grid.push([[x, b.y], [x, b.y + b.h]]);
    }
  },
  yearRows(out, y, box, p) {
    // Dagene står under samme ukedag i alle månedene: 5 uker og 2 dager gir plass til alle
    const b = withTitle(out, String(y), box, p);
    const T = writer(out, p);
    const nameW = Math.min(b.w * 0.13, 32), cw = (b.w - nameW) / 37, rh = b.h / 13;
    const ts = Math.max(1, Math.min(cw * 0.5, rh * 0.5) * (p.textScale ?? 1));
    for (let c = 0; c < 37; c++) T(DAYS[p.lang][c % 7], b.x + nameW + (c + 0.5) * cw, b.y + rh * 0.6, ts * 0.8, { sunday: c % 7 === 6, maxW: cw * 0.9 });
    for (let m = 0; m < 12; m++) {
      const yy = b.y + rh * (m + 1);
      T(MONTHS[p.lang][m], b.x, yy + rh * 0.5 + ts * 0.6, Math.min(rh * 0.45, nameW * 0.2), { align: 'left', maxW: nameW * 0.92 });
      for (let d = 1; d <= daysIn(y, m); d++) {
        const c = weekday(y, m, 1) + d - 1, x = b.x + nameW + c * cw;
        // Høye rader: tallet øverst i ruten, så det er plass til å skrive under
        const s = Math.min(rh, cw * 1.6);
        T(String(d), x + cw / 2, yy + s * 0.7, ts, { sunday: c % 7 === 6, maxW: cw * 0.86 });
        dayBox(out, x, yy, cw, p.grid === 'circles' ? s : rh, p.grid, ts);
      }
      if (p.grid === 'lines') out.grid.push([[b.x, yy], [b.x + b.w, yy]]);
    }
    if (p.grid === 'lines') out.grid.push([[b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]);
  },
  circle(out, y, box, p) {
    const center = p.artPlace === 'center';
    // Tittelen står i midten når det ikke er noe design der
    const b = center ? withTitle(out, String(y), box, p) : box;
    const R = Math.min(b.w, b.h) / 2, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const hole = R * (center ? Math.max(0.25, Math.min(0.7, (p.artSharePct ?? 45) / 100)) : 0.4);
    const wk = p.weekNumbers !== false;
    const style = p.fontStyle || 'simplex';
    const nameH = (R - hole) * 0.13;
    const rows = 7 + (wk ? 1 : 0), rh = (R - nameH - hole) / rows;
    const top = R - nameH; // ukenummer, så mandag ytterst og søndag innerst
    const arc = (s, r, deg, size, sunday = false) => put(out, sunday && p.sundayLayer !== false ? out.sun : out.text, textOnArc(s, cx, cy, r, deg, size, { keepCase: true, style }));
    const at = (r, deg) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
    const spoke = (deg, r0, r1) => out.grid.push([at(r0, deg), at(r1, deg)]);
    const step = 30 / 7.2; // ukedagsnavn og opptil seks uker i hver måned
    for (let m = 0; m < 12; m++) {
      const a0 = m * 30;
      arc(MONTHS[p.lang][m], top + nameH * 0.25, a0 + 15, Math.min(nameH * 0.55, R * 0.055) * Math.min(1.25, p.textScale ?? 1));
      const col = (c) => a0 + (c + 0.6) * step;
      const size = (r) => Math.max(0.8, Math.min(rh * 0.55, ((r * step * Math.PI) / 180) * 0.42) * (p.textScale ?? 1));
      for (let k = 0; k < 7; k++) {
        const r = top - rh * (k + (wk ? 2 : 1)) + rh * 0.22;
        arc(DAYS[p.lang][k], r, col(0), size(r) * 0.7, k === 6);
      }
      const first = weekday(y, m, 1);
      for (let d = 1; d <= daysIn(y, m); d++) {
        const k = (first + d - 1) % 7, c = Math.floor((first + d - 1) / 7) + 1;
        const r = top - rh * (k + (wk ? 2 : 1)) + rh * 0.22;
        arc(String(d), r, col(c), size(r), k === 6);
        if (wk && (d === 1 || k === 0)) arc(String(isoWeek(y, m, d)), top - rh + rh * 0.22, col(c), size(top - rh) * 0.65);
        if (p.grid === 'circles') out.grid.push(ring(...at(r + size(r) / 2, col(c)), Math.min(rh * 0.48, size(r) * 1.1)));
        if (p.grid === 'boxes' || p.grid === 'rounded') {
          const g = p.grid === 'rounded' ? 0.06 : 0;
          const rIn = top - rh * (k + (wk ? 2 : 1)) + rh * g, rOut = rIn + rh * (1 - 2 * g), l = col(c - 0.5) + step * g, h = col(c + 0.5) - step * g;
          const q = 5;
          const cell = [];
          for (let i = 0; i <= q; i++) cell.push(at(rOut, l + ((h - l) * i) / q));
          for (let i = q; i >= 0; i--) cell.push(at(rIn, l + ((h - l) * i) / q));
          out.grid.push([...cell, cell[0]]);
        }
      }
      if (p.grid && p.grid !== 'none') spoke(a0, hole, R);
    }
    if (p.grid && p.grid !== 'none') out.grid.push(ring(cx, cy, R), ring(cx, cy, top), ring(cx, cy, hole));
    if (p.grid === 'lines') for (let k = 1; k < rows; k++) out.grid.push(ring(cx, cy, top - rh * k));
    if (!center && p.showTitle !== false) writer(out, p)(String(y), cx, cy + hole * 0.25 * (p.textScale ?? 1), hole * 0.5 * (p.textScale ?? 1), { maxW: hole * 1.6 });
    return center ? { round: true, cx, cy, r: Math.max(2, hole - (p.artGapMm ?? 6) / 2) } : null;
  },
  monthList(out, y, box, p) {
    const m = monthOf(p);
    const b = withTitle(out, `${MONTHS[p.lang][m]} ${y}`, box, p);
    const T = writer(out, p);
    const n = daysIn(y, m);
    // Et bredt felt får to kolonner
    const cols = b.w > b.h * 0.95 ? 2 : 1, per = Math.ceil(n / cols), gap = cols > 1 ? b.w * 0.05 : 0;
    const w = (b.w - gap * (cols - 1)) / cols, rh = b.h / per;
    const ts = Math.max(1.2, Math.min(rh * 0.55, w * 0.05, 7) * (p.textScale ?? 1));
    for (let d = 1; d <= n; d++) {
      const x = b.x + Math.floor((d - 1) / per) * (w + gap), yy = b.y + ((d - 1) % per) * rh;
      const wd = weekday(y, m, d), base = yy + rh / 2 + ts / 2, sunday = wd === 6;
      T(String(d), x + ts * 1.9, base, ts, { align: 'right', sunday });
      T(DAYS[p.lang][wd], x + ts * 2.6, base, ts * 0.7, { align: 'left', sunday });
      if (p.weekNumbers !== false && (wd === 0 || d === 1)) T(String(isoWeek(y, m, d)), x + w, base, ts * 0.6, { align: 'right' });
      if (p.writeLines !== false) out.grid.push([[x, yy + rh], [x + w, yy + rh]]);
    }
  },
  monthStrip(out, y, box, p) {
    const m = monthOf(p);
    const T = writer(out, p);
    const n = daysIn(y, m), cw = box.w / n;
    const ts = Math.max(1, Math.min(cw * 0.5, box.h * 0.2) * (p.textScale ?? 1));
    // Raden er lav og står nederst i feltet, med tittelen rett over
    const rh = Math.min(box.h * 0.3, ts * 2.4);
    const titleH = p.showTitle !== false ? Math.min(box.h - 2 * rh, box.w * 0.1) : 0;
    const y0 = box.y + box.h - 2 * rh;
    if (titleH > 2) {
      const align = p.titleAlign || 'center';
      T(`${MONTHS[p.lang][m]} ${y}`, alignX(box, align), y0 - titleH * 0.35, titleH * 0.5 * (p.textScale ?? 1), { align, maxW: box.w });
    }
    for (let d = 1; d <= n; d++) {
      const wd = weekday(y, m, d), x = box.x + (d - 1) * cw, opt = { sunday: wd === 6, maxW: cw * 0.86 };
      T(DAYS[p.lang][wd], x + cw / 2, y0 + rh * 0.7, ts * 0.75, opt);
      T(String(d), x + cw / 2, y0 + rh * 1.7, ts, opt);
      dayBox(out, x, y0 + rh, cw, rh, p.grid, ts);
    }
    if (p.grid === 'lines') for (const yy of [y0, y0 + 2 * rh]) out.grid.push([[box.x, yy], [box.x + box.w, yy]]);
  },
  week(out, y, box, p) {
    // Mandag i uke 1 er mandagen i uken med 4. januar. Uke 53 finnes bare noen år; ellers vises den siste uken
    const jan4 = new Date(Date.UTC(y, 0, 4));
    const w1 = jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 864e5;
    const week = Math.max(1, Math.min(isoWeek(y, 11, 28), Math.round(p.week) || 1));
    const b = withTitle(out, `${LONG_WEEK[p.lang]} ${week}, ${y}`, box, p);
    const T = writer(out, p);
    const wide = b.w > b.h;
    const w = wide ? b.w / 7 : b.w, h = wide ? b.h : b.h / 7;
    const ts = Math.max(1.5, Math.min(w * (wide ? 0.13 : 0.04), h * 0.17, 7) * (p.textScale ?? 1));
    const line = Math.max(6, ts * 1.6);
    for (let k = 0; k < 7; k++) {
      const t = new Date(w1 + ((week - 1) * 7 + k) * 864e5);
      const x = b.x + (wide ? k * w : 0), yy = b.y + (wide ? 0 : k * h), pad = Math.min(w, h) * 0.05;
      const short = MONTHS[p.lang][t.getUTCMonth()].slice(0, 3);
      const date = p.lang === 'en' || p.lang === 'sv' ? `${t.getUTCDate()} ${p.lang === 'sv' ? short.toLowerCase() : short}` : `${t.getUTCDate()}. ${p.lang === 'de' ? short : short.toLowerCase()}`;
      const opt = { align: 'left', sunday: k === 6, maxW: wide ? w - 2 * pad : w * 0.5 };
      T(LONG_DAYS[p.lang][k], x + pad, yy + pad + ts, ts, opt);
      if (wide) T(date, x + pad, yy + pad + ts * 2.3, ts * 0.75, opt);
      else T(date, x + w - pad, yy + pad + ts, ts * 0.8, { ...opt, align: 'right' });
      if (p.writeLines !== false) {
        out.grid.push(rect(x, yy, w, h));
        for (let q = yy + pad + ts * (wide ? 2.6 : 1.2) + line; q < yy + h - line * 0.4; q += line) out.grid.push([[x + pad, q], [x + w - pad, q]]);
      }
    }
  },
};

const monthOf = (p) => Math.max(1, Math.min(12, Number(p.month) || 1)) - 1;
const framedMonth = (out, b, p) => (p.monthBorder && p.monthBorder !== 'none' ? framed(out, b, p.monthBorder, p, Math.min(p.borderSizeMm ?? 6, Math.min(b.w, b.h) / 9), Math.min(p.borderPadMm ?? 4, Math.min(b.w, b.h) / 14)) : b);

/** Deler plassen mellom designet og kalenderen. Midt i og bak ordnes for seg. */
function split(b, p) {
  const f = Math.max(0.1, Math.min(0.85, (p.artSharePct ?? 45) / 100)), g = p.artGapMm ?? 6;
  const h = Math.max(1, (b.h - g) * f), w = Math.max(1, (b.w - g) * f);
  switch (p.artPlace) {
    case 'bottom': return { cal: { ...b, h: b.h - h - g }, art: { x: b.x, y: b.y + b.h - h, w: b.w, h } };
    case 'left': return { cal: { x: b.x + w + g, y: b.y, w: b.w - w - g, h: b.h }, art: { ...b, w } };
    case 'right': return { cal: { ...b, w: b.w - w - g }, art: { x: b.x + b.w - w, y: b.y, w, h: b.h } };
    default: return { cal: { x: b.x, y: b.y + h + g, w: b.w, h: b.h - h - g }, art: { ...b, h } };
  }
}

/** Strekene i designet, lagt i feltet. */
function designIn(r, p, designData, renderSetup) {
  if (!designData || r.w < 2 || r.h < 2) return [];
  const opt = { cover: p.artFit === 'cover', rotateDeg: Number(p.artRotateDeg) || 0 };
  if (designData.kind !== 'setup') return fitInto(designData.layers.filter((l) => !l.travel), r, opt);
  if (!renderSetup) return [];
  if (p.artRecompute === 'saved') return fitInto(renderSetup(), r, opt);
  const q = opt.rotateDeg % 180 !== 0;
  const w = q ? r.h : r.w, h = q ? r.w : r.h;
  // Feltet er allerede arket til designet: flytt det på plass uten å skalere
  const turned = (pt) => { const [x, y] = [pt[0] - w / 2, pt[1] - h / 2]; return { 0: [x, y], 90: [-y, x], 180: [-x, -y], 270: [y, -x] }[opt.rotateDeg]; };
  return renderSetup(w, h).map((l) => ({ ...l, polylines: l.polylines.map((pl) => pl.map((pt) => { const [x, y] = turned(pt); return [r.x + r.w / 2 + x, r.y + r.h / 2 + y]; })) }));
}

const DESIGN_LAYER = 4, MAX_DESIGN_LAYERS = 6;

export function generate({ boundsMm: b, params, uiLang = 'nb', designData = null, renderSetup = null }) {
  // «Samme som i programmet» følger språkvalget øverst
  const p = { ...params, lang: MONTHS[params.lang] ? params.lang : MONTHS[uiLang] ? uiLang : 'nb' };
  const draw = LAYOUTS[p.layout] || LAYOUTS.year;
  // Midt i finnes bare for hele året og den runde kalenderen; ellers står designet øverst
  if (p.artPlace === 'center' && draw !== LAYOUTS.year && draw !== LAYOUTS.circle) p.artPlace = 'top';
  const place = p.artPlace || 'none';
  const y = Math.round(p.year ?? thisYear);
  const out = { text: [], sun: [], grid: [], border: [], taken: [] };
  const area = framed(out, b, p.border, p);
  let cal = area, art = null, holes = [];
  if (place === 'behind') art = area;
  else if (place === 'around') {
    // Kalenderen i et felt midt på, med designet rundt på alle sider
    art = area;
    const k = Math.sqrt(1 - Math.max(0.1, Math.min(0.85, (p.artSharePct ?? 45) / 100)));
    cal = { x: area.x + (area.w * (1 - k)) / 2, y: area.y + (area.h * (1 - k)) / 2, w: area.w * k, h: area.h * k };
    const g = p.artBorder && p.artBorder !== 'none' ? 0.5 : 0;
    holes.push({ x0: cal.x - g, y0: cal.y - g, x1: cal.x + cal.w + g, y1: cal.y + cal.h + g });
    cal = g ? framed(out, cal, p.artBorder, p) : inset(cal, p.artGapMm ?? 6);
  } else if (place !== 'none' && place !== 'center') ({ cal, art } = split(area, p));

  const middle = draw(out, y, cal, p);
  if (middle) art = middle;
  let design = [];
  if (art?.round) {
    let { r } = art;
    if (p.artBorder && p.artBorder !== 'none') {
      out.border.push(ring(art.cx, art.cy, r));
      for (let k = 1; k < (p.artBorder === 'double' ? 2 : p.borderLines ?? 1); k++) out.border.push(ring(art.cx, art.cy, r - k * 1.5));
      r = Math.max(2, r - ((p.artBorder === 'double' ? 2 : p.borderLines ?? 1) - 1) * 1.5 - (p.borderPadMm ?? 4) / 2);
    }
    // Hele designet må få plass i sirkelen; ellers fyller det sirkelen og kuttes rundt
    const whole = p.artFit !== 'cover' && (designData?.kind !== 'setup' || p.artRecompute === 'saved');
    const e = whole ? r * Math.SQRT1_2 : r;
    design = designIn({ x: art.cx - e, y: art.cy - e, w: 2 * e, h: 2 * e }, p, designData, renderSetup);
    if (!whole) {
      const edge = ring(art.cx, art.cy, r).slice(0, -1);
      design = design.map((l) => ({ ...l, polylines: clipToShape(l.polylines, [edge], 'inside') }));
    }
  } else if (art) {
    const field = place === 'around' || place === 'behind' ? art : framed(out, art, p.artBorder, p);
    design = designIn(field, p, designData, renderSetup);
    if (place === 'behind') holes = out.taken.map((t) => { const c = p.artClearMm ?? 2; return { x0: t.x0 - c, y0: t.y0 - c, x1: t.x1 + c, y1: t.y1 + c }; });
    if (holes.length) design = design.map((l) => ({ ...l, polylines: knockout(l.polylines, holes, place === 'behind' ? 2 * (p.artClearMm ?? 2) : 0) }));
  }

  const layers = [{ layerIndex: 0, name: 'Tekst', polylines: out.text }];
  if (out.sun.length) layers.push({ layerIndex: 1, name: 'Søndager', polylines: out.sun, color: '#c0392b' });
  if (out.grid.length) layers.push({ layerIndex: 2, name: 'Ruter og linjer', polylines: out.grid });
  if (out.border.length) layers.push({ layerIndex: 3, name: 'Ramme', polylines: out.border });
  design = design.filter((l) => l.polylines.length);
  if (p.artLayers === 'single' && design.length) design = [{ name: 'Design', polylines: design.flatMap((l) => l.polylines) }];
  design.forEach((l, i) => {
    const k = Math.min(MAX_DESIGN_LAYERS - 1, i);
    const same = layers.find((q) => q.layerIndex === DESIGN_LAYER + k);
    if (same) same.polylines = same.polylines.concat(l.polylines);
    else layers.push({ layerIndex: DESIGN_LAYER + k, name: l.name || 'Design', polylines: l.polylines, color: l.color });
  });
  return layers;
}

export const _test = { isoWeek, weekday, daysIn };
