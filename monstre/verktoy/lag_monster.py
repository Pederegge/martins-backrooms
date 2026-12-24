"""Bygger monsteret til Martin etter tegningene hans, forside og bakside.

Martin ville ha det mer realistisk og skumlere enn den første utgaven. Alt på tegningen er med: den store munnen,
de gule tennene, pupillene i mørke huler, sømmen over hodet, hullet i siden, blodet, M-en og ingen bein.
Kjør: python lag_monster.py <monster.blend> [liten | stor | kriger | kjempe | kryper | hornet | spytter]

Uten slag blir det monsteret på tegningen. De andre er varianter av det i samme stil, med samme skjelett og bevegelser.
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
KIND = sys.argv[2] if len(sys.argv) > 2 else 'vanlig'
rng = np.random.default_rng(3)

# Armene er lange og magre. I ro er albuene bøyd, så det kan strekke seg langt.
ARMS = {
    'L': [(0.26, 0.02, 0.96), (0.60, 0.17, 0.64), (0.62, -0.08, 0.075)],
    'R': [(-0.26, 0.02, 0.96), (-0.58, 0.17, 0.62), (-0.60, -0.08, 0.075)],
}
TRIANGLES = 10000  # så mange kan kroppen ha uten at det hakker i brillene
HINGE = (0, 0.05, 1.30)
MOUTH = (0, -0.36, 1.25)
# Øynene: hvor de er, og hvor store.
EYES = {
    'vanlig': [(0.080, -0.178, 1.600, 1), (-0.077, -0.178, 1.607, 1)],
    # Den lille har altfor store øyne.
    'liten': [(0.086, -0.170, 1.600, 1.36), (-0.084, -0.170, 1.606, 1.42)],
    # Den store har øyne over hele pannen, og ser deg på langt hold.
    'stor': [(0.082, -0.178, 1.590, 0.95), (-0.079, -0.178, 1.597, 1.05), (0.050, -0.215, 1.690, 0.55), (-0.040, -0.218, 1.683, 0.62),
             (0.120, -0.150, 1.690, 0.45), (-0.118, -0.152, 1.700, 0.50), (0.006, -0.172, 1.765, 0.50)],
    'kriger': [(0.080, -0.178, 1.600, 0.8), (-0.077, -0.178, 1.607, 0.8)],
    # Kryperen har åtte små, som en edderkopp.
    'kryper': [(0.058, -0.196, 1.590, 0.62), (-0.056, -0.196, 1.594, 0.66), (0.118, -0.150, 1.612, 0.50), (-0.117, -0.150, 1.606, 0.48),
               (0.042, -0.205, 1.660, 0.44), (-0.040, -0.206, 1.655, 0.46), (0.096, -0.176, 1.682, 0.40), (-0.094, -0.177, 1.688, 0.38)],
    'hornet': [(0.078, -0.182, 1.585, 0.72), (-0.076, -0.182, 1.590, 0.72)],
    'spytter': [(0.092, -0.170, 1.612, 1.05), (-0.088, -0.170, 1.600, 0.80)],
    'kjempe': [(0.084, -0.178, 1.585, 0.9), (-0.081, -0.178, 1.592, 0.9)],
}[KIND]
# Tennene: hvor lange, hvor brede, hvor mange, og hvor mye de spriker ut av munnen.
TEETH = {'vanlig': (1, 1, 1, 0), 'liten': (1.45, 0.55, 2, 0.10), 'stor': (2.0, 1.55, 1, 0.34), 'kriger': (1.6, 1.0, 1, 0.16), 'kjempe': (1.75, 1.45, 1, 0.24), 'kryper': (1.7, 0.5, 2, 0.30), 'hornet': (1.3, 1.5, 1, 0.05), 'spytter': (0.8, 0.8, 1, 0.12)}[KIND]
THICK = {'vanlig': 1, 'liten': 0.80, 'stor': 1.12, 'kriger': 1.12, 'kjempe': 1.38, 'kryper': 0.74, 'hornet': 1.45, 'spytter': 0.92}[KIND]  # armene
HIGH = {'kriger': 2.04, 'kjempe': 2.12, 'hornet': 2.06}.get(KIND, 1.92)
MAW = (0, -0.17, 0.70)  # munnen kjempen har i brystet
SPINE = [(0, 0.145, 0.98), (0, 0.165, 0.80), (0, 0.145, 0.60), (0, 0.125, 0.42), (0, 0.13, 0.26), (0.01, 0.15, 0.13), (0.03, 0.21, 0.035)]
WOUND = [(0.058, -0.3, 0.375), (0.066, 0.3, 0.435)]


def between(points, count):
    """Punkter med jevn avstand langs en brukket linje."""
    points = np.array(points, np.float32)
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    at = np.linspace(0, length[-1], count)
    return np.stack([np.interp(at, length, points[:, i]) for i in range(3)], 1)


def fingers(side):
    """Fire lange fingre og en tommel. Hver har tre ledd og en klo."""
    m = 1 if side == 'L' else -1
    x, y, z = ARMS[side][2]
    out = []
    for spread, long, start in ((0.55, 0.20, 0.034), (0.20, 0.245, 0.013), (-0.13, 0.235, -0.010), (-0.48, 0.19, -0.032)):
        dx, dy = m * sin(spread), -cos(spread)
        k = (x + m * start + dx * 0.03, y - 0.055, 0.058)
        out.append([k] + [(k[0] + dx * long * t, k[1] + dy * long * t, h) for t, h in ((0.36, 0.085), (0.70, 0.050), (1.0, 0.012))])
    k = (x - m * 0.03, y - 0.005, 0.05)
    out.append([k, (k[0] - m * 0.05, k[1] - 0.035, 0.062), (k[0] - m * 0.075, k[1] - 0.085, 0.035), (k[0] - m * 0.075, k[1] - 0.125, 0.010)])
    return out


# --- Bein som stikker ut av huden på krigeren og kjempen ---

def spikes(p):
    """Pigger langs ryggen og skuldrene."""
    d = np.full(len(p), 9, np.float32)
    if KIND not in ('kriger', 'kjempe'):
        return d
    for i, (y, z, long) in enumerate(((0.13, 0.99, 0.13), (0.15, 0.90, 0.19), (0.165, 0.80, 0.21), (0.155, 0.70, 0.17), (0.145, 0.60, 0.13), (0.125, 0.48, 0.10))):
        d = np.minimum(d, tube(p, [(0, y, z), (0.01 * (-1) ** i, y + long * 0.6, z + long * 0.35), (0, y + long, z + long * 0.95)], (0.026, 0.017, 0.003)))
    for m in (-1, 1):
        for x, y, long in ((0.20, 0.05, 0.11), (0.27, 0.03, 0.17), (0.31, 0.06, 0.10)):
            d = np.minimum(d, tube(p, [(m * x, y, 0.98), (m * (x + 0.35 * long), y + 0.3 * long, 0.99 + 0.6 * long), (m * (x + 0.4 * long), y + 0.75 * long, 0.99 + long)], (0.026, 0.016, 0.003)))
    return d


def blade(p, side):
    """Krigeren har beinpipa ut gjennom underarmen, slipt som et blad."""
    if KIND != 'kriger':
        return np.full(len(p), 9, np.float32)
    b, c = (np.array(q) for q in ARMS[side][1:])
    m = 1 if side == 'L' else -1
    return tube(p, [b * 0.35 + c * 0.65, b * 0.85 + c * 0.15 + (m * 0.03, 0.05, 0.02), b + (m * 0.07, 0.17, 0.16)], (0.018, 0.026, 0.003))


def crown(p):
    """Horn og kammer på hodet."""
    d = np.full(len(p), 9, np.float32)
    if KIND == 'kriger':
        for i, x in enumerate((-0.11, -0.055, 0.0, 0.055, 0.11)):
            long = (0.10, 0.15, 0.19, 0.14, 0.11)[i]
            d = np.minimum(d, tube(p, [(x, 0.0, 1.80), (x * 1.2, 0.05 + long * 0.4, 1.83 + long * 0.55), (x * 1.3, 0.06 + long, 1.83 + long * 0.9)], (0.030, 0.020, 0.003)))
    elif KIND == 'kjempe':
        for m, broken in ((1, False), (-1, True)):
            horn = [(m * 0.13, 0.0, 1.79), (m * 0.25, 0.03, 1.88), (m * 0.31, -0.06, 1.98), (m * 0.27, -0.19, 2.07)]
            d = np.minimum(d, tube(p, horn[:3] if broken else horn, (0.046, 0.036, 0.026) if broken else (0.046, 0.036, 0.023, 0.003)))
    elif KIND == 'hornet':  # to tunge horn som peker framover
        for m in (1, -1):
            d = np.minimum(d, tube(p, [(m * 0.14, 0.02, 1.76), (m * 0.27, 0.06, 1.86), (m * 0.33, -0.10, 1.92), (m * 0.25, -0.33, 1.90), (m * 0.17, -0.40, 1.985)], (0.060, 0.050, 0.038, 0.022, 0.003)))
    return d


ARMOUR = False  # sant mens panseret til hornet males


def plates(p):
    """Hornet er kledd i bein: skall over pannen, skuldrene, brystet og underarmene."""
    d = np.full(len(p), 9, np.float32)
    if KIND != 'hornet':
        return d
    def shell(centre, outer, thick, keep):
        near = ball(p, centre, outer)
        return np.maximum(np.maximum(near, -near - thick), keep)
    d = np.minimum(d, shell((0, 0.02, 1.70), (0.225, 0.275, 0.205), 0.030, 1.655 - p[:, 2] + 0.35 * np.abs(p[:, 0]) - 0.03))
    for m in (-1, 1):
        for i, (dz, wide) in enumerate(((0.0, 0.125), (-0.075, 0.108), (-0.145, 0.090))):
            d = np.minimum(d, shell((m * (0.285 + 0.05 * i), 0.03 + 0.025 * i, 0.985 + dz), (wide, wide, wide * 0.85), 0.024, 0.955 + dz - p[:, 2]))
        side = 'L' if m > 0 else 'R'
        b, c = (np.array(q) for q in ARMS[side][1:])
        d = np.minimum(d, tube(p, [b * 0.95 + c * 0.05 + (m * 0.02, 0.035, 0.02), b * 0.5 + c * 0.5 + (m * 0.025, 0.02, 0.01), b * 0.2 + c * 0.8 + (m * 0.02, 0.0, 0)], (0.030, 0.050, 0.022)))
    for i in range(4):  # ribber av bein foran brystet
        z = 0.90 - 0.085 * i
        d = np.minimum(d, tube(p, [(-0.19 + 0.012 * i, -0.06, z + 0.03), (0, -0.165 + 0.012 * i, z - 0.02), (0.19 - 0.012 * i, -0.06, z + 0.03)], (0.022, 0.034, 0.022)))
    return d


def sacs(p):
    """Spytteren har en full sekk under haken og byller over ryggen og skuldrene."""
    d = np.full(len(p), 9, np.float32)
    if KIND != 'spytter':
        return d
    for c, q in (((0.01, -0.125, 0.985), 0.135), ((0.075, -0.10, 1.075), 0.070), ((-0.075, -0.115, 1.07), 0.062), ((0.16, 0.10, 0.95), 0.085), ((-0.13, 0.145, 0.90), 0.100),
                 ((0.05, 0.175, 0.80), 0.075), ((-0.21, 0.09, 1.00), 0.060), ((0.24, 0.05, 1.01), 0.052), ((-0.04, 0.16, 0.66), 0.062), ((0.125, -0.02, 1.80), 0.050), ((0.07, 0.10, 1.845), 0.062)):
        d = join(d, ball(p, c, (q, q * 0.95, q * 1.05)), 0.02)
    return d


def bones(p):
    return np.minimum.reduce([spikes(p), crown(p), plates(p) if ARMOUR else np.full(len(p), 9, np.float32), blade(p, 'L'), blade(p, 'R')])


def maw(p):
    """Avstanden til gapet i brystet, der 1 er kanten."""
    return np.linalg.norm((p - vec(*MAW)) / vec(0.085, 0.15, 0.225), axis=1)


# --- Kroppen ---

def trunk(p):
    x, y, z = p.T
    ribs = ball(p, (0, 0.025, 0.755), (0.205, 0.158, 0.275))
    d = join(ribs, tube(p, [(-0.25, 0.02, 0.965), (0, 0.045, 0.985), (0.25, 0.02, 0.965)], (0.052, 0.066, 0.052)), 0.08)
    # Magen er sunket inn under ribbeina.
    d = join(d, tube(p, [(0, 0.055, 0.62), (0.005, 0.05, 0.36), (0, 0.055, 0.21)], (0.140, 0.128, 0.11)), 0.10)
    d = cut(d, ball(p, (0, -0.17, 0.47), (0.155, 0.115, 0.13)), 0.07)
    d = join(d, ball(p, (0, 0.055, 0.225), (0.165, 0.098, 0.075)), 0.05)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.03, -0.095, 0.945), (m * 0.13, -0.075, 0.965), (m * 0.25, 0.005, 0.985)], (0.017, 0.013, 0.018)), 0.025)
        d = join(d, ball(p, (m * 0.125, 0.150, 0.84), (0.075, 0.035, 0.115)), 0.03)
        d = join(d, tube(p, [(m * 0.13, 0.03, 0.27), (m * 0.155, 0.0, 0.235)], (0.03, 0.02)), 0.03)
        # Fillene der beina har vært.
        for i, (long, thick) in enumerate(((0.17, 0.030), (0.09, 0.036), (0.21, 0.026), (0.12, 0.030)) if m > 0 else ((0.10, 0.034), (0.19, 0.028), (0.08, 0.036), (0.15, 0.024))):
            q = (m * (0.02 + 0.037 * i), 0.012 + 0.055 * ((i * 5 + (m > 0) * 2) % 3))
            d = join(d, tube(p, [(*q, 0.23), (q[0] * 1.12 + 0.008, q[1] + 0.012, 0.21 - long * 0.5), (q[0] * 1.05, q[1] + 0.045, 0.21 - long)], (thick, thick * 0.6, 0.005)), 0.03)
    slope = z - 0.55 * y
    arch = 0.045 * np.clip(1 - np.abs(x) / 0.12, 0, 1) * (y < 0.03)
    where = smooth(0.50, 0.58, z) * smooth(0.955, 0.90, z) * (1 - smooth(0.035, 0.012, np.abs(x)) * (y < 0)) * (1 - smooth(0.05, 0.02, np.abs(x)) * (y > 0))
    d = d - 0.010 * where * np.cos(2 * pi * (slope + arch) / 0.064)
    d = join(d, tube(p, SPINE, (0.012,) * len(SPINE)), 0.01)
    for i, c in enumerate(between(SPINE, 19)):
        r = 0.026 - 0.0006 * i
        d = join(d, ball(p, c, (r * 1.05, r * 1.15, r * 0.82)), 0.016)
    if KIND == 'kjempe':
        d = join(d, ball(p, MAW, (0.112, 0.060, 0.255)) + 0.012, 0.03)
        d = cut(d, ball(p, MAW, (0.078, 0.135, 0.215)), 0.02)
    return join(d, spikes(p), 0.012)


def neck(p):
    d = tube(p, [(0, 0.05, 0.96), (0, 0.055, 1.12), (0, 0.06, 1.36)], (0.074, 0.056, 0.078))
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.03, -0.07, 0.95), (m * 0.062, -0.005, 1.14), (m * 0.125, 0.05, 1.38)], (0.013, 0.011, 0.016)), 0.018)
        d = join(d, tube(p, [(m * 0.13, 0.06, 0.985), (m * 0.055, 0.085, 1.14), (m * 0.05, 0.12, 1.36)], (0.022, 0.016, 0.02)), 0.03)
    d = join(d, tube(p, [(0, -0.055, 0.97), (0, -0.015, 1.10), (0, -0.03, 1.22)], (0.018, 0.022, 0.018)), 0.02)
    return d


def skull(p):
    x, y, z = p.T
    d = ball(p, (0.006, 0.045, 1.665), (0.198, 0.245, 0.205))
    d = join(d, ball(p, (0, -0.085, 1.515), (0.148, 0.190, 0.165)), 0.07)
    d = join(d, ball(p, (0, -0.100, 1.640), (0.158, 0.172, 0.135)), 0.06)
    # Overkjeven med gommen.
    d = join(d, ball(p, (0, -0.165, 1.425), (0.128, 0.178, 0.065)), 0.05)
    for m, (_, _, ez, _) in zip((1, -1), EYES):
        d = join(d, tube(p, [(m * 0.018, -0.250, ez + 0.036), (m * 0.085, -0.240, ez + 0.060), (m * 0.152, -0.150, ez + 0.026)], (0.016, 0.022, 0.014)), 0.05)
        d = join(d, tube(p, [(m * 0.070, -0.240, ez - 0.090), (m * 0.138, -0.165, ez - 0.068), (m * 0.172, 0.0, ez - 0.060)], (0.014, 0.021, 0.012)), 0.05)
        d = cut(d, ball(p, (m * 0.185, -0.055, 1.685), (0.035, 0.09, 0.075)), 0.04)
        d = cut(d, ball(p, (m * 0.165, -0.11, 1.450), (0.050, 0.105, 0.058)), 0.035)
        d = cut(d, tube(p, [(m * 0.014, -0.33, 1.482), (m * 0.020, -0.21, 1.520)], (0.013, 0.012)), 0.010)
        d = join(d, ball(p, (m * 0.196, 0.05, 1.565), (0.014, 0.030, 0.040)), 0.012)
    for ex, ey, ez, k in EYES:
        d = cut(d, ball(p, (ex, ey - 0.097, ez), (0.050 * k, 0.122 * min(k, 1.1), 0.044 * k)), 0.022 * k)
        d = join(d, ball(p, (ex, ey - 0.012, ez), (0.033 * k,) * 3), 0.004)
    d = join(d, tube(p, [(0, -0.268, 1.600), (0, -0.285, 1.545)], (0.014, 0.010)), 0.02)
    # Ganen.
    d = cut(d, ball(p, (0, -0.145, 1.350), (0.092, 0.205, 0.085)), 0.02)
    return join(d, crown(p), 0.014)


def mandible(p):
    """Underkjeven har gått ut av ledd og henger altfor langt ned."""
    d = 9
    for m in (-1, 1):
        d = np.minimum(d, tube(p, [(m * 0.138, 0.040, 1.370), (m * 0.120, 0.015, 1.180), (m * 0.108, -0.175, 1.085), (m * 0.045, -0.300, 1.068), (0, -0.318, 1.066)], (0.018, 0.026, 0.028, 0.030, 0.034)))
    d = join(d, tube(p, [(0, 0.0, 1.125), (0, -0.17, 1.072)], (0.045, 0.060)), 0.05)
    return join(d, tongue(p), 0.012)


def tongue(p):
    return tube(p, [(0, 0.0, 1.165), (0.004, -0.14, 1.150), (0.016, -0.255, 1.128), (0.030, -0.335, 1.140)], (0.040, 0.036, 0.027, 0.010))


def cheeks(p):
    """Revne strimler av hud mellom kjevene."""
    d = 9
    for m in (-1, 1):
        for i, (ya, yb, r) in enumerate(((0.005, 0.0, 0.022), (-0.035, -0.035, 0.015), (-0.075, -0.070, 0.010), (-0.118, -0.110, 0.007), (-0.165, -0.150, 0.005))):
            if m < 0 and i == 3:
                continue
            d = np.minimum(d, tube(p, [(m * 0.140, ya, 1.415), (m * 0.112, (ya + yb) / 2 + 0.012, 1.26), (m * 0.122, yb, 1.115)], (r * 1.6, r, r * 1.5)))
    return d


def arm(p, side):
    a, b, c = (np.array(q) for q in ARMS[side])
    m = 1 if side == 'L' else -1
    d = tube(p, ARMS[side], (0.050 * THICK, 0.030 * THICK, 0.023 * THICK))
    d = join(d, ball(p, a + (m * 0.012, 0, 0.004), (0.064, 0.058, 0.060)), 0.04)
    d = join(d, tube(p, [a * 0.75 + b * 0.25 + (0, -0.012, 0), a * 0.4 + b * 0.6 + (0, -0.014, 0)], (0.043 * THICK ** 2, 0.032 * THICK ** 2)), 0.04)
    d = join(d, ball(p, b + (m * 0.004, 0.012, 0.004), (0.037, 0.040, 0.037)), 0.02)
    d = join(d, tube(p, [b * 0.88 + c * 0.12, b * 0.62 + c * 0.38], (0.036 * THICK ** 2, 0.029 * THICK ** 2)), 0.04)
    d = join(d, blade(p, side), 0.010)
    for q in (-1, 1):
        d = join(d, tube(p, [b * 0.8 + c * 0.2 + (q * 0.016, -0.018, 0), c + (q * 0.013, -0.006, 0.012)], (0.012, 0.009)), 0.012)
    d = join(d, ball(p, c + (0, -0.032, -0.012), (0.043, 0.050, 0.022)), 0.022)
    for finger in fingers(side):
        d = join(d, tube(p, finger, (0.0135, 0.0115, 0.0105, 0.004)), 0.010)
        for knuckle in finger[1:3]:
            d = join(d, ball(p, knuckle, (0.0145, 0.0145, 0.0145)), 0.008)
    return d


def head(p):
    return join(skull(p), mandible(p), 0.012)


def shape(p):
    d = join(trunk(p), neck(p), 0.05)
    d = join(d, skull(p), 0.035)
    d = join(d, mandible(p), 0.012)
    d = join(d, cheeks(p), 0.018)
    for side in ARMS:
        d = join(d, arm(p, side), 0.035)
    # Såret i siden går tvers gjennom kroppen, som på tegningen.
    d = cut(d, tube(p, WOUND, (0.030, 0.028)) + 0.016 * (noise(p, 40) - 0.5), 0.03)
    d = join(d, sacs(p), 0.03) if KIND == 'spytter' else d
    return d + 0.007 * (noise(p, (22, 22, 9), 2) - 0.5) + 0.010 * np.exp(-(seam(p) / 0.007) ** 2)


def seam(p):
    return np.where(p[:, 2] > 1.68, p[:, 2] - 1.785 + 1.0 * p[:, 0] ** 2 + 0.006 * np.sin(p[:, 0] * 55), 9)


# --- Huden ---

def splash(p, centre, radii, run):
    """Blod med ujevn kant som renner nedover."""
    q = (p - vec(*centre)) / vec(*radii)
    streak = noise(p, (48, 48, 2.5), 2)
    q[:, 2] = np.where(q[:, 2] < 0, q[:, 2] / (0.5 + run * streak), q[:, 2])
    return smooth(1.15, 0.45, np.linalg.norm(q, axis=1) + 0.9 * (noise(p, 30, 3) - 0.5))


def grain(p):
    """Rynker, porer og sener som er for små til å formes. Tallet er høyden i meter."""
    folds = np.abs(noise(p, (34, 34, 95), 3) - 0.5)
    lines = np.abs(noise(p + 5, (80, 80, 22), 2) - 0.5)
    vein = np.abs(noise(p + 2, (13, 13, 8), 3) - 0.5)
    return -0.0008 * smooth(0.10, 0, folds) - 0.0008 * smooth(0.10, 0, lines) + 0.0024 * smooth(0.030, 0.004, vein) + 0.0016 * noise(p, 260, 2)


def bump(p, n, e=0.0022):
    """Lyset over de små ujevnhetene, regnet ut fordi spillet ikke har egne bilder for det."""
    h = grain(p)
    slope = np.stack([(grain(p + e * axis) - h) / e for axis in np.eye(3, dtype=np.float32)], 1)
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    bent = n - 1.3 * slope
    bent /= np.linalg.norm(bent, axis=1, keepdims=True)
    lamp = vec(0.25, -0.45, 0.86)
    return np.clip(1 + 1.0 * ((bent - n) @ lamp), 0.45, 1.6), h


def kin(p, c, patch, spots):
    """Hvert slag har sin egen døde hud."""
    if KIND == 'liten':  # tynn og gjennomsiktig, med blåmerker
        c = f.mix(c * vec(1.02, 0.90, 0.88), vec(0.36, 0.22, 0.36), 0.55 * smooth(0.50, 0.70, noise(p + 31, 9, 3)))
    elif KIND == 'stor':  # grønn og råtten
        c = f.mix(c * vec(0.68, 0.70, 0.58), vec(0.11, 0.115, 0.07), 0.75 * smooth(0.48, 0.70, noise(p + 31, 8, 3)))
    elif KIND == 'kriger':  # flådd, med muskler og sener
        fibre = noise(p, (90, 90, 9), 3)
        meat = f.mix(vec(0.13, 0.025, 0.02), vec(0.38, 0.12, 0.09), fibre)
        meat = f.mix(meat, vec(0.62, 0.48, 0.38), 0.7 * smooth(0.62, 0.74, fibre))
        c = f.mix(c * 0.8, meat, smooth(0.36, 0.44, 0.75 * noise(p + 31, 5, 3) + 0.25 * spots))
    elif KIND == 'kjempe':  # grå og kald som stein, med svarte sprekker
        c = f.mix(c.mean(axis=1, keepdims=True) * vec(0.60, 0.63, 0.67), vec(0.05, 0.05, 0.07), 0.8 * smooth(0.035, 0.008, np.abs(noise(p + 31, 10, 3) - 0.5)))
    elif KIND == 'kryper':  # våt og svart, med blålig skinn i skjoldene
        c = f.mix(vec(0.035, 0.035, 0.045), vec(0.16, 0.15, 0.17), smooth(0.35, 0.75, 0.5 * patch + 0.5 * spots))
        c = f.mix(c, vec(0.30, 0.20, 0.19), 0.7 * smooth(0.60, 0.72, noise(p + 31, 12, 3)))
    elif KIND == 'hornet':  # mørkt, brent kjøtt under beinet
        c = f.mix(vec(0.10, 0.045, 0.035), vec(0.24, 0.13, 0.10), smooth(0.3, 0.7, 0.6 * patch + 0.4 * noise(p, (70, 70, 9), 3)))
    elif KIND == 'spytter':  # blek og grønnlig, som noe som har ligget i vann
        c = f.mix(c * vec(0.72, 0.80, 0.62), vec(0.16, 0.20, 0.09), 0.7 * smooth(0.50, 0.68, noise(p + 31, 9, 3)))
    return c


def skin(p, n, open_):
    x, y, z = p.T
    light, height = bump(p, n)
    patch = noise(p, 6, 3)
    spots = noise(p + 11, 26, 3)
    c = f.mix(vec(0.50, 0.475, 0.43), vec(0.80, 0.77, 0.69), smooth(0.30, 0.72, 0.65 * patch + 0.35 * spots))
    c = f.mix(c, vec(0.44, 0.45, 0.52), 0.55 * smooth(0.52, 0.75, noise(p + 3, 7, 3)))
    c = f.mix(c, vec(0.45, 0.33, 0.24), 0.40 * smooth(0.55, 0.78, noise(p + 21, 11, 3)))
    vein = np.abs(noise(p + 2, (13, 13, 8), 3) - 0.5)
    c = f.mix(c, vec(0.20, 0.13, 0.20), 0.60 * smooth(0.030, 0.004, vein) * smooth(0.40, 0.62, noise(p + 9, 7, 2)))
    c = f.mix(c, vec(0.16, 0.10, 0.08), 0.6 * smooth(0.70, 0.80, spots))
    c = kin(p, c, patch, spots)
    # Armene er nesten svarte ytterst, som om de er døde. På tegningen er de mørkest der også.
    reach = np.zeros(len(p), np.float32)
    for side in ARMS:
        reach = np.maximum(reach, smooth(0.7, 1.75, f.along(p, ARMS[side])) * (arm(p, side) < 0.02))
    c = f.mix(c, vec(0.085, 0.075, 0.075), 0.86 * smooth(0.0, 1.0, reach + 0.5 * (patch - 0.5)))

    # Sømmen over hodet, med stifter.
    near = seam(p)
    c = f.mix(c, vec(0.30, 0.05, 0.04), 0.7 * np.exp(-(near / 0.020) ** 2))
    c = f.mix(c, vec(0.05, 0.015, 0.015), 0.95 * np.exp(-(near / 0.006) ** 2))
    stitch = (np.abs(near) < 0.024) * (np.abs(((np.arctan2(x, -y) * 8) % 1) - 0.5) < 0.075)
    c = f.mix(c, vec(0.10, 0.09, 0.085), 0.9 * stitch)

    # Øynene: hovne kanter, mørke huler og matte øyeepler med sprengte årer.
    for ex, ey, ez, k in EYES:
        d = np.linalg.norm((p - vec(ex, ey - 0.082, ez)) / vec(0.056 * k, 0.110, 0.050 * k), axis=1)
        c = f.mix(c, vec(0.22, 0.055, 0.05), 0.85 * smooth(1.65, 1.05, d + 0.35 * (spots - 0.5)) * (y < -0.05))
        c = f.mix(c, vec(0.020, 0.010, 0.012), smooth(1.12, 0.90, d) * (y < -0.05))
        q = (p - vec(ex, ey - 0.012, ez)) / k
        orb = np.linalg.norm(q, axis=1)
        white = f.mix(vec(0.40, 0.36, 0.27), vec(0.42, 0.06, 0.04), smooth(0.05, 0.01, np.abs(noise(p, 60, 2) - 0.5)) * 0.8)
        iris = np.hypot(q[:, 0], q[:, 2])
        white = f.mix(white, vec(0.03, 0.03, 0.03), smooth(0.017, 0.013, iris))
        white = white * (0.35 + 0.65 * smooth(0.030, 0.012, iris))[:, None]
        c = f.mix(c, white, smooth(0.0375, 0.0345, orb) * (y < ey))

        # Mørke tårer som har rent nedover og tørket.
        run = np.abs(x - ex - 0.006 * np.sin(z * 70) - 0.05 * (noise(p, (3, 3, 26)) - 0.5)) / k
        c = f.mix(c, vec(0.10, 0.012, 0.012), 0.8 * smooth(0.013, 0.003, run) * smooth(ez - 0.02, ez - 0.05, z) * smooth(1.44, 1.50, z) * (y < -0.12))

    # Munnen: rått kjøtt, gommer og en mørk hals.
    jaw = mandible(p)
    inner = np.linalg.norm((p - vec(0, -0.15, 1.24)) / vec(0.128, 0.235, 0.165), axis=1)
    raw = f.mix(vec(0.20, 0.022, 0.022), vec(0.42, 0.085, 0.070), noise(p, (55, 55, 25), 3))
    c = f.mix(c, raw, smooth(1.16, 0.98, inner + 0.30 * (spots - 0.5)) * (z < 1.45))
    front = np.abs(np.hypot(x / 0.118, np.minimum(0, y + 0.15) / 0.185) - 1) < 0.35
    gum = f.mix(vec(0.30, 0.055, 0.055), vec(0.44, 0.13, 0.11), noise(p, 70, 2))
    c = f.mix(c, gum, 0.95 * front * (smooth(1.435, 1.418, z + 0.012 * spots) * (z > 1.33) + smooth(1.078, 1.092, z + 0.012 * spots) * (z < 1.15)) * (y < -0.02))
    c = f.mix(c, vec(0.022, 0.004, 0.005), smooth(-0.10, 0.02, y) * smooth(1.02, 0.80, inner))
    c = f.mix(c, f.mix(vec(0.20, 0.035, 0.045), vec(0.36, 0.09, 0.10), spots), smooth(0.006, 0.0, tongue(p)) * smooth(0.0, -0.10, y))
    c = f.mix(c, raw * 0.8, smooth(0.008, 0.0, cheeks(p)) * smooth(-0.02, -0.06, y) * (z < 1.40))
    nose = tube(p, [(0, -0.33, 1.482), (0, -0.21, 1.520)], (0.030, 0.030))
    c = f.mix(c, vec(0.05, 0.012, 0.012), smooth(0.004, -0.010, nose + 0.010 * spots) * (y < -0.2))

    # Blodet der Martin har tegnet det.
    ahead = smooth(0.05, -0.05, y)
    behind = 1 - ahead
    blood = ahead * splash(p, (0, -0.30, 1.05), (0.105, 0.2, 0.05), 1.4)
    blood = np.maximum(blood, ahead * splash(p, (-0.05, -0.12, 0.93), (0.13, 0.2, 0.09), 4.0))
    blood = np.maximum(blood, ahead * splash(p, (0.09, -0.10, 0.40), (0.105, 0.2, 0.105), 1.3))
    blood = np.maximum(blood, behind * splash(p, (-0.16, 0.13, 1.00), (0.12, 0.2, 0.14), 1.6))
    blood = np.maximum(blood, behind * splash(p, (0.075, 0.14, 0.47), (0.10, 0.2, 0.10), 1.3))
    blood = np.maximum(blood, (x < -0.30) * splash(p, (-0.42, 0.1, 0.80), (0.14, 0.2, 0.14), 1.0))
    blood = np.maximum(blood, smooth(0.23, 0.13, z + 0.10 * (spots - 0.5)) * (np.abs(x) < 0.3) * (arm(p, 'L') > 0.02) * (arm(p, 'R') > 0.02))
    red = f.mix(vec(0.10, 0.006, 0.006), vec(0.36, 0.016, 0.012), noise(p, (60, 60, 12), 2))
    c = f.mix(c, red, 0.90 * blood)
    c = f.mix(c, vec(0.035, 0.004, 0.004), smooth(0.016, 0.0, tube(p, WOUND, (0.030, 0.028))))
    bone = np.min([np.linalg.norm(p - q, axis=1) for q in between(SPINE, 19)[14:]], axis=0)
    c = f.mix(c, f.mix(vec(0.40, 0.33, 0.22), vec(0.58, 0.50, 0.36), spots), 0.85 * smooth(0.026, 0.021, bone) * (z < 0.24) * (1 - 0.5 * patch))

    if KIND == 'kjempe':
        hole = maw(p) + 0.25 * (spots - 0.5)
        c = f.mix(c, raw, smooth(1.55, 1.10, hole) * (y < 0))
        c = f.mix(c, vec(0.018, 0.003, 0.004), smooth(0.98, 0.80, hole) * (y > -0.16))
        c = f.mix(c, red, 0.85 * (y < 0) * splash(p, (0, -0.15, 0.46), (0.10, 0.2, 0.07), 3.0))
    # Beinet er gult, og blodig der det går gjennom huden.
    spur = bones(p)
    pale = f.mix(vec(0.36, 0.28, 0.17), vec(0.60, 0.53, 0.40), noise(p, (60, 60, 14), 2))
    c = f.mix(c, vec(0.24, 0.02, 0.015), 0.8 * smooth(0.030, 0.004, spur))
    c = f.mix(c, pale, smooth(0.0045, 0.001, spur))

    if KIND == 'spytter':  # sekkene er tynne og fulle av noe gulgrønt som lyser
        near = smooth(0.012, -0.004, sacs(p) - 0.006) * smooth(-0.02, 0.01, bones(p))
        veins = smooth(0.05, 0.012, np.abs(noise(p + 4, (15, 15, 15), 3) - 0.5))
        bile = f.mix(vec(0.42, 0.50, 0.07), vec(0.74, 0.80, 0.16), noise(p, 13, 3))
        c = f.mix(c, f.mix(bile, vec(0.20, 0.11, 0.05), 0.85 * veins), 0.95 * near * smooth(1.35, 1.25, z) + 0.95 * near * smooth(1.70, 1.76, z))

    # Merket på ryggen: en M, skåret inn der den står på tegningen.
    points = [(-0.075, 0.70), (-0.090, 0.80), (-0.118, 0.735), (-0.146, 0.79), (-0.165, 0.675)]
    mark = np.full(len(p), 9, np.float32)
    for (ax, az), (bx, bz) in zip(points, points[1:]):
        u = np.clip(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)
        mark = np.minimum(mark, np.hypot(x - ax - u * (bx - ax), z - az - u * (bz - az)))
    mark = mark + 0.004 * (spots - 0.5)
    c = f.mix(c, vec(0.34, 0.07, 0.05), 0.8 * (y > 0.08) * smooth(0.014, 0.006, mark))
    c = f.mix(c, vec(0.045, 0.006, 0.006), 0.95 * (y > 0.08) * smooth(0.0065, 0.003, mark))
    # Klørne.
    for side in ARMS:
        for finger in fingers(side):
            c = f.mix(c, vec(0.055, 0.045, 0.035), smooth(0.010, 0.004, tube(p, [np.array(finger[2]) * 0.45 + np.array(finger[3]) * 0.55, finger[3]], (0.008, 0.004))))
    crease = np.clip(1 + 60 * np.minimum(0, height + 0.0008), 0.62, 1)
    return c * (light * crease * open_ ** 1.35 * (0.80 + 0.20 * n[:, 2]))[:, None]


def weights(p):
    z = p[:, 2]
    out = {}
    limbs = np.zeros(len(p), np.float32)
    body = join(trunk(p), neck(p), 0.05)
    for side in ARMS:
        w = smooth(-0.045, 0.045, body - arm(p, side)) * ((p[:, 0] > 0) == (side == 'L'))
        t = f.along(p, ARMS[side])
        t = np.where((z < 0.065) & (np.abs(p[:, 0]) > 0.35), 2, t)
        lower = smooth(0.85, 1.15, t)
        hand = smooth(1.90, 2.0, t)
        out[f'Overarm.{side}'] = w * (1 - lower)
        out[f'Underarm.{side}'] = w * lower * (1 - hand)
        out[f'Hånd.{side}'] = w * hand
        limbs += w
    rest = 1 - np.clip(limbs, 0, 1)
    high = smooth(1.02, 1.22, z)
    chest = smooth(0.50, 0.68, z) * (1 - high)
    back = smooth(0.24, 0.42, z) * (1 - smooth(0.50, 0.68, z))
    # Kjeven tar med seg det som hører til den. Strimlene i kinnene strekkes mellom de to.
    jaw = smooth(-0.012, 0.012, np.minimum(skull(p), neck(p)) - mandible(p)) * (z > 0.98) * (p[:, 1] < 0.09)
    strips = smooth(0.012, 0.0, cheeks(p)) * (skull(p) > 0.005) * (mandible(p) > 0.005)
    jaw = np.where(strips > 0.5, smooth(1.40, 1.12, z), jaw)
    out['Kjeve'] = rest * jaw
    rest = rest * (1 - jaw)
    out['Hode'] = rest * high
    out['Bryst'] = rest * chest
    out['Rygg'] = rest * back
    out['Hofte'] = rest * np.clip(1 - high - chest - back, 0, 1)
    return out


# --- Tennene og øynene ---

def tooth(width, height, depth, seed):
    """En spiss, skjev tann. Roten er i origo, og den peker nedover."""
    r = np.random.default_rng(seed)
    points, faces = [], []
    rows, around = 6, 8
    broken = 0.72 if r.random() < 0.22 else 1
    bend, side = 0.22 * height, 0.10 * height * r.normal()
    for j in range(rows):
        t = j / (rows - 1) * broken
        wide = max(0.05, (1 - t ** 1.7) * (1 + 0.25 * sin(pi * min(1, t * 2.2))))
        for i in range(around):
            a = i / around * 2 * pi
            jag = 0.05 * height * r.normal() if j == rows - 1 and broken < 1 else 0
            points.append((cos(a) * wide * width / 2 + side * t * t, sin(a) * wide * depth / 2 + bend * t * t, -t * height + jag))
    for j in range(rows - 1):
        for i in range(around):
            a, b = j * around + i, j * around + (i + 1) % around
            faces += [(a, a + around, b), (b, a + around, b + around)]
    first = (rows - 1) * around
    points.append(tuple(np.mean(points[first:], axis=0)))
    faces += [(first + i, len(points) - 1, first + (i + 1) % around) for i in range(around)]
    return np.array(points, np.float32), np.array(faces)


def teeth():
    """Lange, spisse og skjeve tenner i begge kjevene, med hull i rekka."""
    points, faces, info = [], [], []
    count = 0
    rows = [(True, a, h) for a, h in zip((-78, -60, -45, -29, -15, 3, 19, 34, 52, 72), (0.038, 0.052, 0.088, 0.060, 0.050, 0.064, 0.052, 0.094, 0.055, 0.040))]
    rows += [(False, a, h) for a, h in zip((-70, -50, -36, -20, -4, 13, 31, 47, 66), (0.036, 0.060, 0.086, 0.050, 0.058, 0.052, 0.080, 0.050, 0.038))]
    longer, wider, many, flare = TEETH
    if many > 1:  # dobbelt så mange, mellom de andre
        rows += [(upper, a + 7, h * 0.8) for upper, a, h in rows]
    for i, (upper, degrees, h) in enumerate(rows):
        a = np.radians(degrees + 2.5 * rng.normal())
        w = (0.0195 + 0.003 * rng.normal() + 0.07 * (h - 0.05)) * wider
        h *= longer if longer < 1.5 or h > 0.055 else 1.25  # de lengste blir til hoggtenner
        p, t = tooth(w, h, 0.019 * wider, i)
        local = p.copy()
        if upper:
            z = 1.402 + 0.012 * abs(sin(a))
        else:
            z = 1.084 + 0.012 * abs(sin(a))
            p, t = p * vec(1, 1, -1), t[:, ::-1]
        turn = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(0.13 * rng.normal(), 3, 'Y') @ Matrix.Rotation((-1 if upper else 1) * (0.10 + 1.4 * flare + 0.08 * rng.normal()), 3, 'X')
        p = p @ np.array(turn, np.float32).T + vec(0.112 * sin(a), -0.155 - (0.170 if upper else 0.160) * cos(a), z)
        points.append(p)
        faces.append(t + count)
        count += len(p)
        info += [(upper, h, i, *q) for q in local]
    if KIND == 'kjempe':  # tennene i brystet peker inn mot midten
        for i in range(18):
            m, u = (1 if i % 2 else -1), (i // 2 + 0.5) / 9 * 2 - 1 + 0.03 * rng.normal()
            h = 0.050 + 0.045 * (1 - u * u) * rng.random() + 0.02 * (1 - u * u)
            p, t = tooth(0.030, h, 0.026, 100 + i)
            local = p.copy()
            turn = Matrix.Rotation(m * (pi / 2 - 0.5 * u * m * m), 3, 'Y') @ Matrix.Rotation(0.1 * rng.normal(), 3, 'X')
            p = p @ np.array(turn, np.float32).T + vec(m * 0.088 * (1 - u * u) ** 0.5, -0.165 + 0.03 * u * u, MAW[2] + 0.215 * u)
            points.append(p)
            faces.append(t + count)
            count += len(p)
            info += [(2, h, 50 + i, *q) for q in local]
    return np.concatenate(points), np.concatenate(faces), np.array(info, np.float32)


def tooth_colour(info):
    """Gule og brune, med blod ved roten."""
    t = np.clip(-info[:, 5] / info[:, 1], 0, 1)
    spot = noise(info[:, 3:6] + info[:, 2:3], (160, 160, 50), 2)
    c = f.mix(vec(0.34, 0.25, 0.10), vec(0.60, 0.53, 0.33), smooth(0.1, 0.8, t) * (0.5 + spot))
    c = f.mix(c, vec(0.20, 0.13, 0.05), 0.7 * smooth(0.55, 0.75, spot))
    c = f.mix(c, vec(0.22, 0.02, 0.015), 0.9 * smooth(0.42, 0.10, t + 0.35 * (spot - 0.5)))
    return c * (0.55 + 0.45 * smooth(0, 0.35, t))[:, None]


def eyes():
    """Små, lyse pupiller langt inne i mørket, hver med en tynn ring rundt, som på tegningen."""
    points, faces = [], []
    for ex, ey, ez, k in EYES:
        centre = vec(ex, ey - 0.014 - 0.033 * k, ez)
        for inner, outer in ((0, 0.0040), (0.0092, 0.0102)):
            first = len(points)
            for i in range(12):
                a = i / 12 * 2 * pi
                for r in (inner, outer):
                    points.append(centre + vec(cos(a) * r, 0, sin(a) * r) * k ** 0.5)
            for i in range(12):
                a, b = first + 2 * i, first + 2 * ((i + 1) % 12)
                faces += [(a, a + 1, b + 1), (a, b + 1, b)]
    return np.array(points), np.array(faces)


# --- Skjelett og bevegelser ---

def skeleton():
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, head, tail, parent=None):
        b = data.edit_bones.new(name)
        b.head, b.tail = Vector(head), Vector(tail)
        b.parent = data.edit_bones[parent] if parent else None

    bone('Rot', (0, 0, 0), (0, 0, 0.15))
    bone('Hofte', (0, 0, 0.12), (0, 0, 0.38), 'Rot')
    bone('Rygg', (0, 0, 0.38), (0, 0, 0.68), 'Hofte')
    bone('Bryst', (0, 0, 0.68), (0, 0, 1.0), 'Rygg')
    bone('Hode', (0, 0.05, 1.06), (0, 0.05, 1.87), 'Bryst')
    bone('Kjeve', HINGE, (0, -0.32, 1.07), 'Hode')
    bone('Munn', MOUTH, (0, -0.5, 1.25), 'Hode')  # hit flyttes øynene til spilleren når det biter
    for side, (a, b, c) in ARMS.items():
        bone(f'Overarm.{side}', a, b, 'Bryst')
        bone(f'Underarm.{side}', b, c, f'Overarm.{side}')
        bone(f'Hånd.{side}', c, (c[0], c[1] - 0.12, 0.03), f'Underarm.{side}')
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def step(t, reach, lift):
    """Én hånd: halve runden står den på gulvet og går bakover, resten svinger den fram."""
    t %= 1
    if t < 0.5:
        return -reach + 4 * reach * t, 0.075
    u = (t - 0.5) * 2
    return reach * cos(pi * u), 0.075 + lift * sin(pi * u)


def walk(length, reach):
    """Går på hendene, én om gangen, og drar kroppen etter seg."""
    out = {}
    for i in range(0, 17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (30 + 3 * sin(2 * w), 7 * sin(w + 0.4), 0), 'Rygg': (8, 3 * sin(w), 6 * cos(w)), 'Bryst': (6, 0, 8 * cos(w)),
                'Hode': (-42 + 4 * sin(2 * w + 1), 12 - 7 * sin(w), -11 * cos(w)), 'Kjeve': (6 - 4 * sin(w), 0, 0),
                'flytt': (0.05 * sin(w), 0.03, 0.06 + 0.035 * sin(2 * w))}
        for side, phase in (('L', 0), ('R', 0.5)):
            y, z = step(t + phase, reach, 0.16)
            x = ARMS[side][2][0]
            pose[f'hånd.{side}'] = (x * 1.02, y - 0.50, z)
        out[length * t] = pose
    return out


def run(length, reach):
    """Kaster seg fram på begge hendene og svinger kroppen mellom armene."""
    out = {}
    for i in range(0, 17):
        t = i / 16
        w = 2 * pi * t
        lean = 42 - 13 * cos(w - 0.5)
        pose = {'Hofte': (lean, 4 * sin(w), 0), 'Rygg': (5 - 6 * sin(w), 0, 0), 'Bryst': (2, 0, 5 * cos(w)),
                'Hode': (-lean - 4 + 6 * sin(w), 6 * sin(w), -4 * cos(w)), 'Kjeve': (12 - 8 * sin(w), 0, 0),
                'flytt': (0, 0.06 - 0.10 * cos(w), 0.12 + 0.10 * sin(w - 0.6))}
        for side, phase in (('L', 0), ('R', 0.1)):
            y, z = step(t + phase, reach, 0.34)
            x = ARMS[side][2][0]
            pose[f'hånd.{side}'] = (x * 1.0, y - 0.55, z)
        out[length * t] = pose
    return out


def swim(length):
    """Ligger på skrå i vannet og tar tak med én arm om gangen. Vannflaten er 1,13 meter over rota."""
    out = {}
    for i in range(0, 17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (46 + 2 * sin(2 * w), 0, 7 * sin(w)), 'Rygg': (4, 5 * sin(w), 0), 'Bryst': (0, 8 * sin(w), 0),
                'Hode': (-46 + 2 * sin(2 * w), -9 * sin(w), -4 * sin(w)), 'Kjeve': (4 + 5 * sin(w), 0, 0), 'flat': False,
                'flytt': (0, 0.35, 0.04 + 0.025 * sin(2 * w))}
        for side, phase in (('L', 0), ('R', pi)):
            a = w + phase
            m = 1 if side == 'L' else -1
            pose[f'hånd.{side}'] = (m * (0.5 + 0.12 * cos(a)), -0.35 - 0.62 * sin(a), 0.85 + 0.5 * cos(a))
        out[length * t] = pose
    return out


def centre(frames, back):
    """Flytter hele figuren bakover, så hodet ikke henger langt foran midten når den bøyer seg fram."""
    for pose in frames.values():
        x, y, z = pose['flytt']
        pose['flytt'] = (x, y + back, z)
        for side in ARMS:
            x, y, z = pose[f'hånd.{side}']
            pose[f'hånd.{side}'] = (x, y + back, z)
    return frames


def stand(length):
    out = {}
    for i in range(9):
        w = 2 * pi * i / 8
        out[length * i / 8] = {
            'Hofte': (22 + 2 * sin(w), 2 * sin(w), 0), 'Bryst': (8 + 3 * sin(w + 0.5), 0, 0), 'Hode': (-29 - 3 * sin(w), 15 + 6 * sin(w), 5 * sin(2 * w)),
            'Kjeve': (-4 - 4 * sin(w), 0, 0), 'flytt': (0, 0, 0.03 + 0.012 * sin(w)),
            'hånd.L': (0.62, -0.38, 0.075), 'hånd.R': (-0.58, -0.30, 0.075)}
    return out


def attack():
    """Reiser seg, griper rundt hodet ditt, rister deg, og biter igjen. Tennene møtes på bilde 26."""
    def grip(roll, open_, lean=8):
        return {'Hofte': (lean, roll * 0.4, 0), 'Bryst': (6, roll * 0.3, 0), 'Hode': (-4, roll, 0), 'Kjeve': (open_, 0, 0), 'flat': False,
                'flytt': (0, -0.1, 0.12), 'hånd.L': (0.34, -0.86, 1.12), 'hånd.R': (-0.34, -0.86, 1.18)}
    return {
        0: {'Hofte': (14, 0, 0), 'Hode': (-14, 0, 0), 'Kjeve': (6, 0, 0), 'hånd.L': (0.55, -0.25, 0.09), 'hånd.R': (-0.52, -0.25, 0.09), 'flytt': (0, 0, 0.05)},
        6: {'Hofte': (-10, 0, 0), 'Bryst': (-8, 0, 0), 'Hode': (6, 0, 0), 'Kjeve': (18, 0, 0), 'flytt': (0, 0.05, 0.25), 'flat': False,
            'hånd.L': (0.78, -0.35, 1.55), 'hånd.R': (-0.76, -0.35, 1.6)},
        12: grip(0, 20), 15: grip(8, 22), 18: grip(-8, 20), 21: grip(7, 23), 24: grip(0, 24, 14),
        26: grip(0, -33, 17), 36: grip(0, -33, 17),
    }


HELP = """Slik endrer dere monsteret

Bevegelsene heter Stå, Gå, Løp, Svøm og Angrep. Klikk på skjelettet, åpne fanen Animation og velg
bevegelse i Action Editor. Mellomrom spiller av.

Se angrepet med spillerens øyne: velg Angrep og trykk 0 på talltastaturet,
eller View > Cameras > Active Camera. I spillet kommer monsteret alltid rett mot øynene.

Bøy knoklene: klikk på skjelettet, trykk Ctrl+Tab, trykk R for å vri, og I for å lagre stillingen.
Farger: huden er et bilde som heter Hud. Mal rett på figuren i fanen Texture Paint, og lagre bildet også.
Form: klikk på kroppen og bruk fanen Sculpting.

Ikke gi nytt navn til knokler eller bevegelser. Figuren skal stå midt på gulvet og se mot -Y.
"""


def main():
    s.clean()
    bpy.context.view_layer.update()
    rig = skeleton()

    points, faces = f.surface(shape, (-0.82, -0.42, -0.02), (0.82, 0.44 if HIGH > 1.92 else 0.34, HIGH), 0.0075)
    body = f.make_mesh('Kropp', points, faces, TRIANGLES)
    image = f.paint(body, 2048 if KIND == 'vanlig' else 1024, shape, skin)
    body.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.55))
    f.bind(body, rig, weights(f.points_of(body.data)))

    if KIND == 'hornet':  # panseret er en egen del, så det kan slås av
        global ARMOUR
        ARMOUR = True
        points, faces = f.surface(lambda p: plates(p) + 0.006 * (noise(p, 26, 3) - 0.5), (-0.82, -0.42, 0.3), (0.82, 0.44, HIGH), 0.0075)
        shell = f.make_mesh('Panser', points, faces, 3200)
        image = f.paint(shell, 512, plates, skin)
        shell.data.materials.append(f.material('Panser', image=f.picture('Panser', image), rough=0.7))
        f.bind(shell, rig, weights(f.points_of(shell.data)))
        ARMOUR = False

    points, faces, info = teeth()
    mesh = f.make_mesh('Tenner', points, faces)
    colours = mesh.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT')
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = tooth_colour(info)
    colours.data.foreach_set('color_srgb', rgba.ravel())
    m = f.material('Tann', rough=0.35)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    mesh.data.materials.append(m)
    f.bind(mesh, rig, {'Hode': info[:, 0] == 1, 'Kjeve': info[:, 0] == 0, 'Bryst': info[:, 0] == 2})

    points, faces = eyes()
    mesh = f.make_mesh('Pupiller', points, faces)
    mesh.data.materials.append(f.material('Pupill', (0.9, 0.86, 0.7), glow=1, two_sided=True))
    f.bind(mesh, rig, {'Hode': np.ones(len(points))})

    s.action(rig, 'Stå', centre(stand(72), 0.42))
    s.action(rig, 'Gå', centre(walk(24, 0.30), 0.45))
    s.action(rig, 'Løp', centre(run(14, 0.44), 0.45))
    s.action(rig, 'Svøm', swim(28))
    s.action(rig, 'Angrep', attack())

    # Kameraet er der øynene til spilleren er mens det angriper.
    data = bpy.data.cameras.new('Spillerens øyne')
    data.lens_unit = 'FOV'
    data.angle = 1.6
    data.clip_start = 0.02
    camera = bpy.data.objects.new('Spillerens øyne', data)
    camera.rotation_euler = (pi / 2, 0, 0)
    bpy.context.scene.collection.objects.link(camera)
    scene = bpy.context.scene
    scene.camera = camera
    for frame, gap in ((0, 0.8), (6, 0.75), (12, 0.45), (24, 0.32), (26, 0.12), (36, 0.12)):
        scene.frame_set(frame)
        camera.location = rig.pose.bones['Munn'].matrix.to_translation() + Vector((0, -gap, 0))
        camera.keyframe_insert('location', frame=frame)
    camera.animation_data.action.name = 'Kamera'
    lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA'))
    lamp.location = (1.2, -2.2, 2.6)
    lamp.rotation_euler = (Vector((0, 0, 1)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy = 90
    scene.collection.objects.link(lamp)
    scene.frame_end = 36
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    main()
