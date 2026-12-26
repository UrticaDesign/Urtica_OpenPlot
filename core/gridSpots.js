// core/gridSpots.js
// Deler arket i like ruter til flere motiver, med det antallet kolonner som gir størst motiv.

/** ratio: høyde delt på bredde for motivet. Gir midten og størrelsen på hver rute. */
export function gridSpots(b, n, ratio, air = 1) {
  let best = { h: 0, cols: 1 };
  for (let cols = 1; cols <= n; cols++) {
    const h = Math.min(b.h / Math.ceil(n / cols), (b.w / cols) * ratio);
    if (h > best.h) best = { h, cols };
  }
  const { cols } = best;
  const rows = Math.ceil(n / cols);
  const [w, h] = [b.w / cols, b.h / rows];
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    return { x: b.x + ((i % cols) + 0.5 + (cols - inRow) / 2) * w, y: b.y + (row + 0.5) * h, w: w * air, h: h * air };
  });
}
