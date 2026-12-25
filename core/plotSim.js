// core/plotSim.js
// Simulering av plottet (steg 8): en tidslinje over hva plotteren gjør, i den rekkefølgen den gjør det.
// Tegnestrek med plottefart, luftbevegelser med dobbel fart og en kort pause for hvert penneløft,
// slik tidsanslaget ellers i programmet regner. DOM-fri, så den kan testes og brukes hvor som helst.

const len = (pl) => {
  let s = 0;
  for (let i = 1; i < pl.length; i++) s += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
  return s;
};

/**
 * Lager tidslinjen. layers: [{ layerIndex, polylines }]. Hvert lag starter og slutter i origo (0, 0),
 * som AxiDraw/iDraw gjør. Gir { events, total, perLayer, drawMm, travelMm, lifts }.
 * events: { type: 'draw' | 'travel', layer, pl, t0, t1, mm, n (løpenummer for tegnestrek) }
 */
export function buildTimeline(layers, { drawSpeed = 50, travelSpeed = null, liftSec = 0.25, onlyLayer = null } = {}) {
  const vDraw = Math.max(1, drawSpeed);
  const vTravel = Math.max(1, travelSpeed ?? vDraw * 2);
  const events = [];
  const perLayer = [];
  let t = 0, drawMm = 0, travelMm = 0, lifts = 0, n = 0;
  for (const layer of layers) {
    if (layer.screenOnly) continue;
    if (onlyLayer != null && layer.layerIndex !== onlyLayer) continue;
    const pls = (layer.polylines || []).filter((pl) => pl.length > 1);
    if (!pls.length) continue;
    const start = t;
    let pos = [0, 0];
    for (const pl of pls) {
      const tm = Math.hypot(pl[0][0] - pos[0], pl[0][1] - pos[1]);
      const tt = tm / vTravel + liftSec;
      events.push({ type: 'travel', layer: layer.layerIndex, pl: [pos, pl[0]], t0: t, t1: t + tt, mm: tm });
      t += tt;
      travelMm += tm;
      const dm = len(pl);
      events.push({ type: 'draw', layer: layer.layerIndex, pl, t0: t, t1: t + dm / vDraw, mm: dm, n: n++ });
      t += dm / vDraw;
      drawMm += dm;
      lifts++;
      pos = pl[pl.length - 1];
    }
    const home = Math.hypot(pos[0], pos[1]);
    events.push({ type: 'travel', layer: layer.layerIndex, pl: [pos, [0, 0]], t0: t, t1: t + home / vTravel, mm: home });
    t += home / vTravel;
    travelMm += home;
    perLayer.push({ layer: layer.layerIndex, t0: start, t1: t, lines: pls.length });
  }
  return { events, total: t, perLayer, drawMm, travelMm, lifts, drawCount: n };
}

/** Første hendelse som ikke er ferdig ved tiden t (binærsøk). */
export function eventIndexAt(tl, t) {
  const ev = tl.events;
  let lo = 0, hi = ev.length - 1;
  if (!ev.length) return -1;
  if (t >= tl.total) return ev.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ev[mid].t1 <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Den delen av en polylinje som er tegnet når andelen f (0–1) av lengden er gått. */
export function partialPolyline(pl, f) {
  if (f >= 1) return pl;
  if (f <= 0) return [pl[0]];
  let budget = len(pl) * f;
  const out = [pl[0]];
  for (let i = 1; i < pl.length; i++) {
    const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
    if (d >= budget) {
      const k = d > 0 ? budget / d : 0;
      out.push([pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * k, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * k]);
      return out;
    }
    budget -= d;
    out.push(pl[i]);
  }
  return out;
}

/** Hvor pennen er ved tiden t: { x, y, down, layer, event, drawn (antall ferdige streker) }. */
export function penAt(tl, t) {
  const i = eventIndexAt(tl, t);
  if (i < 0) return { x: 0, y: 0, down: false, layer: null, event: -1, drawn: 0 };
  if (i >= tl.events.length) return { x: 0, y: 0, down: false, layer: tl.events[tl.events.length - 1]?.layer ?? null, event: tl.events.length, drawn: tl.drawCount };
  const e = tl.events[i];
  const f = e.t1 > e.t0 ? Math.max(0, Math.min(1, (t - e.t0) / (e.t1 - e.t0))) : 1;
  let x, y;
  if (e.type === 'travel') {
    x = e.pl[0][0] + (e.pl[1][0] - e.pl[0][0]) * f;
    y = e.pl[0][1] + (e.pl[1][1] - e.pl[0][1]) * f;
  } else {
    const part = partialPolyline(e.pl, f);
    [x, y] = part[part.length - 1];
  }
  // Antall ferdige streker: løpenummeret til neste tegnestrek
  let drawn = tl.drawCount;
  for (let j = i; j < tl.events.length; j++) if (tl.events[j].type === 'draw') { drawn = tl.events[j].n; break; }
  return { x, y, down: e.type === 'draw', layer: e.layer, event: i, drawn, f };
}

/**
 * Tetthet: hvor mange ganger pennen går over hver rute (rutestørrelse cellMm).
 * Gir { cols, rows, cell, x0, y0, counts (Uint16Array), max, overlapShare (andel av streken som går over annen strek) }.
 */
export function densityGrid(layers, bounds, cellMm = 1) {
  const cell = Math.max(0.2, cellMm);
  const cols = Math.max(1, Math.ceil(bounds.w / cell));
  const rows = Math.max(1, Math.ceil(bounds.h / cell));
  const counts = new Uint16Array(cols * rows);
  const stamp = new Int32Array(cols * rows).fill(-1);
  let id = 0, samples = 0, over = 0;
  for (const layer of layers) {
    if (layer.screenOnly) continue;
    for (const pl of layer.polylines || []) {
      id++;
      for (let i = 1; i < pl.length; i++) {
        const [ax, ay] = pl[i - 1], [bx, by] = pl[i];
        const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (cell * 0.5)));
        for (let s = i === 1 ? 0 : 1; s <= steps; s++) {
          const x = ax + ((bx - ax) * s) / steps, y = ay + ((by - ay) * s) / steps;
          const c = Math.floor((x - bounds.x) / cell), r = Math.floor((y - bounds.y) / cell);
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const k = r * cols + c;
          // Samme strek teller bare én gang per rute
          if (stamp[k] === id) continue;
          samples++;
          if (counts[k] > 0) over++;
          stamp[k] = id;
          if (counts[k] < 65535) counts[k]++;
        }
      }
    }
  }
  let max = 0;
  for (const v of counts) if (v > max) max = v;
  return { cols, rows, cell, x0: bounds.x, y0: bounds.y, counts, max, overlapShare: samples ? over / samples : 0 };
}

/** Hvordan blekket ser ut for hver penntype (bare på skjermen). */
export function inkLook(penType) {
  const L = {
    ballpoint: { alpha: 0.8, widthK: 0.8, blob: 0, multiply: true, grain: 0.15 },
    fineliner: { alpha: 0.92, widthK: 1, blob: 0.2, multiply: true, grain: 0 },
    gel: { alpha: 0.95, widthK: 1, blob: 0.35, multiply: false, grain: 0 },
    marker: { alpha: 0.55, widthK: 1, blob: 0.6, multiply: true, grain: 0 },
    brushpen: { alpha: 0.7, widthK: 1, blob: 0.6, multiply: true, grain: 0.1 },
    pencil: { alpha: 0.45, widthK: 0.9, blob: 0, multiply: true, grain: 0.5 },
    fountain: { alpha: 0.75, widthK: 1, blob: 0.7, multiply: true, grain: 0 },
    dip: { alpha: 0.8, widthK: 1.1, blob: 0.9, multiply: true, grain: 0.05 },
    brush: { alpha: 0.45, widthK: 1, blob: 1, multiply: true, grain: 0.2 },
  };
  return L[penType] || { alpha: 0.85, widthK: 1, blob: 0.25, multiply: true, grain: 0.05 };
}

/** «1:05» eller «1:02:05». */
export function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}
