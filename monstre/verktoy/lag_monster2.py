"""Bygger monster 2 etter Martins tegninger, forside og bakside.

Grå kropp uten bein med åpent, blodig bryst. En tykk, lilla tentakel kommer opp av halsen, bøyer seg over og holder
det løse hodet, som har to lange, mørke øyne og en sprekk i siden. Den ene armen er tynn. Den andre er en robotarm med sag.
Munnen er ikke på tegningen. Den synes bare som en strek til den åpner seg når monsteret angriper.
Kjør: python lag_monster2.py <monster-sag.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import lag_monster as m
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
rng = np.random.default_rng(8)

TRIANGLES = 10500
ELBOW = (0.60, 0.15, 0.66)
WRIST = (0.64, -0.10, 0.30)
m.ARMS['L'] = [(0.29, 0.02, 0.93), ELBOW, WRIST]
m.ARMS['R'] = [(-0.29, 0.02, 0.93), (-0.60, 0.17, 0.60), (-0.62, -0.08, 0.075)]
NECK = [(0.0, 0.04, 0.95), (0.05, 0.07, 1.15), (0.17, 0.08, 1.37), (0.235, 0.04, 1.60), (0.15, -0.03, 1.80), (-0.04, -0.11, 1.85), (-0.18, -0.19, 1.74), (-0.225, -0.235, 1.58)]
ROUND = (0.082, 0.080, 0.082, 0.080, 0.074, 0.064, 0.054, 0.046)
HEAD = vec(-0.235, -0.27, 1.415)
LIP = HEAD[2] - 0.072       # høyden på munnen
EYES = [(HEAD[0] + 0.050, 1.0), (HEAD[0] - 0.050, 0.92)]
SAW = vec(0.655, -0.215, 0.205)
AXIS = vec(0.42, -0.90, 0.10) / np.linalg.norm(vec(0.42, -0.90, 0.10))


# --- Kroppen ---

def ribs(p):
    """Ribbeina er brukket ut i midten og står som tenner rundt hullet."""
    d = np.full(len(p), 9, np.float32)
    for k in (-1, 1):
        for i in range(5):
            z = 0.88 - 0.068 * i
            wide = 0.070 + 0.022 * i
            d = np.minimum(d, tube(p, [(k * (wide + 0.075), -0.105, z - 0.055), (k * (wide + 0.02), -0.175, z - 0.020), (k * (wide - 0.040 + 0.012 * ((i + (k > 0)) % 3)), -0.205, z + 0.020)], (0.017, 0.015, 0.004)))
    return d


def spine(p):
    d = np.full(len(p), 9, np.float32)
    for i in range(7):
        d = np.minimum(d, ball(p, (0, 0.010, 0.52 + 0.058 * i), (0.030, 0.034, 0.022)))
    return d


def hollow(p):
    """Det åpne brystet: smalt øverst og bredt nederst, som på tegningen. 1 er kanten."""
    x, y, z = p.T
    wide = 0.045 + 0.115 * smooth(0.95, 0.60, z)
    return np.sqrt((x / wide) ** 2 + ((y + 0.17) / 0.17) ** 2 + ((z - 0.735) / 0.205) ** 2)


def trunk(p):
    x, y, z = p.T
    d = ball(p, (0, 0.035, 0.715), (0.225, 0.165, 0.290))
    d = join(d, tube(p, [(-0.29, 0.02, 0.935), (0, 0.045, 0.955), (0.29, 0.02, 0.935)], (0.056, 0.080, 0.058)), 0.09)
    d = join(d, ball(p, (0, 0.045, 0.420), (0.205, 0.145, 0.265)), 0.09)
    d = d - 0.009 * smooth(0.50, 0.58, z) * smooth(0.92, 0.86, z) * np.cos(2 * pi * (z - 0.5 * y) / 0.066) * (np.abs(x) > 0.02)
    d = join(d, tube(p, [(0, 0.175, 0.92), (0, 0.200, 0.70), (0, 0.180, 0.45), (0, 0.13, 0.24)], (0.015, 0.018, 0.016, 0.012)) + 0.006 * np.cos(z * 105), 0.03)
    for i in range(9):  # fillene der beina har vært
        a = i / 9 * 2 * pi
        q = (0.125 * cos(a), 0.045 + 0.085 * sin(a))
        long = 0.07 + 0.09 * ((i * 4) % 9) / 8
        d = join(d, tube(p, [(*q, 0.23), (q[0] * 1.1, q[1] * 1.1, 0.19 - long * 0.5), (q[0] * 0.95, q[1] + 0.02, 0.19 - long)], (0.034, 0.018, 0.004)), 0.03)
    d = cut(d, (hollow(p) - 1) * 0.075, 0.02)
    d = join(d, spine(p), 0.012)
    d = join(d, ribs(p), 0.010)
    for i in range(11):  # halsen er revet av, og huden står opp rundt tentakelen
        a = i / 11 * 2 * pi
        long = 0.05 + 0.05 * ((i * 3) % 5) / 4
        r = 0.092
        d = join(d, tube(p, [(r * cos(a), 0.045 + r * 0.8 * sin(a), 0.965), (r * 1.08 * cos(a), 0.045 + r * 0.9 * sin(a), 0.985 + long)], (0.026, 0.005)), 0.022)
    return d


def tentacle(p):
    d = tube(p, NECK, ROUND)
    t = f.along(p, NECK)
    d = d + 0.004 * np.cos(t * 2 * pi * 3.5)  # ringer
    # Sugekopper på innsiden av buen.
    for q, r in SUCKERS:
        d = join(d, ball(p, q, (r, r, r)), 0.010)
        d = cut(d, ball(p, q + (q - INNER) * -0.20, (r * 0.55,) * 3), 0.006)
    return d


INNER = np.array([0.02, -0.06, 1.55])


def _suckers():
    out = []
    path = m.between(NECK, 15)
    for i, q in enumerate(path[2:-2]):
        thick = np.interp(i + 2, np.linspace(0, 14, len(ROUND)), ROUND)
        way = INNER - q
        way = way / np.linalg.norm(way)
        side = np.cross(way, path[i + 3] - path[i + 1])
        side = side / np.linalg.norm(side)
        for k in (-1, 1):
            out.append(((q + way * thick * 0.86 + side * k * thick * 0.45).astype(np.float32), thick * 0.30))
    return out


SUCKERS = _suckers()


def skull(p):
    """Det løse hodet: langt og glatt, bredest nederst, med to lange øyehuler."""
    d = ball(p, HEAD + vec(0, 0.01, 0.045), (0.112, 0.140, 0.165))
    d = join(d, ball(p, HEAD + vec(0, 0, -0.055), (0.122, 0.135, 0.125)), 0.08)
    for i in range(8):  # revet hud rundt tentakelen
        a = i / 8 * 2 * pi
        d = join(d, tube(p, [HEAD + vec(0.050 * cos(a), 0.03 + 0.055 * sin(a), 0.175), HEAD + vec(0.056 * cos(a), 0.034 + 0.06 * sin(a), 0.225 + 0.03 * (i % 3))], (0.020, 0.004)), 0.018)
    for ex, k in EYES:
        d = cut(d, tube(p, [(ex, HEAD[1] - 0.095, HEAD[2] + 0.125 * k), (ex, HEAD[1] - 0.125, HEAD[2] + 0.045), (ex, HEAD[1] - 0.130, HEAD[2] - 0.025)], (0.016, 0.026, 0.021)), 0.018)
    # Kinnene er sunket inn.
    for k in (-1, 1):
        d = cut(d, ball(p, HEAD + vec(k * 0.150, -0.06, -0.02), (0.042, 0.08, 0.085)), 0.04)
    # Munnen er en smal sprekk med et hulrom bak.
    d = cut(d, ball(p, (HEAD[0], HEAD[1] - 0.10, LIP), (0.092, 0.100, 0.0065)) + 0.004 * (noise(p, (45, 45, 45), 2) - 0.5), 0.003)
    return cut(d, ball(p, (HEAD[0], HEAD[1] - 0.012, LIP), (0.088, 0.102, 0.062)), 0.01)


def stump(p):
    """Overarmen på robotsiden. Den slutter i en revet kant ved albuen."""
    a, b = (np.array(q) for q in m.ARMS['L'][:2])
    d = tube(p, [a, a * 0.12 + b * 0.88], (0.058, 0.040))
    d = join(d, ball(p, a + (0.012, 0, 0.004), (0.072, 0.066, 0.068)), 0.04)
    d = join(d, tube(p, [a * 0.8 + b * 0.2 + (0, -0.012, 0), a * 0.45 + b * 0.55 + (0, -0.014, 0)], (0.054, 0.044)), 0.04)
    for i in range(6):
        w = i / 6 * 2 * pi
        q = a * 0.13 + b * 0.87 + np.array([0.0, 0.034 * cos(w), 0.034 * sin(w)])
        d = join(d, tube(p, [q, q + (b - a) * (0.10 + 0.05 * (i % 3))], (0.014, 0.003)), 0.014)
    return d


def shape(p):
    d = join(trunk(p), tentacle(p), 0.025)
    d = np.minimum(d, 9)
    d = join(d, skull(p), 0.012)
    d = join(d, m.arm(p, 'R'), 0.035)
    d = join(d, stump(p), 0.035)
    return d + 0.006 * (noise(p, (22, 22, 9), 2) - 0.5)


def crack(p):
    """Sprekken på høyre side av ansiktet, sett forfra."""
    q = p - HEAD
    zig = 0.076 + 0.012 * np.sign(np.sin(q[:, 2] * 62)) * np.abs((q[:, 2] * 62 / pi) % 1 - 0.5) * 2
    return np.where((q[:, 1] < 0) & (q[:, 2] > -0.05) & (q[:, 2] < 0.16), np.abs(q[:, 0] - zig), 9)


def skin(p, n, open_):
    x, y, z = p.T
    light, height = m.bump(p, n)
    patch, spots = noise(p, 6, 3), noise(p + 11, 26, 3)
    # Grå og død hud.
    c = f.mix(vec(0.25, 0.255, 0.26), vec(0.50, 0.50, 0.485), smooth(0.30, 0.72, 0.65 * patch + 0.35 * spots))
    vein = np.abs(noise(p + 2, (13, 13, 8), 3) - 0.5)
    c = f.mix(c, vec(0.10, 0.075, 0.11), 0.65 * smooth(0.030, 0.004, vein))
    c = f.mix(c, vec(0.10, 0.09, 0.08), 0.6 * smooth(0.62, 0.78, spots))
    body, neck, face, thin, thick = trunk(p), tentacle(p), skull(p), m.arm(p, 'R'), stump(p)
    c = f.mix(c, vec(0.07, 0.065, 0.065), 0.8 * smooth(0.8, 1.8, f.along(p, m.ARMS['R'])) * (thin < 0.02))

    # Tentakelen er lilla og våt, med mørke flekker og lyse sugekopper.
    t = f.along(p, NECK)
    on = smooth(0.006, -0.002, neck - np.minimum(body, face))
    violet = f.mix(vec(0.085, 0.040, 0.15), vec(0.29, 0.16, 0.39), smooth(0.25, 0.75, 0.5 * noise(p + 40, 14, 3) + 0.5 * spots))
    violet = f.mix(violet, vec(0.04, 0.012, 0.07), 0.8 * smooth(0.58, 0.70, noise(p + 50, 19, 3)))
    cup = np.min([np.linalg.norm(p - q, axis=1) / r for q, r in SUCKERS], axis=0)
    violet = f.mix(violet, vec(0.52, 0.34, 0.50), 0.8 * smooth(1.25, 1.0, cup))
    violet = f.mix(violet, vec(0.10, 0.02, 0.08), smooth(0.72, 0.5, cup))
    c = f.mix(c, violet, on)

    # Hodet: sot øverst og rundt øynene, og helt svarte øyehuler.
    mine = smooth(0.006, -0.002, face - np.minimum(neck, body))
    q = p - HEAD
    c = f.mix(c, f.mix(vec(0.26, 0.26, 0.255), vec(0.47, 0.46, 0.435), 0.6 * patch + 0.4 * spots), 0.75 * mine)
    c = f.mix(c, vec(0.035, 0.032, 0.035), mine * 0.9 * smooth(0.085, 0.150, q[:, 2] + 0.05 * (spots - 0.5) + 0.35 * np.abs(q[:, 0])))
    for ex, k in EYES:
        hole = tube(p, [(ex, HEAD[1] - 0.095, HEAD[2] + 0.125 * k), (ex, HEAD[1] - 0.125, HEAD[2] + 0.045), (ex, HEAD[1] - 0.130, HEAD[2] - 0.025)], (0.016, 0.026, 0.021))
        c = f.mix(c, vec(0.10, 0.075, 0.08), mine * 0.85 * smooth(0.035, 0.006, hole + 0.012 * spots) * (q[:, 1] < 0))
        c = f.mix(c, vec(0.006, 0.005, 0.006), mine * smooth(0.007, 0.001, hole) * (q[:, 1] < 0))
        run = np.abs(q[:, 0] - (ex - HEAD[0]) - 0.05 * (noise(p, (3, 3, 26)) - 0.5))
        c = f.mix(c, vec(0.04, 0.012, 0.014), mine * 0.8 * smooth(0.012, 0.003, run) * (q[:, 2] < 0) * (q[:, 2] > -0.17) * (q[:, 1] < 0))
    c = f.mix(c, vec(0.015, 0.010, 0.010), mine * smooth(0.0065, 0.002, crack(p)))
    c = f.mix(c, vec(0.22, 0.03, 0.03), mine * 0.6 * smooth(0.020, 0.006, crack(p)))
    inside = np.linalg.norm((p - vec(HEAD[0], HEAD[1] - 0.012, LIP)) / vec(0.094, 0.108, 0.068), axis=1)
    raw = f.mix(vec(0.16, 0.018, 0.018), vec(0.38, 0.075, 0.062), noise(p, (55, 55, 25), 3))
    c = f.mix(c, raw * 0.8, mine * smooth(1.05, 0.98, inside))
    c = f.mix(c, vec(0.16, 0.02, 0.02), mine * 0.9 * smooth(0.016, 0.006, np.abs(p[:, 2] - LIP) + 0.010 * (spots - 0.5)) * (q[:, 1] < 0.02))

    # Brystet er revet opp. Innerst er det svart.
    hole = hollow(p) + 0.25 * (spots - 0.5)
    c = f.mix(c, raw, smooth(1.45, 1.05, hole) * (y < 0.05) * (body < 0.02))
    c = f.mix(c, vec(0.020, 0.004, 0.005), smooth(0.95, 0.75, hole) * (body < 0.02))
    bone = np.minimum(ribs(p), spine(p) + 0.001)
    pale = f.mix(vec(0.40, 0.32, 0.21), vec(0.64, 0.56, 0.43), noise(p, (60, 60, 14), 2))
    c = f.mix(c, vec(0.22, 0.02, 0.015), 0.8 * smooth(0.022, 0.004, bone))
    c = f.mix(c, pale, smooth(0.005, 0.001, bone) * smooth(0.25, 0.55, spots + 0.25))

    # Blodet der Martin har tegnet det: halsen, brystet, overarmen og begge endene av tentakelen.
    red = f.mix(vec(0.13, 0.007, 0.007), vec(0.48, 0.022, 0.016), noise(p, (60, 60, 12), 2))
    blood = m.splash(p, (0, -0.08, 0.97), (0.17, 0.20, 0.09), 3.4) * (y < 0.06)
    blood = np.maximum(blood, m.splash(p, (0, 0.14, 0.95), (0.16, 0.20, 0.09), 4.5) * (y >= 0.03))
    blood = np.maximum(blood, on * smooth(1.35, 0.75, t + 0.9 * (spots - 0.5) + 0.5 * (noise(p, (40, 40, 5), 2) - 0.5)))
    blood = np.maximum(blood, on * smooth(6.35, 6.75, t + 0.7 * (spots - 0.5)))
    blood = np.maximum(blood, mine * smooth(0.135, 0.185, q[:, 2] + 0.09 * (noise(p, (45, 45, 5), 2) - 0.5)))
    blood = np.maximum(blood, (thick < 0.02) * smooth(0.40, 0.75, f.along(p, m.ARMS['L']) + 0.5 * (spots - 0.5)))
    blood = np.maximum(blood, smooth(0.25, 0.14, z + 0.10 * (spots - 0.5)) * (np.abs(x) < 0.3))
    c = f.mix(c, red, 0.94 * blood)
    for finger in m.fingers('R'):
        c = f.mix(c, vec(0.055, 0.045, 0.035), smooth(0.010, 0.004, tube(p, [np.array(finger[2]) * 0.45 + np.array(finger[3]) * 0.55, finger[3]], (0.008, 0.004))))
    crease = np.clip(1 + 60 * np.minimum(0, height + 0.0008), 0.62, 1)
    return c * (light * crease * open_ ** 1.35 * (0.80 + 0.20 * n[:, 2]))[:, None]


def weights(p):
    z = p[:, 2]
    body, neck, face = trunk(p), tentacle(p), skull(p)
    out = {}
    rest = np.ones(len(p), np.float32)
    w = smooth(-0.045, 0.045, body - m.arm(p, 'R')) * (p[:, 0] < -0.1) * (z < 1.05)
    t = f.along(p, m.ARMS['R'])
    t = np.where((z < 0.065) & (p[:, 0] < -0.35), 2, t)
    lower, hand = smooth(0.85, 1.15, t), smooth(1.90, 2.0, t)
    out['Overarm.R'], out['Underarm.R'], out['Hånd.R'] = w * (1 - lower), w * lower * (1 - hand), w * hand
    rest = rest - w
    w = smooth(-0.045, 0.045, body - stump(p)) * (p[:, 0] > 0.1) * (z < 1.05)
    out['Overarm.L'] = w
    rest = np.clip(rest - w, 0, 1)
    # Hodet og munnen.
    w = rest * smooth(-0.012, 0.012, neck - face) * (z > 1.15) * (p[:, 0] < 0)
    # Leppene slipper hverandre helt. Kinnene strekkes mellom kjevene.
    lips = (np.abs(p[:, 0] - HEAD[0]) < 0.088) & (p[:, 1] < HEAD[1] + 0.02)
    jaw = np.where(lips, (z < LIP) * 1.0, smooth(LIP + 0.045, LIP - 0.045, z))
    out['Kjeve'], out['Hode'] = w * jaw, w * (1 - jaw)
    rest = rest - w
    w = rest * smooth(-0.02, 0.02, body - neck) * (z > 0.96)
    t = np.clip(f.along(p, NECK), 0, len(NECK) - 1.001)
    for i in range(len(NECK) - 1):
        # Myke overganger, så den bøyer seg som en slange.
        out[f'Hals{i}'] = w * np.clip(1 - np.abs(t - i - 0.5), 0, 1)
    total = sum(out[f'Hals{i}'] for i in range(len(NECK) - 1))
    for i in range(len(NECK) - 1):
        out[f'Hals{i}'] = np.where(total > 1e-4, out[f'Hals{i}'] * w / np.maximum(total, 1e-4), 0)
    rest = rest - w
    chest = smooth(0.50, 0.68, z)
    back = smooth(0.24, 0.42, z) * (1 - chest)
    out['Bryst'], out['Rygg'], out['Hofte'] = rest * chest, rest * back, rest * (1 - chest - back)
    return out


# --- Metallet ---

STEEL, DARK, RUST = vec(0.22, 0.225, 0.235), vec(0.10, 0.10, 0.11), vec(0.24, 0.12, 0.06)


def frame_of(way):
    way = np.array(way, np.float64)
    way /= np.linalg.norm(way)
    side = np.cross(way, (0, 0, 1) if abs(way[2]) < 0.9 else (1, 0, 0))
    side /= np.linalg.norm(side)
    return way, side, np.cross(way, side)


class Metal:
    def __init__(self):
        self.points, self.faces, self.colours, self.groups = [], [], [], {}

    def add(self, points, faces, colour, bone):
        first = len(self.points)
        points = np.array(points, np.float32)
        spots = noise(points + 7, 38, 3)
        c = f.mix(np.tile(colour, (len(points), 1)), RUST, 0.7 * smooth(0.52, 0.70, spots))
        self.points += [tuple(q) for q in points]
        self.faces += [tuple(first + i for i in t) for t in faces]
        self.colours.append(c)
        self.groups.setdefault(bone, []).extend(range(first, len(self.points)))

    def rod(self, a, b, radius, colour, bone, around=10, end=None):
        """Et rør med lokk i begge ender."""
        a, b = np.array(a, np.float64), np.array(b, np.float64)
        _, u, v = frame_of(b - a)
        points, faces = [], []
        for q, r in ((a, radius), (b, end or radius)):
            for _ in range(2):  # doble punkter gir skarp kant
                points += [q + r * (cos(w) * u + sin(w) * v) for w in np.arange(around) / around * 2 * pi]
        n = around
        for i in range(n):
            j = (i + 1) % n
            faces += [(n + i, n + j, 2 * n + j), (n + i, 2 * n + j, 2 * n + i)]
            if 0 < i < n - 1:
                faces += [(0, i + 1, i), (3 * n, 3 * n + i, 3 * n + i + 1)]
        self.add(points, faces, colour, bone)


def machine():
    """Robotarmen: albueledd, to stag, en tynn stempelstang, motorhus og sagblad."""
    k = Metal()
    b, c = np.array(ELBOW), np.array(WRIST)
    way, side, high = frame_of(c - b)
    cross = np.array([1.0, 0.1, 0.0])
    k.rod(b - cross * 0.052, b + cross * 0.052, 0.047, STEEL * 0.8, 'Underarm.L', 14)
    k.rod(b - cross * 0.062, b + cross * 0.062, 0.022, DARK, 'Underarm.L', 8)
    k.rod(b - (np.array(ELBOW) - np.array(m.ARMS['L'][0])) * 0.16, b, 0.030, DARK, 'Overarm.L', 10)
    for q in (-1, 1):
        k.rod(b + cross * q * 0.030, c + cross * q * 0.026, 0.0135, STEEL, 'Underarm.L', 8)
    k.rod(b + way * 0.03 + high * 0.034, b + way * 0.21 + high * 0.030, 0.019, DARK, 'Underarm.L', 10)
    k.rod(b + way * 0.20 + high * 0.030, c + high * 0.016, 0.009, STEEL * 1.3, 'Underarm.L', 8)
    for t in (0.33, 0.66):
        q = b + (c - b) * t
        k.rod(q - cross * 0.045, q + cross * 0.045, 0.011, STEEL * 0.7, 'Underarm.L', 6)
    k.rod(c - cross * 0.045, c + cross * 0.045, 0.034, STEEL * 0.7, 'Underarm.L', 12)
    # Motorhuset, og en ledning som henger løst.
    k.rod(c, SAW - AXIS * 0.055, 0.026, DARK, 'Hånd.L', 10)
    k.rod(SAW - AXIS * 0.095, SAW - AXIS * 0.018, 0.058, STEEL * 0.6, 'Hånd.L', 14, 0.050)
    cable = [b + (0.03, 0.05, 0.02), b * 0.6 + c * 0.4 + (0.05, 0.11, -0.05), c * 0.8 + b * 0.2 + (0.05, 0.08, -0.03), SAW - AXIS * 0.08]
    for p, q in zip(cable, cable[1:]):
        k.rod(p, q, 0.007, vec(0.16, 0.02, 0.02), 'Underarm.L', 5)
    blade(k)
    points, colours = np.array(k.points, np.float32), np.concatenate(k.colours)
    # Blodet på den ene halvdelen av bladet og nederst på armen.
    d = points - SAW
    wet = np.zeros(len(points), np.float32)
    for bone in ('Sag', 'Hånd.L'):
        wet[k.groups[bone]] = 1
    amount = wet * smooth(0.05, -0.05, d[:, 0] * 0.8 + d[:, 2] * 0.3 + 0.16 * (noise(points, 34, 3) - 0.5))
    colours = f.mix(colours, f.mix(vec(0.08, 0.005, 0.005), vec(0.32, 0.016, 0.012), noise(points, 60, 2)), 0.92 * amount)
    return points, np.array(k.faces), colours, k.groups


def blade(k):
    """Sagbladet: takker som heller i fartsretningen, og hull i skiva."""
    _, u, v = frame_of(AXIS)
    count, inner, outer = 24, 0.150, 0.192
    at = lambda r, w, off: SAW + r * (cos(w) * u + sin(w) * v) + AXIS * off
    for face, off in ((1, 0.0045), (-1, -0.0045)):
        points, faces = [], []
        for ring, r in enumerate((0.0, 0.045, 0.085, 0.118, inner)):
            points += [at(r, i / count * 2 * pi, off) for i in range(count)]
        points += [at(outer, (i + 0.95) / count * 2 * pi, off * 0.3) for i in range(count)]
        for ring in range(4):
            for i in range(count):
                if ring == 2 and i % 6 < 3 and i % 6 > 0:
                    continue  # hullene
                a, b = ring * count + i, ring * count + (i + 1) % count
                faces += [(a, a + count, b), (b, a + count, b + count)]
        for i in range(count):
            faces.append((4 * count + i, 5 * count + i, 4 * count + (i + 1) % count))
        k.add(points, [t if face > 0 else t[::-1] for t in faces], STEEL * 1.25, 'Sag')
    k.rod(SAW - AXIS * 0.02, SAW + AXIS * 0.016, 0.022, DARK, 'Sag', 6)


# --- Tenner og øyne ---

def teeth():
    """To rekker tynne nåler inne i munnen. De synes først når den åpner seg."""
    points, faces, info = [], [], []
    count = 0
    for upper in (True, False):
        for i in range(13):
            a = np.radians(-84 + 14 * i + 2.5 * rng.normal())
            h = 0.034 + 0.016 * rng.random()
            p, t = m.tooth(0.0125, h, 0.012, 200 + i + 20 * upper)
            local = p.copy()
            if not upper:
                p, t = p * vec(1, 1, -1), t[:, ::-1]
            turn = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(0.12 * rng.normal(), 3, 'Y') @ Matrix.Rotation((-1 if upper else 1) * -0.12, 3, 'X')
            r = 1.0 if upper else 0.90
            p = p @ np.array(turn, np.float32).T + vec(HEAD[0] + 0.092 * r * sin(a), HEAD[1] - 0.012 - 0.104 * r * cos(a), LIP + (0.014 if upper else -0.014))
            points.append(p)
            faces.append(t + count)
            count += len(p)
            info += [(upper, h, i, *q) for q in local]
    return np.concatenate(points), np.concatenate(faces), np.array(info, np.float32)


def pupils():
    """Et smalt, svakt skinn langt inne i de mørke øynene."""
    points, faces = [], []
    for ex, k in EYES:
        first = len(points)
        centre = vec(ex, HEAD[1] - 0.103, HEAD[2] + 0.030)
        for i in range(12):
            a = i / 12 * 2 * pi
            points += [centre, centre + vec(cos(a) * 0.0022, 0, sin(a) * 0.010 * k)]
        for i in range(12):
            a, b = first + 2 * i, first + 2 * ((i + 1) % 12)
            faces.append((a, a + 1, b + 1))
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
    bone('Bryst', (0, 0, 0.68), (0, 0, 0.95), 'Rygg')
    for i, (a, b) in enumerate(zip(NECK, NECK[1:])):
        bone(f'Hals{i}', a, b, f'Hals{i - 1}' if i else 'Bryst')
    top = Vector(NECK[-1])
    bone('Hode', top, top + Vector((0, 0, -0.30)), f'Hals{len(NECK) - 2}')
    bone('Kjeve', (HEAD[0], HEAD[1] + 0.06, LIP), (HEAD[0], HEAD[1] - 0.13, LIP - 0.04), 'Hode')
    mouth = Vector((HEAD[0], HEAD[1] - 0.13, LIP + 0.03))
    bone('Munn', mouth, mouth + Vector((0, -0.14, 0)), 'Hode')
    for side, (a, b, c) in m.ARMS.items():
        bone(f'Overarm.{side}', a, b, 'Bryst')
        bone(f'Underarm.{side}', b, c, f'Overarm.{side}')
        bone(f'Hånd.{side}', c, (c[0], c[1] - 0.12, c[2] - 0.04), f'Underarm.{side}')
    bone('Sag', SAW, SAW + AXIS * 0.12, 'Hånd.L')  # spillet snurrer denne rundt sin egen lengde
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def alive(frames, wave=4.0, jaw=0.0):
    """Tar bevegelsene til det første monsteret. Tentakelen retter seg opp og bølger, og saga holdes over gulvet."""
    length = max(frames)
    for frame, pose in frames.items():
        w = 2 * pi * frame / length
        x, y, z = pose.pop('Hode')
        pose['Hals0'] = (x * 0.55, y * 0.3, z * 0.5)
        pose['Hals1'] = (x * 0.45, 0, 0)
        for i in range(2, len(NECK) - 1):
            pose[f'Hals{i}'] = (wave * sin(w - i * 0.7), wave * 0.9 * cos(w - i * 0.6), 0)
        pose['Hode'] = (4 * sin(w + 1), 9 * sin(w + 2), 7 * sin(w))
        pose['Kjeve'] = (jaw * (0.5 + 0.5 * sin(w)), 0, 0)
        if pose.get('flat', True):
            x, y, z = pose['hånd.L']
            pose['hånd.L'] = (x, y, z + WRIST[2] - 0.075 + 0.015)
    return frames


def attack():
    """Hodet skyter fram, munnen åpner seg, og saga kommer inn fra siden. Alt møtes på bilde 26."""
    def pose(reach, open_, roll, saw, lean=6):
        out = {'Hofte': (lean, roll * 0.2, 0), 'Bryst': (4, 0, 0), 'Hode': (-reach * 0.35, roll, 0), 'Kjeve': (open_, 0, 0), 'flat': False,
               'flytt': (0, -0.05, 0.12), 'hånd.L': saw, 'hånd.R': (-0.55, -0.92, 1.25)}
        for i in range(2, len(NECK) - 1):
            out[f'Hals{i}'] = (reach * 0.10, 0, 0)
        return out
    return {
        0: {**pose(-20, 0, 0, (0.62, -0.30, 0.42), 14), 'hånd.R': (-0.52, -0.25, 0.09)},
        6: {**pose(-60, 12, 10, (0.80, -0.35, 1.55), -8), 'hånd.R': (-0.76, -0.35, 1.5)},
        12: pose(10, 34, -14, (0.50, -0.62, 1.62)), 15: pose(14, 40, 16, (0.46, -0.66, 1.50)), 18: pose(10, 36, -16, (0.42, -0.68, 1.62)),
        21: pose(14, 42, 14, (0.34, -0.70, 1.52)), 24: pose(18, 46, 0, (0.20, -0.72, 1.56), 10),
        26: pose(26, 4, 0, (0.02, -0.72, 1.56), 12), 36: pose(26, 4, 0, (-0.10, -0.72, 1.56), 12),
    }


HELP = """Slik endrer dere monster 2

Bevegelsene heter Stå, Gå, Løp, Svøm og Angrep. Klikk på skjelettet, åpne fanen Animation og velg
bevegelse i Action Editor. Mellomrom spiller av.

Tentakelen har sju knokler, Hals0 til Hals6. Saga snurrer av seg selv i spillet.
Farger: huden er et bilde som heter Hud. Mal rett på figuren i fanen Texture Paint, og lagre bildet også.

Ikke gi nytt navn til knokler eller bevegelser. Figuren skal stå midt på gulvet og se mot -Y.
"""


def painted(name, points, faces, colours, rough, shine=0):
    mesh = f.make_mesh(name, points, faces)
    layer = mesh.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT')
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = np.clip(colours, 0, 1)
    layer.data.foreach_set('color_srgb', rgba.ravel())
    mat = f.material(name, rough=rough, two_sided=True)
    node = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Metallic'].default_value = shine
    mat.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    mesh.data.materials.append(mat)
    return mesh


def main():
    s.clean()
    bpy.context.view_layer.update()
    rig = skeleton()

    points, faces = f.surface(shape, (-0.82, -0.46, 0.0), (0.72, 0.34, 1.98), 0.0075)
    body = f.make_mesh('Kropp', points, faces, TRIANGLES)
    image = f.paint(body, 2048, shape, skin)
    body.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.5))
    f.bind(body, rig, weights(f.points_of(body.data)))

    points, faces, colours, groups = machine()
    metal = painted('Metall', points, faces, colours, 0.35, 0.6)
    f.bind(metal, rig, {bone: np.isin(np.arange(len(points)), ids).astype(np.float32) for bone, ids in groups.items()})

    points, faces, info = teeth()
    mesh = painted('Tenner', points, faces, m.tooth_colour(info), 0.35)
    f.bind(mesh, rig, {'Hode': info[:, 0], 'Kjeve': 1 - info[:, 0]})

    points, faces = pupils()
    mesh = f.make_mesh('Pupiller', points, faces)
    mesh.data.materials.append(f.material('Pupill', (0.85, 0.80, 0.72), glow=0.7, two_sided=True))
    f.bind(mesh, rig, {'Hode': np.ones(len(points))})

    s.action(rig, 'Stå', m.centre(alive(m.stand(72), 5), 0.30))
    s.action(rig, 'Gå', m.centre(alive(m.walk(24, 0.30), 5), 0.38))
    s.action(rig, 'Løp', m.centre(alive(m.run(14, 0.44), 6, 22), 0.38))
    s.action(rig, 'Svøm', alive(m.swim(28), 6))
    s.action(rig, 'Angrep', attack())

    lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA'))
    lamp.location = (1.2, -2.2, 2.6)
    lamp.rotation_euler = (Vector((0, 0, 1)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy = 90
    bpy.context.scene.collection.objects.link(lamp)
    bpy.context.scene.frame_end = 36
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    main()
