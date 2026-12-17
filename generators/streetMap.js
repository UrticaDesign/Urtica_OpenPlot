// generators/streetMap.js
// By- og gatekart (Kategori 10 #1): veinett, vann, jernbane og bygninger fra OpenStreetMap,
// fordelt på pennelag etter type. Store veier kan tegnes med dobbel strek.

export const meta = {
  id: 'streetMap',
  name: 'By- og gatekart (OSM)',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['osm'],
  params: [
    { key: 'includeMotorways', label: 'Motorveier og hovedveier', type: 'checkbox', default: true },
    { key: 'includePrimaryRoads', label: 'Riksveier og fylkesveier', type: 'checkbox', default: true },
    { key: 'includeResidential', label: 'Boliggater', type: 'checkbox', default: true },
    { key: 'includeFootpaths', label: 'Stier og gangveier', type: 'checkbox', default: false },
    { key: 'includeRailways', label: 'Jernbane og trikk', type: 'checkbox', default: true },
    { key: 'includeWater', label: 'Vann, elver og kyst', type: 'checkbox', default: true },
    { key: 'includeBuildings', label: 'Bygninger', type: 'checkbox', default: false },
    { key: 'doubleStrokeMajorRoads', label: 'Dobbel strek for store veier', type: 'checkbox', default: false },
    { key: 'roadWidthMm', label: 'Bredde på doble veier (mm)', type: 'range', min: 0.4, max: 3, step: 0.05, default: 0.9, showIf: { doubleStrokeMajorRoads: true } },
    { key: 'layerAssignment', label: 'Lag', type: 'select', options: ['by-type', 'single-layer'], labels: { 'by-type': 'Etter type (egen penn per type)', 'single-layer': 'Alt på ett lag' }, default: 'by-type' },
  ],
};

/** Parallell forskyvning av en polylinje (enkel, med gjennomsnittlig normal i hjørnene). */
export function offsetPolyline(pl, d) {
  const n = pl.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pl[Math.max(0, i - 1)];
    const c = pl[Math.min(n - 1, i + 1)];
    let tx = c[0] - a[0];
    let ty = c[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    // Begrens forlengelsen i skarpe hjørner
    let k = 1;
    if (i > 0 && i < n - 1) {
      const ux = pl[i][0] - a[0];
      const uy = pl[i][1] - a[1];
      const ul = Math.hypot(ux, uy) || 1;
      const cos = (ux / ul) * tx + (uy / ul) * ty;
      k = 1 / Math.max(0.5, cos);
    }
    out.push([pl[i][0] - ty * d * k, pl[i][1] + tx * d * k]);
  }
  return out;
}

export function generate({ params: p, mapData: map }) {
  if (!map?.ways?.length) return [];
  const groups = [
    { on: p.includeMotorways, kinds: ['motorway'], name: 'Hovedveier', idx: 0, major: true },
    { on: p.includePrimaryRoads, kinds: ['primary'], name: 'Riksveier', idx: 0, major: true },
    { on: p.includeResidential, kinds: ['residential'], name: 'Gater', idx: 1 },
    { on: p.includeFootpaths, kinds: ['path'], name: 'Stier', idx: 1 },
    { on: p.includeWater, kinds: ['water', 'waterway', 'coastline'], name: 'Vann', idx: 2, color: '#1c7ed6' },
    { on: p.includeRailways, kinds: ['railway'], name: 'Jernbane', idx: 3 },
    { on: p.includeBuildings, kinds: ['building'], name: 'Bygninger', idx: 3 },
  ];
  const names = ['Hovedveier', 'Gater og stier', 'Vann', 'Jernbane og bygninger'];
  const colors = ['#000000', '#000000', '#1c7ed6', '#000000'];
  const byIdx = new Map();
  for (const g of groups) {
    if (!g.on) continue;
    let lines = map.project(g.kinds);
    if (g.major && p.doubleStrokeMajorRoads) lines = lines.flatMap((pl) => [offsetPolyline(pl, p.roadWidthMm / 2), offsetPolyline(pl, -p.roadWidthMm / 2)]);
    const idx = p.layerAssignment === 'single-layer' ? 0 : g.idx;
    if (!byIdx.has(idx)) byIdx.set(idx, []);
    byIdx.get(idx).push(...lines);
  }
  return [...byIdx.entries()].map(([idx, polylines]) => ({
    layerIndex: idx,
    color: p.layerAssignment === 'single-layer' ? '#000000' : colors[idx],
    name: p.layerAssignment === 'single-layer' ? 'Kart' : names[idx],
    polylines,
  }));
}
