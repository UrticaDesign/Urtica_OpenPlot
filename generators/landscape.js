// generators/landscape.js
// Fiktive landskap i perspektiv (Kategori 12 #3).
// 3D-terreng: et erodert høydefelt (ridged fBm der bratte partier dempes, som renner og rygger)
// sett i ekte perspektiv. Terrenget rasteriseres i en dybdebuffer, og alle streker (rygger og
// silhuetter, tverrsnitt, høydekurver, skravering langs fallinjen, trær, skyer og sol) beholdes bare
// der de er synlige. Luftperspektiv: færre og glissere streker langt borte.
// Fjellrygger i lag: den enkle, grafiske varianten (lag fra bakgrunn til forgrunn med skjult linje).

import { createDepthBuffer, fillTriangle } from '../core/raster.js';
import { isolines } from '../core/marchingSquares.js';

export const meta = {
  id: 'landscape',
  name: 'Landskap i perspektiv',
  category: 'Prosedyrelle verdener',
  params: [
    { key: 'landStyle', label: 'Type landskap', type: 'select', options: ['terrain', 'layers'], labels: { terrain: '3D-terreng (erodert, med luftperspektiv)', layers: 'Fjellrygger i lag (enkel, grafisk)' }, default: 'terrain' },
    { key: 'terrainType', label: 'Terreng', type: 'select', options: ['alpine', 'hills', 'fjord', 'mesa', 'dunes', 'volcano'], labels: { alpine: 'Alpine fjell (erodert)', hills: 'Bølgende åser', fjord: 'Fjord og dal med vann', mesa: 'Platåfjell og canyon', dunes: 'Sanddyner', volcano: 'Vulkan' }, default: 'alpine', showIf: { landStyle: 'terrain' } },
    { key: 'horizonPct', label: 'Horisont (% fra toppen)', type: 'range', min: 15, max: 75, step: 1, default: 38, showIf: { landStyle: 'terrain' } },
    { key: 'viewDistance', label: 'Hvor langt man ser', type: 'range', min: 5, max: 60, step: 1, default: 24, showIf: { landStyle: 'terrain' } },
    { key: 'mountainHeightPct', label: 'Fjellhøyde (% av arket)', type: 'range', min: 5, max: 60, step: 1, default: 22 },
    { key: 'featureScale', label: 'Størrelse på formene', type: 'range', min: 0.3, max: 3, step: 0.05, default: 1, showIf: { landStyle: 'terrain' } },
    { key: 'jaggedness', label: 'Taggethet', type: 'range', min: 0.1, max: 1, step: 0.01, default: 0.45 },
    { key: 'erosion', label: 'Erosjon (renner og rygger)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.6, showIf: { landStyle: 'terrain' } },
    { key: 'valleyDepth', label: 'Dal mot betrakteren', type: 'range', min: 0, max: 1, step: 0.01, default: 0.45, showIf: { landStyle: 'terrain' } },
    { key: 'foregroundFlat', label: 'Lavere forgrunn', type: 'range', min: 0, max: 1, step: 0.01, default: 0.7, showIf: { landStyle: 'terrain' } },
    { key: 'waterLevel', label: 'Vannstand', type: 'range', min: 0, max: 0.5, step: 0.01, default: 0.06, showIf: { landStyle: 'terrain' } },
    { key: 'headingLines', label: 'Streker i terrenget', type: 'heading', showIf: { landStyle: 'terrain' } },
    { key: 'drawRidges', label: 'Rygger og silhuetter', type: 'checkbox', default: true, showIf: { landStyle: 'terrain' } },
    { key: 'drawRows', label: 'Tverrlinjer (snitt på tvers)', type: 'checkbox', default: false, showIf: { landStyle: 'terrain' } },
    { key: 'rowSpacingMm', label: 'Tverrlinjer: avstand nærmest (mm)', type: 'range', min: 0.5, max: 8, step: 0.1, default: 2.2, showIf: { landStyle: 'terrain', drawRows: true } },
    { key: 'drawContours', label: 'Høydekurver', type: 'checkbox', default: false, showIf: { landStyle: 'terrain' } },
    { key: 'contourCount', label: 'Høydekurver: antall', type: 'range', min: 4, max: 80, step: 1, default: 20, showIf: { landStyle: 'terrain', drawContours: true } },
    { key: 'shadeMountains', label: 'Skravering på skyggesiden', type: 'checkbox', default: true },
    { key: 'hatchSpacingMm', label: 'Avstand i skraveringen (mm)', type: 'range', min: 0.5, max: 2.5, step: 0.05, default: 0.9, showIf: (p) => p.shadeMountains || (p.sunMoonPosition !== 'none' && p.sunStyle === 'rings') },
    { key: 'haze', label: 'Luftperspektiv (færre streker langt borte)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.55, showIf: { landStyle: 'terrain' } },
    { key: 'skyStyle', label: 'Himmel', type: 'select', options: ['none', 'clouds', 'lines', 'both'], labels: { none: 'Tom', clouds: 'Skyer', lines: 'Vannrette streker', both: 'Skyer og streker' }, default: 'clouds', showIf: { landStyle: 'terrain' } },
    { key: 'cloudCount', label: 'Antall skyer', type: 'range', min: 1, max: 12, step: 1, default: 4, showIf: { landStyle: 'terrain', skyStyle: (v) => v === 'clouds' || v === 'both' } },
    { key: 'ridgeLayers', label: 'Antall fjellrygger', type: 'range', min: 3, max: 12, step: 1, default: 7, showIf: { landStyle: 'layers' } },
    { key: 'perspectiveScale', label: 'Perspektiv (forgrunn større)', type: 'range', min: 0.5, max: 2, step: 0.05, default: 1.2, showIf: { landStyle: 'layers' } },
    { key: 'sunMoonPosition', label: 'Sol eller måne', type: 'select', options: ['none', 'left', 'center', 'right'], labels: { none: 'Ingen', left: 'Til venstre', center: 'I midten', right: 'Til høyre' }, default: 'right' },
    { key: 'sunStyle', label: 'Solens stil', type: 'select', options: ['rings', 'rays', 'stipple'], labels: { rings: 'Konsentriske ringer', rays: 'Stråler', stipple: 'Prikker' }, default: 'rings', showIf: { sunMoonPosition: '!none' } },
    { key: 'sunRadiusMm', label: 'Solens radius (mm)', type: 'range', min: 5, max: 30, step: 0.5, default: 14, showIf: { sunMoonPosition: '!none' } },
    { key: 'includeTrees', label: 'Grantrær', type: 'checkbox', default: true },
    { key: 'treeDensity', label: 'Tetthet av trær', type: 'range', min: 0, max: 1, step: 0.01, default: 0.45, showIf: { includeTrees: true } },
    { key: 'treeSize', label: 'Størrelse på trærne', type: 'range', min: 0.3, max: 3, step: 0.05, default: 1, showIf: { includeTrees: true, landStyle: 'terrain' } },
    { key: 'waterReflectionRatio', label: 'Vann i forgrunnen (andel)', type: 'range', min: 0, max: 0.4, step: 0.01, default: 0.22, showIf: { landStyle: 'layers' } },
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

function generateLayers({ boundsMm: b, params: p, rng, noise }) {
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

export function generate(ctx) {
  return ctx.params.landStyle === 'layers' ? generateLayers(ctx) : generateTerrain(ctx);
}

// ---------------------------------------------------------------- 3D-terreng

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Høydefunksjon h(x, z) i verdensenheter for valgt terrengtype. */
export function makeTerrain(p, noise, rng, D, A, fpx = 100) {
  const ox = rng.range(-400, 400), oz = rng.range(-400, 400);
  const f0 = 1 / (D * 0.2 * Math.max(0.2, p.featureScale));
  const octaves = 3 + Math.round(p.jaggedness * 3);
  const pers = 0.32 + 0.18 * p.jaggedness;
  let normAll = 0;
  for (let o = 0, a = 1; o < octaves; o++, a *= pers) normAll += a;
  const ero = 1.5 * p.erosion;
  const eps = 0.01;
  // Erodert, ridget fBm: bratte partier (stor akkumulert gradient) får mindre detalj, slik at
  // ryggene blir skarpe og dalene glatte, omtrent som ekte erosjon
  const eroded = (x, z, ridged = true) => {
    let h = 0, amp = 1, fr = f0, gx = 0, gz = 0;
    for (let o = 0; o < octaves; o++) {
      // Detaljer som blir smalere enn ca. 2 mm på arket, tas ikke med (luftperspektiv, ingen nåler)
      if (o > 1 && fpx / (fr * Math.max(1, z)) < 4.5) break;
      const X = x * fr + ox + o * 31.7, Z = z * fr + oz - o * 17.3;
      const n = noise.simplex2(X, Z);
      const nx = (noise.simplex2(X + eps, Z) - n) / eps;
      const nz = (noise.simplex2(X, Z + eps) - n) / eps;
      let v, dx, dz;
      if (ridged) {
        // Avrundet |n| (ingen knivskarpe rygger som blir til nåler i silhuetten)
        const sq = Math.sqrt(n * n + 0.03);
        const r = Math.max(0, 1.17 - sq) / 1.17;
        const dn = -n / sq / 1.17;
        v = r * r;
        dx = 2 * r * dn * nx;
        dz = 2 * r * dn * nz;
      } else {
        v = 0.5 + 0.5 * n;
        dx = 0.5 * nx;
        dz = 0.5 * nz;
      }
      // Dempingen bruker den glatte støygradienten (ikke ryggens), så toppene ikke får nåler
      gx += nx * amp * 0.5;
      gz += nz * amp * 0.5;
      void dx; void dz;
      h += (amp * v) / (1 + ero * (gx * gx + gz * gz));
      amp *= pers;
      fr *= 2.03;
    }
    return h / normAll;
  };
  const fbm = (x, z, oct = 4) => noise.fbm2(x * f0 + ox * 0.7, z * f0 + oz * 0.7, { octaves: oct, persistence: 0.5 });
  const meander = (z) => D * 0.05 * Math.sin(z * 0.18 + ox) + D * 0.03 * Math.sin(z * 0.41 + oz);
  const type = p.terrainType;
  return (x, z) => {
    let h;
    if (type === 'hills') h = Math.pow(0.5 + 0.5 * fbm(x, z, 4), 1.6) * 0.75;
    else if (type === 'dunes') {
      // Tverrdyner: rygger på tvers av vinden, slak lo-side og bratt le-side, med slyngede rygger
      const w = fbm(x * 0.8, z * 0.8, 3);
      const ph = (z * 0.9 + x * 0.35) * f0 * 3.2 + w * 1.4;
      const d = ph - Math.floor(ph);
      const prof = d < 0.78 ? d / 0.78 : (1 - d) / 0.22;
      const amp = 0.55 + 0.45 * (0.5 + 0.5 * fbm(x * 0.5 + 40, z * 0.5, 2));
      h = 0.28 * smooth(0, 1, prof) * amp + 0.05;
    } else if (type === 'mesa') {
      const base = eroded(x, z, false);
      const steps = 4;
      const t = base * steps * 1.3;
      const fl = Math.floor(t);
      h = (fl + smooth(0.78, 1, t - fl)) / (steps * 1.3);
    } else if (type === 'volcano') {
      const cx = 0, cz = D * 0.55;
      const r = Math.hypot(x - cx, z - cz) / (D * 0.22 * p.featureScale);
      const cone = Math.max(0, 1 - r) ** 1.4;
      const crater = r < 0.12 ? (0.12 - r) * 2.5 : 0;
      h = Math.max(cone * 1.05 - crater, 0.06 + 0.3 * eroded(x, z));
      h += 0.06 * eroded(x * 2, z * 2) * cone;
    } else {
      // Fjellmassiver (stor skala) med erodert detalj oppå
      const macro = smooth(0.2, 0.85, 0.5 + 0.5 * noise.fbm2(x * f0 * 0.45 + oz, z * f0 * 0.45 + ox, { octaves: 3, persistence: 0.5 }));
      const e = eroded(x, z);
      h = macro * (0.3 + 0.7 * e) + 0.12 * e;
    }
    h *= { alpine: 2, fjord: 2, hills: 1.4, mesa: 1.6, dunes: 1.5, volcano: 1 }[type] ?? 1;
    // Dal som slynger seg mot betrakteren (fjord: dypere og bredere)
    const vd = type === 'fjord' ? Math.max(0.75, p.valleyDepth) : p.valleyDepth;
    if (vd > 0) {
      const vw = (type === 'fjord' ? 0.16 : 0.1) * (1 + z * 0.12) * Math.max(0.3, p.featureScale);
      const v = smooth(0, vw, Math.abs(x - meander(z)));
      h *= 1 - vd * (1 - v);
    }
    // Lavere forgrunn, høye fjell i bakgrunnen
    const fg = 1 - p.foregroundFlat * (1 - smooth(1, D * 0.55, z));
    return Math.max(0, h * fg) * A;
  };
}

/** Synlige biter med relativ toleranse i w (w = 1/avstand). Punktene er [x, y, w]. */
function visRuns(buf, pts, relTol = 0.012, stepMm = 0.3, minRunMm = 0.5) {
  const out = [];
  let run = null, runLen = 0;
  const flush = () => {
    if (run && run.length >= 2 && runLen >= minRunMm) out.push(run);
    run = null;
    runLen = 0;
  };
  const sample = (x, y) => {
    const ci = Math.floor((x - buf.x0) / buf.cell), cj = Math.floor((y - buf.y0) / buf.cell);
    let m = Infinity;
    for (let j = cj - 1; j <= cj + 1; j++)
      for (let i = ci - 1; i <= ci + 1; i++) {
        const v = i < 0 || j < 0 || i >= buf.W || j >= buf.H ? -Infinity : buf.w[j * buf.W + i];
        if (v < m) m = v;
      }
    return m;
  };
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, ay, aw] = pts[s];
    const [bx, by, bw] = pts[s + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / stepMm));
    for (let k = s === 0 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t, w = aw + (bw - aw) * t;
      if (w >= sample(x, y) - w * relTol) {
        if (run) {
          const l = run[run.length - 1];
          runLen += Math.hypot(x - l[0], y - l[1]);
          if (k === n || Math.abs((x - l[0]) * (by - ay) - (y - l[1]) * (bx - ax)) > 1e-9 || run.length < 2) run.push([x, y]);
          else run[run.length - 1] = [x, y];
        } else run = [[x, y]];
      } else flush();
    }
  }
  flush();
  return out;
}

function generateTerrain({ boundsMm: b, params: p, rng, noise, progress }) {
  const D = Math.max(4, p.viewDistance);
  const f = b.w / 1.8; // mm per enhet på avstand 1 (halve bredden dekker 0.9 enheter)
  const cx = b.x + b.w / 2;
  const hy = b.y + (b.h * p.horizonPct) / 100;
  const camH = ((b.y + b.h - hy) * 1) / f; // bakken nærmest ligger i nederkant
  const A = ((p.mountainHeightPct / 100) * b.h * (D * 0.55)) / f;
  const H = makeTerrain(p, noise, rng, D, A, f);
  const wl = p.terrainType === 'dunes' ? 0 : p.waterLevel * A * 0.5;
  const surf = (x, z) => Math.max(wl, H(x, z));
  const U = ((b.w / 2) / f) * 1.04;
  const sxOf = (u) => cx + f * u;
  const syOf = (y, z) => hy - (f * (y - camH)) / z;

  // Rutenett i (u, z): u = x/z gir jevn oppløsning på skjermen
  const NU = Math.max(60, Math.min(320, Math.round(b.w / 0.9)));
  const NZ = 240;
  const zAt = (k) => Math.exp((Math.log(D) * k) / (NZ - 1)); // 1 … D
  const uAt = (i) => -U + (2 * U * i) / (NU - 1);
  const Hg = new Float32Array(NU * NZ);
  for (let k = 0; k < NZ; k++) {
    const z = zAt(k);
    for (let i = 0; i < NU; i++) Hg[k * NU + i] = H(uAt(i) * z, z);
    if (k % 40 === 0) progress?.(0.3 * (k / NZ));
  }
  const S = (i, k) => {
    const z = zAt(k);
    return [sxOf(uAt(i)), syOf(Math.max(wl, Hg[k * NU + i]), z), 1 / z];
  };

  // Dybdebuffer: terrenget (og vannflaten), så trær, skyer og sol som flate figurer
  const top = Math.min(b.y, hy - (f * (A * 1.2)) / 2);
  const buf = createDepthBuffer({ x: b.x, y: top, w: b.w, h: b.y + b.h - top }, 0.3);
  for (let k = 0; k + 1 < NZ; k++)
    for (let i = 0; i + 1 < NU; i++) {
      const a = S(i, k), c = S(i + 1, k), d = S(i, k + 1), e = S(i + 1, k + 1);
      fillTriangle(buf, a, c, d);
      fillTriangle(buf, c, e, d);
    }
  progress?.(0.45);

  const haze = p.haze;
  const far = (z) => (z - 1) / (D - 1); // 0 nær … 1 langt borte
  const land = [], shade = [], sky = [], water = [], trees = [];

  // Lys fra solsiden, litt bakfra
  const L0 = p.sunMoonPosition === 'right' ? [0.75, 0.6, 0.25] : p.sunMoonPosition === 'center' ? [0.1, 0.7, 0.7] : [-0.75, 0.6, 0.25];
  const Ll = Math.hypot(...L0);
  const L = L0.map((v) => v / Ll);
  const normalAt = (x, z) => {
    const e = 0.004 * z;
    const dx = (surf(x + e, z) - surf(x - e, z)) / (2 * e);
    const dz = (surf(x, z + e) - surf(x, z - e)) / (2 * e);
    const n = [-dx, 1, -dz];
    const l = Math.hypot(...n);
    return [n[0] / l, n[1] / l, n[2] / l, dx, dz];
  };

  // --- trær (flate figurer i bufferen, så linjer bak dem skjules)
  const treeShapes = [];
  if (p.includeTrees && p.treeDensity > 0 && p.terrainType !== 'dunes') {
    const count = Math.round(p.treeDensity * 900);
    const T = (14 * p.treeSize) / f; // trehøyde i verdensenheter (14 mm nærmest)
    for (let t = 0; t < count; t++) {
      const z = 1 + (D * 0.45 - 1) * Math.pow(rng.random(), 1.6);
      const u = rng.range(-U, U);
      const x = u * z;
      const h = H(x, z);
      if (h <= wl + 0.01 * A || h > A * 0.45) continue;
      const nn = normalAt(x, z);
      if (nn[1] < 0.8) continue; // for bratt
      // Trærne står i klynger: støy bestemmer hvor skogen er
      if (noise.simplex2(x * 0.9 + 11, z * 0.9 - 7) < 0.1) continue;
      const sh = (f * T * rng.range(0.7, 1.3)) / z;
      if (sh < 1.2) continue;
      const sx = sxOf(u), sy = syOf(h, z) + sh * 0.06;
      const w = sh * 0.36;
      const pts = [[sx - w, sy], [sx - w * 0.35, sy - sh * 0.35], [sx - w * 0.75, sy - sh * 0.33], [sx - w * 0.25, sy - sh * 0.66], [sx - w * 0.5, sy - sh * 0.64], [sx, sy - sh], [sx + w * 0.5, sy - sh * 0.64], [sx + w * 0.25, sy - sh * 0.66], [sx + w * 0.75, sy - sh * 0.33], [sx + w * 0.35, sy - sh * 0.35], [sx + w, sy]];
      treeShapes.push({ pts, w: 1 / z, sx, sy, sh });
    }
    // Fyll fra lengst borte til nærmest (bufferen tar uansett den nærmeste)
    for (const tr of treeShapes) {
      const q = tr.pts.map(([x, y]) => [x, y, tr.w]);
      const tri = [[0, 1, 10], [1, 9, 10], [2, 3, 8], [3, 7, 8], [4, 5, 6]];
      for (const [i0, i1, i2] of tri) fillTriangle(buf, q[i0], q[i1], q[i2]);
      fillTriangle(buf, [tr.sx - tr.w * 0, tr.sy, tr.w], q[1], q[9]);
    }
  }

  // --- himmel: sol og skyer (bak fjellene), også som flater i bufferen
  const wSky = 1 / (D * 4), wSun = 1 / (D * 3), wCloud = 1 / (D * 2);
  const skyTop = b.y + 4;
  const circle = (x, y, r, m = 0) => {
    const n = m || Math.max(24, Math.ceil((2 * Math.PI * r) / 0.5));
    return Array.from({ length: n + 1 }, (_, k) => [x + r * Math.cos((k / n) * Math.PI * 2), y + r * Math.sin((k / n) * Math.PI * 2)]);
  };
  const fillDisk = (x, y, r, w) => {
    const c = circle(x, y, r, 48).map(([a, d]) => [a, d, w]);
    for (let k = 1; k + 1 < c.length; k++) fillTriangle(buf, c[0], c[k], c[k + 1]);
  };
  const sunParts = [];
  if (p.sunMoonPosition !== 'none') {
    const sx = b.x + b.w * { left: 0.25, center: 0.5, right: 0.75 }[p.sunMoonPosition];
    const R = p.sunRadiusMm;
    const sy = Math.max(skyTop + R + 2, hy - (hy - skyTop) * 0.55);
    fillDisk(sx, sy, R * 1.05, wSun);
    if (p.sunStyle === 'rings') for (let r = R; r > 0.3; r -= Math.max(0.6, p.hatchSpacingMm)) sunParts.push(circle(sx, sy, r));
    else if (p.sunStyle === 'rays') {
      sunParts.push(circle(sx, sy, R * 0.6));
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const r0 = R * 0.72, r1 = R * (k % 2 ? 0.9 : 1.05);
        sunParts.push([[sx + Math.cos(a) * r0, sy + Math.sin(a) * r0], [sx + Math.cos(a) * r1, sy + Math.sin(a) * r1]]);
      }
    } else {
      sunParts.push(circle(sx, sy, R));
      for (let k = 0; k < R * R * 2.2; k++) {
        const rr = R * Math.sqrt(rng.random()) * 0.95, a = rng.range(0, Math.PI * 2);
        const x = sx + rr * Math.cos(a), y = sy + rr * Math.sin(a);
        sunParts.push([[x, y], [x + 0.15, y]]);
      }
    }
  }
  const cloudParts = [];
  if (p.skyStyle === 'clouds' || p.skyStyle === 'both') {
    const n = Math.max(1, Math.round(p.cloudCount));
    for (let c = 0; c < n; c++) {
      const base = skyTop + 6 + (hy - skyTop - 10) * rng.range(0.15, 0.85);
      const nearH = 1 - (base - skyTop) / Math.max(1, hy - skyTop); // høyt oppe = nærmere = større
      const cw = b.w * rng.range(0.12, 0.28) * (0.6 + 0.6 * nearH);
      const x0 = b.x + rng.range(-0.1, 1.0) * b.w;
      const puffs = [];
      const np = 4 + Math.floor(rng.random() * 5);
      for (let k = 0; k < np; k++) {
        const t = (k + 0.5) / np;
        const r = cw * (0.12 + 0.14 * Math.sin(Math.PI * t)) * rng.range(0.75, 1.25);
        puffs.push([x0 + cw * t, base - r * rng.range(0.25, 0.75), r]);
      }
      // Omriss: buene som ikke ligger inne i en annen sky-boble, over grunnlinjen
      const wc = wCloud * (1 + 0.02 * (base - skyTop) / Math.max(1, hy - skyTop)); // lavere sky ligger foran
      const inside = (x, y, skip) => y > base || puffs.some(([px, py, pr], j) => j !== skip && Math.hypot(x - px, y - py) < pr - 1e-6);
      puffs.forEach(([px, py, pr], j) => {
        const pts = circle(px, py, pr);
        let cur = [];
        for (const q of pts) {
          if (!inside(q[0], q[1], j)) cur.push(q);
          else { if (cur.length > 1) cloudParts.push(Object.assign(cur, { w: wc })); cur = []; }
        }
        if (cur.length > 1) cloudParts.push(Object.assign(cur, { w: wc }));
        // Fyll boblen (over grunnlinjen) i bufferen
        const poly = pts.filter((q) => q[1] <= base).map(([a, d]) => [a, d, wc]);
        for (let k = 1; k + 1 < poly.length; k++) fillTriangle(buf, poly[0], poly[k], poly[k + 1]);
      });
      // Flat underside
      const xs = puffs.map(([px, , pr]) => [px - pr, px + pr]).flat();
      const lo = Math.min(...xs) + cw * 0.06, hi = Math.max(...xs) - cw * 0.06;
      cloudParts.push(Object.assign([[lo, base], [hi, base]], { w: wc }));
    }
  }
  progress?.(0.55);

  // --- streker i terrenget
  const visible = (pts, rel = 0.012) => visRuns(buf, pts, rel);
  // Rygger og silhuetter: der skjermhøyden langs synslinjen snur (terrenget vender seg bort)
  if (p.drawRidges) {
    const g = new Float32Array(NU * (NZ - 1));
    for (let k = 0; k + 1 < NZ; k++)
      for (let i = 0; i < NU; i++) g[k * NU + i] = S(i, k + 1)[1] - S(i, k)[1];
    const lines = isolines({ cols: NU, rows: NZ - 1, data: g, cellMm: 1, x0: 0, y0: 0 }, 0, { padValue: 1 });
    for (const pl of lines) {
      // Rutenettkoordinater → (u, z); behold bare toppunktene (stiger, så faller bakover)
      const pts3 = [];
      for (const [gx, gy] of pl) {
        const fi = gx - 0.5, fk = gy - 0.5;
        if (fi < 0 || fk < 0 || fi > NU - 1 || fk > NZ - 2) { pts3.push(null); continue; }
        const i0 = Math.min(NU - 2, Math.floor(fi)), k0 = Math.min(NZ - 3, Math.floor(fk));
        const kk = Math.round(fk);
        const before = g[Math.max(0, kk - 1) * NU + Math.round(fi)], after = g[Math.min(NZ - 2, kk + 1) * NU + Math.round(fi)];
        if (!(before < 0 && after >= 0)) { pts3.push(null); continue; }
        void i0; void k0;
        const u = -U + 2 * U * (fi / (NU - 1));
        const z = Math.exp((Math.log(D) * (fk + 0.5)) / (NZ - 1));
        // Luftperspektiv: langt borte tegnes bare silhuetten (horisontlinjen under)
        if (far(z) > 1 - 0.6 * haze) { pts3.push(null); continue; }
        const y = surf(u * z, z);
        if (y <= wl + 1e-6) { pts3.push(null); continue; }
        pts3.push([sxOf(u), syOf(y, z), 1 / z]);
      }
      // Del ved null, og hopp over korte biter langt borte (luftperspektiv)
      let cur = [];
      const push = () => {
        if (cur.length > 1) {
          const zMean = cur.reduce((a, q) => a + 1 / q[2], 0) / cur.length;
          const L = cur.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - cur[i - 1][0], q[1] - cur[i - 1][1]) : 0), 0);
          if (L > 1.5 + haze * 25 * Math.pow(far(zMean), 0.7)) land.push(...visible(cur, 0.02));
        }
        cur = [];
      };
      for (const q of pts3) { if (q) cur.push(q); else push(); }
      push();
    }
    // Horisontlinjen (det øverste terrenget i hver kolonne) er alltid med
    const sil = [];
    for (let i = 0; i < NU; i++) {
      let best = null;
      for (let k = NZ - 1; k >= 0; k--) {
        const q = S(i, k);
        if (!best || q[1] < best[1]) best = q;
      }
      sil.push(best);
    }
    land.push(...visible(sil, 0.05));
  }
  progress?.(0.65);

  // Tverrlinjer: snitt på tvers med økende avstand bakover
  if (p.drawRows) {
    let z = 1.0001;
    while (z < D) {
      const pts = [];
      const wpts = [];
      const n = Math.max(40, Math.round(b.w / 0.5));
      for (let i = 0; i <= n; i++) {
        const u = -U + (2 * U * i) / n;
        const h = H(u * z, z);
        const q = [sxOf(u), syOf(Math.max(h, wl), z), 1 / z];
        pts.push(h > wl ? q : null);
        wpts.push(h <= wl ? q : null);
      }
      const split = (arr) => {
        const out = [];
        let cur = [];
        for (const q of arr) { if (q) cur.push(q); else { if (cur.length > 1) out.push(cur); cur = []; } }
        if (cur.length > 1) out.push(cur);
        return out;
      };
      for (const pl of split(pts)) land.push(...visible(pl));
      // Over vann: brutte streker
      for (const pl of split(wpts)) {
        let cur = [];
        for (const q of pl) {
          const gap = noise.simplex2(q[0] * 0.35 + z * 13.7, z * 5.3) > 0.3;
          if (!gap) cur.push(q);
          else { if (cur.length > 1) water.push(...visible(cur)); cur = []; }
        }
        if (cur.length > 1) water.push(...visible(cur));
      }
      const sp = p.rowSpacingMm * (1 + haze * 3 * far(z));
      z += (sp * z * z) / (f * camH);
    }
  }

  // Høydekurver i perspektiv
  if (p.drawContours) {
    const levels = Math.max(2, Math.round(p.contourCount));
    let hMax = 0;
    for (let k = 0; k < Hg.length; k++) hMax = Math.max(hMax, Hg[k]);
    for (let l = 1; l <= levels; l++) {
      const lv = wl + ((hMax - wl) * l) / (levels + 1);
      const lines = isolines({ cols: NU, rows: NZ, data: Hg, cellMm: 1, x0: 0, y0: 0 }, lv, { padValue: -1 });
      for (const pl of lines) {
        const pts = pl.map(([gx, gy]) => {
          const fi = Math.max(0, Math.min(NU - 1, gx - 0.5)), fk = Math.max(0, Math.min(NZ - 1, gy - 0.5));
          const u = -U + 2 * U * (fi / (NU - 1));
          const z = Math.exp((Math.log(D) * fk) / (NZ - 1));
          return [sxOf(u), syOf(lv, z), 1 / z];
        });
        // Luftperspektiv: høydekurver langt borte tynnes ut
        const zMean = pts.reduce((a, q) => a + 1 / q[2], 0) / pts.length;
        if (haze > 0 && l % Math.max(1, Math.round(1 + haze * 3 * far(zMean))) !== 0) continue;
        land.push(...visible(pts, 0.02));
      }
    }
  }
  progress?.(0.75);

  // Vannlinje (strandkant) og speilinger
  if (wl > 0) {
    const lines = isolines({ cols: NU, rows: NZ, data: Hg, cellMm: 1, x0: 0, y0: 0 }, wl, { padValue: -1 });
    for (const pl of lines) {
      const pts = pl.map(([gx, gy]) => {
        const fi = Math.max(0, Math.min(NU - 1, gx - 0.5)), fk = Math.max(0, Math.min(NZ - 1, gy - 0.5));
        const u = -U + 2 * U * (fi / (NU - 1));
        const z = Math.exp((Math.log(D) * fk) / (NZ - 1));
        return [sxOf(u), syOf(wl, z), 1 / z];
      });
      water.push(...visible(pts, 0.02));
    }
    if (!p.drawRows) {
      // Korte vannrette streker på vannflaten, tettere nær land og nær betrakteren
      let z = 1.0001;
      let k = 0;
      while (z < D) {
        const n = Math.max(40, Math.round(b.w / 0.6));
        let cur = [];
        for (let i = 0; i <= n; i++) {
          const u = -U + (2 * U * i) / n;
          const h = H(u * z, z);
          const gap = noise.simplex2(u * 9 + k * 0.7, z * 2.3) > 0.1 + 0.25 * (1 - far(z));
          if (h <= wl && !gap) cur.push([sxOf(u), syOf(wl, z), 1 / z]);
          else { if (cur.length > 1) water.push(...visible(cur)); cur = []; }
        }
        if (cur.length > 1) water.push(...visible(cur));
        const sp = 2.4 * (1 + haze * 3 * far(z));
        z += (sp * z * z) / (f * camH);
        k++;
      }
    }
  }

  // Skravering langs fallinjen på bakker som vender bort fra lyset
  if (p.shadeMountains) {
    const step = Math.max(0.5, p.hatchSpacingMm);
    // Frøpunkter jevnt på skjermen: rader med lik skjermavstand på bakken
    let z = 1.0001;
    while (z < D) {
      const fz = far(z);
      const n = Math.max(10, Math.round(b.w / step));
      for (let i = 0; i <= n; i++) {
        const u = -U + (2 * U * (i + rng.range(-0.3, 0.3))) / n;
        const x = u * z;
        const h = H(x, z);
        if (h <= wl + 0.002 * A) continue;
        const [nx, ny, nz, dx, dz] = normalAt(x, z);
        const lit = nx * L[0] + ny * L[1] + nz * L[2];
        let dark = Math.max(0, Math.min(1, (0.42 - lit) / 0.42)) * 0.85;
        dark *= 1 - haze * 0.85 * fz;
        if (dark < 0.1 || rng.random() > dark * 0.75) continue;
        // Fallinjen: nedover bakken (motsatt gradienten)
        const gl = Math.hypot(dx, dz) || 1;
        const lenW = ((1.5 + 4 * dark) * z) / f;
        const pts = [];
        for (let s = 0; s <= 6; s++) {
          const t = (s / 6) * lenW;
          const xx = x - (dx / gl) * t, zz = Math.max(1, z - (dz / gl) * t);
          pts.push([sxOf(xx / zz), syOf(surf(xx, zz), zz), 1 / zz]);
        }
        shade.push(...visible(pts, 0.02));
      }
      const sp = step * 2 * (1 + haze * 2 * fz);
      z += (sp * z * z) / (f * camH);
    }
  }
  progress?.(0.88);

  // Trær, sol, skyer og himmelstreker (med skjult linje)
  for (const tr of treeShapes) {
    const dense = tr.pts.map(([x, y]) => [x, y, tr.w]);
    trees.push(...visRuns(buf, dense, 0.002, 0.25, 0.3));
  }
  for (const pl of sunParts) sky.push(...visRuns(buf, pl.map(([x, y]) => [x, y, wSun]), 0.001, 0.3, 0.2));
  for (const pl of cloudParts) sky.push(...visRuns(buf, pl.map(([x, y]) => [x, y, pl.w ?? wCloud]), 0.001, 0.3, 0.3));
  if (p.skyStyle === 'lines' || p.skyStyle === 'both') {
    // Vannrette streker som blir glissere oppover
    let y = hy - 1.2;
    let d = 1.4;
    while (y > skyTop) {
      sky.push(...visRuns(buf, [[b.x, y, wSky], [b.x + b.w, y, wSky]], 0.001, 0.3, 1));
      d *= 1.12;
      y -= d;
    }
  }

  return [
    { layerIndex: 0, name: 'Terreng og trær', polylines: [...land, ...trees] },
    { layerIndex: 1, name: 'Skravering', polylines: shade },
    { layerIndex: 2, name: 'Himmel og vann', polylines: [...sky, ...water] },
  ].filter((l) => l.polylines.length);
}
