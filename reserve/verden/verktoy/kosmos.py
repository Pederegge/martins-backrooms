"""Lager bildene av jorda, galaksen og stjernehimmelen. Kjør: python kosmos.py <mappa til npm-pakken three-globe> <mappe ut>
Jorda er satellittbildene til NASA (Blue Marble, Black Marble og skykartet), som er fri til bruk. Resten er regnet ut her."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(7)
W, H = 2048, 1024


def save(name, a, quality=86):
    Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)).save(f'{OUT}/{name}.webp', quality=quality, method=6)


def grey(path):
    im = Image.open(path)
    if im.mode == 'P':
        im = im.convert('RGBA')
    im = im.getchannel('A') if im.mode in ('RGBA', 'LA') else im.convert('L')
    return np.asarray(im.resize((W, H), Image.LANCZOS), dtype=np.float32) / 255


def earth():
    day = np.asarray(Image.open(f'{SRC}/example/img/earth-blue-marble.jpg').convert('RGB').resize((W, H), Image.LANCZOS), dtype=np.float32) / 255
    save('jorda', day, 88)
    save('jorda-mer', np.dstack([grey(f'{SRC}/example/img/earth-night.jpg'), grey(f'{SRC}/example/clouds/clouds.png'), grey(f'{SRC}/example/img/earth-water.png')]), 84)


def tiles(size, cells, seed):
    """Støy uten skjøt i begge retninger."""
    r = np.random.default_rng(seed)
    out = np.zeros((size, size), np.float32)
    weight, total = 1., 0.
    while cells < size // 2:
        g = r.standard_normal((cells, cells)).astype(np.float32)
        g = np.pad(g, 3, mode='wrap')
        k = size / cells
        at = np.arange(size) / k + 3
        yy, xx = np.meshgrid(at, at, indexing='ij')
        out += weight * map_coordinates(g, [yy, xx], order=2)
        total += weight ** 2
        weight *= .58
        cells *= 2
    return out / np.sqrt(total)


def blackbody(t):
    """Fargen på en stjerne. t går fra 0 (rød) til 1 (blå)."""
    keys = np.array([[1, .52, .25], [1, .74, .48], [1, .93, .82], [.85, .91, 1], [.62, .75, 1]])
    i = np.clip(t, 0, 1) * 4
    return np.stack([np.interp(i, range(5), keys[:, c]) for c in range(3)], -1)


def splat(img, x, y, light, colour, wrap=False):
    h, w = img.shape[:2]
    xi, yi = np.round(x).astype(int), np.round(y).astype(int)
    if wrap:
        xi %= w
    ok = (xi >= 0) & (xi < w) & (yi >= 0) & (yi < h)
    np.add.at(img, (yi[ok], xi[ok]), (light[:, None] * colour)[ok].astype(np.float32))


def galaxy(size=1536):
    """En stangspiral sett rett ovenfra: gammel, gul kjerne, blå armer, mørke støvbånd og rosa skyer der stjerner fødes."""
    n = size
    c = (np.arange(n, dtype=np.float32) - n / 2) / (n / 2)
    x, y = np.meshgrid(c, c)
    r = np.hypot(x, y) + 1e-5
    a = np.arctan2(y, x)
    warp = tiles(n, 4, 1) * .06 + tiles(n, 12, 2) * .022
    wind = 3.6 * np.log(r + .06)
    phase = lambda off, k: np.cos(2 * (a - wind) + off + warp * k)
    fine = tiles(n, 24, 3)
    clump = tiles(n, 9, 4)
    disk = np.exp(-r * 3.4) * np.clip((1 - r) * 5, 0, 1)
    arm = np.clip(phase(0, 7) * .5 + .5, 0, 1) ** 2.6
    spur = np.clip(phase(1.9, 16) * .5 + .5, 0, 1) ** 7 * .5
    arms = (arm + spur) * np.exp(-r * 2.3) * np.clip((1 - r) * 3, 0, 1) * np.clip((r - .1) * 8, 0, 1)
    texture = np.exp(.55 * clump + .42 * fine)
    dust = np.clip(phase(-.75, 10) * .5 + .5, 0, 1) ** 5 * np.clip(.6 + .5 * fine + .4 * clump, 0, 1.6) * np.clip((r - .04) * 14, 0, 1)
    dust += .55 * np.clip(fine - .7, 0, 1) * np.exp(-r)
    bx, by = x * np.cos(.6) + y * np.sin(.6), -x * np.sin(.6) + y * np.cos(.6)
    bar = np.exp(-np.hypot(bx / .17, by / .06) * 1.5)
    core = 2.6 * np.exp(-r * 26) + .8 * np.exp(-r * 9)
    img = np.zeros((n, n, 3), np.float32)
    img += (disk * 1.1 * np.exp(.2 * fine))[..., None] * np.array([1, .78, .56])
    img += (arms * texture * 1.15)[..., None] * np.array([.46, .64, 1])
    img += (core + bar * .9)[..., None] * np.array([1, .8, .52])
    img *= np.exp(-dust[..., None] * np.array([1.5, 2.1, 2.9]) * 1.05)
    # Rosa skyer langs armene.
    place = arms * np.exp(1.2 * clump) * np.clip(phase(-.25, 8), 0, 1) ** 4
    p = (place / place.sum()).ravel()
    spots = np.zeros((n, n, 3), np.float32)
    i = rng.choice(n * n, 520, p=p)
    splat(spots, i % n, i // n, rng.pareto(2.2, 520) * 5 + 2, np.tile([1, .27, .42], (520, 1)))
    img += np.dstack([gaussian_filter(spots[..., k], 2.6) + .6 * gaussian_filter(spots[..., k], 7) for k in range(3)]) * 1.5
    # Hundre tusen enkeltstjerner.
    many = 170000
    p = (disk * .5 + arms * texture)
    i = rng.choice(n * n, many, p=(p / p.sum()).ravel())
    stars = np.zeros_like(img)
    splat(stars, i % n, i // n, rng.pareto(2.4, many).clip(0, 14) * .10 + .02, blackbody(rng.beta(2, 1.5, many)))
    img += stars * np.exp(-dust[..., None] * 1.2)
    glow = np.dstack([gaussian_filter(img[..., k], 14) for k in range(3)])
    img = img * .85 + glow * .3
    img *= np.clip((1 - r) * 4, 0, 1)[..., None]
    save('galakse', (1 - np.exp(-img * 1.25)) ** (1 / 1.35), 88)


def ball(cells, seed, w=W, h=H):
    """Støy på en kule, lagt ut som et kart. Sømløs, også ved polene."""
    lon = (np.arange(w) + .5) / w * 2 * np.pi
    lat = (np.arange(h) + .5) / h * np.pi
    d = np.stack([np.sin(lat)[:, None] * np.cos(lon), np.broadcast_to(np.cos(lat)[:, None], (h, w)), np.sin(lat)[:, None] * np.sin(lon)])
    out, weight, total = np.zeros((h, w), np.float32), 1., 0.
    r = np.random.default_rng(seed)
    while cells <= 96:
        g = r.standard_normal((cells + 4,) * 3).astype(np.float32)
        out += weight * map_coordinates(g, (d * .5 + .5) * cells + 1.5, order=1 if cells > 40 else 2)
        total += weight ** 2
        weight *= .6
        cells *= 2
    return out / np.sqrt(total), d


def sky():
    """Melkeveien slik den er på bilder med lang lukkertid, med støvbånd, og gasståker i rødt og blått."""
    big, d = ball(3, 11)
    mid, _ = ball(7, 12)
    fine, _ = ball(14, 13)
    pole = np.array([.35, .86, .25]) / np.linalg.norm([.35, .86, .25])
    middle = np.cross(pole, [0, 0, 1.])
    middle = np.cross(middle / np.linalg.norm(middle), pole)
    off = np.tensordot(pole, d, 1) + .035 * big
    near = np.tensordot(middle, d, 1)                       # 1 mot kjernen av galaksen
    wide = .1 + .1 * np.clip(near, 0, 1) ** 2
    belt = np.exp(-(off / wide) ** 2) * (.35 + .9 * np.clip(near * .5 + .5, 0, 1) ** 3)
    bulge = np.exp(-(off / .2) ** 2 - ((1 - near) / .14)) * 1.1
    rift = np.exp(-((off - .012 + .03 * mid) / (.035 + .03 * np.clip(near, 0, 1))) ** 2) * np.clip(.75 + .6 * fine + .35 * mid, 0, 2)
    light = (belt * np.exp(.3 * mid + .3 * fine))[..., None] * np.array([.56, .6, .74]) + (bulge * np.exp(.2 * fine))[..., None] * np.array([1, .76, .5])
    light *= np.exp(-rift[..., None] * np.array([1.2, 1.6, 2.1]))
    img = light * .36
    # Gasståkene.
    for centre, spread, colour, power in (([.55, .15, -.8], .3, [1, .22, .3], .5), ([-.5, .42, -.72], .34, [.16, .5, 1], .4), ([-.85, -.25, .4], .4, [.5, .2, .9], .3), ([.3, -.6, -.7], .32, [.1, .75, .7], .26), ([.7, -.1, .7], .35, [1, .36, .2], .3)):
        centre = np.array(centre) / np.linalg.norm(centre)
        near2 = np.tensordot(centre, d, 1)
        blob = np.exp(-(1 - near2) / spread ** 2 * 1.6)
        thread = .5 * np.clip(1 - np.abs(fine * .7 + mid * .6) * .7, 0, 1) ** 1.6 + .6 * np.clip(mid + .4 * fine + .4, 0, 2) ** 1.3
        dark = np.exp(-1.6 * np.clip(fine + .5 * big, 0, 2))
        img += (blob * thread * dark * power)[..., None] * np.array(colour)
        img += (blob ** 3 * np.clip(mid + .5 * fine, 0, 2) * dark * power * .35)[..., None] * np.array([1, .85, .75])
    # Stjernene. Flest langs melkeveien, og like tett ved polene som ellers.
    area = np.sin((np.arange(H) + .5) / H * np.pi)[:, None]
    p = area * (.12 + 2.2 * belt * np.exp(-rift) + 1.6 * bulge)
    many = 42000
    i = rng.choice(W * H, many, p=(p / p.sum()).ravel())
    stars = np.zeros_like(img, dtype=np.float32)
    splat(stars, i % W, i // W, rng.pareto(1.5, many).clip(0, 30) * .05 + .03, blackbody(rng.beta(2, 1.6, many)), True)
    halo = np.dstack([gaussian_filter(np.clip(stars[..., k] - .7, 0, 9), 1.3, mode='wrap') for k in range(3)])
    img = img + stars + halo * 1.4
    save('himmel', (1 - np.exp(-img * 1.5)) ** (1 / 1.5), 86)


for name, make in (('earth', earth), ('galaxy', galaxy), ('sky', sky)):
    if len(sys.argv) < 4 or name in sys.argv[3:]:
        make()
