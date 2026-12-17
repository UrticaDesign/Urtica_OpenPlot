// Enkel visning (nybegynner) eller alle innstillinger (erfaren).
// I enkel visning skjules tekniske innstillinger. Standardverdiene er valgt slik at
// resultatet blir bra uten at de røres. Valget lagres på enheten, ikke i designet.

const KEY = 'penplotter-uilevel';

// Tekniske nøkler i algoritmene (fin-justering av beregningen)
const TECHNICAL = /(tolerance|maxsteps|minpiece|minneighbors|cleanlightness|cleanradius|maxjump|attempts|simplif|epsilon|precision|samplesperline|resolutionperturn|^resolution$|relaxation|maxiterations|minsegment|minlength|traceresolution)/i;
const KEEP = new Set(['lSystem.iterations']);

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
  if (!def) return false;
  if (def.advanced) return true;
  if (def.basic || !def.key || !genId) return false;
  if (KEEP.has(`${genId}.${def.key}`)) return false;
  return TECHNICAL.test(def.key);
}
