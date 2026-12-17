// generators/terrainJoy.js
// Ekte terreng som Joy Plot (Kategori 10 #3): høydeprofiler langs N vannrette snitt over et
// skandinavisk fjell- eller fjordområde, tegnet forfra og bakover med skjult linjefjerning.

export const meta = {
  id: 'terrainJoy',
  name: 'Terreng-joyplot (ekte høyder)',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['dem'],
  params: [
    { key: 'lineCount', label: 'Antall linjer', type: 'range', min: 25, max: 150, step: 1, default: 70 },
    { key: 'xStepMm', label: 'Punktavstand langs linjen (mm)', type: 'range', min: 0.4, max: 2, step: 0.05, default: 0.6 },
    { key: 'verticalExaggeration', label: 'Høydeoverdrivelse', type: 'range', min: 0.5, max: 8, step: 0.1, default: 2.5 },
    { key: 'viewAngleDeg', label: 'Se fra retning (°, 0 = sør)', type: 'range', min: 0, max: 360, step: 1, default: 0 },
    { key: 'skipSeaLevel', label: 'Skjul hav (bare fjellsilhuett)', type: 'checkbox', default: false },
    { key: 'seaLevelThresholdM', label: 'Havnivå (m)', type: 'range', min: 0, max: 10, step: 0.5, default: 1, showIf: { skipSeaLevel: true } },
    { key: 'smoothingPasses', label: 'Utjevning', type: 'range', min: 0, max: 3, step: 1, default: 1 },
    { key: 'hiddenLineRemoval', label: 'Skjul bakre linjer', type: 'checkbox', default: true },
  ],
};

export function generate({ boundsMm: b, params: p, mapData: map, progress }) {
  if (!map?.elevation) return [];
  const n = Math.round(p.lineCount);
  const steps = Math.max(2, Math.ceil(b.w / p.xStepMm));
  const dx = b.w / steps;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const a = (p.viewAngleDeg * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  // Hvor høyt en meter blir på arket: kartets mm per meter × overdrivelse
  const k = map.view.mmPerMeter * p.verticalExaggeration;
  const rows = [];
  let maxE = 1;
  for (let r = 0; r < n; r++) {
    const v = b.y + (b.h * (r + 0.5)) / n;
    const row = new Float32Array(steps + 1);
    for (let i = 0; i <= steps; i++) {
      // Roter samplingspunktet rundt midten for å se terrenget fra en annen kant
      const u = b.x + i * dx - cx;
      const w = v - cy;
      const [lat, lon] = map.view.unproject(cx + u * ca - w * sa, cy + u * sa + w * ca);
      const e = map.elevation(lat, lon);
      row[i] = Number.isFinite(e) ? e : 0;
      if (row[i] > maxE) maxE = row[i];
    }
    for (let s = 0; s < p.smoothingPasses; s++) for (let i = 1; i < steps; i++) row[i] = (row[i - 1] + 2 * row[i] + row[i + 1]) / 4;
    rows.push({ v, row });
  }
  progress?.(0.6);
  // Tegn forfra (nederst) og bakover; horisonten er det høyeste (minste y) som er tegnet så langt
  const horizon = new Float32Array(steps + 1).fill(Infinity);
  const lines = [];
  for (let r = n - 1; r >= 0; r--) {
    const { v, row } = rows[r];
    const ys = Array.from(row, (e) => v - Math.max(0, e) * k);
    const sea = Array.from(row, (e) => p.skipSeaLevel && e <= p.seaLevelThresholdM);
    let cur = null;
    const flush = () => {
      if (cur && cur.length >= 2) lines.push(cur);
      cur = null;
    };
    for (let i = 0; i <= steps; i++) {
      const visible = !sea[i] && (!p.hiddenLineRemoval || ys[i] < horizon[i] - 1e-6);
      const x = b.x + i * dx;
      if (visible) {
        if (!cur) {
          // Start nøyaktig der linjen kommer fram bak horisonten
          if (i > 0 && p.hiddenLineRemoval && !sea[i - 1] && ys[i - 1] >= horizon[i - 1]) {
            const a0 = ys[i - 1] - horizon[i - 1];
            const a1 = ys[i] - horizon[i];
            const f = a0 / (a0 - a1 || 1e-9);
            cur = [[x - dx + f * dx, ys[i - 1] + (ys[i] - ys[i - 1]) * f]];
          } else cur = [];
        }
        cur.push([x, ys[i]]);
      } else if (cur) {
        if (p.hiddenLineRemoval && !sea[i]) {
          const a0 = ys[i - 1] - horizon[i - 1];
          const a1 = ys[i] - horizon[i];
          const f = a0 / (a0 - a1 || 1e-9);
          cur.push([x - dx + f * dx, ys[i - 1] + (ys[i] - ys[i - 1]) * f]);
        }
        flush();
      }
    }
    flush();
    for (let i = 0; i <= steps; i++) if (!sea[i]) horizon[i] = Math.min(horizon[i], ys[i]);
  }
  progress?.(1);
  return [{ layerIndex: 0, color: '#000000', name: 'Terrenglinjer', polylines: lines }];
}
