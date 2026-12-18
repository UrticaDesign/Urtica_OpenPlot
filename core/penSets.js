// core/penSets.js
// Egne pennesett: pennene du faktisk eier, med navn, farge og tykkelse.
// Lagres i nettleseren og kan lastes ned og opp som .json. DOM-fri (bruker localStorage hvis det finnes).

import { deltaE } from './colorHelp.js';

export const PENSET_VERSION = 1;
const STORE = 'penplotter-generator:pensets:v1';

/** Et par ferdige sett, så funksjonen kan prøves før du lager dine egne. */
export const BUILTIN_PENSETS = [
  {
    name: 'Kulepenn med fire farger',
    builtin: true,
    pens: [
      { name: 'Blå', color: '#1f3fbf', widthMm: 0.35 },
      { name: 'Sort', color: '#111111', widthMm: 0.35 },
      { name: 'Rød', color: '#d42a2a', widthMm: 0.35 },
      { name: 'Grønn', color: '#1f8a3a', widthMm: 0.35 },
    ],
  },
  {
    name: 'Fineliner 0,4 (seks farger)',
    builtin: true,
    pens: [
      { name: 'Sort', color: '#111111', widthMm: 0.4 },
      { name: 'Blå', color: '#1c5fd6', widthMm: 0.4 },
      { name: 'Rød', color: '#e03131', widthMm: 0.4 },
      { name: 'Grønn', color: '#2b8a3e', widthMm: 0.4 },
      { name: 'Lilla', color: '#7048e8', widthMm: 0.4 },
      { name: 'Oransje', color: '#f08c00', widthMm: 0.4 },
    ],
  },
];

const HEX = /^#[0-9a-f]{6}$/i;

function cleanPen(p, i) {
  const color = String(p?.color || '').trim();
  if (!HEX.test(color)) return null;
  const w = Number(p?.widthMm);
  return {
    name: String(p?.name || `Penn ${i + 1}`).slice(0, 40),
    color: color.toLowerCase(),
    widthMm: Number.isFinite(w) && w > 0 && w <= 20 ? Math.round(w * 100) / 100 : 0.4,
  };
}

/** Lager et sett fra fargene i lagene, med navn og tykkelse. names kan være en kommaseparert tekst. */
export function makePenSet(name, colors, widthMm = 0.4, names = '') {
  const list = Array.isArray(names) ? names : String(names || '').split(',').map((s) => s.trim());
  const pens = colors.map((c, i) => cleanPen({ name: list[i] || `Penn ${i + 1}`, color: c, widthMm }, i)).filter(Boolean);
  return { type: 'penplotter-pens', version: PENSET_VERSION, name: String(name || 'Mine penner').slice(0, 80), pens };
}

/** Leser et pennesett fra tekst (JSON-fil). Kaster en feil med norsk tekst hvis filen ikke passer. */
export function parsePenSetText(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Filen er ikke et pennesett (ikke gyldig JSON).');
  }
  const pens = Array.isArray(data?.pens) ? data.pens.map(cleanPen).filter(Boolean) : [];
  if (!pens.length) throw new Error('Filen har ingen penner med farge.');
  return { type: 'penplotter-pens', version: PENSET_VERSION, name: String(data.name || 'Pennesett').slice(0, 80), pens: pens.slice(0, 24) };
}

export function penSetJson(set) {
  return JSON.stringify({ type: 'penplotter-pens', version: PENSET_VERSION, name: set.name, pens: set.pens }, null, 2);
}

// ---------------------------------------------------------------- lagring (nettleseren)
function readAll() {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(STORE) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
function writeAll(all) {
  try {
    globalThis.localStorage?.setItem(STORE, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}
export function listPenSets() {
  const own = Object.values(readAll()).sort((a, b) => a.name.localeCompare(b.name, 'nb'));
  return [...BUILTIN_PENSETS, ...own];
}
export function getPenSet(name) {
  return readAll()[name] || BUILTIN_PENSETS.find((p) => p.name === name) || null;
}
export function savePenSet(set) {
  const all = readAll();
  all[set.name] = { ...set, saved: new Date().toISOString() };
  return writeAll(all);
}
export function deletePenSet(name) {
  const all = readAll();
  if (!(name in all)) return false;
  delete all[name];
  return writeAll(all);
}

// ---------------------------------------------------------------- nærmeste penn
/**
 * Bytter hver farge med nærmeste penn i settet (CIELAB ΔE). Pennene brukes én gang hver
 * så langt det rekker, så to farger ikke blir samme penn når settet har flere.
 * Returnerer { colors, matches: [{ from, pen, dE }] }.
 */
export function snapToPens(colors, set) {
  const pens = set?.pens || [];
  if (!pens.length) return { colors: colors.slice(), matches: [] };
  const used = new Set();
  const matches = colors.map((c) => {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < pens.length; i++) {
      if (used.has(i) && used.size < pens.length) continue;
      const d = deltaE(c, pens[i].color);
      if (d < bestD) { bestD = d; best = i; }
    }
    used.add(best);
    return { from: c, pen: pens[best], dE: bestD };
  });
  return { colors: matches.map((m) => m.pen.color), matches };
}
