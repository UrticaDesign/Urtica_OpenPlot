// generators/enso.js
// Ensō og penselsirkler: sirkler malt i ett strøk, med åpning, ujevn rundhet og
// tørre penselstriper. Laget for pensel og penselpenn, men fungerer med alle penner.
// Ensō er en sirkel fra zen-buddhistisk kalligrafi.

export const meta = {
  id: 'enso',
  name: 'Ensō og penselsirkler',
  category: 'Pensel og maling',
  params: [
    { key: 'layout', label: 'Oppstilling', type: 'select', options: ['one', 'grid', 'scatter', 'nested'], labels: { one: 'Én sirkel', grid: 'Rutenett', scatter: 'Spredt', nested: 'Inni hverandre' }, default: 'one' },
    { key: 'count', label: 'Antall', type: 'range', min: 2, max: 60, step: 1, default: 9, showIf: (p) => p.layout !== 'one' },
    { key: 'sizePct', label: 'Størrelse (%)', type: 'range', min: 10, max: 100, step: 1, default: 80 },
    { key: 'sizeVariation', label: 'Variasjon i størrelse', type: 'range', min: 0, max: 0.9, step: 0.01, default: 0.3, showIf: (p) => p.layout === 'scatter' },
    { key: 'openingDeg', label: 'Åpning (°)', type: 'range', min: -60, max: 120, step: 1, default: 25, help: 'Negativ verdi gir overlapp: strøket går forbi startpunktet.' },
    { key: 'startDeg', label: 'Start (°)', type: 'range', min: -180, max: 180, step: 1, default: -60 },
    { key: 'startVariationDeg', label: 'Variasjon i start (°)', type: 'range', min: 0, max: 180, step: 1, default: 40, showIf: (p) => p.layout !== 'one' },
    { key: 'wobble', label: 'Ujevn form', type: 'range', min: 0, max: 0.3, step: 0.005, default: 0.06 },
    { key: 'spiralMm', label: 'Spiral (mm innover per runde)', type: 'range', min: -20, max: 20, step: 0.1, default: 0 },
    { key: 'turns', label: 'Antall runder', type: 'range', min: 1, max: 6, step: 0.05, default: 1 },
    { type: 'heading', label: 'Penselens bredde' },
    { key: 'bristles', label: 'Linjer (hår i penselen)', type: 'range', min: 1, max: 15, step: 1, default: 5 },
    { key: 'widthMm', label: 'Strøkets bredde (mm)', type: 'range', min: 0.3, max: 25, step: 0.1, default: 5, showIf: (p) => p.bristles > 1 },
    { key: 'pressure', label: 'Trykk: bredere i starten', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6, showIf: (p) => p.bristles > 1 },
    { key: 'dryBrush', label: 'Tørr pensel mot slutten', type: 'range', min: 0, max: 1, step: 0.01, default: 0.45, showIf: (p) => p.bristles > 1 },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const items = [];
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const size = (p.sizePct ?? 80) / 100;
  const n = Math.round(p.count ?? 9);
  if (p.layout === 'grid') {
    const cols = Math.max(1, Math.round(Math.sqrt((n * b.w) / b.h)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const cw = b.w / cols, ch = b.h / rows;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols && items.length < n; i++) items.push({ x: b.x + (i + 0.5) * cw, y: b.y + (j + 0.5) * ch, r: (Math.min(cw, ch) / 2) * size });
  } else if (p.layout === 'scatter') {
    const base = Math.sqrt((b.w * b.h) / n) * 0.5 * size;
    for (let t = 0; t < n * 60 && items.length < n; t++) {
      const r = base * (1 - (p.sizeVariation ?? 0.3) * rng.random());
      const x = b.x + r + rng.random() * (b.w - 2 * r), y = b.y + r + rng.random() * (b.h - 2 * r);
      if (items.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 2)) continue;
      items.push({ x, y, r });
    }
  } else if (p.layout === 'nested') {
    const R = (Math.min(b.w, b.h) / 2) * size;
    for (let k = 0; k < n; k++) items.push({ x: cx, y: cy, r: R * (1 - k / n) });
  } else items.push({ x: cx, y: cy, r: (Math.min(b.w, b.h) / 2) * size });

  const polylines = [];
  items.forEach((it, k) => {
    const start = (((p.startDeg ?? -60) + (p.layout === 'one' ? 0 : rng.range(-1, 1) * (p.startVariationDeg ?? 40))) * Math.PI) / 180;
    polylines.push(...ensoStroke(it, start, p, rng, noise, k));
  });
  return [{ layerIndex: 0, name: 'Ensō', polylines }];
}

function ensoStroke(it, start, p, rng, noise, k) {
  const sweep = Math.PI * 2 * (p.turns ?? 1) - ((p.openingDeg ?? 25) * Math.PI) / 180;
  const steps = Math.max(40, Math.round((it.r * Math.abs(sweep)) / 1.2));
  const wob = p.wobble ?? 0.06;
  const spiral = p.spiralMm ?? 0;
  const spine = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = start + sweep * t;
    const rr = it.r * (1 + wob * noise.simplex2(Math.cos(a) * 0.8 + k * 7.1, Math.sin(a) * 0.8 + t * 0.5)) - (spiral * sweep * t) / (Math.PI * 2);
    spine.push([it.x + Math.cos(a) * rr, it.y + Math.sin(a) * rr]);
  }
  const m = Math.max(1, Math.round(p.bristles ?? 5));
  if (m === 1) return [spine];
  const w = p.widthMm ?? 5;
  const press = p.pressure ?? 0.6;
  const dry = p.dryBrush ?? 0.45;
  const out = [];
  for (let j = 0; j < m; j++) {
    const u = j / (m - 1) - 0.5; // -0.5 .. 0.5 over bredden
    let cur = [];
    const endAt = 1 - Math.abs(u) * dry * 0.9 * rng.random(); // ytterhårene slipper før
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (t > endAt) break;
      // Bredest i starten (trykk), smalner mot slutten
      const wt = w * (1 - press * t * 0.75);
      const a = start + sweep * t;
      const nx = Math.cos(a), ny = Math.sin(a);
      const q = [spine[i][0] + nx * u * wt, spine[i][1] + ny * u * wt];
      if (dry > 0 && t > 0.45 && rng.random() < dry * (t - 0.45) * 0.35 * (0.4 + Math.abs(u))) {
        if (cur.length >= 2) out.push(cur);
        cur = [];
        continue;
      }
      cur.push(q);
    }
    if (cur.length >= 2) out.push(cur);
  }
  return out;
}
