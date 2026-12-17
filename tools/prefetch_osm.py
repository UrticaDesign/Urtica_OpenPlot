#!/usr/bin/env python3
"""Henter gatedata fra OpenStreetMap (Overpass) for de faste kartområdene og lagrer dem kompakt
som assets/maps/<id>.osm.json, slik at testsiden kan bruke dem uten å nå andre nettsteder.

Bruk:  python3 tools/prefetch_osm.py [id ...]     (uten id: alle områdene)

Datamengden holdes nede etter radius: store områder får bare de viktigste veiene og elvene,
byer får bygninger innenfor en kjerne på 2 km. Koordinater rundes til 5 desimaler (~1 m).
Formatet er Overpass-JSON der hver vei har "g": [lat, lon, lat, lon, ...] i stedet for geometry.
Kartdata © OpenStreetMap-bidragsytere, ODbL.
"""
import json, os, re, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OVERPASS = 'https://overpass-api.de/api/interpreter'
KEEP = ('building', 'natural', 'water', 'landuse', 'waterway', 'railway', 'highway', 'leisure', 'name')


def presets():
    src = open(os.path.join(ROOT, 'core/mapPresets.js'), encoding='utf-8').read()
    out = []
    for m in re.finditer(r"\{ id: '([^']+)', name: '[^']*', lat: ([\d.]+), lon: ([\d.]+), radiusKm: ([\d.]+)", src):
        out.append({'id': m[1], 'lat': float(m[2]), 'lon': float(m[3]), 'r': float(m[4])})
    return out


def query(p):
    r = p['r']
    rad = min(r, 30) * 1000 * 1.45
    a = f"(around:{round(rad)},{p['lat']:.5f},{p['lon']:.5f})"
    if r <= 5:
        hw = 'way["highway"]' + a + ';'
        ww = 'way["waterway"]' + a + ';'
    elif r <= 12:
        hw = 'way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$"]' + a + ';'
        ww = 'way["waterway"~"^(river|canal|stream)$"]' + a + ';'
    else:
        hw = 'way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"]' + a + ';'
        ww = 'way["waterway"~"^(river|canal)$"]' + a + ';'
    parts = [hw, ww,
             'way["railway"~"^(rail|light_rail|subway|tram|narrow_gauge)$"]' + a + ';',
             'way["natural"~"^(water|coastline)$"]' + a + ';',
             'relation["natural"="water"]' + a + ';',
             'way["leisure"="park"]' + a + ';']
    if r <= 5:
        core = f"(around:{round(min(2000, rad))},{p['lat']:.5f},{p['lon']:.5f})"
        parts.append('way["building"]' + core + ';')
    return '[out:json][timeout:180][maxsize:536870912];(' + ''.join(parts) + ');out geom;'


def fetch(q):
    for attempt in range(4):
        res = subprocess.run(['curl', '-sS', '--fail', '-m', '300', '--data-urlencode', 'data@-', OVERPASS],
                             input=q.encode(), capture_output=True)
        if res.returncode == 0:
            return json.loads(res.stdout)
        print('  feil:', res.stderr.decode().strip()[:200], '– prøver igjen', file=sys.stderr)
        time.sleep(15 * (attempt + 1))
    raise SystemExit('Overpass svarte ikke')


def flat(geom):
    g = []
    for pt in geom:
        g += [round(pt['lat'], 5), round(pt['lon'], 5)]
    return g


def compact(data):
    els = []
    for el in data.get('elements', []):
        tags = {k: v for k, v in (el.get('tags') or {}).items() if k in KEEP}
        if el['type'] == 'way' and el.get('geometry'):
            els.append({'type': 'way', 'tags': tags, 'g': flat(el['geometry'])})
        elif el['type'] == 'relation':
            mem = [{'type': 'way', 'g': flat(m['geometry'])} for m in el.get('members', []) if m.get('type') == 'way' and m.get('geometry')]
            if mem:
                els.append({'type': 'relation', 'tags': tags, 'members': mem})
    return {'copyright': 'Kartdata © OpenStreetMap-bidragsytere, ODbL', 'elements': els}


def main():
    want = set(sys.argv[1:])
    for p in presets():
        if want and p['id'] not in want:
            continue
        print(p['id'], 'radius', p['r'], 'km …', flush=True)
        data = compact(fetch(query(p)))
        path = os.path.join(ROOT, 'assets/maps', p['id'] + '.osm.json')
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        print(f"  {len(data['elements'])} elementer, {os.path.getsize(path) / 1e6:.1f} MB", flush=True)
        time.sleep(5)


if __name__ == '__main__':
    main()
