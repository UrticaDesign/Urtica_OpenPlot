// generators/brushStrokes.js
// Penselstrøk: korte, buede strøk som følger et felt. Laget for pensel, penselpenn og
// dyppepenn: hvert strøk trekkes i én retning og er kort nok til å males på én dypp.
// Bredde lages med flere tette parallelle linjer som blir kortere mot endene (spiss strøk).

export const meta = {
  id: 'brushStrokes',
  name: 'Penselstrøk',
  category: 'Pensel og maling',
  params: [
    { key: 'arrangement', label: 'Oppstilling', type: 'select', options: ['scatter', 'rows', 'ring', 'grass'], labels: { scatter: 'Spredt over flaten', rows: 'I rader (som vevd)', ring: 'I ring rundt midten', grass: 'Gress og siv (nedenfra)' }, default: 'scatter' },
    { key: 'direction', label: 'Retning', type: 'select', options: ['flow', 'horizontal', 'vertical', 'diagonal', 'radial'], labels: { flow: 'Følger et flytfelt', horizontal: 'Vannrett', vertical: 'Loddrett', diagonal: 'Skrått', radial: 'Ut fra midten' }, default: 'flow', showIf: (p) => p.arrangement !== 'grass' },
    { key: 'strokeCount', label: 'Antall strøk', type: 'range', min: 10, max: 1500, step: 5, default: 220 },
    { key: 'lengthMm', label: 'Lengde (mm)', type: 'range', min: 3, max: 150, step: 0.5, default: 28 },
    { key: 'lengthVariation', label: 'Variasjon i lengde', type: 'range', min: 0, max: 1, step: 0.01, default: 0.45 },
    { key: 'curvature', label: 'Krumning', type: 'range', min: 0, max: 1.5, step: 0.01, default: 0.45 },
    { key: 'flowScale', label: 'Flytfeltets størrelse (små ← → store virvler)', type: 'range', min: 0.002, max: 0.04, step: 0.001, default: 0.012, reverse: true, showIf: { direction: 'flow' } },
    { key: 'angleJitterDeg', label: 'Tilfeldig vinkel (°)', type: 'range', min: 0, max: 90, step: 1, default: 12 },
    { key: 'minGapMm', label: 'Minste avstand mellom strøk (mm)', type: 'range', min: 0, max: 15, step: 0.1, default: 2.5 },
    { type: 'heading', label: 'Strøkets bredde (flere linjer)' },
    { key: 'bodyLines', label: 'Linjer i hvert strøk', type: 'range', min: 1, max: 9, step: 1, default: 3 },
    { key: 'bodyWidthMm', label: 'Strøkets bredde (mm)', type: 'range', min: 0.2, max: 12, step: 0.1, default: 2.2, showIf: (p) => p.bodyLines > 1 },
    { key: 'taper', label: 'Spiss i endene', type: 'range', min: 0, max: 1, step: 0.01, default: 0.7, showIf: (p) => p.bodyLines > 1 },
    { key: 'dryBrush', label: 'Tørr pensel (luker i ytterlinjene)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.15, showIf: (p) => p.bodyLines > 1 },
    { key: 'colorMode', label: 'Farger (lag)', type: 'select', options: ['one', 'random', 'by-angle', 'by-position'], labels: { one: 'Én farge', random: 'Tilfeldig', 'by-angle': 'Etter retning', 'by-position': 'Etter høyde på arket' }, default: 'one' },
  ],
};

export function generate({ boundsMm: b, params: p, rng, noise, layerCount = 1 }) {
  const lc = Math.max(1, p.layerCount || layerCount || 1);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const R = Math.min(b.w, b.h) / 2;
  const s = p.flowScale ?? 0.012;
  const jitter = ((p.angleJitterDeg ?? 12) * Math.PI) / 180;
  const baseAngle = (x, y) => {
    switch (p.direction) {
      case 'horizontal': return 0;
      case 'vertical': return Math.PI / 2;
      case 'diagonal': return Math.PI / 4;
      case 'radial': return Math.atan2(y - cy, x - cx);
      default: return noise.fbm2(x * s, y * s, { octaves: 2 }) * Math.PI * 2;
    }
  };
  const seeds = [];
  const n = Math.round(p.strokeCount ?? 220);
  const placed = [];
  const gap = p.minGapMm ?? 2.5;
  for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
    let x, y, a;
    if (p.arrangement === 'rows') {
      const rows = Math.max(2, Math.round(Math.sqrt(n * (b.h / b.w))));
      const r = i % rows;
      y = b.y + ((r + 0.5) / rows) * b.h + rng.gaussian(0, b.h / rows / 8);
      x = b.x + rng.random() * b.w;
      a = (r % 2 ? 0.25 : -0.25) + baseAngle(x, y) * (p.direction === 'flow' ? 0.3 : 1);
    } else if (p.arrangement === 'ring') {
      const t = rng.random() * Math.PI * 2;
      const rr = R * (0.35 + 0.55 * Math.sqrt(rng.random()));
      x = cx + Math.cos(t) * rr;
      y = cy + Math.sin(t) * rr;
      a = t + Math.PI / 2 + (p.direction === 'radial' ? -Math.PI / 2 : 0);
    } else if (p.arrangement === 'grass') {
      x = b.x + rng.random() * b.w;
      y = b.y + b.h - rng.random() * b.h * 0.12;
      a = -Math.PI / 2 + rng.gaussian(0, 0.18);
    } else {
      x = b.x + rng.random() * b.w;
      y = b.y + rng.random() * b.h;
      a = baseAngle(x, y);
    }
    if (gap > 0 && placed.some(([px, py]) => Math.hypot(px - x, py - y) < gap)) continue;
    placed.push([x, y]);
    a += rng.gaussian(0, jitter);
    seeds.push({ x, y, a });
    i++;
  }

  const layers = Array.from({ length: lc }, (_, i) => ({ layerIndex: i, name: lc > 1 ? `Farge ${i + 1}` : 'Strøk', polylines: [] }));
  for (const sd of seeds) {
    const len0 = (p.lengthMm ?? 28) * (p.arrangement === 'grass' ? 1.8 : 1);
    const len = len0 * (1 - (p.lengthVariation ?? 0.45) * rng.random());
    const bend = (p.curvature ?? 0.45) * rng.gaussian(0, 1) * (p.arrangement === 'grass' ? 1.6 : 1);
    const spine = strokeSpine(sd, len, bend, p.direction === 'flow' && p.arrangement !== 'grass' ? baseAngle : null);
    const lines = body(spine, p, rng);
    let li = 0;
    if (lc > 1) {
      if (p.colorMode === 'random') li = Math.floor(rng.random() * lc);
      else if (p.colorMode === 'by-angle') li = Math.floor((((sd.a % Math.PI) + Math.PI) % Math.PI) / (Math.PI / lc)) % lc;
      else if (p.colorMode === 'by-position') li = Math.min(lc - 1, Math.floor(((sd.y - b.y) / b.h) * lc));
    }
    layers[li].polylines.push(...lines);
  }
  return layers.filter((l) => l.polylines.length);
}

// Midtlinjen: en jevn bue, eventuelt bøyd av flytfeltet underveis
function strokeSpine(sd, len, bend, field) {
  const steps = Math.max(6, Math.round(len / 1.2));
  const pts = [[sd.x, sd.y]];
  let a = sd.a;
  let x = sd.x, y = sd.y;
  const ds = len / steps;
  for (let i = 0; i < steps; i++) {
    if (field) a = a * 0.85 + field(x, y) * 0.15;
    a += (bend / steps) * 1.4;
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
    pts.push([x, y]);
  }
  // Sentrer rundt startpunktet så strøket ligger der det ble plassert
  const mx = (pts[pts.length - 1][0] - pts[0][0]) / 2, my = (pts[pts.length - 1][1] - pts[0][1]) / 2;
  return pts.map(([px, py]) => [px - mx, py - my]);
}

// Flere parallelle linjer; de ytterste blir kortere (spiss) og kan ha luker (tørr pensel)
function body(spine, p, rng) {
  const k = Math.max(1, Math.round(p.bodyLines ?? 3));
  if (k === 1) return [spine];
  const w = p.bodyWidthMm ?? 2.2;
  const taper = p.taper ?? 0.7;
  const dry = p.dryBrush ?? 0.15;
  const n = spine.length;
  const normals = spine.map((pt, i) => {
    const a = spine[Math.max(0, i - 1)], c = spine[Math.min(n - 1, i + 1)];
    const dx = c[0] - a[0], dy = c[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    return [-dy / L, dx / L];
  });
  const out = [];
  for (let j = 0; j < k; j++) {
    const off = (j / (k - 1) - 0.5) * w;
    const edge = Math.abs(off) / (w / 2); // 0 i midten, 1 ytterst
    const cut = taper * edge * 0.45;
    const i0 = Math.floor(cut * n * (0.6 + 0.4 * rng.random()));
    const i1 = n - 1 - Math.floor(cut * n * (0.6 + 0.4 * rng.random()));
    if (i1 - i0 < 2) continue;
    let cur = [];
    for (let i = i0; i <= i1; i++) {
      // Smalere mot endene: forskyvningen krymper
      const t = (i - i0) / Math.max(1, i1 - i0);
      const shrink = 1 - taper * 0.5 * Math.pow(Math.abs(t - 0.5) * 2, 2);
      const pt = [spine[i][0] + normals[i][0] * off * shrink, spine[i][1] + normals[i][1] * off * shrink];
      // Tørr pensel: luker i ytterlinjene, mest mot slutten av strøket
      if (dry > 0 && edge > 0.3 && rng.random() < dry * edge * t * 0.5) {
        if (cur.length >= 2) out.push(cur);
        cur = [];
        continue;
      }
      cur.push(pt);
    }
    if (cur.length >= 2) out.push(cur);
  }
  return out;
}
