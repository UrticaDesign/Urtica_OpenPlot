// core/photoPart.js
// Setter fotodelen av et motiv inn i det samme verktøyet som den tegnede delen. Feltene fra fotodelen får et
// fast tillegg foran nøkkelen, så to felt med samme navn ikke blandes, og de vises bare når foto er valgt.

import { isRelevant } from './relevance.js';

const named = (prefix, key) => (key.startsWith(prefix) ? key : prefix + key[0].toUpperCase() + key.slice(1));

/** Feltet vises bare når `when` stemmer, i tillegg til det feltet selv krever. */
export const onlyWhen = (def, when) => ({ ...def, showIf: (p) => when(p) && isRelevant(def, p) });

/**
 * @param {object} meta  meta for fotodelen
 * @param {string} prefix  tillegget foran nøklene, for eksempel 'photo'
 * @param {(p) => boolean} when  når fotodelen er valgt
 * @returns {{ params: object[], back: (p) => object, key: (k) => string }} feltene, og veien tilbake til fotodelens egne navn
 */
export function photoPart(meta, prefix, when) {
  const keys = meta.params.filter((d) => d.key).map((d) => [d.key, named(prefix, d.key)]);
  const back = (p) => Object.fromEntries(keys.map(([own, out]) => [own, p[out]]));
  const params = meta.params.map((d) => ({ ...d, ...(d.key ? { key: named(prefix, d.key) } : {}), showIf: (p) => when(p) && isRelevant(d, back(p)) }));
  return { params, back, key: (k) => named(prefix, k) };
}
