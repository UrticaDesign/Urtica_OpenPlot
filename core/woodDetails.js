// core/woodDetails.js
// Detaljer som brukes både i endeved og planke: smale felt (sprekker, brede margstråler, speil og
// flekker) som årringene stopper ved, og etiketten. DOM-fri.

import { clipToShape } from './shapes.js';
import { textPolylines, textWidth } from './strokeFont.js';
import { length } from './polyline.js';

/**
 * Et smalt felt langs en vei. width(u) er bredden i mm for u fra 0 til 1.
 * open: 'end' gjør at omrisset står åpent i enden (en sprekk som når ut til kanten).
 */
export function ribbon(path, width, { open = null, to = 'edge' } = {}) {
  const left = [], right = [];
  const n = path.length - 1;
  path.forEach(([x, y], i) => {
    const a = path[Math.max(0, i - 1)], c = path[Math.min(n, i + 1)];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const nx = -(c[1] - a[1]) / l, ny = (c[0] - a[0]) / l, w = width(i / n) / 2;
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
  });
  const ring = [...left, ...right.reverse()];
  const closed = [...ring, [...ring[0]]];
  // Åpen ende: omrisset begynner og slutter i enden av veien
  const outline = open === 'end' ? [...ring.slice(n + 1), ...ring.slice(0, n + 1)] : closed;
  return { ring: closed, outline, to };
}

/** Linseformet bredde: spiss i begge ender. */
export const lens = (w) => (u) => w * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.8);

const box = (ring) => ring.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const overlaps = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/** Felt som ligger oppå hverandre, gir rot når linjene klippes. Behold det første av dem. */
export function apart(list, air = 0.3) {
  const kept = [];
  for (const h of list) {
    const b = box(h.ring);
    b[0] -= air; b[1] -= air; b[2] += air; b[3] += air;
    if (!kept.some((k) => overlaps(k.b, b))) kept.push({ h, b });
  }
  return kept.map((k) => k.h);
}

/** Fjerner det som ligger inni feltene. Korte rester droppes. */
export function cutAway(lines, holes, shortest = 0) {
  if (!holes.length || !lines.length) return lines;
  // Rammene regnes ut én gang: de fleste linjer og felt er langt fra hverandre
  let out = lines.map((pl) => ({ pl, b: box(pl) }));
  const all = out.reduce((m, { b }) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
  for (const h of holes) {
    if (!boxes.has(h.ring)) boxes.set(h.ring, box(h.ring));
    const b = boxes.get(h.ring);
    if (!overlaps(all, b) || !out.some((q) => overlaps(q.b, b))) continue;
    const near = [], rest = [];
    for (const q of out) (overlaps(q.b, b) ? near : rest).push(q);
    out = rest;
    for (const { pl, b: own } of near) {
      const parts = clipToShape([pl], [h.ring], 'outside');
      // En lukket linje som ble delt, starter midt i en bit: fest første og siste bit sammen
      if (parts.length > 1 && same(pl[0], pl.at(-1)) && same(parts[0][0], parts.at(-1).at(-1))) parts[0] = [...parts.pop(), ...parts[0].slice(1)];
      if (parts.length === 1 && parts[0].length === pl.length) out.push({ pl: parts[0], b: own });
      else for (const q of parts) if (length(q) >= shortest) out.push({ pl: q, b: box(q) });
    }
  }
  return out.map((q) => q.pl);
}
const boxes = new WeakMap();

/** Omrissene av feltene, der hvert felt er klippet mot de andre. */
export const outlines = (holes, to) => holes.flatMap((h) => (h.to === to ? cutAway([h.outline], holes.filter((o) => o !== h)) : []));

/** Etiketten nederst til venstre: én strek per bokstav, krympet hvis den er bredere enn arket. */
export function woodLabel(text, b, size) {
  const s = Math.min(size, (size * b.w) / Math.max(1, textWidth(text, size, { keepCase: true })));
  return textPolylines(text, b.x, b.y + b.h - s * 0.4, s, { keepCase: true });
}
