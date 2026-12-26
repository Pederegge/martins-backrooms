"""Bildene til gressbanen: kledning, taksten, gress, lister, trær og rommene bak vinduene.

    pip install numpy pillow
    python3 verden/verktoy/ute_bilder.py
Flatene er Weathered Plank Siding, Raw Plank Wall, Grey Roof Tiles og Sparse Grass fra Poly Haven (CC0).
Rommene er rooms.webp fra three-fenestra av Edgar Perez (MIT). Treet er Tree Small 02 fra Poly Haven (CC0), tegnet
fra siden i Blender. Det ligger ferdig i bilder/tre.webp og lages ikke her.
"""
import io, json, os, tarfile, urllib.request
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../bilder')


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'bilder/1.0'})).read()


def surface(name):
    """Fargen ganget med krokene, fra 0 til 1 slik øyet ser det."""
    files = json.loads(get(f'https://api.polyhaven.com/files/{name}'))
    read = lambda kind: np.asarray(Image.open(io.BytesIO(get(files[kind]['1k']['jpg']['url']))).convert('RGB'), 'f4') / 255
    return read('Diffuse') * read('AO') ** 0.7


def save(name, a, mean=None, quality=86):
    """mean er hvor lyst bildet skal være i snitt, så det passer med lyset i spillet."""
    if mean:
        for _ in range(4): a = np.clip(a * mean / a.mean(), 0, 1)
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('uint8')).save(f'{OUT}/{name}.webp', quality=quality, method=6)
    print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp'))


grey = lambda a: np.repeat(a.mean(2, keepdims=True), 3, 2)

siding = surface('weathered_plank_siding')
siding = grey(siding) * 0.75 + siding * 0.25          # malingen kommer fra huset, så bildet er nesten grått
save('hus-kledning', siding, 0.5)
save('hus-tak', surface('grey_roof_tiles'), 0.36)

grass = surface('sparse_grass')
old = np.array([0.33, 0.42, 0.17])                     # gresstråene i tufts() har denne fargen
save('eng-gress', grey(grass) * 0.55 * old / old.mean() + grass * np.array([0.42, 0.52, 0.3]), 0.3, 84)

# Lister: hvitmalt tre, brunt tre, stein og mørkt tre, ved siden av hverandre.
plank = np.asarray(Image.fromarray((np.clip(surface('raw_plank_wall'), 0, 1) * 255).astype('uint8')).resize((512, 512), Image.LANCZOS), 'f4') / 255
strip = np.rot90(plank)[:, :128]
stone = np.asarray(Image.fromarray((np.clip(surface('grey_roof_tiles'), 0, 1) * 255).astype('uint8')).resize((512, 512), Image.LANCZOS), 'f4')[:, 100:228] / 255
white = grey(strip) / grey(strip).mean()
sheet = np.concatenate([np.clip(0.8 * (0.62 + 0.38 * white), 0, 1) * [1, 0.98, 0.93], white * [0.42, 0.31, 0.2], grey(stone) / grey(stone).mean() * [0.4, 0.385, 0.36], white * [0.15, 0.115, 0.085]], 1)
save('hus-list', sheet)

info = json.loads(get('https://registry.npmjs.org/three-fenestra/0.3.0'))
pack = tarfile.open(fileobj=io.BytesIO(get(info['dist']['tarball'])))
rooms = Image.open(pack.extractfile('package/starter/rooms.webp')).convert('RGB').resize((1024, 1024), Image.LANCZOS)
save('hus-rom', np.asarray(rooms, 'f4') / 255, quality=80)
