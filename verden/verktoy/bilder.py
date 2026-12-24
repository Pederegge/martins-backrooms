"""Lager veggene, gulvene og takene som ikke finnes i room/: fliser, betong og rustent metall.

Trenger numpy, scipy og opencv-python-headless. Kjør: python bilder.py ../bilder
Alle bildene dekker 2 x 2 meter og går opp i hverandre uten skjøt.
"""
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter

OUT = sys.argv[1]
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

def panels(name, base, lights, rows, cols, organic):
    """Mørkt metall i felt. lights er høydene (0 til 1) der det går grønne lysstriper."""
    s_y, s_x = SIZE / rows, SIZE / cols
    row = np.floor(y / s_y)
    shifted = (x + (row % 2) * s_x / 2) % SIZE
    edge = np.minimum(np.minimum(shifted % s_x, s_x - shifted % s_x), np.minimum(y % s_y, s_y - y % s_y))
    height = np.clip((edge - 3) / 9, 0, 1)
    # Årer som buler ut av metallet, som om skipet er levende.
    veins = np.exp(-(noise(38) / 0.09) ** 2) * organic
    shade = relief(gaussian_filter(height * 2 + veins * 3, 1.5, mode='wrap'), 0.4) * (1 + 0.07 * noise(40) + 0.03 * noise(1.5))
    shade *= 1 - 0.55 * np.exp(-(edge / 4) ** 2)
    col = np.floor(shifted / s_x)
    shade *= 1 + 0.12 * np.sin(row * 12.9 + col * 78.2)
    for px, py in [(0.12, 0.12), (0.88, 0.12), (0.12, 0.88), (0.88, 0.88)]:
        r = np.hypot((shifted % s_x) - px * s_x, (y % s_y) - py * s_y)
        shade *= 1 - 0.5 * np.clip((7 - r) / 2, 0, 1)
    rgb = np.array(base, np.float32) * shade[..., None]
    slime = np.clip(noise(50) * 0.7 + noise(9) * 0.2 - 0.7, 0, 1)[..., None]
    rgb = rgb * (1 - 0.5 * slime) + np.array([38, 62, 30], np.float32) * slime * 0.6
    for h in lights:
        d = np.abs(y - h * SIZE)
        gap = np.minimum(x % 256, 256 - x % 256)
        strip = np.clip((9 - d) / 2, 0, 1) * np.clip((gap - 14) / 3, 0, 1)
        rgb = rgb * (1 - strip[..., None]) + np.array([60, 255, 130], np.float32) * strip[..., None]
    save(name, rgb)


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


def blocks(name, colour, rows=4, cols=3):
    h, w = SIZE / rows, SIZE / cols
    row = np.floor(y / h)
    shift = x + (row % 2) * w / 2
    bend = 5 * noise(26)
    edge = np.minimum(np.minimum((shift + bend) % w, w - (shift + bend) % w), np.minimum((y + bend) % h, h - (y + bend) % h))
    tint = 1 + 0.09 * np.sin(row * 7.3 + np.floor(shift % SIZE / w) * 4.1)
    pits = np.clip((noise(4) - 1.7) * 2, 0, 1)
    height = np.clip(edge / 16, 0, 1) * 3 + 0.5 * noise(7) - 2 * pits
    shade = relief(gaussian_filter(height, 1.6, mode='wrap'), 0.2) * tint * (1 + 0.06 * noise(40) + 0.04 * noise(1.2)) * (1 - 0.65 * np.exp(-(edge / 6) ** 2)) * (1 - 0.4 * pits)
    rgb = np.array(colour, np.float32) * shade[..., None]
    runs = gaussian_filter(rng.standard_normal((SIZE, SIZE)), (120, 9), mode='wrap')
    runs = np.clip(runs / runs.std() * 0.45 + 0.1 * noise(6), 0, 1)[..., None]  # der regnet har rent
    save(name, rgb * (1 - 0.3 * runs))


sand('sand')
blocks('stein-vegg', [138, 122, 98])
panels('romskip-vegg', [74, 88, 90], [0.27], 3, 2, 1)
panels('romskip-gulv', [58, 66, 70], [], 4, 4, 0.4)
grass('gress')
siding('hus-utside', [150, 146, 128])
boards('hus-inne', [128, 98, 72])
boards('hus-gulv', [104, 74, 50])
