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
  { id: 'hjorring', name: 'Hjørring kommune', lat: 57.46, lon: 9.95, radiusKm: 24, dem: { zoom: 10, x0: 137762, y0: 79129, w: 1110, h: 1118 } },
  { id: 'frederikshavn', name: 'Frederikshavn kommune', lat: 57.5, lon: 10.43, radiusKm: 28, dem: { zoom: 10, x0: 138019, y0: 78980, w: 1296, h: 1306 } },
  { id: 'stavanger', name: 'Stavanger kommune', lat: 59.0, lon: 5.76, radiusKm: 9, dem: { zoom: 11, x0: 270098, y0: 154684, w: 869, h: 876 } },
  { id: 'sandnes', name: 'Sandnes kommune', lat: 58.84, lon: 5.88, radiusKm: 10, dem: { zoom: 11, x0: 270226, y0: 155089, w: 962, h: 968 } },
  { id: 'time', name: 'Time kommune (Bryne)', lat: 58.72, lon: 5.71, radiusKm: 9, dem: { zoom: 11, x0: 270028, y0: 155476, w: 863, h: 869 } },
  { id: 'livo', name: 'Livø', lat: 56.8933, lon: 9.0861, radiusKm: 2.5, dem: { zoom: 13, x0: 1101051, y0: 643164, w: 911, h: 918 } },
  { id: 'mosbjerg', name: 'Mosbjerg / Sindal', lat: 57.503, lon: 10.279, radiusKm: 5, dem: { zoom: 12, x0: 553765, y0: 318067, w: 926, h: 932 } },
];

export const getMapPreset = (id) => MAP_PRESETS.find((p) => p.id === id) || null;
