"""Bygger Produsenten: romvesenet som styrer showet, som en moderne Hollywood-produsent.

Lys dressjakke med svarte slag, åpen svart silkeskjorte, svarte bukser og hvite joggesko. Finnene på hodet er
strøket bakover som en gelet sveis, og solbrillene er skjøvet opp. Seks øyne, helt jevne tenner, gullklokke, ørepropp
med rødt opptakslys.
Kjør: python lag_produsent.py <produsent.blend> [--rask]
"""
import os
import sys
from math import cos, pi, radians, sin

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
QUICK = '--rask' in sys.argv
SIDES = (('L', 1), ('R', -1))


def norm(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


# --- Hodet ---

EYES = [(m * 0.063, -0.128, 2.185, 0.038) for m in (1, -1)]
SMILE = 0.098                    # halve bredden av smilet
# Slekten har seks øyne. De fire små sitter i panna, rett under solbrillene.
SMALL = [(m * x, y, z, r) for m in (1, -1) for x, y, z, r in ((0.034, -0.149, 2.283, 0.0175), (0.086, -0.125, 2.274, 0.0155))]


def lip_line(x):
    """Smilet er skjevt, og går høyere på den ene siden."""
    return 2.034 + 3.6 * x * x + 0.16 * x


def lock(i):
    """Finnene på hodet er strøket bakover som en høy, gelet sveis. De følger skallen og slutter i nakken."""
    a = (i - 3) / 3
    x, big = 0.112 * a, 1 - 0.75 * a * a
    top = 2.372 - 0.075 * a * a
    lift = 0.012 * (i % 2)
    return [(x * 0.90, -0.098 + 0.075 * a * a, top - 0.040), (x * 1.00, -0.108 + 0.085 * a * a, top + 0.050 * big), (x * 1.12, -0.010 + 0.02 * a * a, top + (0.078 + lift) * big), (x * 1.22, 0.095, top + (0.030 + lift) * big),
            (x * 1.16, 0.158 - 0.020 * a * a, 2.235), (x * 0.86, 0.150 - 0.012 * a * a, 2.115), (x * 0.78, 0.172, 2.075)]


LOCKS = [lock(i) for i in range(7)]
THICK = (0.018, 0.036, 0.040, 0.037, 0.030, 0.020, 0.006)


def hair(p):
    d = np.full(len(p), 9, np.float32)
    near = p[:, 2] > 1.9
    for g in LOCKS:
        d[near] = np.minimum(d[near], tube(p[near], g, THICK))
    return d


def face(p):
    d = ball(p, (0, -0.010, 2.175), (0.140, 0.152, 0.205))
    d = join(d, tube(p, [(-0.075, -0.040, 1.995), (0, -0.088, 1.968), (0.075, -0.040, 1.995)], (0.050, 0.060, 0.050)), 0.08)     # bred, sikker kjeve
    d = join(d, ball(p, (0, -0.138, 1.957), (0.034, 0.026, 0.026)), 0.03)                                                        # hake
    d = cut(d, ball(p, (0, -0.170, 1.955), (0.006, 0.012, 0.018)), 0.014)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.080, -0.118, 2.112), (m * 0.128, -0.055, 2.150), (m * 0.124, 0.04, 2.18)], (0.028, 0.032, 0.022)), 0.045)   # kinnbein
        d = cut(d, ball(p, (m * 0.128, -0.100, 2.045), (0.026, 0.050, 0.050)), 0.05)
        d = cut(d, tube(p, [(m * 0.098, -0.135, 2.108), (m * 0.120, -0.128, 2.062), (m * 0.116, -0.12, 2.02)], (0.003, 0.004, 0.002)), 0.016)      # smilerynke
        d = join(d, tube(p, [(m * 0.014, -0.155, 2.218), (m * 0.066, -0.160, 2.240 + 0.012 * (m > 0)), (m * 0.120, -0.098, 2.224)], (0.014, 0.016, 0.009)), 0.028)
        d = cut(d, tube(p, [(m * 0.007, -0.172, 2.140), (m * 0.022, -0.168, 2.098)], (0.0035, 0.0065)), 0.008)
        d = join(d, tube(p, [(m * 0.132, 0.010, 2.10), (m * 0.156, 0.035, 2.17), (m * 0.146, 0.060, 2.215)], (0.012, 0.016, 0.007)), 0.018)      # små finner som ører
    for x, y, z, r in SMALL:
        d = join(d, ball(p, (x, y, z), (r * 1.4,) * 3), 0.016)
        d = cut(d, ball(p, (x, y - r * 0.9, z), (r * 1.2, r * 1.1, r * 0.72)), 0.006)
    for x, y, z, r in EYES:
        q = p - vec(x, y, z)
        d = cut(d, ball(p, (x, y - r * 0.5, z), (r * 1.22, r * 1.2, r * 1.10)), 0.020)
        lid = ball(p, (x, y, z), (r * 1.13, r * 1.13, r * 1.13))
        d = join(d, np.maximum(lid, -(q[:, 2] - 0.34 * r - 0.22 * np.sign(x) * q[:, 0])), 0.008)
        d = join(d, np.maximum(lid, q[:, 2] + 0.52 * r), 0.008)
    return d


def head_solid(p):
    d = join(face(p), hair(p), 0.012)
    return join(d, tube(p, [(0, 0.045, 1.60), (0, 0.045, 1.80), (0, 0.020, 2.00)], (0.095, 0.080, 0.092)), 0.05)


def slit(p):
    """Åpningen i smilet: over null utenfor, under null inni."""
    x = p[:, 0]
    tall = 0.0175 * np.clip(1 - (x / SMILE) ** 2, 0, 1) ** 0.6
    return np.where(np.abs(x) < SMILE, np.abs(p[:, 2] - lip_line(x)) - tall, np.hypot(np.abs(x) - SMILE, p[:, 2] - lip_line(SMILE)))


def head(p):
    d = head_solid(p)
    near = (np.abs(p[:, 0]) < 0.15) & (np.abs(p[:, 2] - 2.055) < 0.10) & (p[:, 1] < 0.02)
    if near.any():
        q, part = p[near], d[near]
        o = slit(q)
        part = join(part, np.maximum(np.abs(o - 0.004) - 0.0045, part - 0.004), 0.007)
        part = cut(part, np.maximum(o, q[:, 1] + 0.035), 0.004)
        d = d.copy()
        d[near] = part
    return d + 0.0016 * (noise(p, (30, 30, 18), 3) - 0.5)


def front(x, z):
    """Hvor ansiktet er, sett forfra."""
    y = np.linspace(-0.26, 0.0, 400, dtype=np.float32)
    d = face(np.stack([np.full(400, x), y, np.full(400, z)], 1).astype(np.float32))
    return float(y[np.argmax(d < 0)])


# --- Hendene ---

SHOULDER, ELBOW, WRIST = (0.282, 0.045, 1.690), (0.435, 0.050, 1.265), (0.520, -0.040, 0.855)
FWD = norm(np.subtract(WRIST, ELBOW))
PALM = np.array((-1.0, 0, 0)) - FWD * (-FWD[0])
PALM = norm(PALM)
THUMB = np.cross(PALM, FWD)       # mot -Y på venstre hånd
FINGERS = [(0.043, 0.125, 0.115), (0.003, 0.137, 0.125), (-0.038, 0.120, 0.105)]


def finger(i):
    side, a, b = FINGERS[i]
    root = np.array(WRIST) + FWD * 0.115 + THUMB * side
    out = norm(FWD + THUMB * side * 1.9)
    return [tuple(root), tuple(root + out * a), tuple(root + out * (a + b))]


def thumb():
    root = np.array(WRIST) + FWD * 0.045 + THUMB * 0.040
    out = norm(THUMB + FWD * 0.35)
    return [tuple(root), tuple(root + out * 0.085), tuple(root + out * 0.160)]


DIGITS = [finger(0), finger(1), finger(2), thumb()]
ROUND = (0.0190, 0.0160, 0.0100)


def flipped(p):
    """Bare den venstre siden er formet. Den høyre er speilet."""
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


def at_arm(t):
    """Et sted på underarmen. 0 er albuen, 1 er håndleddet."""
    return tuple(np.array(ELBOW) * (1 - t) + np.array(WRIST) * t)


def hands(p):
    q = flipped(p)
    d = tube(q, [at_arm(0.72), at_arm(1.0), tuple(np.array(WRIST) + FWD * 0.05)], (0.036, 0.031, 0.036))
    r = q - vec(*(np.array(WRIST) + FWD * 0.075))
    flat = np.stack([r @ FWD.astype(np.float32), r @ PALM.astype(np.float32), r @ THUMB.astype(np.float32)], 1)
    d = join(d, ball(flat, (0, 0, 0), (0.066, 0.027, 0.055)), 0.03)
    for g in DIGITS:
        d = join(d, tube(q, g, ROUND), 0.010)
        d = join(d, ball(q, g[1], (0.0180,) * 3), 0.008)
        d = join(d, ball(q, g[2], (0.0128,) * 3), 0.010)
    return d + 0.0016 * (noise(p, (40, 40, 30), 3) - 0.5)


# --- Dressen ---

HIP, KNEE_, ANKLE, TOE = (0.112, 0.055, 1.02), (0.140, 0.035, 0.555), (0.150, 0.075, 0.105), (0.170, -0.150, 0.045)
BUTTON = 1.235


def flank(p):
    """Overkroppen er bred oppe og smal nede. y er strukket, så den er flatere enn den er bred."""
    q = (p - vec(0, 0.045, 0)) * vec(1, 1.36, 1)
    return tube(q, [(0, 0, 1.60), (0, 0, 1.44), (0, 0, 1.24), (0, 0, 1.03)], (0.236, 0.226, 0.176, 0.200)) / 1.12


def opening(p):
    """Under null der jakka er åpen foran: en V over knappen, og en liten åpning under."""
    z = p[:, 2]
    up = 0.112 * np.clip((z - BUTTON) / 0.47, 0, 1) ** 0.85
    down = 0.075 * np.clip((BUTTON - 0.03 - z) / 0.25, 0, 1) ** 1.2
    return np.abs(p[:, 0]) - np.maximum(up, down)


def lapel(p):
    """Slagene på jakka, med et hakk oppe."""
    z = p[:, 2]
    t = np.clip((z - BUTTON) / 0.42, 0, 1)
    wide = 0.105 * t ** 0.75 * np.where(z > 1.615, 0.80, 1.0)
    notch = np.abs(z - 1.610 - 0.25 * (np.abs(p[:, 0]) - 0.14)) - 0.007 * smooth(0.13, 0.19, np.abs(p[:, 0]))
    o = opening(p)
    return np.maximum(np.maximum(np.maximum(-o, o - wide), np.maximum(BUTTON + 0.015 - z, z - 1.745)), np.where(np.abs(p[:, 0]) > 0.13, -notch, -9))


def sleeve(q):
    return tube(q, [SHOULDER, tuple(np.array(SHOULDER) * 0.5 + np.array(ELBOW) * 0.5), ELBOW, at_arm(0.90)], (0.086, 0.074, 0.062, 0.053))


def hem(p):
    return 0.985 - 0.03 * smooth(0, -0.1, p[:, 1])


def jacket(p):
    q = flipped(p)
    d = join(flank(p), tube(p, [(-0.252, 0.045, 1.692), (0, 0.055, 1.745), (0.252, 0.045, 1.692)], (0.078, 0.085, 0.078)), 0.10)
    d = np.maximum(d, hem(p) - p[:, 2])
    return join(d, sleeve(q), 0.035)


def legs(p):
    q = flipped(p)
    d = tube(q, [HIP, KNEE_, (ANKLE[0], ANKLE[1] - 0.01, ANKLE[2] - 0.01)], (0.112, 0.081, 0.064))
    return join(d, tube(p, [(0, 0.055, 1.10), (0, 0.055, 1.00)], (0.150, 0.120)), 0.05)


def shoes(p):
    q = flipped(p)
    w = q - vec(0.156, -0.030, 0)
    c, o = cos(0.12), sin(0.12)
    w = np.stack([w[:, 0] * c + w[:, 1] * o, -w[:, 0] * o + w[:, 1] * c, w[:, 2]], 1)
    d = join(ball(w, (0, -0.045, 0.052), (0.060, 0.128, 0.062)), ball(w, (0, 0.075, 0.075), (0.052, 0.072, 0.085)), 0.05)
    sole = np.maximum(ball(w, (0, -0.005, 0.02), (0.069, 0.180, 0.20)), np.abs(w[:, 2] - 0.018) - 0.018)
    return np.maximum(np.minimum(d, sole), -p[:, 2])


def collar(p):
    """Skjortekragen står opp rundt halsen og er åpen foran."""
    q = p - vec(0, 0.045, 0)
    a = np.abs(np.arctan2(q[:, 0], -q[:, 1]))
    r = np.hypot(q[:, 0], q[:, 1])
    top = 1.865 - 0.040 * smooth(1.2, 0.5, a)
    d = np.maximum(np.abs(r - 0.104 - 0.20 * np.abs(p[:, 2] - 1.80)) - 0.0085, np.maximum(p[:, 2] - top, 1.70 - p[:, 2]))
    return np.maximum(d, (0.52 - 0.9 * (1.80 - p[:, 2]) - a) * 0.10)


def dress(p):
    d = jacket(p)
    front_ = p[:, 1] < 0.02
    deep = np.where(front_, smooth(0.004, -0.004, opening(p)) * 0.016, 0)
    d = d + deep - np.where(front_, 0.0085 * smooth(0.004, -0.003, lapel(p)), 0)
    q = flipped(p)
    for k in (0, 1):
        d = d - 0.006 * smooth(0.0095, 0.0045, np.hypot(p[:, 0] - 0.012, p[:, 2] - BUTTON + 0.10 * k)) * (p[:, 1] < 0) * (k == 0)
    d = d - 0.006 * smooth(0.003, -0.002, np.maximum(np.abs(q[:, 0] - 0.142) - 0.052, np.abs(p[:, 2] - 1.155 - 0.12 * (q[:, 0] - 0.14)) - 0.017)) * (p[:, 1] < 0.03) * (sleeve(q) > 0.03)        # lommeklaffene
    cuff = np.maximum(tube(q, [at_arm(0.80), at_arm(0.985)], (0.047, 0.047)), -tube(q, [at_arm(0.90), at_arm(1.2)], (0.038, 0.038)))
    d = np.minimum(np.minimum(np.minimum(d, legs(p)), np.minimum(shoes(p), collar(p))), cuff)
    return d - folds(p)


def folds(p):
    """Folder der tøyet knekker: på innsiden av albuen, over knærne, nederst på buksa og ut fra knappen."""
    q = flipped(p)
    a = f.along(q, [SHOULDER, ELBOW, WRIST])
    arm_ = (sleeve(q) < 0.02) * (smooth(0.55, 0.95, a) * smooth(1.45, 1.08, a) + 0.35 * smooth(1.45, 1.65, a) * (a < 1.86))
    b = f.along(q, [HIP, KNEE_, ANKLE])
    leg_ = (p[:, 2] < 0.95) * (p[:, 2] > 0.13) * (0.30 + smooth(0.25, 0, np.abs(b - 1)) + 1.3 * smooth(1.62, 1.95, b) + 0.6 * smooth(0.25, 0.05, b))
    waist = (np.abs(p[:, 2] - BUTTON) < 0.16) * (p[:, 1] < 0.03) * smooth(0.16, 0.02, np.abs(p[:, 2] - BUTTON)) * smooth(0.02, 0.08, np.abs(p[:, 0]))
    wave = np.sin(2 * pi * (p[:, 2] * 15 + 2.2 * noise(p, (7, 7, 3), 2) + 3.0 * q[:, 0]))
    pull = np.sin(np.arctan2(p[:, 2] - BUTTON, q[:, 0] + 0.02) * 15)
    return 0.0042 * wave * np.clip(arm_ + leg_, 0, 1.3) + 0.0030 * pull * waist


# --- Fargene ---

PALE, ASH = vec(0.62, 0.70, 0.58), vec(0.27, 0.38, 0.35)
CREAM, BLACK, WHITE = vec(0.76, 0.71, 0.61), vec(0.022, 0.021, 0.026), vec(0.78, 0.78, 0.76)
NIGHT, SLATE, SILVER = vec(0.030, 0.034, 0.055), vec(0.115, 0.125, 0.175), vec(0.60, 0.64, 0.66)


def bumps(p, n, height, e=0.003, much=1.2):
    h = height(p)
    slope = np.stack([(height(p + e * axis) - h) / e for axis in np.eye(3, dtype=np.float32)], 1)
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    bent = n - much * slope
    bent /= np.linalg.norm(bent, axis=1, keepdims=True)
    return np.clip(1 + (bent - n) @ vec(0.2, -0.45, 0.87), 0.55, 1.5)


def pores(p):
    fold = np.abs(noise(p, (34, 34, 60), 3) - 0.5)
    return -0.0022 * smooth(0.08, 0, fold) + 0.0016 * noise(p, 170, 2)


def pearl(p):
    c = f.mix(ASH, PALE, smooth(0.28, 0.66, 0.65 * noise(p, 11, 3) + 0.35 * noise(p + 3, 40, 2)))
    c = f.mix(c, vec(0.30, 0.17, 0.24), 0.6 * smooth(0.55, 0.70, noise(p + 13, 13, 3)))
    vein = np.abs(noise(p + 2, 15, 3) - 0.5)
    c = f.mix(c, vec(0.22, 0.13, 0.20), 0.40 * smooth(0.030, 0.004, vein))
    return f.mix(c, vec(0.36, 0.33, 0.28), 0.35 * smooth(0.68, 0.76, noise(p + 9, 70, 2)))


def ink(p):
    """Blåsvart, blank hud med tynne striper langs strøket, på finnene og fingertuppene."""
    c = f.mix(NIGHT, SLATE, smooth(0.32, 0.70, 0.6 * noise(p, (60, 9, 14), 2) + 0.4 * noise(p + 4, 30, 2)))
    return f.mix(c, SILVER, 0.30 * smooth(0.64, 0.76, noise(p + 7, (90, 12, 18), 2)))


def head_skin(p, n, open_):
    c = pearl(p)
    grow = smooth(0.014, 0.004, hair(p)) * smooth(0.010, 0.022, face(p) + 0.010 * noise(p, 40, 2) + 0.004)
    c = f.mix(c, ink(p), grow)
    # Grå ved tinningene.
    c = f.mix(c, SILVER * (0.72 + 0.5 * noise(p, (70, 10, 20), 2))[:, None], 0.85 * grow * smooth(0.082, 0.116, np.abs(p[:, 0]) + 0.03 * (noise(p, (50, 9, 16), 2) - 0.5)))
    for x, y, z, r in SMALL:
        c = f.mix(c, vec(0.20, 0.10, 0.12), 0.75 * smooth(1.7, 1.15, np.linalg.norm(p - vec(x, y, z), axis=1) / r))
    for x, y, z, r in EYES:
        w = np.hypot(p[:, 0] - x, (p[:, 2] - z) / 1.12) / r
        c = f.mix(c, vec(0.17, 0.085, 0.11), 0.75 * smooth(1.6, 1.10, w + 0.3 * (noise(p, 40, 2) - 0.5)) * (p[:, 1] < -0.04))
    o = slit(p)
    c = f.mix(c, vec(0.30, 0.12, 0.13), 0.85 * smooth(0.012, 0.006, o) * (p[:, 1] < -0.05))
    c = f.mix(c, vec(0.055, 0.008, 0.012), np.array(smooth(0.001, -0.002, o) * (head_solid(p) < -0.010)))
    return np.clip(c, 0, 1) * bumps(p, n, pores, much=0.38)[:, None] * (open_ ** 1.15)[:, None]


def hand_skin(p, n, open_):
    c = pearl(p)
    q = flipped(p)
    tip = np.max([smooth(1.55, 1.90, f.along(q, g)) * (tube(q, g, ROUND) < 0.01) for g in DIGITS], 0)
    c = f.mix(c, ink(p), 0.85 * tip)
    knuckle = np.max([smooth(0.030, 0.012, np.linalg.norm(q - vec(*g[1]), axis=1)) for g in DIGITS], 0)
    c = f.mix(c, vec(0.34, 0.22, 0.24), 0.35 * knuckle)
    return np.clip(c, 0, 1) * bumps(p, n, pores, much=0.6)[:, None] * (open_ ** 1.1)[:, None]


def weave(p):
    return 0.0016 * noise(p, (130, 130, 60), 2)


def dress_cloth(p, n, open_):
    q = flipped(p)
    c = np.tile(CREAM, (len(p), 1)) * (0.90 + 0.20 * noise(p, (16, 16, 5), 3))[:, None]
    far = f.along(q, [SHOULDER, ELBOW, WRIST])
    arm_ = sleeve(q) < 0.015
    fore = (p[:, 1] < 0.02) & ~arm_ & (p[:, 2] > 0.97)
    # Innenfor åpningen: svart silkeskjorte, knappet opp langt ned, og hud i halsen.
    inside = smooth(0.0035, -0.0005, opening(p)) * fore
    shirt = BLACK * 1.7 + 0.055 * smooth(0.45, 0.72, noise(p, (22, 22, 5), 2))[:, None] * vec(0.8, 0.8, 1.0)
    bare = smooth(0.004, -0.004, np.abs(p[:, 0]) - 0.058 * np.clip((p[:, 2] - 1.50) / 0.24, 0, 1) ** 0.8) * (p[:, 2] > 1.50)
    shirt = f.mix(shirt, pearl(p), bare)
    rows = np.min([np.hypot(p[:, 0], p[:, 2] - z) for z in (1.46, 1.37, 1.29)], 0)
    shirt = f.mix(shirt, vec(0.55, 0.42, 0.16), smooth(0.0085, 0.006, rows))
    c = f.mix(c, shirt, inside)
    c = f.mix(c, BLACK * 1.3, smooth(0.0025, -0.0015, lapel(p)) * fore)
    seam = smooth(0.0035, 0.0012, np.abs(lapel(p))) * fore
    c = f.mix(c, vec(0.20, 0.18, 0.15), 0.55 * seam)
    c = f.mix(c, BLACK * 1.6, smooth(0.011, 0.0085, np.hypot(p[:, 0] - 0.012, p[:, 2] - BUTTON)) * fore)
    # Brystlomma, med et rødt silketørkle.
    pocket = np.maximum(np.abs(p[:, 0] - 0.150) - 0.036, np.abs(p[:, 2] - 1.485 - 0.15 * (p[:, 0] - 0.15)) - 0.009)
    cloth = np.maximum(np.abs(p[:, 0] - 0.150) - 0.030 + 0.5 * np.clip(p[:, 2] - 1.495, 0, 1), np.abs(p[:, 2] - 1.512 - 0.010 * np.abs(np.sin(p[:, 0] * 95))) - 0.018)
    c = f.mix(c, vec(0.52, 0.020, 0.035), smooth(0.002, -0.001, cloth) * fore)
    c = f.mix(c, CREAM * 0.55, 0.8 * smooth(0.0045, 0.002, np.abs(pocket)) * fore)
    # Sømmer: midt bak, ved ermet og på lommene.
    flap = np.maximum(np.abs(q[:, 0] - 0.142) - 0.052, np.abs(p[:, 2] - 1.155 - 0.12 * (q[:, 0] - 0.14)) - 0.017)
    line = np.maximum(smooth(0.0035, 0.0015, np.abs(p[:, 0])) * (p[:, 1] > 0.08) * (p[:, 2] > 0.98), smooth(0.004, 0.0015, np.abs(flap)) * fore)
    line = np.maximum(line, smooth(0.0045, 0.002, np.abs(np.abs(q[:, 0] - 0.215 - 0.12 * (1.70 - p[:, 2])))) * (p[:, 2] > 1.50) * (p[:, 2] < 1.76) * (np.abs(n[:, 0]) < 0.9))
    c = f.mix(c, CREAM * 0.42, 0.75 * line)
    # Mansjetten er hvit, og kragen svart.
    cuff = (far > 1.0) * smooth(1.895, 1.905, far) * (np.linalg.norm(q - vec(*at_arm(0.94)), axis=1) < 0.09)
    c = f.mix(c, WHITE * 1.05, cuff)
    c = f.mix(c, BLACK * 1.9, smooth(0.006, 0.002, collar(p)) * (p[:, 2] > 1.752))
    low = ((p[:, 2] < hem(p) + 0.003) | ((p[:, 2] < 1.06) & (legs(p) < jacket(p)))) & ~arm_
    c = np.where(low[:, None], BLACK * 1.5 + 0.030 * noise(p, (20, 20, 5), 3)[:, None], c)
    shoe = shoes(p) < np.minimum(legs(p) - 0.001, 0.012)
    kicks = np.tile(WHITE, (len(p), 1)) * (0.92 + 0.12 * noise(p, 26, 2))[:, None]
    kicks = f.mix(kicks, vec(0.58, 0.44, 0.15), smooth(0.003, -0.002, np.maximum(np.abs(p[:, 2] - 0.070 - 0.25 * (p[:, 1] + 0.02)) - 0.008, np.abs(p[:, 1] + 0.02) - 0.07)))
    kicks = f.mix(kicks, vec(0.30, 0.29, 0.28), 0.8 * smooth(0.0035, 0.0015, np.abs(p[:, 2] - 0.036)))
    laces = smooth(0.0045, 0.002, np.abs(((p[:, 1] + 0.2) * 40) % 1 - 0.5) / 40) * (np.abs(q[:, 0] - 0.163) < 0.026) * (n[:, 2] > 0.45) * (p[:, 1] < -0.02) * (p[:, 1] > -0.115)
    kicks = f.mix(kicks, vec(0.35, 0.34, 0.33), 0.7 * laces)
    c = np.where(shoe[:, None], kicks, c)
    return np.clip(c, 0, 1) * bumps(p, n, weave, much=0.7)[:, None] * (0.25 + 0.75 * open_ ** 1.1)[:, None]


# --- Skjelettet ---

def bones():
    out = [('Rot', (0, 0.055, 1.00), (0, 0.055, 1.12), None), ('Bryst', (0, 0.055, 1.12), (0, 0.045, 1.76), 'Rot'), ('Hals', (0, 0.045, 1.76), (0, 0.020, 1.98), 'Bryst'),
           ('Hode', (0, 0.020, 1.98), (0, 0.04, 2.42), 'Hals'), ('Kjeve', (0, 0.0, 2.075), (0, -0.13, 1.97), 'Hode'), ('Hår', (0, 0.200, 2.24), (0, 0.29, 2.03), 'Hode')]
    for name, m in SIDES:
        at = lambda p: (p[0] * m, p[1], p[2])
        out += [(f'Lår.{name}', at(HIP), at(KNEE_), 'Rot'), (f'Legg.{name}', at(KNEE_), at(ANKLE), f'Lår.{name}'), (f'Fot.{name}', at(ANKLE), at(TOE), f'Legg.{name}'),
                (f'Overarm.{name}', at(SHOULDER), at(ELBOW), 'Bryst'), (f'Underarm.{name}', at(ELBOW), at(WRIST), f'Overarm.{name}'), (f'Hånd.{name}', at(WRIST), at(tuple(np.array(WRIST) + FWD * 0.11)), f'Underarm.{name}')]
        for i, g in enumerate(DIGITS):
            out += [(f'Finger{i}.{name}.0', at(g[0]), at(g[1]), f'Hånd.{name}'), (f'Finger{i}.{name}.1', at(g[1]), at(g[2]), f'Finger{i}.{name}.0')]
    return out


def head_weights(p):
    z = p[:, 2]
    top, low = smooth(1.88, 1.98, z), 1 - smooth(1.70, 1.84, z)
    behind = smooth(0.14, 0.22, p[:, 1])
    top = np.maximum(top, behind)
    low = low * (1 - behind)
    jaw = smooth(0.006, -0.006, z - lip_line(np.clip(p[:, 0], -SMILE, SMILE))) * smooth(0.02, -0.07, p[:, 1]) * smooth(1.895, 1.945, z) * smooth(0.145, 0.105, np.abs(p[:, 0]))
    loose = smooth(2.26, 2.10, z) * smooth(0.15, 0.22, p[:, 1])
    return {'Kjeve': top * jaw, 'Hals': (1 - top) * (1 - low), 'Bryst': low * (1 - top), 'Hår': top * (1 - jaw) * loose, 'Hode': top * (1 - jaw) * (1 - loose)}


def hand_weights(p):
    q, out = flipped(p), {}
    turn = smooth(-0.035, 0.030, (q - vec(*WRIST)) @ FWD.astype(np.float32))
    each = np.array([tube(q, g, ROUND) for g in DIGITS])
    which, beyond, digits = each.argmin(0), np.zeros(len(p)), {}
    for i, g in enumerate(DIGITS):
        t = (q - vec(*g[0])) @ norm(np.subtract(g[1], g[0])).astype(np.float32)
        mine = (which == i) * smooth(-0.012, 0.022, t) * smooth(0.022, 0.008, each[i])
        joint = smooth(0.85, 1.15, f.along(q, g))
        digits[i] = (mine * (1 - joint), mine * joint)
        beyond += mine
    for name, m in SIDES:
        here = (p[:, 0] * m > 0).astype(float)
        out[f'Underarm.{name}'], out[f'Hånd.{name}'] = here * (1 - turn), here * turn * (1 - beyond)
        for i, (a, b) in digits.items():
            out[f'Finger{i}.{name}.0'], out[f'Finger{i}.{name}.1'] = here * turn * a, here * turn * b
    return out


def dress_weights(p):
    q, out = flipped(p), {}
    at = f.along(q, [SHOULDER, ELBOW, WRIST])
    trunk = np.minimum(flank(p), legs(p))
    limb = smooth(-0.02, 0.05, trunk - sleeve(q)) * smooth(0.0, 0.05, q[:, 0] - 0.19)
    limb = np.maximum(limb, (sleeve(q) < 0.02) * smooth(0.25, 0.40, at) * smooth(0.0, 0.02, trunk - sleeve(q)))
    limb = np.where((at > 1.05) & (sleeve(q) < 0.02), 1, limb) * (p[:, 2] > 0.80)
    bend = smooth(0.86, 1.14, at)
    b = f.along(q, [HIP, KNEE_, ANKLE])
    rest = 1 - limb
    leg_ = (legs(p) < jacket(p) + 0.004) | (p[:, 2] < 0.95)
    thigh = np.where(leg_, smooth(1.10, 0.90, p[:, 2]), 0.45 * smooth(1.10, 0.98, p[:, 2])) * rest
    knee, foot = smooth(0.86, 1.14, b), smooth(0.150, 0.095, p[:, 2])
    share = smooth(-0.03, 0.03, p[:, 0])
    for name, m in SIDES:
        here = limb * (p[:, 0] * m > 0)
        out[f'Overarm.{name}'], out[f'Underarm.{name}'] = here * (1 - bend), here * bend
        mine = thigh * (share if m > 0 else 1 - share)
        out[f'Lår.{name}'], out[f'Legg.{name}'], out[f'Fot.{name}'] = mine * (1 - knee), mine * knee * (1 - foot), mine * knee * foot
    rest = rest - thigh
    chest, neck = smooth(1.06, 1.24, p[:, 2]), smooth(1.78, 1.86, p[:, 2]) * 0.6
    out['Rot'], out['Bryst'], out['Hals'] = rest * (1 - chest), rest * chest * (1 - neck), rest * chest * neck
    return out


# --- Små deler ---

def plain(name, points, faces, uvs=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.asarray(points).tolist(), [], np.asarray(faces).tolist())
    if uvs is not None:
        layer = mesh.uv_layers.new(name='UVMap')
        layer.data.foreach_set('uv', np.asarray(uvs)[[l.vertex_index for l in mesh.loops]].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    mesh.shade_smooth()
    return o


def sphere(c, r, rings=10, sides=16):
    pts, faces = [], []
    for i in range(rings + 1):
        for k in range(sides):
            a, b = i / rings * pi, k / sides * 2 * pi
            pts.append((c[0] + r * sin(a) * cos(b), c[1] - r * cos(a), c[2] + r * sin(a) * sin(b)))
    for i in range(rings):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            faces += [(a, b + sides, b), (a, a + sides, b + sides)]
    return pts, faces


def teeth():
    """Helt jevne og hvite tenner. Altfor mange av dem."""
    points, faces, jaw = [], [], []
    for many, sign in ((15, 1), (13, -1)):
        for i in range(many):
            x = (i - (many - 1) / 2) / many * 2 * SMILE * 0.93
            w = SMILE * 0.93 / many * 0.93
            edge = np.clip(1 - (x / SMILE) ** 2, 0, 1) ** 0.6
            z = lip_line(x) + sign * 0.001
            h = 0.021 * edge + 0.004
            y = front(x, lip_line(x)) + 0.0085
            slope = (front(x + 0.004, lip_line(x)) - front(x - 0.004, lip_line(x))) / 0.008
            n = len(points)
            for dy, inset in ((0, 0.80), (0.003, 1.0), (0.012, 1.0)):
                for dx, dz in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
                    points.append((x + dx * w * inset, y + dy + slope * dx * w, z + sign * (dz * h + (0.0014 if inset < 1 and not dz else 0))))
                    jaw.append(sign < 0)
            quads = [(0, 1, 2, 3)] + [(a + 4 * r, a + 4 * r + 4, (a + 1) % 4 + 4 * r + 4, (a + 1) % 4 + 4 * r) for r in (0, 1) for a in range(4)]
            for q in quads:
                q = q if sign > 0 else q[::-1]
                faces += [(n + q[0], n + q[1], n + q[2]), (n + q[0], n + q[2], n + q[3])]
    return points, faces, np.array(jaw)


def ringed(c, axis, r, wire, sides=20, around=6, squash=1.0, side=None):
    """En ring rundt c."""
    axis = norm(axis)
    a = norm(np.cross(axis, side if side is not None else (0.3, 0.2, 0.9)))
    b = np.cross(axis, a)
    pts, faces = [], []
    for i in range(sides):
        w = i / sides * 2 * pi
        out = cos(w) * a + sin(w) * b * squash
        for k in range(around):
            v = k / around * 2 * pi
            pts.append(np.asarray(c) + out * r + out * wire[0] * cos(v) + axis * wire[1] * sin(v))
    for i in range(sides):
        for k in range(around):
            p, q = i * around + k, ((i + 1) % sides) * around + k
            n = (k + 1) % around - k
            faces += [(p, q, q + n), (p, q + n, p + n)]
    return pts, faces


def disc(c, axis, r, thick, sides=18):
    axis = norm(axis)
    a = norm(np.cross(axis, (0.3, 0.2, 0.9)))
    b = np.cross(axis, a)
    pts = []
    for h, s in ((0, 1), (thick * 0.7, 1), (thick, 0.86)):
        pts += [np.asarray(c) + axis * h + r * s * (cos(i / sides * 2 * pi) * a + sin(i / sides * 2 * pi) * b) for i in range(sides)]
    pts.append(np.asarray(c) + axis * thick)
    faces = []
    for l in (0, 1):
        for i in range(sides):
            p, q = l * sides + i, l * sides + (i + 1) % sides
            faces += [(p, q, q + sides), (p, q + sides, p + sides)]
    faces += [(2 * sides + i, 2 * sides + (i + 1) % sides, 3 * sides) for i in range(sides)]
    return pts, faces


def rod(path, r, sides=6):
    path = [np.asarray(p, float) for p in path]
    pts, faces = [], []
    for i, c in enumerate(path):
        way = norm(path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)])
        a = norm(np.cross(way, (0.31, 0.2, 0.93)))
        b = np.cross(way, a)
        pts += [c + r * (cos(k / sides * 2 * pi) * a + sin(k / sides * 2 * pi) * b) for k in range(sides)]
    for i in range(len(path) - 1):
        for k in range(sides):
            p, q = i * sides + k, i * sides + (k + 1) % sides
            faces += [(p, q, q + sides), (p, q + sides, p + sides)]
    return pts, faces


def shade_at(m, u, v):
    """Et sted på glasset i solbrillene. u og v går fra -1 til 1."""
    x = m * (0.056 + 0.046 * u)
    return np.array((x, -0.186 + 4.6 * x * x + 0.013 * (v + 1), 2.350 + 0.029 * v + 0.004 * u * v))


def lens_edge(m, k, sides, s=1.0):
    w = k / sides * 2 * pi
    c, o = cos(w), sin(w)
    # Avrundet firkant, litt bredere oppe.
    u, v = np.sign(c) * abs(c) ** 0.55, np.sign(o) * abs(o) ** 0.6
    return shade_at(m, s * u * (0.93 + 0.07 * v), s * v)


def trimmings():
    """Det som er av gull, og det som er av glass. Svarer med {navn: [(punkter, flater, knokkel)]}."""
    gold, dark = [], []
    for m in (1, -1):
        rim = [lens_edge(m, k, 22) for k in range(23)]
        gold.append((*rod(rim, 0.0032, 5), 'Hode'))
        gold.append((*rod([shade_at(m, 1, 0.4), (m * 0.138, -0.060, 2.325), (m * 0.158, 0.02, 2.262), (m * 0.150, 0.070, 2.200)], 0.0034, 5), 'Hode'))
        pts = [shade_at(m, 0, 0) + (0, -0.004, 0)] + [lens_edge(m, k, 22, 0.55) + (0, -0.003, 0) for k in range(22)] + [lens_edge(m, k, 22) for k in range(22)]
        faces = []
        for k in range(22):
            a, b = 1 + k, 1 + (k + 1) % 22
            faces += [(0, a, b), (a, a + 22, b + 22), (a, b + 22, b)]
        # Synes fra begge sider.
        dark.append((pts, faces + [t[::-1] for t in faces], 'Hode'))
        link = np.array(at_arm(0.955)) * (m, 1, 1) - np.array((m * THUMB[0], THUMB[1], THUMB[2])) * 0.046
        gold.append((*disc(link, -np.array((m * THUMB[0], THUMB[1], THUMB[2])), 0.0085, 0.006, 10), f'Underarm.{"L" if m > 0 else "R"}'))
    gold.append((*rod([shade_at(1, -1, 0.5), (0, -0.178, 2.366), shade_at(-1, -1, 0.5)], 0.0034, 5), 'Hode'))
    # Klokka på venstre arm, med lenke og stor skive.
    c, back = np.array(at_arm(1.03)), -PALM
    for k in (-1, 0, 1):
        gold.append((*ringed(c + FWD * 0.0095 * k, FWD, 0.0385, (0.0036, 0.0052), 24, 6), 'Underarm.L'))
    gold.append((*disc(c + back * 0.033, back, 0.0310, 0.0150, 20), 'Underarm.L'))
    dark.append((*disc(c + back * 0.0482, back, 0.0235, 0.0012, 20), 'Underarm.L'))
    # Ringer på to fingre.
    for m, i, big in ((1, 1, 0.0045), (-1, 0, 0.0040), (-1, 2, 0.0040)):
        g = [np.array(x) * (m, 1, 1) for x in DIGITS[i]]
        way = norm(g[1] - g[0])
        c = g[0] * 0.45 + g[1] * 0.55
        name = f'Finger{i}.{"L" if m > 0 else "R"}.0'
        gold.append((*ringed(c, way, 0.0225, (big, 0.0060), 18, 6), name))
        if m > 0:
            gold.append((*disc(c + back * 0.0215, back, 0.0125, 0.0075, 8), name))
    # Øreproppen, med en tynn arm framover kinnet.
    ear = np.array((0.146, 0.004, 2.140))
    dark.append((*disc(ear, (1, -0.1, 0), 0.021, 0.018, 14), 'Hode'))
    dark.append((*rod([ear + (0.012, -0.01, 0), ear + (0.014, -0.055, -0.030), ear + (-0.010, -0.120, -0.072)], 0.0036, 5), 'Hode'))
    dark.append((*sphere(tuple(ear + (-0.013, -0.126, -0.075)), 0.0085, 5, 8), 'Hode'))
    return {'Gull': gold, 'Glass': dark}


# --- Bevegelsene ---

def rest_turn(b, q):
    rest = b.bone.matrix_local.to_quaternion()
    b.rotation_quaternion = rest.inverted() @ q @ rest


def hand_rest(m):
    fwd, palm = FWD * (m, 1, 1), PALM * (m, 1, 1)
    return np.stack([fwd, palm, np.cross(fwd, palm)], 1)


def pose(rig, frame, turns, hands_=None, jaw=0.0, sway=0.0, drop=(0, 0, 0)):
    """hands_ er {side: (sted, fingrenes retning, håndflatens retning, [bøy for hver finger], hvor albuen peker)}."""
    pb = rig.pose.bones
    for b in pb:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)
    pb['Rot'].location = pb['Rot'].bone.matrix_local.to_quaternion().inverted() @ Vector(drop)
    for name, t in turns.items():
        s.turn_bone(pb[name], *t)
    s.turn_bone(pb['Kjeve'], jaw)
    s.turn_bone(pb['Hår'], 2 * sin(sway), 0, 2 * sin(sway + 1))
    bpy.context.view_layer.update()
    for name, m in SIDES:
        if not hands_ or name not in hands_:
            continue
        target, fwd, palm, curl, pull = hands_[name]
        hand = s.place_hand(rig, name, target, pull)
        bpy.context.view_layer.update()
        fwd = norm(fwd)
        palm = norm(np.asarray(palm, float) - fwd * (np.asarray(palm, float) @ fwd))
        turn = Matrix((np.stack([fwd, palm, np.cross(fwd, palm)], 1) @ hand_rest(m).T).tolist()).to_quaternion()
        hand.matrix = Matrix.LocRotScale(hand.matrix.to_translation(), turn @ hand.bone.matrix_local.to_quaternion(), None)
        axis = Vector(np.cross(FWD * (m, 1, 1), PALM * (m, 1, 1)).tolist())
        for i in range(4):
            for j in (0, 1):
                rest_turn(pb[f'Finger{i}.{name}.{j}'], Quaternion(axis, radians(curl[i][j])))
    for b in pb:
        b.keyframe_insert('rotation_quaternion', frame=frame)
        if b.name == 'Rot':
            b.keyframe_insert('location', frame=frame)


def clip(rig, name):
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act


def blend(a, b, t):
    mixed = lambda p, q: tuple(np.asarray(p, float) * (1 - t) + np.asarray(q, float) * t)
    return mixed(a[0], b[0]), mixed(a[1], b[1]), mixed(a[2], b[2]), [mixed(x, y) for x, y in zip(a[3], b[3])], mixed(a[4], b[4])


FIST, OPEN, LOOSE = [(78, 92), (80, 95), (82, 95), (30, 40)], [(4, 8), (6, 10), (10, 14), (4, 6)], [(16, 24), (22, 30), (28, 34), (10, 14)]
POINT = [(2, 4), (76, 95), (80, 95), (-8, 0)]


def rest_hand(m, tap=0, z=0):
    if m > 0:   # på hofta, med jakka dyttet bakover
        return (0.300, -0.020, 1.085 + z), (-0.45, -0.55, -0.70), (-0.80, 0.55, 0.05), [(30, 40), (34, 44), (38, 48), (-10, 5)], (0, 0.75, 0.1)
    return (-0.400, -0.235, 1.150 + z), (0.15, -0.88, 0.10 + 0.002 * tap), (0.35, 0.10, 0.90), [(14 + tap, 22), (24, 34), (34, 44), (6, 10)], (0, 0.6, -0.6)


SWAG = {'Lår.L': (0, -7, 0), 'Lår.R': (0, 4, 0), 'Legg.L': (0, 3, 0), 'Fot.L': (0, 4, 14)}


def standing(rig):
    """Vekta på det ene beinet, hånda på hofta, og den andre teller penger i lufta."""
    clip(rig, 'Stå')
    for j in range(17):
        w = 2 * pi * j / 16
        pose(rig, j * 7, {**SWAG, 'Bryst': (-2 + 1.2 * sin(w), 2.5, 2 * sin(w)), 'Hals': (3, -2, -2 * sin(w)), 'Hode': (2 + 2 * sin(2 * w), 5 + 3 * sin(w), 9 * sin(w - 0.6))},
             {n: rest_hand(m, 11 * max(0, sin(4 * w)), 0.006 * sin(w)) for n, m in SIDES}, 2 + 2 * sin(w), w)


def framing(rig):
    """Lager et bilde av fingrene, og ser på deg gjennom det."""
    clip(rig, 'Ramme')
    for frame, up, wide in ((0, 0, 0), (9, 0.5, 0.08), (17, 1, 0.05), (28, 1, 0.0), (42, 1, 0.012), (60, 1, -0.012), (78, 1, 0.0), (90, 1, 0.04)):
        look = lambda m: ((m * (0.255 + wide), -0.42, 2.150 + m * 0.125), (-m, -0.05, 0), (0, -m * 0.0 + 1, 0.0), [(0, 0), (80, 95), (84, 98), (-30, -12)], (0, 0.2, -0.6))
        def frame_of(m):
            at, fwd, _, curl, pull = look(m)
            return at, fwd, (0, -m, 0), curl, pull
        pose(rig, frame, {**SWAG, 'Bryst': (4 * up, 0, 0), 'Hals': (4, 0, 0), 'Hode': (-2, 8 * sin(frame / 18) * up, 0)}, {n: blend(rest_hand(m), frame_of(m), smooth(0, 1, up)) for n, m in SIDES}, 3, frame / 15)


def clapping(rig):
    """Klapper sakte, med hodet litt på skakke."""
    clip(rig, 'Klapp')
    for j in range(9):
        hit = j % 2
        def h(m):
            if m > 0:
                return (0.115, -0.330, 1.400), (-0.22, -0.62, 0.75), (-1, 0.0, -0.1), [(8, 8), (8, 8), (12, 12), (0, 0)], (0, -0.2, -1.3)
            return (-0.050 - 0.17 * (1 - hit), -0.355, 1.425 + 0.05 * (1 - hit)), (0.12, -0.62, 0.77), (1, 0, -0.1), [(8, 8), (8, 8), (10, 10), (0, 0)], (0, -0.2, -1.3)
        pose(rig, j * 10, {**SWAG, 'Hals': (3, 0, 0), 'Hode': (3 + 3 * hit, 9, 0)}, {n: h(m) for n, m in SIDES}, 4, j * pi / 4)


def pointing(rig):
    """Lener seg fram og peker på deg med begge hender. Du er stjernen."""
    clip(rig, 'Pek')
    for frame, b, kick in ((0, 0, 0), (7, -0.12, 0), (14, 1.06, 0), (19, 1, 1), (24, 1, 0), (46, 1, 0), (51, 1, 0.7), (56, 1, 0), (84, 1, 0)):
        t = float(np.clip(b, 0, 1))
        aim_ = lambda m: ((m * 0.235, -0.60 - 0.03 * b, 1.60 + 0.05 * kick - (0.08 if m > 0 else 0)), (-m * 0.12, -1, 0.02 + 0.45 * kick), (-m, 0, -0.25), POINT, (0, 0.2, -0.8))
        pose(rig, frame, {**SWAG, 'Bryst': (15 * b, 0, 0), 'Hals': (-4 * b, 0, 0), 'Hode': (-9 * b, 9 * b, 0)}, {n: blend(rest_hand(m), aim_(m), t) for n, m in SIDES}, 14 * t, frame / 13)


def shouting(rig):
    """Holder to fingre på øreproppen og roper til noen andre, og slår ut med den andre armen."""
    clip(rig, 'Rop')
    for frame, b, fling, jaw in ((0, 0, 0, 0), (9, 1, 0, 0), (18, 1, 0.2, 6), (24, 1, 1, 30), (30, 1, 0.8, 12), (36, 1, 1.05, 33), (43, 1, 0.75, 14), (50, 1, 1, 30), (60, 1, 0.3, 4), (78, 0.95, 0.1, 0), (92, 0, 0, 0)):
        t = smooth(0, 1, b)
        def h(m):
            if m > 0:
                return blend(rest_hand(m), ((0.262, -0.105, 2.020), (-0.62, 0.42, 0.66), (-0.75, -0.2, -0.6), [(12, 20), (16, 24), (70, 85), (25, 20)], (0, -0.4, -0.7)), t)
            return blend(rest_hand(m), ((-0.560, -0.420, 1.560 + 0.10 * fling), (-0.45, -0.75, 0.45), (0.25, -0.35, 0.80), OPEN, (0, 0.4, -0.7)), min(1, t * fling))
        pose(rig, frame, {**SWAG, 'Bryst': (7 * fling * t, 0, -10 * t), 'Hals': (3, 0, 0), 'Hode': (-5 * fling + 4, -7 * t, -26 * t + 6 * fling)}, {n: h(m) for n, m in SIDES}, jaw, frame / 10)


SEAT = -0.36
CHAIR = {'Lår.L': (-84, -9, 0), 'Lår.R': (-84, 9, 0), 'Legg.L': (84, 0, 0), 'Legg.R': (84, 0, 0)}


def sitting(rig):
    """Sitter i stolen med armene på lenene. Den venstre trommer, løfter to fingre som et tegn til noen, og legger seg igjen."""
    clip(rig, 'Sitt')
    top = 0.958                  # der håndleddet ligger på lenet. Albuen hviler på det hele tiden
    rest_ = (0, -0.81, -1.47)
    def left(lift, tap):
        down = (0.475, -0.400, top), (-0.03, -1, -0.16), (0, -0.16, -1), [(14 + 16 * max(0, sin(tap)), 26), (16 + 16 * max(0, sin(tap - 0.9)), 28), (18 + 16 * max(0, sin(tap - 1.8)), 30), (8, 10)], rest_
        up = (0.480, -0.240, top + 0.335), (0.05, -0.30, 0.95), (-0.45, -0.80, -0.30), [(0, 3), (3, 5), (78, 95), (46, 55)], rest_
        return blend(down, up, smooth(0, 1, lift))
    right = (-0.475, -0.400, top), (0.03, -1, -0.16), (0, -0.16, -1), LOOSE, rest_
    for frame, lift, tap in [(k * 3, 0, k * 3 / 24 * 2 * pi) for k in range(17)] + [(56, 0.05, 0), (64, 1.0, 0), (70, 0.97, 0), (92, 1.0, 0), (97, 0.86, 0), (102, 1.0, 0), (112, 0.4, 0), (120, 0, 0), (140, 0, 0)]:
        pose(rig, frame, {**CHAIR, 'Bryst': (-7, 0, 0), 'Hode': (5, 0, 4 * sin(frame / 20))}, {'L': left(lift, tap), 'R': right}, 0, frame / 22, (0, 0.10, SEAT))


HELP = """Dette er Produsenten. Den er rundt 2,4 meter høy, og ser mot -Y.

Bevegelsene heter Stå, Ramme (lager et bilde av fingrene), Klapp, Pek (peker på deg med begge hender), Rop (roper i øreproppen) og Sitt (i stolen).
Lykt er det røde lyset på øreproppen, det samme som blinker ved gongen.
Ikke gi nytt navn til knokler, deler eller bevegelser.
"""


def part(name, shape, low, high, step, triangles, weights, skin, size, rough, keep=None):
    pts, faces = f.surface(shape, low, high, step)
    if keep:
        faces = faces[keep(pts[faces].mean(1))]
        used, back = np.unique(faces, return_inverse=True)
        pts, faces = pts[used], back.reshape(faces.shape)
    mesh = f.make_mesh(name, pts, faces, triangles)
    mesh.data.materials.append(f.material(name + 'hud', image=f.picture(name + 'hud', f.paint(mesh, size, shape, skin)), rough=rough))
    return mesh, weights(f.points_of(mesh.data))


def make():
    s.clean()
    rig = s.rig_of(bones())
    k = 1.6 if QUICK else 1
    size = 1024 if QUICK else 2048
    for args in (('Hode', head, (-0.26, -0.24, 1.62), (0.26, 0.42, 2.47), 0.0056 * k, 6200, head_weights, head_skin, size, 0.3, lambda c: c[:, 2] > 1.715),
                 ('Hender', hands, (-0.66, -0.36, 0.44), (0.66, 0.12, 1.02), 0.0042 * k, 3000, hand_weights, hand_skin, 1024, 0.3, None),
                 ('Dress', dress, (-0.62, -0.26, -0.01), (0.62, 0.27, 1.90), 0.0070 * k, 6200, dress_weights, dress_cloth, size, 0.75, None)):
        mesh, w = part(*args)
        f.bind(mesh, rig, w)
    pts, faces, jaw = teeth()
    mesh = plain('Tenner', pts, faces, np.full((len(pts), 2), 0.5))
    mesh.data.materials.append(f.material('Tann', image=f.picture('Tann', np.tile(vec(0.88, 0.87, 0.82), (8, 8, 1))), rough=0.2))
    f.bind(mesh, rig, {'Hode': (~jaw).astype(float), 'Kjeve': jaw.astype(float)})
    pts, faces = [], []
    for x, y, z, r in EYES + SMALL:
        a, b = sphere((x, y, z), r, *((10, 16) if r > 0.02 else (6, 10)))
        faces += [tuple(i + len(pts) for i in q) for q in b]
        pts += a
    mesh = plain('Øyne', pts, faces)
    mesh.data.materials.append(f.material('Øye', (0.95, 0.5, 0.1), glow=0.6))
    f.bind(mesh, rig, {'Hode': np.ones(len(pts))})
    for name, bits in trimmings().items():
        pts, faces, w = [], [], {}
        total = sum(len(b[0]) for b in bits)
        for a, b, bone in bits:
            w.setdefault(bone, np.zeros(total))[len(pts):len(pts) + len(a)] = 1
            faces += [tuple(i + len(pts) for i in q) for q in b]
            pts += [tuple(map(float, x)) for x in a]
        mesh = plain(name, pts, faces, np.full((len(pts), 2), 0.5))
        rgb = vec(0.74, 0.55, 0.20) if name == 'Gull' else vec(0.020, 0.018, 0.024)
        mesh.data.materials.append(f.material(name, image=f.picture(name, np.tile(rgb, (8, 8, 1))), rough=0.2))
        f.bind(mesh, rig, w)
    pts, faces = sphere((0.168, 0.002, 2.140), 0.0095, 6, 10)
    mesh = plain('Lykt', pts, faces)
    mesh.data.materials.append(f.material('Lykt', (1.0, 0.03, 0.02), glow=1))
    f.bind(mesh, rig, {'Hode': np.ones(len(pts))})
    for move in (standing, framing, clapping, pointing, shouting, sitting):
        move(rig)
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    make()
