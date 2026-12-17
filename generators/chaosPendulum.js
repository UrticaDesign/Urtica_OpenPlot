// generators/chaosPendulum.js
// Kaospendel og magnetpendel (Kategori 13 #6): RK4-simulering av en dobbelpendel, eller en pendel
// som svinger over 3–6 magneter med friksjon. Flere spor med nesten like startverdier viser
// kaoset: de følges en stund og skilles så helt. Hvert spor kan få eget pennelag.

import { fitToBounds, DEG, TAU } from '../core/machine.js';

export const meta = {
  id: 'chaosPendulum',
  name: 'Kaospendel og magnetpendel',
  category: 'Tegnemaskiner',
  seedless: true, // samme tegning uansett seed
  params: [
    { key: 'pendulumMode', label: 'Pendel', type: 'select', options: ['double-pendulum', 'magnetic-pendulum'], labels: { 'double-pendulum': 'Dobbelpendel', 'magnetic-pendulum': 'Magnetpendel' }, default: 'magnetic-pendulum' },
    { key: 'magnetCount', label: 'Antall magneter', type: 'range', min: 3, max: 6, step: 1, default: 3, showIf: { pendulumMode: 'magnetic-pendulum' } },
    { key: 'initialAngle1Deg', label: 'Startvinkel 1 (°)', type: 'range', min: -180, max: 180, step: 0.5, default: 120 },
    { key: 'initialAngle2Deg', label: 'Startvinkel 2 (°)', type: 'range', min: -180, max: 180, step: 0.5, default: -40 },
    { key: 'gravity', label: 'Tyngdekraft', type: 'range', min: 1, max: 20, step: 0.1, default: 9.8 },
    { key: 'magnetStrength', label: 'Magnetstyrke', type: 'range', min: 0.5, max: 10, step: 0.1, default: 1.5, showIf: { pendulumMode: 'magnetic-pendulum' } },
    { key: 'friction', label: 'Friksjon', type: 'range', min: 0.001, max: 0.05, step: 0.001, default: 0.003 },
    { key: 'steps', label: 'Antall steg', type: 'range', min: 2000, max: 25000, step: 100, default: 12000 },
    { key: 'dt', label: 'Tidssteg', type: 'range', min: 0.005, max: 0.02, step: 0.0005, default: 0.01 },
    { key: 'traceCount', label: 'Antall spor', type: 'range', min: 1, max: 4, step: 1, default: 2 },
    { key: 'traceSpread', label: 'Forskjell i startvinkel mellom spor (°)', type: 'range', min: 0, max: 5, step: 0.01, default: 0.5 },
    { key: 'smoothTrace', label: 'Glatt spor (færre punkter)', type: 'checkbox', default: true },
  ],
};

function rk4(f, s, dt) {
  const k1 = f(s);
  const k2 = f(s.map((v, i) => v + (k1[i] * dt) / 2));
  const k3 = f(s.map((v, i) => v + (k2[i] * dt) / 2));
  const k4 = f(s.map((v, i) => v + k3[i] * dt));
  return s.map((v, i) => v + ((k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) * dt) / 6);
}

function doublePendulum(p, a1, a2) {
  const g = p.gravity;
  const c = p.friction;
  const f = ([t1, t2, w1, w2]) => {
    const d = t1 - t2;
    const den = 3 - Math.cos(2 * d);
    const dw1 = (-g * 3 * Math.sin(t1) - g * Math.sin(t1 - 2 * t2) - 2 * Math.sin(d) * (w2 * w2 + w1 * w1 * Math.cos(d))) / den - c * w1;
    const dw2 = (2 * Math.sin(d) * (w1 * w1 * 2 + g * 2 * Math.cos(t1) + w2 * w2 * Math.cos(d))) / den - c * w2;
    return [w1, w2, dw1, dw2];
  };
  let s = [a1 * DEG, a2 * DEG, 0, 0];
  const pts = [];
  for (let i = 0; i < p.steps; i++) {
    s = rk4(f, s, p.dt);
    pts.push([Math.sin(s[0]) + Math.sin(s[1]), Math.cos(s[0]) + Math.cos(s[1])]);
  }
  return pts;
}

function magneticPendulum(p, a1, a2) {
  const n = Math.round(p.magnetCount);
  const mags = Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU - Math.PI / 2), Math.sin((i / n) * TAU - Math.PI / 2)]);
  const h2 = 0.32 * 0.32;
  const k = p.gravity / 20; // fjærkraft mot midten (pendelens tyngde)
  const m = p.magnetStrength;
  const c = p.friction * 10;
  const f = ([x, y, vx, vy]) => {
    let ax = -k * x - c * vx;
    let ay = -k * y - c * vy;
    for (const [mx, my] of mags) {
      const dx = mx - x;
      const dy = my - y;
      const r3 = (dx * dx + dy * dy + h2) ** 1.5;
      ax += (m * dx) / r3 / 10;
      ay += (m * dy) / r3 / 10;
    }
    return [vx, vy, ax, ay];
  };
  // Startpunkt: retning fra vinkel 1, avstand fra vinkel 2 (0–180° → 0,5–2,5)
  const r0 = 0.5 + (Math.abs(a2) / 180) * 2;
  let s = [r0 * Math.cos(a1 * DEG), r0 * Math.sin(a1 * DEG), 0, 0];
  const pts = [];
  const dt = p.dt * 2.5;
  let still = 0;
  for (let i = 0; i < p.steps; i++) {
    s = rk4(f, s, dt);
    pts.push([s[0], s[1]]);
    // Når pendelen har satt seg over en magnet, stopper sporet (ellers blir det en tett klump)
    still = Math.hypot(s[2], s[3]) < 0.08 ? still + 1 : 0;
    if (still > 60) break;
  }
  return { pts, mags };
}

/** Fjerner punkter nærmere enn d (i enhetsrom) for et lettere plott. */
function thin(pts, d) {
  const out = [pts[0]];
  for (const q of pts) {
    const l = out[out.length - 1];
    if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= d) out.push(q);
  }
  return out;
}

export function generate({ boundsMm: b, params: p }) {
  const n = Math.round(p.traceCount);
  const traces = [];
  let mags = null;
  for (let i = 0; i < n; i++) {
    const a1 = p.initialAngle1Deg + i * p.traceSpread;
    const a2 = p.initialAngle2Deg;
    if (p.pendulumMode === 'double-pendulum') traces.push(doublePendulum(p, a1, a2));
    else {
      const r = magneticPendulum(p, a1, a2);
      traces.push(r.pts);
      mags = r.mags;
    }
  }
  const all = traces.map((t) => (p.smoothTrace ? thin(t, 0.004) : t));
  // Magnetene tegnes som små kryss på et eget lag
  const marks = mags ? mags.map(([x, y]) => [[x - 0.04, y], [x + 0.04, y]]).concat(mags.map(([x, y]) => [[x, y - 0.04], [x, y + 0.04]])) : [];
  const fitted = fitToBounds([...all, ...marks], b);
  const layers = all.map((_, i) => ({ layerIndex: Math.min(4, i), name: `Spor ${i + 1}`, polylines: [fitted[i]] }));
  if (marks.length) layers.push({ layerIndex: Math.min(5, n), name: 'Magneter', polylines: fitted.slice(all.length) });
  return layers;
}
