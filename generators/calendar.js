// generators/calendar.js
// Kalender i énstreks-skrift: ett helt år (12 små måneder) eller én måned stor, med ukenummer
// (ISO 8601, mandag først) og valgfrie ruter. Månedsnavn på norsk, dansk, engelsk, svensk eller tysk.

import { textPolylines, textWidth, FONT_STYLES, FONT_STYLE_LABELS } from '../core/strokeFont.js';

const MONTHS = {
  nb: ['Januar', 'Februar', 'Mars', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Desember'],
  da: ['Januar', 'Februar', 'Marts', 'April', 'Maj', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'December'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  sv: ['Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni', 'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
};
const DAYS = { nb: ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø'], da: ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], sv: ['Må', 'Ti', 'On', 'To', 'Fr', 'Lö', 'Sö'], de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] };
const WEEK = { nb: 'Uke', da: 'Uge', en: 'Wk', sv: 'V', de: 'KW' };

const thisYear = new Date().getFullYear();

export const meta = {
  id: 'calendar',
  name: 'Kalender',
  category: 'Tekst, lyd og verktøy',
  seedless: true,
  params: [
    { key: 'layout', label: 'Oppsett', type: 'select', options: ['year', 'month'], labels: { year: 'Hele året (12 måneder)', month: 'Én måned stor' }, default: 'year' },
    { key: 'year', label: 'År', type: 'range', min: 1900, max: 2200, step: 1, default: thisYear + (new Date().getMonth() >= 9 ? 1 : 0), noRandom: true },
    { key: 'month', label: 'Måned', type: 'select', options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], labels: Object.fromEntries(MONTHS.nb.map((m, i) => [i + 1, m])), default: 1, showIf: { layout: 'month' }, noRandom: true },
    { key: 'lang', label: 'Språk i kalenderen', type: 'select', options: ['auto', 'nb', 'da', 'en', 'sv', 'de'], labels: { auto: 'Samme som i programmet', nb: 'Norsk', da: 'Dansk', en: 'Engelsk', sv: 'Svensk', de: 'Tysk' }, default: 'auto', noRandom: true },
    { key: 'yearCols', label: 'Måneder bortover', type: 'select', options: ['auto', 2, 3, 4, 6], labels: { auto: 'Automatisk' }, default: 'auto', showIf: { layout: 'year' } },
    { key: 'showTitle', label: 'Tittel (år eller måned)', type: 'checkbox', default: true },
    { key: 'weekNumbers', label: 'Ukenummer', type: 'checkbox', default: true },
    { key: 'grid', label: 'Ruter', type: 'select', options: ['none', 'lines', 'boxes'], labels: { none: 'Ingen', lines: 'Linjer mellom ukene', boxes: 'Rute rundt hver dag' }, default: 'none' },
    { key: 'sundayLayer', label: 'Søndager på eget lag (annen farge)', type: 'checkbox', default: true },
    { key: 'textScale', label: 'Tekststørrelse', type: 'range', min: 0.5, max: 1.6, step: 0.05, default: 1 },
    { key: 'fontStyle', label: 'Skrift', type: 'select', options: FONT_STYLES, labels: FONT_STYLE_LABELS, default: 'simplex' },
  ],
};

const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const weekday = (y, m, d) => (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7; // 0 = mandag
function isoWeek(y, m, d) {
  const t = new Date(Date.UTC(y, m, d));
  t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
  const w1 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((t - w1) / 864e5 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7);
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
  const T = (s, x, yy, size, opt = {}, target = out.text) => target.push(...textPolylines(s, x, yy, size, { align: 'center', style, keepCase: true, ...opt }));
  if (withTitle) {
    const name = MONTHS[lang][m];
    const size = Math.min(titleH * 0.6, (box.w / Math.max(4, textWidth(name, 1, { keepCase: true }))) * 0.8) * (p.textScale ?? 1);
    T(big ? `${name} ${y}` : name, box.x + box.w / 2, box.y + titleH * 0.75, Math.max(1.5, size));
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
    if (p.grid === 'boxes') {
      const bx = x0 + col * cw, by = cy;
      out.grid.push([[bx, by], [bx + cw, by], [bx + cw, by + rh], [bx, by + rh], [bx, by]]);
    }
  }
  if (p.grid === 'lines') {
    for (let r = 0; r <= row + 1; r++) {
      const yy = top + rh * (r + 1);
      out.grid.push([[x0, yy], [x0 + 7 * cw, yy]]);
    }
  }
}

export function generate({ boundsMm: b, params, uiLang = 'nb' }) {
  // «Samme som i programmet» følger språkvalget øverst
  const p = { ...params, lang: MONTHS[params.lang] ? params.lang : MONTHS[uiLang] ? uiLang : 'nb' };
  const y = Math.round(p.year ?? thisYear);
  const out = { text: [], sun: [], grid: [] };
  if (p.layout === 'month') {
    drawMonth(out, y, Math.max(1, Math.min(12, Number(p.month) || 1)) - 1, b, p, p.showTitle !== false, true);
  } else {
    const titleH = p.showTitle !== false ? Math.min(b.h * 0.1, 24) : 0;
    if (titleH) out.text.push(...textPolylines(String(y), b.x + b.w / 2, b.y + titleH * 0.8, titleH * 0.7 * (p.textScale ?? 1), { align: 'center', style: p.fontStyle || 'simplex' }));
    let cols = p.yearCols === 'auto' || !p.yearCols ? (b.w > b.h * 1.2 ? 4 : 3) : Number(p.yearCols);
    const rows = Math.ceil(12 / cols);
    const gap = Math.min(b.w, b.h) * 0.03;
    const w = (b.w - gap * (cols - 1)) / cols, h = (b.h - titleH - gap * rows) / rows;
    for (let m = 0; m < 12; m++) {
      const c = m % cols, r = Math.floor(m / cols);
      drawMonth(out, y, m, { x: b.x + c * (w + gap), y: b.y + titleH + gap + r * (h + gap), w, h }, p, true, false);
    }
  }
  const layers = [{ layerIndex: 0, name: 'Tekst', polylines: out.text }];
  if (out.sun.length) layers.push({ layerIndex: 1, name: 'Søndager', polylines: out.sun, color: '#c0392b' });
  if (out.grid.length) layers.push({ layerIndex: 2, name: 'Ruter', polylines: out.grid });
  return layers;
}

export const _test = { isoWeek, weekday, daysIn };
