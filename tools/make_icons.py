"""Lager app-ikonene fra Urtica sitt ikonbilde (hvit bakgrunn blir gjennomsiktig).

Bruk: python3 -I tools/make_icons.py <kildebilde> assets/icon
Lager PNG i flere størrelser, favicon.ico (Windows) og urtica-openplot.icns (macOS).
"""
import io
import struct
import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter


def cut_out(img):
    img = img.convert('RGB')
    w, h = img.size
    px = img.load()
    white = lambda p: min(p) > 228 and max(p) - min(p) < 24
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.extend([(x, 0), (x, h - 1)])
    for y in range(h):
        q.extend([(0, y), (w - 1, y)])
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i] or not white(px[x, y]):
            continue
        seen[i] = 1
        if x > 0: q.append((x - 1, y))
        if x < w - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < h - 1: q.append((x, y + 1))
    alpha = Image.frombytes('L', (w, h), bytes(0 if s else 255 for s in seen))
    alpha = alpha.filter(ImageFilter.GaussianBlur(1.2))
    out = img.convert('RGBA')
    out.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    out = out.crop(box)
    side = max(out.size)
    pad = round(side * 0.03)
    sq = Image.new('RGBA', (side + 2 * pad, side + 2 * pad), (0, 0, 0, 0))
    sq.paste(out, ((sq.width - out.width) // 2, (sq.height - out.height) // 2), out)
    return sq


def icns(images):
    # PNG-baserte oppføringer: ic07 128, ic08 256, ic09 512, ic11 32 (16@2x), ic12 64 (32@2x)
    types = {128: b'ic07', 256: b'ic08', 512: b'ic09', 32: b'ic11', 64: b'ic12'}
    body = b''
    for size, tag in types.items():
        buf = io.BytesIO()
        images[size].save(buf, 'PNG')
        data = buf.getvalue()
        body += tag + struct.pack('>I', len(data) + 8) + data
    return b'icns' + struct.pack('>I', len(body) + 8) + body


def main(src, outdir):
    out = Path(outdir)
    out.mkdir(parents=True, exist_ok=True)
    base = cut_out(Image.open(src))
    sizes = [16, 32, 48, 64, 128, 180, 192, 256, 512]
    imgs = {s: base.resize((s, s), Image.LANCZOS) for s in sizes}
    for s in [32, 180, 192, 256, 512]:
        imgs[s].save(out / f'urtica-openplot-{s}.png', optimize=False)
    imgs[256].save(out / 'urtica-openplot.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    (out / 'urtica-openplot.icns').write_bytes(icns(imgs))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
