"""Bildene som kom med jungelløftet 28.12.2026: fjellet, og to store blader i det tomme hjørnet av bladarket.

    pip install numpy pillow
    python3 verden/verktoy/jungel_bilder.py
Fjellet er Marble Cliff 01 fra Poly Haven (CC0), gjort om til mørk, grågrønn stein. Bladene er tegnet her.
Resten av bladarket er jungel-blader.webp, som lages av jungel.py.
"""
import io, json, os, urllib.request
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../bilder')


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'bilder/1.0'})).read()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cliff():
    files = json.loads(get('https://api.polyhaven.com/files/marble_cliff_01'))
    read = lambda kind: np.asarray(Image.open(io.BytesIO(get(files[kind]['1k']['jpg']['url']))).convert('RGB'), 'f4') / 255
    a = read('Diffuse') * read('AO')
    grey = a.mean(2, keepdims=True)
    a = grey ** 1.25 * np.array([0.98, 1.0, 0.96]) * 0.82 + a * np.array([0.2, 0.17, 0.14])
    for _ in range(4): a = np.clip(a * 0.4 / a.mean(), 0, 1)
    Image.fromarray((a * 255 + 0.5).astype('uint8')).save(f'{OUT}/fjell.webp', quality=84, method=6)


W, H, S = 512, 1024, 2  # ett blad, og hvor mye finere det tegnes før det krympes


def canvas():
    """x går fra -1 til 1 på tvers, og t fra 0 ved stilken til 1 ved spissen."""
    y, x = np.mgrid[0:H * S, 0:W * S]
    return (x + 0.5) / (W * S) * 2 - 1, 1 - (y + 0.5) / (H * S)


rough = np.random.default_rng(4)


def wave(n, many=40):
    """Rolige tilfeldige tall, slått opp med en verdi mellom 0 og 1."""
    k = rough.random(many + 2)
    f = np.clip(n, 0, 1) * many
    i = f.astype(int)
    return k[i] + (k[i + 1] - k[i]) * (f - i)


def banana():
    x, t = canvas()
    x = x - 0.05 * np.sin(t * 3)
    side, a = np.sign(x), np.abs(x)
    u = np.clip((t - 0.1) / 0.89, 0, 1)
    wide = 0.86 * np.sin(np.pi * u ** 0.8) ** 0.5 * (1 - 0.12 * u)
    along = u - 0.13 * a - 0.03 * a * a                      # årene går på skrå opp mot kanten
    both = np.where(side > 0, along, along * 0.96 + 0.02)
    # Bladet er revet langs årene her og der, slik bananblader blir i vinden.
    where = both * 15
    tear = np.abs(where - np.round(where))
    deep = np.where(side > 0, wave(np.round(where) / 16, 16), wave(1 - np.round(where) / 16, 16))
    cut = np.clip((a / np.maximum(wide, 1e-3) - (0.95 - 0.6 * smooth(0.45, 1, deep))) * 0.4, 0, 1)
    alpha = smooth(0.0, 0.008, wide - a) * smooth(-0.03, 0.0, tear - cut) * (u > 0) * (u < 1)
    vein = 0.5 + 0.5 * np.cos(both * 15 * 2 * np.pi * 5)
    c = np.array([0.17, 0.36, 0.08]) * (0.82 + 0.3 * vein ** 2)[..., None]
    c = c * (0.86 + 0.3 * wave(both, 60))[..., None]
    c = c + np.array([0.1, 0.12, 0.02]) * (smooth(0.5, 1, a / np.maximum(wide, 1e-3)) ** 2)[..., None]
    dry = smooth(0.035, 0, wide - a) * smooth(0.45, 0.8, wave(both, 30))
    c = c + (np.array([0.36, 0.26, 0.1]) - c) * (0.8 * dry)[..., None]
    rib = 0.03 * (1.15 - t)
    c = c + (np.array([0.5, 0.62, 0.24]) - c) * smooth(rib, rib * 0.4, a)[..., None]
    alpha = np.maximum(alpha, smooth(rib * 1.2, rib, a) * (t < 0.95))
    return c, alpha


def monstera():
    x, t = canvas()
    a = np.abs(x)
    u = np.clip((t - 0.3) / 0.68, 0, 1)
    low = np.clip((0.3 - t) / 0.14, 0, 1)                    # to runde fliker nederst, på hver side av stilken
    wide = np.where(t > 0.3, 0.92 * np.sqrt(np.clip(1 - u ** 1.9, 0, 1)), 0.92 * np.sqrt(np.clip(1 - low ** 2, 0, 1)))
    inside = np.where(t > 0.3, 0, 0.16 * low + 0.02)
    along = t - 0.2 * a
    where = (along - 0.1) * 9.5 + np.where(x > 0, 0, 0.35)
    off = np.abs(where - np.round(where))
    r = a / np.maximum(wide, 1e-3)
    notch = 0.19 * smooth(0.42, 0.75, r) * (np.abs(along - 0.5) < 0.34)
    hole = np.hypot(off * 2.6, (r - 0.27) * 4.2)
    alpha = smooth(0, 0.008, wide - a) * smooth(0, 0.012, a - inside) * smooth(-0.03, 0, off - notch) * np.where(np.abs(along - 0.5) < 0.27, smooth(0.26, 0.31, hole), 1) * (t > 0.16)
    lead = np.abs(where + 0.5 - np.round(where + 0.5))
    c = np.array([0.07, 0.24, 0.075]) * (0.9 + 0.25 * wave(along, 50))[..., None]
    c = c + np.array([0.05, 0.1, 0.02]) * smooth(0.3, 0.05, lead)[..., None]
    c = c + (np.array([0.32, 0.5, 0.2]) - c) * (0.8 * smooth(0.05, 0.015, lead) * smooth(1, 0.7, r))[..., None]
    c = c + (np.array([0.4, 0.56, 0.24]) - c) * smooth(0.024, 0.01, a)[..., None]
    alpha = np.maximum(alpha, smooth(0.026, 0.02, a) * (t < 0.6))
    return c, alpha


def leaves():
    sheet = np.asarray(Image.open(f'{OUT}/jungel-blader.webp').convert('RGBA')).copy()
    for i, draw in enumerate([banana, monstera]):
        c, alpha = draw()
        green = c[alpha > 0.5].mean(0)
        c = np.where(alpha[..., None] > 0.02, c, green)      # ingen mørk kant rundt bladet når bildet krympes
        both = np.concatenate([np.clip(c, 0, 1), np.clip(alpha, 0, 1)[..., None]], 2)
        small = np.asarray(Image.fromarray((both * 255).astype('uint8')).resize((W, H), Image.BOX))
        sheet[1024:2048, 1024 + i * W:1024 + (i + 1) * W] = small
    Image.fromarray(sheet).save(f'{OUT}/jungel-blader-2.webp', quality=84, method=6, exact=True)


cliff()
leaves()
