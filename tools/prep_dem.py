#!/usr/bin/env python3
"""Lager assets/maps/<id>.dem.png for et fast kartområde fra Terrarium-fliser (AWS Terrain Tiles).
Bruk: python3 tools/prep_dem.py <id> <tiles.json>
tiles.json lages med tilesFor(lat, lon, radiusKm * 1.9, 800) fra core/elevation.js (samme som de andre).
Fargene beholdes (Terrarium-koding), så generatoren kan dekode høydene selv."""
import io, json, sys, urllib.request
from PIL import Image

TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium'

def main(pid, tiles_json):
    t = json.load(open(tiles_json))
    z, x0, y0, w, h = t['zoom'], t['x0'], t['y0'], t['w'], t['h']
    tx0, ty0 = x0 // 256, y0 // 256
    tx1, ty1 = (x0 + w - 1) // 256, (y0 + h - 1) // 256
    mosaic = Image.new('RGB', ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            with urllib.request.urlopen(f'{TERRARIUM}/{z}/{tx}/{ty}.png', timeout=30) as r:
                tile = Image.open(io.BytesIO(r.read())).convert('RGB')
            mosaic.paste(tile, ((tx - tx0) * 256, (ty - ty0) * 256))
    ox, oy = x0 - tx0 * 256, y0 - ty0 * 256
    mosaic.crop((ox, oy, ox + w, oy + h)).save(f'assets/maps/{pid}.dem.png', optimize=True)
    print(pid, w, h)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
