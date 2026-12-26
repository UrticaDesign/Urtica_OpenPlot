// core/relief.js
// Gir flate former buk, så de kan skyggelegges (core/shade.js): kongleskjell, brostein, kapsler, blader og ganger i bark.
// Hver form hvelver seg fra kanten og innover. Furer (for eksempel bladnerver) ligger dypere enn resten. DOM-fri.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * @param {Array<{rings, furrows?}>} plates  formene bakfra og framover. rings: omriss og hull (mm). furrows: linjer som ligger dypt
 * @param {object} o
 *   round: hvor langt inn fra kanten formen krummer (mm). Uten den er hele formen hvelvet.
 *   sign: 1 = buer ut, −1 = er en grop. body: hvor mye alle formene til sammen hvelver seg som én kropp (0–1).
 *   bumps: { size, amount, noise } ujevn overflate, for eksempel løv
 * @returns {Array} legemer til shadeLines (ett, eller ingen når det ikke er noe å skyggelegge)
 */
export function relief(plates, { round = Infinity, sign = 1, body = 0, bumps = null } = {}) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { rings } of plates) for (const r of rings) for (const [x, y] of r) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  if (!(x1 > x0 && y1 > y0)) return [];
  const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const cell = clamp(Math.sqrt(box.w * box.h) / 620, 0.12, 0.6);
  const [W, H] = [Math.ceil(box.w / cell) + 4, Math.ceil(box.h / cell) + 4];
  const [ox, oy] = [x0 - 2 * cell, y0 - 2 * cell];
  const own = new Int32Array(W * H).fill(-1);
  const low = new Uint8Array(W * H);
  plates.forEach(({ rings, furrows = [] }, id) => {
    paint(rings, (o) => {
      own[o] = id;
      low[o] = 0;
    });
    for (const pl of furrows) for (let i = 1; i < pl.length; i++) {
      const [a, b] = [pl[i - 1], pl[i]];
      const n = Math.max(1, Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) / cell) * 1.5));
      for (let k = 0; k <= n; k++) {
        const o = Math.floor((a[1] + ((b[1] - a[1]) * k) / n - oy) / cell) * W + Math.floor((a[0] + ((b[0] - a[0]) * k) / n - ox) / cell);
        if (own[o] === id) low[o] = 1;
      }
    }
  });
  // Rutene med midten innenfor ringene (hull går fra)
  function paint(rings, put) {
    const [top, end] = rings.flat().reduce(([a, b], q) => [Math.min(a, q[1]), Math.max(b, q[1])], [Infinity, -Infinity]);
    for (let j = Math.max(0, Math.floor((top - oy) / cell)); j <= Math.min(H - 1, Math.ceil((end - oy) / cell)); j++) {
      const y = oy + (j + 0.5) * cell;
      const xs = [];
      for (const r of rings) for (let i = 0; i < r.length; i++) {
        const [a, b] = [r[i], r[(i + 1) % r.length]];
        if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - ox) / cell - 0.5)); i < Math.min(W, (xs[k + 1] - ox) / cell - 0.5); i++) put(j * W + i);
    }
  }

  const z = bulge(own, low, round / cell, plates.length);
  if (body) {
    const all = Int32Array.from(own, (v) => (v < 0 ? -1 : 0));
    const big = bulge(all, new Uint8Array(W * H), Infinity, 1);
    for (let o = 0; o < z.length; o++) z[o] = z[o] * (1 - body * 0.35) + big[o] * body;
  }
  for (let o = 0; o < z.length; o++) z[o] *= cell * sign;
  if (bumps) for (let o = 0; o < z.length; o++) if (own[o] >= 0) z[o] += bumps.amount * bumps.noise.simplex2(((o % W) * cell) / bumps.size, (Math.floor(o / W) * cell) / bumps.size);

  /** Høyden i ruter: null i kanten, og som en del av en kule innover. */
  function bulge(label, stop, reach, count) {
    const d = new Float32Array(W * H).fill(1e6);
    for (let o = 0; o < d.length; o++) {
      if (label[o] < 0) d[o] = 0;
      else if (stop[o] || label[o - 1] !== label[o] || label[o + 1] !== label[o] || label[o - W] !== label[o] || label[o + W] !== label[o]) d[o] = 0.5;
    }
    const D = Math.SQRT2;
    const pull = (o, n, by) => { if (label[n] === label[o] && d[n] + by < d[o]) d[o] = d[n] + by; };
    for (let o = W + 1; o < d.length - W - 1; o++) if (label[o] >= 0) { pull(o, o - 1, 1); pull(o, o - W, 1); pull(o, o - W - 1, D); pull(o, o - W + 1, D); }
    for (let o = d.length - W - 2; o > W; o--) if (label[o] >= 0) { pull(o, o + 1, 1); pull(o, o + W, 1); pull(o, o + W + 1, D); pull(o, o + W - 1, D); }
    const far = new Float32Array(count);
    for (let o = 0; o < d.length; o++) if (label[o] >= 0) far[label[o]] = Math.max(far[label[o]], d[o]);
    const out = new Float32Array(W * H);
    for (let o = 0; o < d.length; o++) if (label[o] >= 0) {
      const R = Math.max(1, Math.min(reach, far[label[o]]));
      const t = Math.min(1, d[o] / R);
      out[o] = R * Math.sqrt(t * (2 - t));
    }
    // Midtlinjene i avstandskartet er skarpe rygger: de rundes av
    const rounds = clamp(Math.round(Math.min(reach, Math.max(...far)) * 0.5), 3, 14);
    for (let k = 0; k < rounds; k++) {
      const was = out.slice();
      for (let o = W; o < out.length - W; o++) if (label[o] >= 0 && !stop[o]) {
        let [sum, n] = [was[o] * 2, 2];
        for (const e of [o - 1, o + 1, o - W, o + W]) if (label[e] === label[o]) {
          sum += was[e];
          n++;
        }
        out[o] = sum / n;
      }
    }
    return out;
  }

  const facing = (x, y) => {
    const [i, j] = [Math.floor((x - ox) / cell), Math.floor((y - oy) / cell)];
    if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1) return null;
    const o = j * W + i;
    if (own[o] < 0) return null;
    const slope = (d) => {
      const [a, b] = [own[o - d] === own[o] ? o - d : o, own[o + d] === own[o] ? o + d : o];
      return a === b ? 0 : (z[b] - z[a]) / (((b - a) / d) * cell);
    };
    const [u, v] = [slope(1), slope(W)];
    const l = Math.hypot(u, v, 1);
    return { n: [-u / l, -v / l, 1 / l], z: z[o], id: own[o], hollow: false };
  };
  return [{ box, facing }];
}

/** Et legeme av et rutenett med høyder (core/heightField.js), for eksempel bølger. amount: høyden på én enhet (mm). */
export function fieldRelief(g, amount) {
  const { cols, rows, data, cellMm, x0, y0, b } = g;
  const facing = (x, y) => {
    const [i, j] = [Math.floor((x - x0) / cellMm), Math.floor((y - y0) / cellMm)];
    if (i < 1 || j < 1 || i >= cols - 1 || j >= rows - 1 || x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) return null;
    const o = j * cols + i;
    const [u, v] = [((data[o + 1] - data[o - 1]) * amount) / (2 * cellMm), ((data[o + cols] - data[o - cols]) * amount) / (2 * cellMm)];
    const l = Math.hypot(u, v, 1);
    return { n: [-u / l, -v / l, 1 / l], z: data[o] * amount, id: 0, hollow: false };
  };
  return [{ box: { ...b }, facing }];
}
