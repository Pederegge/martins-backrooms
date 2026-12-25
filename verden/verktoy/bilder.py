"""Lager veggene, gulvene og takene som ikke finnes i room/: fliser, betong og rustent metall.

Trenger numpy, scipy og opencv-python-headless. Kjør: python bilder.py ../bilder
Alle bildene dekker 2 x 2 meter og går opp i hverandre uten skjøt.
Vil du bare lage noen av dem, skriver du navnene etter mappa: python bilder.py ../bilder stein-vegg
"""
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter

OUT = sys.argv[1]
ONLY = sys.argv[2:]
SIZE = 1024
rng = np.random.default_rng(21)
y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)


def noise(sigma):
    n = gaussian_filter(rng.standard_normal((SIZE, SIZE)), sigma, mode='wrap')
    return ((n - n.mean()) / n.std()).astype(np.float32)


def relief(height, strength):
    dy = np.roll(height, 1, 0) - np.roll(height, -1, 0)
    dx = np.roll(height, 1, 1) - np.roll(height, -1, 1)
    return 1 + strength * (-dy + 0.4 * dx)


def save(name, rgb, quality=86):
    if ONLY and name not in ONLY:
        return
    cv2.imwrite(f'{OUT}/{name}.webp', np.clip(rgb, 0, 255).astype(np.uint8)[..., ::-1],
                [cv2.IMWRITE_WEBP_QUALITY, quality])


def grid_edge(count):
    """Avstand til nærmeste fuge, i piksler."""
    s = SIZE / count
    return np.minimum(np.minimum(x % s, s - x % s), np.minimum(y % s, s - y % s))


def tiles(name, count, colour, grout, dirt):
    edge = grid_edge(count)
    s = SIZE // count
    tint = rng.normal(1, 0.022, (count, count)).astype(np.float32)
    tint = np.repeat(np.repeat(tint, s, 0), s, 1)
    height = np.clip(edge / 5, 0, 1)
    shade = relief(gaussian_filter(height, 1.2, mode='wrap'), 0.35) * tint * (1 + 0.012 * noise(30))
    rgb = np.array(colour, np.float32) * shade[..., None]
    joint = np.clip((3.2 - edge) / 1.5, 0, 1)[..., None]
    rgb = rgb * (1 - joint) + np.array(grout, np.float32) * (1 + 0.08 * noise(2))[..., None] * joint
    stain = np.clip(noise(45) * 0.5 + noise(12) * 0.25 - 0.55, 0, 1) + 0.5 * np.exp(-edge / 5)
    rgb *= 1 - dirt * np.clip(stain, 0, 1)[..., None] * np.array([0.5, 0.55, 0.75], np.float32)
    save(name, rgb)


def concrete(name, base, joints):
    height = 0.5 * noise(1.2) + 0.7 * noise(5)
    pores = np.clip((noise(2.2) - 2.3) * 3, 0, 1)
    shade = relief(height - 3 * pores, 0.02) * (1 + 0.06 * noise(60) + 0.05 * noise(18) + 0.02 * noise(1)) * (1 - 0.45 * pores)
    # Sprekker følger nullinjen i et mykt støymønster.
    field = noise(70) + 0.12 * noise(6)
    crack = np.exp(-(field / 0.014) ** 2) * np.clip(noise(80), 0, 1)
    shade *= 1 - 0.6 * np.clip(crack, 0, 1)
    if joints:
        edge = np.minimum(y % 512, 512 - y % 512)
        shade *= 1 - 0.45 * np.exp(-(edge / 3) ** 2)
        for cx in (256, 768):
            for cy in (128, 384, 640, 896):
                r = np.hypot(x - cx, y - cy)
                shade *= 1 - 0.55 * np.clip((13 - r) / 2, 0, 1)
    wet = np.clip(noise(70) * 0.6 - 0.2, 0, 1) * 0.3
    save(name, np.array(base, np.float32) * (shade * (1 - wet))[..., None])


def rust(name):
    edge = np.minimum(x % 512, 512 - x % 512)
    ribs = np.sin(2 * np.pi * x / 64)
    mask = np.clip(0.5 + 0.5 * noise(30) + 0.35 * noise(7) + 0.15 * noise(2), 0, 1)[..., None]
    paint = np.array([92, 98, 92], np.float32)
    red = np.array([112, 62, 34], np.float32) * (1 + 0.2 * noise(3))[..., None]
    runs = gaussian_filter(rng.standard_normal((SIZE, SIZE)), (90, 2.5), mode='wrap')
    runs = np.clip(runs / runs.std(), 0, 2) * 0.12
    shade = (1 + 0.16 * ribs) * relief(3 * mask[..., 0] + 0.4 * noise(1.3), 0.05) * (1 - runs)
    shade *= 1 - 0.5 * np.exp(-(edge / 4) ** 2)
    rgb = (paint * (1 - mask) + red * mask) * shade[..., None]
    save(name, rgb)


tiles('flis-vegg', 16, [214, 222, 216], [142, 146, 134], 0.5)
tiles('flis-gulv', 8, [176, 196, 194], [104, 112, 106], 0.6)
concrete('betong-vegg', [138, 136, 130], True)
concrete('betong-gulv', [112, 110, 105], False)
rust('metall-vegg')


# --- Romskipet, gresset og husene ---

def cells(count, seed):
    """Runde, organiske plater. Svarer med avstanden til nærmeste skjøt og nummeret på plata."""
    r = np.random.default_rng(seed)
    points = r.uniform(0, SIZE, (count, 2))
    best = np.full((SIZE, SIZE), 1e9, np.float32)
    second = best.copy()
    who = np.zeros((SIZE, SIZE), np.int32)
    wx, wy = x + 16 * noise(60), y + 16 * noise(60)
    for i, (px, py) in enumerate(points):
        dx = np.abs((wx - px + SIZE / 2) % SIZE - SIZE / 2)
        dy = np.abs((wy - py + SIZE / 2) % SIZE - SIZE / 2)
        d = np.hypot(dx, dy * 1.35)
        closer = d < best
        second = np.where(closer, best, np.minimum(second, d))
        who = np.where(closer, i, who)
        best = np.minimum(best, d)
    return second - best, who


def glow(rgb, mask, colour):
    return rgb * (1 - mask[..., None]) + np.array(colour, np.float32) * mask[..., None]


CYAN, VIOLET = [20, 240, 215], [190, 40, 255]


def alien_wall(name):
    edge, who = cells(26, 4)
    v = 1 - y / SIZE  # 0 nederst, 1 øverst
    plates = np.clip(edge / 26, 0, 1) ** 0.5
    # Et belte med rør nederst og et i midten.
    pipes = np.zeros((SIZE, SIZE), np.float32)
    belt = np.zeros((SIZE, SIZE), np.float32)
    for low, high, n in [(0.04, 0.2, 4), (0.56, 0.66, 3)]:
        t = (v - low) / (high - low)
        inside = (t > 0) & (t < 1)
        belt = np.where(inside, 1, belt)
        ring = 1 - 0.3 * (np.abs((x % 64) - 32) < 5)
        pipes = np.where(inside, np.sqrt(np.clip(1 - ((t * n) % 1 * 2 - 1) ** 2, 0, 1)) * ring, pipes)
    height = np.where(belt > 0, 0.4 + 1.6 * pipes, 2.2 * plates + 0.25 * np.sin(edge / 5) * (edge > 40)) + 0.2 * noise(5)
    shade = relief(gaussian_filter(height, 1.6, mode='wrap'), 0.55) * (1 + 0.05 * noise(40)) * (0.55 + 0.45 * np.where(belt > 0, pipes, plates))
    shade *= 1 + 0.13 * np.sin(who * 12.9)
    rgb = np.array([66, 74, 90], np.float32) * shade[..., None]
    rgb *= 1 + np.where(belt > 0, 0.25, 0)[..., None] * np.array([0.3, -0.1, -0.4], np.float32)
    seam = np.clip((4.5 - edge) / 2, 0, 1) * (belt == 0) * (np.sin(who * 5.1) > 0.35)
    rgb = glow(rgb, seam.astype(np.float32), CYAN)
    # Skrift ingen av oss kan lese.
    signs = np.zeros((SIZE, SIZE), np.uint8)
    r = np.random.default_rng(9)
    for i in range(16):
        c = (32 + i * 64, int(SIZE * (1 - 0.735)))
        a = int(r.integers(0, 360))
        cv2.ellipse(signs, c, (19, 19), a, 0, int(r.integers(120, 300)), 255, 5, cv2.LINE_AA)
        if r.random() < .7: cv2.circle(signs, (c[0] + int(r.integers(-8, 9)), c[1] + int(r.integers(-8, 9))), 5, 255, -1, cv2.LINE_AA)
        if r.random() < .6: cv2.line(signs, (c[0], c[1] - 30), (c[0] + int(r.integers(-16, 17)), c[1] + 30), 255, 4, cv2.LINE_AA)
    rgb = glow(rgb * (1 - 0.6 * (np.abs(v - 0.735) < 0.045))[..., None], signs.astype(np.float32) / 255, VIOLET)
    save(name, rgb)


def alien_floor(name):
    """Sekskantede plater med lysende årer i noen av skjøtene."""
    cols, rows = 6, 6
    w, h = SIZE / cols, SIZE / rows
    best = np.full((SIZE, SIZE), 1e9, np.float32)
    second = best.copy()
    who = np.zeros((SIZE, SIZE), np.int32)
    for j in range(-1, rows + 1):
        for i in range(-1, cols + 1):
            d = np.hypot(x - (i + 0.5 * (j % 2)) * w, (y - j * h) * 1.0)
            closer = d < best
            second = np.where(closer, best, np.minimum(second, d))
            who = np.where(closer, (j % rows) * cols + i % cols, who)
            best = np.minimum(best, d)
    edge = second - best
    height = np.clip(edge / 14, 0, 1) * 2 + 0.7 * (np.abs(edge - 60) < 6) + 0.25 * noise(4)
    shade = relief(gaussian_filter(height, 1.5, mode='wrap'), 0.4) * (1 + 0.16 * np.sin(who * 7.7) + 0.05 * noise(30)) * (0.6 + 0.4 * np.clip(edge / 20, 0, 1))
    grate = (np.sin(who * 3.3) > 0.75) & (edge > 66)
    shade = np.where(grate, shade * (0.35 + 0.65 * ((x + y) % 24 > 9)), shade)
    rgb = np.array([58, 64, 78], np.float32) * shade[..., None]
    seam = np.clip((4 - edge) / 2, 0, 1) * (np.sin(who * 9.1) > 0.45)
    save(name, glow(rgb, seam.astype(np.float32), CYAN))


def grass(name):
    blades = np.zeros((SIZE, SIZE), np.float32)
    for sigma, gain in [((1.0, 5), .6), ((5, 1.0), .6), ((2, 2), .5)]:
        n = gaussian_filter(rng.standard_normal((SIZE, SIZE)), sigma, mode='wrap')
        blades += gain * (n / n.std()).astype(np.float32)
    patch = np.clip(0.5 + 0.35 * noise(55) + 0.15 * noise(14), 0, 1)[..., None]
    green = np.array([62, 98, 40], np.float32) * (1 - patch) + np.array([98, 104, 52], np.float32) * patch
    save(name, green * (1 + 0.2 * blades)[..., None], 80)


def siding(name, colour):
    """Trepanel i liggende bord. Dekker 2 meter bortover og 2,7 meter oppover, med et vindu."""
    board = y % (SIZE / 14)
    shade = (0.8 + 0.25 * board / (SIZE / 14)) * (1 - 0.6 * np.exp(-(board / 4) ** 2))
    grain = gaussian_filter(rng.standard_normal((SIZE, SIZE)), (1.2, 30), mode='wrap')
    shade = shade * (1 + 0.09 * grain / grain.std() + 0.08 * noise(50))
    peel = np.clip(noise(16) * .6 + noise(4) * .4 - 1.0, 0, 1)[..., None]
    rgb = (np.array(colour, np.float32) * (1 - peel) + np.array([92, 80, 66], np.float32) * peel) * shade[..., None]
    cx, cy, w, h = 512, 470, 230, 210
    dx, dy = np.abs(x - cx), np.abs(y - cy)
    frame = (dx < w) & (dy < h)
    glass = (dx < w - 26) & (dy < h - 26) & (dx > 9) & (dy > 9)
    rgb[frame] = np.array([188, 180, 160], np.float32) * (1 + 0.05 * noise(3)[frame])[..., None]
    shine = 24 + 26 * np.clip(1 - (x + y - cx - cy + 200) / 500, 0, 1)
    rgb[glass] = np.stack([shine * .7, shine * .85, shine], -1)[glass]
    save(name, rgb)


def boards(name, colour):
    plank = np.floor(x / 128)
    edge = np.minimum(x % 128, 128 - x % 128)
    grain = gaussian_filter(rng.standard_normal((SIZE, SIZE)), (40, 1.4), mode='wrap')
    shade = (1 + 0.13 * grain / grain.std() + 0.08 * np.sin(plank * 37.7)) * (1 - 0.6 * np.exp(-(edge / 2.5) ** 2))
    save(name, np.array(colour, np.float32) * (shade * (1 + 0.07 * noise(60)))[..., None])


def sand(name):
    ripple = np.sin(2 * np.pi * (y / SIZE * 9 + 0.35 * noise(80))) * np.clip(0.5 + 0.5 * noise(90), 0, 1)
    grain = noise(0.8)
    pebble = np.clip((noise(3) - 2.1) * 3, 0, 1)
    shade = relief(gaussian_filter(2.2 * ripple + 0.8 * noise(9) + 2 * pebble, 1.5, mode='wrap'), 0.16) * (1 + 0.07 * grain + 0.07 * noise(50))
    rgb = np.array([150, 122, 84], np.float32) * shade[..., None]
    old = np.clip(noise(38) * 0.6 + noise(11) * 0.4 - 1.25, 0, 1)[..., None]  # gamle mørke flekker
    save(name, rgb * (1 - old * np.array([0.5, 0.56, 0.6], np.float32)))


def blocks(name, colour):
    """Tilhugde steiner i ulik høyde og bredde, med avslåtte hjørner, tynne fuger og smuss som har rent."""
    r = np.random.default_rng(8)
    bend = 2.2 * noise(9) + 1.4 * noise(3)
    u, v = (x + bend) % SIZE, (y + np.roll(bend, 311, 1)) % SIZE
    edge = np.full((SIZE, SIZE), 1e9, np.float32)
    tint, tilt, warm = np.ones_like(edge), np.zeros_like(edge), np.zeros_like(edge)
    top = 0
    for h in (236, 292, 208, 288):
        inside = (v >= top) & (v < top + h)
        widths = r.uniform(0.75, 1.35, 3)
        cuts = np.concatenate([[0], np.cumsum(widths / widths.sum() * SIZE)])
        shifted = (u - r.uniform(0, SIZE)) % SIZE
        for left, right in zip(cuts[:-1], cuts[1:]):
            stone = inside & (shifted >= left) & (shifted < right)
            dx = np.minimum(shifted - left, right - shifted)
            dy = np.minimum(v - top, top + h - v)
            # Rundet i hjørnene, slik gammel stein blir.
            soft = 34
            a, b = np.clip(soft - dx, 0, None), np.clip(soft - dy, 0, None)
            edge = np.where(stone, np.where((a > 0) & (b > 0), soft - np.hypot(a, b), np.minimum(dx, dy)), edge)
            tint = np.where(stone, r.uniform(0.8, 1.14), tint)
            warm = np.where(stone, r.uniform(-1, 1), warm)
            tilt = np.where(stone, r.uniform(-1, 1) * (shifted - left) / 300 + r.uniform(-1, 1) * (v - top) / 300, tilt)
        top += h
    edge = edge - np.clip(noise(7) - 1.1, 0, 1.4) * 11 * np.exp(-(edge / 26) ** 2)  # skår langs kantene
    grain = 0.5 * noise(1.1) + 0.5 * noise(2.6) + 0.6 * noise(7) + 0.7 * noise(19)
    layers = gaussian_filter(rng.standard_normal((SIZE, SIZE)), (2.2, 42), mode='wrap')  # lagene i sandsteinen
    pits = np.clip((noise(2.4) - 1.9) * 2, 0, 1) * np.clip(0.5 + 0.6 * noise(40), 0, 1)
    height = 9 * np.clip(edge / 13, 0, 1) ** 0.6 + 0.8 * grain + 0.45 * layers / layers.std() + 3 * tilt - 2.4 * pits
    joint = np.clip((3.5 - edge) / 3.5, 0, 1)
    shade = np.clip(relief(gaussian_filter(height, 0.9, mode='wrap'), 0.15), 0.35, 1.7) * tint * (1 + 0.07 * noise(60)) * (1 - 0.34 * np.exp(-(np.clip(edge, 0, None) / 12) ** 2)) * (1 - 0.3 * pits)
    rgb = np.array(colour, np.float32) * (1 + warm[..., None] * np.array([0.05, 0, -0.07], np.float32)) * shade[..., None]
    mortar = np.array([64, 56, 45], np.float32) * (0.75 + 0.22 * noise(2))[..., None]
    rgb = rgb * (1 - joint[..., None]) + mortar * joint[..., None]
    runs = gaussian_filter(rng.standard_normal((SIZE, SIZE)), (110, 11), mode='wrap')
    runs = np.clip(runs / runs.std() * 0.5 + 0.25 * noise(9) + 0.12 * noise(3) - 0.15, 0, 1)[..., None]
    save(name, rgb * (1 - 0.34 * runs), 82)


def plates(name):
    """Skipsvegg av boltede metallplater, med en gul og svart fareremse."""
    v = 1 - y / SIZE
    edge = np.minimum(x % 512, 512 - x % 512)
    for line in (0.02, 0.4, 0.52):
        edge = np.minimum(edge, np.abs(v - line) * SIZE)
    bolts = np.zeros((SIZE, SIZE), np.float32)
    for cx in range(32, SIZE, 64):
        for line in (0.05, 0.37, 0.55, 0.97):
            bolts = np.maximum(bolts, np.clip((9 - np.hypot(x - cx, (v - line) * SIZE)) / 3, 0, 1))
    height = np.clip(edge / 7, 0, 1) * 2.2 + 1.6 * bolts + 0.25 * noise(5)
    shade = relief(gaussian_filter(height, 1.4, mode='wrap'), 0.4) * (1 + 0.06 * noise(50) + 0.03 * noise(1.2)) * (1 - 0.55 * np.exp(-(edge / 5) ** 2))
    rgb = np.array([112, 122, 124], np.float32) * shade[..., None]
    belt = np.abs(v - 0.46) < 0.032
    stripe = ((x + v * SIZE) % 128 < 64)[..., None]
    rgb = np.where(belt[..., None], np.where(stripe, np.array([196, 148, 34], np.float32), np.array([26, 26, 24], np.float32)) * shade[..., None], rgb)
    worn = np.clip(noise(14) * 0.6 + noise(3) * 0.4 - 0.9, 0, 1)[..., None]
    runs = gaussian_filter(rng.standard_normal((SIZE, SIZE)), (90, 3), mode='wrap')
    runs = np.clip(runs / runs.std() - 0.8, 0, 1)[..., None] * 0.5
    old = np.array([92, 56, 34], np.float32) * shade[..., None]
    save(name, rgb * (1 - worn) + old * worn - runs * np.array([24, 34, 38], np.float32))


def tread(name):
    """Dørkplater med små rygger på kryss og tvers."""
    n = 16
    s = SIZE / n
    cx, cy = np.floor(x / s), np.floor(y / s)
    u, w = (x % s) / s - 0.5, (y % s) / s - 0.5
    lean = np.where((cx + cy) % 2 == 0, 1, -1)
    a, b = (u + lean * w) * 0.7071, (u - lean * w) * 0.7071
    ridge = np.clip((1 - (a / 0.4) ** 2 - (b / 0.11) ** 2) * 3, 0, 1)
    edge = np.minimum(np.minimum(x % 512, 512 - x % 512), np.minimum(y % 1024, 1024 - y % 1024))
    shade = relief(gaussian_filter(2.4 * ridge + 0.3 * noise(5), 1.3, mode='wrap'), 0.35) * (0.85 + 0.25 * ridge + 0.08 * noise(40)) * (1 - 0.7 * np.exp(-(edge / 4) ** 2))
    rgb = np.array([82, 88, 90], np.float32) * shade[..., None]
    grime = np.clip(noise(30) * 0.6 + noise(8) * 0.3 - 0.2, 0, 1)[..., None] * (1 - 0.7 * ridge[..., None])
    save(name, rgb * (1 - grime * np.array([0.4, 0.52, 0.62], np.float32)))


plates('lobby-vegg')
tread('lobby-gulv')
sand('sand')
blocks('stein-vegg', [138, 122, 98])
alien_wall('romskip-vegg')
alien_floor('romskip-gulv')
grass('gress')
siding('hus-utside', [150, 146, 128])
boards('hus-inne', [128, 98, 72])
boards('hus-gulv', [104, 74, 50])
