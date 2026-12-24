"""Henter fotograferte flater fra Poly Haven (CC0) og pakker dem små til ruinbyen.

Kjør: python3 -I verden/verktoy/by_bilder.py /en/tom/mappe
Hver flate blir til to bilder: <navn>.webp med fargen, og <navn>-r.webp med ruhet i overflaten.
I det siste er rødt og grønt hvilken vei flaten heller, og blått er hvor dypt nede i en sprekk du er.
"""
import os
import sys
import urllib.request

from PIL import Image, ImageEnhance

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bilder')
URL = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{0}/{0}_{1}_1k.jpg'
# navn hos oss: navn hos Poly Haven, mål på fargen, mål på ruheten, hvor mye farge som beholdes, lysstyrke
FLATES = {
    'by-puss': ('damaged_plaster', 1024, 512, 0.8, 1.0),
    'by-betong': ('rough_plaster_brick_04', 1024, 512, 0.7, 1.25),
    'by-grus': ('concrete_debris', 1024, 512, 0.9, 1.0),
    'by-asfalt': ('cracked_concrete', 1024, 512, 0.35, 0.75),
    'by-rust': ('rusty_metal_04', 512, 256, 0.85, 1.1),
}


def fetch(folder, name, kind):
    path = os.path.join(folder, f'{name}_{kind}.jpg')
    if not os.path.exists(path):
        ask = urllib.request.Request(URL.format(name, kind), headers={'User-Agent': 'texture-fetch/1.0'})
        with urllib.request.urlopen(ask) as r, open(path, 'wb') as f:
            f.write(r.read())
    return Image.open(path)


folder = sys.argv[1]
for ours, (name, big, small, colour, light) in FLATES.items():
    img = fetch(folder, name, 'diff').convert('RGB').resize((big, big), Image.LANCZOS)
    img = ImageEnhance.Brightness(ImageEnhance.Color(img).enhance(colour)).enhance(light)
    img.save(f'{OUT}/{ours}.webp', quality=74, method=6)
    nx, ny, _ = fetch(folder, name, 'nor_gl').convert('RGB').resize((small, small), Image.LANCZOS).split()
    ao = fetch(folder, name, 'ao').convert('L').resize((small, small), Image.LANCZOS)
    Image.merge('RGB', (nx, ny, ao)).save(f'{OUT}/{ours}-r.webp', quality=86, method=6)
    print(ours, [os.path.getsize(f'{OUT}/{ours}{e}.webp') // 1024 for e in ('', '-r')], 'KB')
