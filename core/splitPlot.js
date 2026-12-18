// core/splitPlot.js
// Del opp et langt plott i flere filer på omtrent like lang tid, så penn og papir kan sjekkes
// underveis. Rekkefølgen beholdes (lag for lag, strek for strek). Kuttet legges helst der et lag
// slutter, når det er nær nok grensen. DOM-fri.

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function len(pl) {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += dist(pl[i - 1], pl[i]);
  return s;
}

/** Sekunder for én strek, med samme modell som statistikken (tegning, luftvei og løft). */
export function strokeSeconds(pl, from, speed = 50) {
  return len(pl) / speed + (from ? dist(from, pl[0]) : 0) / (speed * 2) + 0.25;
}

/**
 * layers: [{ layerIndex, polylines, ... }] i plotterekkefølge. minutes: lengste tid per fil.
 * Returnerer [{ layers, seconds }]. Ett element når alt får plass i én fil.
 */
export function splitByTime(layers, minutes, speed = 50) {
  const limit = Math.max(60, minutes * 60);
  const parts = [];
  let cur = new Map();
  let t = 0;
  let pos = [0, 0];
  const flush = () => {
    const ls = layers.map((l) => ({ ...l, polylines: cur.get(l.layerIndex) || [] })).filter((l) => l.polylines.length);
    if (ls.length) parts.push({ layers: ls, seconds: t });
    cur = new Map();
    t = 0;
  };
  for (const layer of layers) {
    // Laget begynner: er filen allerede godt fylt (over 75 %), startes en ny fil ved lagskiftet
    if (t > limit * 0.75 && layer.polylines.length) flush();
    for (const pl of layer.polylines) {
      if (pl.length < 2) continue;
      const s = strokeSeconds(pl, pos, speed);
      if (t > 0 && t + s > limit) flush();
      if (!cur.has(layer.layerIndex)) cur.set(layer.layerIndex, []);
      cur.get(layer.layerIndex).push(pl);
      t += s;
      pos = pl[pl.length - 1];
    }
  }
  flush();
  return parts;
}
