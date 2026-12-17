// generators/meshModel.js
// 3D-modell: innebygde legemer (platonske og arkimediske, geodetisk kule, Menger-svamp, edelsten …)
// eller en opplastet STL/OBJ (fra 3D-printing), tegnet med skjulte linjer fjernet. Tre uttrykk som kan
// kombineres: kanter (knekk og silhuett), skyggeskravering som følger flatene, og snitt som lagene i en
// 3D-printer. Bro mellom 3D-printing og penplotter.

import { builtinModel, meshFromTriangles, renderMesh, MODEL_IDS, MODEL_LABELS } from '../core/mesh3d.js';

export const meta = {
  id: 'meshModel',
  name: '3D-modell (STL og legemer)',
  category: '3D og romlig',
  seedless: true,
  usesModel: true,
  params: [
    { key: 'source', label: 'Modell', type: 'select', options: ['builtin', 'upload'], labels: { builtin: 'Innebygd legeme', upload: 'Opplastet STL eller OBJ' }, default: 'builtin', help: 'Last opp en STL fra 3D-printing (Tinkercad, Printables) i seksjonen «3D-modell» i panelet.' },
    { key: 'model', label: 'Legeme', type: 'select', options: MODEL_IDS, labels: MODEL_LABELS, default: 'truncatedIcosahedron', showIf: { source: 'builtin' } },
    { key: 'detail', label: 'Detalj (geodetisk kule, Menger, edelsten)', type: 'range', min: 1, max: 4, step: 1, default: 2, showIf: { source: 'builtin', model: ['geodesic', 'menger', 'roundedCube', 'gem'] } },
    { key: 'yawDeg', label: 'Dreiing (°)', type: 'range', min: -180, max: 180, step: 1, default: 30 },
    { key: 'elevationDeg', label: 'Kamerahøyde (°)', type: 'range', min: -90, max: 90, step: 1, default: 25 },
    { key: 'rollDeg', label: 'Rull (°)', type: 'range', min: -180, max: 180, step: 1, default: 0 },
    { key: 'perspective', label: 'Perspektiv (0 = ortografisk)', type: 'range', min: 0, max: 1, step: 0.01, default: 0.25 },
    { key: 'sizePct', label: 'Størrelse på arket (%)', type: 'range', min: 20, max: 100, step: 1, default: 94 },
    { type: 'heading', label: 'Kanter' },
    { key: 'edges', label: 'Kanter', type: 'select', options: ['feature', 'silhouette', 'all', 'none'], labels: { feature: 'Knekk og omriss', silhouette: 'Bare omriss', all: 'Alle trekanter (trådmodell)', none: 'Ingen' }, default: 'feature' },
    { key: 'featureDeg', label: 'Knekk fra vinkel (°)', type: 'range', min: 1, max: 90, step: 1, default: 25, showIf: { edges: 'feature' }, help: 'Lav verdi viser flere kanter. Høy verdi viser bare skarpe knekk.' },
    { type: 'heading', label: 'Skygge' },
    { key: 'hatchOn', label: 'Skyggeskravering', type: 'checkbox', default: true },
    { key: 'hatchLevels', label: 'Antall tonetrinn (kryss)', type: 'range', min: 1, max: 5, step: 1, default: 3, showIf: { hatchOn: true } },
    { key: 'hatchSpacingMm', label: 'Linjetetthet', type: 'range', min: 0.3, max: 4, step: 0.05, default: 1.2, reverse: true, showIf: { hatchOn: true } },
    { key: 'hatchAngleDeg', label: 'Vinkel på skraveringen (°)', type: 'range', min: 0, max: 180, step: 1, default: 45, showIf: { hatchOn: true } },
    { key: 'lightYawDeg', label: 'Lyset fra siden (°)', type: 'range', min: -180, max: 180, step: 1, default: -45, showIf: { hatchOn: true } },
    { key: 'lightElevDeg', label: 'Lyset ovenfra (°)', type: 'range', min: -80, max: 80, step: 1, default: 35, showIf: { hatchOn: true } },
    { key: 'smoothShade', label: 'Myk skygge på runde flater', type: 'checkbox', default: true, showIf: { hatchOn: true }, help: 'Skyggen glir jevnt over runde flater, men skarpe knekk beholdes.' },
    { key: 'ambient', label: 'Grunnlys', type: 'range', min: 0, max: 0.8, step: 0.01, default: 0.15, showIf: { hatchOn: true } },
    { type: 'heading', label: 'Snitt (som lag i 3D-printer)' },
    { key: 'slices', label: 'Antall snitt (0 = av)', type: 'range', min: 0, max: 200, step: 1, default: 0 },
    { key: 'sliceAxis', label: 'Snittretning', type: 'select', options: ['z', 'x', 'y'], labels: { z: 'Vannrett (høyde)', x: 'Loddrett, langs x', y: 'Loddrett, langs y' }, default: 'z', showIf: { slices: '!0' } },
    { key: 'depthToleranceMm', advanced: true, label: 'Toleranse for skjulte linjer', type: 'range', min: 0.001, max: 0.05, step: 0.001, default: 0.012 },
    { key: 'layerMode', label: 'Lag', type: 'select', options: ['own', 'single'], labels: { own: 'Kanter, skygge og snitt på hvert sitt lag', single: 'Alt på ett lag' }, default: 'own' },
  ],
};

let cache = { key: null, mesh: null };

function getMesh(p, modelData) {
  if (p.source === 'upload' && modelData && modelData.triangles && modelData.triangles.length >= 9) {
    const key = `up:${modelData.id}`;
    if (cache.key !== key) cache = { key, mesh: meshFromTriangles(modelData.triangles) };
    return { mesh: cache.mesh, note: null };
  }
  const key = `b:${p.model}:${p.detail}`;
  if (cache.key !== key) cache = { key, mesh: builtinModel(p.model, p.detail) };
  return { mesh: cache.mesh, note: p.source === 'upload' ? 'Ingen 3D-fil lastet opp ennå: viser et innebygd legeme.' : null };
}

export function generate({ boundsMm: b, params: p, modelData, progress }) {
  const { mesh } = getMesh(p, modelData);
  progress?.(0.2);
  const r = renderMesh(mesh, b, {
    camera: { yawDeg: p.yawDeg, elevationDeg: p.elevationDeg, rollDeg: p.rollDeg, perspective: p.perspective },
    fill: p.sizePct / 100,
    edges: p.edges,
    featureDeg: p.featureDeg,
    hatch: p.hatchOn ? { levels: p.hatchLevels, spacingMm: p.hatchSpacingMm, angleDeg: p.hatchAngleDeg, lightYawDeg: p.lightYawDeg, lightElevDeg: p.lightElevDeg, ambient: p.ambient, smooth: p.smoothShade } : null,
    slices: p.slices > 0 ? { count: p.slices, axis: p.sliceAxis } : null,
    depthTol: p.depthToleranceMm,
  });
  progress?.(1);
  if (p.layerMode === 'single') return [{ layerIndex: 0, name: '3D-modell', polylines: [...r.hatch, ...r.slices, ...r.edges] }];
  return [
    { layerIndex: 0, name: 'Kanter', polylines: r.edges },
    { layerIndex: 1, name: 'Skygge', polylines: r.hatch },
    { layerIndex: 2, name: 'Snitt', polylines: r.slices },
  ]
    .filter((l) => l.polylines.length)
    .map((l, i) => ({ ...l, layerIndex: i }));
}
