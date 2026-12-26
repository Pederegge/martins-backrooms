"""Bygger Max: en liten, kraftig hund med svart, blank pels, hvitt bryst, litt hvitt ved nesen og hvite tær.

Han er tegnet som apene, med strek rundt og store øyne. Han har ingen bevegelser i filen: beina, hodet og halen
styres av monstre/hund.js, så føttene står stille på bakken uansett hva kroppen gjør.
Kjør: python lag_max.py <max.blend>, og så python eksporter.py <max.blend> ../figurer/max.glb
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])

# Beina, sett fra hundens venstre side. Framme: skulder, albue, håndledd og pote. Bak: hofte, kne, hase og pote.
FRONT = [(0.092, -0.165, 0.300), (0.106, -0.112, 0.205), (0.106, -0.150, 0.060), (0.108, -0.185, 0.022)]
BACK = [(0.078, 0.215, 0.315), (0.100, 0.165, 0.205), (0.102, 0.272, 0.112), (0.104, 0.240, 0.022)]
TAIL = [(0, 0.305, 0.372), (0, 0.375, 0.352), (0, 0.440, 0.330), (0, 0.500, 0.325), (0, 0.555, 0.345)]
NECK = (0, -0.175, 0.400)
HEAD = (0, -0.262, 0.500)
HINGE = (0, -0.318, 0.503)
EYE = (0.0600, -0.4015, 0.5800)   # midten av det venstre øyet
WIDE, TALL, DEEP = 0.0285, 0.0290, 0.0105
OUTWARD = 0.60                    # så mye øynene peker ut til siden, i radianer
EAR = [(0.084, -0.258, 0.628), (0.128, -0.258, 0.640)]


def mirror(p):
    """Alt er likt på begge sider, så formene regnes bare ut for den venstre."""
    return np.column_stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]])


def paw(p, at):
    x, y, _ = at
    d = ball(p, (x, y - 0.004, 0.026), (0.036, 0.049, 0.027))
    for dx, dy in ((-0.021, -0.032), (-0.0075, -0.043), (0.0075, -0.043), (0.021, -0.032)):
        d = join(d, ball(p, (x + dx, y + dy, 0.019), (0.0105, 0.0165, 0.0175)), 0.005)
    return d


def claws(p, at):
    x, y, _ = at
    d = np.full(len(p), 9, np.float32)
    for dx, dy in ((-0.022, -0.050), (-0.008, -0.061), (0.008, -0.061), (0.022, -0.050)):
        d = np.minimum(d, tube(p, [(x + dx, y + dy + 0.006, 0.017), (x + dx, y + dy - 0.006, 0.008)], (0.0046, 0.0018)))
    return d


def front_leg(p):
    d = tube(p, FRONT[:3], (0.068, 0.046, 0.033))
    d = join(d, ball(p, (0.112, -0.125, 0.275), (0.044, 0.062, 0.080)), 0.03)   # muskelen på skulderen
    d = join(d, tube(p, [FRONT[2], FRONT[3]], (0.033, 0.027)), 0.01)
    return join(d, paw(p, FRONT[3]), 0.018)


def back_leg(p):
    d = tube(p, BACK, (0.080, 0.050, 0.030, 0.026))
    d = join(d, ball(p, (0.092, 0.225, 0.270), (0.044, 0.078, 0.092)), 0.03)    # låret er stort
    return join(d, paw(p, BACK[3]), 0.018)


def body_shape(p):
    q = mirror(p)
    d = ball(q, (0, -0.135, 0.308), (0.140, 0.130, 0.148))                      # det brede brystet
    d = join(d, ball(q, (0.050, -0.215, 0.318), (0.070, 0.062, 0.088)), 0.05)
    d = join(d, tube(q, [(0, -0.10, 0.325), (0, 0.06, 0.322), (0, 0.17, 0.335), (0, 0.24, 0.330)], (0.132, 0.118, 0.098, 0.104)), 0.06)
    d = join(d, tube(q, [(0, -0.155, 0.375), (0, -0.215, 0.445), (0, -0.258, 0.505)], (0.116, 0.106, 0.096)), 0.05)   # halsen er nesten like tykk som hodet
    d = join(d, front_leg(q), 0.030)
    d = join(d, back_leg(q), 0.030)
    d = join(d, tube(p, TAIL, (0.027, 0.0215, 0.0165, 0.0115, 0.0065)), 0.022)
    d = np.minimum(d, np.minimum(claws(q, FRONT[3]), claws(q, BACK[3])))
    return np.maximum(d, -p[:, 2] + 0.001)


# --- Hodet ---

def lip(x):
    """Høyden på munnen: nesten rett foran, og så går vikene oppover som et smil."""
    return 0.4900 - 0.0050 * smooth(0.004, 0.030, np.abs(x)) + 0.030 * smooth(0.036, 0.072, np.abs(x))


def tilted(p, centre, radii, roll, yaw):
    """En kule som er vippet utover (roll) og snudd (yaw)."""
    q = p - vec(*centre)
    c, s_ = cos(yaw), sin(yaw)
    q = np.column_stack([c * q[:, 0] + s_ * q[:, 1], -s_ * q[:, 0] + c * q[:, 1], q[:, 2]])
    c, s_ = cos(roll), sin(roll)
    q = np.column_stack([c * q[:, 0] + s_ * q[:, 2], q[:, 1], -s_ * q[:, 0] + c * q[:, 2]])
    return ball(q, (0, 0, 0), radii)


def flap(q):
    """Klaffen: bred øverst, og med en avrundet tupp nederst."""
    d = tilted(q, (0.1290, -0.262, 0.606), (0.0090, 0.040, 0.040), -0.10, 0.22)
    return join(d, tilted(q, (0.1300, -0.276, 0.572), (0.0085, 0.022, 0.036), 0.05, 0.22), 0.022)


def ear(q):
    """Øret står ut fra hodet og bretter seg ned langs kinnet."""
    d = tilted(q, (0.102, -0.256, 0.630), (0.034, 0.036, 0.0190), -0.10, 0.10)
    return join(d, flap(q), 0.016)


def tongue(p):
    return ball(p, (0, -0.418, 0.4785), (0.0235, 0.056, 0.0060))


def teeth(q):
    d = np.full(len(q), 9, np.float32)
    for x, y, long, r in ((0.0245, -0.4660, 0.0150, 0.0050), (0.0085, -0.4790, 0.0070, 0.0040), (0.0330, -0.4440, 0.0065, 0.0040), (0.0365, -0.4230, 0.0070, 0.0045)):
        d = np.minimum(d, tube(q, [(x, y, 0.4960), (x, y - 0.001, 0.4960 - long)], (r, 0.0012)))
    return d


def head_solid(p):
    q = mirror(p)
    d = ball(q, (0, -0.300, 0.572), (0.112, 0.108, 0.096))                       # skallen
    d = join(d, ball(q, (0.046, -0.300, 0.606), (0.056, 0.074, 0.050)), 0.03)    # to topper med en fure imellom
    d = join(d, ball(q, (0.074, -0.318, 0.530), (0.059, 0.070, 0.066)), 0.04)    # kinnene
    d = join(d, tube(q, [(0, -0.375, 0.534), (0, -0.440, 0.523)], (0.060, 0.051)), 0.030)
    d = join(d, ball(q, (0.030, -0.434, 0.506), (0.039, 0.049, 0.036)), 0.018)   # leppene
    d = join(d, tube(q, [(0, -0.335, 0.474), (0, -0.430, 0.471), (0, -0.455, 0.474)], (0.053, 0.042, 0.035)), 0.012)   # underkjeven
    d = join(d, ball(q, (0.056, -0.374, 0.6240), (0.030, 0.022, 0.014)), 0.026)  # brynet
    return d


def nose(p):
    q = mirror(p)
    d = ball(q, (0, -0.4880, 0.5400), (0.0270, 0.0170, 0.0195))
    d = cut(d, tube(q, [(0.0120, -0.512, 0.5400), (0.0150, -0.496, 0.5420)], (0.0050, 0.0050)), 0.003)
    return cut(d, tube(q, [(0, -0.512, 0.5330), (0, -0.503, 0.5180)], (0.0016, 0.0016)), 0.002)


def eye_way():
    return vec(sin(OUTWARD), -cos(OUTWARD), 0.05)


def head_shape(p):
    q = mirror(p)
    d = head_solid(p)
    # En liten grop som øyet ligger i, og et øyelokk rundt.
    e = np.linalg.norm((q - vec(*EYE)) / vec(0.031, 0.031, 0.032), axis=1)
    d = d - 0.0030 * np.exp(-((e - 1.15) / 0.22) ** 2)
    d = cut(d, ball(q, tuple(vec(*EYE) + 0.010 * eye_way()), (0.0275, 0.0275, 0.0285)), 0.004)
    d = d + 0.0035 * np.exp(-(q[:, 0] / 0.010) ** 2) * smooth(0.585, 0.625, p[:, 2]) * smooth(-0.24, -0.30, p[:, 1])   # furen
    d = join(d, nose(p), 0.004)
    d = join(d, ear(q), 0.012)
    return cut(d, ball(q, (0, -0.405, 0.4850), (0.0400, 0.072, 0.0125)), 0.004)   # rommet i munnen


def under(p, back, wide):
    """Den delen av hodet som er underkjeven: under leppene, foran back og smalere enn wide."""
    q = mirror(p)
    return cut_in(p[:, 2] - lip(p[:, 0]), cut_in(p[:, 1] - back, q[:, 0] - wide, 0.012), 0.004)


def cut_in(a, b, r):
    return -join(-a, -b, r)


# Overhodet og underkjeven er to skall som ligger tett inntil hverandre. Da er munnen helt lukket i ro, og ingenting
# henger sammen når han gaper.
def upper_shape(p):
    return np.minimum(np.maximum(head_shape(p), -under(p, -0.350, 0.063)), teeth(mirror(p)))


def jaw_shape(p):
    d = np.maximum(head_shape(p) + 0.0004, under(p, -0.334, 0.0615))
    d = np.maximum(d, -(teeth(mirror(p)) - 0.0025))
    return np.minimum(d, np.maximum(tongue(p), under(p, -0.334, 0.0615)))


# --- Farger ---

def coat(p, n):
    """Svart og blank. Lyset ligger som brede strøk der ryggen, skuldrene og hodet vender opp."""
    hairs = noise(p, (120, 26, 60), 2)
    c = f.mix(vec(0.0050, 0.0050, 0.0068), vec(0.0135, 0.0135, 0.0175), hairs)
    c = f.mix(c, vec(0.0230, 0.0150, 0.0110), 0.40 * smooth(0.45, 0.70, noise(p + 5, 7, 3)))   # litt brunt i det svarte
    up = n[:, 2] + 0.35 * (noise(p + 2, (24, 7, 24), 3) - 0.5)
    return f.mix(c, vec(0.070, 0.080, 0.105), 0.70 * smooth(0.52, 0.86, up) * (0.55 + 0.45 * hairs))


WHITE = lambda p: f.mix(vec(0.70, 0.68, 0.66), vec(0.95, 0.94, 0.92), noise(p, (90, 90, 26), 2))


def body_colour(p, n, open_):
    c = coat(p, n)
    x, y, z = p.T
    ax = np.abs(x)
    rough = 0.020 * (noise(p, (46, 46, 20), 3) - 0.5)
    # Det hvite brystet: smalt oppe ved haken, bredest på midten, og to tunger nederst med en svart flekk imellom.
    wide = np.interp(z, (0.190, 0.225, 0.270, 0.330, 0.390, 0.440, 0.475), (0.010, 0.050, 0.056, 0.049, 0.043, 0.036, 0.026))
    chest = smooth(0.004, -0.004, ax - wide + rough) * smooth(-0.05, -0.30, n[:, 1]) * (y < -0.12) * smooth(0.180, 0.200, z + rough)
    chest = chest * (1 - smooth(0.004, -0.004, np.hypot(x / 1.35, z - 0.212) - 0.022 + 0.6 * rough))
    spots = np.zeros(len(p), np.float32)
    for a, b, r in ((-0.018, 0.352, 0.0065), (0.012, 0.322, 0.0055), (0.026, 0.365, 0.0045), (-0.006, 0.292, 0.0065), (-0.028, 0.300, 0.0050), (0.022, 0.282, 0.0045), (0.004, 0.388, 0.0045), (-0.024, 0.258, 0.0055)):
        spots = np.maximum(spots, smooth(r + 0.004, r - 0.002, np.hypot(x - a, z - b)))
    c = f.mix(c, WHITE(p), chest)
    c = f.mix(c, vec(0.16, 0.16, 0.18), 0.40 * spots * chest)
    # Hvite tær, mest på den ene forpoten.
    q = mirror(p)
    for at, side, much in ((FRONT[3], 1, 0.6), (FRONT[3], -1, 1.0), (BACK[3], 1, 0.75), (BACK[3], -1, 0.5)):
        near = (x * side > 0) * (np.abs(y - at[1]) < 0.09) * (z < 0.06)
        tip = smooth(at[1] - 0.030, at[1] - 0.040, y + 0.35 * (z - 0.02) + 0.5 * rough + 0.012 * (1 - much))
        c = f.mix(c, WHITE(p), tip * near * smooth(0.034, 0.028, z) * (0.35 + 0.65 * much))
        between = np.min([np.abs(q[:, 0] - at[0] - k) for k in (-0.0145, 0.0, 0.0145)], axis=0)
        c = f.mix(c, vec(0.012, 0.012, 0.016), 0.8 * smooth(0.0030, 0.0010, between) * near * (y < at[1] - 0.026))
        c = f.mix(c, vec(0.055, 0.050, 0.050), smooth(0.0016, 0.0002, claws(q, at)) * near)
    return c * (0.35 + 0.65 * open_)[:, None]


def head_colour(p, n, open_):
    c = coat(p, n)
    x, y, z = p.T
    q = mirror(p)
    rough = 0.012 * (noise(p, 60, 3) - 0.5)
    # Den hvite flekken ved siden av nesen er bare på høyre side.
    patch = np.linalg.norm((p - vec(-0.0320, -0.476, 0.538)) / vec(0.0125, 0.030, 0.0215), axis=1)
    c = f.mix(c, WHITE(p), smooth(1.12, 0.86, patch + 14 * rough) * (x < -0.018))
    c = f.mix(c, vec(0.110, 0.108, 0.112), 0.75 * smooth(0.034, 0.010, np.abs(x) + 2 * rough) * (z < 0.488) * smooth(-0.435, -0.458, y) * noise(p, (170, 170, 50), 2))   # grå hake
    c = f.mix(c, WHITE(p), smooth(0.004, -0.004, np.abs(x) - 0.030 + rough) * (z < 0.462) * smooth(-0.400, -0.365, y) * smooth(0.10, -0.20, n[:, 2]) * (y < -0.262))   # det hvite begynner under haken
    # Innsiden av øret er lyserød.
    inner = smooth(0.004, 0.0, ear(q)) * smooth(0.25, 0.60, -n[:, 0] * np.sign(x)) * smooth(0.640, 0.625, z) * (q[:, 0] > 0.112)
    c = f.mix(c, vec(0.160, 0.085, 0.082), 0.85 * inner)
    e = np.linalg.norm((q - vec(*EYE)) / vec(0.031, 0.031, 0.032), axis=1)
    c = f.mix(c, vec(0.012, 0.010, 0.012), smooth(1.12, 1.00, e))
    c = f.mix(c, vec(0.150, 0.120, 0.115), 0.8 * np.exp(-((e - 1.19) / 0.07) ** 2) * smooth(0.592, 0.560, z))   # den lyse kanten under øyet
    na = nose(p)
    c = f.mix(c, vec(0.016, 0.016, 0.020), smooth(0.0025, 0.0005, na))
    c = f.mix(c, vec(0.20, 0.21, 0.25), 0.8 * smooth(0.0025, 0.0005, na) * smooth(0.45, 0.85, n[:, 2]))
    # Inne i munnen.
    inside = smooth(-0.0045, -0.0065, head_solid(p)) * (y < -0.315) * (z < 0.530) * (e > 1.3)
    c = f.mix(c, f.mix(vec(0.022, 0.009, 0.012), vec(0.260, 0.050, 0.060), smooth(-0.350, -0.400, y) * smooth(0.050, 0.040, np.abs(x))), inside)
    c = f.mix(c, vec(0.80, 0.34, 0.37), smooth(0.0016, 0.0002, tongue(p)) * inside)
    c = f.mix(c, vec(0.93, 0.91, 0.84), smooth(0.0012, 0.0002, teeth(q)) * (z < 0.4965))
    return c * (0.35 + 0.65 * open_)[:, None]


def eye_picture(size=256):
    """Bare iris og pupill. Glansen og blunkingen lages i spillet, se monstre/liv.js."""
    axis = (np.arange(size) + 0.5) / size * 2 - 1
    x, y = np.meshgrid(axis, axis)
    edge = np.hypot(x, y)
    turn = np.arctan2(y, x)
    low = smooth(0.55, -0.80, y)[..., None]
    threads = 0.5 + 0.25 * np.sin(turn * 37 + 3 * np.sin(turn * 5)) + 0.25 * np.sin(turn * 61 + 2)
    iris = (vec(0.022, 0.009, 0.006) * (1 - low) + vec(0.056, 0.021, 0.010) * low) * (0.80 + 0.30 * threads)[..., None]
    out = np.ones((size, size, 3), np.float32) * vec(0.018, 0.010, 0.010)
    out = f.mix(out, iris, smooth(0.93, 0.80, edge))
    return f.mix(out, vec(0.008, 0.005, 0.006), smooth(0.62, 0.50, edge)).astype(np.float32)


def eyes():
    points, faces, spots = [], [], []
    rings, around = 10, 32
    way = eye_way() / np.linalg.norm(eye_way())
    side = np.cross(vec(0, 0, 1), way)
    side /= np.linalg.norm(side)
    over = np.cross(way, side)
    for m in (-1, 1):
        first = len(points)
        for i in range(rings + 1):
            t = i / rings
            for k in range(1 if i == 0 else around):
                w = k / around * 2 * pi
                u, v = t * cos(w), t * sin(w)
                at = vec(*EYE) + side * u * WIDE + over * v * TALL + way * (DEEP * (1 - (0.995 * t) ** 2) ** 0.5 - 0.0015)
                points.append((m * at[0], at[1], at[2]))
                spots.append((0.5 + 0.5 * u * m, 0.5 + 0.5 * v))
        def face(*c):
            faces.append(c if m > 0 else c[::-1])
        for k in range(around):
            face(first, first + 1 + k, first + 1 + (k + 1) % around)
        for i in range(rings - 1):
            for k in range(around):
                a, b = first + 1 + i * around + k, first + 1 + i * around + (k + 1) % around
                face(a, a + around, b)
                face(b, a + around, b + around)
    return np.array(points, np.float32), faces, np.array(spots, np.float32)


# --- Skjelettet ---

def skeleton():
    bones = [('Rot', (0, 0, 0), (0, 0, 0.1), None), ('Kropp', (0, 0.06, 0.320), (0, -0.04, 0.320), 'Rot'),
             ('Bakkropp', (0, 0.10, 0.325), (0, 0.25, 0.330), 'Kropp'), ('Bryst', (0, 0.0, 0.325), (0, -0.14, 0.340), 'Kropp'),
             ('Hals', NECK, HEAD, 'Bryst'), ('Hode', HEAD, (0, -0.36, 0.60), 'Hals'), ('Kjeve', HINGE, (0, -0.46, 0.475), 'Hode')]
    for side, m in s.SIDES:
        flip = lambda v: (v[0] * m, v[1], v[2])
        bones.append((f'Øre.{side}', flip(EAR[0]), flip(EAR[1]), 'Hode'))
        for names, points, root in ((('Overarm', 'Underarm', 'Pote'), FRONT, 'Bryst'), (('Lår', 'Legg', 'Bakfot'), BACK, 'Bakkropp')):
            up = root
            for k, name in enumerate(names):
                bones.append((f'{name}.{side}', flip(points[k]), flip(points[k + 1]), up))
                up = f'{name}.{side}'
    up = 'Bakkropp'
    for k in range(4):
        bones.append((f'Hale{k + 1}', TAIL[k], TAIL[k + 1], up))
        up = f'Hale{k + 1}'
    return s.rig_of(bones)


def body_weights(p):
    q = mirror(p)
    y, z = p[:, 1], p[:, 2]
    w = {}
    chest = smooth(0.10, -0.06, y)
    rump = smooth(0.06, 0.20, y)
    neck = smooth(0.0, 1.0, ((p - vec(*NECK)) @ (vec(*HEAD) - vec(*NECK))) / 0.0176 + 0.35) * (y < -0.10)
    legs = {}
    for names, points, form_, root in ((('Overarm', 'Underarm', 'Pote'), FRONT, front_leg, 'Bryst'), (('Lår', 'Legg', 'Bakfot'), BACK, back_leg, 'Bakkropp')):
        a = f.along(q, points)
        # Øverst glir beinet over i kroppen.
        top = points[0]
        much = smooth(0.030, 0.004, form_(q)) * smooth(0.330, 0.225, z) * smooth(0.020, 0.062, q[:, 0])
        much = np.maximum(much, smooth(0.200, 0.165, z) * (np.abs(y - points[1][1]) < 0.16))
        k1, k2 = smooth(0.82, 1.18, a), smooth(1.80, 2.12, a)
        legs[root] = much
        for name, part in zip(names, ((1 - k1), k1 * (1 - k2), k1 * k2)):
            for side, m in s.SIDES:
                w[f'{name}.{side}'] = much * part * (p[:, 0] * m > 0)
    tail = smooth(0.012, 0.0, tube(p, TAIL, (0.030, 0.024, 0.019, 0.014, 0.009))) * smooth(0.300, 0.335, y)
    a = f.along(p, TAIL)
    left = (1 - np.maximum(legs['Bryst'], legs['Bakkropp'])) * (1 - tail)
    for k in range(4):
        lo = smooth(k - 0.18, k + 0.18, a) if k else 1
        hi = smooth(k + 0.82, k + 1.18, a) if k < 3 else 0
        w[f'Hale{k + 1}'] = tail * lo * (1 - hi)
    w['Hals'] = left * neck
    left = left * (1 - neck)
    w['Bryst'] = left * chest
    w['Bakkropp'] = left * (1 - chest) * rump
    w['Kropp'] = left * (1 - chest) * (1 - rump)
    return w


def head_weights(p):
    q = mirror(p)
    x, y, z = p.T
    ears = smooth(0.084, 0.116, q[:, 0]) * smooth(0.012, 0.003, ear(q))
    neck = smooth(-0.255, -0.215, y) * smooth(0.60, 0.52, z) * 0.5
    return {'Hode': (1 - ears) * (1 - neck), 'Hals': (1 - ears) * neck, 'Øre.L': ears * (x > 0), 'Øre.R': ears * (x < 0)}


def ink(body, thick):
    """Hvor tykk streken er i hvert punkt, se monstre/strek.js."""
    p = f.points_of(body.data)
    body.data.attributes.new('_STREK', 'FLOAT', 'POINT').data.foreach_set('value', np.broadcast_to(thick(p), len(p)).astype(np.float32).copy())


def soften(mesh, w, rounds):
    """Lar hvert punkt følge naboene sine litt, så låret og skulderen glir over i kroppen uten knekk. Føttene står fast."""
    if not rounds:
        return w
    ends = np.empty(len(mesh.edges) * 2, np.int32)
    mesh.edges.foreach_get('vertices', ends)
    a, b = ends.reshape(-1, 2).T
    count = np.bincount(ends, minlength=len(mesh.vertices))[:, None]
    much = 0.6 * smooth(0.10, 0.20, f.points_of(mesh)[:, 2])[:, None]
    names = list(w)
    table = np.column_stack([np.broadcast_to(w[k], len(mesh.vertices)) for k in names]).astype(np.float64)
    for _ in range(rounds):
        near = np.zeros_like(table)
        np.add.at(near, a, table[b])
        np.add.at(near, b, table[a])
        table = table * (1 - much) + near / count * much
    return {k: table[:, i].astype(np.float32) for i, k in enumerate(names)}


def part(name, shape, colour, low, high, step, triangles, size, weights, rig, thick, soft=0):
    points, faces = f.surface(shape, low, high, step)
    body = f.make_mesh(name, points, faces, triangles)
    image = f.paint(body, size, shape, colour)
    body.data.materials.append(f.material(f'Max {name}', image=f.picture(f'Max {name}', image ** (1 / 2.2)), rough=0.5))
    ink(body, thick)
    f.bind(body, rig, soften(body.data, weights(f.points_of(body.data)), soft))
    print(name, len(body.data.polygons))
    return body


def main():
    s.clean()
    rig = skeleton()
    part('Kropp', body_shape, body_colour, (-0.19, -0.34, -0.01), (0.19, 0.60, 0.62), 0.0055, 5400, 1024, body_weights, rig, lambda p: 0.75, 14)
    line = lambda p: 0.75 * (head_solid(p) > -0.003)   # ingen strek inne i munnen
    part('Hodet', upper_shape, head_colour, (-0.20, -0.53, 0.40), (0.20, -0.17, 0.70), 0.0030, 5200, 1024, head_weights, rig, line)
    part('Kjeven', jaw_shape, head_colour, (-0.08, -0.52, 0.41), (0.08, -0.32, 0.53), 0.0022, 1600, 512, lambda p: {'Kjeve': np.ones(len(p))}, rig, line)
    points, faces, spots = eyes()
    mesh = bpy.data.meshes.new('Hodet øyne')
    mesh.from_pydata(points.tolist(), [], [list(map(int, q)) for q in faces])
    corner = np.array([l.vertex_index for l in mesh.loops])
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', spots[corner].ravel())
    mesh.shade_smooth()
    look = bpy.data.objects.new('Hodet øyne', mesh)
    bpy.context.scene.collection.objects.link(look)
    mesh.materials.append(f.material('Øye', image=f.picture('Øye', eye_picture() ** (1 / 2.2)), rough=0.3))
    f.bind(look, rig, {'Hode': np.ones(len(points))})
    lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA'))
    lamp.location = (0.8, -1.4, 1.5)
    lamp.rotation_euler = (Vector((0, 0, 0.35)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy = 30
    bpy.context.scene.collection.objects.link(lamp)
    s.note('Max er en ekte hund. Farger: mal rett på figuren i fanen Texture Paint, og lagre bildet også.\nIkke gi nytt navn til knoklene. Figuren skal stå midt på gulvet og se mot -Y.\n')
    s.save(OUT)


main()
