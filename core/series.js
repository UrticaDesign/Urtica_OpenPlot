// core/series.js
// Serier på ett ark: hver kopi viser et nytt trinn av den samme tegningen, med en liten etikett under. DOM-fri.

import { t } from './i18n.js';
import { textPolylines, textWidth } from './strokeFont.js';

const KINDS = ['species', 'kind', 'laying'];
const roleOf = (g, mode) => {
  const defs = g.meta.params.filter((d) => d.key);
  const own = stepIn(defs, mode);
  // En avlesning av et foto endrer seg ikke med frøet. Uten egne varianter vises fantasien i stedet.
  return own ?? (g.meta.seedless ? stepIn(defs, 'fantasy') : null);
};
const stepIn = (defs, mode) => {
  if (mode === 'fantasy') return defs.find((d) => d.key === 'fantasy');
  if (mode === 'detail') return defs.find((d) => d.key === 'detail' && d.type === 'select');
  if (mode === 'kind') return defs.find((d) => KINDS.includes(d.key) && d.type === 'select');
  if (mode === 'variation') return defs.find((d) => /Variation$/.test(d.key) && d.type === 'range' && d.step === 1);
  return null;
};

export const seriesOn = (g) => !!g.series && g.series !== 'none';

// «Ulike arter på samme ark» er ikke en egen art
const choices = (def) => def.options.filter((o) => o !== 'mixed');

/** Hvor mange kopier serien trenger, og rutenettet når brukeren ikke har valgt kolonner og rader selv. */
export function seriesGrid(g, entries, b) {
  if (!seriesOn(g) || (g.multiUpLayout || 'grid') !== 'grid' || (g.multiUpCols ?? 1) * (g.multiUpRows ?? 1) > 1) return g;
  const role = entries.map((e) => roleOf(e.generator, g.series)).find(Boolean);
  const n = role?.type === 'select' ? Math.min(12, choices(role).length) : 6;
  // Rutene skal ha omtrent samme form som arket, og ingen rader skal stå tomme
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cost = Math.abs(Math.log((b.w / cols) / (b.h / rows) / 0.8)) + (cols * rows - n) * 0.35;
    if (!best || cost < best.cost) best = { cost, cols, rows };
  }
  return { ...g, multiUpCols: best.cols, multiUpRows: best.rows, cutMarks: false, seriesCount: n };
}

/** Trinn k av n: innstillingene til hver algoritme, frøet som skal brukes, og teksten under. */
export function seriesStep(g, entries, k, n) {
  const at = entries.findIndex((e) => roleOf(e.generator, g.series));
  const lang = g.uiLang || 'nb';
  const variant = `${t('Variant', lang)} ${k + 1}`;
  if (at < 0) return { entries, newSeed: true, label: variant };
  const e = entries[at];
  const def = roleOf(e.generator, g.series);
  const params = { ...e.params };
  let label = variant;
  if (def.key === 'fantasy') {
    params.fantasy = n > 1 ? Math.round((100 * k) / (n - 1)) : 0;
    label = `${t('Fantasi', lang)} ${params.fantasy}`;
    // Uten en fiktiv del har fantasien ingenting å virke på i et foto
    const fiction = e.generator.meta.params.find((d) => d.key === 'fiction');
    const usesImage = typeof e.generator.meta.usesImage === 'function' ? e.generator.meta.usesImage(e.params) : e.generator.meta.usesImage;
    if (fiction && usesImage && (params.fiction ?? 'none') === 'none') params.fiction = ['grow', 'echo'].find((o) => fiction.options.includes(o)) ?? 'none';
  } else if (def.type === 'select') {
    const options = choices(def);
    params[def.key] = options[k % options.length];
    // Et treslag eller en art kan ha sitt eget sett med innstillinger
    if (def.preset) Object.assign(params, e.generator.meta.presets?.[params[def.key]]);
    // Navnet er nok: «Bøk: ovalt blad med bølget kant» blir «Bøk»
    label = def.key === 'detail' ? `${t('Nivå', lang)} ${(k % options.length) + 1}` : t(def.labels?.[params[def.key]] ?? params[def.key], lang).split(/[:(]/)[0].trim();
  } else {
    const span = def.max - def.min + 1;
    params[def.key] = def.min + ((((e.params?.[def.key] ?? def.default) - def.min + k) % span) + span) % span;
    label = `${t('Variant', lang)} ${params[def.key]}`;
  }
  return { entries: entries.map((q, i) => (i === at ? { ...q, params } : q)), newSeed: false, label };
}

/** Etiketten midt under en rute. Lange navn krympes så de får plass. */
export function seriesLabel(text, x, y, w, size) {
  const s = Math.min(size, (size * w) / Math.max(1, textWidth(text, size, { keepCase: true })));
  return textPolylines(text, x + (w - textWidth(text, s, { keepCase: true })) / 2, y - s * 0.4, s, { keepCase: true });
}
