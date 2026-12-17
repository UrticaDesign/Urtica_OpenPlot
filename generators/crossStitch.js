// generators/crossStitch.js
// Korssting fra bilde: et rutenett av kryss som i broderi. Mørke ruter får fullt kryss,
// mellomtoner halvt kryss (én skråstrek), og de mørkeste kan få dobbelt kryss.
// Valgfri «baksting» (konturlinje) langs kantene mellom lyst og mørkt, som i broderimønstre.
// Metoden kommer fra tradisjonelt korssting og maskinbroderi (f.eks. Ink/Stitch).

export const meta = {
  id: 'crossStitch',
  name: 'Korssting (broderi)',
  category: 'Bilde til plotter',
  usesImage: true,
  params: [
    { key: 'cellMm', label: 'Rutestørrelse (mm)', type: 'range', min: 1, max: 10, step: 0.1, default: 2.6 },
    { key: 'levels', label: 'Tonetrinn', type: 'select', options: ['2', '3', '4'], labels: { 2: 'To (kryss eller ingenting)', 3: 'Tre (halvt og helt kryss)', 4: 'Fire (halvt, helt og dobbelt)' }, default: '3' },
    { key: 'threshold', label: 'Lysere enn dette får ingen sting', type: 'range', min: 0.05, max: 0.9, step: 0.01, default: 0.25 },
    { key: 'stitchInset', label: 'Luft i ruten', type: 'range', min: 0, max: 0.4, step: 0.01, default: 0.12 },
    { key: 'backstitch', label: 'Baksting (kontur langs mørke kanter)', type: 'checkbox', default: false },
    { key: 'backstitchLevel', label: 'Kontur der mørkheten krysser', type: 'range', min: 0.1, max: 0.9, step: 0.01, default: 0.5, showIf: { backstitch: true } },
    { key: 'serpentine', label: 'Sy rad for rad frem og tilbake (færre løft)', type: 'checkbox', default: true },
  ],
};

export function generate({ boundsMm: b, params: p, imageSampler: img, progress }) {
  const s = Math.max(1, p.cellMm ?? 2.6);
  const cols = Math.max(2, Math.floor(b.w / s)), rows = Math.max(2, Math.floor(b.h / s));
  const x0 = b.x + (b.w - cols * s) / 2, y0 = b.y + (b.h - rows * s) / 2;
  const L = Number(p.levels ?? 3);
  const th = p.threshold ?? 0.25;
  const m = s * (p.stitchInset ?? 0.12);
  const dark = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      // Gjennomsnitt av fire punkter i ruten
      let d = 0;
      for (const [u, v] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) d += img.sampleDarkness(x0 + (i + u) * s, y0 + (j + v) * s);
      dark[j * cols + i] = d / 4;
    }
  progress?.(0.5);
  const slash = [], back = [], extra = [];
  for (let j = 0; j < rows; j++) {
    const order = p.serpentine !== false && j % 2 ? [...Array(cols).keys()].reverse() : [...Array(cols).keys()];
    // Først alle «/» i raden, så alle «\» tilbake, som når man syr korssting for hånd
    const rowA = [], rowB = [];
    for (const i of order) {
      const d = dark[j * cols + i];
      if (d < th) continue;
      const t = (d - th) / Math.max(1e-6, 1 - th);
      const lvl = Math.min(L - 1, Math.floor(t * L * 0.999) + 1);
      const x = x0 + i * s, y = y0 + j * s;
      rowA.push([[x + m, y + s - m], [x + s - m, y + m]]);
      if (lvl >= 2 || L === 2) rowB.push([[x + m, y + m], [x + s - m, y + s - m]]);
      if (lvl >= 3) extra.push([[x + s / 2, y + m], [x + s / 2, y + s - m]], [[x + m, y + s / 2], [x + s - m, y + s / 2]]);
    }
    slash.push(...rowA, ...rowB.reverse());
  }
  if (p.backstitch) {
    const lv = p.backstitchLevel ?? 0.5;
    const on = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && dark[j * cols + i] >= lv;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        if (on(i, j) !== on(i, j - 1) && i < cols) back.push([[x0 + i * s, y0 + j * s], [x0 + (i + 1) * s, y0 + j * s]]);
        if (on(i, j) !== on(i - 1, j) && j < rows) back.push([[x0 + i * s, y0 + j * s], [x0 + i * s, y0 + (j + 1) * s]]);
      }
  }
  const layers = [{ layerIndex: 0, name: 'Kryss', polylines: slash.concat(extra) }];
  if (back.length) layers.push({ layerIndex: 1, name: 'Baksting', polylines: back });
  return layers;
}
