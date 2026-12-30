"""Bygger dyrene man kan ha med seg. Hvert dyr er en form og en malefunksjon, laget fra bunnen av etter ekte dyr.

Kjør: python lag_dyr.py <mappe> [navn ...]   Lager <mappe>/<navn>.glb
Alle får det samme slaget skjelett, med navnene fra monstre/hund.js. Bevegelsene regnes ut i monstre/smaadyr.js.
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np

sys.path.insert(0, os.environ.get('VERKTOY', os.path.dirname(os.path.abspath(__file__))))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

mix = f.mix


def mirror(p):
    return np.column_stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]])


def turned(p, centre, radii, roll=0, yaw=0, pitch=0):
    """En kule som er vippet utover (roll), snudd (yaw) og bikket (pitch)."""
    q = p - vec(*centre)
    c, k = cos(yaw), sin(yaw)
    q = np.column_stack([c * q[:, 0] + k * q[:, 1], -k * q[:, 0] + c * q[:, 1], q[:, 2]])
    c, k = cos(roll), sin(roll)
    q = np.column_stack([c * q[:, 0] + k * q[:, 2], q[:, 1], -k * q[:, 0] + c * q[:, 2]])
    c, k = cos(pitch), sin(pitch)
    q = np.column_stack([q[:, 0], c * q[:, 1] + k * q[:, 2], -k * q[:, 1] + c * q[:, 2]])
    return ball(q, (0, 0, 0), radii)


def curve(points, n=6):
    """Myk linje gjennom punktene."""
    p = np.array(points, np.float32)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.arange(n) / n:
            a, b, c, d = p[i - 1:i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return [tuple(map(float, v)) for v in [*out, p[-2]]]


def spread(values, n=6):
    """Tykkelsene som hører til curve."""
    at = np.arange((len(values) - 1) * n + 1) / n
    return [float(v) for v in np.interp(at, np.arange(len(values)), values)]


def paw(p, at, size=1.0, long=1.25):
    x, y, _ = at
    d = ball(p, (x, y - 0.010 * size, 0.022 * size), (0.036 * size, 0.040 * size * long, 0.026 * size))
    for dx, dy in ((-0.021, -0.034), (0, -0.042), (0.021, -0.034)):
        d = join(d, ball(p, (x + dx * size, y + dy * size * long, 0.017 * size), (0.0135 * size, 0.017 * size, 0.0165 * size)), 0.004)
    return d


def toes(p, at, size=1.0, long=1.25):
    """Strekene mellom tærne, 0 midt i streken."""
    q = mirror(p)
    x, y, _ = at
    return np.where((q[:, 1] < y - 0.030 * size * long) & (q[:, 2] < 0.034 * size), np.minimum(np.abs(q[:, 0] - x - 0.0105 * size), np.abs(q[:, 0] - x + 0.0105 * size)), 9)


CELLS = np.random.default_rng(11).random((32, 32, 32, 4)).astype(np.float32)


def cells(p, size):
    """Avstanden til den nærmeste flekken, og et tilfeldig tall for den. size er meter mellom flekkene."""
    g = p / size
    base = np.floor(g).astype(int)
    best, name = np.full(len(p), 9, np.float32), np.zeros(len(p), np.float32)
    for i in range(-1, 2):
        for j in range(-1, 2):
            for k in range(-1, 2):
                c = base + (i, j, k)
                r = CELLS[c[:, 0] % 32, c[:, 1] % 32, c[:, 2] % 32]
                d = np.linalg.norm(g - c - 0.15 - 0.7 * r[:, :3], axis=1)
                near = d < best
                best[near], name[near] = d[near], r[near, 3]
    return best, name


class Eye:
    """Øyet legges på flaten av hodet: fra inne i hodet og ut i retningen det ser."""

    def __init__(self, solid, start, out, up, wide, tall, deep, sink=0.004):
        self.way = vec(sin(out) * cos(up), -cos(out) * cos(up), sin(up))
        self.side = np.cross(vec(0, 0, 1), self.way)
        self.side /= np.linalg.norm(self.side)
        self.over = np.cross(self.way, self.side)
        ts = np.linspace(0, 0.3, 1500, dtype=np.float32)
        d = solid(vec(*start) + ts[:, None] * self.way)
        self.at = vec(*start) + self.way * ts[np.argmax(d > 0)] - self.way * sink
        self.wide, self.tall, self.deep = wide, tall, deep

    def far(self, q):
        """1 er kanten av øyet."""
        v = q - self.at
        e = np.hypot(v @ self.side / self.wide, v @ self.over / self.tall)
        return np.where((np.linalg.norm(v, axis=1) < 3 * self.wide) & (v @ self.way > -0.8 * self.wide), e, 9)

    def height(self, q):
        return (q - self.at) @ self.over / self.tall

    def mesh(self):
        points, faces, spots = [], [], []
        rings, around = 6, 24
        for m in (-1, 1):
            first = len(points)
            for i in range(rings + 1):
                t = i / rings
                for k in range(1 if i == 0 else around):
                    w = k / around * 2 * pi
                    u, v = t * cos(w), t * sin(w)
                    at = self.at + self.side * u * self.wide + self.over * v * self.tall + self.way * (self.deep * (1 - (0.995 * t) ** 2) ** 0.5)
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


def iris(dark, light, pupil=0.56, slit=1.0, size=256):
    axis = (np.arange(size) + 0.5) / size * 2 - 1
    x, y = np.meshgrid(axis, axis)
    edge, turn = np.hypot(x, y), np.arctan2(y, x)
    low = smooth(0.55, -0.80, y)[..., None]
    threads = 0.5 + 0.25 * np.sin(turn * 37 + 3 * np.sin(turn * 5)) + 0.25 * np.sin(turn * 61 + 2)
    c = (vec(*dark) * (1 - low) + vec(*light) * low) * (0.80 + 0.30 * threads)[..., None]
    out = np.ones((size, size, 3), np.float32) * vec(0.010, 0.008, 0.010)
    out = mix(out, c, smooth(0.95, 0.84, edge))
    return mix(out, vec(0.006, 0.005, 0.006), smooth(pupil + 0.07, pupil - 0.05, np.hypot(x / slit, y))).astype(np.float32)


def socket(d, q, eye, lid=0.003):
    e = np.linalg.norm(q - eye.at, axis=1) / eye.wide
    d = d - lid * np.exp(-((e - 1.15) / 0.24) ** 2)
    return cut(d, ball(q, tuple(eye.at + 0.35 * eye.wide * eye.way), (eye.wide * 1.0,) * 3), 0.004)


def rims(c, q, eye, ink=(0.012, 0.009, 0.012), light=None):
    e = eye.far(q)
    if light is not None:
        c = mix(c, vec(*light), 0.85 * smooth(1.42, 1.22, e))
    return mix(c, vec(*ink), smooth(1.20, 1.08, e))


def mouth(c, q, at, wide, smile, front, colour=(0.05, 0.015, 0.02), thick=0.0022):
    """Munnen er en buet strek på snuten. at er høyden midt på, og smile hvor mye vikene går opp."""
    x, y, z = q.T
    line = at - 0.25 * smile * np.sin(np.clip(x / wide, 0, 1) * pi) + smile * np.clip(x / wide, 0, 1.2) ** 2
    return mix(c, vec(*colour), smooth(thick, 0.35 * thick, np.abs(z - line)) * smooth(wide, wide * 0.92, x) * (y < front))


def strokes(p, n, much=0.25, long=(70, 26, 34)):
    """Lyse og mørke strøk i pelsen."""
    return (1 - much + 2 * much * noise(p, long, 2))[:, None]


# --- Rød panda ---

class Panda:
    name, lid = 'panda', (0.30, 0.08, 0.025)
    low, high, step, triangles = (-0.22, -0.38, -0.01), (0.22, 0.46, 0.56), 0.0042, 6000
    FRONT = [(0.055, -0.090, 0.190), (0.062, -0.088, 0.100), (0.062, -0.098, 0.024)]
    BACK = [(0.052, 0.110, 0.185), (0.066, 0.085, 0.105), (0.066, 0.118, 0.050), (0.066, 0.108, 0.024)]
    TAIL = curve([(0, 0.150, 0.215), (0, 0.235, 0.215), (0.020, 0.325, 0.265), (0.030, 0.362, 0.360), (0.010, 0.350, 0.450), (-0.012, 0.325, 0.500)])
    THICK = spread([0.034, 0.050, 0.064, 0.068, 0.054, 0.018])
    CORE, FAT = [(0, -0.085, 0.200), (0, 0.105, 0.200)], (0.086, 0.088)
    NECK, EARS = (0, -0.120, 0.255), ((0.085, -0.180, 0.392), (0.112, -0.178, 0.470))
    LEGS, SHINS = (0.044, 0.036, 0.030), (0.056, 0.042, 0.030, 0.028)
    picture = staticmethod(lambda: iris((0.030, 0.010, 0.006), (0.16, 0.055, 0.018)))

    def __init__(self):
        self.eye = Eye(self.solid, (0.045, -0.20, 0.330), 0.40, 0.03, 0.0290, 0.0315, 0.0100)

    def solid(self, p):
        q = mirror(p)
        d = ball(q, (0, -0.195, 0.330), (0.120, 0.098, 0.096))
        d = join(d, ball(q, (0.068, -0.205, 0.300), (0.056, 0.062, 0.050)), 0.045)
        for a, b, r in (((0.105, -0.185, 0.320), (0.158, -0.168, 0.308), 0.026), ((0.100, -0.190, 0.292), (0.146, -0.176, 0.268), 0.024), ((0.080, -0.195, 0.268), (0.112, -0.186, 0.240), 0.022)):
            d = join(d, tube(q, [a, b], (r, 0.003)), 0.016)     # pelsen i kinnene
        for x, z, h in ((0.0, 0.415, 0.026), (0.018, 0.412, 0.017)):
            d = join(d, tube(q, [(x, -0.20, z), (x * 1.7, -0.222, z + h)], (0.012, 0.002)), 0.010)
        return join(d, ball(q, (0, -0.282, 0.300), (0.043, 0.036, 0.029)), 0.026)

    def ear(self, q):
        d = turned(q, (0.094, -0.180, 0.420), (0.040, 0.020, 0.044), 0.50, 0.25)
        d = join(d, tube(q, [(0.100, -0.18, 0.435), (0.128, -0.178, 0.476)], (0.022, 0.003)), 0.018)
        return cut(d, turned(q, (0.096, -0.204, 0.420), (0.024, 0.015, 0.028), 0.50, 0.25), 0.006)

    def nose(self, q):
        return ball(q, (0, -0.3170, 0.3105), (0.0135, 0.0085, 0.0095))

    def body(self, p):
        q = mirror(p)
        d = tube(q, [(0, -0.085, 0.200), (0, 0.02, 0.196), (0, 0.105, 0.200)], (0.086, 0.090, 0.088))
        d = join(d, tube(q, [(0, -0.10, 0.225), (0, -0.165, 0.290)], (0.078, 0.072)), 0.05)
        for x, y, z in ((0.0, -0.176, 0.200), (0.036, -0.164, 0.194)):
            d = join(d, tube(q, [(x, y + 0.028, z + 0.034), (x, y, z - 0.006)], (0.028, 0.006)), 0.020)
        d = join(d, join(tube(q, self.FRONT, (0.044, 0.036, 0.030)), paw(q, self.FRONT[-1]), 0.014), 0.026)
        d = join(d, join(tube(q, self.BACK, (0.056, 0.042, 0.030, 0.028)), paw(q, self.BACK[-1]), 0.014), 0.026)
        return np.maximum(d, 0.001 - p[:, 2])

    def shape(self, p):
        q = mirror(p)
        d = join(socket(self.solid(p), q, self.eye), self.ear(q), 0.010)
        d = join(join(d, self.nose(q), 0.003), self.body(p), 0.022)
        tail = tube(p, self.TAIL, self.THICK)
        tail = tail - 0.006 * (noise(p, (26, 26, 26), 2) - 0.5) - 0.003 * np.sin(f.along(p, self.TAIL) * 2 * pi / 3.75)
        return join(d, tail, 0.022)

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        rough = 0.016 * (noise(p, 42, 3) - 0.5)
        rust, dark, cream = vec(0.56, 0.115, 0.022), vec(0.040, 0.014, 0.010), vec(0.93, 0.83, 0.68)
        c = mix(rust * 0.72, rust * 1.15, smooth(-0.3, 0.8, n[:, 2]))
        c = mix(c, vec(0.80, 0.27, 0.05), 0.65 * smooth(0.40, 0.70, noise(p + 3, (60, 16, 30), 2)))
        c = mix(c, rust * 0.55, 0.6 * smooth(0.55, 0.75, noise(p + 6, (52, 13, 26), 2)))
        head = smooth(0.012, -0.004, self.solid(p)) * (z > 0.225) * (y < -0.09)
        body = 1 - head
        c = mix(c, dark, body * smooth(0.150, 0.118, z + rough + 0.10 * np.maximum(0, -n[:, 2])) * (y < 0.19))
        c = mix(c, dark, body * smooth(-0.35, -0.7, n[:, 2]) * (y < 0.17) * (z < 0.25))
        # Ansiktet: hvite kinn, brynflekker og snute, og en rusten stripe fra øyet og ned.
        cheek = np.linalg.norm((q - vec(0.098, -0.215, 0.292)) / vec(0.062, 0.12, 0.042), axis=1)
        c = mix(c, cream, head * smooth(1.08, 0.92, cheek + 9 * rough))
        brow = np.hypot((x - 0.050) / 0.024, (z - 0.386 - 0.12 * (x - 0.05)) / 0.0125)
        c = mix(c, cream, head * smooth(1.15, 0.85, brow + 5 * rough) * (n[:, 1] < 0.1))
        muz = np.linalg.norm((q - vec(0, -0.292, 0.297)) / vec(0.047, 0.047, 0.036), axis=1)
        c = mix(c, cream, smooth(1.10, 0.95, muz + 4 * rough))
        tear = np.abs(x - (0.056 + 0.20 * (0.300 - z))) / 0.013
        c = mix(c, vec(0.30, 0.050, 0.014), head * smooth(1.2, 0.8, tear + 4 * rough) * smooth(0.312, 0.300, z) * smooth(0.235, 0.255, z) * (muz > 1.05))
        ear = self.ear(q)
        near = smooth(0.006, 0.0, ear) * (z > 0.385) * (q[:, 0] > 0.05)
        c = mix(c, cream, near * smooth(0.2, -0.1, n[:, 1]))
        inner = turned(q, (0.096, -0.204, 0.420), (0.030, 0.026, 0.034), 0.50, 0.25)
        c = mix(c, vec(0.16, 0.035, 0.025), near * smooth(0.002, -0.004, inner + 0.3 * rough) * smooth(0.0, -0.3, n[:, 1]))
        # Halen med ringer.
        tail = smooth(0.012, 0.0, tube(p, self.TAIL, self.THICK)) * (y > 0.165)
        a = f.along(p, self.TAIL)
        ring = smooth(-0.25, 0.25, np.sin((a + 40 * rough * 0.6) * 2 * pi / 5.0))
        c = mix(c, mix(vec(0.52, 0.10, 0.02), vec(0.90, 0.55, 0.26), ring), tail)
        c = mix(c, dark, tail * smooth(26.5, 28, a))
        c = c * strokes(p, n, 0.22)
        c = rims(c, q, self.eye, light=(0.16, 0.030, 0.012))
        c = mouth(c, q, 0.2875, 0.026, 0.008, -0.285)
        c = mix(c, vec(0.05, 0.015, 0.02), smooth(0.0018, 0.0008, x) * (y < -0.30) * (z < 0.304) * (z > 0.286))
        c = mix(c, vec(0.022, 0.012, 0.014), smooth(0.0022, 0.0006, self.nose(q)))
        c = mix(c, vec(0.30, 0.24, 0.26), 0.7 * smooth(0.0022, 0.0006, self.nose(q)) * smooth(0.5, 0.9, n[:, 2]))
        for at in (self.FRONT[-1], self.BACK[-1]):
            c = mix(c, vec(0.008, 0.004, 0.004), smooth(0.0022, 0.0006, toes(p, at)))
        return c * (0.45 + 0.55 * o)[:, None]


# --- Jaguarunge ---

class Jaguar:
    name, lid = 'jaguar', (0.55, 0.24, 0.05)
    low, high, step, triangles = (-0.18, -0.38, -0.01), (0.18, 0.47, 0.54), 0.0042, 6000
    FRONT = [(0.054, -0.095, 0.215), (0.060, -0.090, 0.115), (0.060, -0.102, 0.026)]
    BACK = [(0.050, 0.115, 0.205), (0.066, 0.080, 0.125), (0.066, 0.130, 0.060), (0.066, 0.116, 0.026)]
    TAIL = curve([(0, 0.155, 0.245), (0, 0.235, 0.260), (0, 0.310, 0.310), (0.004, 0.350, 0.395), (0.018, 0.385, 0.460), (0.034, 0.432, 0.455)])
    THICK = spread([0.024, 0.023, 0.022, 0.021, 0.023, 0.020])
    CORE, FAT = [(0, -0.090, 0.225), (0, 0.110, 0.228)], (0.078, 0.078)
    NECK, EARS = (0, -0.120, 0.280), ((0.070, -0.172, 0.424), (0.088, -0.172, 0.480))
    LEGS, SHINS = (0.044, 0.037, 0.034), (0.058, 0.042, 0.030, 0.030)
    picture = staticmethod(lambda: iris((0.05, 0.16, 0.05), (0.42, 0.62, 0.10), 0.46, 0.80))

    def __init__(self):
        self.eye = Eye(self.solid, (0.045, -0.20, 0.352), 0.36, 0.02, 0.0300, 0.0300, 0.0100)

    def solid(self, p):
        q = mirror(p)
        d = ball(q, (0, -0.195, 0.355), (0.110, 0.100, 0.096))
        d = join(d, ball(q, (0.060, -0.215, 0.318), (0.050, 0.060, 0.046)), 0.04)
        d = join(d, tube(q, [(0.095, -0.19, 0.318), (0.132, -0.178, 0.296)], (0.022, 0.004)), 0.02)
        d = join(d, tube(q, [(0, -0.262, 0.350), (0, -0.295, 0.336)], (0.026, 0.022)), 0.024)       # neseryggen
        d = join(d, ball(q, (0.022, -0.288, 0.314), (0.030, 0.030, 0.024)), 0.012)                    # to runde lepper
        return join(d, ball(q, (0, -0.276, 0.294), (0.024, 0.024, 0.018)), 0.012)

    def ear(self, q):
        d = turned(q, (0.078, -0.172, 0.446), (0.040, 0.019, 0.037), 0.45, 0.25)
        return cut(d, turned(q, (0.079, -0.194, 0.446), (0.026, 0.015, 0.024), 0.45, 0.25), 0.006)

    def nose(self, q):
        return join(ball(q, (0, -0.3185, 0.3375), (0.0145, 0.0080, 0.0070)), ball(q, (0, -0.3180, 0.3310), (0.0070, 0.0080, 0.0070)), 0.006)

    def shape(self, p):
        q = mirror(p)
        d = join(socket(self.solid(p), q, self.eye), self.ear(q), 0.010)
        d = join(d, self.nose(q), 0.003)
        b = tube(q, [(0, -0.09, 0.225), (0, 0.02, 0.220), (0, 0.11, 0.228)], (0.078, 0.076, 0.078))
        b = join(b, tube(q, [(0, -0.10, 0.245), (0, -0.165, 0.310)], (0.070, 0.066)), 0.05)
        b = join(b, join(tube(q, self.FRONT, (0.044, 0.037, 0.034)), paw(q, self.FRONT[-1], 1.18), 0.016), 0.026)
        b = join(b, join(tube(q, self.BACK, (0.058, 0.042, 0.030, 0.030)), paw(q, self.BACK[-1], 1.18), 0.016), 0.026)
        d = join(d, b, 0.022)
        d = join(d, tube(p, self.TAIL, self.THICK), 0.018)
        return np.maximum(d, 0.001 - p[:, 2])

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        rough = 0.012 * (noise(p, 50, 3) - 0.5)
        gold, cream, ink = vec(0.80, 0.31, 0.035), vec(0.95, 0.87, 0.72), vec(0.026, 0.011, 0.008)
        head = smooth(0.012, -0.004, self.solid(p)) * (z > 0.265) * (y < -0.09)
        c = mix(gold * 0.82, vec(0.88, 0.40, 0.060), smooth(-0.2, 0.9, n[:, 2]))
        belly = smooth(-0.15, -0.65, n[:, 2] + 6 * rough) * (z > 0.12)
        chest = smooth(-0.45, -0.85, n[:, 1] + 5 * rough) * (z > 0.13) * (z < 0.30) * smooth(0.055, 0.035, x)
        c = mix(c, cream, np.maximum(belly, chest) * (1 - head))
        # Rosettene: en brukket ring med mørkere gull inni, og flekker på hodet og beina.
        d, k = cells(p * vec(1, 0.86, 1), 0.047)
        d = d * 0.047 + 0.8 * rough
        r = 0.0145 + 0.0035 * k
        gaps = smooth(0.30, 0.42, noise(p + 9, 62, 1))
        big = (1 - head) * smooth(0.135, 0.160, z) * smooth(-0.150, -0.125, y) * smooth(0.165, 0.150, y) * (1 - np.maximum(belly, chest))
        c = mix(c, vec(0.60, 0.21, 0.030), 0.75 * big * smooth(r, r - 0.005, d))
        c = mix(c, ink, big * smooth(0.0064, 0.0038, np.abs(d - r)) * gaps)
        d, k = cells(p + 0.7, 0.025)
        d = d * 0.025 + 0.5 * rough
        small = np.maximum((1 - head) * smooth(0.165, 0.135, z) * smooth(0.045, 0.060, z), head * smooth(0.392, 0.412, z) + head * smooth(-0.175, -0.150, y) * (z > 0.30))
        c = mix(c, ink, np.clip(small, 0, 1) * smooth(0.0070, 0.0045, d - 0.002 * k) * (self.ear(q) > 0.004))
        # Halen har ringer mot tuppen.
        a = f.along(p, self.TAIL)
        tail = smooth(0.012, 0.002, tube(p, self.TAIL, self.THICK)) * (y > 0.175)
        c = mix(c, ink, tail * np.maximum(smooth(0.1, 0.5, np.sin(a * 2 * pi / 3.6 + 30 * rough)), smooth(26, 27, a)))
        muz = np.linalg.norm((q - vec(0, -0.292, 0.306)) / vec(0.054, 0.045, 0.034), axis=1)
        c = mix(c, cream, smooth(1.10, 0.92, muz + 4 * rough))
        e = self.eye
        patch = np.hypot((x - e.at[0] + 0.002) / 0.030, (z - e.at[2] - 0.036) / 0.015)
        c = mix(c, cream, head * smooth(1.1, 0.8, patch) * (n[:, 1] < 0))
        under = np.hypot((x - e.at[0] - 0.004) / 0.032, (z - e.at[2] + 0.036) / 0.016)
        c = mix(c, cream, head * smooth(1.1, 0.8, under) * (n[:, 1] < 0))
        for a_, b_, w in (((0.016, 0.398), (0.026, 0.428), 0.0042), ((0.034, 0.404), (0.050, 0.428), 0.0040), ((0.092, 0.334), (0.116, 0.324), 0.0036), ((0.088, 0.318), (0.110, 0.304), 0.0036)):
            v = np.column_stack([x, np.zeros_like(x), z])
            c = mix(c, ink, head * smooth(0.0012, -0.0012, tube(v, [(a_[0], 0, a_[1]), (b_[0], 0, b_[1])], (w, 0.6 * w))) * (n[:, 1] < 0.25))
        ear = smooth(0.006, 0.0, self.ear(q)) * (z > 0.415)
        c = mix(c, ink, ear * smooth(0.0, 0.3, n[:, 1]))
        c = mix(c, vec(0.80, 0.42, 0.33), ear * smooth(0.002, -0.004, turned(q, (0.079, -0.194, 0.446), (0.032, 0.026, 0.030), 0.45, 0.25)) * (n[:, 1] < -0.1))
        c = c * strokes(p, n, 0.13, (90, 34, 44))
        c = rims(c, q, e)
        c = mix(c, vec(0.05, 0.02, 0.02), smooth(0.0018, 0.0007, x) * (y < -0.29) * (z < 0.330) * (z > 0.306))
        c = mouth(c, q, 0.3045, 0.036, 0.010, -0.27)
        for dx, dz in ((0.018, 0.320), (0.029, 0.317), (0.024, 0.311), (0.036, 0.310)):
            c = mix(c, vec(0.25, 0.11, 0.06), 0.8 * smooth(0.0022, 0.0010, np.hypot(x - dx, z - dz)) * (y < -0.27))
        c = mix(c, vec(0.52, 0.12, 0.12), smooth(0.0022, 0.0006, self.nose(q)))
        for at in (self.FRONT[-1], self.BACK[-1]):
            c = mix(c, vec(0.10, 0.04, 0.02), smooth(0.0022, 0.0006, toes(p, at, 1.18)))
        return c * (0.45 + 0.55 * o)[:, None]


# --- Kattunge ---

class Katt(Jaguar):
    """Fluffy Fluffs: brun, tigerstripete huskatt med rav i øynene, rustrød neserygg og hvit snute og hvite sokker. Pelsdottene settes på i smaadyr.js."""
    name, lid = 'katt', (0.34, 0.205, 0.095)
    low, high, step, triangles = (-0.18, -0.36, -0.01), (0.18, 0.40, 0.68), 0.0042, 6000
    FRONT = [(0.046, -0.088, 0.200), (0.049, -0.086, 0.108), (0.049, -0.096, 0.022)]
    BACK = [(0.044, 0.112, 0.195), (0.058, 0.078, 0.118), (0.056, 0.126, 0.056), (0.056, 0.112, 0.022)]
    TAIL = curve([(0, 0.150, 0.235), (0, 0.215, 0.275), (0, 0.250, 0.365), (0, 0.255, 0.460), (0.010, 0.285, 0.545), (0.030, 0.335, 0.580)])
    THICK = spread([0.028, 0.036, 0.043, 0.046, 0.041, 0.018])
    CORE, FAT = [(0, -0.085, 0.215), (0, 0.105, 0.216)], (0.068, 0.070)
    NECK, EARS = (0, -0.115, 0.272), ((0.066, -0.168, 0.420), (0.092, -0.166, 0.520))
    LEGS, SHINS = (0.036, 0.029, 0.026), (0.050, 0.035, 0.024, 0.025)

    @staticmethod
    def picture(size=256):
        """Store, varme øyne: rav som lyser nederst, en brun kant i stedet for en svart, og et mykt gjenskinn nede i pupillen."""
        axis = (np.arange(size) + 0.5) / size * 2 - 1
        x, y = np.meshgrid(axis, axis)
        edge, turn = np.hypot(x, y), np.arctan2(y, x)
        low = smooth(0.75, -0.75, y)[..., None]
        threads = 0.5 + 0.25 * np.sin(turn * 37 + 3 * np.sin(turn * 5)) + 0.25 * np.sin(turn * 61 + 2)
        c = (vec(0.34, 0.115, 0.012) * (1 - low) + vec(1.0, 0.62, 0.12) * low) * (0.88 + 0.18 * threads)[..., None]
        out = mix(np.ones((size, size, 3), np.float32) * vec(0.060, 0.026, 0.012), c, smooth(0.97, 0.88, edge))
        pupil = smooth(0.79, 0.68, np.hypot(x / 0.97, y - 0.03))
        deep = mix(np.ones((size, size, 3), np.float32) * vec(0.010, 0.006, 0.006), vec(0.23, 0.085, 0.014), 0.8 * smooth(0.05, -0.72, y))
        return mix(out, deep, pupil).astype(np.float32)


    def __init__(self):
        self.eye = Eye(self.solid, (0.0420, -0.19, 0.333), 0.37, 0.02, 0.0325, 0.0345, 0.0085)

    def solid(self, p):
        q = mirror(p)
        d = ball(q, (0, -0.185, 0.347), (0.107, 0.096, 0.097))
        d = join(d, ball(q, (0.054, -0.200, 0.304), (0.056, 0.058, 0.047)), 0.04)
        d = join(d, tube(q, [(0.084, -0.180, 0.326), (0.117, -0.166, 0.318)], (0.022, 0.006)), 0.018)
        d = join(d, tube(q, [(0.076, -0.182, 0.300), (0.106, -0.168, 0.285)], (0.021, 0.006)), 0.016)
        d = join(d, ball(q, (0, -0.255, 0.322), (0.024, 0.026, 0.020)), 0.022)
        d = join(d, ball(q, (0.0175, -0.266, 0.303), (0.0235, 0.025, 0.0190)), 0.007)
        return join(d, ball(q, (0, -0.254, 0.288), (0.018, 0.018, 0.013)), 0.010)

    def ear(self, q):
        d = join(turned(q, (0.066, -0.168, 0.425), (0.040, 0.019, 0.034), 0.28, 0.30), tube(q, [(0.068, -0.168, 0.436), (0.090, -0.166, 0.512)], (0.027, 0.003)), 0.020)
        return cut(d, join(turned(q, (0.067, -0.190, 0.428), (0.024, 0.014, 0.022), 0.28, 0.30), tube(q, [(0.069, -0.187, 0.440), (0.084, -0.182, 0.486)], (0.017, 0.003)), 0.012), 0.005)

    def nose(self, q):
        return join(ball(q, (0, -0.2840, 0.3225), (0.0098, 0.0062, 0.0050)), ball(q, (0, -0.2840, 0.3180), (0.0046, 0.0060, 0.0050)), 0.004)

    def shape(self, p):
        q = mirror(p)
        d = join(join(socket(self.solid(p), q, self.eye), self.ear(q), 0.010), self.nose(q), 0.003)
        b = tube(q, [(0, -0.085, 0.215), (0, 0.02, 0.208), (0, 0.105, 0.216)], (0.068, 0.068, 0.070))
        b = join(b, tube(q, [(0, -0.095, 0.235), (0, -0.155, 0.300)], (0.058, 0.056)), 0.05)
        for x, y, z in ((0.0, -0.158, 0.200), (0.026, -0.148, 0.194), (0.012, -0.146, 0.168)):                 # pelsen på brystet
            b = join(b, tube(q, [(x, y + 0.026, z + 0.036), (x, y, z - 0.004)], (0.034, 0.010)), 0.020)
        b = join(b, join(tube(q, self.FRONT, self.LEGS), paw(q, self.FRONT[-1], 0.90, 1.15), 0.014), 0.024)
        b = join(b, join(tube(q, self.BACK, self.SHINS), paw(q, self.BACK[-1], 0.90, 1.20), 0.014), 0.026)
        tail = tube(p, self.TAIL, self.THICK) - 0.007 * (noise(p, (34, 34, 34), 2) - 0.5)
        return np.maximum(join(join(d, b, 0.022), tail, 0.016), 0.001 - p[:, 2])

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        rough = 0.012 * (noise(p, 50, 3) - 0.5)
        base, buff, white, ink = vec(0.450, 0.262, 0.112), vec(0.86, 0.545, 0.255), vec(0.95, 0.91, 0.85), vec(0.030, 0.021, 0.016)
        head = smooth(0.012, -0.004, self.solid(p)) * (z > 0.255) * (y < -0.09)
        body = 1 - head
        # Hvert hår er lyst og mørkt om hverandre, så pelsen er spettet der den ikke er stripete.
        c = mix(base * 0.80, base * 1.25, smooth(-0.4, 0.9, n[:, 2]))
        c = mix(c, buff, 0.50 * smooth(0.46, 0.66, noise(p + 4, (70, 34, 52), 2)))
        c = mix(c, vec(0.44, 0.34, 0.215), 0.35 * smooth(0.42, 0.70, noise(p + 9, (24, 14, 20), 2)))
        a = f.along(p, self.TAIL)
        tail = smooth(0.012, 0.002, tube(p, self.TAIL, self.THICK)) * (y > 0.165)
        trunk = body * (1 - tail)
        # Magen, innsiden av beina og potene er lysere og varmere.
        c = mix(c, buff, 0.75 * trunk * smooth(-0.25, -0.75, n[:, 2] + 5 * rough) * (z > 0.11))
        c = mix(c, buff, 0.70 * trunk * smooth(0.060, 0.040, z + 1.5 * rough))
        # Brede striper ned fra ryggen, bøyd som på en tiger, og en mørk strek langs ryggen.
        wave = np.sin((y + 0.20 * np.maximum(0, 0.235 - z) + 1.5 * rough) * 2 * pi / 0.050 + 1.5 * np.sin(z * 34 + 0.6))
        silver = vec(0.405, 0.350, 0.290)
        torn = 0.9 * (noise(p + 6, (36, 70, 26), 2) - 0.5)
        band = smooth(0.05, 0.42, wave + 1.6 * torn - 0.45 * smooth(0.215, 0.150, z))
        c = mix(c, silver, 0.85 * trunk * smooth(-0.62, -0.92, wave + 0.6 * torn) * smooth(0.120, 0.150, z) * smooth(-0.128, -0.105, y))        # grå striper mellom de mørke
        c = mix(c, ink, 0.88 * trunk * band * smooth(0.120, 0.150, z) * smooth(-0.128, -0.105, y))
        c = mix(c, ink, 0.90 * trunk * smooth(0.017, 0.009, x + 0.5 * np.abs(rough)) * (n[:, 2] > 0.4) * (z > 0.24))
        # Brystet er lyst og mykt, med hvit pels øverst under haka.
        bib = np.linalg.norm((q - vec(0, -0.150, 0.235)) / vec(0.052, 0.075, 0.070), axis=1)
        c = mix(c, mix(buff, white, 0.75), trunk * smooth(1.10, 0.72, bib + 5 * rough) * (n[:, 1] < 0.1))
        # To mørke halsbånd ut mot sidene av brystet.
        front = smooth(0.026, 0.046, x) * trunk * smooth(-0.095, -0.118, y) * (z > 0.13)
        neck = z + 0.55 * x + 1.2 * rough
        for at in (0.258, 0.222, 0.188):
            c = mix(c, ink, 0.80 * front * smooth(0.0085, 0.0045, np.abs(neck - at) + 0.010 * torn))
        for at in (0.240, 0.205):
            c = mix(c, silver, 0.75 * front * smooth(0.0065, 0.0035, np.abs(neck - at) + 0.008 * torn))
        legs = trunk * smooth(0.150, 0.135, z)
        c = mix(c, ink, 0.86 * legs * smooth(0.10, 0.45, np.sin((z + 0.25 * y + 1.2 * rough) * 2 * pi / 0.033)) * smooth(0.040, 0.054, z))
        # Hvite sokker, med ujevn kant og litt høyere bak.
        sock = trunk * smooth(0.004, -0.004, z - 0.052 - 0.012 * (y > 0) + 1.8 * rough)
        c = mix(c, white, 0.97 * sock)
        c = mix(c, silver, 0.80 * tail * smooth(-0.55, -0.92, np.sin(a * 2 * pi / 4.4 + 34 * rough)))
        c = mix(c, ink, 0.90 * tail * np.maximum(smooth(-0.10, 0.30, np.sin(a * 2 * pi / 4.4 + 34 * rough)), smooth(24.5, 26.5, a)))
        # Ansiktet: lyst rundt øynene og på kinnene, rustrød neserygg, hvit snute nederst og hvit hake.
        side = np.hypot((x - 0.074) / 0.034, (z - 0.300) / 0.024)
        c = mix(c, buff, 0.55 * head * smooth(1.2, 0.6, side + 5 * rough) * (n[:, 1] < 0.2))
        ridge = np.hypot(x / 0.0135, (z - 0.340) / 0.034)
        c = mix(c, vec(0.56, 0.180, 0.045), 0.92 * head * smooth(1.15, 0.70, ridge + 3 * rough) * (n[:, 1] < -0.1))
        pads = np.linalg.norm((q - vec(0.017, -0.266, 0.304)) / vec(0.033, 0.040, 0.0235), axis=1)
        c = mix(c, white, smooth(1.14, 0.90, pads + 4 * rough))
        chin = np.linalg.norm((q - vec(0, -0.256, 0.287)) / vec(0.050, 0.060, 0.0270), axis=1)
        c = mix(c, white, smooth(1.10, 0.92, chin + 4 * rough))
        v = np.column_stack([x, np.zeros_like(x), z])
        # Fem streker i pannen, to over hvert kinn, og en mørk strek fra øyekroken ned mot nesen.
        lines = [((0.000, 0.392), (0.000, 0.436), 0.0036), ((0.0135, 0.380), (0.0175, 0.434), 0.0044), ((0.031, 0.388), (0.040, 0.430), 0.0044),
                 ((0.074, 0.340), (0.112, 0.334), 0.0056), ((0.060, 0.304), (0.104, 0.300), 0.0050), ((0.0175, 0.330), (0.0140, 0.318), 0.0026)]
        greys = [((0.0068, 0.388), (0.0085, 0.434), 0.0030), ((0.0225, 0.386), (0.0285, 0.434), 0.0032), ((0.040, 0.390), (0.050, 0.424), 0.0032), ((0.076, 0.322), (0.110, 0.316), 0.0040)]
        for (a_, b_, w), grey in [(l, True) for l in greys] + [(l, False) for l in lines]:
            c = mix(c, silver if grey else ink, (0.8 if grey else 0.93) * head * smooth(0.0012, -0.0012, tube(v, [(a_[0], 0, a_[1]), (b_[0], 0, b_[1])], (w, 0.55 * w))) * (n[:, 1] < 0.3))
        crown = head * np.maximum(smooth(0.414, 0.428, z), smooth(0.05, 0.25, n[:, 1]) * smooth(0.330, 0.350, z)) * (self.ear(q) > 0.004) * (n[:, 1] > -0.7)
        c = mix(c, silver, 0.70 * crown * smooth(-0.35, -0.8, np.cos(x * 2 * pi / 0.0175)))
        c = mix(c, ink, 0.88 * crown * smooth(0.10, 0.45, np.cos(x * 2 * pi / 0.0175)))
        # Ørene er mørke bak, rosa og lodne inni, med en lys kant.
        ear = smooth(0.006, 0.0, self.ear(q)) * (z > 0.410)
        c = mix(c, vec(0.105, 0.072, 0.048), ear)
        inner = join(turned(q, (0.067, -0.190, 0.428), (0.030, 0.026, 0.028), 0.28, 0.30), tube(q, [(0.069, -0.187, 0.440), (0.084, -0.182, 0.486)], (0.021, 0.006)), 0.012)
        c = mix(c, buff, ear * smooth(0.0065, 0.002, inner) * (n[:, 1] < 0.1))
        c = mix(c, mix(vec(0.74, 0.40, 0.32), buff, 0.7 * smooth(0.45, 0.62, noise(p + 2, (160, 60, 44), 1))), ear * smooth(0.001, -0.004, inner) * (n[:, 1] < -0.05))
        c = c * strokes(p, n, 0.24, (120, 40, 56))
        # Mykt og lyst rundt øyet, og bare en tynn, brun strek helt inntil. En tykk, svart ring fikk den til å se skremt ut.
        e = self.eye.far(q)
        c = mix(c, vec(0.93, 0.76, 0.55), 0.60 * smooth(1.55, 1.15, e))
        c = mix(c, vec(0.055, 0.030, 0.020), smooth(1.13, 1.05, e))
        c = mix(c, vec(0.12, 0.05, 0.04), smooth(0.0016, 0.0006, x) * (y < -0.262) * (z < 0.317) * (z > 0.297))
        c = mouth(c, q, 0.2955, 0.023, 0.007, -0.245, (0.12, 0.05, 0.04))
        for dx, dz in ((0.014, 0.309), (0.022, 0.306), (0.018, 0.301), (0.028, 0.302), (0.025, 0.311)):
            c = mix(c, vec(0.12, 0.075, 0.05), 0.9 * smooth(0.0019, 0.0009, np.hypot(x - dx, z - dz)) * (y < -0.245))
        c = mix(c, vec(0.10, 0.045, 0.035), 0.8 * smooth(0.0046, 0.0026, self.nose(q)) * (z > 0.312))
        c = mix(c, vec(0.78, 0.29, 0.25), smooth(0.0016, 0.0004, self.nose(q)))
        for at, long in ((self.FRONT[-1], 1.15), (self.BACK[-1], 1.20)):
            c = mix(c, vec(0.10, 0.06, 0.04), smooth(0.0022, 0.0008, toes(p, at, 0.90, long)))
        return c * (0.45 + 0.55 * o)[:, None]


# --- Tapirkalv ---

class Tapir:
    name, lid = 'tapir', (0.13, 0.055, 0.028)
    low, high, step, triangles = (-0.18, -0.46, -0.01), (0.18, 0.28, 0.52), 0.0042, 5600
    FRONT = [(0.060, -0.085, 0.200), (0.064, -0.082, 0.110), (0.064, -0.088, 0.026)]
    BACK = [(0.058, 0.120, 0.200), (0.068, 0.110, 0.120), (0.068, 0.130, 0.060), (0.068, 0.122, 0.026)]
    TRUNK = curve([(0, -0.235, 0.345), (0, -0.305, 0.335), (0, -0.362, 0.305), (0, -0.392, 0.262)])
    ROOT = spread([0.066, 0.048, 0.036, 0.026])
    CORE, FAT = [(0, -0.080, 0.222), (0, 0.020, 0.216), (0, 0.120, 0.226)], (0.092, 0.104, 0.098)
    NECK, EARS = (0, -0.120, 0.290), ((0.066, -0.140, 0.418), (0.098, -0.140, 0.492))
    LEGS, SHINS = (0.048, 0.037, 0.032), (0.050, 0.038, 0.032, 0.031)
    picture = staticmethod(lambda: iris((0.020, 0.010, 0.008), (0.11, 0.050, 0.030), 0.60))

    def __init__(self):
        self.eye = Eye(self.solid, (0.040, -0.20, 0.370), 0.72, 0.05, 0.0265, 0.0285, 0.0095)

    def solid(self, p):
        q = mirror(p)
        d = ball(q, (0, -0.190, 0.365), (0.096, 0.108, 0.090))
        d = join(d, ball(q, (0.050, -0.215, 0.325), (0.050, 0.070, 0.048)), 0.04)
        d = join(d, tube(q, self.TRUNK, self.ROOT), 0.040)
        return join(d, tube(q, [(0, -0.24, 0.292), (0, -0.305, 0.278)], (0.042, 0.027)), 0.016)

    def ear(self, q):
        d = turned(q, (0.082, -0.140, 0.448), (0.031, 0.017, 0.046), 0.42, 0.55)
        return cut(d, turned(q, (0.090, -0.158, 0.450), (0.019, 0.013, 0.031), 0.42, 0.55), 0.005)

    def shape(self, p):
        q = mirror(p)
        d = join(socket(self.solid(p), q, self.eye), self.ear(q), 0.010)
        d = cut(d, ball(q, (0.0095, -0.4060, 0.2430), (0.0060, 0.0085, 0.0090)), 0.004)          # neseborene
        b = tube(q, [(0, -0.080, 0.222), (0, 0.02, 0.216), (0, 0.120, 0.226)], (0.092, 0.104, 0.098))
        b = join(b, tube(q, [(0, -0.09, 0.250), (0, -0.165, 0.330)], (0.082, 0.074)), 0.05)
        for leg in (self.FRONT, self.BACK):
            r = (0.050, 0.038, 0.032, 0.031) if len(leg) > 3 else (0.048, 0.037, 0.032)
            b = join(b, join(tube(q, leg, r), paw(q, leg[-1], 1.02, 1.0), 0.012), 0.026)
        b = join(b, tube(p, [(0, 0.205, 0.265), (0, 0.240, 0.250)], (0.022, 0.012)), 0.014)
        return np.maximum(join(d, b, 0.022), 0.001 - p[:, 2])

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        rough = 0.012 * (noise(p, 46, 3) - 0.5)
        brown, cream = vec(0.205, 0.080, 0.036), vec(0.93, 0.80, 0.56)
        c = mix(brown * 0.65, brown * 1.35, smooth(-0.5, 0.8, n[:, 2] + 0.5 * (noise(p, (30, 12, 20), 2) - 0.5)))
        head = smooth(0.010, -0.002, self.solid(p)) * (z > 0.24) * (y < -0.10)
        # Strekene og prikkene ligger på rekke langs kroppen, som på en ekte kalv.
        turn = np.arctan2(x, z - 0.220) / 0.31                       # rad 0 er ryggen
        row = np.floor(turn + 0.5)
        off = np.abs(turn - row) * 0.031 + 0.45 * np.abs(rough)
        wave = np.sin(y * (46 + 9 * np.sin(row * 2.3)) + row * 2.6 + 1.3 * np.sin(y * 19 + row))
        dotted = (row.astype(int) % 2 == 1)
        long = np.where(dotted, smooth(0.10, 0.45, wave), smooth(-0.80, -0.45, wave))
        side = (1 - head) * (row >= 1) * (row <= 6) * smooth(0.085, 0.105, z) * smooth(-0.165, -0.145, y) * smooth(0.215, 0.195, y)
        c = mix(c, cream, side * long * smooth(0.0085, 0.0058, off))
        d, k = cells(p + 0.31, 0.036)
        legs = (1 - head) * smooth(0.120, 0.100, z) * smooth(0.040, 0.050, z)
        c = mix(c, cream, legs * smooth(0.0075, 0.0050, d * 0.036 + 0.4 * rough))
        # Hodet: lyst rundt munnen, prikker i kinnet.
        c = mix(c, vec(0.50, 0.28, 0.16), 0.9 * smooth(0.300, 0.282, z + rough) * head)
        for a, b, r in ((0.35, 0.300, 0.0052), (0.35, 0.318, 0.0040)):
            pass
        for sy, sz, r in ((-0.190, 0.320, 0.0070), (-0.165, 0.338, 0.0060), (-0.210, 0.300, 0.0055), (-0.150, 0.310, 0.0060), (-0.178, 0.296, 0.0050), (-0.140, 0.360, 0.0060)):
            c = mix(c, cream, head * smooth(r + 0.001, r - 0.0015, np.hypot(y - sy, z - sz)) * (np.abs(n[:, 0]) > 0.35))
        a = f.along(q, self.TRUNK)
        fold = smooth(0.35, 0.0, np.abs(((a - 5) / 2.2) % 1 - 0.5) * 2) * (a > 6) * (n[:, 2] > -0.3)
        c = c * (1 - 0.16 * fold * head)[:, None]
        c = mix(c, vec(0.40, 0.16, 0.13), 0.9 * smooth(16.4, 17.6, a) * head * (z < 0.28) * (y < -0.36))
        c = mix(c, vec(0.02, 0.008, 0.008), smooth(0.004, 0.0005, ball(q, (0.0095, -0.4050, 0.2420), (0.0055, 0.0080, 0.0085))))
        ear = smooth(0.006, 0.0, self.ear(q)) * (z > 0.405)
        c = mix(c, cream, ear * smooth(0.466, 0.474, z + rough))
        c = mix(c, vec(0.42, 0.19, 0.14), ear * smooth(0.002, -0.004, turned(q, (0.090, -0.158, 0.450), (0.024, 0.022, 0.036), 0.42, 0.55)) * (n[:, 1] < 0))
        c = c * strokes(p, n, 0.12, (80, 30, 40))
        c = rims(c, q, self.eye, light=(0.46, 0.25, 0.14))
        side_ = smooth(0.0020, 0.0008, np.abs(z - (0.2985 + 0.10 * np.maximum(0, y + 0.285) + 1.5 * np.maximum(0, y + 0.245) ** 1.2)))
        c = mix(c, vec(0.05, 0.015, 0.015), side_ * (y < -0.222) * (y > -0.335) * head)
        for at in (self.FRONT[-1], self.BACK[-1]):
            hoof = smooth(at[1] - 0.030, at[1] - 0.036, y) * (z < 0.030) * (np.abs(x - at[0]) < 0.045)
            c = mix(c, vec(0.045, 0.030, 0.030), hoof)
        return c * (0.45 + 0.55 * o)[:, None]


# --- Flygeøgle ---

class Oegle:
    name, lid = 'oegle', (0.02, 0.24, 0.24)
    low, high, step, triangles = (-0.36, -0.37, -0.01), (0.36, 0.48, 0.45), 0.0034, 8000
    FRONT = [(0.045, -0.080, 0.140), (0.105, -0.075, 0.110), (0.112, -0.110, 0.022)]
    BACK = [(0.042, 0.090, 0.130), (0.115, 0.060, 0.110), (0.112, 0.110, 0.050), (0.118, 0.092, 0.022)]
    TAIL = curve([(0, 0.110, 0.140), (0, 0.210, 0.115), (0.010, 0.300, 0.110), (0.045, 0.385, 0.150), (0.075, 0.420, 0.225), (0.050, 0.405, 0.285), (0.010, 0.385, 0.270), (0.018, 0.390, 0.230)])
    THICK = spread([0.052, 0.036, 0.026, 0.020, 0.016, 0.013, 0.010, 0.006])
    # Ribbene som spenner ut vingen: fra siden av kroppen og ut.
    RIBS = [((0.040, -0.035, 0.190), (0.105, -0.005, 0.315), (0.150, 0.045, 0.425)), ((0.042, -0.015, 0.190), (0.160, 0.010, 0.295), (0.262, 0.065, 0.385)),
            ((0.044, 0.005, 0.186), (0.185, 0.030, 0.245), (0.318, 0.085, 0.290)), ((0.046, 0.025, 0.180), (0.165, 0.050, 0.200), (0.285, 0.105, 0.190))]
    CORE, FAT = [(0, -0.085, 0.150), (0, 0.010, 0.142), (0, 0.100, 0.142)], (0.060, 0.066, 0.054)
    NECK, WING = (0, -0.120, 0.190), (0.044, 0.000, 0.188)
    LEGS, SHINS = (0.030, 0.024, 0.017), (0.036, 0.028, 0.019, 0.016)
    picture = staticmethod(lambda: iris((0.40, 0.10, 0.01), (0.95, 0.52, 0.05), 0.50, 0.72))

    def __init__(self):
        self.ribs = [curve(r, 5) for r in self.RIBS]
        self.eye = Eye(self.solid, (0.040, -0.200, 0.262), 0.70, 0.10, 0.0280, 0.0290, 0.0110)
        # Huden mellom ribbene, som mange små trekanter.
        rows = np.array(self.ribs)
        self.skin = []
        for i in range(len(rows) - 1):
            for t in np.linspace(0, 1, 7)[:-1]:
                a = rows[i] * (1 - t) + rows[i + 1] * t
                b = rows[i] * (1 - t - 1 / 6) + rows[i + 1] * (t + 1 / 6)
                for v, u in ((a, t), (b, t + 1 / 6)):
                    v += (v - rows[:, 0].mean(0)) * (-0.13 * np.sin(pi * u) * np.linspace(0, 1, len(v))[:, None])   # buer inn mellom ribbene
                for j in range(len(a) - 1):
                    self.skin.append((a[j], a[j + 1], b[j]))
                    self.skin.append((b[j], a[j + 1], b[j + 1]))

    def wing(self, q):
        out = np.full(len(q), 0.05, np.float32)
        near = np.nonzero((q[:, 0] > 0.03) & (q[:, 2] > 0.15) & (q[:, 1] > -0.06) & (q[:, 1] < 0.13) & (np.abs(q[:, 1] - 0.004 - 0.32 * np.maximum(0, np.linalg.norm(q[:, [0, 2]] - vec(0.045, 0.185), axis=1) - 0.09)) < 0.045))[0]
        if not len(near):
            return out
        p = q[near]
        best = np.full(len(p), 9, np.float32)
        for a, b, c in self.skin:
            ba, cb, ac = b - a, c - b, a - c
            nor = np.cross(ba, ac)
            pa, pb, pc = p - a, p - b, p - c
            inside = (np.sign(pa @ np.cross(ba, nor)) + np.sign(pb @ np.cross(cb, nor)) + np.sign(pc @ np.cross(ac, nor))) >= 2
            edge = np.minimum.reduce([((v * np.clip(w @ v / (v @ v), 0, 1)[:, None] - w) ** 2).sum(1) for v, w in ((ba, pa), (cb, pb), (ac, pc))])
            best = np.minimum(best, np.sqrt(np.where(inside, (pa @ nor) ** 2 / (nor @ nor), edge)))
        out[near] = best - 0.0036
        return out

    def bones(self, q):
        return np.minimum.reduce([tube(q, r, spread([0.0100, 0.0072, 0.0038], 5)) for r in self.ribs])

    def solid(self, p):
        q = mirror(p)
        d = ball(q, (0, -0.195, 0.255), (0.088, 0.092, 0.074))
        d = join(d, ball(q, (0.046, -0.215, 0.232), (0.046, 0.062, 0.042)), 0.03)
        d = join(d, ball(q, (0, -0.272, 0.236), (0.058, 0.056, 0.038)), 0.034)
        return join(d, ball(q, (0.046, -0.225, 0.290), (0.034, 0.036, 0.028)), 0.022)      # bryn over øynene

    def horns(self, q):
        d = tube(q, curve([(0.052, -0.140, 0.300), (0.070, -0.105, 0.330), (0.078, -0.070, 0.335)], 4), spread([0.017, 0.011, 0.003], 4))
        return np.minimum(d, tube(q, [(0.076, -0.150, 0.262), (0.104, -0.105, 0.272)], (0.014, 0.003)))

    def crest(self, q):
        d = np.full(len(q), 9, np.float32)
        for y, z, h in ((-0.175, 0.318, 0.034), (-0.140, 0.312, 0.036), (-0.105, 0.275, 0.034), (-0.068, 0.222, 0.032), (-0.030, 0.206, 0.032), (0.010, 0.202, 0.030), (0.050, 0.196, 0.028), (0.090, 0.186, 0.025), (0.128, 0.168, 0.022), (0.165, 0.152, 0.018)):
            d = np.minimum(d, turned(q, (0, y, z), (0.0065, 0.017, h), 0, 0, 0.45))
        return d

    def foot(self, q, at, back=False):
        x, y, z = at
        d = ball(q, (x, y - 0.004, 0.016), (0.022, 0.024, 0.015))
        for w in (-0.65, -0.1, 0.45, 1.0):
            tip = (x + 0.046 * sin(w), y - 0.004 - 0.046 * cos(w), 0.010)
            d = join(d, tube(q, [(x, y, 0.014), tip], (0.0095, 0.0085)), 0.006)
        return d

    def shape(self, p):
        q = mirror(p)
        d = join(socket(self.solid(p), q, self.eye, 0.0045), self.horns(q), 0.008)
        d = cut(d, ball(q, (0.018, -0.3265, 0.2480), (0.0042, 0.0060, 0.0036)), 0.003)
        b = tube(q, [(0, -0.085, 0.150), (0, 0.01, 0.142), (0, 0.100, 0.142)], (0.060, 0.066, 0.054))
        b = join(b, tube(q, [(0, -0.09, 0.165), (0, -0.165, 0.225)], (0.052, 0.050)), 0.04)
        b = join(b, join(tube(q, self.FRONT, (0.030, 0.024, 0.017)), self.foot(q, self.FRONT[-1]), 0.012), 0.020)
        b = join(b, join(tube(q, self.BACK, (0.036, 0.028, 0.019, 0.016)), self.foot(q, self.BACK[-1]), 0.012), 0.020)
        d = join(d, b, 0.022)
        d = join(d, tube(p, self.TAIL, self.THICK), 0.018)
        d = join(d, self.crest(q), 0.006)
        d = join(d, join(self.wing(q), self.bones(q), 0.006), 0.010)
        return np.maximum(d, 0.001 - p[:, 2])

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        rough = 0.012 * (noise(p, 44, 3) - 0.5)
        c = mix(vec(0.010, 0.170, 0.190), vec(0.030, 0.460, 0.390), smooth(-0.3, 0.8, n[:, 2] + 0.4 * (noise(p, 22, 2) - 0.5)))
        d, k = cells(p, 0.017)                                          # skjell
        c = c * (0.80 + 0.34 * smooth(0.55, 0.15, d) + 0.10 * (k - 0.5))[:, None]
        band = smooth(0.35, 0.65, np.sin(y * 52 + 1.2 * np.sin(x * 40)) * 0.5 + 0.5) * smooth(0.0, 0.5, n[:, 2])
        c = mix(c, vec(0.010, 0.085, 0.130), 0.75 * band * (y > -0.11))
        belly = smooth(-0.10, -0.55, n[:, 2] + 5 * rough) * (z > 0.04)
        throat = smooth(0.226, 0.214, z + rough) * (y < -0.15) * smooth(0.2, -0.1, n[:, 2])
        c = mix(c, vec(0.90, 0.80, 0.42), np.maximum(belly, throat))
        wing = np.minimum(self.wing(q), self.bones(q))
        w = smooth(0.004, 0.0005, wing) * smooth(0.055, 0.080, x)
        far = np.linalg.norm(q - vec(0.045, -0.01, 0.19), axis=1)
        fire = mix(vec(0.96, 0.50, 0.05), vec(0.88, 0.13, 0.03), smooth(0.10, 0.27, far))
        fire = mix(fire, vec(0.10, 0.018, 0.040), smooth(0.25, 0.60, np.sin(far * 78 + 60 * rough + 2.2)) * smooth(0.10, 0.16, far))
        fire = mix(fire, vec(0.98, 0.72, 0.18), 0.9 * smooth(0.325, 0.345, far + rough))
        fire = mix(fire, fire * 0.62, smooth(0.45, 0.62, noise(p, (90, 26, 90), 2)))
        fire = mix(fire, vec(0.98, 0.62, 0.12), 0.8 * smooth(0.0035, 0.0, self.bones(q)))
        c = mix(c, fire, w)
        c = mix(c, vec(0.92, 0.26, 0.035), smooth(0.004, 0.0, self.crest(q)))
        horn = smooth(0.005, 0.0, self.horns(q))
        c = mix(c, mix(vec(0.90, 0.78, 0.50), vec(0.32, 0.12, 0.06), smooth(-0.13, -0.075, y)), horn)
        a = f.along(p, self.TAIL)
        tail = smooth(0.010, 0.001, tube(p, self.TAIL, self.THICK)) * (y > 0.17)
        c = mix(c, vec(0.92, 0.26, 0.035), tail * smooth(0.2, 0.5, np.sin(a * 2 * pi / 4.5)) * 0.9)
        cheek = np.hypot((y + 0.200) / 0.016, (z - 0.226) / 0.012)
        c = mix(c, vec(0.95, 0.42, 0.07), 0.9 * smooth(1.15, 0.8, cheek) * (np.abs(n[:, 0]) > 0.5))
        c = rims(c, q, self.eye, light=(0.92, 0.78, 0.36))
        line = 0.2235 + 0.0035 * np.cos(x * 90) + 2.6 * np.maximum(0, y + 0.255) ** 1.5
        c = mix(c, vec(0.012, 0.030, 0.040), smooth(0.0022, 0.0009, np.abs(z - line)) * (y < -0.205) * (self.solid(p) < 0.004))
        c = mix(c, vec(0.008, 0.03, 0.035), smooth(0.003, 0.0, ball(q, (0.018, -0.3255, 0.2478), (0.0040, 0.0060, 0.0034))))
        return c * (0.50 + 0.50 * o)[:, None]


# --- Trefrosk ---

class Frosk:
    name, lid = 'frosk', (0.16, 0.42, 0.02)
    low, high, step, triangles = (-0.25, -0.27, -0.01), (0.25, 0.24, 0.38), 0.0040, 5600
    FRONT = curve([(0.082, -0.085, 0.120), (0.142, -0.080, 0.095), (0.128, -0.140, 0.020)], 5)
    BACK = curve([(0.075, 0.095, 0.085), (0.160, 0.010, 0.128), (0.182, -0.020, 0.115), (0.150, 0.085, 0.040), (0.175, 0.020, 0.018)], 5)
    CORE, FAT = [(0, 0.020, 0.125), (0, 0.080, 0.125)], (0.090, 0.090)
    NECK, SOFT = (0, -0.010, 0.140), 0.030
    LEGS, SHINS = spread([0.034, 0.025, 0.018], 5), spread([0.048, 0.044, 0.034, 0.024, 0.017], 5)
    BEND, HOCK = (0, 5, 10), (0, 8, 15, 20)                          # hvilke av punktene som er ledd
    picture = staticmethod(lambda: iris((0.50, 0.03, 0.01), (0.98, 0.30, 0.03), 0.46, 0.85))

    def __init__(self):
        self.eye = Eye(self.solid, (0.084, -0.105, 0.262), 0.42, 0.12, 0.0365, 0.0375, 0.0135, 0.006)

    def solid(self, p):
        q = mirror(p)
        d = ball(q, (0, -0.095, 0.190), (0.140, 0.122, 0.082))
        d = join(d, ball(q, (0, 0.045, 0.130), (0.112, 0.130, 0.090)), 0.06)
        d = join(d, ball(q, (0, -0.115, 0.135), (0.098, 0.080, 0.062)), 0.03)       # strupen
        return join(d, ball(q, (0.084, -0.105, 0.262), (0.052, 0.050, 0.052)), 0.024)

    def pads(self, q, at, back):
        x, y = at
        d = np.full(len(q), 9, np.float32)
        for w in ((-0.75, -0.2, 0.35, 0.95) if not back else (-0.5, -0.05, 0.40, 0.9)):
            long = 0.050 if not back else 0.062
            d = np.minimum(d, ball(q, (x + long * sin(w), y - long * cos(w), 0.0125), (0.0155, 0.0155, 0.0120)))
        return d

    def foot(self, q, at, back):
        x, y = at
        d = ball(q, (x, y, 0.014), (0.021, 0.022, 0.013))
        for w in ((-0.75, -0.2, 0.35, 0.95) if not back else (-0.5, -0.05, 0.40, 0.9)):
            long = 0.050 if not back else 0.062
            d = join(d, tube(q, [(x, y, 0.012), (x + long * sin(w), y - long * cos(w), 0.010)], (0.0095, 0.0070)), 0.006)
        return join(d, self.pads(q, at, back), 0.004)

    def shape(self, p):
        q = mirror(p)
        d = socket(self.solid(p), q, self.eye, 0.004)
        d = join(d, tube(q, self.FRONT, spread([0.034, 0.025, 0.018], 5)), 0.022)
        d = join(d, self.foot(q, self.FRONT[-1][:2], False), 0.012)
        d = join(d, tube(q, self.BACK, spread([0.048, 0.044, 0.034, 0.024, 0.017], 5)), 0.016)
        d = join(d, self.foot(q, self.BACK[-1][:2], True), 0.012)
        d = cut(d, ball(q, (0.017, -0.2105, 0.2060), (0.0036, 0.0060, 0.0030)), 0.003)
        # Munnen er en myk fure rundt hele snuten.
        x, y, z = q.T
        d = d + 0.0032 * np.exp(-((z - self.lip(x)) / 0.0035) ** 2) * (y < -0.105) * (x < 0.128)
        return np.maximum(d, 0.001 - p[:, 2])

    @staticmethod
    def lip(x):
        return 0.1660 + 0.0040 * np.cos(x * 60) + 0.030 * smooth(0.075, 0.135, x)

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        rough = 0.012 * (noise(p, 40, 3) - 0.5)
        c = mix(vec(0.105, 0.330, 0.015), vec(0.330, 0.680, 0.030), smooth(-0.3, 0.8, n[:, 2] + 0.3 * (noise(p, 18, 2) - 0.5)))
        d, k = cells(p + 0.2, 0.044)
        top = smooth(0.15, 0.55, n[:, 2]) * (z > 0.10)
        c = mix(c, vec(0.72, 0.86, 0.12), 0.75 * top * smooth(0.0100, 0.0070, d * 0.044 - 0.004 * k) * (k > 0.35))
        c = c * (0.93 + 0.14 * noise(p, 120, 2))[:, None]
        belly = np.maximum(smooth(-0.05, -0.45, n[:, 2] + 4 * rough), smooth(0.003, -0.003, z - self.lip(x)) * (y < -0.08) * smooth(0.140, 0.120, x)) * (z > 0.03)
        limbs = np.minimum(tube(q, self.BACK, spread([0.048, 0.044, 0.034, 0.024, 0.017], 5)), tube(q, self.FRONT, spread([0.034, 0.025, 0.018], 5)))
        body = smooth(0.004, -0.004, self.solid(p) - limbs)
        c = mix(c, vec(0.95, 0.90, 0.66), belly * body)
        # Blå flanker med gule streker, bare der kroppen er gjemt bak beina.
        flank = body * smooth(0.45, 0.75, np.abs(n[:, 0])) * smooth(-0.045, -0.020, y) * smooth(0.155, 0.140, z + rough) * smooth(0.05, 0.07, z)
        c = mix(c, vec(0.030, 0.110, 0.640), flank)
        c = mix(c, vec(0.95, 0.80, 0.14), flank * smooth(0.45, 0.70, np.sin(y * 150 + 60 * rough)))
        limb = 1 - smooth(0.0, 0.014, limbs)
        c = mix(c, vec(0.040, 0.150, 0.620), 0.9 * limb * (1 - body) * smooth(-0.1, -0.5, n[:, 2]) * (z > 0.03))
        bars = smooth(0.55, 0.75, np.sin(f.along(q, self.BACK) * 1.75 + 0.6)) * (1 - body) * (x > 0.12) * (y > -0.06) * (z > 0.03)
        c = mix(c, vec(0.050, 0.200, 0.020), 0.7 * bars)
        feet = np.minimum(self.foot(q, self.FRONT[-1][:2], False), self.foot(q, self.BACK[-1][:2], True))
        orange = mix(vec(0.95, 0.24, 0.020), vec(1.0, 0.42, 0.06), smooth(0.2, 0.9, n[:, 2]))
        c = mix(c, orange, smooth(0.008, 0.002, feet) * smooth(0.036, 0.024, z))
        blush = np.hypot((x - 0.108) / 0.018, (z - 0.196) / 0.011)
        c = mix(c, vec(0.95, 0.45, 0.16), 0.55 * smooth(1.3, 0.5, blush) * (y < -0.13))
        c = rims(c, q, self.eye, ink=(0.020, 0.030, 0.008), light=(0.72, 0.86, 0.14))
        c = mix(c, vec(0.055, 0.050, 0.015), smooth(0.0021, 0.0008, np.abs(z - self.lip(x))) * (y < -0.105) * (x < 0.126) * body)
        c = mix(c, vec(0.03, 0.06, 0.01), smooth(0.003, 0.0, ball(q, (0.017, -0.2095, 0.2058), (0.0036, 0.0060, 0.0030))))
        return c * (0.50 + 0.50 * o)[:, None]


# --- Blekksprutunge ---

class Blekk:
    name, lid = 'blekk', (0.36, 0.045, 0.20)
    low, high, step, triangles = (-0.29, -0.31, -0.01), (0.29, 0.31, 0.43), 0.0042, 7000
    CORE, FAT = [(0, 0, 0.085), (0, 0, 0.100)], (0.070, 0.070)
    NECK, SOFT = (0, 0, 0.140), 0.030
    picture = staticmethod(lambda: iris((0.02, 0.18, 0.28), (0.12, 0.72, 0.72), 0.52, 1.18))

    def __init__(self):
        self.arms = []
        for i, w in enumerate((0.42, 1.10, 1.85, 2.62)):          # vinkelen ut fra nesa, speilet til åtte
            r = (0.232, 0.250, 0.240, 0.236)[i]
            u, v = vec(sin(w), -cos(w), 0), vec(cos(w), sin(w), 0)
            curl = (1, -1, 1, 1)[i]
            pts = [u * 0.050 + vec(0, 0, 0.115), u * 0.120 + vec(0, 0, 0.062), u * 0.185 + vec(0, 0, 0.026), u * r + vec(0, 0, 0.030) + v * 0.014 * curl,
                   u * (r + 0.016) + vec(0, 0, 0.068) + v * 0.030 * curl, u * (r - 0.014) + vec(0, 0, 0.092) + v * 0.040 * curl, u * (r - 0.040) + vec(0, 0, 0.074) + v * 0.038 * curl]
            self.arms.append((curve(pts, 5), spread([0.050, 0.038, 0.029, 0.023, 0.017, 0.012, 0.006], 5), u))
        self.eye = Eye(self.solid, (0.052, -0.02, 0.200), 0.48, 0.04, 0.0350, 0.0350, 0.0120, 0.005)

    def solid(self, p):
        q = mirror(p)
        d = ball(q, (0, -0.005, 0.190), (0.116, 0.104, 0.088))
        d = join(d, ball(q, (0, 0.036, 0.285), (0.112, 0.116, 0.104)), 0.05)       # kappen
        d = join(d, tube(q, [(0, 0.06, 0.36), (0, 0.105, 0.395)], (0.044, 0.016)), 0.045)
        return join(d, ball(q, (0.060, -0.055, 0.212), (0.048, 0.046, 0.046)), 0.022)

    def limbs(self, q):
        out = np.full(len(q), 9, np.float32)
        for pts, r, _ in self.arms:
            out = join(out, tube(q, pts, r), 0.014)
        return out

    def cups(self, q):
        d = np.full(len(q), 9, np.float32)
        for pts, r, u in self.arms:
            for i in range(13, 29, 2):
                a, b = vec(*pts[i]), vec(*pts[i + 1])
                along = (b - a) / np.linalg.norm(b - a)
                inner = -u if i > 21 else vec(0, 0, 1) * (-1 if i < 18 else 0) - u * 0.4   # undersiden, som snur når armen ruller seg opp
                inner = inner - along * (inner @ along)
                inner = np.cross(along, np.cross(vec(0, 0, 1), u)) if np.linalg.norm(inner) < 0.2 else inner / np.linalg.norm(inner)
                d = np.minimum(d, np.linalg.norm(q - (a + inner * r[i] * 0.95), axis=1) - 0.34 * r[i])
        return d

    def tube_(self, q):
        return tube(q, [(0.085, 0.06, 0.200), (0.128, 0.050, 0.196)], (0.022, 0.017))

    def shape(self, p):
        q = mirror(p)
        d = socket(self.solid(p), q, self.eye, 0.0045)
        d = join(d, self.limbs(q), 0.040)
        d = join(d, self.cups(q), 0.003)
        d = d - 0.0028 * smooth(0.32, 0.10, cells(p + 0.5, 0.034)[0]) * (p[:, 2] > 0.25) * (p[:, 1] > -0.05)      # små knuter på kappen
        return np.maximum(d, 0.001 - p[:, 2])

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        rough = 0.012 * (noise(p, 40, 3) - 0.5)
        c = mix(vec(0.36, 0.040, 0.230), vec(0.90, 0.165, 0.300), smooth(-0.4, 0.8, n[:, 2] + 0.4 * (noise(p, 14, 3) - 0.5)))
        c = mix(c, vec(0.98, 0.42, 0.30), 0.65 * smooth(0.30, 0.40, z + 2 * rough) * smooth(0.0, 0.8, n[:, 2]))
        # Lysende ringer i turkis.
        d, k = cells(p + 0.41, 0.064)
        d = d * 0.064 + 0.35 * rough
        r = 0.0105 + 0.007 * k
        body = smooth(0.012, 0.0, self.solid(p))
        away = np.linalg.norm(q - self.eye.at, axis=1) > 0.058
        ring = smooth(0.0046, 0.0026, np.abs(d - r)) * (away | (y > 0.02)) * (z > 0.15) * body
        c = mix(c, vec(0.20, 0.020, 0.190), 0.65 * smooth(r + 0.008, r + 0.002, d) * (away | (y > 0.02)) * (z > 0.15) * body)
        c = mix(c, vec(0.045, 0.78, 0.76), ring)
        for pts, rr, _ in self.arms:
            a = f.along(q, pts)
            near = smooth(0.008, 0.0, tube(q, pts, rr)) * (1 - body)
            c = mix(c, vec(0.045, 0.70, 0.72), 0.9 * near * smooth(0.80, 0.95, np.sin(a * 2 * pi / 4)) * smooth(0.0, 0.5, n[:, 2]) * (a > 7) * (a < 22))
            c = mix(c, vec(0.22, 0.025, 0.200), 0.7 * near * smooth(22, 29, a))
        cup = smooth(0.0035, 0.0005, self.cups(q))
        c = mix(c, vec(0.98, 0.56, 0.52), cup)
        cheek = np.hypot((x - 0.088) / 0.016, (z - 0.166) / 0.010)
        c = mix(c, vec(1.0, 0.42, 0.36), 0.7 * smooth(1.3, 0.5, cheek) * (y < -0.06))
        c = rims(c, q, self.eye, ink=(0.040, 0.008, 0.040), light=(0.98, 0.50, 0.42))
        c = mouth(c, q, 0.1600, 0.026, 0.012, -0.07, (0.10, 0.008, 0.045), 0.0032)
        return c * (0.50 + 0.50 * o)[:, None]


# --- Skjelettet ---

TAILS = 4


def pieces(pet):
    """Delene av dyret: navnet på knokkelen, og hvor langt et punkt er fra den. Leddene er (navn, start, slutt, forelder)."""
    bones = [('Rot', (0, 0, 0), (0, 0, 0.1), None), ('Kropp', (0, 0, pet.CORE[0][2]), (0, -0.05, pet.CORE[0][2]), 'Rot'),
             ('Bakkropp', (0, 0.02, pet.CORE[-1][2]), (0, 0.10, pet.CORE[-1][2]), 'Kropp'), ('Bryst', (0, 0, pet.CORE[0][2]), (0, -0.08, pet.CORE[0][2]), 'Kropp'),
             ('Hode', pet.NECK, (0, pet.NECK[1] - 0.05, pet.NECK[2] + 0.08), 'Bryst')]
    far = []                                                          # (avstanden, [(knokkel, fra, til)]) langs delen
    flip = lambda v, m: (float(v[0]) * m, float(v[1]), float(v[2]))

    def chain(names, points, ends, up, side, tip=None):
        for k, name in enumerate(names):
            a = points[ends[k]]
            b = points[ends[k + 1]] if k + 1 < len(ends) else (a[0], a[1] - 0.03, 0.005)
            bones.append((f'{name}.{side}', flip(a, 1 if side == 'L' else -1), flip(b, 1 if side == 'L' else -1), up))
            up = f'{name}.{side}'
        if tip:
            b = points[ends[-1]] if len(ends) > len(names) else (points[-1][0], points[-1][1] - 0.03, 0.005)
            bones.append((f'{tip}.{side}', flip(b, 1 if side == 'L' else -1), flip((b[0], b[1] - 0.02, b[2]), 1 if side == 'L' else -1), up))

    legs = [] if not hasattr(pet, 'FRONT') else [(('Overarm', 'Underarm', 'Pote'), pet.FRONT, pet.LEGS, getattr(pet, 'BEND', (0, 1, 2)), 'Bryst', 'TåF'), (('Lår', 'Legg', 'Bakfot'), pet.BACK, pet.SHINS, getattr(pet, 'HOCK', (0, 1, 2, 3)), 'Bakkropp', 'TåB')]
    for i, (points, r, _) in enumerate(getattr(pet, 'arms', [])):
        legs.append(((f'Arm{i}a', f'Arm{i}b', f'Arm{i}c', f'Arm{i}d'), points, r, (0, 8, 14, 20), 'Kropp', None))
    for names, points, r, ends, root, tip in legs:
        for side in 'LR':
            chain(names, points, ends, root, side, tip)
        far.append((lambda q, points=points, r=r: tube(q, points, r), names, points, ends))
    if hasattr(pet, 'EARS'):
        for m, side in ((1, 'L'), (-1, 'R')):
            bones.append((f'Øre.{side}', flip(pet.EARS[0], m), flip(pet.EARS[1], m), 'Hode'))
    if hasattr(pet, 'WING'):
        for m, side in ((1, 'L'), (-1, 'R')):
            bones.append((f'Vinge.{side}', flip(pet.WING, m), flip((0.20, 0.05, 0.32), m), 'Bryst'))
    if hasattr(pet, 'TRUNK'):
        for k, (a, b) in enumerate(((3, 10), (10, 18))):
            bones.append((f'Snute{k + 1}', pet.TRUNK[a], pet.TRUNK[b], 'Snute1' if k else 'Hode'))
    if hasattr(pet, 'TAIL'):
        n = len(pet.TAIL) - 1
        for k in range(TAILS):
            bones.append((f'Hale{k + 1}', pet.TAIL[n * k // TAILS], pet.TAIL[n * (k + 1) // TAILS], f'Hale{k}' if k else 'Bakkropp'))
    return bones, far


def weigh(pet, body, far):
    """Hvor mye hvert punkt følger hver knokkel: den delen det ligger nærmest, med myke overganger."""
    p = f.points_of(body.data)
    q = mirror(p)
    soft = getattr(pet, 'SOFT', 0.012)
    head = pet.solid(p)
    for name in ('ear', 'nose', 'horns'):
        if hasattr(pet, name):
            head = np.minimum(head, getattr(pet, name)(q))
    if isinstance(pet, Frosk):
        head = np.minimum(ball(q, (0, -0.095, 0.190), (0.140, 0.122, 0.082)), ball(q, (0.084, -0.105, 0.262), (0.052, 0.050, 0.052)))
    parts = [head, tube(q, pet.CORE, pet.FAT)] + [d(q) for d, *_ in far]
    tail, wing = len(parts), len(parts) + hasattr(pet, 'TAIL')
    if hasattr(pet, 'TAIL'):
        parts.append(tube(p, pet.TAIL, pet.THICK) + 0.05 * (p[:, 1] < pet.TAIL[0][1]))
    if hasattr(pet, 'WING'):
        parts.append(np.minimum(pet.wing(q), pet.bones(q)) + 0.05 * smooth(0.055, 0.040, q[:, 0]))
    d = np.stack(parts, 1)
    much = np.exp(-(d - d.min(1, keepdims=True)) / soft)
    much /= much.sum(1, keepdims=True)
    w = {}
    front = smooth(0.05, -0.05, p[:, 1])
    w['Bryst'], w['Bakkropp'] = much[:, 1] * front, much[:, 1] * (1 - front)
    top = much[:, 0]
    if hasattr(pet, 'EARS'):
        a, b = vec(*pet.EARS[0]), vec(*pet.EARS[1])
        ear = smooth(0.0, 0.35, (q - a) @ (b - a) / ((b - a) @ (b - a))) * smooth(0.012, 0.003, pet.ear(q)) * smooth(-0.004, 0.006, pet.solid(p))
        w['Øre.L'], w['Øre.R'] = top * ear * (p[:, 0] > 0), top * ear * (p[:, 0] <= 0)
        top = top * (1 - ear)
    if hasattr(pet, 'TRUNK'):
        a = f.along(q, pet.TRUNK)
        on = smooth(0.018, 0.0, tube(q, pet.TRUNK, pet.ROOT)) * smooth(-0.255, -0.290, p[:, 1])
        one, two = smooth(3, 8, a) * on, smooth(8.5, 12.5, a) * on
        w['Snute1'], w['Snute2'] = top * one * (1 - two), top * one * two
        top = top * (1 - one)
    w['Hode'] = top
    for i, (_, names, points, ends) in enumerate(far):
        a = f.along(q, points)
        left = much[:, 2 + i]
        for k, name in enumerate(names):
            room = lambda n: 0.22 * (ends[min(n + 1, len(ends) - 1)] - ends[n - 1]) / 2 + 0.05
            lo = smooth(ends[k] - room(k), ends[k] + room(k), a) if k else 1
            hi = smooth(ends[k + 1] - room(k + 1), ends[k + 1] + room(k + 1), a) if k + 1 < len(names) else 0
            for m, side in ((1, 'L'), (-1, 'R')):
                w[f'{name}.{side}'] = left * lo * (1 - hi) * (p[:, 0] * m > 0)
    if hasattr(pet, 'TAIL'):
        a = f.along(p, pet.TAIL) / (len(pet.TAIL) - 1) * TAILS
        for k in range(TAILS):
            lo = smooth(k - 0.35, k + 0.35, a) if k else 1
            hi = smooth(k + 0.65, k + 1.35, a) if k < TAILS - 1 else 0
            w[f'Hale{k + 1}'] = much[:, tail] * lo * (1 - hi)
    if hasattr(pet, 'WING'):
        for m, side in ((1, 'L'), (-1, 'R')):
            w[f'Vinge.{side}'] = much[:, wing] * (p[:, 0] * m > 0)
    return even(body.data, w)


def even(mesh, w, rounds=5):
    """Lar hvert punkt følge naboene litt, så beina glir over i kroppen uten knekk."""
    ends = np.empty(len(mesh.edges) * 2, np.int32)
    mesh.edges.foreach_get('vertices', ends)
    a, b = ends.reshape(-1, 2).T
    count = np.maximum(np.bincount(ends, minlength=len(mesh.vertices)), 1)[:, None]
    names = list(w)
    table = np.column_stack([w[k] for k in names]).astype(np.float64)
    for _ in range(rounds):
        near = np.zeros_like(table)
        np.add.at(near, a, table[b])
        np.add.at(near, b, table[a])
        table = 0.5 * table + 0.5 * near / count
    # Skjermkortet tåler fire knokler per punkt.
    least = np.sort(table, 1)[:, -4][:, None]
    table = np.where(table >= least, table, 0)
    table /= np.maximum(table.sum(1, keepdims=True), 1e-9)
    return {k: table[:, i].astype(np.float32) for i, k in enumerate(names)}


ALL = [Panda, Katt, Jaguar, Tapir, Oegle, Frosk, Blekk]


def build(kind, folder, size=1024):
    s.clean()
    pet = kind()
    bones, far = pieces(pet)
    rig = s.rig_of(bones)
    points, faces = f.surface(pet.shape, pet.low, pet.high, pet.step)
    body = f.make_mesh('Kropp', points, faces, pet.triangles, 46)
    image = f.paint(body, size, pet.shape, pet.colour)
    body.data.materials.append(f.material(f'{pet.name} pels', image=f.picture(f'{pet.name} pels', np.clip(image, 0, 1) ** (1 / 2.2)), rough=0.5))
    thick = np.full(len(body.data.vertices), 0.8, np.float32)
    body.data.attributes.new('_STREK', 'FLOAT', 'POINT').data.foreach_set('value', thick)
    f.bind(body, rig, weigh(pet, body, far))
    points, faces, spots = pet.eye.mesh()
    mesh = bpy.data.meshes.new('Hodet øyne')
    mesh.from_pydata(points.tolist(), [], [list(map(int, q)) for q in faces])
    corner = np.array([l.vertex_index for l in mesh.loops])
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', spots[corner].ravel())
    mesh.shade_smooth()
    look = bpy.data.objects.new('Hodet øyne', mesh)
    bpy.context.scene.collection.objects.link(look)
    mesh.materials.append(f.material('Øye', image=f.picture('Øye', pet.picture() ** (1 / 2.2)), rough=0.3))
    f.bind(look, rig, {'Hode': np.ones(len(points))})
    for o in bpy.context.scene.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(folder, f'{pet.name}.glb'), export_format='GLB', use_selection=True, export_apply=True, export_animations=False,
                              export_yup=True, export_attributes=True, export_image_format='WEBP', export_image_quality=88)
    print(pet.name, len(body.data.polygons), 'trekanter', flush=True)


if __name__ == '__main__':
    out = os.path.abspath(sys.argv[1])
    os.makedirs(out, exist_ok=True)
    for kind in ALL:
        if len(sys.argv) < 3 or kind.name in sys.argv[2:]:
            build(kind, out)
