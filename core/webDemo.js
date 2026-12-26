// core/webDemo.js
// Testbilder av edderkoppnett mot mørk bakgrunn, regnet ut av programmet selv (ingen foto, ingen kilder å
// klarere). Fasiten følger med: navet, eikene og avstanden mellom fangtrådene.

import { createRng } from './prng.js';
import { createNoise } from './noise.js';
import { WEBS, dewDrops, orbWeb } from './spiderWeb.js';

export const WEB_DEMOS = {
  dew: { seed: 4, web: 'cross', light: 0.55, dew: true, grain: 5, radii: 26, mesh: 13 },
  sector: { seed: 9, web: 'sector', light: 0.6, dew: false, grain: 6, radii: 24, mesh: 12 },
  faint: { seed: 15, web: 'autumn', light: 0.26, dew: false, grain: 8, radii: 18, mesh: 17 },
};

export function webDemo(kind = 'dew', width = 800, height = 800) {
  const o = WEB_DEMOS[kind] || WEB_DEMOS.dew;
  const rng = createRng(o.seed);
  const noise = createNoise(o.seed);
  const [W, H] = [width, height];
  const k = width / 800;
  const web = orbWeb({ box: { x: 0, y: 0, w: W, h: H }, web: WEBS[o.web], level: 3, radii: o.radii, mesh: o.mesh * k, hang: 0.15, rng });
  const light = new Float32Array(W * H);
  const dot = (x, y, r, v) => {
    for (let j = Math.max(0, Math.floor(y - r - 1)); j <= Math.min(H - 1, y + r + 1); j++)
      for (let i = Math.max(0, Math.floor(x - r - 1)); i <= Math.min(W - 1, x + r + 1); i++) {
        const c = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(i + 0.5 - x, j + 0.5 - y))) * v;
        if (c > light[j * W + i]) light[j * W + i] = c;
      }
  };
  const draw = (lines, r, v) => {
    for (const pl of lines) for (let i = 1; i < pl.length; i++) {
      const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
      const n = Math.max(1, Math.ceil(l / 0.7));
      for (let s = 0; s <= n; s++) {
        const [x, y] = [pl[i - 1][0] + ((pl[i][0] - pl[i - 1][0]) * s) / n, pl[i - 1][1] + ((pl[i][1] - pl[i - 1][1]) * s) / n];
        dot(x, y, r, v * (0.8 + 0.25 * noise.simplex2(x / 60, y / 60)));
      }
    }
  };
  draw([...web.frame, ...web.spokes, ...web.hub], 0.75 * k, o.light);
  draw(web.spiral, 0.7 * k, o.light * 0.95);
  if (o.dew) for (const [x, y, r] of dewDrops([...web.spiral, ...web.spokes], { spacing: 9 * k, size: 4.4 * k, vary: 0.6, rng })) dot(x, y, r, 1);
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const blur = 0.5 + 0.5 * noise.simplex2(x / 170, y / 170);
      const g = rng.range(-o.grain, o.grain);
      const v = light[p];
      for (const [c, lo, hi] of [[0, 22, 46], [1, 34, 66], [2, 26, 44]]) data[p * 4 + c] = (lo + (hi - lo) * blur) * (1 - v) + 238 * v + g;
      data[p * 4 + 3] = 255;
    }
  return { id: `web-${kind}`, name: `web-${kind}`, data, width: W, height: H, truth: { hub: web.center, spokes: web.spokes, angles: web.angles, mesh: o.mesh * k, spiral: web.spiral } };
}
