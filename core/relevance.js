// Viser bare innstillinger som er relevante for det som er valgt.
// En parameter kan ha `showIf`:
//   - en funksjon (params) => boolean
//   - et objekt { nøkkel: verdi | [verdier] | (v) => boolean }, der alle må stemme.
//     En verdi som begynner med '!' betyr «ikke lik».

export function isRelevant(def, params) {
  const cond = def?.showIf;
  if (!cond) return true;
  if (typeof cond === 'function') {
    try {
      return !!cond(params || {});
    } catch {
      return true;
    }
  }
  for (const [key, want] of Object.entries(cond)) {
    const v = params?.[key];
    if (typeof want === 'function') {
      if (!want(v, params)) return false;
    } else if (Array.isArray(want)) {
      if (!want.some((w) => matchOne(w, v))) return false;
    } else if (!matchOne(want, v)) return false;
  }
  return true;
}

function matchOne(want, v) {
  if (typeof want === 'string' && want.startsWith('!')) return String(v) !== want.slice(1);
  if (typeof want === 'boolean') return !!v === want;
  return String(v) === String(want);
}

/** Nøklene som er relevante nå (overskrifter tas ikke med). */
export function relevantKeys(defs, params) {
  return new Set(defs.filter((d) => d.key && d.type !== 'heading' && isRelevant(d, params)).map((d) => d.key));
}

/**
 * Skjuler irrelevante felt i et panel. Elementene må ha `_def`.
 * En overskrift skjules når alle feltene under den (til neste overskrift) er skjult.
 * Relevante felt som `hide` tar bort (enkel visning), får klassen level-hidden i stedet for `hidden`,
 * så søket i innstillingene fortsatt kan finne dem.
 * @returns {number} antall innstillinger som `hide` skjuler
 */
export function refreshRelevance(root, params, hide = null) {
  const els = [...root.children].filter((el) => el._def);
  let heading = null;
  let headingHidden = false;
  let any = false;
  let levelHidden = 0;
  const closeHeading = () => {
    if (heading) heading.hidden = !any || !isRelevant(heading._def, params);
  };
  for (const el of els) {
    if (el._def.type === 'heading') {
      closeHeading();
      heading = el;
      headingHidden = !!hide?.(el._def);
      any = false;
      continue;
    }
    const relevant = isRelevant(el._def, params);
    const level = relevant && (headingHidden || !!hide?.(el._def));
    el.hidden = !relevant;
    el.classList.toggle('level-hidden', level);
    if (level) levelHidden++;
    else if (relevant) any = true;
  }
  closeHeading();
  return levelHidden;
}
