// core/imageSampler.js
// Felles bildemotor for Kategori 5 (bilde til plotter). DOM-fri: tar imot rå piksler
// ({ data: Uint8ClampedArray, width, height }) og kan derfor bygges inne i Web Worker.
//
// Alle oppslag skjer i millimeter på arket. Bildet plasseres i tegneområdet (boundsMm)
// med cover/contain/stretch, zoom, forskyvning og speiling.

import { rankFilter } from './lineInk.js';
import { WIDER_RANGES, widen } from './ranges.js';
import { toLuminance, toChannel, gaussianBlur, sharpen, adjustTone, sobel, differenceOfGaussians, clamp01 } from './imageFilters.js';

/** Globale bildeinnstillinger, vises i panelet når en bildegenerator er valgt. */
export const IMAGE_SECTION = {
  title: 'Bilde & forbehandling',
  params: [
    { key: 'imageAutoSuggest', label: '✨ Tilpass innstillingene automatisk til nye bilder', type: 'checkbox', default: true },
    { key: 'fitAreaToImage', label: 'Tilpass tegneområdet til bildets format', type: 'checkbox', default: true },
    { key: 'autoOrientation', label: 'Velg stående/liggende etter bildet', type: 'checkbox', default: true },
    { key: 'linkCrop', label: '🔒 Lås beskjæringen (alle sider likt)', type: 'checkbox', default: false },
    { key: 'cropLeftPct', label: 'Beskjær venstre (%)', type: 'range', min: 0, max: 45, step: 0.5, default: 0 },
    { key: 'cropRightPct', label: 'Beskjær høyre (%)', type: 'range', min: 0, max: 45, step: 0.5, default: 0 },
    { key: 'cropTopPct', label: 'Beskjær topp (%)', type: 'range', min: 0, max: 45, step: 0.5, default: 0 },
    { key: 'cropBottomPct', label: 'Beskjær bunn (%)', type: 'range', min: 0, max: 45, step: 0.5, default: 0 },
    { key: 'scaleMode', label: 'Utsnitt', type: 'select', options: ['cover', 'contain', 'stretch'], labels: { cover: 'Fyll (cover)', contain: 'Tilpass (contain)', stretch: 'Strekk' }, default: 'cover' },
    { key: 'zoom', label: 'Zoom', type: 'range', min: 0.2, max: 8, step: 0.01, default: 1 },
    { key: 'offsetXMm', label: 'Forskyv X (mm)', type: 'range', min: -250, max: 250, step: 0.5, default: 0 },
    { key: 'offsetYMm', label: 'Forskyv Y (mm)', type: 'range', min: -250, max: 250, step: 0.5, default: 0 },
    { key: 'flipHorizontal', label: 'Speilvend', type: 'checkbox', default: false },
    { key: 'backgroundRemoval', label: 'Fjern bakgrunn (papirtone, skygger)', type: 'range', min: 0, max: 1, step: 0.01, default: 0 },
    { key: 'brightness', label: 'Lysstyrke', type: 'range', min: -100, max: 100, step: 1, default: 0 },
    { key: 'contrast', label: 'Kontrast', type: 'range', min: 0.2, max: 3, step: 0.01, default: 1.1 },
    { key: 'gamma', label: 'Gamma (mellomtoner)', type: 'range', min: 0.2, max: 3, step: 0.01, default: 1 },
    { key: 'invert', label: 'Inverter (hvit penn på mørkt papir)', type: 'checkbox', default: false },
    { key: 'whiteCutoff', label: 'Hvitgrense', type: 'range', min: 0.8, max: 1, step: 0.005, default: 0.95 },
    { key: 'blackClip', label: 'Sortgrense', type: 'range', min: 0, max: 0.2, step: 0.005, default: 0.02 },
    { key: 'blurRadiusPx', label: 'Blur (px)', type: 'range', min: 0, max: 25, step: 0.1, default: 0.8 },
    { key: 'sharpenAmount', label: 'Skarphet', type: 'range', min: 0, max: 2, step: 0.01, default: 0.3 },
    { key: 'showImageUnderlay', label: 'Vis bildet under (kun skjerm)', type: 'checkbox', default: false, previewOnly: true },
  ],
};

widen(IMAGE_SECTION.params, WIDER_RANGES.image);

export const IMAGE_PARAM_KEYS = IMAGE_SECTION.params.map((p) => p.key);

export function defaultImageSettings() {
  const out = {};
  for (const p of IMAGE_SECTION.params) out[p.key] = p.default;
  return out;
}

/** Beskjæringsrektangel i piksler: { x, y, w, h }. */
export function cropRect(imgW, imgH, s = {}) {
  const l = Math.floor((imgW * (s.cropLeftPct || 0)) / 100);
  const r = Math.floor((imgW * (s.cropRightPct || 0)) / 100);
  const t = Math.floor((imgH * (s.cropTopPct || 0)) / 100);
  const b = Math.floor((imgH * (s.cropBottomPct || 0)) / 100);
  const w = Math.max(4, imgW - l - r);
  const h = Math.max(4, imgH - t - b);
  return { x: Math.min(l, imgW - w), y: Math.min(t, imgH - h), w, h };
}

/** Kopierer ut et beskåret RGBA-bilde. */
export function cropImage(image, s = {}) {
  const c = cropRect(image.width, image.height, s);
  if (c.x === 0 && c.y === 0 && c.w === image.width && c.h === image.height) return image;
  const data = new Uint8ClampedArray(c.w * c.h * 4);
  for (let y = 0; y < c.h; y++) {
    const src = ((c.y + y) * image.width + c.x) * 4;
    data.set(image.data.subarray(src, src + c.w * 4), y * c.w * 4);
  }
  return { ...image, data, width: c.w, height: c.h };
}

/**
 * Tegneområdet krympet til bildets (beskårne) proporsjoner, sentrert innenfor margene.
 * Da ligger hele bildet på arket, og forhåndsvisning, SVG og PDF viser nøyaktig det samme.
 */
export function fitBoundsToImage(boundsMm, imgW, imgH, s = {}) {
  const c = cropRect(imgW, imgH, s);
  const k = Math.min(boundsMm.w / c.w, boundsMm.h / c.h);
  const w = c.w * k;
  const h = c.h * k;
  return { x: boundsMm.x + (boundsMm.w - w) / 2, y: boundsMm.y + (boundsMm.h - h) / 2, w, h };
}

/**
 * Beregner hvordan bildet ligger på arket. Returnerer transform mellom mm og piksler.
 * Delt med forhåndsvisningen slik at bilde-underlaget ligger nøyaktig likt.
 */
export function computePlacement(imgW, imgH, boundsMm, s = {}) {
  const { x: bx, y: by, w: bw, h: bh } = boundsMm;
  const zoom = s.zoom ?? 1;
  let sx;
  let sy;
  if (s.scaleMode === 'stretch') {
    sx = (bw / imgW) * zoom;
    sy = (bh / imgH) * zoom;
  } else {
    const k = s.scaleMode === 'contain' ? Math.min(bw / imgW, bh / imgH) : Math.max(bw / imgW, bh / imgH);
    sx = sy = k * zoom;
  }
  const cx = bx + bw / 2 + (s.offsetXMm ?? 0);
  const cy = by + bh / 2 + (s.offsetYMm ?? 0);
  return {
    mmPerPxX: sx,
    mmPerPxY: sy,
    // Øvre venstre hjørne av bildet i mm
    x: cx - (imgW * sx) / 2,
    y: cy - (imgH * sy) / 2,
    w: imgW * sx,
    h: imgH * sy,
    flip: !!s.flipHorizontal,
  };
}

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number,brush?:{w:number,h:number,data:Float32Array}}} image
 *   brush: penselen i designvinduet (core/toneBrush.js); pikslene er alt gjort mørkere eller lysere
 * @param {{x:number,y:number,w:number,h:number}} boundsMm
 * @param {object} settings  se IMAGE_SECTION
 */
export function createImageSampler(sourceImage, boundsMm, settings = {}) {
  let image = sourceImage;
  const s = { ...defaultImageSettings(), ...settings };
  image = cropImage(image, s);
  const crop = cropRect(sourceImage.width, sourceImage.height, s);
  const W = image.width;
  const H = image.height;
  const place = computePlacement(W, H, boundsMm, s);

  // Forbehandling: luminans -> blur -> skarphet -> tone. Resultat: lysstyrke, 1 = hvitt.
  let lum = toLuminance(image.data, W, H);
  if (s.backgroundRemoval > 0) lum = removeBackground(lum, W, H, s.backgroundRemoval);
  if (s.blurRadiusPx > 0) lum = gaussianBlur(lum, W, H, s.blurRadiusPx);
  if (s.sharpenAmount > 0) lum = sharpen(lum, W, H, s.sharpenAmount);
  const toneOpts = {
    brightness: s.brightness,
    contrast: s.contrast,
    gamma: s.gamma,
    invert: s.invert,
    whiteCutoff: s.whiteCutoff,
    blackClip: s.blackClip,
  };
  const brightness = adjustTone(lum, toneOpts);

  // Dyre buffere beregnes først når noen spør etter dem
  let sobelCache = null;
  const dogCache = new Map();
  const channelCache = new Map();

  const getSobel = () => (sobelCache ||= sobel(brightness, W, H));
  const getDog = (sigma = 1.2) => {
    const key = sigma.toFixed(2);
    if (!dogCache.has(key)) dogCache.set(key, differenceOfGaussians(brightness, W, H, sigma));
    return dogCache.get(key);
  };
  const getChannel = (ch) => {
    if (channelCache.has(ch)) return channelCache.get(ch);
    let buf;
    if (ch === 'r' || ch === 'g' || ch === 'b') {
      buf = adjustTone(toChannel(image.data, W, H, { r: 0, g: 1, b: 2 }[ch]), toneOpts);
    } else {
      // CMYK fra justert RGB (enkel modell): verdien er «blekkmengde», 0 = ingen
      const r = getChannel('r');
      const g = getChannel('g');
      const b = getChannel('b');
      buf = new Float32Array(W * H);
      for (let i = 0; i < buf.length; i++) {
        const k = 1 - Math.max(r[i], g[i], b[i]);
        const d = 1 - k || 1;
        if (ch === 'k') buf[i] = 1 - k;
        else if (ch === 'c') buf[i] = 1 - (1 - r[i] - k) / d;
        else if (ch === 'm') buf[i] = 1 - (1 - g[i] - k) / d;
        else buf[i] = 1 - (1 - b[i] - k) / d;
      }
    }
    channelCache.set(ch, buf);
    return buf;
  };

  /** mm -> flyttalls-pikselkoordinat (pikselsentre ligger på heltall + 0.5) */
  function mmToPx(xMm, yMm) {
    let px = (xMm - place.x) / place.mmPerPxX;
    const py = (yMm - place.y) / place.mmPerPxY;
    if (place.flip) px = W - px;
    return [px, py];
  }

  function pxToMm(px, py) {
    const fx = place.flip ? W - px : px;
    return [place.x + fx * place.mmPerPxX, place.y + py * place.mmPerPxY];
  }

  const inside = (px, py) => px >= 0 && py >= 0 && px < W && py < H;

  /** Bilineær oppslag i en buffer. Utenfor bildet returneres `outside`. */
  function bilinear(buf, xMm, yMm, outside) {
    const [px, py] = mmToPx(xMm, yMm);
    if (!inside(px, py)) return outside;
    const fx = px - 0.5;
    const fy = py - 0.5;
    const x0 = Math.max(0, Math.min(W - 1, Math.floor(fx)));
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(fy)));
    const x1 = Math.min(W - 1, x0 + 1);
    const y1 = Math.min(H - 1, y0 + 1);
    const tx = clamp01(fx - x0);
    const ty = clamp01(fy - y0);
    const a = buf[y0 * W + x0];
    const b = buf[y0 * W + x1];
    const c = buf[y1 * W + x0];
    const d = buf[y1 * W + x1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }

  const sampler = {
    settings: s,
    width: W,
    height: H,
    placement: place,
    mmToPx,
    pxToMm,
    /** mm per piksel (gjennomsnitt) – nyttig for å velge steglengder */
    mmPerPx: (place.mmPerPxX + place.mmPerPxY) / 2,

    insideImage(xMm, yMm) {
      const [px, py] = mmToPx(xMm, yMm);
      return inside(px, py);
    },

    /** Lysstyrke i [0, 1], 1 = hvitt. Utenfor bildet: 1. */
    sampleBrightness(xMm, yMm) {
      return bilinear(brightness, xMm, yMm, 1);
    },

    /** Mørkhet i [0, 1], 1 = sort. */
    sampleDarkness(xMm, yMm) {
      return 1 - bilinear(brightness, xMm, yMm, 1);
    },

    /** Penselen i designvinduet: −1 (dempet) til 1 (forsterket), 0 der det ikke er malt. */
    sampleBrush(xMm, yMm) {
      const m = sourceImage.brush;
      if (!m) return 0;
      const [px, py] = mmToPx(xMm, yMm);
      if (!inside(px, py)) return 0;
      const i = Math.min(m.w - 1, Math.floor(((px + crop.x) / sourceImage.width) * m.w));
      const j = Math.min(m.h - 1, Math.floor(((py + crop.y) / sourceImage.height) * m.h));
      return m.data[j * m.w + i];
    },

    /**
     * Gradient i lysstyrke, i arkets mm-retning. Peker mot lysere område.
     * Returnerer { gx, gy, magnitude (0..1), angle (rad) }. tangentAngle = angle + π/2 følger konturene.
     */
    sampleGradient(xMm, yMm) {
      const { gx, gy, mag } = getSobel();
      let x = bilinear(gx, xMm, yMm, 0);
      const y = bilinear(gy, xMm, yMm, 0);
      if (place.flip) x = -x;
      return { gx: x, gy: y, magnitude: bilinear(mag, xMm, yMm, 0), angle: Math.atan2(y, x) };
    },

    /** Kantstyrke i [0, 1]. method: 'sobel' | 'dog'. */
    sampleEdge(xMm, yMm, method = 'sobel', sigma = 1.2) {
      const buf = method === 'dog' ? getDog(sigma) : getSobel().mag;
      return bilinear(buf, xMm, yMm, 0);
    },

    /** Fargekanal: 'r'|'g'|'b' gir lysstyrke i kanalen; 'c'|'m'|'y'|'k' gir lysstyrke der 0 = full blekkdekning. */
    sampleChannel(xMm, yMm, channel) {
      return bilinear(getChannel(channel), xMm, yMm, 1);
    },

    /** Direkte tilgang til rutenett for algoritmer som jobber per piksel (kantsporing, marching squares). */
    grids: {
      get brightness() {
        return brightness;
      },
      get sobel() {
        return getSobel();
      },
      dog: getDog,
      /** Bildet slik det er, uten kontrast, hvitgrense og de andre toneinnstillingene. 'grey' | 'r' | 'g' | 'b' */
      raw: (ch) => (ch === 'grey' ? toLuminance(image.data, W, H) : toChannel(image.data, W, H, { r: 0, g: 1, b: 2 }[ch])),
      channel: getChannel,
    },

    /**
     * Subtraktiv blekkbuffer: en kopi av mørkheten som «lyses opp» etter hvert som linjer tegnes.
     * Brukes av grådige algoritmer (subtraktiv skissing, trådkunst, skribling, skisse-skygger).
     * resolutionMm: rutestørrelse i mm (grovere = raskere).
     */
    createInkBuffer(resolutionMm = 0.5, darknessSource = null) {
      const { x: bx, y: by, w: bw, h: bh } = boundsMm;
      const cell = Math.max(0.1, resolutionMm);
      const gw = Math.max(1, Math.ceil(bw / cell));
      const gh = Math.max(1, Math.ceil(bh / cell));
      const ink = new Float32Array(gw * gh);
      for (let j = 0; j < gh; j++) {
        for (let i = 0; i < gw; i++) {
          const xm = bx + (i + 0.5) * cell;
          const ym = by + (j + 0.5) * cell;
          ink[j * gw + i] = darknessSource ? darknessSource(xm, ym) : sampler.sampleDarkness(xm, ym);
        }
      }
      const idx = (xMm, yMm) => {
        const i = Math.floor((xMm - bx) / cell);
        const j = Math.floor((yMm - by) / cell);
        if (i < 0 || j < 0 || i >= gw || j >= gh) return -1;
        return j * gw + i;
      };
      // Går langs en linje i steg på en halv celle
      const walk = (x0, y0, x1, y1, fn) => {
        const len = Math.hypot(x1 - x0, y1 - y0);
        const n = Math.max(1, Math.ceil(len / (cell * 0.5)));
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          const id = idx(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
          if (id >= 0) fn(id);
        }
        return n + 1;
      };
      return {
        cellMm: cell,
        cols: gw,
        rows: gh,
        data: ink,
        sample(xMm, yMm) {
          const id = idx(xMm, yMm);
          return id < 0 ? 0 : ink[id];
        },
        /** Gjennomsnittlig gjenværende mørkhet langs en linje. */
        lineScore(x0, y0, x1, y1) {
          let sum = 0;
          const n = walk(x0, y0, x1, y1, (id) => (sum += ink[id]));
          return sum / n;
        },
        /** Trekker fra `amount` mørkhet langs linjen (minimum 0). */
        lightenLine(x0, y0, x1, y1, amount) {
          walk(x0, y0, x1, y1, (id) => {
            ink[id] = Math.max(0, ink[id] - amount);
          });
        },
        lightenAt(xMm, yMm, amount) {
          const id = idx(xMm, yMm);
          if (id >= 0) ink[id] = Math.max(0, ink[id] - amount);
        },
        /** Gjennomsnittlig mørkhet igjen i hele bufferen. */
        mean() {
          let s2 = 0;
          for (let i = 0; i < ink.length; i++) s2 += ink[i];
          return s2 / ink.length;
        },
      };
    },
  };
  return sampler;
}

/**
 * Fjerner bakgrunn: bakgrunnen anslås som det lyseste i et stort vindu (strekene forsvinner),
 * glattes, og bildet deles på den. Papirtone, skygger og ujevnt lys blir hvitt. Høyere styrke
 * bleker også lyse gråtoner nær bakgrunnen helt bort.
 */
export function removeBackground(lum, W, H, strength) {
  const r = Math.max(3, Math.round(Math.max(W, H) * 0.025));
  const bg = gaussianBlur(rankFilter(lum, W, H, r, true), W, H, r);
  const mix = Math.min(1, strength * 2);
  const lift = 1 - 0.45 * strength;
  const out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) {
    const norm = Math.min(1, lum[i] / Math.max(0.05, bg[i]));
    const v = lum[i] + (norm - lum[i]) * mix;
    out[i] = Math.min(1, v / lift);
  }
  return out;
}
