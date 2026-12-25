// core/osmData.js
// Leser kartdata: OSM XML (.osm), Overpass-JSON, GeoJSON og GPX. Alt gjøres om til
// { ways: [{ kind, closed, coords: [[lat, lon]], name? }] } og { tracks: [[[lat, lon, ele]]] }.
// Regex-basert (ingen DOMParser), så det virker også i en Web Worker. DOM-fritt.

/** Hva slags kartelement en OSM-vei er, ut fra taggene. */
export function classifyTags(t = {}) {
  // Verneområder: OSM (boundary/leisure), Naturbase (verneform/vernetype) og danske fredninger
  if (t.boundary === 'protected_area' || t.boundary === 'national_park' || t.leisure === 'nature_reserve' || t.verneform || t.vernetype || t.verneplan || t.fredning || t.fredningstype || t.beskyttelse) return 'protected';
  if (t.building) return 'building';
  if (t.natural === 'coastline') return 'coastline';
  if (t.natural === 'water' || t.water || t.landuse === 'reservoir' || t.landuse === 'basin') return 'water';
  if (t.waterway) return t.waterway === 'riverbank' ? 'water' : 'waterway';
  if (t.railway && ['rail', 'light_rail', 'subway', 'tram', 'narrow_gauge'].includes(t.railway)) return 'railway';
  const h = t.highway;
  if (h) {
    if (['motorway', 'trunk', 'motorway_link', 'trunk_link'].includes(h)) return 'motorway';
    if (['primary', 'primary_link', 'secondary', 'secondary_link'].includes(h)) return 'primary';
    if (['tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service', 'road'].includes(h)) return 'residential';
    if (['footway', 'path', 'cycleway', 'track', 'steps', 'pedestrian', 'bridleway'].includes(h)) return 'path';
    return 'residential';
  }
  if (t.leisure === 'park' || t.landuse === 'grass' || t.landuse === 'forest' || t.natural === 'wood') return 'park';
  return 'other';
}

/** Marktype for orienteringskart: skog, åpen mark, tett vegetasjon, myr eller stup. */
export function landClass(t = {}) {
  const lu = t.landuse, n = t.natural;
  if (n === 'cliff' || n === 'rock' || n === 'bare_rock' || n === 'scree') return n === 'cliff' ? 'cliff' : 'rock';
  if (n === 'wetland' || lu === 'wetland') return 'marsh';
  if (n === 'scrub' || lu === 'orchard' || lu === 'vineyard') return 'scrub';
  if (n === 'wood' || lu === 'forest') return 'forest';
  if (['farmland', 'meadow', 'grass', 'recreation_ground', 'village_green'].includes(lu) || ['grassland', 'heath', 'fell', 'sand', 'beach'].includes(n) || t.leisure === 'park' || t.leisure === 'golf_course') return 'open';
  if (['residential', 'industrial', 'commercial', 'retail'].includes(lu)) return 'settlement';
  return null;
}

const attr = (s, name) => {
  const m = new RegExp(`\\b${name}="([^"]*)"`).exec(s);
  return m ? m[1] : null;
};
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function makeWay(tags, coords) {
  if (coords.length < 2) return null;
  const a = coords[0];
  const z = coords[coords.length - 1];
  const land = landClass(tags);
  return { kind: classifyTags(tags), closed: a[0] === z[0] && a[1] === z[1], coords, name: tags.name, ...(land ? { land } : {}) };
}

/** OSM XML (fra openstreetmap.org «Eksporter», JOSM eller Overpass med out:xml). */
export function parseOsmXml(text) {
  const nodes = new Map();
  for (const m of text.matchAll(/<node\b([^>]*?)\/?>/g)) {
    const id = attr(m[1], 'id');
    const lat = attr(m[1], 'lat');
    const lon = attr(m[1], 'lon');
    if (id && lat && lon) nodes.set(id, [+lat, +lon]);
  }
  const ways = [];
  const wayById = new Map();
  for (const m of text.matchAll(/<way\b([^>]*)>([\s\S]*?)<\/way>/g)) {
    const tags = {};
    for (const t of m[2].matchAll(/<tag\b([^>]*)\/>/g)) tags[unescape(attr(t[1], 'k') || '')] = unescape(attr(t[1], 'v') || '');
    const coords = [];
    for (const n of m[2].matchAll(/<nd\b[^>]*ref="([^"]+)"/g)) {
      const c = nodes.get(n[1]);
      if (c) coords.push(c);
    }
    wayById.set(attr(m[1], 'id'), { tags, coords });
    const w = makeWay(tags, coords);
    if (w) ways.push(w);
  }
  // Multipolygoner (innsjøer, store bygg): ytre veier får relasjonens tagger
  for (const m of text.matchAll(/<relation\b([^>]*)>([\s\S]*?)<\/relation>/g)) {
    const tags = {};
    for (const t of m[2].matchAll(/<tag\b([^>]*)\/>/g)) tags[unescape(attr(t[1], 'k') || '')] = unescape(attr(t[1], 'v') || '');
    if (tags.type !== 'multipolygon') continue;
    for (const mem of m[2].matchAll(/<member\b([^>]*)\/>/g)) {
      if (attr(mem[1], 'type') !== 'way') continue;
      const w = wayById.get(attr(mem[1], 'ref'));
      if (w && !Object.keys(w.tags).length) {
        const ww = makeWay(tags, w.coords);
        if (ww) ways.push(ww);
      }
    }
  }
  return { ways };
}

/** Overpass-JSON med «out geom» (veier har geometry). */
export function parseOverpassJson(obj) {
  const ways = [];
  // geometry: [{lat, lon}] fra Overpass, eller kompakt g: [lat, lon, lat, lon, …] (forhåndshentede områder)
  const coordsOf = (e) => {
    if (e.g) {
      const out = [];
      for (let i = 0; i + 1 < e.g.length; i += 2) out.push([e.g[i], e.g[i + 1]]);
      return out;
    }
    return e.geometry ? e.geometry.map((g) => [g.lat, g.lon]) : null;
  };
  for (const el of obj.elements || []) {
    if (el.type === 'way') {
      const c = coordsOf(el);
      const w = c && makeWay(el.tags || {}, c);
      if (w) ways.push(w);
    } else if (el.type === 'relation' && el.members) {
      for (const mem of el.members) {
        if (mem.type !== 'way') continue;
        const c = coordsOf(mem);
        const w = c && makeWay(el.tags || {}, c);
        if (w) ways.push(w);
      }
    }
  }
  return { ways };
}

/** GeoJSON: LineString, MultiLineString, Polygon, MultiPolygon og punkter (lon, lat). Må være i WGS84. */
export function parseGeoJson(obj) {
  const ways = [];
  const points = [];
  const feats = obj.type === 'FeatureCollection' ? obj.features : obj.type === 'Feature' ? [obj] : [{ geometry: obj, properties: {} }];
  for (const f of feats || []) {
    const g = f.geometry;
    if (!g) continue;
    const tags = f.properties || {};
    // Punkter (for eksempel artsfunn eller kulturminner) blir markører på kartet
    if (g.type === 'Point' || g.type === 'MultiPoint') {
      for (const [lon, lat] of g.type === 'Point' ? [g.coordinates] : g.coordinates) {
        if (Number.isFinite(lat) && Number.isFinite(lon)) points.push([lat, lon, tags.name || tags.navn || tags.species || tags.art || '']);
      }
      continue;
    }
    const lines =
      g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' || g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : [];
    for (const l of lines) {
      const w = makeWay(tags, l.map(([lon, lat]) => [lat, lon]));
      if (w) ways.push(w);
    }
  }
  return { ways, points };
}

/** GPX: spor (trkpt) og ruter (rtept), med høyde hvis den finnes. */
export function parseGpx(text) {
  const name = /<name>([^<]*)<\/name>/.exec(text)?.[1]?.trim() || '';
  const tracks = [];
  const segs = [...text.matchAll(/<trkseg\b[^>]*>([\s\S]*?)<\/trkseg>/g)].map((m) => m[1]);
  const routes = [...text.matchAll(/<rte\b[^>]*>([\s\S]*?)<\/rte>/g)].map((m) => m[1]);
  for (const [chunk, tag] of [...segs.map((s) => [s, 'trkpt']), ...routes.map((s) => [s, 'rtept'])]) {
    const pts = [];
    for (const m of chunk.matchAll(new RegExp(`<${tag}\\b([^>]*?)(?:\\/>|>([\\s\\S]*?)<\\/${tag}>)`, 'g'))) {
      const lat = +attr(m[1], 'lat');
      const lon = +attr(m[1], 'lon');
      const ele = m[2] ? /<ele>([^<]*)<\/ele>/.exec(m[2])?.[1] : null;
      if (Number.isFinite(lat) && Number.isFinite(lon)) pts.push([lat, lon, ele != null ? +ele : null]);
    }
    if (pts.length >= 2) tracks.push(pts);
  }
  return { name: unescape(name), tracks };
}

/** Gjenkjenner filtypen og leser den. Returnerer { ways?, tracks?, name? }. */
export function parseMapFile(text, filename = '') {
  const lower = filename.toLowerCase();
  const head = text.slice(0, 400);
  if (lower.endsWith('.gpx') || /<gpx\b/.test(head)) return { kind: 'gpx', ...parseGpx(text) };
  if (/^\s*[{[]/.test(text)) {
    const obj = JSON.parse(text);
    if (obj.elements) return { kind: 'osm', ...parseOverpassJson(obj) };
    return { kind: 'osm', ...parseGeoJson(obj) };
  }
  if (/<osm\b/.test(text)) return { kind: 'osm', ...parseOsmXml(text) };
  throw new Error('Ukjent filtype. Bruk .gpx, .osm (OSM XML), Overpass-JSON eller GeoJSON.');
}

/** Slår sammen åpne veier av samme type som møtes i endepunktene (færre pennløft). */
export function mergeWays(ways) {
  const key = (c) => `${c[0].toFixed(7)},${c[1].toFixed(7)}`;
  const out = ways.filter((w) => w.closed);
  const byKind = new Map();
  for (const w of ways) if (!w.closed) (byKind.get(w.kind) || byKind.set(w.kind, []).get(w.kind)).push({ ...w, coords: w.coords.slice() });
  for (const list of byKind.values()) {
    const ends = new Map();
    const add = (w) => {
      for (const k of [key(w.coords[0]), key(w.coords[w.coords.length - 1])]) (ends.get(k) || ends.set(k, new Set()).get(k)).add(w);
    };
    const del = (w) => {
      for (const k of [key(w.coords[0]), key(w.coords[w.coords.length - 1])]) ends.get(k)?.delete(w);
    };
    list.forEach(add);
    const alive = new Set(list);
    for (const w of list) {
      if (!alive.has(w)) continue;
      let grew = true;
      while (grew) {
        grew = false;
        for (const atEnd of [true, false]) {
          const k = key(atEnd ? w.coords[w.coords.length - 1] : w.coords[0]);
          const cand = [...(ends.get(k) || [])].find((o) => o !== w && alive.has(o));
          if (!cand) continue;
          del(w);
          del(cand);
          alive.delete(cand);
          let c = cand.coords;
          if (atEnd) {
            if (key(c[0]) !== k) c = c.slice().reverse();
            w.coords = w.coords.concat(c.slice(1));
          } else {
            if (key(c[c.length - 1]) !== k) c = c.slice().reverse();
            w.coords = c.slice(0, -1).concat(w.coords);
          }
          add(w);
          grew = true;
        }
      }
      out.push(w);
    }
  }
  return out;
}

/** Overpass-spørring for et område (brukes når appen kjører utenfor Claude, eller for ferdige områder). */
export function overpassQuery(lat, lon, radiusM, { buildings = true } = {}) {
  const a = `(around:${Math.round(radiusM)},${lat.toFixed(5)},${lon.toFixed(5)})`;
  return `[out:json][timeout:90];(
way["highway"]${a};
way["railway"~"^(rail|light_rail|subway|tram|narrow_gauge)$"]${a};
way["waterway"]${a};
way["natural"~"^(water|coastline|wood|scrub|wetland|heath|grassland|cliff|bare_rock|scree|sand|beach)$"]${a};
relation["natural"="water"]${a};
way["leisure"~"^(park|golf_course)$"]${a};
way["landuse"~"^(forest|farmland|meadow|grass|orchard|recreation_ground)$"]${a};
${buildings ? `way["building"]${a};` : ''}
);out geom;`;
}
