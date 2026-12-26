// «Kom i gang»: ferdige utgangspunkt for en algoritme (meta.starts).
// Et utgangspunkt setter alle innstillingene på nytt, så ett trykk alltid gir samme resultat.
// Låste felt, plasseringen på arket og skjulte felt (det brukeren har satt på tegningen) blir stående.

/** Innstillingene etter at et utgangspunkt er valgt. locked: nøklene brukeren har låst. */
export function applyStart(meta, params, start, locked = new Set(), placement = new Set()) {
  const next = { ...params };
  const style = meta.params.find((d) => d.preset);
  const values = { ...(style && meta.presets?.[start.params[style.key] ?? style.default]), ...start.params };
  for (const d of meta.params) {
    if (!d.key || d.hidden || d.default === undefined || locked.has(d.key) || placement.has(d.key)) continue;
    next[d.key] = d.key in values ? values[d.key] : d.default;
  }
  return next;
}
