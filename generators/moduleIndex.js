// generators/moduleIndex.js
// Navnene delmodulene har i filnavn, på alle språk (reglene står i core/moduleName.js).
// Brukes av filnavnet og av søket over algoritmelisten.

import { GENERATORS } from './index.js';
import { moduleNames, findModules } from '../core/moduleName.js';
import { LANGS, t } from '../core/i18n.js';

const cache = {};

/** Map fra algoritme-id til { full, short } på ett språk. */
export function moduleNamesFor(lang) {
  return (cache[lang] ||= moduleNames(GENERATORS.map((g) => ({ id: g.meta.id, name: t(g.meta.name, lang) }))));
}

/** Id-ene til delmodulene et filnavn eller en forkortelse peker på, uansett språk. Tomt sett når ingen passer. */
export const modulesInFilename = (query) => findModules(query, LANGS.map(moduleNamesFor));
