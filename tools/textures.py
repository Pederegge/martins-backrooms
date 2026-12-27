"""Lager teksturene til rommet: tapet, teppe, takplater og lampeglass.

Alt er regnet ut her, så vi eier bildene selv. Kjør: python textures.py ../room
"""
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter

OUT = sys.argv[1]
rng = np.random.default_rng(7)


def noise(size, sigma):
    """Mykt støymønster uten synlige skjøter, med snitt 0 og spredning 1."""
    n = gaussian_filter(rng.standard_normal((size, size)), sigma, mode='wrap')
    return (n - n.mean()) / n.std()


def relief(height, strength):
    """Lys og skygge fra små ujevnheter, som om lyset kommer ovenfra."""
    dy = np.roll(height, 1, 0) - np.roll(height, -1, 0)
    dx = np.roll(height, 1, 1) - np.roll(height, -1, 1)
    return 1 + strength * (-dy + 0.4 * dx)


def save(name, rgb, quality=88):
    image = np.clip(rgb, 0, 255).astype(np.uint8)[..., ::-1]
    cv2.imwrite(f'{OUT}/{name}.webp', image, [cv2.IMWRITE_WEBP_QUALITY, quality])


def leaf(length, width, tears):
    """Et bananblad som ligger langs x fra 0 til length: omrisset, med noen få rifter inn fra kanten, stilken, og streken midt i."""
    t = np.linspace(0, 1, 160)
    half = width * np.sin(np.pi * t ** 0.8) ** 0.75
    sides = []
    for side in (1, -1):
        edge = half.copy()
        for at in tears[side]:
            edge *= 1 - 0.72 * np.clip(1 - np.abs(t - at) / 0.022, 0, 1)
        sides.append(np.stack([t * length, side * edge], 1))
    return np.concatenate([sides[0], sides[1][::-1]]), np.array([[-0.2 * length, 0], [0.02 * length, 0]]), np.array([[0.05 * length, 0], [0.93 * length, 0]])


def sprigs(size):
    """Et stort og et lite bananblad fra samme stilk, om og om igjen, annethvert par speilvendt, med annenhver rad forskjøvet. Høyden er strukket så bladene blir riktige på veggen."""
    ink = np.zeros((size, size), np.uint8)
    metre = np.array([size / 2.4, size / 2.7])
    fine = 16  # cv2 tegner med brøkdeler av et punkt
    columns, rows = 8, 8
    pair = [(72, 0.20, 0.040, {1: (0.34, 0.6), -1: (0.47, 0.76)}), (142, 0.125, 0.029, {1: (0.5,), -1: (0.66,)})]
    for column in range(columns):
        for row in range(rows):
            centre = np.array([(column + 0.5) * 2.4 / columns, (row + 0.72 + 0.5 * (column % 2)) * 2.7 / rows])
            flip = (column + row) % 2
            for degrees, length, width, tears in pair:
                a = np.radians(180 - degrees if flip else degrees)
                turn = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
                shape, stalk, rib = (points @ turn.T * [1, -1] for points in leaf(length, width, tears))
                for dx in (-2.4, 0, 2.4):
                    for dy in (-2.7, 0, 2.7):
                        place = lambda points: np.round((points + centre + [dx, dy]) * metre * fine).astype(np.int32)
                        cv2.fillPoly(ink, [place(shape)], 215, cv2.LINE_AA, 4)
                        cv2.polylines(ink, [place(stalk)], False, 215, 5, cv2.LINE_AA, 4)
                        cv2.polylines(ink, [place(rib)], False, 40, 4, cv2.LINE_AA, 4)
    return ink.astype(np.float32) / 255


def wallpaper(size=2048):
    # Dekker 2,4 meter i bredden og hele vegghøyden på 2,7 meter. Bananblader, ikke vinkler og striper: det mønsteret er det andre som gjør krav på.
    x = np.mgrid[0:size, 0:size][1].astype(np.float32)
    ink = gaussian_filter(sprigs(size), 1.2, mode='wrap')
    ink *= np.clip(0.8 + 0.22 * noise(size, 14) + 0.1 * noise(size, 2), 0.2, 1.1)  # slitt trykk

    paper = 0.6 * noise(size, 1.2) + 0.4 * noise(size, 4)
    seam_distance = np.abs((x + 6 * noise(size, 60)) % (size / 4) - size / 8)
    seam = np.exp(-(seam_distance / 2.2) ** 2)
    shade = relief(paper + 1.5 * ink + 2 * seam, 0.022)
    shade *= 1 + 0.025 * noise(size, 90) + 0.012 * noise(size, 1)
    shade *= 1 - 0.32 * seam

    base = np.array([214, 190, 104], np.float32)
    print_colour = np.array([171, 143, 62], np.float32)
    rgb = base + (print_colour - base) * (0.72 * ink)[..., None]
    save('wallpaper-leaf', rgb * shade[..., None])


def carpet(size=1024):
    # Dekker 1,2 meter.
    tufts = noise(size, 1.6)
    fibres = gaussian_filter(rng.standard_normal((size, size)), (0.6, 2.2), mode='wrap')
    fibres += gaussian_filter(rng.standard_normal((size, size)), (2.2, 0.6), mode='wrap')
    fibres /= fibres.std()
    height = tufts + 0.6 * fibres
    shade = 1 + 0.13 * tufts + 0.07 * fibres
    shade *= relief(height, 0.05)
    shade *= 1 + 0.035 * noise(size, 40)
    base = np.array([158, 135, 82], np.float32)
    dark = np.array([112, 92, 50], np.float32)
    mix = np.clip(0.4 + 0.3 * noise(size, 5), 0, 1)[..., None]
    save('carpet', (base + (dark - base) * mix * 0.55) * shade[..., None], 84)


def ceiling(size=2048):
    # Dekker 2,4 meter, altså fire plater på 60 centimeter i hver retning.
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    tile = size / 4
    pits = np.clip((noise(size, 2.6) + 0.5 * noise(size, 7) - 1.9) * 3, 0, 1)
    holes = np.clip((noise(size, 1.3) - 2.5) * 4, 0, 1)
    pits = np.maximum(pits, holes)
    shade = relief(-2 * pits, 0.018) * (1 - 0.26 * pits)
    shade *= 1 + 0.02 * noise(size, 50)
    tint = np.repeat(np.repeat(rng.uniform(0.93, 1.02, (4, 4)), size // 4, 0), size // 4, 1)
    shade *= tint
    edge = np.minimum(np.minimum(x % tile, tile - x % tile), np.minimum(y % tile, tile - y % tile))
    bar = edge < 10
    gap = np.exp(-(((edge - 13) / 4) ** 2))
    rgb = np.array([222, 214, 184], np.float32) * (shade * (1 - 0.5 * gap))[..., None]
    rgb[bar] = np.array([205, 198, 172], np.float32) * (1 + 0.03 * noise(size, 3)[bar])[..., None]
    save('ceiling', rgb)


def lamp(width=512, height=256):
    y, x = np.mgrid[0:height, 0:width].astype(np.float32)
    tubes = sum(np.exp(-(((y / height - c) / 0.13) ** 2)) for c in (0.28, 0.72))
    cells = 0.5 + 0.25 * np.cos(x * 2 * np.pi / 8) + 0.25 * np.cos(y * 2 * np.pi / 8)
    ends = np.clip(np.minimum(x, width - x) / 40, 0, 1) ** 0.5
    glow = (0.92 + 0.1 * tubes) * (0.96 + 0.04 * cells) * (0.86 + 0.14 * ends)
    rgb = np.array([255, 249, 222], np.float32) * glow[..., None]
    frame = np.minimum(np.minimum(x, width - 1 - x), np.minimum(y, height - 1 - y)) < 7
    rgb[frame] = [176, 168, 138]
    save('lamp', rgb, 92)


wallpaper()
carpet()
ceiling()
lamp()
