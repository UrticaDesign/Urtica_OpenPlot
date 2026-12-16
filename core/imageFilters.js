// core/imageFilters.js
// Rene bildefiltre på Float32Array-rutenett (verdier 0..1). DOM-fri, kjører i Web Worker.

/** Luminans (Rec. 709) fra RGBA-buffer til Float32Array i [0, 1]. Alfa blandes mot hvitt. */
export function toLuminance(data, width, height) {
  const out = new Float32Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    const a = data[p + 3] / 255;
    const r = (data[p] / 255) * a + (1 - a);
    const g = (data[p + 1] / 255) * a + (1 - a);
    const b = (data[p + 2] / 255) * a + (1 - a);
    out[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return out;
}

/** Én fargekanal (0=R, 1=G, 2=B) til [0, 1]. */
export function toChannel(data, width, height, channel) {
  const out = new Float32Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    const a = data[p + 3] / 255;
    out[i] = (data[p + channel] / 255) * a + (1 - a);
  }
  return out;
}

/** Separabel gaussisk blur. sigma i piksler. */
export function gaussianBlur(src, width, height, sigma) {
  if (!(sigma > 0.05)) return src.slice();
  if (sigma > 6) return boxBlur3(src, width, height, sigma);
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const kernel = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + radius] = v;
    sum += v;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

  const tmp = new Float32Array(width * height);
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k < 0 ? 0 : x + k >= width ? width - 1 : x + k;
        acc += src[row + xx] * kernel[k + radius];
      }
      tmp[row + x] = acc;
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k < 0 ? 0 : y + k >= height ? height - 1 : y + k;
        acc += tmp[yy * width + x] * kernel[k + radius];
      }
      out[y * width + x] = acc;
    }
  }
  return out;
}

/** Uskarp maske: src + amount * (src - blur(src)). */
export function sharpen(src, width, height, amount, sigma = 1.2) {
  if (!(amount > 0)) return src.slice();
  const blurred = gaussianBlur(src, width, height, sigma);
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = clamp01(src[i] + amount * (src[i] - blurred[i]));
  return out;
}

/**
 * Tonejustering på lysstyrke (1 = hvitt).
 * brightness -100..100, contrast 0.2..3, gamma 0.2..3 (mellomtoner), invert,
 * whiteCutoff: alt lysere enn dette blir rent hvitt, blackClip: alt mørkere blir rent sort.
 */
export function adjustTone(src, { brightness = 0, contrast = 1, gamma = 1, invert = false, whiteCutoff = 1, blackClip = 0 } = {}) {
  const out = new Float32Array(src.length);
  const b = brightness / 100;
  const g = 1 / Math.max(0.05, gamma);
  const span = Math.max(1e-3, whiteCutoff - blackClip);
  for (let i = 0; i < src.length; i++) {
    let v = src[i];
    if (invert) v = 1 - v;
    v = (v - 0.5) * contrast + 0.5 + b;
    v = clamp01(v);
    v = Math.pow(v, g);
    v = clamp01((v - blackClip) / span);
    out[i] = v;
  }
  return out;
}

/** Sobel-gradient. Returnerer { gx, gy, mag } (mag normalisert til [0, 1]). */
export function sobel(src, width, height) {
  const gx = new Float32Array(width * height);
  const gy = new Float32Array(width * height);
  const mag = new Float32Array(width * height);
  let max = 1e-9;
  const at = (x, y) => src[(y < 0 ? 0 : y >= height ? height - 1 : y) * width + (x < 0 ? 0 : x >= width ? width - 1 : x)];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x + 1, y - 1);
      const d = at(x - 1, y), f = at(x + 1, y);
      const g = at(x - 1, y + 1), h = at(x, y + 1), k = at(x + 1, y + 1);
      const sx = c + 2 * f + k - (a + 2 * d + g);
      const sy = g + 2 * h + k - (a + 2 * b + c);
      const i = y * width + x;
      gx[i] = sx;
      gy[i] = sy;
      const m = Math.hypot(sx, sy);
      mag[i] = m;
      if (m > max) max = m;
    }
  }
  for (let i = 0; i < mag.length; i++) mag[i] /= max;
  return { gx, gy, mag };
}

/** Difference of Gaussians – gir mykere, «tegnede» kanter. Returnerer [0, 1] der 1 = sterk kant. */
export function differenceOfGaussians(src, width, height, sigma = 1.2, k = 1.6, threshold = 0.0) {
  const a = gaussianBlur(src, width, height, sigma);
  const b = gaussianBlur(src, width, height, sigma * k);
  const out = new Float32Array(src.length);
  let max = 1e-9;
  for (let i = 0; i < src.length; i++) {
    // Mørke linjer: der den smale blurren er mørkere enn den brede
    const v = Math.max(0, b[i] - a[i] - threshold);
    out[i] = v;
    if (v > max) max = v;
  }
  for (let i = 0; i < out.length; i++) out[i] /= max;
  return out;
}

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Rask tilnærming til gaussisk blur for store radier: tre passeringer med boksfilter. */
function boxBlur3(src, width, height, sigma) {
  // Boksbredde som gir samme varians etter 3 passeringer
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  let a = Float32Array.from(src);
  let b = new Float32Array(width * height);
  for (let pass = 0; pass < 3; pass++) {
    boxH(a, b, width, height, r);
    boxV(b, a, width, height, r);
  }
  return a;
}

function boxH(src, dst, w, h, r) {
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[row + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      dst[row + x] = acc / n;
      const add = Math.min(w - 1, x + r + 1);
      const sub = Math.max(0, x - r);
      acc += src[row + add] - src[row + sub];
    }
  }
}

function boxV(src, dst, w, h, r) {
  const n = 2 * r + 1;
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = acc / n;
      const add = Math.min(h - 1, y + r + 1);
      const sub = Math.max(0, y - r);
      acc += src[add * w + x] - src[sub * w + x];
    }
  }
}
