"""Bygger den muterte apen etter tegningen til Martin.

Den prøver å være som de vanlige apene: runde ører, lys mage, krøllet hale og ett snilt øye. Men pelsen er råtten, det andre
øyet er svart med et arr rett gjennom, den ene armen er mye tykkere enn den andre, og føttene er revet opp.
Munnen er en sikksakk. Når den åpner seg, er sikksakken kantene på to kjever. Den går på bein, og har ingen friske sår.
Kjør: python lag_mutant.py <mutant.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
rng = np.random.default_rng(8)

# Den venstre armen er tykk og hoven, den høyre tynn og for lang.
ARMS = {'L': [(0.250, 0.01, 1.270), (0.500, 0.05, 0.985), (0.585, -0.05, 0.690)],
        'R': [(-0.225, 0.01, 1.265), (-0.430, 0.05, 0.930), (-0.530, -0.03, 0.560)]}
THICK = {'L': (0.150, 0.118, 0.098), 'R': (0.082, 0.046, 0.034)}
LEGS = {side: [(m * 0.135, 0.0, 0.760), (m * 0.165, -0.035, 0.420), (m * 0.165, 0.015, 0.095)] for side, m in s.SIDES}
TAIL = [(0.02, 0.20, 0.72), (0.12, 0.36, 0.64), (0.27, 0.44, 0.76), (0.36, 0.46, 0.93), (0.27, 0.46, 1.06)]
CURL = [TAIL[-1], (0.17, 0.46, 1.02), (0.17, 0.46, 0.93), (0.24, 0.46, 0.90)]
HEAD = (0, -0.01, 1.620)
EYES = {'L': (0.098, 1.665), 'R': (-0.100, 1.668)}
HINGE = (0, 0.035, 1.560)
RAGGED = 'R'   # foten som er verst


def fingers(side):
    m = 1 if side == 'L' else -1
    x, y, z = ARMS[side][2]
    fat = side == 'L'
    out = []
    for dy, long, out_ in ((-0.052, 0.90, -0.026), (-0.018, 1.0, -0.008), (0.018, 0.96, 0.010), (0.050, 0.80, 0.026)):
        k = 1.25 if fat else 0.62
        size = (0.155 if fat else 0.225) * long
        a = (x + m * 0.012, y + dy * k, z - (0.090 if fat else 0.055))
        out.append([a, (a[0] + m * 0.030, a[1] + out_ * 0.6, a[2] - size * 0.42), (a[0] + m * 0.020, a[1] + out_, a[2] - size * 0.78), (a[0] - m * 0.012, a[1] + out_ * 1.1, a[2] - size * 1.18)])
    k = 1.0 if fat else 0.6
    out.append([(x - m * 0.030 * k, y - 0.050 * k, z - 0.030), (x - m * 0.062 * k, y - 0.095 * k, z - 0.080), (x - m * 0.060 * k, y - 0.115 * k, z - 0.125), (x - m * 0.045 * k, y - 0.118 * k, z - 0.165)])
    return out


def claws(p):
    d = np.full(len(p), 9, np.float32)
    for side in 'LR':
        r = 0.017 if side == 'L' else 0.0105
        for line in fingers(side):
            d = np.minimum(d, tube(p, [line[2], line[3]], (r, 0.0015)))
    return d


def hand(p, side):
    fat = side == 'L'
    m = 1 if fat else -1
    x, y, z = ARMS[side][2]
    d = ball(p, (x + m * 0.012, y, z - 0.055), (0.066, 0.092, 0.080) if fat else (0.026, 0.044, 0.056))
    r = (0.036, 0.034, 0.026) if fat else (0.0155, 0.0130, 0.0105)
    for line in fingers(side):
        d = join(d, tube(p, line[:3], r), 0.018 if fat else 0.008)
        d = join(d, ball(p, line[1], (r[0] * 1.08,) * 3), 0.006)
    return d


def arm(p, side):
    d = tube(p, ARMS[side], THICK[side])
    a, b, c = (np.array(q) for q in ARMS[side])
    if side == 'L':   # hevelser som ikke skulle vært der
        for q, r in ((a * 0.7 + b * 0.3 + (0.03, 0, 0.055), 0.115), (a * 0.2 + b * 0.8 + (0.05, 0.05, 0.02), 0.090), (b * 0.45 + c * 0.55 + (0.045, 0.02, 0.0), 0.098), (b * 0.6 + c * 0.4 + (-0.04, -0.05, 0.0), 0.070)):
            d = join(d, ball(p, q, (r, r, r * 1.1)), 0.05)
    else:             # albuen stikker ut
        d = join(d, ball(p, b + (-0.012, 0.030, 0.0), (0.040, 0.042, 0.046)), 0.02)
    return join(d, hand(p, side), 0.03)


def toes(side):
    m = 1 if side == 'L' else -1
    x, y, _ = LEGS[side][2]
    return [[(x + m * dx, y - 0.120, 0.036), (x + m * dx * 1.35, y - 0.120 - 0.050 * long, 0.040), (x + m * dx * 1.5, y - 0.120 - 0.100 * long, 0.018)] for dx, long in ((-0.058, 0.95), (-0.020, 1.05), (0.020, 1.0), (0.058, 0.8))]


def leg(p, side):
    x, y, _ = LEGS[side][2]
    d = tube(p, LEGS[side], (0.150, 0.118, 0.098))
    d = join(d, ball(p, (x, y - 0.045, 0.062), (0.092, 0.140, 0.066)), 0.05)
    if side == RAGGED:   # pelsen er slitt av foran, og tåbeina stikker ut
        d = cut(d, ball(p, (x, y - 0.185, 0.030), (0.110, 0.085, 0.072)) + 0.030 * (noise(p, (60, 60, 9), 2) - 0.5), 0.012)
        for line in toes(side):
            d = np.minimum(d, tube(p, [(line[0][0], y - 0.05, 0.045), *line], (0.013, 0.0115, 0.010, 0.0065)))
            d = np.minimum(d, ball(p, line[1], (0.0145, 0.0145, 0.0135)))
    else:
        for line in toes(side):
            d = join(d, tube(p, line, (0.032, 0.028, 0.014)), 0.014)
    return d


def bones_(p):
    """Beinet som synes i den revne foten."""
    d = np.full(len(p), 9, np.float32)
    x, y, _ = LEGS[RAGGED][2]
    for line in toes(RAGGED):
        d = np.minimum(d, tube(p, [(line[0][0], y - 0.05, 0.045), *line], (0.013, 0.0115, 0.010, 0.0065)))
        d = np.minimum(d, ball(p, line[1], (0.0145, 0.0145, 0.0135)))
    return np.minimum(d, ribs(p))


HOLE = (-0.225, -0.115, 1.030)   # et hull i siden, der ribbeina synes


def ribs(p):
    d = np.full(len(p), 9, np.float32)
    for k in range(4):
        z = 0.955 + 0.050 * k
        d = np.minimum(d, tube(p, [(-0.250, 0.02, z + 0.022), (-0.228, -0.085, z + 0.008), (-0.170, -0.160, z - 0.008), (-0.080, -0.190, z - 0.022)], (0.0125, 0.0120, 0.0115, 0.0100)))
    return d


def hole(p):
    q = (p - vec(*HOLE)) / vec(0.120, 0.120, 0.105)
    return np.linalg.norm(q, axis=1) + 0.55 * (noise(p, 16, 3) - 0.5)


def tail(p):
    return tube(p, TAIL + CURL[1:], (0.052, 0.050, 0.046, 0.042, 0.038, 0.034, 0.030, 0.022))


def trunk(p):
    """Pæreformet mage, og skuldre som er skjeve fordi den ene armen er så tung."""
    d = tube(p * vec(1, 1.10, 1), [(0, 0.0, 0.800), (0, -0.005, 1.000), (0.012, 0.01, 1.235)], (0.232, 0.224, 0.166))
    d = join(d, tube(p, [(0.235, 0.015, 1.270), (-0.200, 0.015, 1.250)], (0.140, 0.088)), 0.07)
    return join(d, tube(p, [(0.005, 0.015, 1.27), (0, 0.010, 1.46)], (0.125, 0.118)), 0.06)


def raw_body(p):
    d = join(trunk(p), tail(p), 0.05)
    for side in 'LR':
        d = join(d, arm(p, side), 0.05)
        d = join(d, leg(p, side), 0.05)
    return d


def bald(p):
    """1 der pelsen er borte og den døde huden synes."""
    a = 0.60 * noise(p + 3, 5.5, 3) + 0.40 * noise(p + 17, 17, 3)
    b = smooth(0.555, 0.600, a + 0.05 * smooth(0.25, 0.05, p[:, 2]))
    for side in 'LR':
        x, y, z = ARMS[side][2]
        edge = z + (0.04 if side == 'L' else 0.10) + 0.09 * (noise(p, 24, 3) - 0.5)
        b = np.maximum(b, smooth(edge + 0.015, edge - 0.015, p[:, 2]) * (np.abs(p[:, 0] - x) < 0.16) * (np.abs(p[:, 0]) > 0.38))
        x, y, _ = LEGS[side][2]
        b = np.maximum(b, smooth(0.10, 0.06, p[:, 2] + 0.5 * (p[:, 1] - y + 0.05) + 0.06 * (noise(p, 24, 3) - 0.5)))
    return b


def clumps(p):
    """Pelsen henger i klumper."""
    return 0.65 * noise(p, (30, 30, 9), 2) + 0.35 * noise(p + 9, (75, 75, 20), 2)


def scars(p):
    """Strekene på tegningen: lange rifter i pelsen. Svarer med avstanden til den nærmeste."""
    d = np.full(len(p), 9, np.float32)
    for a, b in (((0.05, -0.19, 1.30), (0.17, -0.17, 1.27)), ((-0.17, 0.17, 1.18), (0.02, 0.21, 1.05)), ((0.10, 0.20, 1.25), (0.05, 0.215, 1.12)), ((0.66, -0.06, 0.92), (0.58, -0.13, 0.80)), ((0.60, -0.10, 1.03), (0.52, -0.12, 0.95)),
                 ((-0.15, -0.16, 0.62), (-0.20, -0.14, 0.45)), ((-0.11, -0.16, 0.58), (-0.15, -0.15, 0.44)), ((0.20, -0.14, 0.55), (0.15, -0.16, 0.40)), ((0.09, 0.15, 0.64), (0.19, 0.14, 0.52)), ((-0.08, 0.14, 0.50), (-0.20, 0.13, 0.36)),
                 ((0.33, 0.17, 1.30), (0.46, 0.15, 1.18)), ((0.17, -0.20, 0.86), (0.24, -0.15, 0.80))):
        d = np.minimum(d, tube(p, [a, b], (0.0, 0.0)))
    return d + 0.012 * (noise(p, 30, 2) - 0.5)


def shape(p):
    d = raw_body(p)
    b = bald(p)
    d = d - 0.030 * (clumps(p) - 0.42) * (1 - b) + 0.004 * b
    d = d + 0.006 * (np.abs(noise(p, (22, 22, 60), 3) - 0.5) - 0.12) * b
    d = d + 0.016 * smooth(0.022, 0.0, scars(p))
    h = hole(p)
    d = cut(d, (h - 1.0) * 0.105, 0.012)
    d = np.minimum(d, np.maximum(ribs(p), (h - 1.25) * 0.10))
    d = np.minimum(d, trunk(p) + 0.075)   # mørket innenfor
    d = np.minimum(d, claws(p))
    return np.maximum(d, -p[:, 2] + 0.002)


# --- Hodet ---

def zig(x):
    """Sikksakkmunnen: fem tagger ned og fire opp, og vikene går opp i kinnene."""
    w = (x / 0.050 + 0.25) % 1
    return 1.525 + 0.044 * (np.abs(w - 0.5) * 2 - 0.5) + 2.1 * x * x


MOUTH = 0.182   # halve bredden på munnen


def smooth_head(p):
    d = ball(p, HEAD, (0.262, 0.232, 0.236))
    for m in (-1, 1):
        d = join(d, ball(p, (m * 0.110, -0.085, 1.545), (0.120, 0.125, 0.105)), 0.06)
        d = join(d, ball(p, (m * 0.255, 0.025, 1.815 + 0.012 * m), (0.098, 0.040, 0.104)), 0.025)
    return join(d, ball(p, (0, -0.205, 1.560), (0.092, 0.085, 0.062)), 0.05)


def in_ear(p, m):
    return np.hypot((p[:, 0] - m * 0.262) / 0.066, (p[:, 2] - 1.818 - 0.012 * m) / 0.071)


def socket(p, side):
    x, z = EYES[side]
    return np.linalg.norm((p - vec(x, -0.225, z)) / vec(0.062, 0.075, 0.068), axis=1)


def scar(p):
    """Arret går rett gjennom det svarte øyet."""
    return tube(p, [(-0.045, -0.23, 1.795), (-0.085, -0.25, 1.710), (-0.112, -0.25, 1.630), (-0.150, -0.23, 1.560)], (0.0, 0.0, 0.0, 0.0)) + 0.006 * (noise(p, 40, 2) - 0.5)


def cave(p):
    """Rommet inne i munnen."""
    return ball(p, (0, -0.075, 1.522), (0.150, 0.150, 0.066))


def head_bald(p):
    return smooth(0.585, 0.625, 0.60 * noise(p + 41, 6.5, 3) + 0.40 * noise(p + 19, 19, 3))


def face(p):
    """Det lyse ansiktet, som på vennene: en bue over hvert øye og hele snuten."""
    x = np.abs(p[:, 0])
    eye = np.hypot((x - 0.092) / 0.108, (p[:, 2] - 1.668) / 0.112)
    low = np.hypot(x / 0.205, (p[:, 2] - 1.545) / 0.098)
    return smooth(1.05, 0.96, np.minimum(eye, low) + 0.20 * (noise(p, (50, 50, 24), 3) - 0.5)) * (p[:, 1] < -0.06)


def head_shape(p):
    x, y, z = p.T
    d = smooth_head(p)
    for m in (-1, 1):
        d = cut(d, ball(p, (m * 0.262, -0.030, 1.816 + 0.012 * m), (0.066, 0.040, 0.071)), 0.012)
    d = cut(d, ball(p, (-0.330, 0.02, 1.86), (0.036, 0.09, 0.030)) + 0.02 * (noise(p, 40, 2) - 0.5), 0.004)   # en bit av øret er borte
    fa = face(p)
    d = d - 0.026 * (clumps(p) - 0.42) * (1 - fa) * (1 - head_bald(p))
    d = d + 0.004 * (np.abs(noise(p, (26, 26, 60), 3) - 0.5) - 0.12) * fa
    # Øyelokk rundt det snille øyet, og en dyp hule på den andre siden.
    x0, z0 = EYES['L']
    d = join(d, ball(p, (x0, -0.190, z0), (0.074, 0.052, 0.080)), 0.02)
    d = cut(d, ball(p, (x0, -0.232, z0), (0.057, 0.034, 0.062)), 0.004)
    x1, z1 = EYES['R']
    d = cut(d, ball(p, (x1, -0.225, z1), (0.066, 0.060, 0.072)) + 0.010 * (noise(p, 32, 2) - 0.5), 0.014)
    d = np.minimum(d, ball(p, (x1, -0.176, z1), (0.047,) * 3))
    s_ = scar(p)
    d = d + 0.010 * smooth(0.008, 0.0, s_) * (socket(p, 'R') > 0.9) - 0.005 * np.exp(-((s_ - 0.013) / 0.006) ** 2) * (y < 0)
    d = join(d, ball(p, (0, -0.292, 1.598), (0.034, 0.022, 0.022)), 0.008)   # nesen
    # Munnen: et hulrom, og en sikksakksprekk ut til kinnene.
    d = cut(d, cave(p), 0.01)
    wide = MOUTH - np.abs(x)
    slit = np.maximum(np.abs(z - zig(x)) - 0.0055, np.maximum(-wide, y + 0.02))
    d = np.maximum(d, -slit)
    return d


# --- Farger ---

def dead(p):
    """Død hud: grå og grønnlig, med lilla skjolder og mørke årer."""
    c = f.mix(vec(0.36, 0.36, 0.30), vec(0.56, 0.53, 0.45), noise(p + 1, 13, 3))
    c = f.mix(c, vec(0.27, 0.31, 0.20), 0.70 * smooth(0.48, 0.68, noise(p + 23, 8, 3)))
    c = f.mix(c, vec(0.30, 0.21, 0.29), 0.60 * smooth(0.52, 0.70, noise(p + 37, 10, 3)))
    c = f.mix(c, vec(0.13, 0.10, 0.13), 0.55 * smooth(0.030, 0.004, np.abs(noise(p + 2, (13, 13, 9), 3) - 0.5)))
    return f.mix(c, vec(0.10, 0.085, 0.06), 0.7 * smooth(0.66, 0.78, noise(p + 5, 30, 3)))


def fur(p):
    """Den samme blå pelsen som apen, men falmet, fettete og full av skitt."""
    k = clumps(p)
    c = f.mix(vec(0.085, 0.135, 0.205), vec(0.245, 0.385, 0.520), smooth(0.25, 0.75, k))
    c = f.mix(c, vec(0.36, 0.40, 0.37), 0.55 * smooth(0.50, 0.75, noise(p + 13, 6, 3)))         # grå og blek
    c = f.mix(c, vec(0.145, 0.150, 0.075), 0.75 * smooth(0.52, 0.72, noise(p + 29, 7, 3)))      # mugg
    c = f.mix(c, vec(0.075, 0.055, 0.040), 0.75 * smooth(0.55, 0.30, p[:, 2] + 0.3 * (noise(p, 12, 3) - 0.5)) * smooth(0.35, 0.6, noise(p + 4, 15, 3)))
    hairs = noise(p, (190, 190, 26), 2)
    return c * (0.70 + 0.60 * hairs)[:, None]


BONE = lambda p: f.mix(vec(0.40, 0.34, 0.22), vec(0.66, 0.60, 0.45), noise(p, (50, 50, 20), 3))


def belly(p):
    d = np.hypot(p[:, 0] / 0.170, (p[:, 2] - 0.985) / 0.232)
    return smooth(1.05, 0.94, d + 0.16 * (noise(p, (40, 40, 14), 2) - 0.5)) * (p[:, 1] < -0.05) * (np.abs(p[:, 0]) < 0.3)


def colour(p, n, open_):
    b = bald(p)
    c = fur(p)
    pale = f.mix(vec(0.40, 0.37, 0.30), vec(0.68, 0.64, 0.54), clumps(p)) * (0.75 + 0.5 * noise(p, (170, 170, 30), 2))[:, None]
    pale = f.mix(pale, vec(0.23, 0.21, 0.11), 0.75 * smooth(0.48, 0.66, noise(p + 8, 9, 3)))
    c = f.mix(c, pale, belly(p))
    rim = np.exp(-((b - 0.35) / 0.28) ** 2)
    c = f.mix(c, dead(p), smooth(0.35, 0.75, b))
    c = f.mix(c, vec(0.055, 0.040, 0.035), 0.75 * rim * (b > 0.01))
    sc = scars(p)
    c = f.mix(c, vec(0.20, 0.12, 0.12), 0.85 * smooth(0.026, 0.010, sc))
    c = f.mix(c, vec(0.035, 0.020, 0.022), smooth(0.011, 0.003, sc))
    h = hole(p)
    c = f.mix(c, vec(0.060, 0.035, 0.035), smooth(1.22, 1.02, h))
    c = f.mix(c, BONE(p), smooth(0.004, 0.0015, bones_(p)) * np.where(p[:, 2] > 0.5, smooth(1.35, 1.15, h), 1))
    c = f.mix(c, vec(0.045, 0.038, 0.030), smooth(0.004, 0.0, claws(p)))
    c = f.mix(c, vec(0.030, 0.011, 0.014), smooth(1.385, 1.415, p[:, 2]))   # halsen synes innerst i munnen
    return c * (open_ ** 1.05 * (0.80 + 0.20 * n[:, 2]))[:, None]


def head_colour(p, n, open_):
    x, y, z = p.T
    front = y < -0.05
    c = f.mix(fur(p), dead(p), smooth(0.3, 0.8, head_bald(p)))
    skin = f.mix(vec(0.52, 0.45, 0.35), vec(0.72, 0.63, 0.50), noise(p, 15, 3))      # ligner huden til vennene, men blek
    skin = f.mix(skin, dead(p), 0.25 + 0.65 * smooth(0.44, 0.62, noise(p + 6, 8, 3)))
    c = f.mix(c, skin, face(p))
    for m in (-1, 1):
        c = f.mix(c, vec(0.40, 0.27, 0.25) * (0.7 + 0.6 * noise(p, 30, 2))[:, None], smooth(1.10, 0.85, in_ear(p, m)) * (y < 0.03))
    # Mørke ringer rundt øynene. Den svarte hulen har noe tørt som har rent ned.
    x0, z0 = EYES['L']
    dl = np.hypot((x - x0) / 0.060, (z - z0) / 0.065)
    c = f.mix(c, vec(0.20, 0.12, 0.14), 0.75 * smooth(1.70, 1.0, dl) * front)
    so = socket(p, 'R')
    c = f.mix(c, vec(0.10, 0.055, 0.060), 0.9 * smooth(1.75, 1.15, so + 0.3 * (noise(p, 26, 3) - 0.5)) * front)
    c = f.mix(c, vec(0.008, 0.006, 0.008), smooth(1.12, 0.98, so) * front)
    x1, z1 = EYES['R']
    run = np.abs(x - x1 - 0.006 * np.sin(z * 60)) - 0.004
    for dx, low in ((0.0, 1.52), (0.024, 1.575), (-0.020, 1.555)):
        run = np.abs(x - x1 - dx - 0.005 * np.sin(z * 60 + dx * 90))
        c = f.mix(c, vec(0.030, 0.022, 0.022), 0.85 * smooth(0.009, 0.003, run) * smooth(low - 0.02, low + 0.03, z) * (z < z1 - 0.03) * front)
    sc = scar(p)
    c = f.mix(c, vec(0.46, 0.33, 0.31), 0.7 * smooth(0.024, 0.010, sc) * front * (so > 1.05))
    c = f.mix(c, vec(0.050, 0.022, 0.026), smooth(0.009, 0.003, sc) * front * (so > 1.0))
    along = f.along(p, [(-0.045, -0.23, 1.795), (-0.085, -0.25, 1.710), (-0.112, -0.25, 1.630), (-0.150, -0.23, 1.560)])
    c = f.mix(c, vec(0.03, 0.025, 0.025), 0.95 * (np.abs((along * 3) % 1 - 0.5) < 0.10) * smooth(0.026, 0.022, sc) * front * (so > 1.1))
    c = f.mix(c, vec(0.055, 0.035, 0.040), smooth(0.004, 0.0, ball(p, (0, -0.292, 1.598), (0.034, 0.022, 0.022))))
    # Leppene er svarte langs sikksakken, og innsiden er mørk.
    lip = np.abs(z - zig(x)) + 9 * (np.abs(x) > MOUTH + 0.004)
    c = f.mix(c, vec(0.13, 0.065, 0.070), 0.85 * smooth(0.024, 0.010, lip) * (y < -0.02))
    c = f.mix(c, vec(0.028, 0.012, 0.014), smooth(0.011, 0.007, lip) * (y < -0.02))
    inside = smooth(-0.022, -0.030, smooth_head(p)) * (np.abs(x) < 0.19) * (z < 1.62) * (z > 1.42) * (y < 0.12)
    throat = f.mix(vec(0.24, 0.075, 0.085), vec(0.035, 0.012, 0.016), smooth(-0.16, 0.0, y))
    c = f.mix(c, throat * (0.6 + 0.8 * noise(p, 40, 2))[:, None], inside)
    return c * (open_ ** 0.95 * (0.86 + 0.14 * n[:, 2]))[:, None]


# --- Hvilke knokler som styrer hva ---

def weights(p):
    x, y, z = p.T
    out, used = {}, np.zeros(len(p), np.float32)
    core = trunk(p)
    arms = {side: arm(p, side) for side in 'LR'}
    legs = {side: leg(p, side) for side in 'LR'}
    ta = tail(p)
    for side in 'LR':
        w = smooth(-0.07, 0.07, np.minimum(core, ta) - arms[side]) * ((x > 0) == (side == 'L')) * smooth(0.02, 0.10, np.minimum(legs['L'], legs['R']) - arms[side] + 0.06)
        t = f.along(p, ARMS[side])
        t = np.where(claws(p) < 0.01, 2, t)
        low, last = smooth(0.75, 1.25, t), smooth(1.84, 2.0, t)
        out[f'Overarm.{side}'], out[f'Underarm.{side}'], out[f'Hånd.{side}'] = w * (1 - low), w * low * (1 - last), w * last
        used += w
    for side in 'LR':
        w = smooth(0.80, 0.62, z + 0.35 * np.abs(np.abs(x) - 0.14)) * ((x > 0) == (side == 'L')) * (1 - np.clip(used, 0, 1)) * smooth(-0.03, 0.03, ta - legs[side])
        t = f.along(p, LEGS[side])
        t = np.where(z < 0.075, 2, t)
        low, last = smooth(0.70, 1.30, t), smooth(1.80, 2.0, t)
        out[f'Lår.{side}'], out[f'Legg.{side}'], out[f'Fot.{side}'] = w * (1 - low), w * low * (1 - last), w * last
        used += w
    w = smooth(-0.04, 0.04, core - ta) * (1 - np.clip(used, 0, 1)) * (y > 0.1)
    t = f.along(p, TAIL + CURL[1:])
    for i in range(4):
        up = smooth(i - 0.3, i + 0.3, t) if i else 1
        down = 1 - smooth(i + 0.7, i + 1.3, t) if i < 3 else 1
        out[f'Hale{i + 1}'] = w * up * down
    rest = 1 - np.clip(used + w, 0, 1)
    head, chest, back = smooth(1.36, 1.46, z), smooth(1.00, 1.18, z), smooth(0.78, 0.94, z)
    out['Hode'] = rest * head
    out['Bryst'] = rest * chest * (1 - head)
    out['Rygg'] = rest * back * (1 - chest)
    out['Hofte'] = rest * (1 - back)
    return out


def head_weights(p):
    """Alt under sikksakken hører til kjeven. Lenger bak går det mykt over."""
    x, y, z = p.T
    under = (z < zig(x)).astype(np.float32)
    front = smooth(0.030, -0.030, y) * smooth(MOUTH + 0.075, MOUTH - 0.005, np.abs(x))
    jaw = under * np.where(np.abs(x) < MOUTH, smooth(0.045, -0.015, y), front) * smooth(1.385, 1.42, z + 0.25 * np.maximum(0, -y - 0.02))
    return {'Hode': 1 - jaw, 'Kjeve': jaw}


# --- Løse deler ---

def hair(body, shape_, count, keep, longest):
    """Totter av pels som stikker ut, så kanten er lurvete. Hver er én trekant."""
    mesh = body.data
    mesh.calc_loop_triangles()
    p = f.points_of(mesh)
    tris = np.array([t.vertices[:] for t in mesh.loop_triangles])
    loops = np.array([t.loops[:] for t in mesh.loop_triangles])
    uv = np.array([d.uv[:] for d in mesh.uv_layers.active.data], np.float32)
    a, b, c = p[tris[:, 0]], p[tris[:, 1]], p[tris[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = rng.choice(len(tris), count, p=area / area.sum())
    w = rng.dirichlet((1, 1, 1), count).astype(np.float32)
    root = np.einsum('ij,ijk->ik', w, p[tris[pick]])
    spot = np.einsum('ij,ijk->ik', w, uv[loops[pick]])
    ok = keep(root)
    root, spot = root[ok], spot[ok]
    n = f.normals_of(shape_, root, 0.012)
    down = vec(0, 0, -1) - n * (n @ vec(0, 0, -1))[:, None]
    lean = n * 0.42 + down * 0.95 + 0.26 * rng.normal(size=n.shape)
    lean /= np.linalg.norm(lean, axis=1, keepdims=True)
    side = np.cross(lean, n)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    size = longest * rng.uniform(0.45, 1, (len(root), 1))
    root = root - n * 0.004
    points = np.stack([root - side * 0.0065, root + side * 0.0065, root + lean * size], 1).reshape(-1, 3).astype(np.float32)
    return points, np.arange(len(points)).reshape(-1, 3), np.repeat(spot, 3, 0), np.repeat(root, 3, 0).astype(np.float32), np.repeat(n, 3, 0)


def part(name, shape_, colour_, low, high, step, triangles, size, hairs, keep, longest, bones):
    points, faces = f.surface(shape_, low, high, step)
    # Løse biter inne i figuren er ikke til noen nytte.
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([faces[:, :2], faces[:, 1:]])
    _, label = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(points),) * 2), directed=False)
    big = np.bincount(label) > 400
    keep_ = big[label]
    faces = faces[keep_[faces[:, 0]]]
    new = np.cumsum(keep_) - 1
    points, faces = points[keep_], new[faces]
    body = f.make_mesh(name, points, faces, triangles)
    image = f.picture(f'Hud {name}', f.paint(body, size, shape_, colour_))
    body.data.materials.append(f.material(f'Hud {name}', image=image, rough=0.8))
    f.bind(body, rig, bones(f.points_of(body.data)))
    points, faces, spots, roots, normals = hair(body, shape_, hairs, keep, longest)
    mesh = bpy.data.meshes.new(f'{name} lugg')
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    mesh.uv_layers.new(name=body.data.uv_layers.active.name).data.foreach_set('uv', spots.ravel())
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(normals.tolist())
    mesh.materials.append(f.material(f'Lugg {name}', image=image, rough=0.9, two_sided=True))
    extra = bpy.data.objects.new(f'{name} lugg', mesh)
    bpy.context.scene.collection.objects.link(extra)
    f.bind(extra, rig, bones(roots))
    print(name, len(body.data.polygons), 'trekanter,', len(roots) // 3, 'totter')
    return body


def eye_picture(size=256):
    """Det snille øyet, med samme mørkeblå blikk som apen har. Kanten er blodskutt og gul."""
    at = (np.arange(size) + 0.5) / size * 2 - 1
    x, y = np.meshgrid(at, at)
    edge, turn = np.hypot(x, y), np.arctan2(y, x)
    out = np.ones((size, size, 3), np.float32) * vec(0.62, 0.57, 0.42)

    def lay(c, much):
        nonlocal out
        out = out + (np.asarray(c, np.float32) - out) * np.clip(much, 0, 1)[..., None]

    veins = np.abs(np.sin(turn * 9 + 3 * np.sin(edge * 7 + turn * 2)))
    lay((0.42, 0.13, 0.10), 0.8 * smooth(0.16, 0.0, veins) * smooth(0.60, 0.95, edge))
    lay((0.10, 0.07, 0.07), smooth(0.84, 1.0, edge))
    lay((0.03, 0.03, 0.09), smooth(0.67, 0.62, edge))
    threads = 0.5 + 0.25 * np.sin(turn * 37 + 3 * np.sin(turn * 5)) + 0.25 * np.sin(turn * 61 + 2)
    lay(vec(0.10, 0.20, 0.50) * (0.6 + 0.6 * threads)[..., None], smooth(0.60, 0.50, edge))
    lay((0.012, 0.010, 0.016), smooth(0.40, 0.33, edge))
    return out


def dome(x, y, z, wide, tall, deep, rings=9, around=28):
    points, faces, spots = [], [], []
    for i in range(rings + 1):
        t = i / rings
        for k in range(1 if i == 0 else around):
            w = k / around * 2 * pi
            u, v = t * cos(w), t * sin(w)
            points.append((x + u * wide, y - deep * max(0.0, 1 - (0.99 * t) ** 2) ** 0.5, z + v * tall))
            spots.append((0.5 + 0.5 * u, 0.5 + 0.5 * v))
    for k in range(around):
        faces.append((0, 1 + k, 1 + (k + 1) % around))
    for i in range(rings - 1):
        for k in range(around):
            a, b = 1 + i * around + k, 1 + i * around + (k + 1) % around
            faces += [(a, a + around, b), (b, a + around, b + around)]
    return np.array(points, np.float32), np.array(faces), np.array(spots, np.float32)


def thing(name, points, faces, look, bones, spots=None, colours=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    if spots is not None:
        corner = np.array([l.vertex_index for l in mesh.loops])
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', spots[corner].ravel())
    if colours is not None:
        rgba = np.ones((len(points), 4), np.float32)
        rgba[:, :3] = colours
        mesh.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT').data.foreach_set('color_srgb', rgba.ravel())
        node = look.node_tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name = 'Farge'
        look.node_tree.links.new(node.outputs['Color'], look.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    mesh.shade_smooth()
    mesh.materials.append(look)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    f.bind(o, rig, bones)


def teeth():
    """To rader med tynne, gule tenner bak leppene. De synes først når den åpner munnen."""
    points, faces, colours, jaw = [], [], [], []
    count = 0
    for upper in (1, 0):
        for k in range(15):
            a = np.radians(-74 + 148 * k / 14 + 2.5 * rng.normal())
            h = (0.058 if k % 2 == upper else 0.036) * rng.uniform(0.8, 1.15)
            w = rng.uniform(0.0085, 0.0115)
            m = 1 if not upper else -1
            base = vec(0.138 * sin(a), -0.060 - 0.142 * cos(a), 1.568) if upper else vec(0.122 * sin(a), -0.056 - 0.122 * cos(a), 1.490)
            lean = vec(-0.10 * sin(a) + 0.08 * rng.normal(), 0.12 * cos(a), m)
            for j, (t, r) in enumerate(((-0.25, 0.9), (0.15, 1.0), (0.6, 0.62), (1.0, 0.06))):
                for i in range(6):
                    q = i / 6 * 2 * pi
                    points.append(base + lean * h * t + vec(cos(q) * w * r, sin(q) * w * r, 0))
                    colours.append(np.array([0.30, 0.20, 0.09]) * (1 - max(t, 0)) + np.array([0.70, 0.62, 0.40]) * max(t, 0))
                    jaw.append(1 - upper)
            for j in range(3):
                for i in range(6):
                    q, r = count + j * 6 + i, count + j * 6 + (i + 1) % 6
                    faces += [(q, r, q + 6), (r, r + 6, q + 6)] if not upper else [(q, q + 6, r), (r, q + 6, r + 6)]
            count += 24
    jaw = np.array(jaw, np.float32)
    thing('Tenner', np.array(points, np.float32), np.array(faces), f.material('Tann', rough=0.35), {'Hode': 1 - jaw, 'Kjeve': jaw}, colours=np.array(colours, np.float32))


# --- Bevegelser ---

def leg_to(side, target, tip=0):
    """Bøyer kneet framover så ankelen havner i target."""
    upper, lower, foot = (rig.pose.bones[f'{n}.{side}'] for n in ('Lår', 'Legg', 'Fot'))
    bpy.context.view_layer.update()
    a = upper.matrix.to_translation()
    l1, l2 = upper.bone.length, lower.bone.length
    d = Vector(target) - a
    away = min(d.length, l1 + l2 - 0.003)
    d.normalize()
    ahead = Vector((0.18 if side == 'L' else -0.18, -1, 0))
    ahead = (ahead - d * ahead.dot(d)).normalized()
    c = max(-1, min(1, (l1 * l1 + away * away - l2 * l2) / (2 * l1 * away)))
    s.aim(rig, upper, a + (d * c + ahead * (1 - c * c) ** 0.5))
    s.aim(rig, lower, a + d * away)
    bpy.context.view_layer.update()
    rest = foot.bone.matrix_local.to_quaternion()
    foot.matrix = Matrix.LocRotScale(foot.matrix.to_translation(), Matrix.Rotation(np.radians(tip), 4, 'X').to_quaternion() @ rest, None)


HOME = {side: LEGS[side][2] for side in 'LR'}


def act(name, frames):
    """Som action i skjelett.py, men med føtter. fot.L og fot.R er (bortover, framover, opp, vipp) fra der foten står."""
    rig.animation_data_create()
    a = bpy.data.actions.new(name)
    a.use_fake_user = True
    rig.animation_data.action = a
    for frame, pose in frames.items():
        for b in rig.pose.bones:
            s.turn_bone(b, *pose.get(b.name, (0, 0, 0)))
            b.location = (0, 0, 0)
        hip = rig.pose.bones['Hofte']
        hip.location = hip.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get('flytt', (0, 0, 0)))
        for side in 'LR':
            dx, dy, dz, tip = pose.get(f'fot.{side}', (0, 0, 0, 0))
            x, y, z = HOME[side]
            leg_to(side, (x + dx, y - dy, z + dz), tip)
            if f'hånd.{side}' in pose:
                h = s.place_hand(rig, side, pose[f'hånd.{side}'], (0, 0.5, -0.5))
                bend = pose.get(f'vri.{side}')
                if bend:
                    bpy.context.view_layer.update()
                    h.matrix = Matrix.LocRotScale(h.matrix.to_translation(), h.matrix.to_quaternion() @ h.bone.matrix_local.to_quaternion().inverted() @ s.Quaternion((0, 0, 1), np.radians(bend[2])) @ s.Quaternion((0, 1, 0), np.radians(bend[1])) @ s.Quaternion((1, 0, 0), np.radians(bend[0])) @ h.bone.matrix_local.to_quaternion(), None)
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        hip.keyframe_insert('location', frame=frame)


HANG = {'hånd.L': (0.52, -0.06, 0.68), 'hånd.R': (-0.44, -0.04, 0.55)}


def stand(length=96):
    """Står som en venn ville stått, men den henger skjevt, og hodet rykker til."""
    out = {}
    for i in range(17):
        w = 2 * pi * i / 16
        jerk = {5: 9, 6: -4, 12: -12, 13: 5}.get(i, 0)
        out[length * i / 16] = {'Hofte': (2, -3, 0), 'Rygg': (3 + 1.5 * sin(2 * w), -2, 0), 'Bryst': (3 + 2 * sin(2 * w + 0.4), -4, 2 * sin(w)), 'Hode': (-3 - 2 * sin(2 * w), 13 + 3 * sin(w) + jerk, 5 * sin(w) + jerk * 0.5),
                                'Kjeve': (0.6 + 0.6 * sin(2 * w), 0, 0), 'flytt': (0.018 + 0.010 * sin(w), 0, -0.012 + 0.005 * sin(2 * w)),
                                'hånd.L': (0.53, -0.07 + 0.01 * sin(w), 0.68), 'hånd.R': (-0.44 + 0.01 * sin(2 * w), -0.05, 0.56)}
    return out


def step(t, reach, lift):
    """Én fot: halve runden står den på bakken og går bakover, resten svinges den fram."""
    t %= 1
    if t < 0.5:
        return reach - 4 * reach * t, 0.0, 0
    u = (t - 0.5) * 2
    return -reach * cos(pi * u), lift * sin(pi * u), 30 * sin(pi * u) * (1 - 1.7 * u)


def move(length, reach, lift, lean, out_, bob, gape):
    """Går eller løper med armene rett ut foran seg, som på tegningen. Den tunge armen drar den skjev."""
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (lean * 0.45, 4 * sin(w), 6 * cos(w)), 'Rygg': (lean * 0.3, -3 + 3 * sin(w), -4 * cos(w)), 'Bryst': (lean * 0.25, -5, -7 * cos(w)),
                'Hode': (-lean * 0.8 + 3 * sin(2 * w), 10 + 7 * sin(w + 0.6), 4 * cos(w)), 'Kjeve': (gape + gape * 0.5 * sin(2 * w), 0, 0),
                'flytt': (0.030 * sin(w), 0, -0.045 - bob * cos(2 * w))}
        for side, phase in (('L', 0.0), ('R', 0.5)):
            y, z, tip = step(t + phase, reach, lift)
            pose[f'fot.{side}'] = (0, y, z, -tip)
        pose['hånd.L'] = (0.40, -out_ + 0.05 * sin(2 * w + 0.7), 1.16 + 0.06 * sin(w + 1))
        pose['hånd.R'] = (-0.24, -out_ - 0.08 + 0.06 * sin(2 * w + 2.2), 1.26 + 0.07 * sin(w + 3))
        pose['vri.L'], pose['vri.R'] = (-55, 0, 0), (-50 + 14 * sin(2 * w), 0, 0)
        out[length * t] = pose
    return out


def with_(base, **more):
    return {**base, **{k.replace('_', '.', 1) if k[:4] in ('hånd', 'fot_', 'vri_') else k: v for k, v in more.items()}}


REST = {'Hofte': (6, 0, 0), 'Bryst': (5, -3, 0), 'Hode': (-8, 8, 0), 'flytt': (0, 0, -0.02), **HANG}


def stomp():
    """Løfter foten høyt, holder den der, og tramper. Foten treffer på bilde 32."""
    up = lambda z, lean: with_(REST, Hofte=(-lean, -8, 0), Rygg=(-4, -4, 0), Bryst=(-4, -6, 6), Hode=(lean + 16, 10, 0), Kjeve=(9, 0, 0), flytt=(0.13, 0.05, -0.02), fot_R=(0.03, 0.30, z, -12), hånd_L=(0.78, 0.02, 1.16), hånd_R=(-0.70, -0.10, 1.42))
    down = lambda deep, jaw: with_(REST, Hofte=(20, 5, 0), Rygg=(10, 2, 0), Bryst=(8, 0, -6), Hode=(-14, -6, 0), Kjeve=(jaw, 0, 0), flytt=(-0.03, -0.17, -deep), fot_R=(0.02, 0.36, 0, 0), fot_L=(0, -0.10, 0.02, 24), hånd_L=(0.62, -0.30, 0.72), hånd_R=(-0.54, -0.30, 0.66))
    return {0: REST, 10: with_(up(0.30, 6), Kjeve=(4, 0, 0)), 20: up(0.56, 12), 28: up(0.60, 14), 32: down(0.15, 20), 35: down(0.18, 14), 42: down(0.13, 4), 60: REST}


def claw():
    """Trekker den tynne armen langt bak, og klorer på skrå ned foran seg. Klørne treffer på bilde 27."""
    back = lambda k: with_(REST, Hofte=(2, 0, -10 * k), Rygg=(-2, 0, -12 * k), Bryst=(-4, 0, -20 * k), Hode=(0, 10, 34 * k), Kjeve=(8 * k, 0, 0), hånd_R=(-0.72, 0.34, 1.62), hånd_L=(0.56, -0.34, 0.98), vri_R=(-40, 0, 0), fot_R=(0, -0.12, 0, 0), fot_L=(0, 0.14, 0, 0), flytt=(0, 0.05, -0.03))
    return {0: REST, 12: back(0.8), 22: back(1.0), 27: with_(REST, Hofte=(14, 0, 8), Rygg=(8, 0, 10), Bryst=(8, 0, 16), Hode=(-16, 4, -22), Kjeve=(18, 0, 0), hånd_R=(-0.16, -0.86, 1.22), vri_R=(-30, 0, 0), hånd_L=(0.62, -0.02, 0.88), fot_R=(0, -0.12, 0, 0), fot_L=(0, 0.20, 0, 0), flytt=(0, -0.10, -0.06)),
            31: with_(REST, Hofte=(20, 0, 16), Rygg=(12, 0, 16), Bryst=(10, 0, 24), Hode=(-20, 0, -34), Kjeve=(8, 0, 0), hånd_R=(0.42, -0.56, 0.72), hånd_L=(0.62, 0.06, 0.80), fot_R=(0, -0.12, 0, 12), fot_L=(0, 0.20, 0, 0), flytt=(0, -0.12, -0.08)),
            38: with_(REST, Hofte=(18, 0, 14), Rygg=(10, 0, 14), Bryst=(8, 0, 20), Hode=(-18, 0, -30), hånd_R=(0.40, -0.48, 0.64), hånd_L=(0.60, 0.02, 0.76), fot_R=(0, -0.12, 0, 8), fot_L=(0, 0.20, 0, 0), flytt=(0, -0.10, -0.07)), 56: REST}


def eat():
    """Griper med den tykke hånden (22), løfter deg opp foran ansiktet, ser på deg, og stapper deg i munnen. Den lukkes på bilde 62."""
    reach = with_(REST, Hofte=(24, 0, -6), Rygg=(12, 0, -8), Bryst=(8, 0, -10), Hode=(-26, 6, 14), Kjeve=(6, 0, 0), flytt=(0, -0.05, -0.10), fot_L=(0, 0.16, 0, 0), fot_R=(0, -0.10, 0, 0))
    hold = lambda y, z, tilt, jaw, lean=-3: with_(REST, Hofte=(lean, 0, 0), Rygg=(lean, 0, 0), Bryst=(lean, 0, -4), Hode=(4 if jaw < 20 else -6, tilt, 0), Kjeve=(jaw, 0, 0), hånd_L=(0.27, y, z - 0.16), vri_L=(-72, 0, -34), hånd_R=(-0.42, -0.20, 0.80), fot_L=(0, 0.10, 0, 0), fot_R=(0, -0.08, 0, 0))
    out = {0: REST, 12: with_(REST, Hofte=(-4, 0, 6), Bryst=(-4, 0, 12), Hode=(0, 12, -14), Kjeve=(4, 0, 0), hånd_L=(0.80, -0.10, 1.25), hånd_R=(-0.62, -0.25, 1.10)),
           19: with_(reach, hånd_L=(0.22, -0.86, 0.80), vri_L=(-55, 0, 0)), 22: with_(reach, hånd_L=(0.16, -0.80, 0.78), vri_L=(-66, 0, -10)),
           34: hold(-0.62, 1.50, 16, 2), 44: hold(-0.62, 1.54, -14, 5), 52: hold(-0.56, 1.58, 0, 34, -5), 58: hold(-0.44, 1.56, 0, 40, 2), 62: hold(-0.40, 1.52, 0, 6, 5)}
    for k in range(5):
        out[66 + 6 * k] = with_(REST, Hode=(-4 + 4 * (k % 2), 8 * (-1) ** k, 0), Kjeve=(11 if k % 2 == 0 else 1, 0, 0), hånd_L=(0.30, -0.44, 1.18 - 0.05 * k))
    out[98] = with_(REST, Hofte=(-4, 0, 0), Bryst=(-6, 0, 0), Hode=(26, 0, 0), Kjeve=(0, 0, 0))
    out[116] = REST
    return out


def bite():
    """Når den har tatt deg: gapet er vidt oppe, og smeller igjen tre ganger. Hendene styres av spillet."""
    gape = lambda jaw, nod, tilt: with_(REST, Hofte=(4, 0, 0), Bryst=(4, 0, 0), Hode=(nod, tilt, 0), Kjeve=(jaw, 0, 0), hånd_L=(0.40, -0.50, 1.40), hånd_R=(-0.38, -0.50, 1.40))
    return {0: gape(4, 0, 0), 3: gape(38, -10, 6), 13: gape(40, -8, 8), 15: gape(2, 8, 4), 19: gape(36, -8, -8), 25: gape(38, -8, -8), 27: gape(2, 8, -4), 31: gape(40, -8, 3), 48: gape(42, -6, 0)}


def hold():
    """Holder deg opp foran ansiktet og ser på deg, først på skakke den ene veien, så med et rykk den andre. Hendene styres av spillet."""
    look = lambda jaw, nod, tilt, roll=0: with_(REST, Hofte=(2, 0, 0), Bryst=(2, 0, 0), Hode=(nod, tilt, roll), Kjeve=(jaw, 0, 0), hånd_L=(0.30, -0.55, 1.25), hånd_R=(-0.46, -0.10, 0.70))
    return {0: look(8, 14, 0), 8: look(3, 12, 6), 24: look(2, 2, 22), 32: look(3, 2, 24), 35: look(6, 0, -20), 44: look(5, 0, -22), 50: look(12, -4, 0), 56: look(16, -4, 0)}


def swallow():
    """Gapet går helt opp, og lukkes først når du er inni det (bilde 27)."""
    gape = lambda jaw, nod: with_(REST, Hofte=(4, 0, 0), Bryst=(4, 0, 0), Hode=(nod, 0, 0), Kjeve=(jaw, 0, 0), hånd_L=(0.30, -0.50, 1.30), hånd_R=(-0.46, -0.10, 0.70))
    return {0: gape(16, -4), 5: gape(40, -12), 22: gape(46, -14), 26: gape(2, 6), 48: gape(1, 4)}


def wave():
    """Vinker som en venn. Hånden henger etter, og hodet ligger for langt over på siden."""
    out = {0: REST}
    for k in range(7):
        out[12 + 7 * k] = with_(REST, Hofte=(2, 3, 0), Bryst=(0, 6, 4), Hode=(-2, 20 + 3 * (-1) ** k, 0), hånd_R=(-0.56 + 0.10 * (-1) ** k, -0.14, 1.72), vri_R=(-160, 26 * (-1) ** k, 0))
    out[72] = REST
    return out


HELP = """Den muterte apen

Bevegelsene heter Stå, Gå, Løp, Tramp, Klor, Spis og Vink. 24 bilder i sekundet.
Tramp: foten treffer på bilde 32. Klor: klørne treffer på bilde 27.
Spis: griper på bilde 22, og munnen lukker seg på bilde 62. Offeret festes i knokkelen Grep, i den tykke hånden.
Ikke gi nytt navn til knokler eller bevegelser. Figuren skal stå midt på gulvet og se mot -Y.
"""

s.clean()
bones = [('Rot', (0, 0, 0), (0, 0, 0.15), None), ('Hofte', (0, 0, 0.76), (0, 0, 0.90), 'Rot'), ('Rygg', (0, 0, 0.90), (0, 0, 1.10), 'Hofte'), ('Bryst', (0, 0, 1.10), (0, 0, 1.38), 'Rygg'),
         ('Hode', (0, 0.01, 1.42), (0, 0.01, 1.86), 'Bryst'), ('Kjeve', HINGE, (0, -0.20, 1.44), 'Hode'), ('Munn', (0, -0.30, 1.525), (0, -0.42, 1.525), 'Hode')]
for i, (a, b) in enumerate(zip(TAIL, TAIL[1:])):
    bones.append((f'Hale{i + 1}', a, b, f'Hale{i}' if i else 'Hofte'))
for side, m in s.SIDES:
    a, b, c = ARMS[side]
    bones += [(f'Overarm.{side}', a, b, 'Bryst'), (f'Underarm.{side}', b, c, f'Overarm.{side}'), (f'Hånd.{side}', c, (c[0], c[1], c[2] - 0.12), f'Underarm.{side}')]
    a, b, c = LEGS[side]
    bones += [(f'Lår.{side}', a, b, 'Hofte'), (f'Legg.{side}', b, c, f'Lår.{side}'), (f'Fot.{side}', c, (c[0], c[1] - 0.14, 0.03), f'Legg.{side}')]
x, y, z = ARMS['L'][2]
bones.append(('Grep', (x - 0.075, y, z - 0.115), (x - 0.075, y, z - 0.02), 'Hånd.L'))
rig = s.rig_of(bones)

if not os.environ.get('BARE_BEVEGELSER'):
    part('Kropp', shape, colour, (-0.72, -0.34, -0.01), (0.80, 0.56, 1.52), 0.0080, 12000, 1024, 4600, lambda p: (bald(p) < 0.3) & (hole(p) > 1.3) & (p[:, 2] > 0.10) & (p[:, 2] < 1.40) & (scars(p) > 0.01), 0.060, weights)
    outside = lambda p: (face(p) < 0.25) & (head_bald(p) < 0.4) & (in_ear(p, 1) > 1.15) & (in_ear(p, -1) > 1.15) & (smooth_head(p) > -0.02) & (np.abs(p[:, 0]) + 9 * (p[:, 1] > -0.02) > 0) & (p[:, 2] > 1.40)
    part('Hodet', head_shape, head_colour, (-0.38, -0.34, 1.36), (0.38, 0.26, 1.95), 0.0050, 9000, 1024, 2000, outside, 0.045, head_weights)
    all_head = lambda points: {'Hode': np.ones(len(points))}
    x, z = EYES['L']
    points, faces, spots = dome(x, -0.196, z, 0.054, 0.059, 0.036)
    thing('Øye', points, faces, f.material('Øye', image=f.picture('Øye', eye_picture()), rough=0.4, two_sided=True), all_head(points), spots)
    x, z = EYES['R']
    points, faces, _ = dome(x + 0.006, -0.2215, z - 0.002, 0.0062, 0.0062, 0.003, 2, 10)
    thing('Pupiller', points, faces, f.material('Pupill', (0.80, 0.86, 0.72), glow=1, two_sided=True), all_head(points))
    teeth()

act('Stå', stand())
act('Gå', move(24, 0.30, 0.10, 12, 0.66, 0.020, 2))
act('Løp', move(16, 0.50, 0.22, 24, 0.72, 0.035, 9))
act('Tramp', stomp())
act('Klor', claw())
act('Spis', eat())
act('Vink', wave())
act('Angrep', bite())
act('Hold', hold())
act('Svelg', swallow())
bpy.context.scene.frame_end = 116
s.note(HELP)
s.save(OUT)
