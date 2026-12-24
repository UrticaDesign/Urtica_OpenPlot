"""Lager core/worldData.js fra Natural Earth (public domain, naturalearthdata.com).
Bruk: python3 -I tools/prep_world.py <mappe med ne_*.geojson> core/worldData.js
Koordinater lagres som heltall (grader x 100), forenklet med Douglas-Peucker, delta-kodet."""
import json, sys, math

src, out = sys.argv[1], sys.argv[2]

def dp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False]*len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts)-1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx-ax, by-ay; L = math.hypot(dx, dy)
        best, bi = -1, -1
        for i in range(a+1, b):
            px, py = pts[i]
            d = abs(dy*px - dx*py + bx*ay - by*ax)/L if L > 0 else math.hypot(px-ax, py-ay)
            if d > best: best, bi = d, i
        if best > tol:
            keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

def lines(fn, tol, polygons, min_len=0):
    g = json.load(open(f"{src}/{fn}.geojson"))
    res = []
    for f in g['features']:
        geo = f['geometry']
        if not geo: continue
        t, c = geo['type'], geo['coordinates']
        parts = []
        if t == 'Polygon': parts = c
        elif t == 'MultiPolygon': parts = [r for poly in c for r in poly]
        elif t == 'LineString': parts = [c]
        elif t == 'MultiLineString': parts = c
        for r in parts:
            pts = dp([(p[0], p[1]) for p in r], tol)
            q = []
            for x, y in pts:
                v = (round(x*100), round(y*100))
                if not q or q[-1] != v: q.append(v)
            if len(q) < (4 if polygons else 2): continue
            if polygons:
                # liten øy? sjekk utstrekning
                xs = [v[0] for v in q]; ys = [v[1] for v in q]
                if max(max(xs)-min(xs), max(ys)-min(ys)) < min_len: continue
            flat = [q[0][0], q[0][1]]
            for i in range(1, len(q)):
                flat += [q[i][0]-q[i-1][0], q[i][1]-q[i-1][1]]
            res.append(flat)
    return res

data = {
  'land110': lines('ne_110m_land', 0.05, True),
  'borders110': lines('ne_110m_admin_0_boundary_lines_land', 0.05, False),
  'lakes110': lines('ne_110m_lakes', 0.05, True),
  'rivers110': lines('ne_110m_rivers_lake_centerlines', 0.05, False),
  'land50': lines('ne_50m_land', 0.02, True, 8),
  'borders50': lines('ne_50m_admin_0_boundary_lines_land', 0.02, False),
  'lakes50': lines('ne_50m_lakes', 0.02, True, 8),
  'rivers50': lines('ne_50m_rivers_lake_centerlines', 0.02, False),
}
with open(out, 'w') as fh:
    fh.write('// core/worldData.js (generert av tools/prep_world.py, ikke rediger for hånd)\n')
    fh.write('// Kystlinjer, landegrenser, innsjøer og elver fra Natural Earth (public domain, https://www.naturalearthdata.com).\n')
    fh.write('// Hver linje er heltall (grader × 100): første punkt, så forskjeller fra forrige punkt.\n')
    fh.write('export const WORLD = ' + json.dumps(data, separators=(',', ':')) + ';\n')
for k, v in data.items(): print(k, len(v), sum(len(x) for x in v)//2)
