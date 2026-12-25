// Enkel visning (nybegynner) eller alle innstillinger (erfaren).
// I enkel visning skjules tekniske innstillinger. Standardverdiene er valgt slik at
// resultatet blir bra uten at de røres. Valget lagres på enheten, ikke i designet.
// Hvilke felt hver algoritme viser i enkel visning, står i core/basicFields.js.

import { BASIC_FIELDS } from './basicFields.js';

const KEY = 'penplotter-uilevel';

// Reserve for algoritmer som ennå ikke har en liste: tekniske nøkler (fin-justering av beregningen)
const TECHNICAL = /(tolerance|maxsteps|minpiece|minneighbors|cleanlightness|cleanradius|maxjump|attempts|simplif|epsilon|precision|samplesperline|resolutionperturn|^resolution$|relaxation|maxiterations|minsegment|minlength|traceresolution)/i;
const basicSets = new Map(Object.entries(BASIC_FIELDS).map(([id, keys]) => [id, new Set(keys)]));

export function getUiLevel() {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'beginner' || v === 'expert') return v;
    // Første besøk: enkel visning. Har man brukt appen før, vises alt som før.
    return localStorage.getItem('penplotter-generator:v1') ? 'expert' : 'beginner';
  } catch {
    return 'expert';
  }
}

export function setUiLevel(level) {
  try {
    localStorage.setItem(KEY, level);
  } catch {
    /* privat modus */
  }
}

/** Er innstillingen avansert (skjules i enkel visning)? */
export function isAdvanced(def, genId) {
  if (!def || def.basic) return false;
  // Overskrifter følger feltene under dem, med mindre hele gruppen er merket avansert
  if (def.type === 'heading') return !!def.advanced;
  const basics = genId && def.key ? basicSets.get(genId) : null;
  if (basics) return !basics.has(def.key);
  if (def.advanced) return true;
  if (!def.key || !genId) return false;
  return TECHNICAL.test(def.key);
}

/** Nøklene som er skjult for en algoritme i enkel visning. Terningen lar dem stå. */
export function advancedKeys(meta) {
  return new Set(meta.params.filter((d) => d.key && isAdvanced(d, meta.id)).map((d) => d.key));
}
