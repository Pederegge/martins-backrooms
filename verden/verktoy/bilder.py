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
