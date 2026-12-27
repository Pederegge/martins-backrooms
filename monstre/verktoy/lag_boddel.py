"""Bygger bøddelen i arenaen: et tre meter høyt romvesen med jernhette, lærforkle og kjetting over brystet.

Han er i slekt med romvesenet fra operasjonsbordet (rundt gap, oransje øyne, knudrete hud) og går i samme slitte stål som vaktene.
Sverdet er ikke med i figuren. Det festes i beinet Grep, med bladet langs beinets Y.
Kjør: python lag_boddel.py <boddel.blend>
"""
from math import cos, pi, sin

import bpy
import cv2
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import form as f
import lag_vakt as v
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

TRIANGLES = 12500
LIFT = 1.45

MOSS, PALE, DEEP = vec(0.118, 0.158, 0.152), vec(0.270, 0.320, 0.292), vec(0.042, 0.056, 0.064)
SORE, STEEL, BARE = vec(0.215, 0.105, 0.120), vec(0.105, 0.116, 0.138), vec(0.46, 0.45, 0.42)
SOOT, RUST = vec(0.036, 0.038, 0.045), vec(0.20, 0.12, 0.080)
LEATHER, HIDE, DUST = vec(0.120, 0.078, 0.064), vec(0.082, 0.056, 0.056), vec(0.36, 0.32, 0.26)
BONE = vec(0.66, 0.58, 0.42)

EYES = [(0.088, -0.372, 2.640), (-0.088, -0.372, 2.640)]
EYE = 0.040
MOUTH = (0, -0.385, 2.425)
WIDE = 0.092
HORN = [(0.205, -0.05, 2.530), (0.262, -0.03, 2.500), (0.290, -0.18, 2.350), (0.225, -0.40, 2.290), (0.165, -0.52, 2.345)]
SKULL = ((0, -0.170, 2.600), (0.182, 0.232, 0.240))


def leg(m):
    return [(m * 0.225, 0.02, 1.300), (m * 0.310, -0.06, 0.740), (m * 0.335, 0.05, 0.150)]


def arm(m):
    return [(m * 0.500, 0.02, 2.150), (m * 0.705, 0.08, 1.640), (m * 0.760, -0.10, 1.180)]


def grip(m):
    return (m * 0.775, -0.205, 1.075)


def fingers(m):
    """Fire tykke fingre rundt et skaft som står loddrett i neven."""
    x, y, z = grip(m)
    return [[(x + m * 0.052, y + 0.040, z + 0.075 - 0.050 * i), (x + m * 0.046, y - 0.044, z + 0.075 - 0.050 * i), (x - m * 0.034, y - 0.052, z + 0.075 - 0.050 * i), (x - m * 0.050, y - 0.004, z + 0.075 - 0.050 * i)] for i in range(4)]


def thumb(m):
    x, y, z = grip(m)
    return [(x - m * 0.010, y + 0.075, z + 0.070), (x - m * 0.056, y + 0.026, z + 0.086), (x - m * 0.040, y - 0.050, z + 0.100)]


# --- Formen ---

def legs(p):
    d = np.full(len(p), 9, np.float32)
    for m in (-1, 1):
        a, b, c = leg(m)
        one = tube(p, [a, b, c], (0.215, 0.138, 0.102))
        one = join(one, ball(p, (m * 0.275, -0.045, 1.05), (0.190, 0.195, 0.250)), 0.08)
        one = join(one, ball(p, (m * 0.330, 0.070, 0.53), (0.132, 0.142, 0.200)), 0.07)
        for k in (-1, 0, 1):
            toe = c[0] + 0.105 * k
            one = join(one, tube(p, [(c[0], 0.05, 0.10), (c[0] + 0.070 * k, -0.13, 0.085), (toe, -0.265, 0.050)], (0.088, 0.072, 0.045)), 0.04)
            one = np.minimum(one, tube(p, [(toe, -0.265, 0.058), (toe + 0.012 * k, -0.350, 0.018)], (0.032, 0.005)))
        d = np.minimum(d, one)
    return d


def arms(p):
    d = np.full(len(p), 9, np.float32)
    for m in (-1, 1):
        one = tube(p, arm(m), (0.160, 0.108, 0.076))
        one = join(one, ball(p, (m * 0.560, 0.025, 2.10), (0.180, 0.185, 0.195)), 0.07)          # skulder
        one = join(one, ball(p, (m * 0.612, -0.020, 1.86), (0.122, 0.130, 0.170)), 0.07)         # overarm
        one = join(one, ball(p, (m * 0.735, 0.030, 1.49), (0.115, 0.122, 0.185)), 0.06)          # underarm
        x, y, z = grip(m)
        one = join(one, ball(p, (x + m * 0.018, y + 0.066, z + 0.010), (0.070, 0.066, 0.108)), 0.05)
        for q in fingers(m):
            one = join(one, tube(p, q, (0.031, 0.031, 0.027, 0.018)), 0.008)
        one = join(one, tube(p, thumb(m), (0.040, 0.032, 0.021)), 0.014)
        d = np.minimum(d, one)
    return d


def head(p):
    x, y, z = p.T
    d = ball(p, *SKULL)
    d = join(d, ball(p, (0, -0.255, 2.450), (0.150, 0.165, 0.150)), 0.07)
    lips = np.hypot(np.hypot(x, z - MOUTH[2]) - WIDE - 0.022, y - MOUTH[1] - 0.012) - 0.034 - 0.010 * np.sin(np.arctan2(z - MOUTH[2], x) * 9)
    d = join(d, lips, 0.030)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.120, -0.16, 2.44), (m * 0.175, -0.05, 2.36), (m * 0.240, 0.06, 2.27)], (0.040, 0.046, 0.060)), 0.05)
        # Horn som stikker ut under hetta og krummer seg ned langs kjevene og fram.
        d = join(d, tube(p, [(m * 0.140, -0.07, 2.560), (m * 0.262, -0.03, 2.500), (m * 0.290, -0.18, 2.350), (m * 0.225, -0.40, 2.290), (m * 0.165, -0.52, 2.345)], (0.060, 0.056, 0.046, 0.028, 0.005)), 0.02)
        for k in range(3):                                                                         # tentakler bakfra og ned over ryggen
            d = join(d, tube(p, [(m * (0.03 + 0.055 * k), 0.01, 2.58 - 0.03 * k), (m * (0.06 + 0.085 * k), 0.24, 2.58 - 0.05 * k), (m * (0.09 + 0.105 * k), 0.40, 2.40 - 0.04 * k), (m * (0.10 + 0.115 * k), 0.43, 2.14 - 0.03 * k)], (0.050, 0.050, 0.036, 0.008)), 0.03)
    # Gapet går rett inn.
    return cut(d, tube(p, [(0, -0.52, MOUTH[2]), (0, -0.24, MOUTH[2] + 0.02)], (WIDE, 0.052)), 0.012)


def torso(p):
    x, y, z = p.T
    d = tube(p, [(0, 0.03, 1.30), (0, 0.00, 1.58), (0, 0.02, 1.90)], (0.245, 0.262, 0.300))
    d = join(d, ball(p, (0, -0.080, 1.52), (0.268, 0.235, 0.230)), 0.08)                          # mage
    d = join(d, ball(p, (0, 0.160, 2.17), (0.400, 0.270, 0.270)), 0.12)                           # pukkel
    d = join(d, tube(p, [(0, 0.04, 2.20), (0, -0.13, 2.45)], (0.190, 0.140)), 0.10)                # nakke
    for m in (-1, 1):
        d = join(d, ball(p, (m * 0.205, -0.090, 2.060), (0.245, 0.185, 0.165)), 0.09)             # bryst
        d = join(d, tube(p, [(m * 0.10, 0.02, 2.44), (m * 0.30, 0.08, 2.33), (m * 0.50, 0.04, 2.22)], (0.080, 0.105, 0.090)), 0.08)
        for i in range(3):
            d = join(d, ball(p, (m * 0.085, -0.285 + 0.012 * i, 1.760 - 0.120 * i), (0.080, 0.045, 0.055)), 0.035)
    return d


def knobs(p):
    """Knuter over skuldre, rygg og overarmer, som på romvesenet ved operasjonsbordet."""
    n = noise(p + 3, 8.5, 2)
    where = smooth(1.75, 2.10, p[:, 2]) * smooth(-0.22, 0.02, p[:, 1])
    return 0.034 * smooth(0.56, 0.76, n) * where + 0.012 * (noise(p, 11, 3) - 0.5)


def body(p):
    d = join(torso(p), legs(p), 0.08)
    d = join(d, arms(p), 0.06)
    return join(d, head(p), 0.03) - knobs(p)


def hood(p):
    """Rund jernhette ned over øynene. Den skal ikke være spiss, for det ligner på noe helt annet. Gapet er bart."""
    x, y, z = p.T
    centre, outer = SKULL
    big = (outer[0] + 0.032, outer[1] + 0.034, outer[2] + 0.042)
    low = 2.535 + 0.17 * np.abs(x) - 0.17 * smooth(-0.18, 0.08, y) + 0.05 * smooth(0.055, 0.0, np.abs(x)) * (y < -0.2) * -1
    d = v.shell(p, centre, big, 0.026, low - z)
    # Smale slisser til øynene, på skrå ned mot nesen.
    for m in (-1, 1):
        slit = np.maximum(np.abs(z - 2.640 - 0.42 * (m * x - 0.088)) - 0.0135, np.abs(m * x - 0.092) - 0.058)
        d = np.where(y < -0.2, np.maximum(d, -slit), d)
    # En lav, tykk kam bakover hetta, med hakk som et sagblad.
    comb = np.maximum(np.abs(x) - 0.019, ball(p, centre, tuple(b + 0.050 for b in big)) + 0.020 * np.abs(np.sin(np.arctan2(y + 0.17, z - 2.55) * 7)))
    d = np.minimum(d, np.maximum(comb, 2.70 - z))
    d = np.minimum(d, np.maximum(np.abs(x) - 0.020, np.maximum(np.abs(ball(p, centre, big) - 0.006) - 0.016, np.maximum(2.52 - z, y + 0.1))))  # nesestykket
    return d


def armour(p):
    x, y, z = p.T
    d = hood(p)
    # Tre tunge plater over høyre skulder, med pigger. Den andre er bar.
    for i in range(3):
        c = (-0.575 - 0.035 * i, 0.020, 2.120 - 0.105 * i)
        d = np.minimum(d, v.shell(p, c, (0.245 - 0.018 * i, 0.245 - 0.014 * i, 0.215), 0.030, np.maximum(c[2] - 0.020 - z + 0.30 * (np.abs(x) - 0.57), 0.340 + x)))
    for k in range(3):
        a = -0.75 + 0.75 * k
        foot_ = (-0.600 - 0.10 * cos(a), 0.02 + 0.17 * sin(a), 2.285)
        d = np.minimum(d, tube(p, [foot_, (foot_[0] - 0.045 * cos(a), foot_[1] + 0.045 * sin(a), 2.420)], (0.030, 0.003)))
    for m in (-1, 1):
        a, b = vec(*arm(m)[1]), vec(*arm(m)[2])
        d = np.minimum(d, np.maximum(np.abs(tube(p, [a * 0.72 + b * 0.28, a * 0.12 + b * 0.88], (0.128, 0.094))) - 0.012, y - 0.055))
        d = np.minimum(d, v.shell(p, (m * 0.330, 0.02, 0.44), (0.162, 0.176, 0.310), 0.026, y + 0.012))
        d = np.minimum(d, v.shell(p, (m * 0.312, -0.055, 0.780), (0.158, 0.158, 0.140), 0.026, y + 0.070))
    # Spennen på beltet er en stor, rund plate.
    return np.minimum(d, np.maximum(np.hypot(x, z - 1.335) - 0.105, np.abs(y + 0.325) - 0.020))


def straps(p):
    x, y, z = p.T
    d = np.maximum(np.abs(np.hypot(x / 1.04, (y + 0.005) / 1.02) - 0.292) - 0.022, np.abs(z - 1.335) - 0.062)
    # En bred reim fra venstre skulder til høyre hofte, og en rundt armen.
    slope = (z - 1.95) - 0.95 * x
    around = torso(p) - 0.020
    d = np.minimum(d, np.maximum(np.maximum(np.abs(around) - 0.014, np.abs(slope) - 0.075), np.maximum(1.36 - z, np.abs(x) - 0.42)))
    for m in (-1, 1):
        for t in (0.34, 0.80):
            a, b = vec(*arm(m)[1]), vec(*arm(m)[2])
            c = a * (1 - t) + b * t
            along = (p - c) @ ((b - a) / np.linalg.norm(b - a))
            d = np.minimum(d, np.maximum(np.abs(np.linalg.norm(p - c - along[:, None] * ((b - a) / np.linalg.norm(b - a)), axis=1) - (0.142 - 0.040 * t)) - 0.013, np.abs(along) - 0.020))
    a, b = vec(*arm(1)[0]), vec(*arm(1)[1])
    c = a * 0.42 + b * 0.58
    along = (p - c) @ ((b - a) / np.linalg.norm(b - a))
    return np.minimum(d, np.maximum(np.abs(np.linalg.norm(p - c - along[:, None] * ((b - a) / np.linalg.norm(b - a)), axis=1) - 0.150) - 0.030, np.abs(along) - 0.042))


def cloth(p):
    """Et langt, tungt lærforkle foran og revne stykker bak."""
    x, y, z = p.T
    a = np.arctan2(x, -y)
    low = smooth(1.33, 0.55, z)
    folds = 0.016 * np.sin(a * 11 + 2.0 * np.sin(a * 3)) * smooth(1.33, 1.0, z)
    r = np.hypot(x / 1.06, y / 0.98) - (0.282 + 0.150 * low ** 0.8 + folds)
    front, back = np.abs(a) < 0.60, np.abs(a) > pi - 0.85
    end = np.where(front, 0.36, np.where(back, 0.52, 0.86)) + 0.07 * (noise(np.stack([a * 0.5, 0 * a, 0 * a], 1), 9, 2) - 0.5) * 2 + 0.028 * np.abs(np.sin(a * 8))
    split = 0.055 * smooth(1.25, 0.95, z) - np.minimum(np.abs(np.abs(a) - 0.63), np.abs(np.abs(a) - 2.26)) * 0.30
    return np.maximum(np.maximum(np.abs(r) - 0.013, np.maximum(end - z, z - 1.345)), split)


def shape(p):
    d = np.minimum(body(p), armour(p) + 0.004 * (noise(p, 17, 2) - 0.5))
    return np.minimum(np.minimum(d, straps(p)), cloth(p))


# --- Fargene ---

def rough(p):
    fold = np.abs(noise(p, (22, 22, 34), 3) - 0.5)
    return -0.0042 * smooth(0.10, 0, fold) + 0.0040 * noise(p, 70, 2) + 0.0060 * noise(p, 26, 2)


def dents(p):
    line = np.abs(noise(p, (6, 6, 40), 2) - 0.5)
    return 0.0080 * noise(p, 17, 2) - 0.0020 * smooth(0.02, 0, line) + 0.0012 * noise(p, 130, 1)


def hide(p):
    return 0.0060 * noise(p, 30, 3) + 0.0020 * noise(p, 140, 1)


def edges(shape_, p, n, h=0.012):
    return np.clip(shape_(p - n * h) / h + 1.0, 0, 1)


def skin(p, n, open_):
    x, y, z = p.T
    c = f.mix(MOSS, PALE, 0.60 * smooth(0.46, 0.68, noise(p, 4.5, 3)))
    c = f.mix(c, DEEP, 0.80 * smooth(0.48, 0.66, noise(p + 13, 7, 3)))
    c = f.mix(c, PALE * 0.95, 0.55 * smooth(0.58, 0.74, noise(p + 3, 8.5, 2)) * smooth(1.75, 2.1, z))   # knutene er lysere
    c = f.mix(c, PALE * 0.85, 0.35 * smooth(-0.16, -0.30, y) * smooth(1.3, 1.6, z) * smooth(2.3, 2.1, z))  # mage og bryst
    vein = np.abs(noise(p + 21, (8, 8, 5), 3) - 0.5)
    c = f.mix(c, vec(0.075, 0.085, 0.105), 0.60 * smooth(0.026, 0.006, vein))
    far = np.hypot(np.hypot(x, z - MOUTH[2]), (y - MOUTH[1]) * 0.8)
    c = f.mix(c, SORE, 0.80 * smooth(0.215, 0.120, far))
    c = c * v.lit(p, n, rough)[:, None]
    inside = smooth(WIDE + 0.012, WIDE - 0.006, np.hypot(x, z - MOUTH[2])) * (y < -0.18)
    c = f.mix(c, f.mix(vec(0.012, 0.006, 0.008), vec(0.17, 0.060, 0.062), smooth(-0.27, -0.40, y)), inside)
    claw = (z < 0.09) & (y < -0.27)
    c = f.mix(c, vec(0.10, 0.085, 0.075), 0.9 * claw)
    horn = tube(np.stack([np.abs(x), y, z], 1), HORN, (0.070, 0.066, 0.056, 0.038, 0.016)) < 0.004
    c = f.mix(c, f.mix(BONE * 0.42, BONE * 0.16, smooth(-0.15, -0.48, y)), 0.95 * horn)

    flesh, steel, strap, rag = body(p), armour(p), straps(p), cloth(p)
    least = np.minimum(np.minimum(flesh, steel), np.minimum(strap, rag))
    grime = smooth(0.45, 0.70, noise(p + 31, 6, 3))
    # Det er helt mørkt bak slissene i hetta.
    c = f.mix(c, SOOT * 0.3, (z > 2.57) & (y < -0.25) & (steel > least + 0.003))

    on = steel < least + 0.003
    if on.any():
        q, m = p[on], n[on]
        worn = edges(armour, q, m, 0.010)
        metal = f.mix(STEEL * 0.70, STEEL * 1.35, smooth(0.30, 0.72, noise(q, (7, 7, 3), 3)))
        metal = f.mix(metal, RUST, 0.42 * smooth(0.52, 0.70, noise(q + 3, 9, 3)) * (1 - worn))
        scratch = smooth(0.018, 0.004, np.abs(noise(q + 9, (5, 5, 50), 2) - 0.5)) * smooth(0.45, 0.6, noise(q + 4, 6, 2))
        metal = f.mix(metal, BARE, np.clip(0.75 * smooth(0.45, 0.85, worn + 0.35 * (noise(q, 28, 2) - 0.5)) + 0.55 * scratch, 0, 1))
        metal *= v.lit(q, m, dents)[:, None] * (0.70 + 0.55 * np.clip(m[:, 2], 0, 1))[:, None]
        # Et hogd merke i spennen: tre streker som møtes, som klør.
        r, w = np.hypot(q[:, 0], q[:, 2] - 1.335), np.arctan2(q[:, 0], q[:, 2] - 1.335)
        mark = (np.abs(((w / (2 * pi / 3) + 0.5) % 1) - 0.5) * 2.1 * r < 0.010) & (r < 0.078) | (np.abs(r - 0.086) < 0.006)
        metal = f.mix(metal, SOOT, 0.85 * (mark & (q[:, 1] < -0.30) & (r < 0.11)))
        c[on] = metal
    on = strap < least + 0.002
    if on.any():
        q, m = p[on], n[on]
        dark = f.mix(LEATHER * 0.60, LEATHER * 1.25, smooth(0.3, 0.7, noise(q, 14, 3)))
        dark = f.mix(dark, LEATHER * 2.1, 0.55 * edges(straps, q, m, 0.011))
        c[on] = dark * v.lit(q, m, hide)[:, None]
    on = rag < least + 0.002
    if on.any():
        q, m = p[on], n[on]
        rags = f.mix(HIDE * 0.65, HIDE * 1.40, smooth(0.3, 0.7, noise(q, (6, 6, 2.4), 3)))
        rags = f.mix(rags, DUST * 0.55, 0.60 * smooth(0.95, 0.45, q[:, 2] + 0.15 * (noise(q, 8, 2) - 0.5)))
        rags = f.mix(rags, HIDE * 2.2, 0.5 * edges(cloth, q, m, 0.010))
        a = np.arctan2(q[:, 0], -q[:, 1])
        seam = (np.abs(np.abs(a) - 0.50) < 0.018) & ((q[:, 2] * 26) % 1 < 0.6)                      # grove sting langs kanten
        c[on] = f.mix(rags, DUST * 0.8, 0.8 * seam) * v.lit(q, m, hide)[:, None]
    c = f.mix(c, DUST * 0.6, 0.45 * smooth(0.50, 0.03, z) * (0.4 + 0.6 * grime))
    c = f.mix(c, SOOT, 0.30 * grime * (1 - open_))
    return LIFT * c * (open_ ** 1.15 * (0.80 + 0.20 * n[:, 2]))[:, None]


# --- Løse deler ---

def bits():
    out = v.Pieces()
    rng = np.random.default_rng(7)
    # To kranser med krokete tenner rundt gapet.
    for count, big, deep, long in ((15, WIDE - 0.002, -0.402, 0.066), (11, WIDE - 0.018, -0.345, 0.050)):
        for i in range(count):
            a = 2 * pi * (i + 0.3 * rng.random()) / count
            reach = long * (0.75 + 0.5 * rng.random())
            u = np.array((cos(a), 0, sin(a)))
            base = np.array((0, deep, MOUTH[2])) + u * big
            tip = base - u * reach * 0.80 + (0, -0.030, 0)
            middle = (base + tip) / 2 + u * 0.006 + (0, -0.014, 0)
            side = np.array((-sin(a), 0, cos(a)))
            out.ring([base, middle, tip], [0.0125, 0.0080, 0.0006], [BONE * 0.45, BONE * 0.95, BONE * 1.25], 'Kjeve' if sin(a) < -0.15 else 'Hode', 4, across=(side, np.cross(side, tip - base) / np.linalg.norm(tip - base)))
    # Kjettingen henger fra den høyre skulderplata, over brystet og ned til beltet.
    path = [(-0.40, -0.215, 2.215), (-0.17, -0.355, 2.045), (0.08, -0.365, 1.845), (0.255, -0.300, 1.62), (0.300, -0.190, 1.38)]
    fine = np.array([np.array(path[int(t)]) * (1 - t % 1) + np.array(path[min(4, int(t) + 1)]) * (t % 1) for t in np.linspace(0, 3.999, 200)])
    gone = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))])
    links = 17
    for i in range(links):
        at = np.array([np.interp(gone[-1] * (i + 0.5) / links, gone, fine[:, k]) for k in range(3)])
        ahead = np.array([np.interp(gone[-1] * (i + 1.0) / links, gone, fine[:, k]) for k in range(3)]) - at
        ahead /= np.linalg.norm(ahead)
        away = np.array((at[0], at[1] - 0.02, 0)); away /= np.linalg.norm(away)
        flat = np.cross(ahead, away); flat /= np.linalg.norm(flat)
        wide, high = (flat, away) if i % 2 else (away, flat)
        first, around, thin = len(out.points), 9, 3
        for k in range(around):
            w = 2 * pi * k / around
            ray = ahead * cos(w) * 0.040 + wide * sin(w) * 0.024
            for j in range(thin):
                q = 2 * pi * j / thin
                out.points.append(at + ray + (ray / np.linalg.norm(ray) * cos(q) + high * sin(q)) * 0.0085)
                out.colours.append(BARE * (0.55 + 0.35 * rng.random()))
                out.bones.append('Bryst' if at[2] > 1.84 else 'Rygg' if at[2] > 1.52 else 'Hofte')
        for k in range(around):
            for j in range(thin):
                a, b = first + k * thin, first + (k + 1) % around * thin
                j2 = (j + 1) % thin
                out.faces.append((a + j, b + j, b + j2, a + j2))
    return out


def glow():
    """Øynene gløder oransje bak slissene, med en smal, loddrett pupill."""
    points, faces = [], []
    for e in EYES:
        first, n = len(points), 16
        for i in range(n):
            a = 2 * pi * i / n
            for dx, dz in ((0.20 * cos(a), 0.80 * sin(a)), (1.10 * cos(a), 0.92 * sin(a))):
                points.append((e[0] + EYE * dx, e[1] - 0.012 * (1 - min(1, dx * dx)), e[2] + EYE * dz))
        for i in range(n):
            a, b = first + 2 * i, first + 2 * ((i + 1) % n)
            faces.append((a, a + 1, b + 1, b))
    return np.array(points), faces


# --- Skjelettet og vektene ---

BONES = [('Rot', (0, 0, 0), (0, 0, 0.2), None), ('Hofte', (0, 0.02, 1.30), (0, 0.01, 1.52), 'Rot'), ('Rygg', (0, 0.01, 1.52), (0, 0.03, 1.80), 'Hofte'),
         ('Bryst', (0, 0.03, 1.80), (0, 0.05, 2.20), 'Rygg'), ('Hode', (0, 0.00, 2.32), (0, -0.17, 2.80), 'Bryst'), ('Kjeve', (0, -0.16, 2.42), (0, -0.40, 2.34), 'Hode'), ('Munn', (0, -0.44, 2.425), (0, -0.60, 2.425), 'Hode')]
for m, side in ((1, 'L'), (-1, 'R')):
    a, b, c = leg(m)
    BONES += [(f'Lår.{side}', a, b, 'Hofte'), (f'Legg.{side}', b, c, f'Lår.{side}'), (f'Fot.{side}', c, (c[0], -0.26, 0.05), f'Legg.{side}')]
    a, b, c = arm(m)
    x, y, z = grip(m)
    BONES += [(f'Overarm.{side}', a, b, 'Bryst'), (f'Underarm.{side}', b, c, f'Overarm.{side}'), (f'Hånd.{side}', c, (x, y, z), f'Underarm.{side}'),
              (f'Finger.{side}', (x + m * 0.052, y + 0.040, z), (x + m * 0.046, y - 0.044, z), f'Hånd.{side}'), (f'Tommel.{side}', thumb(m)[0], thumb(m)[1], f'Hånd.{side}')]
BONES += [('Grep', grip(-1), (grip(-1)[0], grip(-1)[1], grip(-1)[2] + 0.2), 'Hånd.R')]


def weights(p):
    x, y, z = p.T
    thick = {'Hofte': 0.24, 'Rygg': 0.25, 'Bryst': 0.30, 'Hode': 0.16, 'Overarm': 0.12, 'Underarm': 0.09, 'Hånd': 0.06, 'Lår': 0.15, 'Legg': 0.09, 'Fot': 0.07}
    w = {}
    for name, a, b, _ in BONES:
        if name in ('Rot', 'Munn', 'Kjeve', 'Grep') or name[:6] in ('Finger', 'Tommel'):
            continue
        d = np.maximum(tube(p, [a, b], (thick[name.split('.')[0]],) * 2), 0.001)
        w[name] = 1 / (d + 0.018) ** 4
        if name.endswith('.L'):
            w[name] = w[name] * (x > 0)
        if name.endswith('.R'):
            w[name] = w[name] * (x < 0)
    neck = smooth(2.34, 2.46, z - 0.30 * (y + 0.1)) * (np.abs(x) < 0.40)
    # Tentaklene bakfra slipper hodet gradvis og blir med ryggen.
    neck = np.where(y > 0.12, neck * smooth(0.45, 0.20, y), neck)
    for name in w:
        w[name] = w[name] * (0 if name == 'Hode' else 1 - neck)
    total = sum(w.values())
    w = {k: q / np.maximum(total, 1e-9) * (1 - neck) for k, q in w.items()}
    jaw = smooth(MOUTH[2] - 0.005, MOUTH[2] - 0.050, z) * smooth(-0.24, -0.34, y) * neck
    w['Hode'], w['Kjeve'] = neck - jaw, jaw
    for m, side in ((1, 'L'), (-1, 'R')):
        gx, gy, gz = grip(m)
        close = np.minimum.reduce([tube(p, q, (0.031, 0.031, 0.027, 0.018)) for q in fingers(m)])
        pinch = tube(p, thumb(m), (0.040, 0.032, 0.021))
        bent = (close < 0.020) * smooth(gy + 0.046, gy + 0.010, y) * (z < gz + 0.112)
        poll = (pinch < np.minimum(close, 0.016)) * smooth(gy + 0.070, gy + 0.040, y)
        bent = bent * (1 - poll)
        for name in w:
            w[name] = w[name] * (1 - bent - poll)
        w[f'Finger.{side}'], w[f'Tommel.{side}'] = bent, poll
    loose = (cloth(p) < np.minimum(np.minimum(body(p), armour(p)), straps(p)) + 0.005) & (z < 1.29)
    sway, side_ = 0.80 * smooth(1.28, 0.75, z), smooth(-0.14, 0.14, x)
    for name in w:
        w[name] = np.where(loose, 0, w[name])
    w['Hofte'] = np.where(loose, 1 - sway, w['Hofte'])
    w['Lår.L'] = np.where(loose, sway * side_, w['Lår.L'])
    w['Lår.R'] = np.where(loose, sway * (1 - side_), w['Lår.R'])
    # Jernhetta er ett stivt stykke.
    stiff = (hood(p) < body(p) + 0.004) & (z > 2.45)
    for name in w:
        w[name] = np.where(stiff, float(name == 'Hode'), w[name])
    return w


# --- Bevegelsene ---

def skeleton():
    v.BONES = BONES
    return v.skeleton()


def action(rig, name, frames):
    """Som i lag_vakt.py, men med begge hendene: 'hånd.R' og 'hånd.L' er steder, og 'sverd' og 'neve' er vinklene. 'åpen' er fingrene på høyre hånd."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    hip, root = rig.pose.bones['Hofte'], rig.pose.bones['Rot']
    for frame, pose in frames.items():
        for b in rig.pose.bones:
            s.turn_bone(b, *pose.get(b.name, (0, 0, 0)))
            b.location = (0, 0, 0)
        for b, key in ((hip, 'flytt'), (root, 'rot')):
            b.location = b.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get(key, (0, 0, 0)))
        bpy.context.view_layer.update()
        turned = root.matrix @ root.bone.matrix_local.inverted()      # tipper hele kroppen, blir stedene med
        for side, m in s.SIDES:
            if f'fot.{side}' in pose:
                y, z, tilt = pose[f'fot.{side}']
                v.bend(rig, f'Lår.{side}', f'Legg.{side}', turned @ Vector((m * 0.345, y + 0.05, z + 0.15)), turned.to_3x3() @ Vector((m * 0.25, -1, 0)))
                hold(rig, f'Fot.{side}', turned, tilt)
            if f'hånd.{side}' in pose:
                v.bend(rig, f'Overarm.{side}', f'Underarm.{side}', turned @ Vector(pose[f'hånd.{side}']), turned.to_3x3() @ Vector(pose.get(f'albue.{side}', (m * 0.8, 0.5, -0.5))))
            key = 'sverd' if side == 'R' else 'neve'
            if key in pose:
                hold(rig, f'Hånd.{side}', turned, *pose[key])
            if f'åpen.{side}' in pose:
                much = pose[f'åpen.{side}']
                s.turn_bone(rig.pose.bones[f'Finger.{side}'], 0, 0, m * -78 * much)
                s.turn_bone(rig.pose.bones[f'Tommel.{side}'], 0, 0, m * 46 * much)
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        for b in (hip, root):
            b.keyframe_insert('location', frame=frame)


def hold(rig, name, turned, x=0, y=0, z=0):
    """Låser retningen til en hånd eller fot i forhold til Rot. Vinklene er i grader."""
    b = rig.pose.bones[name]
    bpy.context.view_layer.update()
    r = pi / 180
    q = Quaternion((0, 0, 1), z * r) @ Quaternion((0, 1, 0), y * r) @ Quaternion((1, 0, 0), x * r)
    b.matrix = Matrix.LocRotScale(b.matrix.to_translation(), turned.to_quaternion() @ q @ b.bone.matrix_local.to_quaternion(), None)
    bpy.context.view_layer.update()


# Sverdet holdes loddrett foran skulderen, og den andre neven henger tungt.
REST = {'hånd.R': (-0.56, -0.44, 1.60), 'sverd': (-10, -16, 0), 'albue.R': (-1, 0.3, -0.5), 'hånd.L': (0.80, -0.12, 1.22), 'neve': (0, 0, 0), 'åpen.L': 0.25}


def stand(length):
    out = {}
    for i in range(9):
        w = 2 * pi * i / 8
        breath = sin(2 * w)
        out[length * i / 8] = REST | {
            'Hofte': (2, 0, 2 * sin(w)), 'Rygg': (3 + 1.5 * breath, 0, 0), 'Bryst': (4 + 2.5 * breath, 0, 2 * sin(w)), 'Hode': (-6 - 2 * breath, 3 * sin(w), 13 * sin(w)), 'Kjeve': (5 + 6 * breath, 0, 0),
            'flytt': (0.020 * sin(w), 0, -0.045 + 0.008 * breath), 'fot.L': (-0.09, 0, 0), 'fot.R': (0.12, 0, 0),
            'hånd.R': (-0.56, -0.44, 1.60 + 0.018 * breath), 'hånd.L': (0.80 + 0.010 * breath, -0.12 + 0.02 * sin(w), 1.22 + 0.014 * breath), 'åpen.L': 0.25 + 0.15 * sin(w)}
    return out


def walk(length, reach, lift):
    """Tungt og sent: hele vekten faller ned i hvert steg."""
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        drop = cos(2 * w + 2.2)
        out[length * t] = REST | {
            'Hofte': (4, 5 * sin(w), 8 * cos(w)), 'Rygg': (4, -3 * sin(w), -4 * cos(w)), 'Bryst': (5 + 3 * drop, -4 * sin(w), -7 * cos(w)), 'Hode': (-11 - 3 * drop, 3 * sin(w), 4 * cos(w)), 'Kjeve': (8 - 6 * drop, 0, 0),
            'flytt': (0.045 * sin(w), 0, -0.080 + 0.034 * drop), 'fot.L': v.foot(t, reach, lift, 0.58), 'fot.R': v.foot(t + 0.5, reach, lift, 0.58),
            'hånd.R': (-0.56, -0.44, 1.58 + 0.030 * drop), 'sverd': (-10 + 4 * drop, -16, 0), 'hånd.L': (0.84, -0.12 - 0.24 * cos(w), 1.24 + 0.030 * drop), 'neve': (12 * cos(w), 0, 0)}
    return out


def pose_up(up, back=0.0):
    """Fra sverdet på skulderen (0) til høyt over hodet med begge hendene (1)."""
    mix = lambda a, b: tuple(p + (q - p) * up for p, q in zip(a, b))
    return {
        'Hofte': (2 - 6 * up, 0, 0), 'Rygg': (3 - 9 * up, 0, 0), 'Bryst': (4 - 15 * up - 4 * back, 0, 0), 'Hode': (-6 + 18 * up, 0, 0), 'Kjeve': (5 + 22 * up, 0, 0),
        'flytt': (0, 0.05 * up, -0.045 - 0.02 * up), 'fot.L': (-0.09 - 0.14 * up, 0, 0), 'fot.R': (0.12 + 0.12 * up, 0, 0),
        'hånd.R': mix((-0.56, -0.44, 1.60), (-0.16, -0.22 + 0.06 * back, 3.02)), 'sverd': mix((-10, -16, 0), (-14 - 14 * back, 0, 0)), 'albue.R': (-1, 0.1, -0.2),
        'hånd.L': mix((0.80, -0.12, 1.22), (0.02, -0.33 + 0.06 * back, 2.86)), 'neve': mix((0, 0, 0), (-14 - 14 * back, 0, 0)), 'albue.L': (1, 0.1, -0.2), 'åpen.L': 0.25 * (1 - up)}


def raise_():
    """To sekunder. Sverdet løftes først tungt, stanser et øyeblikk ved skulderen, og går så helt opp."""
    return {fr: pose_up(up, back) for fr, up, back in ((0, 0, 0), (8, 0.06, 0), (18, 0.42, 0), (24, 0.50, 0), (34, 0.92, 0.2), (40, 1, 0.8), (48, 1, 1))}


def chop():
    out = {0: pose_up(1, 1), 3: pose_up(1, 1.5)}
    for frame, low in ((6, 0.6), (8, 1), (13, 0.98), (24, 0.9)):
        mix = lambda a, b: tuple(p + (q - p) * low for p, q in zip(a, b))
        turn = mix((-28, 0, 0), (98, 0, 0))
        out[frame] = {'Hofte': (16 * low, 0, 0), 'Rygg': (16 * low, 0, 0), 'Bryst': (20 * low, 0, 0), 'Hode': (-30 * low, 0, 0), 'Kjeve': (28, 0, 0), 'flytt': (0, -0.10 * low, -0.06 - 0.16 * low),
                      'fot.L': (-0.36, 0, 0), 'fot.R': (0.26, 0.055 * low, 12 * low), 'hånd.R': mix((-0.16, -0.75, 2.75), (-0.10, -0.98, 1.22)), 'sverd': turn, 'hånd.L': mix((0.02, -0.70, 2.60), (0.05, -0.86, 1.20)), 'neve': turn, 'albue.R': (-1, 0.1, -0.3), 'albue.L': (1, 0.1, -0.3), 'åpen.L': 0}
    return out


def held(length, wild):
    """Noen henger på ryggen hans og holder under armene, så han er dratt ned og framover. Den venstre armen er låst opp og ut.
    Skaftet er 1,1 m over bakken og 1,3 m foran føttene, så et barn rekker det. Bladet peker opp og litt til siden."""
    out = {}
    count = 12
    for i in range(count + 1):
        w = 2 * pi * i / count
        tug, jerk = sin(w), sin(2 * w + 0.6)
        out[length * i / count] = {
            'Hofte': (24 - 4 * wild * jerk, 5 * wild * tug, 7 * wild * tug), 'Rygg': (13 - 6 * wild * jerk, 4 * wild * tug, 5 * wild * tug), 'Bryst': (12 - 7 * wild * jerk, 7 * wild * tug, 9 * wild * tug + 8),
            'Hode': (-40 - 9 * wild * jerk, 8 * wild * tug, -16 * wild * tug - 6), 'Kjeve': (14 + 18 * wild * (0.5 + 0.5 * jerk), 0, 0), 'flytt': (0.05 * wild * tug, 0.06 - 0.05 * wild * jerk, -0.30 + 0.035 * wild * jerk),
            'fot.L': (-0.30, 0.06 * wild * max(0, jerk), 0), 'fot.R': (0.30, 0.07 + 0.05 * wild * max(0, -jerk), 14),
            'hånd.R': (-0.32 + 0.035 * wild * tug, -1.17 - 0.035 * wild * jerk, 1.19 + 0.045 * wild * jerk), 'sverd': (8 + 7 * wild * jerk, -24 + 8 * wild * tug, 0), 'albue.R': (-1, 0.3, 0.1),
            'hånd.L': (1.05 + 0.05 * wild * tug, -0.55 - 0.06 * wild * jerk, 2.18 + 0.09 * wild * tug), 'neve': (-14 + 12 * wild * jerk, 20, 0), 'albue.L': (1, 0.4, -0.5), 'åpen.L': 0.55 + 0.45 * wild * jerk}
    return out


def lose():
    """Fingrene åpnes, armen spretter tilbake, og han ser på den tomme hånden."""
    first = held(24, 0)[0]
    out = {0: first | {'åpen.R': 0}}
    for frame, open_, back in ((3, 0.9, 0.2), (8, 1, 1), (13, 0.85, 0.9), (19, 0.6, 0.8)):
        out[frame] = first | {
            'Hofte': (24 - 28 * back, 0, -14 * back), 'Rygg': (13 - 17 * back, 0, -6 * back), 'Bryst': (12 - 22 * back, 0, 8 - 20 * back), 'Hode': (-40 + 42 * back + 14 * (frame > 9), 0, -6 - 12 * back), 'Kjeve': (14 + 22 * back, 0, 0),
            'flytt': (0, 0.06 + 0.10 * back, -0.30 + 0.18 * back), 'hånd.R': (-0.32 - 0.44 * back, -1.17 + 0.62 * back, 1.19 + 0.62 * back), 'sverd': (8 - 36 * back, -24 - 20 * back, 0), 'åpen.R': open_}
    return out


# Etter at sverdet er borte: nevene henger lavt og er klare til å slå.
BARE_HANDS = {'hånd.R': (-0.80, -0.38, 1.36), 'sverd': (24, 0, 0), 'albue.R': (-1, 0.4, -0.2), 'åpen.R': 0.35, 'hånd.L': (0.80, -0.38, 1.36), 'neve': (24, 0, 0), 'albue.L': (1, 0.4, -0.2), 'åpen.L': 0.35}


def wait_(length):
    out = {}
    for i in range(9):
        w = 2 * pi * i / 8
        breath = sin(2 * w)
        out[length * i / 8] = BARE_HANDS | {
            'Hofte': (8, 0, 3 * sin(w)), 'Rygg': (8 + 2 * breath, 0, 0), 'Bryst': (9 + 3.5 * breath, 0, 3 * sin(w)), 'Hode': (-24 - 3 * breath, 3 * sin(w), 6 * sin(w)), 'Kjeve': (10 + 9 * breath, 0, 0),
            'flytt': (0.028 * sin(w), 0, -0.13 + 0.012 * breath), 'fot.L': (-0.16, 0, 0), 'fot.R': (0.16, 0, 0), 'hånd.R': (-0.80, -0.38, 1.36 + 0.022 * breath), 'hånd.L': (0.80, -0.38, 1.36 + 0.022 * breath)}
    return out


def charge(length, reach, lift):
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        drop = cos(2 * w + 1.5)
        out[length * t] = BARE_HANDS | {
            'Hofte': (13, 6 * sin(w), 11 * cos(w)), 'Rygg': (11, -3 * sin(w), -6 * cos(w)), 'Bryst': (12 + 4 * drop, -4 * sin(w), -12 * cos(w)), 'Hode': (-34 - 4 * drop, 3 * sin(w), 7 * cos(w)), 'Kjeve': (18 - 8 * drop, 0, 0),
            'flytt': (0.050 * sin(w), -0.05, -0.17 + 0.050 * drop), 'fot.L': v.foot(t, reach, lift, 0.46), 'fot.R': v.foot(t + 0.5, reach, lift, 0.46),
            'hånd.R': (-0.82, -0.42 + 0.32 * cos(w), 1.32 + 0.04 * drop), 'hånd.L': (0.82, -0.42 - 0.32 * cos(w), 1.32 + 0.04 * drop)}
    return out


def pound():
    """Et tungt og sakte slag ovenfra med høyre neve. Den henger lenge i lufta, og treffer i bilde 22."""
    out = {}
    for frame, up, low in ((0, 0, 0), (10, 0.85, 0), (16, 1, 0), (19, 1, 0.1), (22, 0, 1), (28, 0, 1), (40, 0, 0)):
        rest = max(0, 1 - up - low)
        spot = tuple(rest * a + up * b + low * c for a, b, c in zip((-0.80, -0.38, 1.36), (-0.62, 0.10, 2.86), (-0.20, -1.12, 0.98)))
        out[frame] = BARE_HANDS | {
            'Hofte': (8 - 12 * up + 20 * low, 0, -16 * up + 14 * low), 'Rygg': (8 - 12 * up + 14 * low, 0, -8 * up + 8 * low), 'Bryst': (9 - 16 * up + 14 * low, 0, -14 * up + 14 * low), 'Hode': (-24 + 22 * up - 16 * low, 0, 26 * up - 26 * low), 'Kjeve': (10 + 22 * up + 14 * low, 0, 0),
            'flytt': (0, 0.08 * up - 0.12 * low, -0.13 + 0.03 * up - 0.17 * low), 'fot.L': (-0.16 - 0.20 * low, 0, 0), 'fot.R': (0.16 + 0.08 * low, 0.055 * low, 12 * low),
            'hånd.R': spot, 'sverd': (24 - 80 * up + 50 * low, 0, 0), 'åpen.R': 0, 'hånd.L': (0.84, -0.38 + 0.30 * low, 1.36 + 0.10 * low)}
    return out


def struck():
    out = {}
    for frame, hit, back in ((0, 0, 0), (3, 1, 0.3), (9, 0.7, 0.9), (15, 0.3, 1), (24, 0, 1)):
        out[frame] = REST | {'Hofte': (2 - 9 * hit, 0, 12 * hit), 'Rygg': (3 - 9 * hit, 0, 0), 'Bryst': (4 - 14 * hit, 6 * hit, 12 * hit), 'Hode': (-6 - 18 * hit, 10 * hit, -18 * hit), 'Kjeve': (5 + 28 * hit, 0, 0),
                             'flytt': (0, 0.40 * back, -0.045 - 0.07 * hit), 'fot.L': (-0.09 + 0.40 * smooth(0.5, 1, back), 0.09 * hit * (0.4 < back < 1), 0), 'fot.R': (0.12 + 0.40 * smooth(0, 0.85, back), 0.12 * (frame == 3), 0),
                             'hånd.R': (-0.66 - 0.10 * hit, 0.40 * back - 0.44, 1.60 + 0.14 * hit), 'hånd.L': (0.90 + 0.12 * hit, 0.40 * back - 0.12 - 0.30 * hit, 1.30 + 0.45 * hit), 'albue.R': (-1, 0.3, -0.5)}
    return out


def fall():
    """Ned på knærne, svaier, og så rett framover."""
    out = {}
    for frame, knees, tip, sway in ((0, 0, 0, 0), (5, 0.25, 0, 1), (11, 0.70, 0, -0.6), (16, 1, 0, 0.3), (19, 0.94, 0, 0.2), (26, 1, 6, -0.3), (32, 1, 30, 0), (37, 1, 77, 0), (40, 1, 72, 0), (43, 1, 77, 0), (60, 1, 77, 0)):
        k = tip / 77
        slack = {
            'Rot': (tip, 0, 0), 'rot': (0, 0.30 * k, 0.36 * k + 0.35 * k * (1 - k)),
            'Hofte': (8 * knees, 5 * sway, 0), 'Rygg': (12 * knees * (1 - k), 5 * sway, 0), 'Bryst': (16 * knees * (1 - k), 6 * sway, 0), 'Hode': (18 * knees * (1 - k) - 14 * k, 8 * sway, 34 * k), 'Kjeve': (20, 0, 0),
            'flytt': (0.05 * sway, 0.10 * knees * (1 - k), -0.045 - 0.60 * knees * (1 - k)),
            'fot.L': (-0.09 + 0.62 * knees * (1 - k) + 0.16 * k, 0.26 * knees * (1 - k), 72 * knees), 'fot.R': (0.12 + 0.44 * knees * (1 - k) + 0.05 * k, 0.26 * knees * (1 - k), 72 * knees),
            'hånd.R': (-0.74 - 0.16 * k, -0.20 - 0.10 * k, 1.24 - 0.10 * knees * (1 - k) - 0.42 * knees * (1 - k) + 1.00 * k), 'sverd': (20 * knees, 0, 0), 'albue.R': (-1, 0.2, 0), 'åpen.R': 0.8,
            'hånd.L': (0.80 + 0.12 * k, -0.18 - 0.10 * k, 1.22 - 0.50 * knees * (1 - k) + 0.72 * k), 'neve': (20 * knees, 0, 0), 'albue.L': (1, 0.2, 0), 'åpen.L': 0.7}
        out[frame] = slack
    return out


HELP = """Dette er bøddelen i arenaen.

Bevegelsene: Stå, Gå, Løft (to sekunder, blir stående på toppen), Hugg, Holdt (noen holder ham bakfra), Strev (det samme, men han river og vrir seg),
Mist (hånden åpnes), Vent og Jakt (uten sverd), Angrep (slag med neven, treffer i bilde 22), Truffet og Fall. Sverdet festes i beinet Grep. Den skal se mot -Y.
"""


CLIPS = (('Stå', stand(84)), ('Gå', walk(36, 0.34, 0.14)), ('Løft', raise_()), ('Hugg', chop()), ('Holdt', held(60, 0.22)), ('Strev', held(26, 1)), ('Mist', lose()), ('Vent', wait_(76)), ('Jakt', charge(26, 0.46, 0.20)), ('Angrep', pound()), ('Truffet', struck()), ('Fall', fall()))


def main():
    s.clean()
    rig = skeleton()
    points, faces = f.surface(shape, (-1.02, -0.62, -0.03), (1.02, 0.60, 3.10), 0.0092)
    figure = f.make_mesh('Kropp', points, faces, TRIANGLES)
    image = cv2.resize(f.paint(figure, 2048, shape, skin), (1536, 1536), interpolation=cv2.INTER_AREA)
    figure.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.75))
    f.bind(figure, rig, weights(f.points_of(figure.data)))
    b = bits()
    f.bind(v.coloured('Tenner og kjetting', b.points, b.faces, b.colours, 0.5), rig, v.one_each(b.bones))
    points, faces = glow()
    mesh = f.make_mesh('Glød', points, v.Faces(faces))
    mesh.data.materials.append(f.material('Glød', (0.42, 0.085, 0.008), glow=1.0, two_sided=True))
    f.bind(mesh, rig, v.one_each(['Hode'] * len(points)))
    for name, frames in CLIPS:
        action(rig, name, frames)
    s.note(HELP)
    s.save(v.OUT)


if __name__ == '__main__':
    main()
