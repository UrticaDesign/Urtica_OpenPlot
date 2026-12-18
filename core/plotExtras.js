// core/plotExtras.js
// Små hjelpere rundt selve plottingen: fart per lag, prøvestrek før hvert lag, gjenoppta et
// avbrutt plott fra en prosent, akvarell-rekkefølge (våte flater først) og rengjøringsfil.
// DOM-fri.

/** Leser «1:30, 3:60» → { 0: 30, 2: 60 } (lagnummer fra 1, fart i prosent). */
export function parseLayerSpeeds(text) {
  const out = {};
  for (const part of String(text || '').split(/[,;\n]+/)) {
    const m = /^\s*(\d+)\s*[:=]\s*(\d+(?:[.,]\d+)?)\s*%?\s*$/.exec(part);
    if (!m) continue;
    const layer = Number(m[1]) - 1;
    const pct = Math.round(Number(m[2].replace(',', '.')));
    if (layer >= 0 && layer < 12 && pct >= 1 && pct <= 100) out[layer] = pct;
  }
  return out;
}

/** Fart per lag som AxiDraw/iDraw-lagkode (+S). Overstyrer malingsfarten for de lagene som står i listen. */
export function applyLayerSpeeds(layers, g) {
  const sp = parseLayerSpeeds(g.layerSpeeds);
  if (!Object.keys(sp).length) return layers;
  return layers.map((l) => (sp[l.layerIndex] && !l.screenOnly ? { ...l, speedPct: sp[l.layerIndex] } : l));
}

/** Prøvestrek (en liten sikksakk) i et hjørne av margen før hvert lag, så pennen får blekk før motivet. */
export function addPenTestStrokes(layers, g, paper) {
  if (!g.penTestStroke) return layers;
  const corner = g.penTestCorner || 'tl';
  const W = paper.widthMm, H = paper.heightMm;
  const len = 10, amp = 1.5, row = 4;
  let k = 0;
  return layers.map((l) => {
    if (l.screenOnly || l.isGuide || !l.polylines.length) return l;
    const off = 4 + (k++ % 8) * row;
    const x0 = corner === 'tl' || corner === 'bl' ? 4 : W - 4 - len;
    const y0 = corner === 'tl' || corner === 'tr' ? off : H - off;
    const zz = [];
    for (let i = 0; i <= 8; i++) zz.push([x0 + (len * i) / 8, y0 + (i % 2 ? -amp : amp) * 0.5]);
    return { ...l, polylines: [zz, ...l.polylines], penTest: true };
  });
}

/** Rekkefølgen lagene plottes i (samme regel som i SVG-filen). */
export function plotOrder(layers) {
  const light = (c) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(c || '');
    if (!m) return 0;
    const v = parseInt(m[1], 16);
    return 0.2126 * ((v >> 16) & 255) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255);
  };
  return layers
    .filter((l) => l.polylines && l.polylines.length)
    .slice()
    .sort(
      (a, b) =>
        (b.plotFirst ? 1 : 0) - (a.plotFirst ? 1 : 0) ||
        (a.wetness != null && b.wetness != null ? b.wetness - a.wetness : 0) ||
        (a.lightFirst && b.lightFirst ? light(b.color) - light(a.color) : 0) ||
        a.layerIndex - b.layerIndex
    );
}

const plLen = (pl) => {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
};

/**
 * Gjenoppta et avbrutt plott: alt som allerede er tegnet (de første pct % av strekene, i plotterekkefølge)
 * fjernes, og streken der plottet stoppet, deles. Lag som er bare på skjermen, beholdes.
 */
export function resumeFrom(layers, pct) {
  const p = Math.max(0, Math.min(99.9, pct || 0));
  if (!p) return layers;
  const order = plotOrder(layers.filter((l) => !l.screenOnly));
  const total = order.reduce((s, l) => s + l.polylines.reduce((t, pl) => t + plLen(pl), 0), 0);
  let skip = (total * p) / 100;
  const keep = new Map();
  for (const l of order) {
    const pls = [];
    for (const pl of l.polylines) {
      const L = plLen(pl);
      if (skip >= L) {
        skip -= L;
        continue;
      }
      if (skip > 0) {
        // Del streken der plottet stoppet
        let acc = 0;
        let i = 1;
        for (; i < pl.length; i++) {
          const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
          if (acc + d >= skip) {
            const f = d ? (skip - acc) / d : 0;
            const m = [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f];
            pls.push([m, ...pl.slice(i)]);
            break;
          }
          acc += d;
        }
        skip = 0;
        continue;
      }
      pls.push(pl);
    }
    keep.set(l, pls);
  }
  return layers.map((l) => (l.screenOnly ? l : { ...l, polylines: keep.get(l) || [] })).filter((l) => l.screenOnly || l.polylines.length);
}

/**
 * Akvarell: hvor «vått» et lag er (blekk per flate). Tette lag (flater, fyll, vask) får høy verdi
 * og plottes først når «våte flater først» er på; tynne detaljer kommer til slutt.
 */
export function markWetness(layers) {
  return layers.map((l) => {
    if (l.isGuide || l.screenOnly || !l.polylines.length) return l;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, len = 0;
    for (const pl of l.polylines) {
      len += plLen(pl);
      for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    const area = Math.max(1, (x1 - x0) * (y1 - y0));
    return { ...l, wetness: len / area };
  });
}

/** Lagnavn med tørketid, så den står i Inkscape og på pausen før laget. */
export function addDryTime(layers, minutes) {
  const m = Math.round(minutes || 0);
  if (!(m > 0)) return layers;
  return layers.map((l) => (l.isGuide || l.screenOnly ? l : { ...l, pauseBefore: true, name: `${l.name || `Lag ${l.layerIndex + 1}`} (tørk ${m} min før)` }));
}
