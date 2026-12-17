// core/lineEraser.js
// Viskelær for linjer i alle algoritmer: merker (sirkler i mm på arket) som enten klipper bort det
// som ligger under penselen, eller fjerner hele linjer som berøres (klikk). Brukes på ferdig resultat,
// så det går raskt og ikke krever ny beregning. DOM-fri.

const STEP = 0.25; // mm mellom prøvepunkter langs en linje når den klippes

function markGrid(marks) {
  let cell = 4;
  for (const m of marks) cell = Math.max(cell, m[2] * 2);
  const g = new Map();
  for (const m of marks) {
    const [x, y, r] = m;
    for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
      for (let j = Math.floor((y - r) / cell); j <= Math.floor((y + r) / cell); j++) {
        const k = `${i},${j}`;
        if (!g.has(k)) g.set(k, []);
        g.get(k).push(m);
      }
  }
  return { cell, g };
}

function hit(grid, x, y, whole) {
  const list = grid.g.get(`${Math.floor(x / grid.cell)},${Math.floor(y / grid.cell)}`);
  if (!list) return false;
  for (const m of list) if (!!m[3] === whole && (x - m[0]) ** 2 + (y - m[1]) ** 2 <= m[2] * m[2]) return true;
  return false;
}

/** Klipper bort deler av en linje som ligger i et merke. */
function cutPolyline(pl, grid) {
  const out = [];
  let cur = [];
  const push = (pt, inside) => {
    if (inside) {
      if (cur.length > 1) out.push(cur);
      cur = [];
    } else cur.push(pt);
  };
  for (let i = 0; i < pl.length; i++) {
    const b = pl[i];
    if (i === 0) {
      push(b, hit(grid, b[0], b[1], false));
      continue;
    }
    const a = pl[i - 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / STEP));
    let anyIn = false;
    for (let k = 1; k <= n && !anyIn; k++) anyIn = hit(grid, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, false);
    if (!anyIn) {
      cur.push(b);
      continue;
    }
    for (let k = 1; k <= n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      push(p, hit(grid, p[0], p[1], false));
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

function touches(pl, grid) {
  for (let i = 0; i < pl.length; i++) {
    const b = pl[i];
    if (hit(grid, b[0], b[1], true)) return true;
    if (i) {
      const a = pl[i - 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.ceil(L / 0.5);
      for (let k = 1; k < n; k++) if (hit(grid, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, true)) return true;
    }
  }
  return false;
}

/**
 * marks: [[xMm, yMm, rMm, whole?], ...]. whole = fjern hele linjer som berøres; ellers klipp.
 * Returnerer nye lag (de opprinnelige endres ikke).
 */
export function applyEraseMarks(layers, marks) {
  if (!marks?.length) return layers;
  const grid = markGrid(marks);
  const anyWhole = marks.some((m) => m[3]);
  const anyCut = marks.some((m) => !m[3]);
  return layers.map((l) => {
    let pls = l.polylines;
    if (anyWhole) pls = pls.filter((pl) => !touches(pl, grid));
    if (anyCut) pls = pls.flatMap((pl) => cutPolyline(pl, grid));
    return { ...l, polylines: pls };
  });
}
