// core/machine.js
// Felles hjelp for tegnemaskinene (Kategori 13): skaler en bane slik at den fyller tegneområdet,
// og del én lang bane i flere pennelag over tid. DOM-fri.

/** Skalerer (uten forvrengning) og sentrerer polylinjer i b, med fill = andel av plassen. */
export function fitToBounds(polylines, b, fill = 0.96) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const pl of polylines)
    for (const [x, y] of pl) {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  if (!Number.isFinite(x0)) return polylines;
  const k = Math.min((b.w * fill) / Math.max(1e-9, x1 - x0), (b.h * fill) / Math.max(1e-9, y1 - y0));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  return polylines.map((pl) => pl.map(([x, y]) => [bx + (x - cx) * k, by + (y - cy) * k]));
}

/** Skalerer rundt et fast senter (0,0) slik at radius maxR fyller den korteste halvsiden. */
export function fitCentered(polylines, b, maxR, fill = 0.96) {
  const k = ((Math.min(b.w, b.h) / 2) * fill) / Math.max(1e-9, maxR);
  const bx = b.x + b.w / 2;
  const by = b.y + b.h / 2;
  return polylines.map((pl) => pl.map(([x, y]) => [bx + x * k, by + y * k]));
}

/** Deler en bane i n like lange tidsbiter (n pennelag). Bitene overlapper med ett punkt. */
export function splitIntoLayers(pl, n, name = 'Del') {
  n = Math.max(1, Math.round(n));
  if (n === 1) return [{ layerIndex: 0, name: `${name}`, polylines: [pl] }];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * (pl.length - 1)) / n);
    const b = Math.floor(((i + 1) * (pl.length - 1)) / n);
    out.push({ layerIndex: i, name: `${name} ${i + 1}`, polylines: [pl.slice(a, b + 1)] });
  }
  return out;
}

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
