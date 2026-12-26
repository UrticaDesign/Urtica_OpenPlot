// core/boneShade.js
// Skygge på knokler: korte streker innover fra kanten på den siden som vender bort fra lyset. DOM-fri.

import { fillRings } from './fillEngine.js';
import { resample } from './polyline.js';

/** Hvor langt det er rett over til andre siden fra p i retningen d. */
function across(ring, p, d) {
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]];
    const e = [b[0] - a[0], b[1] - a[1]];
    const det = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(det) < 1e-12) continue;
    const f = [a[0] - p[0], a[1] - p[1]];
    const t = (f[0] * e[1] - f[1] * e[0]) / det;
    const u = (f[0] * d[1] - f[1] * d[0]) / det;
    if (t > 0.02 && t < best && u >= 0 && u <= 1) best = t;
  }
  return best;
}

/**
 * Skyggestreker i et lukket omriss.
 * @param {object} o  light: retningen mot lyset [x, y] med y nedover. spacing (mm). tone 0–1 (lengden på strekene). flat: tynn plate, med smal skygge. rng
 */
export function edgeShade(ring, { light, spacing, tone, flat = false, rng }) {
  const out = [];
  const area = ring.reduce((s, [x, y], i) => s + x * ring[(i + 1) % ring.length][1] - y * ring[(i + 1) % ring.length][0], 0);
  const turn = Math.sign(area) || 1;
  const pts = resample(ring, spacing);
  for (let i = 1; i < pts.length - 1; i++) {
    const [dx, dy] = [pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]];
    const l = Math.hypot(dx, dy) || 1;
    const n = [(dy / l) * turn, (-dx / l) * turn]; // ut av omrisset
    const dark = -(n[0] * light[0] + n[1] * light[1]);
    const jitter = rng.random();
    if (dark < 0.12) continue;
    // Strekene heller litt langs kanten, så de følger en rund form
    const d = [-n[0] * 0.94 + (dx / l) * 0.34, -n[1] * 0.94 + (dy / l) * 0.34];
    const room = across(ring, pts[i], d);
    if (!Number.isFinite(room) || room < spacing * 0.7) continue;
    const reach = Math.min(room * 0.72, (flat ? 0.3 : 0.62) * room * tone * (0.35 + 0.65 * dark) * (0.75 + 0.5 * jitter) * 1.4, flat ? spacing * 9 : spacing * 16);
    if (reach > spacing * 0.35) out.push([pts[i], [pts[i][0] + d[0] * reach, pts[i][1] + d[1] * reach]]);
  }
  return out;
}

/** Hulrom, som øyehulen: tette, parallelle streker på tvers av lyset. */
export function hollowShade(ring, { light, spacing, rng, noise }) {
  const angleDeg = (Math.atan2(light[1], light[0]) * 180) / Math.PI + 90;
  return fillRings([ring], { pattern: 'parallel', spacingMm: spacing, angleDeg }, rng, noise);
}
