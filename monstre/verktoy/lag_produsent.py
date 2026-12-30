"""Bygger Produsenten: romvesenet som styrer showet.

På avstand ser man en i flosshatt og lang kappe. Tett på er alt sammen kropp: hatten er skallen, bremmen er en finne,
kappa er huden, og de hvite hanskene er bare farge. Kappa åpner seg som et sceneteppe, og innsiden kan vise bilder.
Den har ikke bein.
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

EYES = [(m * 0.060, -0.128, 2.190, 0.037) for m in (1, -1)]
SMILE = 0.094                    # halve bredden av smilet
BRIM = (0, 0.035, 2.345)
# Slekten har seks øyne. De fire små sitter der hattebåndet ville vært.
SMALL = [(m * x, y, z, 0.0165) for m in (1, -1) for x, y, z in ((0.036, -0.062, 2.432), (0.092, -0.022, 2.440))]


def lip_line(x):
    """Smilet går opp i begge ender, og litt mer på den ene siden."""
    return 2.040 + 4.6 * x * x + 0.05 * x


def crown(p):
    d = tube(p, [(0, 0.035, 2.30), (0, 0.075, 2.50), (0, 0.150, 2.76)], (0.133, 0.118, 0.170))
    # Toppen er flat og litt innsunket, som på en hatt.
    up = norm((0, 0.28, 1))
    h = (p - vec(0, 0.150, 2.765)) @ up.astype(np.float32)
    r = np.linalg.norm(p - vec(0, 0.150, 2.765) - h[:, None] * up.astype(np.float32), axis=1)
    d = -join(-d, -(h + 0.030 * smooth(0.13, 0.02, r)), 0.035)
    a = np.arctan2(p[:, 0], p[:, 1] - 0.09)
    high = smooth(2.42, 2.60, p[:, 2])
    d = d - 0.013 * np.abs(np.sin(a * 4.5 + 5 * (p[:, 2] - 2.4))) * high - 0.012 * high * np.sin(3 * a + 1)
    for m in (-1, 1):
        for k in range(4):
            # Gjellene på siden av skallen.
            z = 2.475 + 0.052 * k
            d = cut(d, tube(p, [(m * 0.075, -0.035 + 0.02 * k, z + 0.020), (m * 0.145, 0.055 + 0.02 * k, z), (m * 0.125, 0.150 + 0.02 * k, z + 0.012)], (0.004, 0.011, 0.004)), 0.014)
    for x, y, z, r in SMALL:
        d = join(d, ball(p, (x, y, z), (r * 1.35, r * 1.35, r * 1.35)), 0.018)
        d = cut(d, ball(p, (x, y - r * 0.9, z), (r * 1.15, r * 1.1, r * 0.62)), 0.006)
    return d


def brim(p):
    q = p - vec(*BRIM)
    a = np.arctan2(q[:, 0], -q[:, 1])
    r = np.hypot(q[:, 0] * 0.98, q[:, 1] * 0.92)
    wide = 0.262 + 0.010 * np.sin(4 * a + 0.7) + 0.007 * np.sin(9 * a)
    out = np.clip((r - 0.12) / 0.14, 0, 1.2)
    # Bretter seg opp i sidene og ned foran, og kanten bølger.
    h = q[:, 2] - out ** 1.6 * (0.085 * np.sin(a) ** 2 - 0.030 * np.cos(a)) - 0.010 * out ** 2 * np.sin(6 * a + 1)
    return np.maximum(np.abs(h) - (0.017 - 0.008 * out), r - wide) * 0.8


def barbel(m, k=0):
    """To tynne tentakler ved hver munnvik, som hos resten av slekten. De stryker bakover langs kjeven, så de ikke blir et skjegg."""
    if k == 0:
        return [(m * 0.092, -0.112, 2.092), (m * 0.136, -0.120, 2.088), (m * 0.176, -0.085, 2.055), (m * 0.196, -0.060, 1.985), (m * 0.232, -0.075, 1.950)]
    return [(m * 0.082, -0.108, 2.035), (m * 0.118, -0.108, 2.005), (m * 0.138, -0.080, 1.945), (m * 0.146, -0.085, 1.880), (m * 0.176, -0.110, 1.855)]


def barbels(p, m):
    return np.min([tube(p, barbel(m, k), HAIR) for k in range(2)], 0)


HAIR = (0.019, 0.015, 0.0115, 0.008, 0.004)


def face(p):
    d = ball(p, (0, -0.015, 2.150), (0.132, 0.150, 0.215))
    d = join(d, ball(p, (0, -0.075, 1.968), (0.058, 0.066, 0.062)), 0.09)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.075, -0.120, 2.105), (m * 0.122, -0.055, 2.150), (m * 0.120, 0.04, 2.20)], (0.026, 0.030, 0.020)), 0.05)   # kinnbein
        d = cut(d, ball(p, (m * 0.112, -0.105, 2.030), (0.034, 0.060, 0.060)), 0.05)                                                        # hule kinn
        d = join(d, tube(p, [(m * 0.012, -0.158, 2.215), (m * 0.060, -0.160, 2.252), (m * 0.116, -0.098, 2.240)], (0.016, 0.018, 0.010)), 0.035)
        d = cut(d, tube(p, [(m * 0.006, -0.168, 2.150), (m * 0.021, -0.168, 2.100)], (0.0035, 0.0065)), 0.008)                              # nesebor
    for x, y, z, r in EYES:
        q = p - vec(x, y, z)
        d = cut(d, ball(p, (x, y - r * 0.5, z), (r * 1.22, r * 1.2, r * 1.10)), 0.020)
        # Tunge øyelokk. Den kjeder seg litt.
        lid = ball(p, (x, y, z), (r * 1.13, r * 1.13, r * 1.13))
        slope = 0.10 * np.sign(x) * q[:, 0]
        d = join(d, np.maximum(lid, -(q[:, 2] - 0.26 * r + slope)), 0.008)
        d = join(d, np.maximum(lid, q[:, 2] + 0.62 * r), 0.008)
    return d


def head_solid(p):
    d = join(face(p), crown(p), 0.035)
    d = join(d, brim(p), 0.030)
    d = join(d, tube(p, [(0, 0.05, 1.62), (0, 0.045, 1.80), (0, 0.010, 1.99)], (0.085, 0.056, 0.066)), 0.05)
    for m in (-1, 1):
        d = join(d, barbels(p, m), 0.016)
    return d


def slit(p):
    """Åpningen i smilet: over null utenfor, under null inni."""
    x = p[:, 0]
    tall = 0.0175 * np.clip(1 - (x / SMILE) ** 2, 0, 1) ** 0.6
    return np.where(np.abs(x) < SMILE, np.abs(p[:, 2] - lip_line(x)) - tall, np.hypot(np.abs(x) - SMILE, p[:, 2] - lip_line(SMILE)))


def head(p):
    d = head_solid(p)
    near = (np.abs(p[:, 0]) < 0.14) & (np.abs(p[:, 2] - 2.06) < 0.10) & (p[:, 1] < 0.02)
    if near.any():
        q, part = p[near], d[near]
        o = slit(q)
        part = join(part, np.maximum(np.abs(o - 0.004) - 0.0045, part - 0.004), 0.007)      # tynne lepper
        part = cut(part, np.maximum(o, q[:, 1] + 0.035), 0.004)
        d = d.copy()
        d[near] = part
    return d + 0.0022 * (noise(p, (30, 30, 18), 3) - 0.5)


def front(x, z):
    """Hvor ansiktet er, sett forfra."""
    y = np.linspace(-0.26, 0.0, 400, dtype=np.float32)
    d = face(np.stack([np.full(400, x), y, np.full(400, z)], 1).astype(np.float32))
    return float(y[np.argmax(d < 0)])


# --- Kroppen, armene og tentaklene ---

SHOULDER, ELBOW, WRIST = (0.185, 0.030, 1.745), (0.420, 0.030, 1.215), (0.625, -0.010, 0.650)
FWD = norm(np.subtract(WRIST, ELBOW))
PALM = np.array((-1.0, 0, 0)) - FWD * (-FWD[0])
PALM = norm(PALM)
THUMB = np.cross(PALM, FWD)       # mot -Y på venstre hånd
FINGERS = [(0.036, 0.170, 0.165), (0.003, 0.185, 0.180), (-0.030, 0.165, 0.155)]


def finger(i):
    side, a, b = FINGERS[i]
    root = np.array(WRIST) + FWD * 0.115 + THUMB * side
    out = norm(FWD + THUMB * side * 1.2)
    return [tuple(root), tuple(root + out * a), tuple(root + out * (a + b))]


def thumb():
    root = np.array(WRIST) + FWD * 0.045 + THUMB * 0.040
    out = norm(THUMB + FWD * 0.35)
    return [tuple(root), tuple(root + out * 0.105), tuple(root + out * 0.215)]


DIGITS = [finger(0), finger(1), finger(2), thumb()]
LEGLESS = []
for i in range(7):
    w = i / 7 * 2 * pi + 0.2
    c, o = cos(w), sin(w)
    LEGLESS.append([(0.030 * c, 0.05 + 0.030 * o, 1.22), (0.095 * c, 0.05 + 0.09 * o, 0.55), (0.15 * c, 0.05 + 0.14 * o, 0.13), (0.24 * c, 0.05 + 0.22 * o, 0.035), (0.31 * cos(w + 0.45), 0.05 + 0.29 * sin(w + 0.45), 0.045)])
ROPE = (0.058, 0.055, 0.036, 0.022, 0.006)


def flipped(p):
    """Bare den venstre siden er formet. Den høyre er speilet."""
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


def arm(p):
    q = flipped(p)
    d = tube(q, [SHOULDER, ELBOW, WRIST], (0.060, 0.034, 0.024))
    d = join(d, tube(q, [tuple(np.array(ELBOW) * 0.82 + np.array(WRIST) * 0.18), tuple(np.array(ELBOW) * 0.55 + np.array(WRIST) * 0.45)], (0.042, 0.028)), 0.03)
    d = join(d, ball(q, tuple(np.array(WRIST) + FWD * 0.070), (0.040, 0.050, 0.066)), 0.03)
    for g in DIGITS:
        d = join(d, tube(q, g, (0.0165, 0.0125, 0.0030)), 0.014)
        d = join(d, ball(q, g[1], (0.0165, 0.0165, 0.0165)), 0.012)
    return d


def ropes(p):
    d = np.full(len(p), 9, np.float32)
    for t in LEGLESS:
        d = np.minimum(d, tube(p, t, ROPE))
    return d


def trunk(p):
    d = tube(p, [(0, 0.045, 1.72), (0, 0.045, 1.35), (0, 0.055, 0.98)], (0.135, 0.090, 0.088))
    d = join(d, tube(p, [(-0.19, 0.035, 1.735), (0, 0.045, 1.765), (0.19, 0.035, 1.735)], (0.062, 0.085, 0.062)), 0.08)
    d = join(d, tube(p, [(0, 0.05, 1.60), (0, 0.045, 1.80), (0, 0.025, 1.93)], (0.085, 0.052, 0.056)), 0.06)
    for m in (-1, 1):
        for k in range(5):
            z = 1.62 - 0.075 * k
            d = join(d, tube(p, [(m * 0.018, -0.070 + 0.008 * k, z), (m * 0.085, -0.035, z + 0.012), (m * 0.115, 0.05, z + 0.045)], (0.008, 0.011, 0.007)), 0.022)
    return d


def body(p):
    d = join(trunk(p), arm(p), 0.05)
    d = join(d, ropes(p), 0.075)
    return d + 0.005 * (noise(p, (12, 12, 8), 3) - 0.5)


# --- Fargene. Pigmentet etterligner klær: mørke ermer, hvite hansker og en lys skjorte med tre knapper. ---

DARK, WINE = vec(0.085, 0.030, 0.048), vec(0.30, 0.060, 0.095)
PALE, ASH = vec(0.66, 0.70, 0.56), vec(0.27, 0.35, 0.31)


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


def velvet(p):
    """Mørk rød hud med små prikker, som på en blekksprut fra dypet."""
    c = f.mix(DARK, WINE, 0.75 * smooth(0.30, 0.72, 0.6 * noise(p, (9, 9, 3), 3) + 0.4 * noise(p + 4, 30, 2)))
    spots = noise(p + 7, 62, 2)
    return f.mix(c, vec(0.46, 0.13, 0.13), 0.5 * smooth(0.66, 0.76, spots))


def pearl(p):
    c = f.mix(ASH, PALE, smooth(0.28, 0.66, 0.65 * noise(p, 11, 3) + 0.35 * noise(p + 3, 40, 2)))
    c = f.mix(c, vec(0.30, 0.17, 0.24), 0.6 * smooth(0.55, 0.70, noise(p + 13, 13, 3)))
    vein = np.abs(noise(p + 2, 15, 3) - 0.5)
    c = f.mix(c, vec(0.22, 0.13, 0.20), 0.40 * smooth(0.030, 0.004, vein))
    return f.mix(c, vec(0.36, 0.33, 0.28), 0.35 * smooth(0.68, 0.76, noise(p + 9, 70, 2)))


def head_skin(p, n, open_):
    c = pearl(p)
    ragged = 0.020 * (noise(p, 26, 3) - 0.5)
    # Hatten: mørkerødt fra bremmen og opp, med et lyst bånd rett over.
    hat = np.maximum(smooth(0.020, 0.006, brim(p) + ragged * 0.3) * (np.hypot(p[:, 0], p[:, 1] - 0.03) > 0.125), smooth(2.325, 2.345, p[:, 2] + ragged))
    c = f.mix(c, velvet(p), hat)
    for x, y, z, r in SMALL:
        c = f.mix(c, vec(0.50, 0.24, 0.15), 0.7 * smooth(1.9, 1.3, np.linalg.norm(p - vec(x, y, z), axis=1) / r))
    # Rekker av lysorganer oppover skallen.
    c = f.mix(c, vec(0.70, 0.36, 0.14), 0.8 * smooth(0.70, 0.76, noise(p + 5, (46, 46, 24), 2)) * smooth(2.46, 2.54, p[:, 2]) * hat)
    q = p - vec(*BRIM)
    rim = smooth(0.225, 0.262, np.hypot(q[:, 0] * 0.98, q[:, 1] * 0.92)) * (np.abs(q[:, 2]) < 0.13)
    c = f.mix(c, vec(0.60, 0.20, 0.17), 0.7 * rim)
    for x, y, z, r in EYES:
        w = np.hypot((p[:, 0] - x) / 1.0, (p[:, 2] - z) / 1.12) / r
        around = smooth(1.75, 1.10, w + 0.35 * (noise(p, 40, 2) - 0.5)) * (p[:, 1] < -0.04)
        # Sminken renner litt nedover.
        run = smooth(0.012, 0.003, np.abs(p[:, 0] - x + 0.004 * np.sin(p[:, 2] * 90))) * smooth(z - 2.7 * r, z - 1.2 * r, p[:, 2]) * (p[:, 2] < z) * (p[:, 1] < -0.06)
        c = f.mix(c, vec(0.13, 0.035, 0.060), np.maximum(0.90 * around, 0.45 * run))
    o = slit(p)
    lips = smooth(0.013, 0.006, o) * (p[:, 1] < -0.05)
    c = f.mix(c, vec(0.26, 0.035, 0.055), 0.92 * lips)
    deep = np.array(smooth(0.001, -0.002, o) * (head_solid(p) < -0.010))
    c = f.mix(c, vec(0.055, 0.008, 0.012), deep)
    for m in (-1, 1):
        c = f.mix(c, vec(0.13, 0.035, 0.050), 0.95 * smooth(0.012, 0.003, barbels(p, m)) * smooth(2.075, 2.03, p[:, 2]))
    c = f.mix(c, velvet(p), smooth(1.93, 1.86, p[:, 2] + ragged))
    return np.clip(c, 0, 1) * bumps(p, n, pores)[:, None] * (open_ ** 1.15)[:, None]


def body_skin(p, n, open_):
    c = velvet(p)
    ragged = noise(p, 30, 3) - 0.5
    q = flipped(p)
    far = f.along(q, [SHOULDER, ELBOW, WRIST, tuple(np.array(WRIST) + FWD * 0.5)])
    hand = smooth(1.86, 1.93, far + 0.10 * ragged) * (arm(p) < 0.03)
    c = f.mix(c, f.mix(pearl(p), PALE, 0.45), hand)
    tip = np.max([smooth(1.72, 1.90, f.along(q, g)) * (tube(q, g, (0.02, 0.016, 0.008)) < 0.01) for g in DIGITS], 0)
    c = f.mix(c, vec(0.16, 0.06, 0.07), tip * hand)
    # Skjorta: en lys kile foran, med tre mørke knapper.
    wide = 0.075 * smooth(1.18, 1.74, p[:, 2])
    shirt = smooth(0.012, -0.004, np.abs(p[:, 0]) - wide + 0.02 * ragged) * (p[:, 1] < -0.01) * smooth(1.16, 1.24, p[:, 2]) * (arm(p) > 0.02)
    c = f.mix(c, pearl(p + 5), 0.95 * shirt)
    for z in (1.62, 1.51, 1.40):
        c = f.mix(c, vec(0.10, 0.02, 0.03), smooth(0.013, 0.009, np.hypot(p[:, 0], p[:, 2] - z)) * shirt)
    low = smooth(1.05, 0.55, p[:, 2]) * (arm(p) > 0.03)
    c = f.mix(c, f.mix(vec(0.20, 0.075, 0.095), vec(0.44, 0.28, 0.28), smooth(0.4, 0.65, noise(p, 24, 3))), 0.7 * low)
    return np.clip(c, 0, 1) * bumps(p, n, pores)[:, None] * (open_ ** 1.15)[:, None]


# --- Kappa: huden henger i tretten stråler, og kan slås ut som et sceneteppe. ---

RAYS = [(180, 0)] + [(a, o) for a, o in ((163, 13), (138, 31), (111, 52), (83, 75), (54, 99), (24, 124))]   # retning når den er lukket, og hvor langt ut den går når den er åpen
LONG = 1.70
KNEE = 0.45


def root_at(a):
    """Hvor kappa henger, i retning a. 0 er rett fram, og 180 er bak."""
    w = np.radians(a)
    return np.stack([0.262 * np.sin(w), 0.035 - 0.165 * np.cos(w), 1.800 - 0.035 * np.cos(w)], -1)


def ray_frame(a, t, open_, side=1):
    """Retningen til strålen, og hvilken vei innsiden vender."""
    w = radians(a + (180 - a) * t)
    th = radians(open_ * t)
    inward = np.array((-sin(w), cos(w), 0))
    along_ = np.array((-cos(w), -sin(w), 0))
    flare = 0.17 * (1 - t) + 0.10 * t
    d = norm(np.array((0, 0, -1)) * cos(th) + along_ * sin(th) - inward * flare)
    n = norm(inward - d * (inward @ d))
    m = np.stack([d, n, np.cross(d, n)], 1)
    if side < 0:
        m = np.diag((-1, 1, 1)) @ m @ np.diag((1, 1, -1))
    return m


def ray_turn(k, t, side):
    a, o = RAYS[k]
    return Matrix((ray_frame(a, t, o, side) @ ray_frame(a, 0, o, side).T).tolist()).to_quaternion()


def parting(k, side):
    """Når kappa henger, er åpningen videst der armene kommer ut. Strålen knekker utover på midten og inn igjen nederst."""
    a = RAYS[k][0]
    gap = 44 * ((180 - a) / 156) ** 1.5
    m = np.array((side, 1, 1))
    root, d = root_at(a), ray_frame(a, 0, 0)[:, 0]
    knee = root_at(a + gap) + ray_frame(a + gap, 0, 0)[:, 0] * LONG * KNEE
    was, now = Vector((d * m).tolist()), Vector(((knee - root) * m).tolist()).normalized()
    one = was.rotation_difference(now)
    low = Vector(((root + d * LONG - knee) * m).tolist()).normalized()
    return one, one.inverted() @ was.rotation_difference(low)


def cape(cols, rows, inner):
    """Et rutenett fra den ene kanten foran, rundt ryggen og til den andre. Svarer med punkter, flater, bildekoordinater og vekter."""
    angles = np.array([r[0] for r in RAYS][::-1], float)              # 24 .. 180
    u = np.linspace(-1, 1, cols)
    a = 24 + 156 * (1 - np.abs(u))
    collar = 6
    pts, uvs, opened = [], [], []
    weights = {}
    # Hvor hvert punkt er når kappa er slått ut. Bildene på innsiden legges ut fra det, så de er rette når du ser dem.
    hung = lambda k, m: root_at(RAYS[k][0]) * (m, 1, 1)
    unfold = lambda k, m: ray_frame(RAYS[k][0], 1, RAYS[k][1], m) @ ray_frame(RAYS[k][0], 0, RAYS[k][1], m).T
    n = cols * (rows + collar)
    def give(bone, i, w):
        if w > 0.004:
            weights.setdefault(bone, np.zeros(n))[i] += w
    for j in range(rows + collar):
        for i in range(cols):
            at = len(pts)
            m = 1 if u[i] >= 0 else -1
            root = root_at(a[i])
            w = radians(a[i])
            out = np.array((sin(w), -cos(w), 0))
            tail = 'L' if m > 0 else 'R'
            k = np.clip(np.interp(a[i], angles, np.arange(len(angles))), 0, len(angles) - 1)
            lo, part = int(min(k, len(angles) - 2)), k - min(int(k), len(angles) - 2)
            near = abs(2 * (part - 0.5))                                # 1 på en stråle, 0 midt mellom
            mix_ = [] if j < collar else [(len(angles) - 1 - lo, 1 - part), (len(angles) - 2 - lo, part)]
            if j < collar:
                # Kragen: høy bak hodet og lav foran.
                h = 1 - j / collar
                tall = 0.085 + 0.265 * smooth(35, 150, a[i])
                p = root + np.array((0, 0, 1)) * tall * h * (0.90 + 0.10 * near) + out * (0.15 * h ** 1.7 - 0.050 * np.sin(h * pi))
                give('Bryst', at, 1)
                v = -h
            else:
                q = ((j - collar) / (rows - 1))
                v = q
                scallop = 1 - 0.095 * (1 - near ** 2.2)
                pleat = (0.017 * np.sin(np.radians(a[i]) * 17.5) + 0.008 * np.sin(np.radians(a[i]) * 41)) * smooth(0.0, 0.35, q)
                p = root + ray_frame(a[i], 0, 0)[:, 0] * LONG * q * scallop + out * (pleat + 0.055 * np.sin(min(q, 0.35) / 0.35 * pi) * 0.6)
                hold = smooth(0.0, 0.07, q)
                give('Bryst', at, 1 - hold)
                bend = smooth(KNEE - 0.10, KNEE + 0.10, q)
                for index, share in ((lo, 1 - part), (lo + 1, part)):
                    ray = len(angles) - 1 - index
                    name = 'Kappe0' if ray == 0 else f'Kappe{ray}.{tail}'
                    give(f'{name}.0', at, hold * share * (1 - bend))
                    give(f'{name}.1', at, hold * share * bend)
            p = np.array((p[0] * m, p[1], p[2]))
            if inner:
                p = p - np.array((out[0] * m, out[1], 0)) * 0.014
            pts.append(p)
            opened.append(sum((share * (hung(k_, m) + unfold(k_, m) @ (p - hung(k_, m))) for k_, share in mix_), np.zeros(3)) if mix_ else p)
            uvs.append((0.5 + 0.5 * u[i], 1 - max(v, 0) if v >= 0 else 1 + 0.55 * v))
    if inner:
        q = np.array(opened)
        uvs = np.stack([0.5 + q[:, 0] / 3.6, q[:, 2] / 2.7], 1)
    faces = []
    start = collar if inner else 0
    for j in range(start, rows + collar - 1):
        for i in range(cols - 1):
            q = j * cols + i
            faces += [(q, q + cols + 1, q + 1), (q, q + cols, q + cols + 1)] if inner else [(q, q + 1, q + cols + 1), (q, q + cols + 1, q + cols)]
    return np.array(pts), np.array(faces), np.array(uvs), weights


def cape_picture(size=1024):
    """Utsiden av kappa: fløyelsmørk hud med årer langs strålene, og en lysere, slitt kant nederst."""
    v, u = np.meshgrid(np.linspace(0, 1, size, dtype=np.float32), np.linspace(-1, 1, size, dtype=np.float32), indexing='ij')
    v = 1 - v                                                          # 0 øverst
    a = 24 + 156 * (1 - np.abs(u))
    p = np.stack([u * 1.6, v * 0, v * 1.7], -1).reshape(-1, 3).astype(np.float32)
    c = velvet(p * (1.6, 1, 0.55)).reshape(size, size, 3)
    fold = np.sin(np.radians(a) * 17.5)
    c = c * (0.62 + 0.38 * smooth(-1, 0.8, fold))[..., None]
    grain = noise(p, 22, 3).reshape(size, size)
    for angle, _ in RAYS:
        ray = smooth(2.6, 0.5, np.abs(a - angle) + 2.5 * (grain - 0.5))
        c = f.mix(c, vec(0.40, 0.115, 0.13), 0.55 * ray)
    hem = smooth(0.86, 1.0, v + 0.10 * (grain - 0.5))
    c = f.mix(c, vec(0.50, 0.20, 0.17), 0.6 * hem)
    edge = smooth(0.965, 1.0, np.abs(u) + 0.02 * (grain - 0.5))
    c = f.mix(c, vec(0.58, 0.36, 0.15), 0.75 * edge)
    return c


# --- Skjelettet ---

LURE = [(0, -0.015, 2.62), (0, -0.090, 2.90), (0, -0.270, 3.02), (0, -0.440, 2.93), (0, -0.500, 2.74), (0, -0.500, 2.665)]


def bones():
    out = [('Rot', (0, 0.05, 0.9), (0, 0.05, 1.1), None), ('Bryst', (0, 0.05, 1.1), (0, 0.045, 1.75), 'Rot'), ('Hals', (0, 0.045, 1.75), (0, 0.010, 1.98), 'Bryst'),
           ('Hode', (0, 0.010, 1.98), (0, 0.06, 2.45), 'Hals'), ('Kjeve', (0, 0.0, 2.075), (0, -0.13, 1.97), 'Hode')]
    for i in range(4):
        out.append((f'Stilk{i}', LURE[i], LURE[i + 1] if i < 3 else LURE[5], f'Stilk{i - 1}' if i else 'Hode'))
    for name, m in SIDES:
        at = lambda p: (p[0] * m, p[1], p[2])
        out += [(f'Bart.{name}', barbel(m, 1)[0], barbel(m, 1)[3], 'Hode'), (f'Overarm.{name}', at(SHOULDER), at(ELBOW), 'Bryst'), (f'Underarm.{name}', at(ELBOW), at(WRIST), f'Overarm.{name}'),
                (f'Hånd.{name}', at(WRIST), at(tuple(np.array(WRIST) + FWD * 0.11)), f'Underarm.{name}')]
        for i, g in enumerate(DIGITS):
            out += [(f'Finger{i}.{name}.0', at(g[0]), at(g[1]), f'Hånd.{name}'), (f'Finger{i}.{name}.1', at(g[1]), at(g[2]), f'Finger{i}.{name}.0')]
    for i, t in enumerate(LEGLESS):
        out += [(f'Tentakkel{i}.0', t[0], t[1], 'Rot'), (f'Tentakkel{i}.1', t[1], t[2], f'Tentakkel{i}.0'), (f'Tentakkel{i}.2', t[2], t[4], f'Tentakkel{i}.1')]
    for k, (a, o) in enumerate(RAYS):
        for name, m in SIDES if k else (('', 1),):
            root = root_at(a) * (m, 1, 1)
            d = ray_frame(a, 0, o)[:, 0] * (m, 1, 1)
            own = f'Kappe{k}.{name}' if k else 'Kappe0'
            mid = root + d * LONG * KNEE
            out += [(f'{own}.0', tuple(root), tuple(mid), 'Bryst'), (f'{own}.1', tuple(mid), tuple(root + d * LONG), f'{own}.0')]
    return out


def head_weights(p):
    z = p[:, 2]
    top = smooth(1.86, 1.98, z)
    low = 1 - smooth(1.70, 1.84, z)
    under = smooth(0.006, -0.006, z - lip_line(np.clip(p[:, 0], -SMILE, SMILE)))
    jaw = under * smooth(0.02, -0.07, p[:, 1]) * smooth(1.895, 1.945, z) * smooth(0.135, 0.100, np.abs(p[:, 0]))
    out = {'Kjeve': top * jaw, 'Hals': (1 - top) * (1 - low), 'Bryst': low}
    rest = top * (1 - jaw)
    for name, m in SIDES:
        mine = np.max([smooth(0.012, 0.003, tube(p, barbel(m, k), HAIR)) * smooth(0.7, 1.5, f.along(p, barbel(m, k))) for k in range(2)], 0) * (p[:, 0] * m > 0)
        out['Kjeve'] = out['Kjeve'] * (1 - mine)
        rest = np.maximum(rest, 0) * (1 - mine)
        out[f'Bart.{name}'] = mine
    out['Hode'] = rest
    return out


def body_weights(p):
    q = flipped(p)
    out = {}
    d = trunk(p)
    chain = [SHOULDER, ELBOW, WRIST, tuple(np.array(WRIST) + FWD * 0.11)]
    at = f.along(q, chain)
    limb = smooth(0.0, 0.05, d - arm(p)) * smooth(0.02, 0.10, at + (q[:, 0] - 0.185) * 2)
    limb = np.where(q[:, 0] > 0.20, np.maximum(limb, smooth(0.20, 0.25, q[:, 0])), limb) * (ropes(p) > arm(p))
    shares = {'Overarm': 1 - smooth(0.88, 1.12, at), 'Underarm': smooth(0.88, 1.12, at) * (1 - smooth(1.92, 2.08, at)), 'Hånd': smooth(1.92, 2.08, at)}
    each = np.array([tube(q, g, (0.0165, 0.0125, 0.003)) for g in DIGITS])
    which = each.argmin(0)
    beyond = np.zeros(len(p))
    digits = {}
    for i, g in enumerate(DIGITS):
        axis = norm(np.subtract(g[1], g[0])).astype(np.float32)
        t = (q - vec(*g[0])) @ axis
        mine = (which == i) * smooth(-0.010, 0.022, t) * (at > 1.9) * smooth(0.02, 0.008, each[i])
        joint = smooth(0.85, 1.15, f.along(q, g))
        digits[i] = (mine * (1 - joint), mine * joint)
        beyond += mine
    for name, m in SIDES:
        here = limb * (p[:, 0] * m > 0)
        for part in ('Overarm', 'Underarm'):
            out[f'{part}.{name}'] = here * shares[part]
        out[f'Hånd.{name}'] = here * shares['Hånd'] * (1 - beyond)
        for i, (a, b) in digits.items():
            out[f'Finger{i}.{name}.0'], out[f'Finger{i}.{name}.1'] = here * shares['Hånd'] * a, here * shares['Hånd'] * b
    rest = 1 - limb
    low = smooth(1.12, 0.62, p[:, 2]) * rest
    near = np.array([tube(p, t, ROPE) for t in LEGLESS])
    w = np.exp(-np.maximum(near - near.min(0), 0) / 0.010)
    w /= w.sum(0)
    for i, t in enumerate(LEGLESS):
        a = f.along(p, t)
        one, two = smooth(0.8, 1.2, a), smooth(1.8, 2.2, a)
        for k, share in enumerate((1 - one, one * (1 - two), two)):
            out[f'Tentakkel{i}.{k}'] = low * w[i] * share
    rest = rest * (1 - smooth(1.12, 0.62, p[:, 2]))
    chest, neck = smooth(1.05, 1.25, p[:, 2]), smooth(1.76, 1.90, p[:, 2])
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


def stalk():
    path = np.array(LURE, float)
    t = np.linspace(0, len(path) - 1, 22)
    spine = np.stack([np.interp(t, np.arange(len(path)), path[:, i]) for i in range(3)], 1)
    for _ in range(3):
        spine[1:-1] = (spine[:-2] + 2 * spine[1:-1] + spine[2:]) / 4
    points, faces = [], []
    for i, c in enumerate(spine):
        way = norm(spine[min(i + 1, 21)] - spine[max(i - 1, 0)])
        up = np.cross(way, (1, 0, 0))
        r = 0.0165 * (1 - i / 21) + 0.0055 + 0.002 * (i % 3 == 0)
        for k in range(6):
            a = k / 6 * 2 * pi
            points.append(c + r * (cos(a) * np.array((1, 0, 0)) + sin(a) * up))
    for i in range(21):
        for k in range(6):
            a, b = i * 6 + k, i * 6 + (k + 1) % 6
            faces += [(a, b, b + 6), (a, b + 6, a + 6)]
    at = f.along(np.array(points, np.float32), LURE)
    w = {}
    for i in range(4):
        low = 1 if i == 0 else smooth(i - 0.5, i + 0.5, at)
        high = 0 if i == 3 else smooth(i + 0.5, i + 1.5, at)
        w[f'Stilk{i}'] = (low - high) * np.ones(len(points))
    return points, faces, w


# --- Bevegelsene ---

def rest_turn(b, q):
    rest = b.bone.matrix_local.to_quaternion()
    b.rotation_quaternion = rest.inverted() @ q @ rest


def hand_rest(m):
    fwd, palm = FWD * (m, 1, 1), PALM * (m, 1, 1)
    return np.stack([fwd, palm, np.cross(fwd, palm)], 1)


def pose(rig, frame, turns, open_=0.0, ripple=0.0, hands=None, jaw=0.0, lure=(0, 0), drop=(0, 0, 0)):
    """hands er {side: (sted, fingrenes retning, håndflatens retning, [bøy for hver finger])}. open_ er hvor åpen kappa er."""
    pb = rig.pose.bones
    for b in pb:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)
    pb['Rot'].location = pb['Rot'].bone.matrix_local.to_quaternion().inverted() @ Vector(drop)
    for name, t in turns.items():
        s.turn_bone(pb[name], *t)
    s.turn_bone(pb['Kjeve'], jaw)
    for i in range(4):
        s.turn_bone(pb[f'Stilk{i}'], lure[0] * (1 + 0.3 * i), 0, lure[1] * (1 + 0.3 * i))
    w = ripple
    for i in range(7):
        for k in range(3):
            s.turn_bone(pb[f'Tentakkel{i}.{k}'], 3.5 * (k + 1) * sin(w + i * 1.9 - k), 3.5 * (k + 1) * cos(w + i * 1.3 - k), 0)
    for k in range(len(RAYS)):
        for name, m in SIDES if k else (('', 1),):
            own = f'Kappe{k}.{name}' if k else 'Kappe0'
            t = np.clip(open_ * 1.0, 0, 1.06) if k else 0
            sway = Quaternion((1, 0, 0), radians((1.0 + 1.5 * open_) * sin(w + k * 0.8 + (m < 0)))) @ Quaternion((0, 1, 0), radians(m * (0.8 + 2.0 * open_) * sin(w + k * 0.6)))
            knee, tip = parting(k, m)
            held = float(np.clip(1 - 2.2 * open_, 0, 1))
            rest_turn(pb[f'{own}.0'], sway @ ray_turn(k, t, m) @ Quaternion().slerp(knee, held))
            rest_turn(pb[f'{own}.1'], Quaternion().slerp(tip, held) @ Quaternion((1, 0, 0), radians((2.0 + 3 * open_) * sin(w - 1.1 + k * 0.8))))
    bpy.context.view_layer.update()
    for name, m in SIDES:
        if not hands or name not in hands:
            continue
        target, fwd, palm, curl, *pull = hands[name]
        hand = s.place_hand(rig, name, target, pull[0] if pull else (0, 0.5, -0.6))
        bpy.context.view_layer.update()
        fwd = norm(fwd)
        palm = norm(np.asarray(palm, float) - fwd * (np.asarray(palm, float) @ fwd))
        turn = Matrix((np.stack([fwd, palm, np.cross(fwd, palm)], 1) @ hand_rest(m).T).tolist()).to_quaternion()
        hand.matrix = Matrix.LocRotScale(hand.matrix.to_translation(), turn @ hand.bone.matrix_local.to_quaternion(), None)
        axis = Vector((np.cross(FWD, PALM) * (1, m, m) if m < 0 else np.cross(FWD, PALM)).tolist()) if m > 0 else Vector(np.cross(FWD * (-1, 1, 1), PALM * (-1, 1, 1)).tolist())
        for i in range(4):
            c = curl[i] if isinstance(curl[i], tuple) else (curl[i], curl[i] * 1.15)
            for j in (0, 1):
                rest_turn(pb[f'Finger{i}.{name}.{j}'], Quaternion(axis, radians(c[j])))
    for b in pb:
        b.keyframe_insert('rotation_quaternion', frame=frame)
        if b.name == 'Rot':
            b.keyframe_insert('location', frame=frame)


def clip(rig, name):
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act


REST = lambda m, tap=0, z=0: ((m * 0.045, -0.330, 1.330 + z + m * 0.012), (-m * 0.72, -0.25, -0.62), (0, 0.55, 0.55 * -1), [26 + tap, 30, 36, 18], (0, -1.5, -1.3))


def hands_of(fn):
    return {name: fn(m) for name, m in SIDES}


def standing(rig):
    """Står helt rolig. Bare fingrene, lyset på stilken og kappa rører seg."""
    clip(rig, 'Stå')
    for j in range(17):
        w = 2 * pi * j / 16
        tap = lambda m: 9 * max(0, sin(4 * w + m))
        pose(rig, j * 8, {'Bryst': (1.2 * sin(w), 0, 1.5 * sin(w)), 'Hals': (4, 0, -2 * sin(w)), 'Hode': (3 + 1.5 * sin(w + 1), 3 * sin(w), 5 * sin(w - 0.6)), 'Bart.L': (0, 3 * sin(2 * w), 0), 'Bart.R': (0, 3 * sin(2 * w + 1), 0)},
             0.02 + 0.015 * sin(w), w, hands_of(lambda m: REST(m, tap(m), 0.006 * sin(w))), 0, (4 * sin(w + 0.5), 5 * sin(w)))


def framing(rig):
    """Lager et bilde av fingrene, og ser på deg gjennom det."""
    clip(rig, 'Ramme')
    def look(m, wide):
        # Høyre hånd er nede til venstre i bildet, og venstre hånd oppe til høyre.
        at = (m * (0.325 + wide), -0.46, 2.135 + m * 0.180)
        return at, (-m, 0, 0), (0, -m, 0), [(0, 0), (82, 95), (86, 98), (-22, -10)], (0, 0.2, -0.6)
    for frame, up, wide in ((0, 0, 0), (12, 0.45, 0.08), (22, 1, 0.05), (34, 1, 0.0), (48, 1, 0.012), (66, 1, -0.012), (84, 1, 0.0), (96, 1, 0.05)):
        lean = min(1, up)
        def h(m):
            a, b = REST(m), look(m, wide)
            t = smooth(0, 1, up)
            mixed = lambda p, q: tuple(np.asarray(p, float) * (1 - t) + np.asarray(q, float) * t)
            curl = [tuple(np.asarray(x if isinstance(x, tuple) else (x, x * 1.15), float) * (1 - t) + np.asarray(y, float) * t) for x, y in zip(a[3], b[3])]
            return mixed(a[0], b[0]), mixed(a[1], b[1]), mixed(a[2], b[2]), curl, b[4]
        pose(rig, frame, {'Bryst': (3 * lean, 0, 0), 'Hals': (5, 0, 0), 'Hode': (-2 + 3 * lean, 9 * sin(frame / 18) * lean, 0)}, 0.05 + 0.05 * lean, frame / 15, {n: h(m) for n, m in SIDES}, 0, (-3 * lean, 12 * lean))


def showing(rig):
    """Slår ut kappa som et sceneteppe, og viser fram det som er på innsiden."""
    clip(rig, 'Vis')
    for frame, o in ((0, 0), (7, -0.0), (14, 0.22), (22, 0.62), (30, 1.0), (36, 1.045), (46, 0.99), (66, 1.0), (86, 1.01), (106, 1.0), (126, 0.99)):
        t = smooth(0, 1, o)
        def h(m):
            a = REST(m)
            b = ((m * 0.80, -0.36, 1.93), (m * 0.72, -0.25, 0.50), (0, -0.85, 0.5), [4, 9, 16, 4])
            mixed = lambda p, q: tuple(np.asarray(p, float) * (1 - t) + np.asarray(q, float) * t)
            return mixed(a[0], b[0]), mixed(a[1], b[1]), mixed(a[2], b[2]), [x * (1 - t) + y * t for x, y in zip(a[3], b[3])], (0, 0.3, -0.8)
        pose(rig, frame, {'Bryst': (-7 * t, 0, 0), 'Hals': (-3 * t, 0, 0), 'Hode': (8 * t, 0, 4 * sin(frame / 20) * t)}, o, frame / 14, {n: h(m) for n, m in SIDES}, 9 * t, (6 * t, 5 * sin(frame / 12)))


def clapping(rig):
    """Klapper sakte, med bare to fingre mot håndflaten."""
    clip(rig, 'Klapp')
    for j in range(9):
        hit = j % 2
        def h(m):
            if m > 0:
                return (0.085, -0.40, 1.50), (-0.35, -0.55, 0.75), (-0.9, 0.0, -0.4), [8, 8, 12, 0], (0, -1.2, -1.3)
            return (-0.10 - 0.13 * (1 - hit), -0.42, 1.55 + 0.05 * (1 - hit)), (0.55, -0.45, 0.70), (0.85, 0, -0.5), [6 + 10 * hit, 6 + 10 * hit, 60, 25], (0, -1.2, -1.3)
        pose(rig, j * 11, {'Hals': (4, 0, 0), 'Hode': (4 + 2 * hit, 8, 0)}, 0.07, j * pi / 4, {n: h(m) for n, m in SIDES}, 0, (4 * sin(j * pi / 4), 5 * cos(j * pi / 4)))


def leaning(rig):
    """Bøyer seg ned til deg fra full høyde, og smilet åpner seg mer enn det burde."""
    clip(rig, 'Bøy')
    for frame, b, jaw in ((0, 0, 0), (16, 0.35, 0), (34, 1, 0), (58, 1.02, 0), (68, 1.04, 26), (80, 1.03, 31), (100, 1, 29), (112, 1, 0), (128, 1, 0)):
        t = smooth(0, 1, min(b, 1))
        def h(m):
            a = REST(m)
            c = ((m * 0.30, -0.98, 0.98), (-m * 0.35, -0.75, 0.35), (-m * 0.4, -0.5, -0.8), [14, 20, 26, 6])
            mixed = lambda p, q: tuple(np.asarray(p, float) * (1 - t) + np.asarray(q, float) * t)
            return mixed(a[0], c[0]), mixed(a[1], c[1]), mixed(a[2], c[2]), [x * (1 - t) + y * t for x, y in zip(a[3], c[3])], (0, 0.5, -0.4)
        pose(rig, frame, {'Bryst': (50 * t, 0, 0), 'Hals': (12 * t, 0, 0), 'Hode': (-46 * t, 12 * t, 0)}, 0.05 + 0.10 * t, frame / 16, {n: h(m) for n, m in SIDES}, jaw, (7 * t, 9 * t), (0, 0.10 * t, 0))


HELP = """Dette er Produsenten. Den er rundt 2,8 meter høy, og ser mot -Y.

Bevegelsene heter Stå, Ramme (lager et bilde av fingrene), Vis (slår ut kappa), Klapp og Bøy (lener seg ned og åpner smilet).
Kappe er utsiden av kappa, og Skjerm er innsiden, der spillet viser bilder. Lykt er det røde lyset på stilken.
Ikke gi nytt navn til knokler, deler eller bevegelser.
"""


def make():
    s.clean()
    rig = s.rig_of(bones())
    size = 1024 if QUICK else 2048
    pts, faces = f.surface(head, (-0.30, -0.27, 1.72), (0.30, 0.38, 2.90), 0.009 if QUICK else 0.0062)
    faces = faces[pts[faces].mean(1)[:, 2] > 1.80]
    used, back = np.unique(faces, return_inverse=True)
    mesh = f.make_mesh('Hode', pts[used], back.reshape(faces.shape), 7600)
    mesh.data.materials.append(f.material('Hodehud', image=f.picture('Hodehud', f.paint(mesh, size, head, head_skin)), rough=0.3))
    f.bind(mesh, rig, head_weights(f.points_of(mesh.data)))
    pts, faces = f.surface(body, (-0.92, -0.32, -0.02), (0.92, 0.42, 1.95), 0.014 if QUICK else 0.0095)
    mesh = f.make_mesh('Kropp', pts, faces, 6400)
    mesh.data.materials.append(f.material('Hud', image=f.picture('Hud', f.paint(mesh, 1024, body, body_skin)), rough=0.3))
    f.bind(mesh, rig, body_weights(f.points_of(mesh.data)))
    pts, faces, uvs, w = cape(65, 13, False)
    mesh = plain('Kappe', pts, faces, uvs)
    mesh.data.materials.append(f.material('Kappehud', image=f.picture('Kappehud', cape_picture()), rough=0.4, two_sided=True))
    f.bind(mesh, rig, w)
    pts, faces, uvs, w = cape(65, 13, True)
    used, back = np.unique(faces, return_inverse=True)
    mesh = plain('Skjerm', pts[used], back.reshape(faces.shape), uvs[used])
    mesh.data.materials.append(f.material('Skjerm', (0.05, 0.02, 0.03), rough=0.4))
    f.bind(mesh, rig, {k: v[used] for k, v in w.items()})
    pts, faces, jaw = teeth()
    mesh = plain('Tenner', pts, faces, np.full((len(pts), 2), 0.5))
    mesh.data.materials.append(f.material('Tann', image=f.picture('Tann', np.tile(vec(0.80, 0.77, 0.66), (8, 8, 1))), rough=0.2))
    f.bind(mesh, rig, {'Hode': (~jaw).astype(float), 'Kjeve': jaw.astype(float)})
    pts, faces = [], []
    for x, y, z, r in EYES + SMALL:
        a, b = sphere((x, y, z), r, *((10, 16) if r > 0.02 else (6, 10)))
        faces += [tuple(i + len(pts) for i in q) for q in b]
        pts += a
    mesh = plain('Øyne', pts, faces)
    mesh.data.materials.append(f.material('Øye', (0.95, 0.5, 0.1), glow=0.6))
    f.bind(mesh, rig, {'Hode': np.ones(len(pts))})
    pts, faces, w = stalk()
    mesh = plain('Stilk', pts, faces, np.full((len(pts), 2), 0.5))
    mesh.data.materials.append(f.material('Stilkhud', image=f.picture('Stilkhud', np.tile(vec(0.22, 0.06, 0.075), (8, 8, 1))), rough=0.3))
    f.bind(mesh, rig, w)
    pts, faces = sphere(LURE[5], 0.026, 8, 12)
    mesh = plain('Lykt', pts, faces)
    mesh.data.materials.append(f.material('Lykt', (1.0, 0.03, 0.02), glow=1))
    f.bind(mesh, rig, {'Stilk3': np.ones(len(pts))})
    for move in (standing, framing, showing, clapping, leaning):
        move(rig)
    s.note(HELP)
    s.save(OUT)


make()
