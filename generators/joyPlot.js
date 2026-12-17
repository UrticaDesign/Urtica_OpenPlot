// generators/joyPlot.js
// Joy Plot (Ridge Lines) med skjult linjefjerning. Ren JS, ingen p5/DOM.

export const meta = {
  id: 'joyPlot',
  name: 'Joy Plot (Ridge Lines)',
  category: 'Terreng og bølger',
  params: [
    { key: 'lineCount', label: 'Antall linjer', type: 'range', min: 15, max: 150, step: 1, default: 60 },
    { key: 'amplitudeMm', label: 'Amplitude (mm)', type: 'range', min: 5, max: 60, step: 0.5, default: 22 },
    { key: 'noiseType', label: 'Støytype', type: 'select', options: ['perlin', 'simplex', 'ridged'], default: 'simplex' },
    { key: 'noiseScaleX', label: 'Støyskala X', type: 'range', min: 0.005, max: 0.1, step: 0.001, default: 0.03 },
    { key: 'noiseScaleY', label: 'Støyskala Y', type: 'range', min: 0.005, max: 0.1, step: 0.001, default: 0.02 },
    { key: 'octaves', label: 'Oktaver', type: 'range', min: 1, max: 5, step: 1, default: 3 },
    { key: 'persistence', label: 'Persistens', type: 'range', min: 0.2, max: 0.8, step: 0.01, default: 0.5 },
    { key: 'lacunarity', label: 'Lakunaritet', type: 'range', min: 1.5, max: 3.0, step: 0.05, default: 2.0 },
    { key: 'xStepMm', label: 'X-steg (mm)', type: 'range', min: 0.3, max: 2.0, step: 0.05, default: 0.6 },
    { key: 'baselineEnvelope', label: 'Konvolutt', type: 'select', options: ['gaussian', 'tukey', 'cosine', 'flat'], default: 'gaussian' },
    { key: 'edgeFalloff', label: 'Kantdemping', type: 'range', min: 0, max: 1, step: 0.01, default: 1, showIf: { baselineEnvelope: '!flat' } },
    { key: 'falloffWidth', label: 'Dempingsbredde', type: 'range', min: 0.1, max: 0.5, step: 0.01, default: 0.18, showIf: { baselineEnvelope: ['gaussian', 'tukey'] } },
    { key: 'peakBias', label: 'Topp-forsterkning', type: 'range', min: 0.5, max: 3.0, step: 0.05, default: 1.6 },
    { key: 'hiddenLineRemoval', label: 'Skjul bakre linjer', type: 'checkbox', default: true },
    { key: 'perspectiveTilt', label: 'Perspektiv', type: 'range', min: 0, max: 1, step: 0.01, default: 0 },
    { key: 'baselineJitterMm', label: 'Grunnlinje-jitter (mm)', type: 'range', min: 0, max: 3, step: 0.05, default: 0 },
    { key: 'smoothingPasses', label: 'Utjevning', type: 'range', min: 0, max: 3, step: 1, default: 0 },
    { key: 'layerSplitMode', label: 'Lagfordeling', type: 'select', options: ['single', 'alternating', 'by-elevation'], default: 'single', showIf: (p) => (p.layerCount || 1) > 1 },
  ],
};

function envelope(u, p) {
  const w = p.falloffWidth;
  let e;
  switch (p.baselineEnvelope) {
    case 'tukey': {
      if (u < w) e = 0.5 - 0.5 * Math.cos((Math.PI * u) / w);
      else if (u > 1 - w) e = 0.5 - 0.5 * Math.cos((Math.PI * (1 - u)) / w);
      else e = 1;
      break;
    }
    case 'cosine':
      e = 0.5 - 0.5 * Math.cos(Math.PI * 2 * u);
      break;
    case 'flat':
      e = 1;
      break;
    case 'gaussian':
    default: {
      const d = u - 0.5;
      e = Math.exp(-(d * d) / (2 * w * w));
    }
  }
  return 1 - p.edgeFalloff + p.edgeFalloff * e;
}

function smooth(values, passes) {
  let v = values;
  for (let s = 0; s < passes; s++) {
    const n = v.slice();
    for (let i = 1; i < v.length - 1; i++) n[i] = (v[i - 1] + 2 * v[i] + v[i + 1]) / 4;
    v = n;
  }
  return v;
}

export function generate({ boundsMm, params: p, rng, noise, progress }) {
  const { x: bx, y: by, w: bw, h: bh } = boundsMm;
  const steps = Math.max(2, Math.ceil(bw / p.xStepMm));
  const dx = bw / steps;
  const n = Math.round(p.lineCount);
  const layerCount = p.layerCount || 1;

  // Øverste grunnlinje ligger én amplitude under toppmargen
  const topBase = by + Math.min(p.amplitudeMm, bh * 0.5);
  const span = by + bh - topBase;

  // Horisont: minste y (høyeste punkt på arket) tegnet så langt per x-indeks
  const horizon = new Float64Array(steps + 1).fill(Infinity);
  const layers = new Map();
  const push = (li, pl) => {
    if (pl.length < 2) return;
    if (!layers.has(li)) layers.set(li, []);
    layers.get(li).push(pl);
  };

  // Tegn fra fremste (nederste) til bakerste linje
  for (let row = n - 1; row >= 0; row--) {
    progress?.((n - 1 - row) / n);
    const t = n === 1 ? 1 : row / (n - 1); // 0 = bak/topp, 1 = fram/bunn
    const tilt = p.perspectiveTilt;
    const ty = Math.pow(t, 1 + tilt * 1.5);
    const baseY = topBase + span * ty + (p.baselineJitterMm ? rng.range(-1, 1) * p.baselineJitterMm : 0);
    const ampScale = 1 - tilt * 0.6 * (1 - t);

    let disp = new Array(steps + 1);
    for (let i = 0; i <= steps; i++) {
      const x = bx + i * dx;
      const u = i / steps;
      const nv = noise.noise01(x * p.noiseScaleX, row * (bh / n) * p.noiseScaleY, {
        type: p.noiseType,
        octaves: p.octaves,
        persistence: p.persistence,
        lacunarity: p.lacunarity,
      });
      disp[i] = Math.pow(envelope(u, p), p.peakBias) * nv * p.amplitudeMm * ampScale;
    }
    disp = smooth(disp, p.smoothingPasses);

    const ys = disp.map((d) => baseY - d);
    const rowLayer = p.layerSplitMode === 'alternating' ? row % layerCount : 0;

    const emit = (pl, maxD) => {
      let li = rowLayer;
      if (p.layerSplitMode === 'by-elevation') {
        li = Math.min(layerCount - 1, Math.floor((maxD / (p.amplitudeMm * ampScale + 1e-9)) * layerCount));
      }
      push(li, pl);
    };

    if (!p.hiddenLineRemoval) {
      const pl = ys.map((y, i) => [bx + i * dx, y]);
      emit(pl, Math.max(...disp));
      continue;
    }

    // Skjult linjefjerning: bryt polylinjen der den går bak horisonten,
    // og interpoler det nøyaktige krysningspunktet så linjene møtes rent.
    const vis = ys.map((y, i) => y < horizon[i] - 1e-6);
    let current = null;
    let maxD = 0;
    const crossing = (i) => {
      const a0 = ys[i - 1] - horizon[i - 1];
      const a1 = ys[i] - horizon[i];
      const f = Math.abs(a0 - a1) < 1e-12 ? 0.5 : a0 / (a0 - a1);
      return [bx + (i - 1 + f) * dx, ys[i - 1] + (ys[i] - ys[i - 1]) * f];
    };
    for (let i = 0; i <= steps; i++) {
      const x = bx + i * dx;
      if (i > 0 && vis[i] !== vis[i - 1]) {
        const cp = crossing(i);
        if (vis[i]) {
          current = [cp];
          maxD = 0;
        } else if (current) {
          current.push(cp);
          emit(current, maxD);
          current = null;
        }
      }
      if (vis[i]) {
        if (!current) {
          current = [];
          maxD = 0;
        }
        current.push([x, ys[i]]);
        if (disp[i] > maxD) maxD = disp[i];
      }
    }
    if (current) emit(current, maxD);
    for (let i = 0; i <= steps; i++) if (ys[i] < horizon[i]) horizon[i] = ys[i];
  }

  return [...layers.entries()].map(([layerIndex, polylines]) => ({
    layerIndex,
    color: '#000000',
    polylines,
  }));
}
