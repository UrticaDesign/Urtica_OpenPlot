// generators/modularCircle.js
// Gangetabell i sirkel og kurvesøm: rette linjer som til sammen danner kurver (omhyllinger).
// Gangetabellen: punkt i forbindes med punkt (i · faktor) mod n. Faktor 2 gir kardioiden,
// 3 nefroiden. Kurvesøm (Mary Everest Boole, ca. 1900): linjer mellom to akser eller
// mellom sidene i en mangekant gir parabler og stjerner.

export const meta = {
  id: 'modularCircle',
  name: 'Gangetabell og kurvesøm',
  category: 'Matematikk',
  seedless: true,
  params: [
    { key: 'mode', label: 'Type', type: 'select', options: ['times', 'stitch-polygon', 'stitch-axes', 'stitch-circle'], labels: { times: 'Gangetabell i sirkel (kardioide, nefroide …)', 'stitch-polygon': 'Kurvesøm i mangekant (stjerne)', 'stitch-axes': 'Kurvesøm mellom to akser (parabel)', 'stitch-circle': 'Kurvesøm i sirkel (fast hopp)' }, default: 'times' },
    { key: 'points', label: 'Antall punkter', type: 'range', min: 10, max: 600, step: 1, default: 200 },
    { key: 'factor', label: 'Faktor', type: 'range', min: 2, max: 100, step: 0.01, default: 2, showIf: { mode: 'times' } },
    { key: 'factorSteps', label: 'Flere faktorer oppå hverandre', type: 'range', min: 1, max: 6, step: 1, default: 1, showIf: { mode: 'times' } },
    { key: 'factorStep', label: 'Økning i faktor per lag', type: 'range', min: 0.01, max: 5, step: 0.01, default: 1, showIf: (p) => p.mode === 'times' && p.factorSteps > 1 },
    { key: 'jump', label: 'Hopp (antall punkter)', type: 'range', min: 2, max: 299, step: 1, default: 70, showIf: { mode: 'stitch-circle' } },
    { key: 'sides', label: 'Antall sider', type: 'range', min: 3, max: 12, step: 1, default: 6, showIf: { mode: 'stitch-polygon' } },
    { key: 'axesAngleDeg', label: 'Vinkel mellom aksene (°)', type: 'range', min: 20, max: 160, step: 1, default: 90, showIf: { mode: 'stitch-axes' } },
    { key: 'axesCopies', label: 'Antall hjørner rundt midten', type: 'range', min: 1, max: 12, step: 1, default: 4, showIf: { mode: 'stitch-axes' } },
    { key: 'showCircle', label: 'Tegn sirkelen / omrisset', type: 'checkbox', default: false },
    { key: 'sizePct', label: 'Størrelse (%)', type: 'range', min: 10, max: 100, step: 1, default: 92 },
  ],
};

const TAU = Math.PI * 2;

export function generate({ boundsMm: b, params: p, layerCount = 1 }) {
  const lc = Math.max(1, p.layerCount || layerCount || 1);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const R = (Math.min(b.w, b.h) / 2) * ((p.sizePct ?? 92) / 100);
  const n = Math.max(3, Math.round(p.points ?? 200));
  const layers = Array.from({ length: lc }, (_, i) => ({ layerIndex: i, name: lc > 1 ? `Lag ${i + 1}` : 'Linjer', polylines: [] }));
  const at = (i, m = n) => {
    const a = -Math.PI / 2 + (i / m) * TAU;
    return [cx + Math.cos(a) * R, cy + Math.sin(a) * R];
  };
  const circle = () => Array.from({ length: 241 }, (_, i) => at(i, 240));
  if (p.mode === 'times') {
    const steps = Math.max(1, Math.round(p.factorSteps ?? 1));
    for (let s = 0; s < steps; s++) {
      const f = (p.factor ?? 2) + s * (p.factorStep ?? 1);
      for (let i = 0; i < n; i++) {
        const j = (i * f) % n;
        if (Math.abs(j - i) < 1e-6) continue;
        layers[s % lc].polylines.push([at(i), at(j)]);
      }
    }
  } else if (p.mode === 'stitch-circle') {
    const k = Math.max(1, Math.round(p.jump ?? 70));
    for (let i = 0; i < n; i++) layers[i % lc].polylines.push([at(i), at(i + k)]);
  } else if (p.mode === 'stitch-polygon') {
    const S = Math.max(3, Math.round(p.sides ?? 6));
    const corners = Array.from({ length: S }, (_, i) => at(i, S));
    const per = Math.max(2, Math.round(n / S));
    for (let s = 0; s < S; s++) {
      const A = corners[s], B = corners[(s + 1) % S], C = corners[(s + 2) % S];
      for (let i = 0; i <= per; i++) {
        const t = i / per;
        const P = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
        const Q = [B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t];
        layers[s % lc].polylines.push([P, Q]);
      }
      if (p.showCircle) layers[0].polylines.push([A, B]);
    }
  } else {
    const copies = Math.max(1, Math.round(p.axesCopies ?? 4));
    const ang = ((p.axesAngleDeg ?? 90) * Math.PI) / 180;
    const per = Math.max(2, Math.round(n / copies));
    for (let c = 0; c < copies; c++) {
      const base = -Math.PI / 2 + (c / copies) * TAU;
      const a1 = base - ang / 2, a2 = base + ang / 2;
      const O = [cx, cy];
      const E1 = [cx + Math.cos(a1) * R, cy + Math.sin(a1) * R];
      const E2 = [cx + Math.cos(a2) * R, cy + Math.sin(a2) * R];
      for (let i = 0; i <= per; i++) {
        const t = i / per;
        layers[c % lc].polylines.push([[O[0] + (E1[0] - O[0]) * t, O[1] + (E1[1] - O[1]) * t], [O[0] + (E2[0] - O[0]) * (1 - t), O[1] + (E2[1] - O[1]) * (1 - t)]]);
      }
      if (p.showCircle) layers[0].polylines.push([E1, O, E2]);
    }
  }
  if (p.showCircle && (p.mode === 'times' || p.mode === 'stitch-circle')) layers[0].polylines.push(circle());
  return layers.filter((l) => l.polylines.length);
}
