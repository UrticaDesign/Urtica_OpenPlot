// core/keyProfiles.js
// Navngitte oppsett for en gruppe innstillinger (for eksempel en pensel eller et papirformat med marger).
// Lagres i nettleseren og kan lastes ned og opp som .json. DOM-fri (bruker localStorage hvis det finnes).

/** Penselprofiler: bredde, hvor lang strek penselen holder maling til, bevegelse i karet og fart. */
export const BRUSH_KEYS = ['penType', 'penWidthMm', 'dipEnabled', 'dipEveryMm', 'dipSequence', 'dipWater', 'dipMotion', 'dipRepeats', 'dipWipe', 'paintSpeedPct', 'penStrokeDirection'];

export const BUILTIN_BRUSHES = [
  { name: 'Rund akvarellpensel nr. 6', builtin: true, values: { penType: 'brush', penWidthMm: 3, dipEnabled: true, dipEveryMm: 150, dipSequence: 'water-paint', dipWater: true, dipMotion: 'circle', dipRepeats: 2, dipWipe: true, paintSpeedPct: 50 } },
  { name: 'Liten rund pensel nr. 2', builtin: true, values: { penType: 'brush', penWidthMm: 1.5, dipEnabled: true, dipEveryMm: 90, dipSequence: 'paint', dipWater: false, dipMotion: 'circle', dipRepeats: 2, dipWipe: true, paintSpeedPct: 60 } },
  { name: 'Flat pensel 10 mm', builtin: true, values: { penType: 'brush', penWidthMm: 5, dipEnabled: true, dipEveryMm: 200, dipSequence: 'water-paint', dipWater: true, dipMotion: 'zigzag', dipRepeats: 2, dipWipe: true, paintSpeedPct: 40, penStrokeDirection: 'right' } },
  { name: 'Dyppepenn med tusj', builtin: true, values: { penType: 'dip', penWidthMm: 0.5, dipEnabled: true, dipEveryMm: 60, dipSequence: 'paint', dipWater: false, dipMotion: 'dip', dipRepeats: 1, dipWipe: true, paintSpeedPct: 70 } },
];

/** Egne papirformater: format, retning, marger og papirtype. */
export const PAPER_KEYS = ['paperFormat', 'paperCustomWidthMm', 'paperCustomHeightMm', 'orientation', 'linkMargins', 'marginTopMm', 'marginRightMm', 'marginBottomMm', 'marginLeftMm', 'paperType', 'paperBackground'];

export const BUILTIN_PAPERS = [
  { name: 'A4 stående, 15 mm marg', builtin: true, values: { paperFormat: 'A4', orientation: 'portrait', linkMargins: true, marginTopMm: 15, marginRightMm: 15, marginBottomMm: 15, marginLeftMm: 15 } },
  { name: 'A4 liggende, 20 mm marg', builtin: true, values: { paperFormat: 'A4', orientation: 'landscape', linkMargins: true, marginTopMm: 20, marginRightMm: 20, marginBottomMm: 20, marginLeftMm: 20 } },
  { name: 'A4 med plass til ringperm (25 mm til venstre)', builtin: true, values: { paperFormat: 'A4', orientation: 'portrait', linkMargins: false, marginTopMm: 15, marginRightMm: 15, marginBottomMm: 15, marginLeftMm: 25 } },
];

/**
 * Lager et lager for navngitte oppsett.
 * @param {{ store: string, type: string, keys: string[], builtins?: object[] }} o
 */
export function createProfileStore({ store, type, keys, builtins = [] }) {
  const readAll = () => {
    try {
      const v = JSON.parse(globalThis.localStorage?.getItem(store) || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  };
  const writeAll = (all) => {
    try {
      globalThis.localStorage?.setItem(store, JSON.stringify(all));
      return true;
    } catch {
      return false;
    }
  };
  const clean = (values) => {
    const out = {};
    for (const k of keys) {
      const v = values?.[k];
      if (v === undefined || v === null) continue;
      if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length < 80)) out[k] = v;
    }
    return out;
  };
  return {
    keys,
    list() {
      const own = Object.values(readAll()).sort((a, b) => a.name.localeCompare(b.name, 'nb'));
      return [...builtins, ...own];
    },
    get(name) {
      return readAll()[name] || builtins.find((p) => p.name === name) || null;
    },
    capture(name, globals) {
      return { name: String(name || '').trim().slice(0, 60) || 'Uten navn', values: clean(globals) };
    },
    save(p) {
      const all = readAll();
      all[p.name] = { name: p.name, values: clean(p.values), saved: new Date().toISOString() };
      return writeAll(all);
    },
    remove(name) {
      const all = readAll();
      if (!(name in all)) return false;
      delete all[name];
      return writeAll(all);
    },
    toJson(p) {
      return JSON.stringify({ type, version: 1, name: p.name, values: clean(p.values) }, null, 2);
    },
    parse(text) {
      let o;
      try {
        o = JSON.parse(text);
      } catch {
        throw new Error('Filen er ikke gyldig JSON.');
      }
      if (!o || o.type !== type) throw new Error('Filen er ikke av riktig slag.');
      const values = clean(o.values);
      if (!Object.keys(values).length) throw new Error('Filen har ingen innstillinger.');
      return { name: String(o.name || 'Uten navn').slice(0, 60), values };
    },
  };
}

export const brushStore = createProfileStore({ store: 'penplotter-generator:brushes:v1', type: 'penplotter-brush', keys: BRUSH_KEYS, builtins: BUILTIN_BRUSHES });
export const paperStore = createProfileStore({ store: 'penplotter-generator:papers:v1', type: 'penplotter-paper', keys: PAPER_KEYS, builtins: BUILTIN_PAPERS });
