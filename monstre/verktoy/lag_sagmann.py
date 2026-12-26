"""Bygger Saw monster etter tegningen til Martin.

Høy og tynn, med sprukket, mørkeblått lærskinn og rester av en ringbrynje. Øynene er to store, tomme huler med en liten pupill langt inne.
Nesen er to sprekker, munnen er bare noen prikker til den skriker, og føttene har tre tær. Hendene er borte: på hver
underarm sitter det en motorsag i et kraftig feste, med et halvmåneformet vern foran.
Kjør: python lag_sagmann.py <sagmann.blend>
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
rng = np.random.default_rng(21)

ARMS = {side: [(m * 0.215, 0.01, 1.505), (m * 0.365, 0.05, 1.205), (m * 0.455, -0.02, 0.905)] for side, m in s.SIDES}
THICK = (0.066, 0.053, 0.068)
LEGS = {side: [(m * 0.092, 0.0, 0.960), (m * 0.112, -0.030, 0.530), (m * 0.125, 0.020, 0.090)] for side, m in s.SIDES}
HEAD = (0, -0.015, 1.868)
EYE = (0.0615, 1.884)
HINGE = (0, 0.020, 1.752)
LIPS = 1.722      # høyden på munnen
MOUTH = 0.046     # og halve bredden
UP = vec(0, 0, 0.042)   # hele hodet er løftet så mye, så det er plass til en hake som faller ned


# --- Kroppen ---

def way_of(side):
    """Retningene til saga: langs underarmen, mot eggen og ut til siden av bladet. Bladet står på skrå, så det synes både forfra og fra siden."""
    _, b, c = (np.array(q) for q in ARMS[side])
    u = (c - b) / np.linalg.norm(c - b)
    m = 1 if side == 'L' else -1
    v = np.array((m * 0.70, -0.72, 0.0))
    v -= u * (v @ u)
    v /= np.linalg.norm(v)
    return c, u, v, np.cross(u, v)


def past(p, side):
    """Hvor langt forbi håndleddet punktet er."""
    c, u, _, _ = way_of(side)
    return (p - c.astype(np.float32)) @ u.astype(np.float32)


def rag(p):
    """Kanten der armen slutter er revet."""
    return 0.012 + 0.075 * (noise(p, (34, 34, 6), 2) - 0.5)


def arm(p, side):
    d = tube(p, ARMS[side], THICK)
    a, b, c = (np.array(q) for q in ARMS[side])
    d = join(d, ball(p, b + (0, 0.018, 0), (0.050, 0.052, 0.056)), 0.02)          # albuen
    d = join(d, ball(p, a * 0.55 + b * 0.45, (0.062, 0.060, 0.090)), 0.04)
    d = join(d, ball(p, b * 0.62 + c * 0.38, (0.066, 0.064, 0.105)), 0.04)
    return np.maximum(d, past(p, side) - rag(p))


def toes(side):
    m = 1 if side == 'L' else -1
    x, y, _ = LEGS[side][2]
    return [((x + dx * m, y - 0.055, 0.045), (x + dx * m * 1.55, y - 0.125 - far, 0.032)) for dx, far in ((-0.042, 0.012), (0.0, 0.040), (0.044, 0.004))]


def leg(p, side):
    x, y, _ = LEGS[side][2]
    d = tube(p, LEGS[side], (0.088, 0.055, 0.041))
    a, b, c = (np.array(q) for q in LEGS[side])
    d = join(d, ball(p, b + (0, -0.018, 0), (0.054, 0.050, 0.066)), 0.02)          # kneet
    d = join(d, ball(p, b * 0.70 + c * 0.30 + (0, 0.022, 0), (0.050, 0.056, 0.110)), 0.04)
    d = join(d, ball(p, (x, y + 0.010, 0.045), (0.044, 0.062, 0.046)), 0.03)       # hælen
    for a, b in toes(side):
        d = join(d, tube(p, [a, b], (0.030, 0.030)), 0.012)
    return d


def trunk(p):
    q = p * vec(1, 1.28, 1)
    d = tube(q, [(0, 0.0, 0.985), (0, -0.012, 1.190), (0, 0.010, 1.440)], (0.122, 0.104, 0.142))
    d = join(d, tube(p, [(0.200, 0.010, 1.500), (0, 0.020, 1.590)], (0.066, 0.078)), 0.06)     # skuldrene heller rett opp i halsen
    d = join(d, tube(p, [(-0.200, 0.010, 1.500), (0, 0.020, 1.590)], (0.066, 0.078)), 0.06)
    return join(d, tube(p, [(0, 0.020, 1.56), (0, 0.005, 1.74)], (0.082, 0.034)), 0.05)


def ribs(p):
    """Ribbeina og ryggraden trykker mot skinnet."""
    x, y, z = p.T
    side = np.abs(x)
    wave = np.cos((z + 0.35 * side * np.where(y < 0, -1, 0.4)) * 2 * pi / 0.047)
    much = smooth(1.17, 1.22, z) * smooth(1.46, 1.40, z) * smooth(0.012, 0.045, side) * (side < 0.19)
    spine = np.exp(-(x / 0.016) ** 2) * (y > 0) * (0.5 + 0.5 * np.cos(z * 2 * pi / 0.052)) * smooth(0.9, 1.0, z) * smooth(1.70, 1.62, z)
    return 0.0060 * wave * much + 0.012 * spine


def raw_body(p):
    d = trunk(p) - ribs(p)
    for side in 'LR':
        d = join(d, arm(p, side), 0.035)
        d = join(d, leg(p, side), 0.035)
    return d


def mail(p):
    """Restene av ringbrynja: over den venstre skulderen og ned på brystet, en flik på hoften og en bit på den høyre overarmen. 1 der den er."""
    x, y, z = p.T
    ragged = 0.075 * (noise(p, (30, 30, 9), 2) - 0.5)
    top = smooth(0.006, -0.006, np.maximum.reduce([1.335 + 0.55 * np.maximum(0, 0.10 - x) - z + ragged, -0.045 - x + 0.5 * ragged + 0.25 * (z - 1.45), z - 1.625 + 0.3 * ragged]))
    top = top * smooth(1.10, 1.02, f.along(p, ARMS['L']) + 2.2 * ragged + 0.25) if len(p) else top
    hip = smooth(0.006, -0.006, np.maximum.reduce([0.805 + 0.9 * np.maximum(0, 0.05 - x) - z + 1.4 * ragged, z - 1.075 + 0.2 * ragged, -0.030 - x + ragged]))
    t = f.along(p, ARMS['R'])
    band = smooth(0.02, -0.02, np.maximum(0.26 - t, t - 0.72) + 2.4 * ragged) * (x < -0.17) * (arm(p, 'R') < 0.03)
    return np.maximum.reduce([top, hip, band])


def around(p):
    """Hvor langt rundt kroppen eller lemmet punktet er, i meter. Til ringene i brynja."""
    x, y, z = p.T
    out = np.arctan2(x, -y) * 0.135
    for side in 'LR':
        a, b, _ = (np.array(q) for q in ARMS[side])
        near = arm(p, side) < trunk(p) - 0.01
        t = np.clip((p - a.astype(np.float32)) @ (b - a).astype(np.float32) / ((b - a) @ (b - a)), 0, 1)
        q = p - (a + t[:, None] * (b - a)).astype(np.float32)
        out = np.where(near, np.arctan2(q[:, 0], -q[:, 1]) * 0.065, out)
        lx, ly, _ = LEGS[side][0]
        near = (leg(p, side) < trunk(p) - 0.005) & (z < 1.0)
        out = np.where(near, np.arctan2(x - lx, -(y - ly)) * 0.085, out)
    return out


RING = 0.0165


def rings(p):
    """0 mellom ringene og 1 midt på tråden. Annenhver rad er flyttet en halv ring."""
    a, z = around(p) / RING, p[:, 2] / (RING * 0.62)
    out = np.zeros(len(p), np.float32)
    for row in (0, 1):
        k = np.floor((z - row) / 2) * 2 + row + 1
        u = (a + 0.5 * row) % 1 - 0.5
        v = (z - k) * 0.62
        out = np.maximum(out, np.exp(-((np.hypot(u, v) - 0.40) / 0.115) ** 2))
    return out


STRAPS = (1.42, 1.66, 1.86)   # reimene som holder sagene fast, målt langs armen


def strap(p):
    d = np.full(len(p), 9, np.float32)
    for side in 'LR':
        near = (arm(p, side) < 0.03) & (np.abs(p[:, 0]) > 0.3)
        t = f.along(p, ARMS[side])
        for at in STRAPS:
            d = np.minimum(d, np.where(near, np.abs(t - at) * 0.32 - 0.0135, 9))
    return d


def seams(p):
    """Sømmene i skinnet. Svarer med avstanden til den nærmeste, og hvor langt langs den punktet er."""
    x, y, z = p.T
    lines = [[(0.035, -0.12, 1.60), (0.012, -0.13, 1.40), (-0.022, -0.11, 1.20), (0.010, -0.11, 0.98)],
             [(-0.13, -0.09, 1.50), (-0.055, -0.13, 1.44), (0.0, -0.13, 1.40)],
             [(-0.07, 0.12, 1.55), (0.05, 0.12, 1.36), (-0.03, 0.10, 1.10)],
             [(-0.09, -0.10, 0.90), (-0.135, -0.09, 0.72), (-0.10, -0.09, 0.56)],
             [(0.13, -0.09, 0.50), (0.105, -0.07, 0.34), (0.135, -0.03, 0.18)],
             [(-0.25, -0.06, 1.46), (-0.35, -0.01, 1.28), (-0.40, -0.03, 1.16), (-0.42, -0.08, 1.05)],
             [(0.33, -0.02, 1.27), (0.41, -0.02, 1.15), (0.43, -0.07, 1.02)]]
    d, t = np.full(len(p), 9, np.float32), np.zeros(len(p), np.float32)
    for line in lines:
        e = tube(p, line, [0.0] * len(line))
        t = np.where(e < d, f.along(p, line), t)
        d = np.minimum(d, e)
    return d + 0.006 * (noise(p, 26, 2) - 0.5), t


def cracks(p):
    a = np.abs(noise(p + 3, (17, 17, 12), 3) - 0.5)
    b = np.abs(noise(p + 31, (44, 44, 30), 2) - 0.5)
    return np.maximum(smooth(0.030, 0.006, a), 0.6 * smooth(0.035, 0.008, b))


def shape(p):
    d = raw_body(p)
    m = mail(p)
    d = d + 0.0030 * cracks(p) * (1 - m) - 0.0025 * (noise(p, 60, 2) - 0.5) * (1 - m)
    d = d + 0.006 * smooth(0.010, 0.002, seams(p)[0]) * (1 - m)
    d = d - 0.0085 * m - 0.0025 * rings(p) * m
    d = d - 0.0060 * smooth(0.0, -0.004, strap(p))
    return np.maximum(d, -p[:, 2] + 0.002)


# --- Hodet ---

def skull(p):
    d = ball(p, HEAD, (0.122, 0.142, 0.158))
    d = join(d, ball(p, (0, -0.045, 1.748), (0.072, 0.098, 0.078)), 0.06)
    d = join(d, ball(p, (-0.012, 0.0, 2.024), (0.020, 0.022, 0.018)), 0.012)       # knoppen øverst
    return join(d, tube(p, [(0, 0.012, 1.54), (0, 0.000, 1.76)], (0.076, 0.056)), 0.03)


def dent(p, m):
    """0 midt i øyehulen, og 1 ved kanten."""
    return np.hypot((p[:, 0] - m * EYE[0]) / 0.0535, (p[:, 2] - EYE[1]) / 0.0600)


def cave(p):
    return ball(p, (0, -0.075, LIPS + 0.004), (0.050, 0.075, 0.034))


DOTS = ((-0.031, 0.004), (-0.011, -0.005), (0.012, 0.004), (0.032, -0.003))


def slit(p):
    x, y, z = p.T
    return np.maximum(np.abs(z - LIPS - 0.010 * np.cos(x * 60) * 0) - 0.0022, np.maximum(np.abs(x) - MOUTH, y + 0.03))


def nostril(p):
    d = np.full(len(p), 9, np.float32)
    for m in (-1, 1):
        d = np.minimum(d, ball(p, (m * 0.0185, -0.145, 1.782), (0.0052, 0.030, 0.0175)))
    return d


def head_shape(p):
    x, y, z = p.T
    d = skull(p)
    d = d - 0.006 * np.exp(-((z - 1.975 + 0.6 * np.abs(x)) / 0.010) ** 2) * (y < 0)      # rynker i panna
    d = d + 0.0025 * cracks(p + 7)
    # Huden er strukket i folder ned fra øynene.
    d = d - 0.0030 * np.cos(x * 420) * smooth(1.70, 1.74, z) * smooth(1.83, 1.79, z) * smooth(0.028, 0.045, np.abs(x)) * (y < -0.02)
    for m in (-1, 1):
        e = dent(p, m)
        d = d - 0.0125 * np.exp(-((e - 1.10) / 0.13) ** 2) * (y < -0.05)                 # kanten rundt øyet
        d = cut(d, ball(p, (m * EYE[0], -0.142, EYE[1]), (0.0535, 0.086, 0.0600)), 0.005)
    d = cut(d, nostril(p), 0.003)
    d = cut(d, cave(p), 0.004)
    for dx, dz in DOTS:
        d = cut(d, ball(p, (dx, -0.135, LIPS + dz), (0.0042, 0.030, 0.0055)), 0.002)
    return np.maximum(d, -slit(p))


# --- Farger ---

def leather(p):
    k = noise(p + 1, 9, 3)
    c = f.mix(vec(0.021, 0.046, 0.140), vec(0.045, 0.095, 0.250), smooth(0.25, 0.75, k))
    c = f.mix(c, vec(0.11, 0.17, 0.31), 0.50 * smooth(0.56, 0.76, noise(p + 23, 21, 3)))      # slitt og matt
    c = f.mix(c, vec(0.022, 0.026, 0.045), 0.6 * smooth(0.52, 0.72, noise(p + 41, 6, 3)))
    c = c * (0.80 + 0.40 * noise(p, 130, 2))[:, None]
    return f.mix(c, vec(0.012, 0.014, 0.030), 0.75 * cracks(p))


BLOOD = lambda p: f.mix(vec(0.115, 0.010, 0.010), vec(0.270, 0.022, 0.018), noise(p, (60, 60, 24), 3))


def jag(p, wide=44):
    """Takker som på tegningen, der blodet slutter."""
    return np.abs((np.arctan2(p[:, 0] - np.sign(p[:, 0]) * 0.4, -p[:, 1]) * 0.07 * wide + 2 * noise(p, 9, 2)) % 1 - 0.5) * 2


def blood(p):
    """Blodet der de røde strekene er på tegningen. 0 til 1."""
    x, y, z = p.T
    rough = noise(p, (40, 40, 16), 3) - 0.5
    out = np.zeros(len(p), np.float32)
    for side in 'LR':       # begge underarmene, i takker opp fra festet
        t = f.along(p, ARMS[side])
        near = (np.abs(x) > 0.3) & (arm(p, side) < 0.03)
        out = np.maximum(out, near * smooth(-0.04, 0.05, t - 1.80 + 0.34 * jag(p) + 0.5 * rough))
    out = np.maximum(out, smooth(1.10, 0.92, np.hypot((x - 0.075) / 0.050, (z - 1.445) / 0.085) + 1.3 * rough) * (y < 0.02))    # brystet
    line = tube(p, [(0.105, -0.07, 1.27), (0.075, -0.10, 1.12), (0.085, -0.10, 1.00), (0.060, -0.09, 0.90), (0.075, -0.09, 0.80)], (0.034, 0.030, 0.034, 0.028, 0.008))
    out = np.maximum(out, smooth(0.006, -0.008, line + 0.05 * rough))                                                          # siden og hoften
    knee = z - 0.535 + 0.045 * jag(p, 60) + 0.10 * rough
    out = np.maximum(out, smooth(0.010, -0.010, np.abs(knee) - 0.022) * (x > 0.02) * (y < 0.02))                                 # kneet
    for a, low in ((0.052, 1.22), (0.090, 1.30), (0.108, 0.70), (0.085, 0.66), (0.120, 0.36)):                                  # det som har rent
        top = low + 0.16
        out = np.maximum(out, smooth(0.0055, 0.002, np.abs(x - a - 0.004 * np.sin(z * 45 + a * 90))) * smooth(low, low + 0.03, z) * smooth(top + 0.02, top, z) * (y < 0))
    return out * (0.80 + 0.40 * noise(p + 5, 20, 2))


def colour(p, n, open_):
    c = leather(p)
    sd, st = seams(p)
    m = mail(p)
    c = f.mix(c, vec(0.012, 0.012, 0.018), 0.9 * smooth(0.0075, 0.003, sd))
    stitch = (np.abs((st * 9) % 1 - 0.5) < 0.13) * smooth(0.017, 0.013, sd)
    c = f.mix(c, vec(0.30, 0.27, 0.21), 0.85 * stitch)
    r = rings(p)
    iron = f.mix(vec(0.15, 0.18, 0.24), vec(0.34, 0.39, 0.47), noise(p, 70, 2))
    iron = f.mix(iron, vec(0.20, 0.13, 0.09), 0.6 * smooth(0.56, 0.72, noise(p + 13, 15, 3)))       # rust
    iron = f.mix(vec(0.014, 0.015, 0.020), iron, smooth(0.25, 0.75, r))
    c = f.mix(c, iron, m)
    band = smooth(0.0, -0.003, strap(p))
    hide = vec(0.060, 0.040, 0.028) * (0.6 + 0.9 * noise(p, (90, 90, 30), 2))[:, None]
    c = f.mix(c, hide, band)
    c = f.mix(c, BLOOD(p), 0.92 * np.clip(blood(p), 0, 1) * (1 - 0.35 * m))
    for side in 'LR':     # innsiden av den revne kanten
        end = past(p, side) - rag(p)
        c = f.mix(c, vec(0.055, 0.010, 0.012), smooth(-0.010, -0.002, end) * (np.abs(p[:, 0]) > 0.35))
    return c * (open_ ** 0.95 * (0.84 + 0.16 * n[:, 2]))[:, None]


def head_colour(p, n, open_):
    x, y, z = p.T
    front = y < -0.03
    c = leather(p + 7)
    c = f.mix(c, vec(0.07, 0.13, 0.29), 0.35 * smooth(1.70, 1.95, z))
    for m in (-1, 1):
        e = dent(p, m)
        c = f.mix(c, vec(0.022, 0.024, 0.045), 0.8 * smooth(1.75, 1.15, e + 0.5 * (noise(p, 24, 3) - 0.5)) * front)
        c = f.mix(c, vec(0.11, 0.17, 0.32), 0.7 * np.exp(-((e - 1.12) / 0.09) ** 2) * front)
        c = f.mix(c, vec(0.002, 0.002, 0.004), smooth(1.05, 0.95, e) * front)
    # Blodet under det ene øyet, i takker nedover kinnet og halsen.
    saw = np.abs(((x + 0.115) / 0.019 + 0.8 * noise(p, 14, 2)) % 1 - 0.5) * 2
    low = 1.775 + 0.050 * saw
    k = smooth(low - 0.006, low + 0.006, z) * smooth(1.850, 1.838, z) * smooth(-0.112, -0.100, x) * smooth(-0.004, -0.018, x)
    k = np.maximum(k, smooth(0.0065, 0.002, np.abs(x + 0.062 + 0.004 * np.sin(z * 60))) * smooth(1.60, 1.64, z) * (z < 1.80))
    k = np.maximum(k, smooth(0.0045, 0.001, np.abs(x + 0.036 + 0.003 * np.sin(z * 70))) * smooth(1.69, 1.71, z) * (z < 1.80))
    c = f.mix(c, BLOOD(p), 0.95 * k * front * (dent(p, -1) > 1.02))
    c = f.mix(c, vec(0.003, 0.003, 0.005), smooth(0.003, 0.0, nostril(p)))
    for dx, dz in DOTS:
        c = f.mix(c, vec(0.003, 0.003, 0.005), smooth(1.25, 0.95, np.hypot((x - dx) / 0.0042, (z - LIPS - dz) / 0.0055)) * front)
    inside = smooth(-0.010, -0.016, skull(p)) * (np.abs(x) < 0.055) * (z < 1.765) * (z > 1.68) * (y < 0.05)
    c = f.mix(c, vec(0.060, 0.012, 0.016), inside)
    return c * (open_ ** 0.9 * (0.88 + 0.12 * n[:, 2]))[:, None]


# --- Hvilke knokler som styrer hva ---

def weights(p):
    x, y, z = p.T
    out, used = {}, np.zeros(len(p), np.float32)
    core = trunk(p)
    for side in 'LR':
        w = smooth(-0.045, 0.045, core - arm(p, side)) * ((x > 0) == (side == 'L')) * smooth(0.82, 0.92, z + 0.5 * (np.abs(x) > 0.3))
        t = f.along(p, ARMS[side])
        low, last = smooth(0.75, 1.25, t), smooth(1.93, 2.0, t)
        out[f'Overarm.{side}'], out[f'Underarm.{side}'], out[f'Hånd.{side}'] = w * (1 - low), w * low * (1 - last), w * last
        used += w
    for side in 'LR':
        w = smooth(0.985, 0.865, z + 0.30 * np.abs(np.abs(x) - 0.10)) * ((x > 0) == (side == 'L')) * (1 - np.clip(used, 0, 1))
        t = np.where(z < 0.07, 2, f.along(p, LEGS[side]))
        low, last = smooth(0.78, 1.22, t), smooth(1.86, 2.0, t)
        out[f'Lår.{side}'], out[f'Legg.{side}'], out[f'Fot.{side}'] = w * (1 - low), w * low * (1 - last), w * last
        used += w
    rest = 1 - np.clip(used, 0, 1)
    head, chest, back = smooth(1.62, 1.73, z), smooth(1.14, 1.32, z), smooth(0.95, 1.09, z)
    out['Hode'] = rest * head
    out['Bryst'] = rest * chest * (1 - head)
    out['Rygg'] = rest * back * (1 - chest)
    out['Hofte'] = rest * (1 - back)
    return out


def head_weights(p):
    x, y, z = p.T
    under = (z < LIPS).astype(np.float32)
    # Munnvikene sitter fast, så munnen strekkes ut til et langt hull når den skriker.
    middle = np.sqrt(np.clip(1 - (x / (MOUTH + 0.002)) ** 2, 0, 1))
    jaw = under * middle * smooth(0.03, -0.05, y) * smooth(1.605, 1.685, z)
    chest = smooth(1.70, 1.60, z) * (1 - jaw)
    return {'Hode': 1 - jaw - chest, 'Kjeve': jaw, 'Bryst': chest}


# --- Fra form til figur ---

def part(name, shape_, colour_, low, high, step, triangles, size, bones):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    points, faces = f.surface(shape_, low, high, step)
    e = np.concatenate([faces[:, :2], faces[:, 1:]])
    _, label = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(points),) * 2), directed=False)
    keep = (np.bincount(label) > 400)[label]
    faces = faces[keep[faces[:, 0]]]
    new = np.cumsum(keep) - 1
    body = f.make_mesh(name, points[keep], new[faces], triangles)
    image = f.picture(f'Hud {name}', f.paint(body, size, shape_, colour_))
    body.data.materials.append(f.material(f'Hud {name}', image=image, rough=0.6))
    f.bind(body, rig, bones(f.points_of(body.data)))
    print(name, len(body.data.polygons), 'trekanter')
    return body


def thing(name, points, faces, look, bones, spots=None, smooth_=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.asarray(points).tolist(), [], [tuple(int(i) for i in q) for q in faces])
    if spots is not None:
        corner = np.array([l.vertex_index for l in mesh.loops])
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(spots, np.float32)[corner].ravel())
    if smooth_:
        mesh.shade_smooth()
    else:
        mesh.shade_flat()
    mesh.materials.append(look)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    f.bind(o, rig, bones)
    return o


# --- Sagene ---
# Alt måles fra håndleddet: u er bortover langs armen, v er mot eggen og w er ut til siden av bladet.

START, LONG, HALF = 0.095, 0.735, 0.044   # der bladet begynner og slutter, og halve bredden


def outline(grow=0.0):
    """Bladet, med rette sider og en stump spiss."""
    h = HALF + grow
    out = [(START, h), (LONG - 0.105, h * 0.93)]
    for a in np.linspace(80, -80, 9):
        out.append((LONG - 0.105 + (0.105 + grow) * cos(np.radians(a)) ** 0.8, h * 0.93 * sin(np.radians(a)) * (0.80 + 0.20 * abs(sin(np.radians(a))))))
    return out + [(LONG - 0.105, -h * 0.93), (START, -h)]


class Build:
    """Samler flater til én del. spot er stedet i bildet: «blad», «stål» eller «lakk»."""
    def __init__(self):
        self.points, self.faces, self.spots = [], [], []

    def add(self, points, faces, look):
        at = len(self.points)
        for u, v, w in points:
            self.points.append((u, v, w))
            if look == 'blad':
                self.spots.append(((u - START + 0.01) / (LONG - START + 0.02), 0.75 + 0.24 * v / (HALF + 0.004)))
            else:
                k = 0.0 if look == 'stål' else 0.5
                self.spots.append((k + 0.02 + 0.46 * ((u * 2.6 + w * 3.1) % 1), 0.02 + 0.45 * ((v * 3.3 + w * 2.3) % 1)))
        self.faces += [tuple(at + i for i in q) for q in faces]

    def slab(self, line, thick, look, bevel=0.0, inner=0.0):
        """En plate. Med bevel er kanten skråslipt."""
        n = len(line)
        mid = np.mean(line, 0)
        small = [tuple(np.array(q) + (mid - q) * inner / max(1e-6, np.linalg.norm(mid - q))) for q in line] if inner else line
        points = [(u, v, thick) for u, v in small] + [(u, v, thick - bevel) for u, v in line] + [(u, v, bevel - thick) for u, v in line] + [(u, v, -thick) for u, v in small]
        faces = [tuple(range(n))[::-1], tuple(range(3 * n, 4 * n))]
        for r in range(3):
            faces += [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for i in range(n)]
        self.add(points, faces, look)

    def pipe(self, a, b, r0, r1, look, n=10):
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        x = np.cross(d, (0, 0, 1) if abs(d[2]) < 0.9 else (0, 1, 0))
        x /= np.linalg.norm(x)
        y = np.cross(d, x)
        ring = lambda c, r: [tuple(c + r * (x * cos(2 * pi * i / n) + y * sin(2 * pi * i / n))) for i in range(n)]
        self.add(ring(a, r0) + ring(b, r1), [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], look)

    def box(self, low, high, look, edge=0.008):
        (a, b, c), (d, e, g) = low, high
        line = [(a + edge, b), (d - edge, b), (d, b + edge), (d, e - edge), (d - edge, e), (a + edge, e), (a, e - edge), (a, b + edge)]
        at = len(self.points)
        self.slab(line, (g - c) / 2, look, edge * 0.8, edge * 0.8)
        self.points[at:] = [(u, v, w + (c + g) / 2) for u, v, w in self.points[at:]]


def saw(side):
    b = Build()
    m = 1 if side == 'L' else -1
    b.pipe((-0.055, 0, 0), (0.045, 0, 0), 0.050, 0.046, 'stål', 14)               # festet som armen er tredd inn i
    b.pipe((0.012, 0, 0), (0.030, 0, 0), 0.060, 0.060, 'stål', 14)
    for k in range(6):
        w = 2 * pi * (k + 0.5) / 6
        b.pipe((0.018, 0.058 * cos(w), 0.058 * sin(w)), (0.018, 0.069 * cos(w), 0.069 * sin(w)), 0.0065, 0.0055, 'stål', 6)
    out = m
    lo, hi = sorted((out * 0.012, out * 0.082))
    b.box((0.030, -0.052, lo), (0.112, 0.040, hi), 'lakk', 0.012)                    # motoren, på utsiden
    for k in range(5):                                                                # kjøleribber
        u = 0.040 + 0.014 * k
        lo, hi = sorted((out * 0.040, out * 0.092))
        b.box((u, -0.062, lo), (u + 0.006, -0.040, hi), 'stål', 0.0015)
    b.pipe((0.050, 0.030, out * 0.055), (0.022, 0.078, out * 0.066), 0.0125, 0.0110, 'stål', 8)   # eksosrøret
    b.pipe((0.022, 0.078, out * 0.066), (-0.040, 0.088, out * 0.068), 0.0110, 0.0135, 'stål', 8)
    b.pipe((0.086, -0.010, out * 0.080), (0.086, -0.010, out * 0.092), 0.022, 0.019, 'stål', 10)  # startsnora
    # Vernet: en halvmåne med spisse horn som peker framover, som på tegningen.
    moon = [(0.150, 0.128), (0.112, 0.088), (0.090, 0.045), (0.082, 0.0), (0.090, -0.045), (0.112, -0.088), (0.150, -0.128), (0.126, -0.066), (0.122, -0.030), (0.122, 0.030), (0.126, 0.066)]
    b.slab(moon, 0.017, 'stål', 0.008, 0.007)
    b.slab(outline(), 0.0050, 'blad')
    b.slab(outline(0.0065), 0.0030, 'lakk')                                         # sporet kjedet går i
    return b


PITCH = 0.030


def chain(side, phase, phases=4):
    """Tennene på kjedet, flyttet et stykke langs bladet. Spillet viser én av dem om gangen, så ser det ut som kjedet går."""
    line = np.array(outline(0.0075))
    legs = np.linalg.norm(np.diff(line, axis=0), axis=1)
    far = np.concatenate([[0], np.cumsum(legs)])
    b = Build()
    at = PITCH * phase / phases
    while at < far[-1] - 0.02:
        i = min(np.searchsorted(far, at, 'right') - 1, len(legs) - 1)
        d = (line[i + 1] - line[i]) / legs[i]
        q = line[i] + d * (at - far[i])
        n = np.array((-d[1], d[0]))
        base, tip = 0.0085, 0.0145
        a, c, e = q - d * base, q + d * base, q + d * base * 0.7 + n * tip
        w = 0.0062
        b.add([(*a, -w), (*c, -w), (*e, -w * 0.5), (*a, w), (*c, w), (*e, w * 0.5)], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)], 'stål')
        at += PITCH
    return b


def metal(size=512):
    """Øverst er bladet, med riper, en langsgående rille og størknet blod. Nederst er stål til venstre og slitt, mørk lakk til høyre."""
    at = (np.arange(size) + 0.5) / size
    x, y = np.meshgrid(at, at)
    p = np.stack([x.ravel(), y.ravel(), np.zeros(size * size)], 1).astype(np.float32)
    n = lambda scale, octaves=3, off=0.0: noise(p + off, scale, octaves).reshape(size, size)
    steel = f.mix(vec(0.19, 0.20, 0.22), vec(0.44, 0.45, 0.47), n((9, 9, 1)))
    steel = f.mix(steel, vec(0.20, 0.11, 0.06), 0.7 * smooth(0.52, 0.70, n((14, 14, 1), 3, 3.1)))
    steel = f.mix(steel, vec(0.05, 0.05, 0.055), 0.7 * smooth(0.50, 0.68, n((7, 7, 1), 3, 9.7)))
    paint = f.mix(vec(0.055, 0.060, 0.068), vec(0.100, 0.105, 0.115), n((12, 12, 1), 3, 5.2))
    paint = f.mix(paint, vec(0.42, 0.42, 0.43), smooth(0.64, 0.68, n((30, 30, 1), 3, 1.7)))
    out = np.where((x < 0.5)[..., None], steel, paint)
    v = (y - 0.75) / 0.24
    bar = f.mix(vec(0.34, 0.35, 0.37), vec(0.58, 0.59, 0.61), n((5, 40, 1), 3, 2.2))
    bar = f.mix(bar, vec(0.72, 0.73, 0.75), 0.7 * smooth(0.70, 0.78, n((3, 90, 1), 2, 6.0)))
    bar = f.mix(bar, vec(0.24, 0.14, 0.08), 0.6 * smooth(0.52, 0.70, n((12, 16, 1), 3, 8.8)))
    bar = f.mix(bar, vec(0.05, 0.05, 0.06), 0.9 * smooth(0.075, 0.045, np.abs(v - 0.10)) * (x < 0.86))
    red = f.mix(vec(0.10, 0.010, 0.010), vec(0.25, 0.022, 0.018), n((20, 20, 1), 3, 4.0))
    edge = np.abs(v) + 0.75 * n((16, 7, 1), 3, 7.3) + 0.25 * x
    bar = f.mix(bar, red, 0.9 * smooth(1.18, 1.32, edge))
    return np.where((y > 0.5)[..., None], bar, out).astype(np.float32)


def place(points, side):
    c, u, v, w = way_of(side)
    q = np.asarray(points, float)
    return c + q[:, :1] * u + q[:, 1:2] * v + q[:, 2:] * w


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
    ahead = Vector((0.16 if side == 'L' else -0.16, -1, 0))
    ahead = (ahead - d * ahead.dot(d)).normalized()
    c = max(-1, min(1, (l1 * l1 + away * away - l2 * l2) / (2 * l1 * away)))
    s.aim(rig, upper, a + (d * c + ahead * (1 - c * c) ** 0.5))
    s.aim(rig, lower, a + d * away)
    bpy.context.view_layer.update()
    rest = foot.bone.matrix_local.to_quaternion()
    foot.matrix = Matrix.LocRotScale(foot.matrix.to_translation(), Matrix.Rotation(np.radians(tip), 4, 'X').to_quaternion() @ rest, None)


def blade_to(side, target):
    """Dreier hånden så saga peker mot target."""
    s.aim(rig, rig.pose.bones[f'Hånd.{side}'], target)


HOME = {side: LEGS[side][2] for side in 'LR'}


def act(name, frames):
    """fot.L og fot.R er (bortover, framover, opp, vipp) fra der foten står, hånd er stedet håndleddet skal, og sag er dit bladet peker, sett fra håndleddet."""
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
                s.place_hand(rig, side, pose[f'hånd.{side}'], (0, 0.6, -0.4))
            if f'sag.{side}' in pose:
                bpy.context.view_layer.update()
                blade_to(side, rig.pose.bones[f'Hånd.{side}'].matrix.to_translation() + Vector(pose[f'sag.{side}']))
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        hip.keyframe_insert('location', frame=frame)


HANG = {'hånd.L': (0.44, -0.10, 0.93), 'hånd.R': (-0.44, -0.10, 0.93), 'sag.L': (0.24, -0.30, -1), 'sag.R': (-0.24, -0.30, -1)}
REST = {'Hofte': (8, 0, 0), 'Rygg': (6, 0, 0), 'Bryst': (8, 0, 0), 'Hode': (-18, 0, 0), 'flytt': (0, 0.02, -0.045), 'fot.L': (0.05, 0.05, 0, 0), 'fot.R': (-0.05, -0.05, 0, 0), **HANG}


def with_(base, **more):
    return {**base, **{k.replace('_', '.', 1) if k[:4] in ('hånd', 'fot_', 'sag_') else k: v for k, v in more.items()}}


def stand(length=72):
    """Står krumbøyd og skjelver av sagene, og hodet rykker til siden."""
    out = {}
    for i in range(25):
        w = 2 * pi * i / 24
        jerk = {7: 16, 8: 20, 9: -6, 17: -20, 18: -24, 19: 7}.get(i, 0)
        shake = 0.010 * (-1) ** i
        out[length * i / 24] = with_(REST, Rygg=(6 + 2 * sin(2 * w), 0, 0), Bryst=(8 + 2.5 * sin(2 * w + 0.5), 1.5 * (-1) ** i * (i % 24 > 0), 3 * sin(w)), Hode=(-18 - 2 * sin(2 * w), 6 * sin(w) + jerk, 5 * sin(w)),
                                      flytt=(0.018 * sin(w), 0.02, -0.050 + 0.008 * sin(2 * w)), hånd_L=(0.44 + shake * (i % 24 > 0), -0.10 + 0.03 * sin(w), 0.94), hånd_R=(-0.44 + shake * (i % 24 > 0), -0.10 - 0.03 * sin(w), 0.94))
    return out


def step(t, reach, lift):
    t %= 1
    if t < 0.5:
        return reach - 4 * reach * t, 0.0, 0
    u = (t - 0.5) * 2
    return -reach * cos(pi * u), lift * sin(pi * u), 34 * sin(pi * u) * (1 - 1.7 * u)


def walk(length=24):
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        pose = with_(REST, Hofte=(12, 3 * sin(w), 7 * cos(w)), Rygg=(8, -2 * sin(w), -5 * cos(w)), Bryst=(8, 0, -9 * cos(w)), Hode=(-24 + 2 * sin(2 * w), 7 * sin(w), 6 * cos(w)), flytt=(0.022 * sin(w), 0, -0.055 - 0.016 * cos(2 * w)))
        for side, phase in (('L', 0.0), ('R', 0.5)):
            y, z, tip = step(t + phase, 0.30, 0.10)
            pose[f'fot.{side}'] = (0, y, z, -tip)
        pose['hånd.L'], pose['hånd.R'] = (0.45, -0.14 + 0.10 * cos(w), 0.95), (-0.45, -0.14 - 0.10 * cos(w), 0.95)
        pose['sag.L'], pose['sag.R'] = (0.30, -0.45 + 0.2 * cos(w), -1), (-0.30, -0.45 - 0.2 * cos(w), -1)
        out[length * t] = pose
    return out


def run(length=16):
    """Spurter langt framoverbøyd, og sagene slenges vilt rundt: den ene høyt mens den andre er lavt, i store sirkler på hver side."""
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (20, 5 * sin(w), 10 * cos(w)), 'Rygg': (10, -4 * sin(w), -8 * cos(w)), 'Bryst': (9, 7 * sin(w), -16 * cos(w)), 'Hode': (-36 + 4 * sin(2 * w), 9 * sin(w + 0.5), 12 * cos(w)), 'Kjeve': (16 + 6 * sin(2 * w), 0, 0),
                'flytt': (0.030 * sin(w), 0, -0.075 - 0.038 * cos(2 * w))}
        for side, phase, m in (('L', 0.0, 1), ('R', 0.5, -1)):
            y, z, tip = step(t + phase, 0.50, 0.26)
            pose[f'fot.{side}'] = (0, y, z, -tip)
            a = w + 2 * pi * phase + 0.6
            pose[f'hånd.{side}'] = (m * (0.46 + 0.16 * cos(a)), -0.42 - 0.20 * sin(a + 0.8), 1.30 + 0.30 * sin(a))
            pose[f'sag.{side}'] = (m * (0.25 + 0.75 * cos(a + 0.5)), -0.85, 0.15 + 0.85 * sin(a + 0.5))
        out[length * t] = pose
    return out


def rage():
    """Slår seg ut til siden med begge sagene og skriker, og så går det fire vilde hogg på skrå: høyre (28), venstre (40), høyre tilbake (52) og begge på kryss (66)."""
    up = lambda k: with_(REST, Hofte=(-6 * k, 0, 0), Rygg=(-8 * k, 0, 0), Bryst=(-12 * k, 0, 0), Hode=(-6, 8 * (-1) ** int(k * 10), 0), Kjeve=(30 * k, 0, 0), flytt=(0, 0.06, -0.06), hånd_L=(0.62, -0.10, 1.62), hånd_R=(-0.62, -0.10, 1.62), sag_L=(0.75, -0.2, 0.85), sag_R=(-0.75, -0.2, 0.85), fot_L=(0.07, 0.12, 0, 0), fot_R=(-0.07, -0.12, 0, 0))

    def cut_(side, k, low=False):
        """k er -1 før hogget, 0 idet det treffer og 1 etterpå. Armen går på tvers over kroppen."""
        m = 1 if side == 'L' else -1
        other = 'R' if side == 'L' else 'L'
        a, b = (1.36, 0.78) if not low else (0.82, 1.26)
        z = a + (b - a) * (k + 1) / 2
        lead = 0.10 if side == 'L' else -0.10
        pose = with_(REST, Hofte=(27, 0, -m * 10 * k), Rygg=(18, 0, -m * 14 * k), Bryst=(12, 0, -m * 22 * k), Hode=(-40, 5 * m * k, m * 36 * k), Kjeve=(18, 0, 0), flytt=(0, 0.02, -0.27))
        pose[f'hånd.{side}'] = (m * (0.16 - 0.40 * k), -0.62 + 0.16 * k * k, z)
        pose[f'sag.{side}'] = (-m * 1.0 * k, -0.9 + 0.35 * abs(k), 0.25 - 0.55 * k if not low else -0.2 + 0.6 * k)
        pose[f'hånd.{other}'] = (-m * 0.56, -0.16, 1.14)
        pose[f'sag.{other}'] = (-m * 0.8, -0.1, 0.65)
        pose[f'fot.{side}'] = (0.02 * m, 0.24, 0, 0)
        pose[f'fot.{other}'] = (-0.04 * m, -0.20, 0.02, 14)
        return pose

    both = lambda k: with_(REST, Hofte=(12 + 18 * k, 0, 0), Rygg=(6 + 14 * k, 0, 0), Bryst=(12 * k, 0, 0), Hode=(-16 - 28 * k, 0, 0), Kjeve=(30, 0, 0), flytt=(0, 0.02, -0.18 - 0.10 * k), hånd_L=(0.50 - 0.42 * k, -0.45 - 0.18 * k, 1.50 - 0.58 * k), hånd_R=(-0.50 + 0.36 * k, -0.45 - 0.14 * k, 1.50 - 0.50 * k),
                           sag_L=(0.7 - 1.5 * k, -0.6, 0.9 - 1.0 * k), sag_R=(-0.7 + 1.5 * k, -0.6, 0.9 - 1.0 * k), fot_L=(0.05, 0.22, 0, 0), fot_R=(-0.05, -0.18, 0, 0))
    return {0: REST, 9: up(0.6), 13: up(0.9), 17: up(1.0), 23: cut_('R', -1), 28: cut_('R', 0.15), 32: cut_('R', 1), 36: cut_('L', -1), 40: cut_('L', 0.15), 44: cut_('L', 1), 48: cut_('R', -1, True), 52: cut_('R', 0.15, True), 56: cut_('R', 1, True), 61: both(0), 66: both(0.8), 71: both(1.05), 80: both(1.0), 96: REST}


def chop():
    """Bøyer seg ned, springer fram og hogger begge sagene ned i bakken foran seg. Treffer på bilde 26."""
    low = with_(REST, Hofte=(24, 0, 0), Rygg=(12, 0, 0), Bryst=(6, 0, 0), Hode=(-34, 0, 0), Kjeve=(8, 0, 0), flytt=(0, 0.08, -0.26), hånd_L=(0.50, 0.16, 0.95), hånd_R=(-0.50, 0.16, 0.95), sag_L=(0.35, 0.5, -0.45), sag_R=(-0.35, 0.5, -0.45), fot_L=(0.05, 0.18, 0, 0), fot_R=(-0.05, -0.16, 0.02, 14))
    high = with_(REST, Hofte=(-4, 0, 0), Rygg=(-10, 0, 0), Bryst=(-14, 0, 0), Hode=(4, 0, 0), Kjeve=(34, 0, 0), flytt=(0, -0.02, -0.01), hånd_L=(0.30, -0.16, 1.98), hånd_R=(-0.30, -0.16, 1.98), sag_L=(0.18, 0.55, 0.8), sag_R=(-0.18, 0.55, 0.8), fot_L=(0.02, 0.24, 0.10, -10), fot_R=(-0.02, -0.26, 0.04, 26))
    hit = with_(REST, Hofte=(36, 0, 0), Rygg=(22, 0, 0), Bryst=(12, 0, 0), Hode=(-46, 0, 0), Kjeve=(30, 0, 0), flytt=(0, -0.10, -0.32), hånd_L=(0.17, -0.74, 1.02), hånd_R=(-0.17, -0.74, 1.02), sag_L=(-0.05, -0.85, -0.55), sag_R=(0.05, -0.85, -0.55), fot_L=(0.05, 0.34, 0, 0), fot_R=(-0.05, -0.24, 0.03, 24))
    stuck = with_(hit, Hofte=(40, 0, 0), flytt=(0, -0.10, -0.38), hånd_L=(0.18, -0.68, 0.84), hånd_R=(-0.18, -0.68, 0.84), sag_L=(-0.03, -0.7, -0.75), sag_R=(0.03, -0.7, -0.75), Kjeve=(12, 0, 0))
    return {0: REST, 10: low, 15: low, 21: high, 26: hit, 29: stuck, 34: with_(stuck, Rygg=(19, 0, 0)), 38: stuck, 56: REST}


def scare():
    """Når den har tatt deg: sagene kommer opp på hver side av ansiktet dets og lukker seg mot midten, og hodet rister mens det skriker."""
    out = {}
    for i in range(17):
        t = i / 16
        a, b = min(1, t / 0.2), float(smooth(0.35, 0.85, t))
        shake = (-1) ** i * min(1, t * 3)
        out[3 * i] = with_(REST, Hofte=(6, 0, 0), Rygg=(4, 0, 0), Bryst=(4, 0, 0), Hode=(-6 + 5 * a, 9 * shake, 3 * shake), Kjeve=(30 * a + 2 * shake, 0, 0), hånd_L=(0.34 - 0.02 * b + 0.006 * shake, -0.40, 1.18 + 0.22 * a + 0.06 * b), hånd_R=(-0.34 + 0.02 * b - 0.006 * shake, -0.40, 1.18 + 0.22 * a + 0.06 * b),
                          sag_L=(0.25 * (1 - a) - 0.10 * a - 0.42 * b, -0.05 - 0.25 * b, 1), sag_R=(-0.25 * (1 - a) + 0.10 * a + 0.42 * b, -0.05 - 0.25 * b, 1))
    return out


HELP = """Saw monster

Bevegelsene heter Stå, Gå, Løp, Raseri, Hugg og Angrep. 24 bilder i sekundet.
Raseri: fire hogg, på bilde 28, 40, 52 og 66. Hugg: sagene treffer på bilde 26. Angrep er når den har tatt deg.
Kjede0 til Kjede3 på hver hånd er tennene i fire stillinger. Spillet viser én om gangen, så kjedet ser ut til å gå.
Ikke gi nytt navn til knokler eller bevegelser. Figuren skal stå midt på gulvet og se mot -Y.
"""

s.clean()
bones = [('Rot', (0, 0, 0), (0, 0, 0.15), None), ('Hofte', (0, 0, 0.96), (0, 0, 1.08), 'Rot'), ('Rygg', (0, 0, 1.08), (0, 0, 1.26), 'Hofte'), ('Bryst', (0, 0, 1.26), (0, 0, 1.56), 'Rygg'),
         ('Hode', (0, 0.01, 1.71), (0, 0.01, 2.06), 'Bryst'), ('Kjeve', tuple(HINGE + UP), (0, -0.10, 1.742), 'Hode'), ('Munn', (0, -0.14, LIPS + UP[2]), (0, -0.24, LIPS + UP[2]), 'Hode')]
for side, m in s.SIDES:
    a, b, c = ARMS[side]
    _, u, _, _ = way_of(side)
    tip = tuple(np.array(c) + u * 0.12)
    bones += [(f'Overarm.{side}', a, b, 'Bryst'), (f'Underarm.{side}', b, c, f'Overarm.{side}'), (f'Hånd.{side}', c, tip, f'Underarm.{side}')]
    bones += [(f'Kjede{k}.{side}', c, tip, f'Hånd.{side}') for k in range(4)]
    a, b, c = LEGS[side]
    bones += [(f'Lår.{side}', a, b, 'Hofte'), (f'Legg.{side}', b, c, f'Lår.{side}'), (f'Fot.{side}', c, (c[0], c[1] - 0.14, 0.03), f'Legg.{side}')]
rig = s.rig_of(bones)

if not os.environ.get('BARE_BEVEGELSER'):
    part('Kropp', shape, colour, (-0.60, -0.26, -0.01), (0.60, 0.20, 1.655), 0.0055, 9500, 1024, weights)
    part('Hodet', lambda p: head_shape(p - UP), lambda p, n, o: head_colour(p - UP, n, o), (-0.16, -0.20, 1.615), (0.16, 0.16, 2.10), 0.0034, 5200, 512, lambda p: head_weights(p - UP))
    points, faces, bone, spots = [], [], {}, []
    for side in 'LR':
        for name, b in [(f'Hånd.{side}', saw(side))] + [(f'Kjede{k}.{side}', chain(side, k)) for k in range(4)]:
            at = len(points)
            points += place(b.points, side).tolist()
            spots += b.spots
            faces += [tuple(at + i for i in q) for q in b.faces]
            bone[name] = (at, len(points))
    who = {name: np.array([a <= i < b for i in range(len(points))], np.float32) for name, (a, b) in bone.items()}
    thing('Sager', points, faces, f.material('Sagstål', image=f.picture('Sagstål', metal()), rough=0.35, two_sided=True), who, spots)
    # Øynene: et svart rom i hver hule, et lite punkt som lyser langt inne, og en svak ring rundt.
    on_head = lambda n: {'Hode': np.ones(n)}
    dark, dots, irises = ([], []), ([], []), ([], [])
    around_ = lambda x, y, z, r, n: [(x + r * cos(k / n * 2 * pi), y, z + r * sin(k / n * 2 * pi)) for k in range(n)]
    for m in (-1, 1):
        x, z = m * EYE[0], EYE[1] + UP[2]
        points, faces = dark
        at = len(points)
        points += [(x, -0.064, z)] + [(x + 0.049 * cos(k / 20 * 2 * pi), -0.106 + 0.035 * cos(k / 20 * 2 * pi) * m, z + 0.055 * sin(k / 20 * 2 * pi)) for k in range(20)]
        faces += [(at, at + 1 + k, at + 1 + (k + 1) % 20) for k in range(20)]
        x, z = x - m * 0.004, z - 0.004
        points, faces = dots
        at = len(points)
        points += [(x, -0.0960, z)] + around_(x, -0.0950, z, 0.0050, 12)
        faces += [(at, at + 1 + k, at + 1 + (k + 1) % 12) for k in range(12)]
        points, faces = irises
        at = len(points)
        points += around_(x, -0.0950, z, 0.0125, 20) + around_(x, -0.0950, z, 0.0142, 20)
        faces += [(at + k, at + 20 + k, at + 20 + (k + 1) % 20, at + (k + 1) % 20) for k in range(20)]
    thing('Huler', *dark, f.material('Øye', (0.001, 0.001, 0.002), rough=1, two_sided=True), on_head(len(dark[0])))
    thing('Pupiller', *dots, f.material('Pupill', (0.92, 0.90, 0.80), glow=1, two_sided=True), on_head(len(dots[0])))
    thing('Iris', *irises, f.material('Iris', (0.16, 0.15, 0.13), glow=1, two_sided=True), on_head(len(irises[0])))

act('Stå', stand())
act('Gå', walk())
act('Løp', run())
act('Raseri', rage())
act('Hugg', chop())
act('Angrep', scare())
bpy.context.scene.frame_end = 96
s.note(HELP)
s.save(OUT)
