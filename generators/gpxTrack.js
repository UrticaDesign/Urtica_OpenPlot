// generators/gpxTrack.js
// GPX-turkart (Kategori 10 #6): et GPX-spor (fjelltur, løpetur, sykkeltur) på et skandinavisk
// bakgrunnskart, med start/slutt-merker og valgfri høydeprofil nederst.

import { generate as topo } from './topoContours.js';
import { generate as streets } from './streetMap.js';
import { generate as coast } from './coastline.js';
import { offsetPolyline } from './streetMap.js';
import { haversineM } from '../core/geoProjection.js';

export const meta = {
  id: 'gpxTrack',
  name: 'GPX-turkart',
  category: 'Kart (Skandinavia)',
  usesMap: true,
  needs: ['gpx'],
  params: [
    { key: 'backgroundMode', label: 'Bakgrunn', type: 'select', options: ['topo-contours', 'street-map', 'coastline', 'none'], labels: { 'topo-contours': 'Høydekoter', 'street-map': 'Gatekart (OSM)', coastline: 'Kystlinje', none: 'Ingen' }, default: 'topo-contours' },
    { key: 'contourIntervalM', label: 'Bakgrunn: ekvidistanse (m)', type: 'range', min: 1, max: 200, step: 1, default: 25, showIf: { backgroundMode: 'topo-contours' } },
    { key: 'doubleTrackLine', label: 'Dobbel strek for sporet', type: 'checkbox', default: false },
    { key: 'showStartEndMarkers', label: 'Start- og sluttmerke', type: 'checkbox', default: true },
    { key: 'showElevationProfile', label: 'Høydeprofil nederst', type: 'checkbox', default: true },
    { key: 'profileHeightMm', label: 'Høydeprofilens høyde (mm)', type: 'range', min: 15, max: 45, step: 1, default: 22, showIf: { showElevationProfile: true } },
  ],
};

function circle(x, y, r) {
  const pts = [];
  for (let i = 0; i <= 24; i++) pts.push([x + r * Math.cos((i / 24) * Math.PI * 2), y + r * Math.sin((i / 24) * Math.PI * 2)]);
  return pts;
}

export function generate(ctx) {
  const { boundsMm: b, params: p, mapData: map } = ctx;
  if (!map) return [];
  const tracks = map.tracks || [];
  const profileH = p.showElevationProfile && tracks.length ? p.profileHeightMm : 0;
  // Høydeprofilen får en stripe nederst; kartet tegnes over den
  const mapB = profileH ? { ...b, h: b.h - profileH - 6 } : b;
  const layers = [];
  const bgCtx = { ...ctx, boundsMm: mapB };
  if (p.backgroundMode === 'topo-contours' && map.elevation) {
    for (const l of topo({ ...bgCtx, params: { autoInterval: false, contourIntervalM: p.contourIntervalM, indexContourEvery: 4, seaLevelContour: true, gridResolutionMm: 0.6, smoothingPasses: 1, minElevationM: 0, maxElevationM: 2500, minLengthMm: 2, overlayWaterFromOSM: true } }))
      layers.push({ ...l, layerIndex: Math.min(1, l.layerIndex) });
  } else if (p.backgroundMode === 'street-map' && map.ways.length) {
    for (const l of streets({ ...bgCtx, params: { includeMotorways: true, includePrimaryRoads: true, includeResidential: true, includeFootpaths: true, includeRailways: true, includeWater: true, includeBuildings: false, doubleStrokeMajorRoads: false, layerAssignment: 'single-layer' } }))
      layers.push({ ...l, layerIndex: 0 });
  } else if (p.backgroundMode === 'coastline' && map.elevation) {
    for (const l of coast({ ...bgCtx, params: { waterRippleCount: 3, rippleSpacingMm: 1.4, rippleGrowthFactor: 1.15, hatchLand: false, hatchWater: false, hatchSpacingMm: 1.5, hatchAngleDeg: 45, minIslandAreaMm2: 1.5, gridResolutionMm: 0.5, includeLakes: true } }))
      layers.push({ ...l, layerIndex: Math.min(1, l.layerIndex) });
  }
  // Klipp bakgrunnen til kartstripen, så den ikke går inn i profilen
  if (profileH) for (const l of layers) l.polylines = l.polylines.map((pl) => pl.filter(([, y]) => y <= mapB.y + mapB.h)).filter((pl) => pl.length >= 2);

  const track = [];
  const marks = [];
  for (const t of tracks) {
    const pl = map.projectTrack(t);
    if (p.doubleTrackLine) track.push(offsetPolyline(pl, 0.35), offsetPolyline(pl, -0.35));
    else track.push(pl);
    if (p.showStartEndMarkers) {
      const [sx, sy] = pl[0];
      const [ex, ey] = pl[pl.length - 1];
      marks.push(circle(sx, sy, 1.6), circle(sx, sy, 0.6));
      marks.push(circle(ex, ey, 1.6), [[ex - 1.1, ey - 1.1], [ex + 1.1, ey + 1.1]], [[ex - 1.1, ey + 1.1], [ex + 1.1, ey - 1.1]]);
    }
  }
  layers.push({ layerIndex: 2, color: '#e03131', name: 'Spor', polylines: track.concat(marks) });

  if (profileH) {
    // Høyde fra GPX-en, eller fra høydedataene der GPX-en mangler høyde
    const pts = tracks.flat();
    let dist = 0;
    const prof = [];
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) dist += haversineM(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      let e = pts[i][2];
      if (e == null && map.elevation) e = map.elevation(pts[i][0], pts[i][1]);
      if (Number.isFinite(e)) prof.push([dist, e]);
    }
    if (prof.length > 1) {
      const lo = Math.min(...prof.map((q) => q[1]));
      const hi = Math.max(...prof.map((q) => q[1]), lo + 1);
      const top = b.y + b.h - profileH;
      const X = (d) => b.x + (d / dist) * b.w;
      const Y = (e) => b.y + b.h - ((e - lo) / (hi - lo)) * (profileH - 2);
      const line = prof.map(([d, e]) => [X(d), Y(e)]);
      const axis = [[b.x, top], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]];
      layers.push({ layerIndex: 3, color: '#000000', name: 'Høydeprofil', polylines: [line, axis] });
    }
  }
  return layers;
}
