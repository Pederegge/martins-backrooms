# Lager bilder/skum.webp: et bilde uten skjøter som all sjø bruker. Rødt er skumnettet, og grønt og blått er hellingen på krusningene (x og y, 0,5 er flatt).
# Kjør: python3 verden/verktoy/skum.py   (trenger numpy og Pillow)
import numpy as np
from pathlib import Path
from PIL import Image

N = 512
rng = np.random.default_rng(7)
gy, gx = np.mgrid[0:N, 0:N] / N


def soft(cells, octaves=4):
    """Myk støy uten skjøter, fra omtrent -1 til 1."""
    f = np.fft.fftfreq(N, 1 / N)
    r = np.hypot(*np.meshgrid(f, f))
    keep = np.exp(-((np.log2(np.maximum(r, 1e-6) / cells)) ** 2) / (0.35 * octaves))
    keep[0, 0] = 0
    h = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * keep).real
    return h / (2.2 * h.std())


def cells(n, warp):
    """Avstanden til kanten mellom celler: 0 på kanten. Det er slik bobler presser skummet sammen til tråder."""
    px, py = rng.random((n, n)), rng.random((n, n))
    x, y = ((gx + warp * soft(5)) % 1) * n, ((gy + warp * soft(5)) % 1) * n
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    near = np.full((2, N, N), 9.0)
    for j in range(-2, 3):
        for i in range(-2, 3):
            a, b = ix + i, iy + j
            d = np.hypot(a + px[b % n, a % n] - x, b + py[b % n, a % n] - y)
            near = np.sort(np.concatenate([near, d[None]]), axis=0)[:2]
    return near[1] - near[0]


thread = lambda d, wide: np.clip(1 - d / wide, 0, 1) ** 1.6
lace = np.maximum.reduce([thread(cells(9, 0.03), 0.42), 0.8 * thread(cells(19, 0.018), 0.45), 0.55 * thread(cells(43, 0.008), 0.6)])
clump = np.clip(0.5 + 0.5 * soft(6), 0, 1)
foam = np.clip(lace * (0.35 + 0.75 * clump) + 0.42 * clump ** 2, 0, 1)

# Krusningene er mange små bølger i alle retninger, men flest samme vei som vinden.
h = np.zeros((N, N))
for _ in range(90):
    a = rng.normal(np.pi / 2, 0.75)
    k = 3 * 2 ** (rng.random() * 3.6)
    kx, ky = round(k * np.cos(a)), round(k * np.sin(a))
    if kx or ky:
        s = 0.5 + 0.5 * np.sin(2 * np.pi * (kx * gx + ky * gy + rng.random()) + 0.6 * soft(6))
        h += (s ** 1.7) / np.hypot(kx, ky)
sx, sy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)), (np.roll(h, -1, 0) - np.roll(h, 1, 0))
scale = 0.3 / max(sx.std(), sy.std()) / 2
image = np.stack([foam, 0.5 + sx * scale, 0.5 + sy * scale], -1)
out = Path(__file__).parent.parent / 'bilder' / 'skum.webp'
Image.fromarray((np.clip(image, 0, 1) * 255).astype('uint8')).save(out, quality=88, method=6)
print(out, out.stat().st_size)
