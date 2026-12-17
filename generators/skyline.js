// generators/skyline.js
// Fiktive bysilhuetter (Kategori 12 #4): bygninger i flere dybdelag tegnet forfra og bakover med
// skjult linjefjerning (en «horisont» per kolonne, som i landskapet), vinduer, saltak, tårn,
// antenner og skyggeskravering på sideveggene. Fire stiler.

import { hatchRegion } from '../core/hatching.js';
import { resample, simplify } from '../core/polyline.js';
import { clipPolyline } from '../core/clipper.js';

export const meta = {
  id: 'skyline',
  name: 'Bysilhuett',
  category: 'Prosedyrelle verdener',
  params: [
    { key: 'style', label: 'Stil', type: 'select', options: ['modern-skyline', 'brutalist', 'european-rooftops', 'futuristic'], labels: { 'modern-skyline': 'Moderne skyline', brutalist: 'Brutalisme', 'european-rooftops': 'Europeiske hustak', futuristic: 'Futuristisk' }, default: 'modern-skyline' },
    { key: 'depthLayers', label: 'Dybdelag', type: 'range', min: 1, max: 6, step: 1, default: 3 },
    { key: 'buildingCount', label: 'Antall bygninger', type: 'range', min: 5, max: 160, step: 1, default: 45 },
    { key: 'minHeightMm', label: 'Laveste bygg (mm)', type: 'range', min: 5, max: 60, step: 1, default: 18 },
    { key: 'maxHeightMm', label: 'Høyeste bygg (mm)', type: 'range', min: 20, max: 250, step: 1, default: 110 },
    { key: 'windowStyle', label: 'Vinduer', type: 'select', options: ['grid', 'vertical-stripes', 'horizontal', 'none'], labels: { grid: 'Rutenett', 'vertical-stripes': 'Loddrette striper', horizontal: 'Vannrette bånd', none: 'Ingen' }, default: 'grid' },
    { key: 'windowSizeMm', label: 'Vindusstørrelse (mm)', type: 'range', min: 0.6, max: 4, step: 0.1, default: 1.4, showIf: { windowStyle: '!none' } },
    { key: 'shadeSideFaces', label: 'Skravering på skyggesiden', type: 'checkbox', default: true },
    { key: 'hatchSpacingMm', label: 'Avstand i skraveringen (mm)', type: 'range', min: 0.4, max: 2.5, step: 0.05, default: 0.8, showIf: { shadeSideFaces: true } },
    { key: 'perspectiveMode', label: 'Perspektiv', type: 'select', options: ['orthographic', 'two-point'], labels: { orthographic: 'Rett forfra (ortografisk)', 'two-point': 'Perspektiv med sidevegger' }, default: 'orthographic' },
    { key: 'groundPct', label: 'Bakkelinje (% fra bunnen)', type: 'range', min: 0, max: 40, step: 1, default: 8 },
    { key: 'foreground', label: 'Forgrunn', type: 'select', options: ['ground', 'water'], labels: { ground: 'Bakke (lette streker)', water: 'Vann med speiling av byen' }, default: 'ground', showIf: (p) => p.groundPct > 3 },
    { key: 'skyObject', label: 'På himmelen', type: 'select', options: ['none', 'sun', 'moon', 'moonStars'], labels: { none: 'Ingenting', sun: 'Sol (ringer)', moon: 'Månesigd', moonStars: 'Månesigd og stjerner' }, default: 'none' },
  ],
};

const STEP = 0.3;

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function generate({ boundsMm: b, params: p, rng, noise }) {
  const cols = Math.ceil(b.w / STEP) + 2;
  const G = b.y + b.h * (1 - p.groundPct / 100);
  const horizon = new Float32Array(cols).fill(G + 1e-3);
  const col = (x) => Math.max(0, Math.min(cols - 1, Math.round((x - b.x) / STEP)));
  const visible = (x, y) => y < horizon[col(x)] - 0.05;
  const D = Math.max(1, Math.round(p.depthLayers));
  const persp = p.perspectiveMode === 'two-point';
  const VP = [b.x + b.w / 2, G - b.h * 0.18];
  const hiAvail = G - b.y - 3;
  const minH = Math.min(p.minHeightMm, p.maxHeightMm);
  const maxH = Math.max(p.minHeightMm, p.maxHeightMm);
  const style = p.style;
  const out = { front: [], back: [], windows: [], shade: [] };

  // Synlige biter av en linje gitt dagens horisont
  const clipVisible = (pl) => {
    const res = [];
    let cur = [];
    for (const pt of resample(pl, STEP)) {
      if (visible(pt[0], pt[1])) cur.push(pt);
      else {
        if (cur.length > 1) res.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) res.push(cur);
    return res.map((q) => simplify(q, 0.03));
  };
  const occlude = (poly) => {
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % poly.length];
      const c0 = col(Math.min(ax, bx));
      const c1 = col(Math.max(ax, bx));
      for (let c = c0; c <= c1; c++) {
        const x = b.x + c * STEP;
        const t = bx === ax ? 0 : Math.max(0, Math.min(1, (x - ax) / (bx - ax)));
        const y = bx === ax ? Math.min(ay, by) : ay + (by - ay) * t;
        if (y < horizon[c]) horizon[c] = y;
      }
    }
  };

  // Én bygning: omriss (lukket, med bakkekant), ekstra streker og fasadeflaten for vinduer
  const makeBuilding = (x0, w, h, d) => {
    const x1 = x0 + w;
    const top = G - h;
    const extras = [];
    let poly;
    if (style === 'european-rooftops') {
      const pitch = rng.range(0.55, 1.1);
      const roofH = Math.min(h * 0.6, (w / 2) * pitch);
      const eave = top + roofH;
      const kind = rng.random();
      if (kind < 0.12 && d === 0) {
        // Kirketårn med spir
        const tw = Math.min(w, rng.range(5, 9));
        const tx = x0 + (w - tw) / 2;
        const spire = rng.range(1.5, 2.6) * tw;
        poly = [[x0, G], [x0, eave], [tx, eave], [tx, top - spire * 0.2], [tx + tw / 2, top - spire], [tx + tw, top - spire * 0.2], [tx + tw, eave], [x1, eave], [x1, G]];
        extras.push([[tx, top - spire * 0.2], [tx + tw, top - spire * 0.2]]);
        extras.push([[tx + tw / 2, top - spire], [tx + tw / 2, top - spire - 2.5]], [[tx + tw / 2 - 1, top - spire - 1.6], [tx + tw / 2 + 1, top - spire - 1.6]]);
      } else if (kind < 0.35) {
        // Trappegavl (speilet)
        const steps = 3;
        const left = [[x0, G], [x0, eave]];
        for (let s = 0; s < steps; s++) {
          const f0 = s / steps;
          const f1 = (s + 1) / steps;
          left.push([x0 + (w / 2) * f0, eave - roofH * f1], [x0 + (w / 2) * f1, eave - roofH * f1]);
        }
        poly = [...left, ...left.slice(0, -1).reverse().map(([x, y]) => [x0 + x1 - x, y])];
      } else {
        poly = [[x0, G], [x0, eave], [x0 + w / 2, top], [x1, eave], [x1, G]];
        extras.push([[x0 - 0.6, eave + 0.4], [x0, eave]], [[x1, eave], [x1 + 0.6, eave + 0.4]]);
        if ((rng.random() < 0.6)) {
          // Pipe
          const cx = x0 + w * rng.range(0.6, 0.8);
          const roofY = top + ((cx - (x0 + w / 2)) / (w / 2)) * roofH;
          extras.push([[cx, roofY], [cx, roofY - 2.4], [cx + 1.4, roofY - 2.4], [cx + 1.4, roofY + 1.4 * (roofH / (w / 2))]]);
        }
      }
      return { poly, extras, facadeTop: eave + 1.5, x0, x1, sideTop: eave };
    }
    if (style === 'brutalist') {
      if ((rng.random() < 0.4)) {
        // Trappet (ziggurat)
        const tiers = rng.int(2, 4);
        poly = [[x0, G]];
        const right = [];
        for (let t = 0; t < tiers; t++) {
          const inset = (w * 0.18 * t);
          const y = G - (h * (t + 1)) / tiers;
          poly.push([x0 + inset, G - (h * t) / tiers], [x0 + inset, y]);
          right.unshift([x1 - inset, y], [x1 - inset, G - (h * t) / tiers]);
        }
        poly = [...poly, ...right, [x1, G]];
        return { poly, extras, facadeTop: top + 2, x0, x1, sideTop: G - h / tiers };
      }
      const slab = Math.min(h * 0.25, rng.range(4, 9));
      const over = rng.range(1, 3.5);
      poly = [[x0, G], [x0, top + slab], [x0 - over, top + slab], [x0 - over, top], [x1 + over, top], [x1 + over, top + slab], [x1, top + slab], [x1, G]];
      extras.push([[x0, top + slab], [x1, top + slab]]);
      // Søyler / finner
      const fins = Math.max(2, Math.round(w / 5));
      for (let k = 1; k < fins; k++) extras.push([[x0 + (w * k) / fins, G], [x0 + (w * k) / fins, top + slab]]);
      return { poly, extras, facadeTop: top + slab + 1.5, x0, x1, sideTop: top + slab };
    }
    if (style === 'futuristic') {
      const kind = rng.random();
      if (kind < 0.35) {
        // Avsmalnende tårn med nål
        const taper = w * rng.range(0.15, 0.35);
        poly = [[x0, G], [x0 + taper, top], [x1 - taper, top], [x1, G]];
        extras.push([[x0 + w / 2, top], [x0 + w / 2, top - rng.range(4, 14)]]);
        return { poly, extras, facadeTop: top + 2, x0, x1, sideTop: top };
      }
      if (kind < 0.65) {
        // Kuppel
        const r = w / 2;
        const body = top + r * 0.8;
        poly = [[x0, G], [x0, body]];
        for (let k = 1; k < 16; k++) {
          const a = Math.PI - (k / 16) * Math.PI;
          poly.push([x0 + r + r * Math.cos(a), body - r * 0.8 * Math.sin(a)]);
        }
        poly.push([x1, body], [x1, G]);
        extras.push([[x0, body], [x1, body]]);
        return { poly, extras, facadeTop: body + 1.5, x0, x1, sideTop: body };
      }
      // Skrått tak og ring
      const slant = rng.range(0.15, 0.4) * w;
      poly = [[x0, G], [x0, top + slant], [x1, top], [x1, G]];
      const ringY = top + slant + rng.range(4, Math.max(5, h * 0.3));
      extras.push([[x0 - 1.5, ringY], [x1 + 1.5, ringY]], [[x0 - 1.5, ringY + 1], [x1 + 1.5, ringY + 1]]);
      return { poly, extras, facadeTop: top + slant + 2, x0, x1, sideTop: top + slant };
    }
    // Moderne: 1–3 avtrappinger, flatt tak eller antenne
    const tiers = (rng.random() < 0.5) ? 1 : rng.int(2, 3);
    const fr = Array.from({ length: tiers - 1 }, () => rng.range(0.45, 0.85)).sort((a, b) => a - b);
    fr.push(1);
    poly = [[x0, G]];
    const right = [];
    let inset = 0;
    let y = G;
    let baseTop = G - h;
    for (let t = 0; t < tiers; t++) {
      const yy = Math.min(y - 3, G - h * fr[t]);
      poly.push([x0 + inset, y], [x0 + inset, yy]);
      right.unshift([x1 - inset, yy], [x1 - inset, y]);
      if (t === 0) baseTop = yy;
      y = yy;
      inset += w * rng.range(0.08, 0.18);
    }
    poly = [...poly, ...right, [x1, G]];
    // fjern duplikat bakkepunkt
    poly = poly.filter((pt, i) => i === 0 || pt[0] !== poly[i - 1][0] || pt[1] !== poly[i - 1][1]);
    if ((rng.random() < 0.35)) {
      const ax = x0 + w / 2;
      const ah = rng.range(5, 16);
      extras.push([[ax, G - h], [ax, G - h - ah]]);
      if ((rng.random() < 0.5)) extras.push([[ax - 1, G - h - ah * 0.6], [ax + 1, G - h - ah * 0.6]]);
    }
    return { poly, extras, facadeTop: G - h + 1.5, x0, x1, sideTop: baseTop };
  };

  // Sidevegg i perspektiv mot forsvinningspunktet
  const sideFace = (bd, t) => {
    const [vx, vy] = VP;
    const edgeX = bd.x1 < vx ? bd.x1 : bd.x0 > vx ? bd.x0 : null;
    if (edgeX === null) return null;
    const tY = bd.sideTop;
    return [[edgeX, G], [edgeX, tY], [edgeX + (vx - edgeX) * t, tY + (vy - tY) * t], [edgeX + (vx - edgeX) * t, G + (vy - G) * t]];
  };

  const ws = p.windowSize ?? p.windowSizeMm;
  const drawWindows = (bd, d) => {
    if (p.windowStyle === 'none') return;
    const poly = bd.poly;
    const inside = (x, y) => y > bd.facadeTop && y < G - 1.2 && pointInPoly(x, y, poly) && pointInPoly(x - 0.6, y, poly) && pointInPoly(x + 0.6, y, poly);
    const gap = ws * (style === 'european-rooftops' ? 1.3 : 0.7) * (1 + d * 0.35);
    if (p.windowStyle === 'grid') {
      const wW = ws * (style === 'european-rooftops' ? 0.9 : 1);
      const wH = ws * (style === 'european-rooftops' ? 1.5 : 1.25);
      for (let y = G - 1.6 - wH; y > bd.facadeTop; y -= wH + gap) {
        for (let x = bd.x0 + 1; x + wW < bd.x1 - 0.8; x += wW + gap) {
          if (!inside(x, y) || !inside(x + wW, y) || !inside(x, y + wH) || !inside(x + wW, y + wH)) continue;
          if (d > 0 && (rng.random() < 0.4)) continue;
          if ((rng.random() < 0.08)) continue; // noen mørke vinduer
          for (const q of clipVisible([[x, y], [x + wW, y], [x + wW, y + wH], [x, y + wH], [x, y]])) out.windows.push(q);
        }
      }
      return;
    }
    const angle = p.windowStyle === 'horizontal' ? 0 : Math.PI / 2;
    const spacing = p.windowStyle === 'horizontal' ? ws * 1.6 * (1 + d * 0.3) : ws * 1.4 * (1 + d * 0.3);
    const bb = { x: bd.x0, y: bd.facadeTop, w: bd.x1 - bd.x0, h: G - bd.facadeTop };
    for (const run of hatchRegion(bb, angle, spacing, (x, y) => inside(x, y) && visible(x, y), { sampleMm: 0.3, minRunMm: 1 })) {
      out.windows.push([run[0], run[run.length - 1]]);
    }
  };

  // Plasser bygningene: bakerste lag først i lista, men tegnes forfra (lag 0 først)
  const perLayer = Math.max(1, Math.round(p.buildingCount / D));
  const layers = [];
  for (let d = 0; d < D; d++) {
    const items = [];
    const meanW = (b.w / perLayer) * (style === 'european-rooftops' ? 1.05 : 1.35);
    let x = b.x - meanW * rng.range(0, 0.8);
    while (x < b.x + b.w) {
      const w = Math.max(3, meanW * rng.range(0.55, 1.45));
      const tall = style === 'european-rooftops' ? rng.random() ** 1.6 * 0.6 : rng.random() ** 1.3;
      let h = minH + (maxH - minH) * tall;
      h *= 1 + d * 0.14; // bakre lag rager over
      if (persp) h *= 1 - d * 0.06;
      h = Math.max(3, Math.min(hiAvail, h));
      items.push({ x, w, h });
      x += w * (style === 'european-rooftops' ? rng.range(0.98, 1.02) : rng.range(0.7, 1.15));
    }
    // Lag foran: litt tilfeldig rekkefølge innen laget
    layers.push(items.sort(() => rng.random() - 0.5));
  }

  for (let d = 0; d < D; d++) {
    const target = d === 0 ? out.front : out.back;
    const bridges = [];
    for (const it of layers[d]) {
      const bd = makeBuilding(it.x, it.w, it.h, d);
      const side = persp ? sideFace(bd, rng.range(0.05, 0.12) * (1 - d * 0.1)) : null;
      // Omriss uten bakkekanten
      for (const q of clipVisible(bd.poly)) target.push(q);
      for (const e of bd.extras) for (const q of clipVisible(e)) target.push(q);
      if (side) for (const q of clipVisible([side[1], side[2], side[3]])) target.push(q);
      drawWindows(bd, d);
      if (p.shadeSideFaces) {
        const spacing = p.hatchSpacingMm * (1 + d * 0.4);
        let region;
        let test;
        if (side) {
          region = side;
          test = (x, y) => pointInPoly(x, y, side) && visible(x, y);
        } else {
          // Ortografisk: smal skyggestripe på høyre side av fasaden
          const sx = bd.x1 - (bd.x1 - bd.x0) * 0.22;
          region = [[sx, G], [sx, bd.sideTop], [bd.x1, bd.sideTop], [bd.x1, G]];
          test = (x, y) => x > sx && pointInPoly(x, y, bd.poly) && visible(x, y);
        }
        const xs = region.map((q) => q[0]);
        const ys = region.map((q) => q[1]);
        const bb = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
        for (const run of hatchRegion(bb, side ? Math.PI / 2 : Math.PI / 4, spacing, test, { sampleMm: 0.25, minRunMm: 0.6 })) out.shade.push([run[0], run[run.length - 1]]);
      }
      occlude(bd.poly);
      if (side) occlude(side);
      if (style === 'futuristic' && d === 0 && (rng.random() < 0.25)) bridges.push(bd);
    }
    // Futuristiske gangbroer mellom nabotårn (tegnes bak sine egne tårn er ikke nødvendig: enkel bjelke)
    for (const bd of bridges) {
      const y = G - (G - bd.sideTop) * rng.range(0.3, 0.7);
      const x0 = bd.x1;
      const x1 = x0 + rng.range(4, 12);
      for (const q of clipVisible([[x0, y], [x1, y], [x1, y + 1.4], [x0, y + 1.4], [x0, y]])) target.push(q);
      occlude([[x0, y + 1.4], [x0, y], [x1, y], [x1, y + 1.4]]);
    }
  }
  // Bakkelinje
  out.front.push([[b.x, G], [b.x + b.w, G]]);
  if (p.groundPct > 3 && p.foreground === 'water') {
    // Speiling: korte vannrette streker der det speilede bybildet ligger, brutt opp av bølger
    let d = 0.9;
    let k = 0;
    while (G + d < b.y + b.h - 0.3) {
      const y = G + d;
      let cur = [];
      for (let c = 0; c < cols; c++) {
        const x = b.x + c * STEP;
        const mirrored = horizon[c] <= G - d * 1.05;
        const wave = noise ? noise.simplex2(x * 0.11 + k * 3.7, k * 0.9) : rng.range(-1, 1);
        const gap = wave > 0.45 - k * 0.012;
        if (mirrored && !gap && x <= b.x + b.w) cur.push([x, y]);
        else {
          if (cur.length > 1 && cur[cur.length - 1][0] - cur[0][0] > 0.6) out.back.push(k % 2 ? cur.reverse() : cur);
          cur = [];
        }
      }
      if (cur.length > 1) out.back.push(cur);
      k++;
      d += 0.8 + d * 0.06;
    }
  } else if (p.groundPct > 3) {
    // Noen lette streker i forgrunnen
    for (let k = 1; k <= 3; k++) {
      const y = G + ((b.y + b.h - G) * k) / 4;
      let x = b.x;
      while (x < b.x + b.w) {
        const len = rng.range(4, 18);
        if ((rng.random() < 0.55)) out.back.push([[x, y], [Math.min(b.x + b.w, x + len), y]]);
        x += len + rng.range(2, 8);
      }
    }
  }
  // Sol eller måne bak byen (skjules der byggene står foran)
  if (p.skyObject && p.skyObject !== 'none') {
    const R = Math.min(b.w, b.h) * 0.07;
    const sx = b.x + b.w * 0.72, sy = b.y + Math.max(R + 6, (G - b.y) * 0.22);
    const arcPts = (r, a0, a1, ox = 0) => Array.from({ length: 61 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 60; return [sx + ox + r * Math.cos(a), sy + r * Math.sin(a)]; });
    const sky = [];
    if (p.skyObject === 'sun') for (let r = R; r > 0.4; r -= 0.9) sky.push(arcPts(r, 0, Math.PI * 2));
    else {
      // Sigd: ytre bue og en indre bue forskjøvet mot høyre
      const off = R * 0.45;
      const cosA = (off / 2) / R;
      const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
      sky.push(arcPts(R, a, Math.PI * 2 - a));
      sky.push(arcPts(R, Math.PI * 2 - a + 0, a + 0, 0).map(([x, y]) => [x, y]).slice(0, 1));
      const inner = Array.from({ length: 61 }, (_, i) => {
        const t = Math.PI - a + ((2 * a - 2 * Math.PI) * -i) / 60;
        return [sx + off + R * Math.cos(t), sy + R * Math.sin(t)];
      }).filter(([x, y]) => Math.hypot(x - sx, y - sy) <= R + 1e-6);
      if (inner.length > 1) sky.push(inner);
      if (p.skyObject === 'moonStars') {
        for (let t = 0; t < 40; t++) {
          const x = rng.range(b.x + 3, b.x + b.w - 3), y = rng.range(b.y + 3, G - 10);
          if (Math.hypot(x - sx, y - sy) < R * 1.6) continue;
          const r = rng.range(0.5, 1.3);
          sky.push([[x - r, y], [x + r, y]], [[x, y - r], [x, y + r]]);
        }
      }
    }
    for (const pl of sky) for (const q of clipVisible(pl)) out.back.push(q);
  }
  const clip = (arr) => arr.flatMap((pl) => clipPolyline(pl, b));
  return [
    { layerIndex: 0, name: 'Bygg foran', polylines: clip(out.front) },
    { layerIndex: 1, name: 'Bygg bak', polylines: clip(out.back) },
    { layerIndex: 2, name: 'Vinduer', polylines: clip(out.windows) },
    { layerIndex: 3, name: 'Skygge', polylines: clip(out.shade) },
  ].filter((l) => l.polylines.length);
}
