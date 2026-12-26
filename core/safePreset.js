// core/safePreset.js
// Oppsett fra lenker, QR-koder og filer kan være laget av hvem som helst. Farger må være ekte
// fargekoder, ellers brukes standardfargen.

export const isHexColor = (c) => typeof c === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);

/** Verdier der standarden er en fargekode, må selv være en fargekode. */
export function safeColors(values, defaults) {
  const out = { ...(values || {}) };
  for (const [k, d] of Object.entries(defaults || {})) {
    if (isHexColor(d) && k in out && !isHexColor(out[k])) out[k] = d;
  }
  return out;
}

/**
 * Stedslistene (kartområde og stjernekart) kan endres. Står et ukjent sted i et lagret oppsett, en lenke
 * eller en fil, blir det «eget sted»: koordinatene i oppsettet gjelder fortsatt. Endrer values.
 */
export function knownPlaces(values, defs) {
  for (const d of defs || []) {
    if ((d.key === 'mapPreset' || d.key === 'place') && values && d.key in values && d.options.includes('custom') && !d.options.includes(values[d.key])) values[d.key] = 'custom';
  }
  return values;
}
