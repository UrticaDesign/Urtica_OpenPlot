// core/mapPresets.js
// Ferdige kartområder i Skandinavia. Høydedata ligger som Terrarium-kodet PNG i assets/maps/
// (hentet på forhånd, fordi testsiden ikke kan hente fra andre nettsteder). Dekker 1,9 × radius.
// osm: true betyr at gatedata fra OpenStreetMap ligger ved som assets/maps/<id>.osm.json.

export const MAP_PRESETS = [
  { id: 'lysefjorden', name: 'Stavanger / Lysefjorden', lat: 59.005, lon: 6.22, radiusKm: 12, dem: { zoom: 11, x0: 270623, y0: 154523, w: 1159, h: 1168 } },
  { id: 'oslo', name: 'Oslo', lat: 59.913, lon: 10.739, radiusKm: 5, dem: { zoom: 12, x0: 555071, y0: 304512, w: 993, h: 999 } },
  { id: 'bergen', name: 'Bergen', lat: 60.392, lon: 5.324, radiusKm: 5, dem: { zoom: 12, x0: 539292, y0: 301701, w: 1007, h: 1014 } },
  { id: 'lofoten', name: 'Lofoten (Reine)', lat: 67.94, lon: 13.1, radiusKm: 12, dem: { zoom: 10, x0: 140214, y0: 62449, w: 795, h: 801 } },
  { id: 'jotunheimen', name: 'Jotunheimen', lat: 61.62, lon: 8.35, radiusKm: 12, dem: { zoom: 11, x0: 273677, y0: 146780, w: 1256, h: 1265 } },
  { id: 'stockholm', name: 'Stockholm', lat: 59.329, lon: 18.069, radiusKm: 5, dem: { zoom: 12, x0: 576430, y0: 307884, w: 976, h: 983 } },
  { id: 'goteborg', name: 'Göteborg', lat: 57.7089, lon: 11.9746, radiusKm: 5, dem: { zoom: 12, x0: 558701, y0: 316944, w: 931, h: 939 } },
  { id: 'kobenhavn', name: 'København', lat: 55.6761, lon: 12.5683, radiusKm: 5, dem: { zoom: 12, x0: 560454, y0: 327755, w: 883, h: 889 } },
];

export const getMapPreset = (id) => MAP_PRESETS.find((p) => p.id === id) || null;
