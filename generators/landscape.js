// generators/landscape.js
// Fiktive landskap i perspektiv (Kategori 12 #3): fjellrygger i lag fra bakgrunn til forgrunn med
// ekte skjult linjefjerning, skravering på skyggesiden, sol eller måne, grantrær langs ryggene
// og en vannflate med speilingsstreker.

export const meta = {
  id: 'landscape',
  name: 'Landskap i perspektiv',
  category: 'Prosedyrelle verdener',
  params: [
    { key: 'ridgeLayers', label: 'Antall fjellrygger', type: 'range', min: 3, max: 12, step: 1, default: 7 },
    { key: 'jaggedness', label: 'Taggethet', type: 'range', min: 0.1, max: 1, step: 0.01, default: 0.55 },
    { key: 'perspectiveScale', label: 'Perspektiv (forgrunn større)', type: 'range', min: 0.5, max: 2, step: 0.05, default: 1.2 },
    { key: 'mountainHeightPct', label: 'Fjellhøyde (% av arket)', type: 'range', min: 5, max: 50, step: 1, default: 22 },
    { key: 'shadeMountains', label: 'Skravering på skyggesiden', type: 'checkbox', default: true },
    { key: 'hatchSpacingMm', label: 'Avstand i skraveringen (mm)', type: 'range', min: 0.5, max: 2.5, step: 0.05, default: 0.9, showIf: (p) => p.shadeMountains || (p.sunMoonPosition !== 'none' && p.sunStyle === 'rings') },
    { key: 'sunMoonPosition', label: 'Sol eller måne', type: 'select', options: ['none', 'left', 'center', 'right'], labels: { none: 'Ingen', left: 'Til venstre', center: 'I midten', right: 'Til høyre' }, default: 'right' },
    { key: 'sunStyle', label: 'Solens stil', type: 'select', options: ['rings', 'rays', 'stipple'], labels: { rings: 'Konsentriske ringer', rays: 'Stråler', stipple: 'Prikker' }, default: 'rings', showIf: { sunMoonPosition: '!none' } },
    { key: 'sunRadiusMm', label: 'Solens radius (mm)', type: 'range', min: 5, max: 30, step: 0.5, default: 14, showIf: { sunMoonPosition: '!none' } },
    { key: 'includeTrees', label: 'Grantrær langs ryggene', type: 'checkbox', default: true },
    { key: 'treeDensity', label: 'Tetthet av trær', type: 'range', min: 0, max: 1, step: 0.01, default: 0.45, showIf: { includeTrees: true } },
    { key: 'waterReflectionRatio', label: 'Vann i forgrunnen (andel)', type: 'range', min: 0, max: 0.4, step: 0.01, default: 0.22 },
  ],
};

const STEP = 0.4; // mm mellom samplingspunktene langs x

/** Deler en polylinje i synlige biter: et punkt er synlig når y < horizon(x). */
function visibleParts(pts, horizon, x0) {
  const out = [];
  let cur = [];
  for (const [x, y] of pts) {
    const i = Math.round((x - x0) / STEP);
    const h = horizon[Math.max(0, Math.min(horizon.length - 1, i))];
    if (y < h - 0.05) cur.push([x, y]);
    else {
      if (cur.length > 1) out.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const n = Math.max(2, Math.round(p.ridgeLayers));
  const cols = Math.ceil(b.w / STEP) + 1;
  const xs = Array.from({ length: cols }, (_, i) => b.x + Math.min(b.w, i * STEP));
  const waterY = b.y + b.h * (1 - p.waterReflectionRatio);
  const groundY = p.waterReflectionRatio > 0 ? waterY : b.y + b.h;
  const topY = b.y + b.h * 0.18;
  const maxAmp = (b.h * p.mountainHeightPct) / 100;
  const horizon = new Float32Array(cols).fill(groundY + 1e-3);
  const ridgeLines = [];
  const hatch = [];
  const trees = [];
  const lightLeft = p.sunMoonPosition !== 'right';

  // Forgrunn først (nederst), så bakover; horisonten er det høyeste som allerede dekker
  for (let r = n - 1; r >= 0; r--) {
    const depth = r / (n - 1); // 0 = bakerst, 1 = forrest
    const persp = 0.45 + depth * 0.55 * p.perspectiveScale;
    const base = topY + (groundY - topY) * (0.25 + 0.75 * depth ** 0.9);
    const amp = maxAmp * persp * rng.range(0.7, 1.1);
    const freq = (0.012 + 0.01 * (1 - depth)) / Math.max(0.5, persp);
    const off = rng.range(0, 1000);
    const ys = xs.map((x) => {
      const v = noise.fbm2(x * freq + off, r * 7.3, { octaves: 3 + Math.round(p.jaggedness * 4), persistence: 0.35 + p.jaggedness * 0.3 });
      const ridged = 1 - Math.abs(noise.simplex2(x * freq * 2.1 + off, r * 3.1));
      const vv = Math.max(-1, Math.min(1, v * 1.9));
      return Math.min(groundY, base - amp * (0.5 + 0.5 * vv) - amp * 0.18 * p.jaggedness * ridged);
    });
    const pts = xs.map((x, i) => [x, ys[i]]);
    ridgeLines.push(...visibleParts(pts, horizon, b.x));

    // Skravering: korte loddrette streker på bakkene som vender bort fra lyset
    if (p.shadeMountains) {
      const every = Math.max(1, Math.round(p.hatchSpacingMm / STEP));
      for (let i = 1; i < cols - 1; i += every) {
        const slope = (ys[i + 1] - ys[i - 1]) / (2 * STEP);
        const shadow = lightLeft ? slope < -0.2 : slope > 0.2;
        if (!shadow) continue;
        const len = Math.min(amp * 0.22, Math.abs(slope) * 4 + 0.8);
        const y0 = ys[i] + 0.3;
        const y1 = Math.min(y0 + len * rng.range(0.6, 1), horizon[i] - 0.05);
        if (y1 - y0 > 0.4 && y0 < horizon[i]) hatch.push(i % 2 ? [[xs[i], y0], [xs[i], y1]] : [[xs[i], y1], [xs[i], y0]]);
      }
    }

    // Grantrær langs ryggen (bare de fremste lagene, der de er store nok)
    const treeTops = [];
    if (p.includeTrees && depth > 0.3 && p.treeDensity > 0) {
      const size = 2 + 5 * depth * persp;
      for (let i = 2; i < cols - 2; i++) {
        if (rng.random() > p.treeDensity * 0.08 * (STEP / 0.4)) continue;
        const x = xs[i];
        const y = ys[i] + size * 0.15;
        if (y >= horizon[i]) continue;
        const h = size * rng.range(0.8, 1.3);
        const w = h * 0.38;
        // Gran: sikksakk-silhuett i tre etasjer
        const t = [[x - w, y], [x - w * 0.35, y - h * 0.35], [x - w * 0.75, y - h * 0.33], [x - w * 0.25, y - h * 0.66], [x - w * 0.5, y - h * 0.64], [x, y - h], [x + w * 0.5, y - h * 0.64], [x + w * 0.25, y - h * 0.66], [x + w * 0.75, y - h * 0.33], [x + w * 0.35, y - h * 0.35], [x + w, y]];
        const dense = [];
        for (let k = 1; k < t.length; k++) {
          const [ax, ay] = t[k - 1];
          const [bx, by] = t[k];
          const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.3));
          for (let j = k === 1 ? 0 : 1; j <= m; j++) dense.push([ax + ((bx - ax) * j) / m, ay + ((by - ay) * j) / m]);
        }
        trees.push(...visibleParts(dense, horizon, b.x));
        treeTops.push([x, w, h, y]);
        i += Math.ceil((w * 1.6) / STEP);
      }
    }
    for (let i = 0; i < cols; i++) horizon[i] = Math.min(horizon[i], ys[i]);
    for (const [x, w, h, y] of treeTops) {
      const i0 = Math.max(0, Math.floor((x - w - b.x) / STEP));
      const i1 = Math.min(cols - 1, Math.ceil((x + w - b.x) / STEP));
      for (let i = i0; i <= i1; i++) horizon[i] = Math.min(horizon[i], y - h * (1 - Math.abs(xs[i] - x) / w));
    }
  }

  // Sol/måne bak fjellene
  const sky = [];
  if (p.sunMoonPosition !== 'none') {
    const sx = b.x + b.w * { left: 0.25, center: 0.5, right: 0.75 }[p.sunMoonPosition];
    const sy = topY + maxAmp * 0.3;
    const R = p.sunRadiusMm;
    const circ = (r) => {
      const m = Math.max(24, Math.ceil((2 * Math.PI * r) / 0.4));
      return Array.from({ length: m + 1 }, (_, k) => [sx + r * Math.cos((k / m) * Math.PI * 2), sy + r * Math.sin((k / m) * Math.PI * 2)]);
    };
    const parts = [];
    if (p.sunStyle === 'rings') for (let r = R; r > 0.3; r -= Math.max(0.6, p.hatchSpacingMm)) parts.push(circ(r));
    else if (p.sunStyle === 'rays') {
      parts.push(circ(R * 0.6));
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const r0 = R * 0.72;
        const r1 = R * (k % 2 ? 0.9 : 1.05);
        const seg = [];
        for (let t = 0; t <= 6; t++) seg.push([sx + Math.cos(a) * (r0 + ((r1 - r0) * t) / 6), sy + Math.sin(a) * (r0 + ((r1 - r0) * t) / 6)]);
        parts.push(seg);
      }
    } else {
      parts.push(circ(R));
      for (let k = 0; k < R * R * 2.2; k++) {
        const rr = R * Math.sqrt(rng.random()) * 0.95;
        const a = rng.range(0, Math.PI * 2);
        const x = sx + rr * Math.cos(a);
        const y = sy + rr * Math.sin(a);
        parts.push([[x, y], [x + 0.15, y]]);
      }
    }
    for (const pl of parts) sky.push(...visibleParts(pl.map(([x, y]) => [Math.max(b.x, Math.min(b.x + b.w, x)), Math.max(b.y, y)]), horizon, b.x));
  }

  // Vann: vannlinje og brutte speilingsstreker der fjellene speiles
  const water = [];
  if (p.waterReflectionRatio > 0) {
    water.push([[b.x, waterY], [b.x + b.w, waterY]]);
    let d = 1.2;
    let k = 0;
    while (waterY + d < b.y + b.h - 0.3) {
      const y = waterY + d;
      let cur = [];
      for (let i = 0; i < cols; i++) {
        // Speilet punkt: dekket av terreng over vannlinjen i samme avstand?
        const mirrored = waterY - d * 1.15;
        const inRefl = horizon[i] <= mirrored;
        const gap = noise.simplex2(xs[i] * 0.12, k * 1.7) > 0.5 - k * 0.04;
        if (inRefl && !gap) cur.push([xs[i], y]);
        else {
          if (cur.length > 1 && cur[cur.length - 1][0] - cur[0][0] > 0.8) water.push(k % 2 ? cur.reverse() : cur);
          cur = [];
        }
      }
      if (cur.length > 1) water.push(cur);
      k++;
      d += 0.9 + d * 0.14;
    }
  }

  return [
    { layerIndex: 0, name: 'Fjellrygger', polylines: [...ridgeLines, ...trees] },
    { layerIndex: 1, name: 'Skravering', polylines: hatch },
    { layerIndex: 2, name: 'Sol og vann', polylines: [...sky, ...water] },
  ].filter((l) => l.polylines.length);
}
