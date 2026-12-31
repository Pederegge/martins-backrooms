"""Bygger mesteren i arenaen: en tre meter høy gladiator kledd som en romersk centurion.

Kroppen, skjelettet og gangen er de samme som hos bøddelen, se lag_boddel.py. Rustningen, hjelmen, sverdet og slagene er hans egne.
Hjelmen er lukket, så han er en kriger og ikke et romvesen. Bare øynene gløder.
Kjør: python lag_mester.py <mester.blend>
"""
from math import cos, pi, sin

import cv2
import numpy as np

import form as f
import lag_boddel as b
import lag_vakt as v
import skjelett as s
from form import ball, join, noise, smooth, tube, vec

TRIANGLES = 12800
BRONZE, GILT = vec(0.300, 0.165, 0.052), vec(0.72, 0.50, 0.21)
RED, WINE = vec(0.360, 0.022, 0.020), vec(0.115, 0.010, 0.014)
IRON, BRIGHT = vec(0.150, 0.158, 0.172), vec(0.50, 0.50, 0.49)
LEATHER = vec(0.150, 0.080, 0.045)

# Brun, værbitt hud i stedet for den grønne.
b.MOSS, b.PALE, b.DEEP = vec(0.225, 0.125, 0.078), vec(0.330, 0.205, 0.135), vec(0.105, 0.056, 0.038)
b.MOUTH = (0, -9, 2.4)                         # munnen er bak hjelmen
b.HORN = [(9, 9, 9), (9, 9, 9.1), (9, 9, 9.2), (9, 9, 9.3), (9, 9, 9.4)]
b.EYES = [(0.084, -0.366, 2.600), (-0.084, -0.366, 2.600)]
b.EYE = 0.030

MID = (0, -0.150, 2.585)                       # midten av hjelmen
SHIELD = (0.925, -0.010, 1.420)


def head(p):
    return join(ball(p, *b.SKULL), tube(p, [(0, -0.02, 2.20), (0, -0.13, 2.42)], (0.165, 0.145)), 0.06)


def knobs(p):
    return 0.006 * (noise(p, 9, 2) - 0.5)


def legs(p):
    """Som hos bøddelen, men med støvler i stedet for klør."""
    d = np.full(len(p), 9, np.float32)
    for m in (-1, 1):
        x, y, z = b.leg(m)[2]
        one = tube(p, b.leg(m), (0.215, 0.138, 0.102))
        one = join(one, ball(p, (m * 0.275, -0.045, 1.05), (0.190, 0.195, 0.250)), 0.08)
        one = join(one, ball(p, (m * 0.330, 0.070, 0.53), (0.132, 0.142, 0.200)), 0.07)
        one = join(one, tube(p, [(x, 0.06, 0.085), (x + m * 0.012, -0.16, 0.070), (x + m * 0.016, -0.265, 0.050)], (0.100, 0.096, 0.066)), 0.05)
        d = np.minimum(d, np.maximum(one, 0.004 - p[:, 2]))
    return d


def dome(p, more=0.0):
    return ball(p, MID, (0.222 + more, 0.268 + more, 0.262 + more))


def plume(p):
    """Busten på tvers over hjelmen, som hos en centurion."""
    x, y, z = p.T
    a = np.arctan2(x, z - 2.60)
    far = np.hypot(x * 0.94, z - 2.60)
    comb = 0.012 * np.abs(np.sin(a * 21)) + 0.020 * (noise(p, (16, 16, 16), 2) - 0.5)
    return np.maximum(np.maximum(far - 0.505 + comb, 0.262 - far), np.maximum(np.abs(y + 0.115) - 0.046 - 0.02 * smooth(0.30, 0.48, far), np.abs(a) - 1.42)) * 0.8


def helmet(p):
    x, y, z = p.T
    d = v.shell(p, MID, (0.222, 0.268, 0.262), 0.028, 2.585 - z)
    # Visiret går hele veien rundt, ned til haken.
    r = np.hypot(x / 0.214, (y - MID[1]) / 0.262)
    wall = np.maximum(np.abs(r - 1) * 0.225 - 0.015, np.maximum(2.315 + 0.10 * smooth(-0.30, 0.10, y) - z, z - 2.600))
    for m in (-1, 1):                          # åpningene til øynene, og hull å puste gjennom
        eye = np.maximum(np.abs(z - 2.600 - 0.16 * (m * x - 0.080)) - 0.021, np.abs(m * x - 0.090) - 0.058)
        d = np.where(y < -0.2, np.maximum(d, -eye), d)
        wall = np.where(y < -0.2, np.maximum(wall, -eye), wall)
        for i in range(3):
            wall = np.where(y < -0.2, np.maximum(wall, -np.maximum(np.abs(z - 2.495 + 0.048 * i) - 0.011, np.abs(m * x - 0.072 + 0.006 * i) - 0.040)), wall)
    d = np.minimum(d, wall)
    brow = np.hypot(x / 1.0, (y - MID[1]) / 1.17)      # bremmen over pannen og ned i nakken
    low = 2.668 - 0.13 * smooth(-0.15, 0.25, y) + 0.015 * np.cos(np.arctan2(x, -y) * 2)
    d = np.minimum(d, np.maximum(np.abs(z - low + 0.16 * (brow - 0.22)) - 0.013, np.maximum(brow - 0.312, 0.20 - brow)))
    d = np.minimum(d, np.maximum(np.abs(x) - 0.017, np.maximum(np.abs(dome(p) - 0.004) - 0.018, 2.47 - z + 2 * smooth(-0.2, 0, y))))  # nesen
    d = np.minimum(d, np.maximum(np.maximum(np.abs(y + 0.115) - 0.028, np.abs(np.hypot(x * 0.94, z - 2.60) - 0.262) - 0.016), 2.72 - z))  # skinna busten står i
    return d


def hood(p):
    return np.minimum(helmet(p), plume(p))


def steps(t, size):
    """En tann per bånd, så hvert bånd ligger litt utenpå det neste."""
    return t / size - np.floor(t / size)


def bands(p):
    """Brynjen: plater i bånd rundt kroppen, over skuldrene og ned den høyre armen."""
    x, y, z = p.T
    k = steps(z - 1.395, 0.112)
    d = np.maximum(np.abs(b.torso(p) - 0.018 - 0.020 * (1 - k)) - 0.012, np.maximum(1.400 - z, z - 2.045 + 0.35 * np.abs(x) * (np.abs(x) > 0.2)))
    d = np.maximum(d, np.where((np.abs(x) < 0.006) & (y < 0), 1, -9) * 0.01)
    for m in (-1, 1):
        for i in range(4):
            c = (m * (0.490 + 0.042 * i), 0.025, 2.165 - 0.080 * i)
            d = np.minimum(d, v.shell(p, c, (0.262 - 0.012 * i, 0.262 - 0.008 * i, 0.225), 0.026, np.maximum(c[2] - 0.005 - z + 0.34 * (np.abs(x) - 0.50), 0.250 - m * x)))
    a, mid, c = (vec(*q) for q in b.arm(-1))
    for start, end, n, big in ((a * 0.45 + mid * 0.55, mid, 3, (0.150, 0.128)), (mid, mid * 0.08 + c * 0.92, 5, (0.138, 0.100))):
        way = (end - start) / np.linalg.norm(end - start)
        t = (p - start) @ way / np.linalg.norm(end - start)
        off = np.linalg.norm(p - start - ((p - start) @ way)[:, None] * way, axis=1)
        ring = big[0] + (big[1] - big[0]) * t + 0.016 * (1 - steps(np.clip(t, 0, 0.999), 1 / n))
        d = np.minimum(d, np.maximum(np.abs(off - ring) - 0.011, np.maximum(-t, t - 1) * np.linalg.norm(end - start)))
    return d


def shield(p):
    """Et lite, rundt skjold spent på den venstre underarmen."""
    x, y, z = p.T
    q = p - vec(*SHIELD)
    lean = q[:, 0] + 0.10 * q[:, 2]
    r = np.hypot(q[:, 1], q[:, 2])
    d = np.maximum(np.abs(lean + 0.9 * r * r - 0.030) - 0.013, r - 0.292)
    d = np.minimum(d, np.maximum(np.abs(lean + 0.9 * r * r - 0.034) - 0.022, np.abs(r - 0.280) - 0.016))
    d = np.minimum(d, ball(q, (0.030, 0, 0), (0.055, 0.082, 0.082)))
    return np.minimum(d, tube(p, [(0.80, -0.02, 1.42), (0.93, -0.01, 1.42)], (0.055, 0.045)))


def trim(p):
    """Det som er av bronse: leggskinnene, spennen og skjoldet."""
    x, y, z = p.T
    d = shield(p)
    for m in (-1, 1):
        d = np.minimum(d, v.shell(p, (m * 0.330, 0.02, 0.44), (0.164, 0.178, 0.330), 0.026, y + 0.010))
        d = np.minimum(d, v.shell(p, (m * 0.312, -0.055, 0.780), (0.160, 0.160, 0.145), 0.026, y + 0.060))
    d = np.minimum(d, np.maximum(np.hypot(x, z - 1.335) - 0.098, np.abs(y + 0.352) - 0.020))
    for m in (-1, 1):                          # to runde medaljer på brystet
        d = np.minimum(d, np.maximum(np.hypot(x - m * 0.165, z - 1.940) - 0.058, np.abs(b.torso(p) - 0.036) - 0.022) + (y > 0))
    return d


def armour(p):
    return np.minimum(np.minimum(hood(p), bands(p)), trim(p))


def straps(p):
    x, y, z = p.T
    d = np.maximum(np.abs(np.hypot(x / 1.05, (y + 0.005) / 1.03) - 0.318) - 0.020, np.abs(z - 1.335) - 0.066)
    for m in (-1, 1):                          # reimer rundt anklene
        for h in (0.20, 0.27):
            d = np.minimum(d, np.maximum(np.abs(np.hypot(x - m * 0.332, y - 0.045) - 0.112) - 0.013, np.abs(z - h - 0.12 * (y - 0.04)) - 0.016))
    return d


def strips(p):
    """Lærstrimlene over skjørtet."""
    x, y, z = p.T
    a = np.arctan2(x, -y)
    low = smooth(1.33, 0.75, z)
    r = np.hypot(x / 1.06, y / 0.98) - (0.322 + 0.120 * low ** 0.8)
    gap = np.abs(steps(a + pi / 15, 2 * pi / 15) - 0.5) * 2 * pi / 15 * 0.40
    return np.maximum(np.maximum(np.abs(r) - 0.013, np.maximum(0.955 + 0.6 * np.maximum(0, gap - 0.055) - z, z - 1.330)), gap - 0.074)


def tunic(p):
    x, y, z = p.T
    a = np.arctan2(x, -y)
    low = smooth(1.33, 0.70, z)
    r = np.hypot(x / 1.06, y / 0.98) - (0.284 + 0.140 * low ** 0.8 + 0.016 * np.sin(a * 13 + 2 * np.sin(a * 3)) * low)
    return np.maximum(np.abs(r) - 0.012, np.maximum(0.800 + 0.02 * np.sin(a * 9) - z, z - 1.330))


def cloth(p):
    return np.minimum(strips(p), tunic(p))


for name, what in dict(legs=legs, head=head, knobs=knobs, hood=hood, armour=armour, straps=straps, cloth=cloth).items():
    setattr(b, name, what)

old_skin, old_weights = b.skin, b.weights


def skin(p, n, open_):
    x, y, z = p.T
    c = old_skin(p, n, open_)
    light = (b.LIFT * open_ ** 1.15 * (0.80 + 0.20 * n[:, 2]))[:, None]
    parts = [b.body(p), helmet(p), plume(p), bands(p), trim(p), straps(p), strips(p), tunic(p)]
    which = np.argmin(np.stack(parts), 0)
    grime = smooth(0.45, 0.72, noise(p + 31, 6, 3))[:, None]

    def lay(on, colour):
        c[on] = colour[on] * light[on]

    def metal(dark, bright, shape_):
        m = f.mix(dark * 0.70, dark * 1.30, smooth(0.30, 0.72, noise(p, (7, 7, 3), 3)))
        scratch = smooth(0.018, 0.004, np.abs(noise(p + 9, (5, 5, 50), 2) - 0.5)) * smooth(0.45, 0.6, noise(p + 4, 6, 2))
        worn = b.edges(shape_, p, n, 0.010)
        m = f.mix(m, bright, np.clip(0.85 * smooth(0.45, 0.85, worn + 0.35 * (noise(p, 28, 2) - 0.5)) + 0.45 * scratch, 0, 1))
        return m * (v.lit(p, n, b.dents) * (0.75 + 0.50 * np.clip(n[:, 2], 0, 1)))[:, None]

    iron, bronze = metal(IRON, BRIGHT, armour), metal(BRONZE, GILT, armour)
    gilt = ((np.abs(z - 2.655) < 0.055) & (np.hypot(x, y + 0.15) > 0.225)) | (np.abs(x) < 0.022) & (y < 0) | (z > 2.80) | (z < 2.36)
    lay((which == 1) & ~gilt, iron)
    lay((which == 1) & gilt, bronze)
    lay(which == 3, iron)
    lay(which == 4, bronze)
    q = p - vec(*SHIELD)
    r = np.hypot(q[:, 1], q[:, 2])
    ray = np.abs(steps(np.arctan2(q[:, 1], q[:, 2]), pi / 4) - 0.5) * 2 * r * 0.5 < 0.030
    paint = f.mix(WINE, RED, smooth(0.3, 0.7, noise(p, 12, 3)))
    lay((which == 4) & (x > 0.86) & (r < 0.262) & (r > 0.088) & ~(ray & (r < 0.215)), paint * 0.9)
    hair = noise(p, (60, 60, 6), 2)
    lay(which == 2, f.mix(WINE, RED * 1.35, smooth(0.30, 0.70, hair)))
    leather = f.mix(LEATHER * 0.65, LEATHER * 1.3, smooth(0.3, 0.7, noise(p, 14, 3)))
    leather = f.mix(leather, LEATHER * 2.0, 0.5 * b.edges(cloth, p, n, 0.010)) * v.lit(p, n, b.hide)[:, None]
    lay((which == 5) | (which == 6) | (which == 0) & (z < 0.29 + 0.03 * np.sin(np.arctan2(y, np.abs(x) - 0.33) * 3)), leather)
    a = np.arctan2(x, -y)
    stud = (np.abs(steps(a + pi / 15, 2 * pi / 15) - 0.5) * 2 * pi / 15 * 0.40 < 0.026) & (np.abs(steps(z - 0.985, 0.095) - 0.5) * 0.095 < 0.024)
    lay((which == 6) & stud, bronze * 1.1)
    lay(which == 7, f.mix(WINE, RED, smooth(0.35, 0.75, noise(p, (9, 9, 2.5), 3))) * 0.85)
    dusty = 0.40 * smooth(0.55, 0.03, z)
    return f.mix(f.mix(c, b.DUST[None] * 0.55 * light, dusty), b.SOOT[None] * light, (0.22 * grime)[:, 0])


def weights(p):
    w = old_weights(p)
    near = np.minimum(b.body(p), np.minimum(bands(p), cloth(p)))
    hard = {'Hode': (hood(p) < near + 0.004) & (z_of(p) > 2.27), 'Underarm.L': (shield(p) < near + 0.004) & (p[:, 0] > 0.80)}
    for bone, on in hard.items():
        for name in w:
            w[name] = np.where(on, float(name == bone), w[name])
    return w


def z_of(p):
    return p[:, 2]


# --- Sverdet og naglene ---

def bits():
    """Et bredt, kort romersk sverd i høyre hånd. Eggen vender framover, så den treffer først når han hogger."""
    out = v.Pieces()
    x, y, z = b.grip(-1)
    at = lambda ahead, up: np.array((x, y - ahead, z + up), float)
    wide = [(0.150, 0.066), (0.34, 0.055), (0.62, 0.052), (0.86, 0.064), (0.98, 0.058), (1.20, 0.0)]
    first = len(out.points)
    for up, w in wide:                         # fem punkter på tvers: egg, flate, rygg, flate, egg
        for ahead, side, colour in ((w, 0, BRIGHT * 1.25), (0, 0.013, BRIGHT * 0.62), (-w, 0, BRIGHT * 1.25), (0, -0.013, BRIGHT * 0.62)):
            out.points.append(at(ahead, up) + (side * (w > 0), 0, 0)); out.colours.append(colour); out.bones.append('Hånd.R')
    for i in range(len(wide) - 1):
        for k in range(4):
            p, q = first + 4 * i + k, first + 4 * i + (k + 1) % 4
            out.faces.append((p, q, q + 4, p + 4))
    turned = ((1, 0, 0), (0, 1, 0))
    out.ring([at(0, h) for h in (0.112, 0.120, 0.150, 0.158)], [0.02, 0.078, 0.070, 0.02], [GILT * 0.5, GILT * 0.8, GILT, GILT * 0.6], 'Hånd.R', 10, across=((0.72, 0, 0), (0, 1.1, 0)))
    out.ring([at(0, h) for h in (-0.110, 0.115)], [0.024, 0.024], [LEATHER * 1.6, LEATHER * 1.2], 'Hånd.R', 8, across=turned)
    out.ring([at(0, h) for h in (-0.190, -0.180, -0.145, -0.110, -0.100)], [0.004, 0.034, 0.050, 0.034, 0.018], [GILT * 0.6, GILT * 0.8, GILT, GILT * 0.7, GILT * 0.5], 'Hånd.R', 9, across=turned)
    return out


# --- Slagene ---

GUARD = b.BARE_HANDS | {'hånd.L': (0.62, -0.62, 1.52), 'albue.L': (1, 0.2, -0.4), 'neve': (24, 0, 30), 'åpen.R': 0, 'åpen.L': 0}


def blend(a, c, t):
    keys = {**a, **c}
    zero = lambda v_: 0 if isinstance(v_, (int, float)) else (0,) * len(v_)
    mixed = lambda p, q: p + (q - p) * t if isinstance(p, (int, float)) else tuple(i + (j - i) * t for i, j in zip(p, q))
    return {k: mixed(a.get(k, zero(keys[k])), c.get(k, zero(keys[k]))) for k in keys}


READY = GUARD | {'Hofte': (8, 0, 0), 'Rygg': (8, 0, 0), 'Bryst': (9, 0, 0), 'Hode': (-24, 0, 0), 'flytt': (0, 0, -0.13), 'fot.L': (-0.16, 0, 0), 'fot.R': (0.16, 0, 0)}


def guard(length):
    out = {}
    for frame, pose in b.wait_(length).items():
        breath = sin(4 * pi * frame / length)
        out[frame] = pose | {k: GUARD[k] for k in ('albue.L', 'neve', 'åpen.R', 'åpen.L')} | {'hånd.L': (0.62, -0.62, 1.52 + 0.02 * breath)}
    return out


def rush(length, reach, lift):
    out = {}
    for frame, pose in b.charge(length, reach, lift).items():
        w = 2 * pi * frame / length
        out[frame] = pose | {'åpen.R': 0, 'åpen.L': 0, 'hånd.L': (0.60, -0.66 + 0.06 * cos(w), 1.52), 'neve': (24, 0, 30), 'albue.L': (1, 0.2, -0.4), 'sverd': (52, 0, -8)}
    return out


def chop():
    return {frame: pose | {'åpen.R': 0, 'åpen.L': 0} for frame, pose in b.pound().items()}


# Til høyre med sverdet bak seg, og over til venstre. Bladet ligger flatt.
RIGHT = READY | {'Hofte': (6, 0, -20), 'Rygg': (6, 0, -14), 'Bryst': (6, 0, -26), 'Hode': (-16, 0, 48), 'hånd.R': (-0.98, 0.10, 1.72), 'sverd': (84, 0, -140), 'fot.R': (0.30, 0, 0), 'fot.L': (-0.24, 0, 0), 'albue.R': (-0.6, 0.6, 0.2)}
FRONT = READY | {'Hofte': (14, 0, 0), 'Rygg': (12, 0, 4), 'Bryst': (12, 0, 6), 'Hode': (-26, 0, -4), 'flytt': (0, -0.10, -0.20), 'hånd.R': (-0.26, -1.10, 1.34), 'sverd': (92, 0, 6), 'fot.L': (-0.34, 0, 0), 'fot.R': (0.24, 0.05, 10), 'albue.R': (-1, 0.2, -0.1), 'hånd.L': (0.80, -0.30, 1.40)}
LEFT = READY | {'Hofte': (12, 0, 20), 'Rygg': (10, 0, 12), 'Bryst': (10, 0, 22), 'Hode': (-22, 0, -42), 'flytt': (0, -0.10, -0.18), 'hånd.R': (0.42, -0.66, 1.52), 'sverd': (88, 0, 112), 'fot.L': (-0.34, 0, 0), 'fot.R': (0.24, 0.05, 10), 'albue.R': (-0.7, -0.5, 0.2), 'hånd.L': (0.96, 0.05, 1.42)}


def cross():
    """To hogg på tvers, det andre tilbake samme vei. Treffer i bilde 24 og 40."""
    return {0: READY, 10: blend(READY, RIGHT, 0.8), 17: RIGHT, 21: blend(RIGHT, READY, 0.12), 24: FRONT, 27: LEFT, 34: blend(LEFT, READY, 0.08), 37: LEFT, 40: FRONT, 43: blend(FRONT, RIGHT, 0.8), 50: blend(RIGHT, READY, 0.5), 60: READY}


def thrust():
    """Trekker sverdet tilbake langs hofta og støter rett fram med hele kroppen bak. Treffer i bilde 24."""
    back = READY | {'Hofte': (16, 0, -24), 'Rygg': (8, 0, -10), 'Bryst': (4, 0, -18), 'Hode': (-22, 0, 48), 'flytt': (0, 0.14, -0.26), 'hånd.R': (-0.78, 0.26, 1.34), 'sverd': (92, 0, 0), 'albue.R': (-0.5, 1, 0.1), 'hånd.L': (0.42, -0.86, 1.58), 'fot.L': (-0.30, 0, 0), 'fot.R': (0.36, 0, 0)}
    out = READY | {'Hofte': (24, 0, 18), 'Rygg': (12, 0, 10), 'Bryst': (10, 0, 18), 'Hode': (-34, 0, -40), 'flytt': (0, -0.26, -0.28), 'hånd.R': (-0.22, -1.28, 1.52), 'sverd': (92, 0, 0), 'albue.R': (-1, 0.2, -0.3), 'hånd.L': (0.90, 0.20, 1.40), 'fot.L': (-0.62, 0, 0), 'fot.R': (0.44, 0.08, 24)}
    return {0: READY, 10: blend(READY, back, 0.85), 18: back, 21: blend(back, READY, 0.1), 24: out, 31: blend(out, READY, 0.08), 44: READY}


HELP = """Dette er mesteren i arenaen, en gladiator kledd som centurion.

Bevegelsene: Stå, Gå, Jakt, Angrep (hogg ovenfra, treffer i bilde 22), Sveip (to hogg på tvers, treffer i 24 og 40), Stikk (støt, treffer i 24), Truffet og Fall. Den skal se mot -Y.
"""

CLIPS = (('Stå', guard(76)), ('Gå', b.walk(36, 0.34, 0.14)), ('Jakt', rush(26, 0.46, 0.20)), ('Angrep', chop()), ('Sveip', cross()), ('Stikk', thrust()), ('Truffet', b.struck()), ('Fall', b.fall()))


def main():
    s.clean()
    rig = b.skeleton()
    points, faces = f.surface(b.shape, (-1.02, -0.62, -0.03), (1.10, 0.60, 3.20), 0.0092)
    figure = f.make_mesh('Kropp', points, faces, TRIANGLES)
    image = cv2.resize(f.paint(figure, 2048, b.shape, skin), (1536, 1536), interpolation=cv2.INTER_AREA)
    figure.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.6))
    f.bind(figure, rig, weights(f.points_of(figure.data)))
    d = bits()
    f.bind(v.coloured('Sverd', d.points, d.faces, d.colours, 0.4), rig, v.one_each(d.bones))
    points, faces = b.glow()
    mesh = f.make_mesh('Glød', points, v.Faces(faces))
    mesh.data.materials.append(f.material('Glød', (0.42, 0.085, 0.008), glow=1.0, two_sided=True))
    f.bind(mesh, rig, v.one_each(['Hode'] * len(points)))
    for name, frames in CLIPS:
        b.action(rig, name, frames)
    s.note(HELP)
    s.save(v.OUT)


if __name__ == '__main__':
    main()
