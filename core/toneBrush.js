// core/toneBrush.js
// Pensel som forsterker eller demper områder i bildet før det går til algoritmene (Urtica 25. des.).
// Penselen tegner ingen egne streker. Den gjør bildet mørkere (Forsterk: flere streker eller prikker)
// eller lysere (Demp: færre) der det males, og algoritmen tegner området på nytt i samme stil som resten.
// Styrken tilpasses motivet: et område blir aldri mørkere enn de mørkeste delene av bildet, og et helt
// hvitt område får en jevn tone hentet fra tonene rundt. Ren JS, ingen DOM.

const MAX_SIDE = 1024;

/** Maske i et rutenett med høyst 1024 punkter på den lengste siden. Verdier fra −1 (demp) til 1 (forsterk). */
export function createToneMask(imgW, imgH, maxSide = MAX_SIDE) {
  const k = Math.min(1, maxSide / Math.max(imgW, imgH));
  const w = Math.max(1, Math.round(imgW * k));
  const h = Math.max(1, Math.round(imgH * k));
  return { w, h, sx: w / imgW, sy: h / imgH, imgW, imgH, data: new Float32Array(w * h), count: 0 };
}

export function countTone(mask) {
  let n = 0;
  for (let i = 0; i < mask.data.length; i++) if (Math.abs(mask.data[i]) > 0.002) n++;
  mask.count = n;
  return n;
}

/**
 * Ett penselstrøk: en «kapsel» fra a til b (bildets piksler) med radius r og myk kant.
 * `cov` er dekningen for hele strøket (0–1, størst verdi teller), så et strøk som går over seg selv
 * ikke blir sterkere. Nye strøk oppå gamle bygger seg derimot opp.
 * mode: 'up' (forsterk), 'down' (demp) eller 'erase' (fjern maling). strength 0–1, softness 0–1,
 * pressure 0–1 (pennetrykk).
 * `snap` er masken slik den var før strøket. Returnerer antall punkter som ble endret.
 */
export function paintTone(mask, cov, snap, ax, ay, bx, by, rPx, { mode = 'up', strength = 0.5, softness = 0.5, pressure = 1 } = {}) {
  const { w: W, h: H, data, sx, sy } = mask;
  const Ax = ax * sx, Ay = ay * sy, Bx = bx * sx, By = by * sy;
  const r = Math.max(0.75, rPx * (sx + sy) / 2);
  const hard = 1 - Math.max(0, Math.min(1, softness)) * 0.95; // andel av radien med full styrke
  const x0 = Math.max(0, Math.floor(Math.min(Ax, Bx) - r));
  const x1 = Math.min(W - 1, Math.ceil(Math.max(Ax, Bx) + r));
  const y0 = Math.max(0, Math.floor(Math.min(Ay, By) - r));
  const y1 = Math.min(H - 1, Math.ceil(Math.max(Ay, By) + r));
  if (x0 > x1 || y0 > y1) return 0;
  const dx = Bx - Ax, dy = By - Ay;
  const l2 = dx * dx + dy * dy;
  const sign = mode === 'down' ? -1 : 1;
  const s = Math.max(0, Math.min(1, strength));
  let changed = 0;
  for (let y = y0; y <= y1; y++) {
    const py = y + 0.5 - Ay;
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - Ax;
      let t = l2 > 0 ? (px * dx + py * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - dx * t, qy = py - dy * t;
      const dist = Math.sqrt(qx * qx + qy * qy) / r;
      if (dist >= 1) continue;
      let f = 1;
      if (dist > hard) {
        const u = (dist - hard) / (1 - hard);
        f = 1 - u * u * (3 - 2 * u); // myk overgang (smoothstep)
      }
      f *= pressure; // Apple Pencil: trykket styrer styrken
      const i = y * W + x;
      if (f <= cov[i]) continue;
      cov[i] = f;
      const before = snap[i];
      let v = mode === 'erase' ? before * (1 - s * f) : before + sign * s * f;
      v = v < -1 ? -1 : v > 1 ? 1 : v;
      if (v !== data[i]) {
        data[i] = v;
        changed++;
      }
    }
  }
  return changed;
}

/** Glidende gjennomsnitt (boks) i begge retninger, to ganger, så det blir nesten som en gaussisk uskarphet. */
function blur(src, W, H, R) {
  let a = src;
  const tmp = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      let acc = 0;
      const row = y * W;
      for (let x = -R; x <= R; x++) acc += a[row + Math.min(W - 1, Math.max(0, x))];
      for (let x = 0; x < W; x++) {
        tmp[row + x] = acc / (2 * R + 1);
        acc += a[row + Math.min(W - 1, x + R + 1)] - a[row + Math.max(0, x - R)];
      }
    }
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let y = -R; y <= R; y++) acc += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
      for (let y = 0; y < H; y++) {
        out[y * W + x] = acc / (2 * R + 1);
        acc += tmp[Math.min(H - 1, y + R + 1) * W + x] - tmp[Math.max(0, y - R) * W + x];
      }
    }
    a = out.slice();
  }
  return a;
}

function sample(arr, W, H, x, y) {
  // Bilineær verdi i et rutenett (x, y i rutenettets enheter, sentrert i punktene)
  const fx = Math.max(0, Math.min(W - 1, x - 0.5));
  const fy = Math.max(0, Math.min(H - 1, y - 0.5));
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const a = arr[y0 * W + x0] * (1 - tx) + arr[y0 * W + x1] * tx;
  const b = arr[y1 * W + x0] * (1 - tx) + arr[y1 * W + x1] * tx;
  return a * (1 - ty) + b * ty;
}

/**
 * Bildet med penselen brukt (ny kopi av RGBA-pikslene). Fargetonen beholdes: pikslene blir bare
 * mørkere eller lysere. Gjennomsiktige piksler regnes som hvite.
 */
export function applyTone(pixels, imgW, imgH, mask) {
  const out = new Uint8ClampedArray(pixels);
  if (!mask || !mask.count) return out;
  const { w: W, h: H, data, sx, sy } = mask;
  // Mørkhet (0 = hvit, 1 = svart) i maskens rutenett, som gjennomsnitt av pikslene i hver rute
  const sum = new Float32Array(W * H);
  const n = new Float32Array(W * H);
  const hist = new Uint32Array(256);
  let dark = 0;
  for (let y = 0; y < imgH; y++) {
    const gy = Math.min(H - 1, Math.floor(y * sy));
    for (let x = 0; x < imgW; x++) {
      const k = (y * imgW + x) * 4;
      const a = pixels[k + 3] / 255;
      const L = (0.299 * pixels[k] + 0.587 * pixels[k + 1] + 0.114 * pixels[k + 2]) * a + 255 * (1 - a);
      const d = 1 - L / 255;
      const gi = gy * W + Math.min(W - 1, Math.floor(x * sx));
      sum[gi] += d;
      n[gi]++;
      if (d > 0.05) {
        hist[Math.min(255, Math.round(d * 255))]++;
        dark++;
      }
    }
  }
  for (let i = 0; i < sum.length; i++) sum[i] = n[i] ? sum[i] / n[i] : 0;
  // Motivets tonespenn: de mørkeste delene (95. persentil) og en typisk tone (median)
  const pct = (q) => {
    if (!dark) return null;
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= dark * q) return v / 255;
    }
    return 1;
  };
  const dMax = Math.max(0.35, pct(0.95) ?? 0.8);
  const ref = Math.max(0.15, Math.min(0.6, pct(0.5) ?? 0.35));
  // Tonene rundt: uskarp mørkhet med radius omtrent 4 % av bildet
  const local = blur(sum, W, H, Math.max(2, Math.round(Math.max(W, H) * 0.04)));
  for (let y = 0; y < imgH; y++) {
    const my = (y + 0.5) * sy;
    for (let x = 0; x < imgW; x++) {
      const t = sample(data, W, H, (x + 0.5) * sx, my);
      if (t > -0.003 && t < 0.003) continue;
      const k = (y * imgW + x) * 4;
      const a = pixels[k + 3] / 255;
      const r = pixels[k] * a + 255 * (1 - a);
      const g = pixels[k + 1] * a + 255 * (1 - a);
      const b = pixels[k + 2] * a + 255 * (1 - a);
      const d = 1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      let d2;
      if (t > 0) {
        // Forsterk: mellomtoner blir mørkere (detaljene beholdes), helt hvitt får en jevn tone fra omgivelsene,
        // men aldri mørkere enn de mørkeste delene av motivet
        const dg = 1 - Math.pow(1 - d, 1 + 3 * t);
        const m = sample(local, W, H, (x + 0.5) * sx, my);
        const floor = t * Math.max(m, ref * 0.6);
        // (litt mørkere enn det mørkeste tillates, så også jevne bilder kan forsterkes)
        d2 = Math.min(Math.max(dg, floor), Math.max(d, dMax, Math.min(0.95, d + 0.25 * t)));
      } else {
        // Demp: området blir lysere, ved full styrke nesten hvitt
        d2 = d * (1 + 0.95 * t);
      }
      let R, G, B;
      if (d2 >= d) {
        const ratio = (1 - d2) / Math.max(1e-3, 1 - d);
        R = r * ratio; G = g * ratio; B = b * ratio;
      } else {
        const q = d > 1e-3 ? d2 / d : 1;
        R = 255 - (255 - r) * q; G = 255 - (255 - g) * q; B = 255 - (255 - b) * q;
      }
      out[k] = R; out[k + 1] = G; out[k + 2] = B; out[k + 3] = 255;
    }
  }
  return out;
}

/** RGBA-bilde (maskens størrelse) som viser hvor det er malt: blått = forsterk, gult = demp. */
export function toneOverlayPixels(mask) {
  const { w, h, data } = mask;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i++) {
    const t = data[i];
    if (t > -0.003 && t < 0.003) continue;
    const k = i * 4;
    if (t > 0) { px[k] = 28; px[k + 1] = 110; px[k + 2] = 214; } else { px[k] = 245; px[k + 1] = 159; px[k + 2] = 0; }
    px[k + 3] = Math.round(30 + Math.abs(t) * 110);
  }
  return px;
}
