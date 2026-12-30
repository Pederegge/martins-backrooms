"""Bygger Produsenten: romvesenet som styrer showet, som en moderne Hollywood-produsent.

En tung filmmogul fra 80-tallet: bred, med mage og tykke armer, i mørkelilla silkeskjorte med brettede ermer og vinrøde bukseseler,
med store, gullkantede briller med tonet glass, svarte bukser og svarte skinnsko. Finnene på hodet er strøket bakover som en
gelet sveis med grå tinninger. Seks øyne under tunge, sinte bryn, sammenbitte tenner, arr over det ene øyet, tung gullklokke,
ringer, ørepropp med rødt opptakslys, og en utent sigar som kan slås av.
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
import lag_romvesen as kin   # huden, sugekoppene og gapet er det samme som på dem som kikker ned på deg
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
QUICK = '--rask' in sys.argv
FACE = int(os.environ.get('ANSIKT', 4))   # 4 er den Peder valgte. Forslagene var 1 piggene, 2 sugemunnen og 3 håret som reiser seg
MOUTH, HAIR = {4: (1, 2)}.get(FACE, (FACE, FACE))   # munnen fra den første, håret fra den andre. Når den er sint, blir munnen som på den tredje, se mouth()
SIDES = (('L', 1), ('R', -1))


def norm(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


# --- Hodet ---

EYES = [(0.063, -0.126, 2.184, 0.042), (-0.062, -0.128, 2.180, 0.035)]   # det ene øyet er større og står ut. Den er ikke helt i balanse
SMILE = {1: 0.094, 2: 0.060, 3: 0.108}[MOUTH]    # halve bredden av munnen
TALL = {1: 0.0300, 2: 0.0, 3: 0.0400}[MOUTH]     # halve høyden av den
GAPE, SCALE = (0, -0.176, 2.036), 0.56             # sugemunnen, i målene til romvesenene
# Slekten har seks øyne. De fire små sitter i panna, rett under solbrillene.
SMALL = [(m * x, y, z, r) for m in (1, -1) for x, y, z, r in ((0.036, -0.145, 2.292, 0.0140), (0.084, -0.122, 2.300, 0.0125))]


def lip_line(x):
    """Tennene er bitt sammen, og munnen går ned i begge ender og litt opp på den ene siden."""
    return 2.040 - (2.6 if MOUTH == 1 else 1.2) * x * x + (0.20 if MOUTH == 1 else 0.05) * x


def curved(points, steps=4):
    """Samme linje, men i myke buer i stedet for knekk i hvert ledd."""
    g = np.array([points[0], *points, points[-1]], float)
    t = np.linspace(0, 1, steps, endpoint=False)[:, None]
    out = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(g, g[1:], g[2:], g[3:])]
    return [tuple(v) for v in np.concatenate(out + [g[-1:]])]


def spine(i):
    """Piggene: lange, spisse horn strøket bakover i tre rader, som en gelet sveis laget av kniver."""
    row, side = divmod(i, 5)
    a = (side - 2) / 2
    x, up = 0.108 * a, 1 - a * a
    root = ((-0.075 + 0.05 * abs(a), 2.335 + 0.028 * up), (0.025, 2.335 + 0.040 * up), (0.105, 2.265 + 0.030 * up))[row]
    long = (0.300, 0.260, 0.200)[row] * (0.80 + 0.35 * up)
    rise = (0.26, 0.10, -0.16)[row]
    return [(x, root[0], root[1] - 0.03), (x * 1.12, root[0] + long * 0.45, root[1] + 0.022 + long * rise * 0.7), (x * 1.50 + 0.012 * a, root[0] + long, root[1] + long * rise)]


def strand(i):
    """Tynne, fete tjafser gredd stramt bakover en rygget skalle, samlet i en hale."""
    a = (i - 4) / 4
    x = 0.120 * a
    top = 2.374 - 0.082 * a * a + 0.006 * (i % 2)
    return [(x * 0.80, -0.104 + 0.085 * a * a, top - 0.045), (x, -0.040 + 0.05 * a * a, top + 0.010), (x * 1.06, 0.080, top - 0.022), (x * 0.80, 0.145 - 0.02 * a * a, 2.262 - 0.03 * abs(a)), (x * 0.20, 0.176, 2.200),
            (0.020 * sin(i * 2.1), 0.215 + 0.010 * cos(i * 1.7), 2.090), (0.034 * sin(i * 2.1), 0.200 + 0.02 * cos(i * 1.7), 1.945 - 0.03 * (i % 3))]


def flame(i):
    """Håret står rett opp og til alle kanter, som om den nettopp har røsket i det."""
    row, side = divmod(i, 6)
    a = (side - 2.5) / 2.5
    x = 0.108 * a
    y = (-0.072 + 0.05 * abs(a), 0.010, 0.090)[row]
    top = 2.352 - 0.060 * a * a - (0, 0, 0.035)[row]
    w = i * 2.399
    long = 0.175 + 0.075 * sin(w * 1.7)
    lean = 0.055 * sin(w), 0.040 * cos(w) + (-0.030, 0.030, 0.090)[row]
    return [(x, y, top - 0.03), (x * 1.18 + lean[0] * 0.2, y + lean[1] * 0.3, top + long * 0.38), (x * 1.55 - lean[0] * 0.5, y + lean[1] * 0.8, top + long * 0.72), (x * 1.75 + lean[0], y + lean[1] * 1.5, top + long)]


LOCKS = [spine(i) for i in range(15)] if HAIR == 1 else [strand(i) for i in range(9)] if HAIR == 2 else [flame(i) for i in range(18)]
THICK = {1: (0.029, 0.018, 0.0015), 2: (0.012, 0.0195, 0.0190, 0.0175, 0.0150, 0.0140, 0.0030), 3: (0.027, 0.021, 0.013, 0.002)}[HAIR]


LOCKS, THICK = [curved(g) for g in LOCKS], np.interp(np.arange(4 * len(THICK) - 3) / 4, np.arange(len(THICK)), THICK)


def hair(p):
    d = np.full(len(p), 9, np.float32)
    near = p[:, 2] > 1.9
    for g in LOCKS:
        d[near] = np.minimum(d[near], tube(p[near], g, THICK))
    return d


SCAR = [(0.094, -0.140, 2.268), (0.084, -0.176, 2.225), (0.098, -0.148, 2.140), (0.112, -0.128, 2.085)]


def face(p):
    d = ball(p, (0, -0.010, 2.175), (0.144, 0.152, 0.198))
    d = join(d, tube(p, [(-0.108, 0.000, 2.020), (-0.066, -0.070, 1.962), (0, -0.098, 1.952), (0.066, -0.070, 1.962), (0.108, 0.000, 2.020)], (0.058, 0.066, 0.066, 0.066, 0.058)), 0.06)
    d = join(d, tube(p, [(-0.095, 0.02, 1.965), (0, -0.075, 1.905), (0.095, 0.02, 1.965)], (0.050, 0.052, 0.050)), 0.045)     # tung hals under haka
        # bred, sikker kjeve
    d = join(d, ball(p, (0, -0.152, 1.945), (0.042, 0.028, 0.028)), 0.03)                                                        # hake
    d = cut(d, ball(p, (0, -0.184, 1.945), (0.006, 0.012, 0.018)), 0.014)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.080, -0.118, 2.112), (m * 0.128, -0.055, 2.150), (m * 0.124, 0.04, 2.18)], (0.028, 0.032, 0.022)), 0.045)   # kinnbein
        d = cut(d, ball(p, (m * 0.134, -0.105, 2.055), (0.016, 0.036, 0.036)), 0.05)
        d = join(d, ball(p, (m * 0.092, -0.070, 1.985), (0.050, 0.055, 0.052)), 0.05)      # tunge kinn
        d = cut(d, tube(p, [(m * 0.098, -0.135, 2.108), (m * 0.120, -0.128, 2.062), (m * 0.116, -0.12, 2.02)], (0.003, 0.004, 0.002)), 0.016)      # smilerynke
        d = join(d, tube(p, [(m * 0.010, -0.170, 2.206), (m * 0.062, -0.170, 2.242), (m * 0.130, -0.094, 2.288)], (0.024, 0.027, 0.014)), 0.022)
        d = cut(d, tube(p, [(m * 0.007, -0.172, 2.140), (m * 0.022, -0.168, 2.098)], (0.0035, 0.0065)), 0.008)
        d = join(d, tube(p, [(m * 0.132, 0.010, 2.10), (m * 0.156, 0.035, 2.17), (m * 0.146, 0.060, 2.215)], (0.012, 0.016, 0.007)), 0.018)      # små finner som ører
    # Årene i tinningen og over panna er hovne.
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.118, -0.085, 2.262), (m * 0.137, -0.050, 2.292), (m * 0.128, -0.020, 2.325), (m * 0.136, 0.020, 2.345)], (0.004, 0.0062, 0.0058, 0.004)), 0.007)
        d = join(d, tube(p, [(m * 0.137, -0.050, 2.292), (m * 0.146, -0.010, 2.285), (m * 0.143, 0.030, 2.300)], (0.005, 0.0045, 0.003)), 0.007)
    d = join(d, tube(p, [(0.006, -0.160, 2.250), (0.015, -0.152, 2.290), (0.002, -0.128, 2.332)], (0.004, 0.0060, 0.004)), 0.007)
    # To dype rynker mellom brynene, og et arr over det ene øyet.
    for m in (-1, 1):
        d = cut(d, tube(p, [(m * 0.010, -0.176, 2.205), (m * 0.013, -0.172, 2.250)], (0.003, 0.002)), 0.012)
    d = cut(d, tube(p, SCAR, (0.002, 0.0045, 0.0045, 0.002)), 0.008)
    for x, y, z, r in SMALL:
        d = join(d, ball(p, (x, y, z), (r * 1.4,) * 3), 0.016)
        d = cut(d, ball(p, (x, y - r * 0.9, z), (r * 1.2, r * 1.1, r * 0.72)), 0.006)
    for x, y, z, r in EYES:
        q = p - vec(x, y, z)
        d = cut(d, ball(p, (x, y - r * 0.5, z), (r * 1.22, r * 1.2, r * 1.10)), 0.020)
        lid = ball(p, (x, y, z), (r * 1.13, r * 1.13, r * 1.13))
        d = join(d, np.maximum(lid, -(q[:, 2] - 0.40 * r - 0.52 * np.sign(x) * q[:, 0])), 0.008)
        d = join(d, np.maximum(lid, q[:, 2] + 0.66 * r), 0.008)
    return d


def head_solid(p):
    d = join(face(p), hair(p), 0.010)
    return join(d, tube(p, [(0, 0.045, 1.60), (0, 0.045, 1.80), (0, 0.020, 2.00)], (0.168, 0.142, 0.132)), 0.06)


def slit(p):
    """Åpningen i smilet: over null utenfor, under null inni."""
    x = p[:, 0]
    if not TALL:
        return np.full(len(p), 9, np.float32)
    tall = TALL * (1 + (0.35 if MOUTH == 1 else 0.10) * x / SMILE) * np.clip(1 - (x / SMILE) ** 2, 0, 1) ** 0.6
    return np.where(np.abs(x) < SMILE, np.abs(p[:, 2] - lip_line(x)) - tall, np.hypot(np.abs(x) - SMILE, p[:, 2] - lip_line(SMILE)))


def to_kin(p):
    return (p - vec(*GAPE)) / SCALE + vec(0, -0.44, kin.CENTRE[1])


def tendons(p):
    d = np.full(len(p), 9, np.float32)
    for m in (-1, 1):
        for x, r_ in ((0.052, 0.013), (0.098, 0.011)):
            d = np.minimum(d, tube(p, [(m * (x + 0.012), -0.075 + x * 0.6, 1.945), (m * x, -0.088 + x * 0.5, 1.850), (m * x * 0.8, -0.104 + x * 0.5, 1.700)], (r_ * 0.8, r_, r_ * 0.8)))
    return d


def head(p):
    d = join(head_solid(p), tendons(p), 0.020)
    if MOUTH == 2:
        near = (np.abs(p[:, 0]) < 0.13) & (np.abs(p[:, 2] - GAPE[2]) < 0.12) & (p[:, 1] < 0.0)
        if near.any():
            d = d.copy()
            d[near] = kin.gape(d[near] / SCALE, to_kin(p[near])) * SCALE
        return d + 0.0016 * (noise(p, (30, 30, 18), 3) - 0.5)
    near = (np.abs(p[:, 0]) < 0.15) & (np.abs(p[:, 2] - 2.045) < 0.11) & (p[:, 1] < 0.02)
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

SHOULDER, ELBOW, WRIST = (0.335, 0.045, 1.675), (0.490, 0.055, 1.245), (0.560, -0.045, 0.835)
FWD = norm(np.subtract(WRIST, ELBOW))
PALM = np.array((-1.0, 0, 0)) - FWD * (-FWD[0])
PALM = norm(PALM)
THUMB = np.cross(PALM, FWD)       # mot -Y på venstre hånd
FINGERS = [(0.052, 0.125, 0.115), (0.003, 0.137, 0.125), (-0.046, 0.120, 0.105)]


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
ROUND = (0.0245, 0.0205, 0.0062)      # fingrene ender i klør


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
    d = tube(q, [at_arm(0.12), at_arm(0.34), at_arm(0.70), at_arm(1.0), tuple(np.array(WRIST) + FWD * 0.05)], (0.074, 0.078, 0.058, 0.046, 0.048))
    r = q - vec(*(np.array(WRIST) + FWD * 0.075))
    flat = np.stack([r @ FWD.astype(np.float32), r @ PALM.astype(np.float32), r @ THUMB.astype(np.float32)], 1)
    d = join(d, ball(flat, (0, 0, 0), (0.080, 0.036, 0.070)), 0.03)
    for g in DIGITS:
        d = join(d, tube(q, g, ROUND), 0.010)
        d = join(d, ball(q, g[1], (0.0232,) * 3), 0.008)
        d = join(d, ball(q, g[2], (0.0170,) * 3), 0.010)
    return d + 0.0016 * (noise(p, (40, 40, 30), 3) - 0.5)


# --- Klærne: åpen silkeskjorte, svarte bukser og svarte skinnsko ---

HIP, KNEE_, ANKLE, TOE = (0.130, 0.055, 1.02), (0.160, 0.030, 0.555), (0.175, 0.070, 0.105), (0.200, -0.160, 0.045)
WAIST = 1.045
OPEN_TO = 1.450                  # så langt ned er skjorta åpen


def flank(p):
    """Bred brystkasse og tung nakke. y er strukket, så den er flatere enn den er bred."""
    q = (p - vec(0, 0.050, 0)) * vec(1, 1.26, 1)
    d = tube(q, [(0, 0, 1.58), (0, 0, 1.42), (0, 0, 1.22), (0, 0, 1.04)], (0.284, 0.300, 0.300, 0.250)) / 1.10
    d = join(d, ball(p, (0, -0.085, 1.250), (0.250, 0.190, 0.185)), 0.09)                                                       # magen
    for m in (-1, 1):
        d = join(d, ball(p, (m * 0.118, -0.078, 1.590), (0.140, 0.085, 0.085)), 0.09)                              # brystet
        d = join(d, tube(p, [(m * 0.08, 0.060, 1.845), (m * 0.20, 0.060, 1.765), (m * 0.32, 0.050, 1.700)], (0.050, 0.070, 0.080)), 0.07)   # nakkemusklene
    return d


def gap_at(z):
    """Halve bredden av åpningen i skjorta."""
    return 0.118 * np.clip((z - OPEN_TO) / 0.36, 0, 1) ** 0.8


def opening(p):
    return np.abs(p[:, 0] + 0.004) - gap_at(p[:, 2]) - 0.0005


def down_arm(q):
    """Meter fra albuen og nedover underarmen."""
    return (q - vec(*ELBOW)) @ FWD.astype(np.float32)


def sleeve(q):
    """Silka er vid og løs på overarmen og samler seg ved mansjetten."""
    return tube(q, [SHOULDER, tuple(np.array(SHOULDER) * 0.55 + np.array(ELBOW) * 0.45), ELBOW, at_arm(0.30)], (0.134, 0.130, 0.102, 0.090))


def torso(p):
    q = flipped(p)
    d = flank(p)
    # Skjorta poser litt ut over beltet.
    d = join(d, tube((p - vec(0, 0.050, 0)) * vec(1, 1.22, 1), [(-0.05, 0, 1.090), (0.05, 0, 1.090)], (0.205, 0.205)) / 1.08, 0.04)
    arm_ = np.maximum(sleeve(q), down_arm(q) - 0.055)          # ermet er brettet opp og slutter rett under albuen
    return join(np.maximum(d, WAIST - p[:, 2]), arm_, 0.05)


def limb_of(i):
    """Sju tykke tentakler i stedet for bein. De bærer hele tyngden, brer seg utover gulvet og krøller seg i enden."""
    a = -pi / 2 + (i + 0.5) / 7 * 2 * pi + 0.10 * sin(i * 2.7)
    long, turn = 1.0 + 0.16 * sin(i * 1.9), 0.55 * (1 if i % 2 else -1)
    at = lambda r, z, w=0.0: (cos(a + w) * r * long, 0.052 + sin(a + w) * r * long, z)
    return [at(0.105, 1.02), at(0.185, 0.80), at(0.300, 0.46, turn * 0.10), at(0.420, 0.150, turn * 0.25), at(0.610, 0.055, turn * 0.55), at(0.770, 0.040, turn * 0.95), at(0.790, 0.085, turn * 1.25)]


LIMBS = [limb_of(i) for i in range(7)]
FAT = (0.120, 0.118, 0.098, 0.074, 0.050, 0.029, 0.009)
CURVES, FATS = [curved(g) for g in LIMBS], np.interp(np.arange(4 * len(FAT) - 3) / 4, np.arange(len(FAT)), FAT)


def limbs(p):
    d = np.full(len(p), 9, np.float32)
    for g in CURVES:
        d = join(d, tube(p, g, FATS), 0.030)
    # Ringer av muskler rundt hver av dem.
    return np.maximum(d + 0.004 * np.sin(2 * pi * (p[:, 2] * 13 + 6 * np.hypot(p[:, 0], p[:, 1]))) * smooth(0.06, 0.16, p[:, 2]), -p[:, 2]) + 0.006 * (noise(p, (14, 14, 14), 3) - 0.5)


def nearest_limb(p):
    return np.array([tube(p, g, FATS) for g in CURVES]).argmin(0)


def limb_skin(p, n, open_):
    c = pearl(p) * vec(0.80, 0.84, 0.80)
    who = nearest_limb(p)
    for i, g in enumerate(LIMBS):
        mine = who == i
        if not mine.any():
            continue
        a = np.arctan2(g[3][1] - 0.052, g[3][0])
        side = norm((-sin(a) * (1 if i % 2 else -1), cos(a) * (1 if i % 2 else -1), 0.15)).astype(np.float32)
        ring, inside = kin.suckers(p[mine], CURVES[i], side, 0.475, 0.30)
        q = c[mine]
        q = f.mix(q, vec(0.62, 0.46, 0.42), 0.9 * smooth(1.0, 0.8, ring) * inside)
        c[mine] = f.mix(q, vec(0.12, 0.035, 0.05), 0.9 * smooth(0.55, 0.35, ring) * inside)
    c = c * (0.35 + 0.65 * smooth(0.98, 0.70, p[:, 2]))[:, None]
    return np.clip(c, 0, 1) * bumps(p, n, pores, much=0.6)[:, None] * (open_ ** 1.2)[:, None]


JOINTS = 5


def limb_weights(p):
    who, out = nearest_limb(p), {}
    for i, g in enumerate(LIMBS):
        at = f.along(p, CURVES[i]) / 4
        mine = (who == i).astype(float)
        root = smooth(0.35, 0.05, at)
        out['Rot'] = out.get('Rot', 0) + mine * root
        left = mine * (1 - root)
        for j in range(JOINTS):
            beyond = smooth(j + 0.55, j + 1.45, at) if j < JOINTS - 1 else np.zeros(len(p))
            out[f'Tentakkel{i}.{j}'] = left * (1 - beyond)
            left = left * beyond
    return out


def legs(p):
    """Buksene slutter i en vid kant rett under beltet. Under den kommer tentaklene."""
    a = np.arctan2(p[:, 1], p[:, 0])
    d = tube((p - vec(0, 0.052, 0)) * vec(1, 1.12, 1), [(0, 0, 1.075), (0, 0, 0.98), (0, 0, 0.80)], (0.228, 0.238, 0.285)) / 1.05
    hem = 0.845 + 0.020 * np.sin(7 * a + 0.8) + 0.012 * np.sin(13 * a)
    d = d - 0.007 * np.sin(14 * a + 3 * noise(p, (5, 5, 3), 2)) * smooth(1.02, 0.86, p[:, 2])
    return np.maximum(d, hem - p[:, 2])


def shoes(p):
    return np.full(len(p), 9, np.float32)


def belt(p):
    q = (p - vec(0, 0.052, 0)) * vec(1, 1.15, 1)
    r = np.hypot(q[:, 0], q[:, 1])
    return np.maximum(np.abs(r - 0.236) - 0.009, np.abs(p[:, 2] - 1.045) - 0.021)


def shoes(p):
    q = flipped(p)
    w = q - vec(0.184, -0.035, 0)
    c, o = cos(0.14), sin(0.14)
    w = np.stack([w[:, 0] * c + w[:, 1] * o, -w[:, 0] * o + w[:, 1] * c, w[:, 2]], 1)
    d = join(ball(w, (0, -0.055, 0.046), (0.060, 0.150, 0.054)), ball(w, (0, 0.080, 0.070), (0.055, 0.075, 0.085)), 0.05)
    sole = np.maximum(ball(w, (0, -0.012, 0.02), (0.066, 0.200, 0.20)), np.abs(w[:, 2] - 0.012) - 0.012)
    heel = np.maximum(ball(w, (0, 0.095, 0.02), (0.056, 0.068, 0.20)), np.abs(w[:, 2] - 0.018) - 0.018)
    return np.maximum(np.minimum(np.minimum(d, sole), heel), -p[:, 2])


def collar(p):
    """Bred skjortekrage som ligger utover, med spisse snipper."""
    x = np.abs(p[:, 0])
    q = p - vec(0, 0.050, 0)
    a = np.abs(np.arctan2(q[:, 0], -q[:, 1]))
    # Bak og på siden ligger den rundt nakken, og foran går den ned langs åpningen.
    r = np.hypot(q[:, 0], q[:, 1])
    ring = np.maximum(np.abs(r - 0.160 - 0.38 * np.abs(p[:, 2] - 1.835)) - 0.0085, np.maximum(p[:, 2] - 1.862, 1.785 - p[:, 2]))
    ring = np.maximum(ring, (0.85 - a) * 0.10)
    z = p[:, 2]
    edge = gap_at(z)
    wide = 0.090 * np.clip((z - 1.555) / 0.10, 0, 1) ** 0.9
    snip = np.maximum(np.maximum(edge - x, x - edge - wide), np.maximum(1.555 - z, z - 1.80))
    lying = np.maximum(np.abs(flank(p) - 0.009) - 0.0075, snip)
    return np.minimum(ring, np.where(p[:, 1] < 0.03, lying, 9))


def cuffs(q):
    """Ermene er brettet i to tykke lag rett under albuen."""
    t = down_arm(q)
    off = q - vec(*ELBOW) - t[:, None] * FWD.astype(np.float32)
    r = np.linalg.norm(off, axis=1) + 0.004 * (noise(q, (18, 18, 18), 2) - 0.5)
    lay = lambda at, half, out: np.hypot(np.maximum(np.abs(t - at) - half, 0), np.maximum(np.abs(r - out) - 0.004, 0)) - 0.008
    return np.minimum(lay(0.040, 0.024, 0.1080), lay(0.078, 0.018, 0.0990))


def strap_at(p):
    """Avstand til midten av bukseselene. Foran går de rett opp, og bak møtes de i en Y."""
    x, z = np.abs(p[:, 0]), p[:, 2]
    front = 0.128 + 0.030 * smooth(1.10, 1.70, z)
    behind = 0.158 * smooth(1.34, 1.74, z)
    return np.abs(x - np.where(p[:, 1] < 0.05, front, behind))


def straps(p):
    return np.maximum(np.maximum(torso(p) - 0.0085, strap_at(p) - 0.0215), 1.040 - p[:, 2])


def dress(p):
    d = torso(p)
    fore = p[:, 1] < 0.02
    # Huden ligger litt innenfor skjorta der den er åpen.
    d = d + np.where(fore, 0.012 * smooth(0.004, -0.004, opening(p)) * (p[:, 2] > OPEN_TO), 0)
    d = d - np.where(fore, 0.0035 * smooth(0.003, 0.0, np.abs(p[:, 0] + 0.004) - 0.017) * (p[:, 2] < OPEN_TO + 0.01), 0)
    q = flipped(p)
    d = np.minimum(np.minimum(np.minimum(d, legs(p)), np.minimum(shoes(p), collar(p))), np.minimum(np.minimum(cuffs(q), straps(p)), belt(p)))
    buckle = box_(p, (0, -0.166, 1.045), (0.030, 0.012, 0.024), 0.006)
    return np.minimum(d, buckle) - folds(p)


def box_(p, c, half, r):
    q = np.abs(p - vec(*c)) - (vec(*half) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def folds(p):
    """Silka faller i lange, myke folder fra skuldrene, samler seg ved albuen og mansjetten og poser over beltet."""
    q = flipped(p)
    a = f.along(q, [SHOULDER, ELBOW, WRIST])
    on = sleeve(q) < 0.02
    arm_ = on * (0.30 + 0.7 * smooth(0.6, 0.95, a) * smooth(1.5, 1.1, a) + 0.7 * smooth(1.45, 1.75, a)) * (a < 1.84)
    b = f.along(q, [HIP, KNEE_, ANKLE])
    leg_ = (p[:, 2] < 0.98) * (p[:, 2] > 0.13) * (0.25 + smooth(0.25, 0, np.abs(b - 1)) + 1.2 * smooth(1.62, 1.95, b))
    body = ~on * (p[:, 2] > 1.075) * (p[:, 2] < 1.80) * (opening(p) > 0.004)
    # Foldene på overkroppen går på skrå fra skulderen og ned mot midten.
    fall = np.sin(2 * pi * (q[:, 0] * 9 + 2.6 * (p[:, 2] - 1.4) + 1.6 * noise(p, (5, 5, 2), 2)))
    low = np.sin(2 * pi * (q[:, 0] * 13 + 1.5 * noise(p, (6, 6, 3), 2))) * smooth(1.30, 1.10, p[:, 2])
    around = np.sin(2 * pi * (p[:, 2] * 12 + 2.6 * noise(p, (6, 6, 3), 2) + 2.6 * q[:, 0]))
    return 0.0050 * around * np.clip(arm_, 0, 1.2) + 0.0040 * around * np.clip(leg_, 0, 1.2) + (0.0036 * fall + 0.0042 * low) * body


# --- Fargene ---

PALE, ASH = vec(0.62, 0.70, 0.58), vec(0.27, 0.38, 0.35)
SILK, DEEP, BLACK, WHITE = vec(0.125, 0.026, 0.225), vec(0.026, 0.006, 0.058), vec(0.022, 0.021, 0.026), vec(0.78, 0.78, 0.76)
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
    c = f.mix(c, kin.hide(p * 2.2) * 1.15, 0.72)
    return f.mix(c, vec(0.36, 0.33, 0.28), 0.20 * smooth(0.68, 0.76, noise(p + 9, 70, 2)))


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
    c = f.mix(c, vec(0.74, 0.62, 0.56), 0.85 * smooth(0.0065, 0.003, tube(p, SCAR, (0.002, 0.0045, 0.0045, 0.002)) + 0.0025) * (p[:, 1] < -0.05))
    o = slit(p)
    c = f.mix(c, vec(0.30, 0.12, 0.13), 0.85 * smooth(0.012, 0.006, o) * (p[:, 1] < -0.05))
    c = f.mix(c, vec(0.055, 0.008, 0.012), np.array(smooth(0.001, -0.002, o) * (head_solid(p) < -0.010)))
    if MOUTH == 2:
        c = np.where(((np.abs(p[:, 0]) < 0.13) & (np.abs(p[:, 2] - GAPE[2]) < 0.12) & (p[:, 1] < 0.0))[:, None], kin.flesh(to_kin(p), n, c), c)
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
    # Silke: mørkelilla, med lyse drag der foldene fanger lyset og nesten svart i dem.
    e = 0.010
    height = folds(p)
    lit = np.clip(0.5 + height / 0.012, 0, 1)
    c = f.mix(DEEP, SILK, 0.52 + 0.40 * lit)
    c = f.mix(c, vec(0.36, 0.17, 0.54), 0.30 * smooth(0.72, 1.0, lit) * smooth(0.35, 0.7, noise(p, (14, 14, 6), 2)))
    # Tynne, tonede striper i silka.
    u = np.where(sleeve(q) < 0.02, q[:, 0] * 26 + p[:, 1] * 30, p[:, 0] * 30)
    c = f.mix(c, vec(0.24, 0.09, 0.38), 0.45 * smooth(0.10, 0.04, np.abs(u % 1 - 0.5)))
    far = f.along(q, [SHOULDER, ELBOW, WRIST])
    arm_ = (sleeve(q) < 0.015) & (down_arm(q) < 0.10)
    fore = (p[:, 1] < 0.03) & ~arm_
    inside = smooth(0.003, -0.001, opening(p)) * fore * (p[:, 2] > OPEN_TO) * (collar(p) > 0.004)
    chest = pearl(p)
    chest = chest * (1 - 0.55 * smooth(0.016, 0.002, np.abs(p[:, 0])) * smooth(1.68, 1.60, p[:, 2]))[:, None]
    c = f.mix(c, chest, inside)
    c = f.mix(c, DEEP * 0.6, 0.8 * smooth(0.0035, 0.0012, np.abs(opening(p))) * fore * (p[:, 2] > OPEN_TO))
    # Stolpen foran med gullknapper.
    post = np.abs(np.abs(p[:, 0] + 0.004) - 0.017)
    low = fore & (p[:, 2] < OPEN_TO + 0.01) & (p[:, 2] > 1.07)
    c = f.mix(c, DEEP * 0.7, 0.8 * smooth(0.003, 0.001, post) * low)
    rows = np.min([np.hypot(p[:, 0] + 0.004, p[:, 2] - z) for z in (1.415, 1.325, 1.230, 1.135)], 0)
    c = f.mix(c, vec(0.78, 0.58, 0.20), smooth(0.0095, 0.0070, rows) * fore)
    near_collar = collar(p) < 0.0035
    c = np.where(near_collar[:, None], f.mix(DEEP, SILK, 0.55 + 0.4 * noise(p, (20, 20, 20), 2)), c)
    cuff = cuffs(q) < 0.0035
    c = np.where(cuff[:, None], f.mix(SILK, vec(0.30, 0.13, 0.46), 0.25 + 0.6 * noise(p, (20, 20, 20), 2)) * (0.45 + 0.55 * smooth(0.0, 0.008, np.abs(down_arm(q) - 0.0625)))[:, None], c)
    # Bukseselene: vinrøde med to lyse striper, spenner og klyper av gull.
    s_ = strap_at(p)
    band = (torso(p) < 0.0125) & (s_ < 0.0205) & (p[:, 2] < 1.835) & ~near_collar & ~arm_
    woven = f.mix(vec(0.30, 0.012, 0.030) * (0.8 + 0.4 * noise(p, (90, 90, 160), 2))[:, None], vec(0.80, 0.68, 0.42), 0.85 * smooth(0.0032, 0.0016, np.abs(s_ - 0.0125)))
    woven = f.mix(woven, vec(0.78, 0.58, 0.20), np.maximum(1.0 * (p[:, 2] < 1.105), smooth(0.016, 0.013, np.abs(p[:, 2] - 1.375)) * (p[:, 1] < 0.05)))
    c = np.where(band[:, None], woven, c)
    trousers = ((legs(p) < torso(p) - 0.001) | (p[:, 2] < WAIST + 0.002)) & ~arm_ & ~(band & (p[:, 2] > 1.05))
    c = np.where(trousers[:, None], BLACK * 1.4 + 0.026 * noise(p, (20, 20, 5), 3)[:, None], c)
    crease = smooth(0.006, 0.002, np.abs(q[:, 0] - (0.128 + 0.055 * (1.02 - p[:, 2])))) * (p[:, 1] < 0.03) * (p[:, 2] < 0.98)
    c = f.mix(c, vec(0.10, 0.10, 0.115), 0.7 * crease * trousers)
    strap = belt(p) < 0.003
    c = np.where(strap[:, None], vec(0.035, 0.028, 0.026) + 0.02 * noise(p, 70, 2)[:, None], c)
    buckle = box_(p, (0, -0.166, 1.045), (0.030, 0.012, 0.024), 0.006) < 0.003
    c = np.where(buckle[:, None], vec(0.78, 0.58, 0.20) * (0.65 + 0.35 * (box_(p, (0, -0.178, 1.045), (0.019, 0.01, 0.013), 0.003) > 0.002))[:, None], c)
    shoe = shoes(p) < np.minimum(legs(p) - 0.001, 0.012)
    hide = np.tile(vec(0.040, 0.030, 0.034), (len(p), 1)) * (0.75 + 0.5 * noise(p, (30, 14, 30), 3))[:, None]
    hide = f.mix(hide, vec(0.17, 0.15, 0.17), 0.6 * smooth(0.55, 0.95, n[:, 2]) * smooth(-0.06, -0.14, p[:, 1]))
    hide = f.mix(hide, vec(0.78, 0.58, 0.20), smooth(0.003, -0.001, np.maximum(np.abs(p[:, 1] + 0.060) - 0.007, np.abs(q[:, 0] - 0.190) - 0.034)) * (n[:, 2] > 0.2))
    c = np.where(shoe[:, None], hide, c)
    return np.clip(c, 0, 1) * bumps(p, n, weave, much=0.4)[:, None] * (0.25 + 0.75 * open_ ** 1.1)[:, None]


# --- Skjelettet ---

def bones():
    out = [('Rot', (0, 0.055, 1.00), (0, 0.055, 1.12), None), ('Bryst', (0, 0.055, 1.12), (0, 0.045, 1.76), 'Rot'), ('Hals', (0, 0.045, 1.76), (0, 0.020, 1.98), 'Bryst'),
           ('Hode', (0, 0.020, 1.98), (0, 0.04, 2.42), 'Hals'), ('Kjeve', (0, 0.0, 2.075), (0, -0.13, 1.97), 'Hode'), ('Hår', (0, 0.200, 2.24), (0, 0.29, 2.03), 'Hode')]
    out += [(name, at, (at[0], at[1], at[2] + 0.03), 'Hode' if name.endswith('O') or 'O.' in name else 'Kjeve') for name, at in LIPS.items()]
    for name, m in SIDES:
        at = lambda p: (p[0] * m, p[1], p[2])
        out += [(f'Overarm.{name}', at(SHOULDER), at(ELBOW), 'Bryst'), (f'Underarm.{name}', at(ELBOW), at(WRIST), f'Overarm.{name}'), (f'Hånd.{name}', at(WRIST), at(tuple(np.array(WRIST) + FWD * 0.11)), f'Underarm.{name}')]
        for i, g in enumerate(DIGITS):
            out += [(f'Finger{i}.{name}.0', at(g[0]), at(g[1]), f'Hånd.{name}'), (f'Finger{i}.{name}.1', at(g[1]), at(g[2]), f'Finger{i}.{name}.0')]
    for i, g in enumerate(LIMBS):
        for j in range(JOINTS):
            out.append((f'Tentakkel{i}.{j}', g[j], g[j + 1] if j < JOINTS - 1 else g[-1], f'Tentakkel{i}.{j - 1}' if j else 'Rot'))
    return out


LIPS = {} if MOUTH != 1 else {'MunnO': (0, -0.15, 2.040), 'MunnU': (0, -0.15, 2.040), **{f'Munnvik{o}.{n}': (m * SMILE, -0.12, float(lip_line(m * SMILE))) for o in 'OU' for n, m in SIDES}}


def lip_weights(p, near, upper, lower):
    """Leppene og tennene følger to knokler som strekker munnen, og fire som drar i munnvikene. Mest i vikene ytterst, så streken retter seg ut uten knekk."""
    c = np.clip(p[:, 0] / SMILE, -1, 1)
    left, right = c * c * (c > 0), c * c * (c <= 0)
    return {f'{k}': near * half * w for o, half in (('O', upper), ('U', lower)) for k, w in ((f'Munn{o}', 1 - c * c), (f'Munnvik{o}.L', left), (f'Munnvik{o}.R', right))}


def head_weights(p):
    z = p[:, 2]
    top, low = smooth(1.88, 1.98, z), 1 - smooth(1.70, 1.84, z)
    behind = smooth(0.14, 0.22, p[:, 1])
    top = np.maximum(top, behind)
    low = low * (1 - behind)
    jaw = smooth(0.006, -0.006, z - lip_line(np.clip(p[:, 0], -SMILE, SMILE))) * smooth(0.02, -0.07, p[:, 1]) * smooth(1.895, 1.945, z) * smooth(0.145, 0.105, np.abs(p[:, 0]))
    loose = smooth(2.26, 2.10, z) * smooth(0.15, 0.22, p[:, 1])
    if LIPS:
        near = smooth(0.046, 0.005, slit(p)) * smooth(-0.045, -0.090, p[:, 1])
        lips = lip_weights(p, near, top * (1 - jaw) * (1 - loose), top * jaw)
        return {'Kjeve': top * jaw * (1 - near), 'Hals': (1 - top) * (1 - low), 'Bryst': low * (1 - top), 'Hår': top * (1 - jaw) * loose, 'Hode': top * (1 - jaw) * (1 - loose) * (1 - near), **lips}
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
    limb = smooth(-0.03, 0.06, trunk - sleeve(q)) * smooth(0.0, 0.06, q[:, 0] - 0.225)
    limb = np.maximum(limb, (sleeve(q) < 0.02) * smooth(0.25, 0.40, at) * smooth(0.0, 0.02, trunk - sleeve(q)))
    limb = np.where((at > 1.05) & (sleeve(q) < 0.02), 1, limb) * (p[:, 2] > 0.80)
    bend = smooth(0.86, 1.14, at)
    b = f.along(q, [HIP, KNEE_, ANKLE])
    rest = 1 - limb
    leg_ = (legs(p) < torso(p) + 0.004) | (p[:, 2] < 0.95)
    for name, m in SIDES:
        here = limb * (p[:, 0] * m > 0)
        out[f'Overarm.{name}'], out[f'Underarm.{name}'] = here * (1 - bend), here * bend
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
    """Lange, spisse tenner som nåler, akkurat som hos romvesenene. Ingen er like. Svarer med punkter, flater, uv og hvem som følger kjeven."""
    if MOUTH == 2:
        pts, faces, uvs, _ = kin.teeth()
        return (np.asarray(pts) - vec(0, -0.44, kin.CENTRE[1])) * SCALE + vec(*GAPE), faces, uvs, np.zeros(len(pts), bool)
    points, faces, uvs, jaw = [], [], [], []
    rng = np.random.default_rng(5)
    t = np.linspace(0, 1, 6)[:, None]
    for many, sign, long in ((17, 1, 0.050), (15, -1, 0.044)):
        for i in range(many):
            x = ((i + rng.uniform(-0.25, 0.25)) / (many - 1) * 2 - 1) * SMILE * 0.90
            tall = TALL * (1 + (0.35 if MOUTH == 1 else 0.10) * x / SMILE) * (1 - (x / SMILE) ** 2) ** 0.6
            size = long * rng.choice([0.6, 0.85, 1.0, 1.0, 1.25]) * (0.50 + 0.50 * tall / TALL) * (TALL / 0.034) ** 0.5
            y = front(x, lip_line(x))
            root = np.array((x, y + 0.012, lip_line(x) + sign * (tall + 0.003)))
            tip = root + (rng.uniform(-0.004, 0.004) - 0.06 * x, -0.006, -sign * size)
            bend = (root + tip) / 2 + (0, -0.012, 0)
            spine_ = root * (1 - t) ** 2 + 2 * bend * t * (1 - t) + tip * t ** 2
            u, before = 0.02 + 0.6 * ((i * 7) % 10) / 10, len(points)
            kin.rod(spine_, 0.0052 * rng.uniform(0.8, 1.2) * np.array((1.15, 1.0, 0.82, 0.60, 0.34, 0.03)), 6, u, u + 0.08, points, faces, uvs)
            jaw += [sign < 0] * (len(points) - before)
    return np.array(points), np.array(faces), np.array(uvs), np.array(jaw)


def swept():
    """Sveisen: fete tjafser gredd stramt bakover og samlet i en hale. Hver tjafs er lagt helt inntil hodet. Noen få har løsnet og henger ned i panna, tunge av fett."""
    points, faces, uvs = [], [], []
    rng = np.random.default_rng(11)
    middle = np.array((0, 0.020, 2.200))
    far = np.linspace(0.08, 0.24, 160)[:, None]

    def on_head(side, back, lift):
        way = np.array((sin(side), -cos(side) * cos(back), cos(side) * sin(back)))
        line = middle + far * way
        d = head_solid(line.astype(np.float32))
        return line[len(d) - 1 - np.argmax(d[::-1] < 0)] + lift * way

    def lay(path, radii, sides, u):
        kin.rod(np.array(path), np.interp(np.linspace(0, 1, len(path)), np.linspace(0, 1, len(radii)), radii), sides, u, u + 0.10, points, faces, uvs)

    def back_over(a, r, lift, first, wave, w, steps):
        out = []
        for k in range(steps):
            q = k / (steps - 1)
            side = radians(64) * a * (1 - q ** 2.4) + radians(7) * a + wave * sin(5 * q + w) * sin(pi * q)
            out.append(on_head(side, radians(first + (186 - first) * q), lift + 0.004 * sin(pi * q)))
        for q in np.linspace(0.25, 1, 5):
            axis = np.array((0, 0.186 + 0.050 * sin(pi * 0.8 * q), 2.180 - 0.240 * q - 0.03 * (w % 1) * q))
            ring = 0.021 * (1 - 0.75 * q)
            out.append(axis + ring * np.array((sin(2.8 * a + 1.2 * q), cos(2.8 * a + 1.2 * q), 0)))
        return curved(out, 1 if steps < 12 else 2)[:: 1 if steps < 12 else 2]

    many = 23
    for i in range(many):
        a = (i / (many - 1) * 2 - 1)
        w = rng.uniform(0, 6.28)
        r = rng.uniform(0.0082, 0.0112)
        lay(back_over(a, r, -0.002, 50 + 9 * a * a + rng.uniform(-2, 2), 0.02, w, 13), (0.003, r, r, r, r * 0.9, r * 0.8, r * 0.6, 0.001), 6, (0.80 if abs(a) > 0.80 else 0.0) + rng.uniform(0, 0.08 if abs(a) > 0.80 else 0.66))
    for i in range(9):
        a = rng.uniform(-0.9, 0.9)
        lay(back_over(a, 0, 0.0065, rng.uniform(56, 80), 0.07, rng.uniform(0, 6.28), 11), (0.0008, 0.0034, 0.0034, 0.0030, 0.0026, 0.0008), 4, rng.uniform(0, 0.66))
    # Tre som har falt fram. De går mellom øynene i panna, og det henger en dråpe i enden.
    for x0, x1, low, r in ((0.030, 0.060, 2.258, 0.0050), (0.022, 0.050, 2.282, 0.0032), (-0.020, -0.012, 2.246, 0.0042)):
        path = [on_head(radians(np.degrees(np.arctan2(x0, 0.17))), radians(b), l) for b, l in ((92, 0.002), (74, 0.010), (58, 0.013))]
        last = path[-1]
        for q in (0.35, 0.7, 1.0):
            x, z = x0 + (x1 - x0) * q, last[2] + (low - last[2]) * q
            path.append(np.array((x, front(x, z) - 0.006 - 0.004 * sin(pi * q), z)))
        lay(curved(path, 3), (0.002, r, r, r * 0.9, r * 0.75, r * 0.55, r * 0.40, r * 0.8, 0.0006), 5, rng.uniform(0, 0.6))
    return np.array(points), np.array(faces), np.array(uvs)


def pomade(size=256):
    """Fargen på sveisen: blåsvart med tynne striper langs strøket, og sølv i den siste femdelen til tinningene."""
    v, u = np.meshgrid(np.linspace(0, 1, size, dtype=np.float32), np.linspace(0, 1, size, dtype=np.float32), indexing='ij')
    p = np.stack([u, v, 0 * u], -1).reshape(-1, 3)
    fine = noise(p, (150, 3, 1), 2)
    c = f.mix(NIGHT * 0.55, SLATE * 0.8, smooth(0.45, 0.80, fine))
    c = f.mix(c, SILVER * 0.8, smooth(0.79, 0.80, p[:, 0]) * smooth(0.30, 0.62, fine) * smooth(1.0, 0.55, p[:, 1]))
    return np.clip(c, 0, 1).reshape(size, size, 3)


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


GLASSES = 2.172                  # høyden på midten av brillene
# Store, firkantede 80-tallsbriller: rett bjelke over, skrå ned mot nesa, og smalere nederst. x er målt utover fra midten.
SQUARE = [(0.044, 0.047), (0.088, 0.050), (0.132, 0.044), (0.137, 0.020), (0.131, -0.020), (0.120, -0.052), (0.080, -0.060), (0.041, -0.056), (0.027, -0.034), (0.021, -0.002), (0.028, 0.022)]


def rounded(points, times=2):
    p = np.array(points)
    for _ in range(times):
        q = np.roll(p, -1, 0)
        p = np.stack([p * 0.80 + q * 0.20, p * 0.20 + q * 0.80], 1).reshape(-1, 2)
    return p


def lens_at(x, up):
    """Et sted på brillene. De buer litt rundt ansiktet og heller framover oppe."""
    return np.array((x, -0.220 + 2.3 * x * x - 0.06 * up, GLASSES + up))


def frame():
    """Innfatningen av rav og brunt. Svarer med punkter, flater og uv."""
    pts, faces, uvs = [], [], []
    def add(path, r, sides=6, flat=1.0):
        a, b = rod(path, r, sides)
        faces.extend(tuple(i + len(pts) for i in q) for q in b)
        pts.extend(a)
        uvs.extend((c[0] * 3.1 + c[1] * 1.7 + 0.5, c[2] * 4.3 + c[1] * 2.9) for c in a)
    edge = rounded(SQUARE)
    for m in (1, -1):
        add([lens_at(m * x, up) for x, up in [*edge, edge[0]]], 0.0066)
        # Enden av stanga bak øret.
        add([np.array((m * 0.163, 0.060, GLASSES + 0.012)), np.array((m * 0.160, 0.100, GLASSES)), np.array((m * 0.150, 0.135, GLASSES - 0.035))], 0.0062, 5)
    add([lens_at(x, 0.0485 + 0.002 * cos(x * 20)) for x in np.linspace(-0.052, 0.052, 7)], 0.0068)
    return pts, faces, uvs


def tortoise(size=256):
    """Skilpaddemønsteret: gult rav med brune, flytende flekker."""
    v, u = np.meshgrid(np.linspace(0, 1, size, dtype=np.float32), np.linspace(0, 1, size, dtype=np.float32), indexing='ij')
    p = np.stack([u, v, u * 0], -1).reshape(-1, 3).astype(np.float32)
    a, b = noise(p, (7, 9, 1), 3), noise(p + 5, (16, 20, 1), 2)
    c = f.mix(vec(0.80, 0.42, 0.055), vec(0.46, 0.130, 0.018), smooth(0.40, 0.58, a))
    return f.mix(c, vec(0.13, 0.030, 0.008), smooth(0.56, 0.68, 0.7 * a + 0.3 * b)).reshape(size, size, 3)


def frames_of(m):
    side = [lens_at(m * 0.139, 0.030), np.array((m * 0.160, -0.120, GLASSES + 0.028)), np.array((m * 0.167, -0.030, GLASSES + 0.022)), np.array((m * 0.163, 0.062, GLASSES + 0.012))]
    hinge = [lens_at(m * 0.127, 0.031), lens_at(m * 0.141, 0.031)]
    return [rod(side, 0.0040, 5), rod(hinge, 0.0080, 6)]


def lenses():
    """Glassene, med uv fra 0 til 1 så de kan tones i spillet."""
    pts, faces, uvs = [], [], []
    for m in (1, -1):
        n = len(pts)
        edge = rounded(SQUARE, 1)
        many, mid = len(edge), edge.mean(0)
        for much in (0.0, 0.5, 0.97):
            for x, up in mid + (edge - mid) * much:
                pts.append(tuple(map(float, lens_at(m * x, up))))
                uvs.append((m * (x - mid[0]) / 0.125 + 0.5, up / 0.115 + 0.55))
        for r in (0, 1):
            for i in range(many):
                a, b = n + r * many + i, n + r * many + (i + 1) % many
                q = [(a, a + many, b + many), (a, b + many, b)]
                faces += q if m > 0 else [t[::-1] for t in q]
    return pts, faces, uvs


def trimmings():
    """Det som er av gull, og det som er av glass. Svarer med {navn: [(punkter, flater, knokkel)]}."""
    gold, dark = [], []
    gold.append((*rod([lens_at(u, 0.004) for u in np.linspace(-0.020, 0.020, 4)], 0.0042, 6), 'Hode'))
    for m in (1, -1):
        gold += [(*b, 'Hode') for b in frames_of(m)]
    # Klokka på venstre arm, med lenke og stor skive.
    c, back = np.array(at_arm(1.055)), -PALM
    for k in (-1, 0, 1):
        gold.append((*ringed(c + FWD * 0.0118 * k, FWD, 0.0560, (0.0045, 0.0064), 24, 6), 'Underarm.L'))
    gold.append((*disc(c + back * 0.051, back, 0.0370, 0.0170, 20), 'Underarm.L'))
    dark.append((*disc(c + back * 0.0682, back, 0.0285, 0.0012, 20), 'Underarm.L'))
    # Ringer på to fingre.
    for m, i, big in ((1, 1, 0.0045), (-1, 0, 0.0040), (-1, 2, 0.0040)):
        g = [np.array(x) * (m, 1, 1) for x in DIGITS[i]]
        way = norm(g[1] - g[0])
        c = g[0] * 0.45 + g[1] * 0.55
        name = f'Finger{i}.{"L" if m > 0 else "R"}.0'
        gold.append((*ringed(c, way, 0.0265, (big, 0.0070), 18, 6), name))
        if m > 0:
            gold.append((*disc(c + back * 0.0270, back, 0.0150, 0.0085, 8), name))
    # Øreproppen, med en tynn arm framover kinnet.
    ear = np.array((0.150, 0.004, 2.135))
    dark.append((*disc(ear, (1, -0.1, 0), 0.021, 0.018, 14), 'Hode'))
    dark.append((*rod([ear + (0.012, -0.01, 0), ear + (0.014, -0.055, -0.030), ear + (-0.010, -0.116, -0.082)], 0.0036, 5), 'Hode'))
    dark.append((*sphere(tuple(ear + (-0.013, -0.122, -0.085)), 0.0085, 5, 8), 'Hode'))
    return {'Gull': gold, 'Glass': dark}


def cigar(start, way, long=0.185):
    """En utent sigar med bånd. Svarer med punkter, flater og farge per punkt (0 er blad, 1 er bånd)."""
    way = norm(way)
    a = norm(np.cross(way, (0.31, 0.2, 0.93)))
    b = np.cross(way, a)
    pts, faces, sides = [], [], 12
    rings = [(0, 0.006), (0.005, 0.0150), (0.022, 0.0205), (0.046, 0.0215), (0.0465, 0.0226), (0.074, 0.0226), (0.0745, 0.0216), (long - 0.006, 0.0208), (long, 0.0170), (long, 0.0)]
    for h, r in rings:
        pts += [np.asarray(start) + way * h + r * (cos(k / sides * 2 * pi) * a + sin(k / sides * 2 * pi) * b) for k in range(sides)]
    for i in range(len(rings) - 1):
        for k in range(sides):
            p, q = i * sides + k, i * sides + (k + 1) % sides
            faces += [(p, q, q + sides), (p, q + sides, p + sides)]
    return pts, faces, [(0.25 if 4 <= i <= 5 else 0.75 if i < 8 else 0.95, (k + 0.5) / sides) for i in range(len(rings)) for k in range(sides)]


def leaf(size=256):
    """Bildet på sigaren: gullbånd, blad med årer og en bar ende."""
    v, u = np.meshgrid(np.linspace(0, 1, size, dtype=np.float32), np.linspace(0, 1, size, dtype=np.float32), indexing='ij')
    p = np.stack([u * 3, v * 3, u * 0], -1).reshape(-1, 3).astype(np.float32)
    brown = f.mix(vec(0.16, 0.070, 0.030), vec(0.30, 0.150, 0.065), noise(p, (3, 9, 1), 3)).reshape(size, size, 3)
    band = np.where((np.abs((u * 14) % 1 - 0.5) < 0.2)[..., None], vec(0.50, 0.03, 0.05), vec(0.78, 0.58, 0.20))
    c = np.where((u < 0.5)[..., None], band, brown)
    return np.where((u > 0.85)[..., None], vec(0.12, 0.06, 0.035), c).astype(np.float32)


# --- Bevegelsene ---

def rest_turn(b, q):
    rest = b.bone.matrix_local.to_quaternion()
    b.rotation_quaternion = rest.inverted() @ q @ rest


def hand_rest(m):
    fwd, palm = FWD * (m, 1, 1), PALM * (m, 1, 1)
    return np.stack([fwd, palm, np.cross(fwd, palm)], 1)


def writhe(rig, sway, fury):
    """Tentaklene bukter seg sakte hele tiden. Med fury reiser de seg fra gulvet, hver til sin tid."""
    for i, g in enumerate(LIMBS):
        a = np.arctan2(g[3][1] - 0.052, g[3][0])
        across = Vector((-sin(a), cos(a), 0))
        for j in range(JOINTS):
            lift = fury * (-(4, 14, 26, 34, 40)[j] * (0.55 + 0.45 * sin(i * 2.3 + 1)))
            wave = (0.4, 1.0, 2.0, 5.0, 9.0)[j] * sin(sway + i * 1.7 - j * 0.9)
            rest_turn(rig.pose.bones[f'Tentakkel{i}.{j}'], Quaternion((0, 0, 1), radians(wave * (1 + fury))) @ Quaternion(across, radians(lift)))


def mouth(pb, mad):
    """Fra den lille, skjeve munnen til den brede og høye den har når den er sint."""
    if not LIPS:
        return
    wide = 0.110
    for o in 'OU':
        pb[f'Munn{o}'].scale = (1 + mad * (wide / SMILE - 1), 1 + 0.42 * mad, 1)
        for n, m in SIDES:
            b = pb[f'Munnvik{o}.{n}']
            up = 2.040 - 1.2 * wide * wide + 0.05 * m * wide - float(lip_line(m * SMILE))
            b.location = b.bone.matrix_local.to_quaternion().inverted() @ (Vector((m * (wide - SMILE), 0.010, up)) * mad)


def pose(rig, frame, turns, hands_=None, jaw=0.0, sway=0.0, drop=(0, 0, 0), fury=0.0, mad=0.0):
    """hands_ er {side: (sted, fingrenes retning, håndflatens retning, [bøy for hver finger], hvor albuen peker)}."""
    pb = rig.pose.bones
    for b in pb:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)
    pb['Rot'].location = pb['Rot'].bone.matrix_local.to_quaternion().inverted() @ Vector(drop)
    for name, t in turns.items():
        s.turn_bone(pb[name], *t)
    writhe(rig, sway, fury)
    s.turn_bone(pb['Kjeve'], jaw)
    mouth(pb, mad)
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
        if b.name in LIPS:
            b.keyframe_insert('scale', frame=frame)
        if b.name == 'Rot' or b.name in LIPS:
            b.keyframe_insert('location', frame=frame)


def clip(rig, name):
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act


def blend(a, b, t):
    mixed = lambda p, q: tuple(np.asarray(p, float) * (1 - t) + np.asarray(q, float) * t)
    return mixed(a[0], b[0]), mixed(a[1], b[1]), mixed(a[2], b[2]), [mixed(x, y) for x, y in zip(a[3], b[3])], mixed(a[4], b[4])


FIST, OPEN, LOOSE = [(82, 104), (84, 106), (86, 106), (34, 46)], [(4, 8), (6, 10), (10, 14), (4, 6)], [(16, 24), (22, 30), (28, 34), (10, 14)]
POINT = [(0, 2), (84, 108), (88, 108), (20, 30)]


CIGAR = [(28, 34), (24, 40), (62, 80), (26, 34)]      # sigaren ligger mellom pekefingeren og den neste


def rest_hand(m, tap=0, z=0):
    if m > 0:   # klørne er krøket, klare til å gripe
        return (0.545, -0.190, 0.965 + z), (0.05, -0.42, -1), (-1, -0.25, 0.05), [(34 + tap, 52), (38 + tap, 56), (42 + tap, 58), (16, 30)], (0.4, 0.9, 0.1)
    return (-0.345, -0.400, 1.330 + z), (0.55, -0.50, 0.62), (0.45, 0.72, 0.20), CIGAR, (0, 0.1, -1.2)


SWAG = {}


def standing(rig):
    """Står tungt og bredt med hodet senket og ser på deg under brynene. Den ene neven åpner og knytter seg."""
    clip(rig, 'Stå')
    for j in range(17):
        w = 2 * pi * j / 16
        pose(rig, j * 8, {**SWAG, 'Bryst': (13 + 1.8 * sin(w), 0, 1.5 * sin(w)), 'Hals': (17, 0, -1.5 * sin(w)), 'Hode': (-11 + 1.0 * sin(w), 5 + 2 * sin(w), 5 * sin(w - 0.6))},
             {n: rest_hand(m, -24 * max(0, sin(2 * w)) ** 2, 0.006 * sin(w)) for n, m in SIDES}, 0, w)


def framing(rig):
    """Lager et bilde av fingrene, og ser på deg gjennom det."""
    clip(rig, 'Ramme')
    for frame, up, wide in ((0, 0, 0), (9, 0.5, 0.08), (17, 1, 0.05), (28, 1, 0.0), (42, 1, 0.012), (60, 1, -0.012), (78, 1, 0.0), (90, 1, 0.04)):
        look = lambda m: ((m * (0.275 + wide), -0.44, 2.140 + m * 0.140), (-m, -0.05, 0), (0, -m * 0.0 + 1, 0.0), [(0, 0), (80, 95), (84, 98), (-30, -12)], (0, 0.2, -0.6))
        def frame_of(m):
            at, fwd, _, curl, pull = look(m)
            return at, fwd, (0, -m, 0), curl, pull
        pose(rig, frame, {**SWAG, 'Bryst': (4 * up, 0, 0), 'Hals': (9, 0, 0), 'Hode': (-1, 8 * sin(frame / 18) * up, 0)}, {n: blend(rest_hand(m), frame_of(m), smooth(0, 1, up)) for n, m in SIDES}, 3, frame / 15)


def clapping(rig):
    """Klapper sakte, med hodet litt på skakke."""
    clip(rig, 'Klapp')
    for j in range(9):
        hit = j % 2
        def h(m):
            if m > 0:
                return (0.115, -0.330, 1.400), (-0.22, -0.62, 0.75), (-1, 0.0, -0.1), [(8, 8), (8, 8), (12, 12), (0, 0)], (0, -0.2, -1.3)
            return (-0.050 - 0.17 * (1 - hit), -0.355, 1.425 + 0.05 * (1 - hit)), (0.12, -0.62, 0.77), (1, 0, -0.1), [(8, 8), (8, 8), (10, 10), (0, 0)], (0, -0.2, -1.3)
        pose(rig, j * 10, {**SWAG, 'Hals': (9, 0, 0), 'Hode': (3 + 3 * hit, 6, 0)}, {n: h(m) for n, m in SIDES}, 4, j * pi / 4)


def pointing(rig):
    """Lener seg inn over deg og setter pekefingeren mot brystet ditt, to ganger."""
    clip(rig, 'Pek')
    for frame, b, jab in ((0, 0, 0), (7, -0.10, 0), (14, 1.04, 0), (18, 1, 0.2), (21, 1, 1), (25, 1, 0), (29, 1, 1), (34, 1, 0.3), (62, 1, 0.3), (84, 0.98, 0.3)):
        t = float(np.clip(b, 0, 1))
        def h(m):
            if m > 0:
                return blend(rest_hand(m), ((0.235, -0.590 - 0.10 * jab, 1.590 - 0.03 * jab), (-0.20, -1, 0.10), (-0.90, 0.10, -0.45), POINT, (0, 0.2, -0.8)), t)
            return rest_hand(m)
        pose(rig, frame, {**SWAG, 'Bryst': (17 * b, 0, -9 * b), 'Hals': (4 + 6 * b, 0, 0), 'Hode': (-8 * b + 2, 4 * b, 9 * b)}, {n: h(m) for n, m in SIDES}, 12 * t * (jab > 0.5), frame / 13, mad=0.45 * t)


def shouting(rig):
    """Holder to fingre på øreproppen og roper til noen andre, og slår ut med den andre armen."""
    clip(rig, 'Rop')
    for frame, b, fling, jaw in ((0, 0, 0, 0), (9, 1, 0, 0), (18, 1, 0.2, 6), (24, 1, 1, 30), (30, 1, 0.8, 12), (36, 1, 1.05, 33), (43, 1, 0.75, 14), (50, 1, 1, 30), (60, 1, 0.3, 4), (78, 0.95, 0.1, 0), (92, 0, 0, 0)):
        t = smooth(0, 1, b)
        def h(m):
            if m > 0:
                return blend(rest_hand(m), ((0.285, -0.120, 2.000), (-0.62, 0.42, 0.66), (-0.75, -0.2, -0.6), [(12, 20), (16, 24), (70, 85), (25, 20)], (0, -0.4, -0.7)), t)
            return blend(rest_hand(m), ((-0.560, -0.420, 1.560 + 0.10 * fling), (-0.45, -0.75, 0.45), (0.25, -0.35, 0.80), OPEN, (0, 0.4, -0.7)), min(1, t * fling))
        pose(rig, frame, {**SWAG, 'Bryst': (7 * fling * t, 0, -10 * t), 'Hals': (3, 0, 0), 'Hode': (-5 * fling + 4, -7 * t, -26 * t + 6 * fling)}, {n: h(m) for n, m in SIDES}, jaw, frame / 10, mad=0.9 * float(np.clip(t * fling, 0, 1)))


def raging(rig):
    """Står helt stille og dirrer. Så eksploderer den, brøler og slår ut med alt den har, og er like plutselig rolig igjen."""
    clip(rig, 'Raseri')
    keys = [(k * 2, 0, 0.35 * (k % 2)) for k in range(12)] + [(26, -0.18, 0), (31, 1.0, 0), (34, 0.92, 0), (38, 1.04, 0), (42, 0.94, 0), (46, 1.05, 0), (51, 0.95, 0), (56, 1.02, 0), (66, 0.5, 0), (78, 0, 0), (92, 0, 0)]
    for frame, b, shake in keys:
        t = float(np.clip(b, 0, 1.05))
        def h(m):
            if m > 0:   # peker rett på deg mens den brøler
                wild = (0.215 + 0.02 * sin(frame), -0.800 - 0.05 * sin(frame * 0.9), 1.500 + 0.05 * cos(frame * 0.9)), (-0.16, -1, -0.02), (-0.80, 0.10, -0.60), POINT, (0.9, 0.3, -0.5)
            else:
                wild = (-0.760, -0.330, 1.330 + 0.06 * sin(frame * 0.8)), (-0.55, -0.60, 0.10), (0.35, -0.55, -0.60), [(12, 44), (8, 46), (14, 48), (-6, 34)], (-0.3, 0.9, -0.4)
            return blend(rest_hand(m), wild, min(1, t))
        pose(rig, frame, {'Bryst': (13 + 17 * b + shake, 0, 2 * sin(frame * 0.8) * t), 'Hals': (17 + 4 * b, shake * 3, 0), 'Hode': (-11 - 17 * b, 5 + shake * 5 - 9 * t * sin(frame * 0.5), 7 * t * sin(frame * 0.7))}, {n: h(m) for n, m in SIDES}, 30 * t, frame / 9, fury=t, mad=min(1, max(t * 1.3, 0.6 * shake)))


SEAT = -0.36
LEAN = 0.985
CHAIR = {}


def sitting(rig):
    """Sitter i stolen og ser at noen kom seg hjem. Hånden ligger helt stille. Pekefingeren tapper rolig, slår én gang hardt, og så graver klørne seg ned i skinnet. Dirringen legges på i spillet."""
    clip(rig, 'Sitt')
    top = LEAN                   # der håndleddet ligger på lenet. Albuen hviler på det hele tiden
    pull = (0, -0.81, -1.47)
    def mirrored(hand):
        # Bevegelsen er skrevet for venstre hånd og speiles over til den høyre, som er den kameraet ser.
        (x, y, z), (a, b, c), up, curl, pole = hand
        return (-x, y, z), (-a, b, c), (-up[0], *up[1:]), curl, (-pole[0], *pole[1:])
    def left(up, lift=0.0, fist=0.0):
        # up er hvor høyt hver finger er løftet, fra pekefingeren og utover. 0 er nede på skinnet.
        flat = [(7 - 26 * u, 13 - 6 * u) for u in up] + [(6, 10)]
        curl = [tuple(np.asarray(a, float) * (1 - fist) + np.asarray(b, float) * fist) for a, b in zip(flat, FIST)]
        return (0.505, -0.375, top + 0.050 * lift), (-0.04, -1, -0.10 + 0.30 * lift), (0, -0.10, -1), curl, pull
    other = (0.505, -0.375, top), (-0.03, -1, -0.12), (0, -0.12, -1), LOOSE, pull
    def claw(u):
        # Knokene reiser seg og klørne graver seg sakte ned i skinnet.
        flat, bent = [(7, 13)] * 3 + [(6, 10)], [(-7, 62), (-9, 66), (-5, 62), (3, 34)]
        return (0.505, -0.375, top - 0.002 * u), (-0.04, -1, -0.10 + 0.05 * u), (0, -0.10, -1), [tuple(np.asarray(a, float) * (1 - u) + np.asarray(b, float) * u) for a, b in zip(flat, bent)], pull
    # Pekefingeren tapper rolig: tre ganger i mørket, tre ganger i lyset, og så ett langsomt, hardt slag før hånden griper.
    frames = [(0, left((0, 0, 0)))]
    for hit, up, much in ((78, 7, 0.66), (92, 7, 0.66), (106, 7, 0.68), (134, 7, 0.78), (148, 7, 0.78), (162, 7, 0.84), (190, 11, 1.05)):
        frames += [(hit - up - 3, left((0, 0, 0))), (hit - 4, left((much * 0.97, 0.06 * much, 0))), (hit - 2, left((much, 0.08 * much, 0))), (hit, left((0, 0, 0)))]
    frames += [(206, claw(0))] + [(206 + k, claw(float(smooth(0, 50, k)))) for k in (10, 20, 30, 40, 50)] + [(268, claw(1.04))]
    for frame, hand in frames:
        pose(rig, frame, {**CHAIR, 'Bryst': (-7, 0, 0), 'Hode': (9, 0, 2 * sin(frame / 20))}, {'L': other, 'R': mirrored(hand)}, 0, frame / 22, (0, 0.10, SEAT))


HELP = """Dette er Produsenten. Den er rundt 2,4 meter høy og bred over skuldrene, og ser mot -Y.

Bevegelsene heter Stå, Ramme (lager et bilde av fingrene), Raseri (dirrer og eksploderer), Klapp, Pek (setter fingeren mot brystet ditt), Rop (roper i øreproppen) og Sitt (i stolen, hånden ligger stille og griper så om lenet).
Lykt er det røde lyset på øreproppen, det samme som blinker ved gongen.
Munnen er liten og skjev til vanlig, og blir bred og høy når den er sint (knoklene Munn og Munnvik).
Sveis er håret. Spillet gjør det blankt.
Sigar ligger i høyre hånd og SigarMunn i munnviken. Spillet viser høyst én av dem, og ingen når aldersgrensen krever det.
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
    size = 512 if QUICK else 2048
    for args in (('Hode', head, (-0.27, -0.25, 1.62), (0.27, 0.42, 2.64), 0.0056 * k, 5500, head_weights, head_skin, size, 0.3, lambda c: c[:, 2] > 1.745),
                 ('Hender', hands, (-0.74, -0.40, 0.38), (0.74, 0.17, 1.27), 0.0046 * k, 3200, hand_weights, hand_skin, min(size, 2048), 0.3, None),
                 ('Dress', dress, (-0.70, -0.34, 0.76), (0.70, 0.42, 1.92), 0.0068 * k, 5000, dress_weights, dress_cloth, min(size, 1536), 0.75, None),
                 ('Tentakler', limbs, (-1.05, -1.05, -0.02), (1.05, 1.10, 1.12), 0.0105 * k, 5200, limb_weights, limb_skin, min(size, 1024), 0.3, None)):
        mesh, w = part(*args)
        f.bind(mesh, rig, w)
    pts, faces, uvs, jaw = teeth()
    mesh = plain('Tenner', pts, faces, uvs)
    mesh.data.materials.append(f.material('Tann', image=f.picture('Tann', np.clip(kin.ivory() * 1.25, 0, 1)), rough=0.2))
    f.bind(mesh, rig, lip_weights(np.asarray(pts), 1, (~jaw).astype(float), jaw.astype(float)) if LIPS else {'Hode': (~jaw).astype(float), 'Kjeve': jaw.astype(float)})
    if FACE == 4:
        pts, faces, uvs = swept()
        mesh = plain('Sveis', pts, faces, uvs)
        mesh.data.materials.append(f.material('Sveis', image=f.picture('Sveis', pomade()), rough=0.1))
        w = head_weights(pts)
        f.bind(mesh, rig, {'Hår': w['Hår'], 'Hode': 1 - w['Hår']})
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
    pts, faces, uvs = frame()
    mesh = plain('GlassRam', pts, faces, uvs)
    mesh.data.materials.append(f.material('GlassRam', image=f.picture('GlassRam', tortoise()), rough=0.15))
    f.bind(mesh, rig, {'Hode': np.ones(len(pts))})
    pts, faces, uvs = lenses()
    mesh = plain('GlassBrille', pts, faces, uvs)
    mesh.data.materials.append(f.material('GlassBrille', image=f.picture('GlassBrille', np.tile(vec(0.10, 0.05, 0.02), (8, 8, 1))), rough=0.1))
    f.bind(mesh, rig, {'Hode': np.ones(len(pts))})
    pts, faces = sphere((0.172, 0.002, 2.135), 0.0095, 6, 10)
    mesh = plain('Lykt', pts, faces)
    mesh.data.materials.append(f.material('Lykt', (1.0, 0.03, 0.02), glow=1))
    f.bind(mesh, rig, {'Hode': np.ones(len(pts))})
    picture = f.picture('Sigar', leaf())
    g0, g1 = (np.array(DIGITS[i]) * (-1, 1, 1) for i in (0, 1))
    between = (g0[0] * 0.35 + g0[1] * 0.65 + g1[0] * 0.35 + g1[1] * 0.65) / 2
    way = PALM * (-1, 1, 1)
    for name, start, dir_, bone in (('Sigar', between + way * 0.055, -way + 0.25 * THUMB * (-1, 1, 1), 'Finger0.R.0'), ('SigarMunn', (-0.046, front(-0.046, lip_line(-0.046)) + 0.016, lip_line(-0.046)), (-0.34, -1, -0.10), 'Hode')):
        pts, faces, uvs = cigar(start, dir_)
        mesh = plain(name, pts, faces, uvs)
        mesh.data.materials.append(f.material(name, image=picture, rough=0.7))
        f.bind(mesh, rig, {bone: np.ones(len(pts))})
    for move in (raging, standing, framing, clapping, pointing, shouting, sitting):
        move(rig)
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    make()
