"""Øgla, frosken og blekkspruten når de vokser til: drager, giftfrosker og krakener. Samme måte som lag_rovdyr.py.

Kjør: python lag_rovdyr2.py <mappe> [navn ...]
"""
import os
import sys
from math import cos, pi, sin

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import lag_dyr as d_
import lag_rovdyr as r_
from form import ball, cut, join, mix, noise, smooth, tube, vec
from lag_dyr import cells, curve, mirror, spread
from lag_rovdyr import Flekket, Jeger, Sabeltann, Villkatt


class Drage:
    """Flygeøgla: hodet og kroppen til et rovdyr, men med skjell, horn, vinger og pigger. Mørkere og rødere for hvert trinn."""
    IRIS = ((0.55, 0.16, 0.010), (1.0, 0.60, 0.05), (1.0, 0.90, 0.40))
    picture = Flekket.picture
    lobe = (0.20, 0.050, 0.020)
    W, ROOT = 1.0, (0.034, 0.010, 0.050)                                # hvor store vingene er, og hvor de sitter fra midten av brystet
    horn, thorns, long, barb = 0.05, 8, 0.03, 0.03

    def __init__(self):
        super().__init__()
        o = d_.Oegle()
        self.ribs, self.skin = o.ribs, o.skin
        self.WING = tuple(vec(*self.CHEST) + vec(*self.ROOT))
        self.tips = np.array([rib[-1] for rib in self.ribs])

    def there(self, q):
        """Stedet i målene til den lille øgla, der vingen er laget."""
        return ((q - vec(*self.WING)) / self.W + vec(0.044, 0.0, 0.188)).astype(np.float32)

    def back(self, v):
        return (vec(*v) - vec(0.044, 0.0, 0.188)) * self.W + vec(*self.WING)

    def wing(self, q):
        return self.W * d_.Oegle.wing(self, self.there(q))

    def bones(self, q):
        return self.W * d_.Oegle.bones(self, self.there(q))

    def upper(self, l):
        """Lengre snute med nesebor på toppen, og et tungt panser over øynene."""
        M = self.M
        d = super().upper(l)
        d = join(d, ball(l, (0.0135, -0.096 - M, 0.000), (0.0100, 0.0150, 0.0095)), 0.008)
        return cut(d, ball(l, (0.0150, -0.109 - M, 0.003), (0.0042, 0.0060, 0.0036)), 0.002)

    def nose(self, q):
        return np.full(len(q), 0.05, np.float32)

    def muzzle(self, l):
        return np.full(len(l), 9, np.float32)

    def body(self, p):
        q = mirror(p)
        return join(super().body(p), join(self.wing(q), self.bones(q), 0.007), 0.012)

    def spikes(self):
        out, M, S, H = super().spikes(), self.M, self.S, self.HEAD
        def add(bone, a, b, bow, r, claw=0):
            for m in (1, -1) if abs(a[0]) > 0.002 else (1,):
                flip = vec(m, 1, 1)
                out.append((bone, vec(*a) * flip, vec(*b) * flip, vec(*bow) * flip, r, claw))
        L = self.horn
        a = H + S * vec(0.040, 0.030, 0.046)                            # de store hornene, bakover og opp
        add('Hode', a, a + vec(0.32 * L, 1.0 * L, 0.42 * L), vec(0.14 * L, 0.06 * L, -0.20 * L), 0.008 + 0.09 * L)
        a = H + S * vec(0.060, 0.030, -0.020)                           # de små på kinnet
        add('Hode', a, a + vec(0.26 * L, 0.55 * L, -0.02 * L), vec(0.05 * L, 0, 0), 0.006 + 0.05 * L)
        if self.scars > 1:
            a = H + S * vec(0.056, 0.024, 0.012)
            add('Hode', a, a + vec(0.36 * L, 0.70 * L, 0.16 * L), vec(0.08 * L, 0, -0.06 * L), 0.006 + 0.06 * L)
            a = H + S * vec(0, -0.088 - M, 0.004)                       # nesehornet
            add('Hode', a, a + vec(0, -0.10 * L, 0.26 * L), vec(0, 0.05 * L, 0), 0.006 + 0.04 * L)
            a = H + S * self.opened((0, -0.094 - M, -0.076))
            add('Kjeve', a, a + vec(0, -0.05 * L, -0.22 * L), vec(0, -0.03 * L, 0), 0.005 + 0.03 * L)
        n = self.thorns
        for k in range(n):
            t = k / (n - 1)
            y = H[1] + 0.065 * S + (self.HIPS[1] + 0.045 - H[1] - 0.065 * S) * t
            z = np.interp(y, [H[1] + 0.04 * S, 0.5 * (H[1] + self.CHEST[1]), self.CHEST[1], self.WAIST[1], self.HIPS[1]],
                          [H[2] + 0.040 * S, 0.5 * (H[2] + self.CHEST[2]) + 0.062, self.CHEST[2] + 0.88 * self.THICKS[0], self.WAIST[2] + 0.94 * self.THICKS[1], self.HIPS[2] + 0.96 * self.THICKS[2]])
            high = self.long * (0.55 + 0.45 * sin(pi * min(1, 0.2 + 0.8 * t)))
            add('Bryst' if y < 0.02 else 'Bakkropp', (0, y, z - 0.012), (0, y + 0.75 * high, z - 0.012 + high), (0, -0.12 * high, 0.08 * high), 0.007 + 0.14 * high)
        T, N = self.TAIL, len(self.TAIL) - 1
        for k in range(5):                                              # pigger langs halen
            i = int(N * (0.12 + 0.15 * k))
            a = vec(*T[i]) + vec(0, 0, self.THICK[i] * 0.7)
            high = self.long * (0.75 - 0.10 * k)
            add(f'Hale{min(4, 1 + 4 * i // N)}', a, a + vec(0, 0.8 * high, 0.75 * high), (0, -0.1 * high, 0.05 * high), 0.006 + 0.12 * high)
        tip, way = vec(*T[-1]), vec(*T[-1]) - vec(*T[-4])
        way /= np.linalg.norm(way)
        B = self.barb
        if B:
            add('Hale4', tip - way * 0.012, tip + way * 1.3 * B, (0, 0, 0), 0.006 + 0.10 * B)
            a = tip - way * 0.010 + vec(0.0025, 0, 0)
            add('Hale4', a, a + way * 0.35 * B + vec(0.80 * B, 0, 0), vec(0, 0, 0), 0.005 + 0.08 * B)
        for k, tip in enumerate(self.tips[:3]):                         # klo ytterst på hvert vingebein
            a = self.back(tip)
            way = a - self.back(self.ribs[k][-3])
            way /= np.linalg.norm(way)
            for m, side in ((1, 'L'), (-1, 'R')):
                out.append((f'Vinge.{side}', (a - 0.010 * way) * vec(m, 1, 1), (a + (0.012 + 0.018 * self.W) * way) * vec(m, 1, 1), vec(0, 0, 0), 0.0046 * self.W, 1))
        return out

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        l = self.local(q)
        lx, ly, lz = l.T
        night = self.night
        one = np.ones((1, 3), np.float32)
        blend = lambda a, b: mix(one * vec(*a), vec(*b), np.array([night], np.float32))[0]
        rough = 0.012 * (noise(p, 46, 3) - 0.5)
        low, high = blend((0.010, 0.170, 0.190), (0.016, 0.022, 0.034)), blend((0.030, 0.460, 0.390), (0.050, 0.090, 0.110))
        gold, ember, ink = blend((0.90, 0.72, 0.34), (0.70, 0.30, 0.10)), blend((0.92, 0.26, 0.035), (0.85, 0.075, 0.020)), vec(0.010, 0.012, 0.018)
        head = smooth(0.012, -0.004, np.minimum(self.solid(p), self.ear(q))) * (ly < 0.075) * (lz > -0.125)
        tail = smooth(0.014, 0.002, tube(p, self.TAIL, self.THICK)) * (y > self.HIPS[1] + 0.055)
        wing = np.minimum(self.wing(q), self.bones(q))
        flap = smooth(0.005, 0.0005, wing) * smooth(self.WING[0] + 0.012, self.WING[0] + 0.040, x) * (z > self.CHEST[2] - 0.05)
        trunk = (1 - head) * (1 - tail) * (1 - flap)
        c = mix(low, high, smooth(-0.3, 0.8, n[:, 2] + 0.4 * (noise(p, 22, 2) - 0.5)))
        # Skjell, større over skuldrene enn på hodet og beina.
        d, k = cells(p, 0.022)
        e, j = cells(p + 0.3, 0.013)
        big = np.clip(trunk * smooth(0.11, 0.16, z), 0, 1)
        d, k = d * big + e * (1 - big), k * big + j * (1 - big)
        c = c * (0.66 + 0.52 * smooth(0.58, 0.12, d) + 0.16 * (k - 0.5))[:, None]
        c = mix(c, ember, 0.8 * night * smooth(0.62, 0.74, noise(p + 3, (20, 14, 20), 2)) * smooth(0.30, 0.55, d) * trunk)      # glør i sprekkene
        band = smooth(0.35, 0.65, np.sin(y * 46 + 1.2 * np.sin(x * 40)) * 0.5 + 0.5) * smooth(0.0, 0.5, n[:, 2])
        c = mix(c, ink, 0.70 * band * trunk * smooth(self.CHEST[1] - 0.05, self.CHEST[1], y))
        # Buken og halsen har brede plater på tvers.
        belly = np.maximum(smooth(-0.15, -0.60, n[:, 2] + 5 * rough) * (z > 0.10), smooth(-0.35, -0.75, n[:, 1] + 5 * rough) * smooth(0.055, 0.035, x) * (z > 0.13) * smooth(self.CHEST[2] + 0.10, self.CHEST[2] + 0.05, z))
        plate = 1 - 0.45 * smooth(0.75, 0.98, np.abs(np.sin((z - 0.7 * y) * pi / 0.020)))
        c = mix(c, gold * plate[:, None], trunk * belly)
        c = mix(c, ember, 0.95 * tail * smooth(0.25, 0.55, np.sin(f.along(p, self.TAIL) * 2 * pi / 4.0 + 20 * rough)) * smooth(-0.2, 0.3, n[:, 2]))
        # Vingene: glødende hud med mørke årer og svarte bein.
        far = np.linalg.norm((q - vec(*self.WING)) / self.W, axis=1)
        fire = mix(blend((0.96, 0.50, 0.05), (0.80, 0.12, 0.02)), blend((0.88, 0.13, 0.03), (0.32, 0.020, 0.020)), smooth(0.08, 0.27, far))
        fire = fire * (0.72 + 0.50 * noise(p, (90, 26, 90), 2))[:, None]
        vein, _ = cells(self.there(q) * vec(1, 0.4, 1) + 0.1, 0.052)
        fire = mix(fire, blend((0.30, 0.030, 0.030), (0.06, 0.006, 0.010)), 0.65 * smooth(0.46, 0.60, vein))
        fire = mix(fire, blend((0.98, 0.72, 0.18), (0.95, 0.30, 0.04)), 0.75 * smooth(0.330, 0.352, far + rough))
        fire = mix(fire, blend((0.06, 0.10, 0.12), (0.016, 0.014, 0.018)), 0.95 * smooth(0.0045, 0.0005, self.bones(q)))
        c = mix(c, fire, flap)
        # Ansiktet: glødende striper bak øyet og svart panser over nesa.
        v = np.column_stack([lx, np.zeros_like(lx), lz])
        for i in range(3):
            c = mix(c, ember, 0.95 * head * (n[:, 1] < 0.45) * smooth(0.0014, -0.0014, tube(v, [(0.052, 0, 0.000 - 0.018 * i), (0.092, 0, 0.010 - 0.024 * i)], (0.0050, 0.0012)) + 0.4 * rough))
        c = mix(c, ink, 0.75 * head * smooth(0.020, 0.008, lx) * (n[:, 2] > 0.2) * (lz > -0.01))
        c = mix(c, ink, head * smooth(0.0030, 0.0, ball(l, (0.0150, -0.108 - self.M, 0.003), (0.0042, 0.0060, 0.0036))))
        return self.finish(p, n, o, c, head, trunk, ember, gold)


class Drake(Drage, Villkatt):
    """Trinn 2: en ung drage, med de første hornene og vinger som bærer."""
    name = 'oegle-trinn2'
    low, high, step, triangles = (-0.40, -0.46, -0.01), (0.40, 0.56, 0.66), 0.0044, 9000
    HEAD, S, M = vec(0, -0.225, 0.346), 0.94, 0.030
    THICKS = (0.070, 0.056, 0.062)
    PAW = 1.0
    TAIL = curve([(0, 0.170, 0.252), (0, 0.245, 0.232), (0, 0.325, 0.220), (0.004, 0.400, 0.245), (0.016, 0.460, 0.300), (0.030, 0.505, 0.360)])
    THICK = spread([0.036, 0.030, 0.025, 0.020, 0.015, 0.008])
    eyes = dict(start=(0.0370, -0.03, 0.010), out=0.50, up=0.02, wide=0.0205, tall=0.0165, deep=0.0055, slant=0.28)
    pupil, slit, lugs = 0.66, 0.34, 0.72
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.45, 0.05, 0.0, 0.0, 0, 0.018, 0.014, 0.0, 0
    night, sock, W, horn, thorns, long, barb = 0.0, 0, 0.95, 0.050, 9, 0.026, 0.024


class Wyvern(Drage, Jeger):
    """Trinn 3: slank og rask, med hodet lavt og vinger som et seil."""
    name = 'oegle-trinn3'
    low, high, step, triangles = (-0.52, -0.62, -0.01), (0.52, 0.74, 0.74), 0.0050, 10500
    HEAD, S, M = vec(0, -0.315, 0.340), 0.96, 0.046
    TAIL = curve([(0, 0.215, 0.285), (0, 0.300, 0.248), (0, 0.395, 0.210), (0.004, 0.490, 0.210), (0.016, 0.580, 0.258), (0.034, 0.650, 0.318)])
    THICK = spread([0.042, 0.034, 0.028, 0.022, 0.016, 0.008])
    PAW, lugs, square, pupil, slit = 1.12, 0.62, 1.00, 0.64, 0.24
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.9, 0.05, 0.0, 1.0, 0, 0.026, 0.024, 0.4, 1
    night, sock, W, horn, thorns, long, barb = 0.45, 0, 1.40, 0.100, 11, 0.042, 0.044


class Storm(Drage, Sabeltann):
    """Trinn 4: dragen. Svart med glør i sprekkene, krone av horn og vinger som dekker himmelen."""
    name = 'oegle-trinn4'
    low, high, step, triangles = (-0.66, -0.68, -0.01), (0.66, 0.80, 0.84), 0.0058, 12500
    HEAD, S, M = vec(0, -0.350, 0.330), 1.08, 0.052
    TAIL = curve([(0, 0.230, 0.280), (0, 0.320, 0.240), (0, 0.420, 0.196), (0.004, 0.525, 0.196), (0.016, 0.620, 0.250), (0.034, 0.700, 0.320)])
    THICK = spread([0.050, 0.041, 0.033, 0.026, 0.018, 0.008])
    PAW, lugs, square, pupil, slit = 1.30, 0.56, 1.10, 0.62, 0.18
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 1.0, 0.05, 0.0, 1.2, 0, 0.036, 0.034, 0.85, 2
    night, sock, W, horn, thorns, long, barb = 0.92, 0, 1.85, 0.150, 13, 0.062, 0.070


def out_to(solid, start, way, far=0.4):
    """Der en strek fra start og i retningen way kommer ut av formen."""
    way = way / np.linalg.norm(way)
    t = np.linspace(0, far, 1600, dtype=np.float32)
    return vec(*start) + way * t[np.argmax(solid((vec(*start) + t[:, None] * way).astype(np.float32)) > 0)]


def tilt(eye, slant):
    """Vrir øyet så den indre kroken er nede."""
    side, over = eye.side, eye.over
    eye.side, eye.over = cos(slant) * side + sin(slant) * over, cos(slant) * over - sin(slant) * side


class Blott:
    """Felles for dem uten kjeve som åpner seg: gapet står litt åpent hele tiden, med tenner oppe og nede, og bryn over smale øyne."""
    slant, slit, pupil, scars = 0.40, 0.4, 0.60, 0
    picture = Flekket.picture

    def slot(self, q):
        """Hullet i gapet."""
        x, y, z = q.T
        away = np.abs(z - self.lip(x)) / self.gape
        return np.where((y < self.front) & (x < self.wide), np.maximum((np.sqrt(away ** 2 + np.maximum(0, x / self.wide) ** 6) - 1) * self.gape, -(self.whole(q) + 0.040)), 0.05)

    def solid(self, p):
        q = mirror(p)
        return cut(self.whole(q), self.slot(q), 0.004) if getattr(self, 'ready', False) else self.whole(q)

    def add(self, out, bone, a, b, bow, r, claw=0):
        for m in (1, -1) if abs(a[0]) > 0.002 else (1,):
            flip = vec(m, 1, 1)
            name = bone if not bone.endswith('.') else bone + ('L' if m > 0 else 'R')
            out.append((name, vec(*a) * flip, vec(*b) * flip, vec(*bow) * flip, r, claw))

    def teeth(self, out, n, long, core):
        """En rad oppe og en nede, lengst ute ved hoggtennene."""
        for k in range(n):
            w = (0.06 + 0.90 * k / (n - 1)) * self.reach
            way = vec(sin(w), -cos(w), 0)
            x = core[2] * sin(w)
            for up in (1, -1):
                x = float(out_to(self.whole, (0, core[0], self.lip(np.array([x]))[0]), way)[0])
                z = float(self.lip(np.array([x]))[0]) + up * self.gape * 0.85 * max(0.15, 1 - (x / self.wide) ** 6) ** 0.5
                at = out_to(self.whole, (0, core[0], z), way) - way * 0.012
                big = long * (1.0 if k in (1, 2) and up > 0 else 0.62 if k in (2, 3) else 0.42)
                self.add(out, 'Hode', at + vec(0, 0, 0.004 * up), at + vec(0, 0, -up * big) + way * 0.10 * big, way * 0.10 * big, 0.0035 + 0.11 * big)


class Giftig(Blott, d_.Frosk):
    """Trefrosken: samme sats i beina, men med gap fullt av tenner, horn over øynene og gift i huden."""
    IRIS = ((0.50, 0.03, 0.01), (0.98, 0.34, 0.03), (1.0, 0.70, 0.20))
    gape, front, wide, reach = 0.010, -0.100, 0.120, 1.15
    low, high, step, triangles = (-0.27, -0.30, -0.01), (0.27, 0.27, 0.42), 0.0040, 7500

    def __init__(self):
        self.eye = d_.Eye(self.whole, (0.080, -0.105, 0.262), 0.50, 0.04, *self.looks, 0.006)
        tilt(self.eye, self.slant)
        self.ready = True

    def whole(self, p):
        q = mirror(p)
        h = self.heavy
        d = ball(q, (0, -0.095, 0.185), (0.140 + 0.006 * h, 0.124, 0.080))
        d = join(d, ball(q, (0, 0.045, 0.130), (0.112 + 0.012 * h, 0.130, 0.090 + 0.016 * h)), 0.06)
        d = join(d, ball(q, (0, -0.115, 0.132), (0.102, 0.086, 0.062)), 0.03)
        d = join(d, ball(q, (0.082, -0.100, 0.255), (0.050, 0.050, 0.046)), 0.024)
        # Brynet går skrått over øyet, så blikket blir ondt.
        d = join(d, tube(q, [(0.030, -0.150, 0.243), (0.072, -0.146, 0.281), (0.118, -0.105, 0.300)], (0.014 + 0.003 * h, 0.017 + 0.003 * h, 0.010)), 0.010)
        d = join(d, ball(q, (0.070, 0.020, 0.200), (0.034, 0.070, 0.026 + 0.012 * h)), 0.03)       # skuldrene
        return d - (0.0035 * h) * smooth(0.40, 0.12, cells(p + 0.5, 0.030)[0]) * (q[:, 1] > -0.10)   # vorter

    def shape(self, p):
        q = mirror(p)
        h = self.heavy
        d = self.solid(p)
        e, v = self.eye, q - self.eye.at
        a, b, c = v @ e.side / (1.10 * e.wide), v @ e.over / (1.20 * e.tall), (v @ e.way - 0.30 * e.wide) / (0.8 * e.wide)
        k = np.sqrt(a * a + b * b + c * c)
        d = cut(d, np.where(k < 4, (k - 1) * e.tall, 9), 0.003)
        d = join(d, tube(q, self.FRONT, spread([0.034 + 0.008 * h, 0.025 + 0.006 * h, 0.018 + 0.003 * h], 5)), 0.022)
        d = join(d, self.foot(q, self.FRONT[-1][:2], False), 0.012)
        d = join(d, tube(q, self.BACK, spread([0.048 + 0.008 * h, 0.044 + 0.008 * h, 0.034 + 0.004 * h, 0.024, 0.017], 5)), 0.016)
        d = join(d, self.foot(q, self.BACK[-1][:2], True), 0.012)
        return np.maximum(d, 0.001 - p[:, 2])

    def spikes(self):
        out = []
        self.teeth(out, 9, self.fangs, (-0.085, 0, 0.13))
        L = self.horn
        if L:
            for x, y, big in ((0.100, -0.118, 1.0), (0.072, -0.100, 0.62)):
                a = out_to(self.whole, (x, y, 0.255), vec(0.25, 0.1, 1)) - vec(0, 0, 0.010)
                self.add(out, 'Hode', a, a + vec(0.30, 0.55, 0.85) * L * big, vec(0.12, -0.05, -0.10) * L * big, 0.006 + 0.13 * L * big)
        for row, (x, n) in enumerate(((0.0, self.thorns), (0.052, self.thorns - 1))):
            for k in range(n):
                y = -0.030 + 0.150 * (k + 0.5 * row) / max(1, self.thorns - 1)
                a = out_to(self.whole, (x, y, 0.13), vec(0.35 * (x > 0), 0, 1)) - vec(0, 0, 0.008)
                high = self.long * (1 - 0.35 * row) * (0.6 + 0.4 * sin(pi * min(1, 0.2 + k / max(1, n))))
                self.add(out, 'Bryst' if y < 0.03 else 'Bakkropp', a, a + vec(0.4 * (x > 0), 0.55, 0.85) * high, vec(0, -0.10, 0.05) * high, 0.006 + 0.13 * high)
        C = self.claws
        for at, back, bone in ((self.FRONT[-1], False, 'Pote.'), (self.BACK[-1], True, 'Bakfot.')):
            for w in ((-0.75, -0.2, 0.35, 0.95) if not back else (-0.5, -0.05, 0.40, 0.9)):
                long = 0.050 if not back else 0.062
                way = vec(sin(w), -cos(w), 0)
                a = vec(at[0], at[1], 0.015) + way * (long + 0.006)
                self.add(out, bone, a, a + way * (0.008 + C) + vec(0, 0, -0.012), vec(0, 0, 0.25 * C), 0.0045 + 0.12 * C, 1)
        return out

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        night, ink = self.night, vec(0.012, 0.014, 0.012)
        rough = 0.012 * (noise(p, 40, 3) - 0.5)
        skin, hot, belly = self.skin_, self.hot, self.belly
        c = mix(vec(*skin) * 0.55, vec(*skin) * 1.35, smooth(-0.3, 0.8, n[:, 2] + 0.3 * (noise(p, 18, 2) - 0.5)))
        limbs = np.minimum(tube(q, self.BACK, spread([0.056, 0.052, 0.038, 0.024, 0.017], 5)), tube(q, self.FRONT, spread([0.042, 0.031, 0.021], 5)))
        body = smooth(0.004, -0.004, self.whole(q) - limbs)
        # Giftige bånd som renner nedover ryggen og beina.
        wave = np.sin((x + 1.6 * rough) * 62 + 2.2 * np.sin(y * 24) + 1.6 * np.sin(z * 30))
        band = smooth(0.35, 0.60, wave) * smooth(0.0, 0.35, n[:, 2] + 0.35)
        edge = smooth(0.10, 0.30, wave) * (1 - band) * smooth(0.0, 0.35, n[:, 2] + 0.35)
        c = mix(c, ink, (0.5 + 0.5 * night) * edge)
        c = mix(c, vec(*hot), band * (z > 0.03))
        d, k = cells(p + 0.5, 0.030)
        c = c * (0.76 + 0.38 * smooth(0.55, 0.12, d) + 0.10 * (k - 0.5))[:, None]
        under = np.maximum(smooth(-0.10, -0.50, n[:, 2] + 4 * rough), smooth(0.003, -0.003, z - self.lip(x) + 0.006) * (y < -0.09) * smooth(0.135, 0.115, x)) * (z > 0.03) * body
        plates = 1 - 0.35 * smooth(0.7, 0.98, np.abs(np.sin((z + 0.15 * y) * pi / 0.018)))
        c = mix(c, vec(*belly) * plates[:, None], under)
        feet = np.minimum(self.foot(q, self.FRONT[-1][:2], False), self.foot(q, self.BACK[-1][:2], True))
        c = mix(c, vec(*self.toe), smooth(0.008, 0.002, feet) * smooth(0.036, 0.024, z))
        # Gapet er mørkt innerst og rødt ut mot kanten.
        deep = -self.whole(q)
        maw = smooth(0.0035, 0.0005, self.slot(q)) * smooth(0.001, 0.005, deep)
        lips = smooth(0.0075, 0.0030, self.slot(q)) * (deep < 0.006) * body
        c = mix(c, ink, 0.92 * lips)
        c = mix(c, mix(vec(0.50, 0.060, 0.060), vec(0.060, 0.006, 0.010), smooth(0.006, 0.030, deep)), maw)
        e = self.eye.far(q)
        c = mix(c, vec(*hot), 0.9 * smooth(1.75, 1.45, e) * smooth(-0.2, 0.2, self.eye.height(q) - 0.3) * 0.6)
        c = mix(c, ink, smooth(1.42, 1.18, e))
        return c * (0.44 + 0.56 * o)[:, None]


class Snapper(Giftig):
    """Trinn 2: glupsk, med de første tennene."""
    name = 'frosk-trinn2'
    heavy, looks, slant, slit, pupil = 0.35, (0.0330, 0.0270, 0.0110), 0.24, 0.80, 0.52
    gape, fangs, horn, thorns, long, claws = 0.0075, 0.020, 0.0, 4, 0.014, 0.004
    night, skin_, hot, belly, toe = 0.2, (0.105, 0.360, 0.020), (0.80, 0.86, 0.08), (0.86, 0.80, 0.50), (0.95, 0.30, 0.03)


class Hornet(Giftig):
    """Trinn 3: hornfrosken. Mørk, med gule bånd som sier at den er giftig."""
    name = 'frosk-trinn3'
    heavy, looks, slant, slit, pupil = 0.8, (0.0300, 0.0175, 0.0090), 0.42, 0.55, 0.52
    gape, fangs, horn, thorns, long, claws = 0.0105, 0.036, 0.058, 6, 0.030, 0.012
    night, skin_, hot, belly, toe = 0.6, (0.030, 0.095, 0.030), (0.92, 0.70, 0.03), (0.60, 0.54, 0.30), (0.88, 0.22, 0.02)


class Pestgap(Giftig):
    """Trinn 4: svart og rød, med et gap som sluker alt."""
    name = 'frosk-trinn4'
    heavy, looks, slant, slit, pupil = 1.25, (0.0300, 0.0155, 0.0085), 0.50, 0.32, 0.52
    gape, fangs, horn, thorns, long, claws = 0.0150, 0.056, 0.100, 7, 0.052, 0.022
    night, skin_, hot, belly, toe = 1.0, (0.022, 0.024, 0.030), (0.90, 0.070, 0.015), (0.34, 0.24, 0.17), (0.62, 0.050, 0.015)
    IRIS = ((0.60, 0.30, 0.01), (1.0, 0.80, 0.06), (1.0, 0.96, 0.50))


class Dypet(Blott, d_.Blekk):
    """Blekkspruten: pigger på kappen og armene, et gap mellom armene og ringer som lyser i mørket."""
    IRIS = ((0.02, 0.22, 0.30), (0.12, 0.86, 0.80), (0.75, 1.0, 0.90))
    gape, front, wide, reach = 0.012, -0.060, 0.062, 0.62
    low, high, step, triangles = (-0.31, -0.33, -0.01), (0.31, 0.33, 0.50), 0.0044, 9000

    def __init__(self):
        d_.Blekk.__init__(self)
        self.eye = d_.Eye(self.whole, (0.050, -0.02, 0.208), 0.56, 0.02, *self.looks, 0.005)
        tilt(self.eye, self.slant)
        self.ready = True

    @staticmethod
    def lip(x):
        return 0.1560 - 0.9 * np.maximum(0, x - 0.018)

    def whole(self, p):
        q = mirror(p)
        h = self.heavy
        d = ball(q, (0, -0.005, 0.185), (0.116, 0.106, 0.090))
        d = join(d, ball(q, (0, 0.040, 0.285), (0.106 + 0.010 * h, 0.120, 0.104)), 0.05)
        d = join(d, tube(q, [(0, 0.06, 0.35), (0, 0.110 + 0.02 * h, 0.395 + 0.030 * h)], (0.052, 0.012)), 0.045)        # kappen er spiss
        d = join(d, ball(q, (0.060, -0.055, 0.212), (0.048, 0.046, 0.044)), 0.022)
        d = join(d, tube(q, [(0.012, -0.108, 0.208), (0.058, -0.104, 0.240), (0.110, -0.050, 0.262)], (0.013 + 0.003 * h, 0.018 + 0.003 * h, 0.010)), 0.010)
        d = join(d, ball(q, (0, -0.075, 0.148), (0.066, 0.050, 0.042)), 0.02)                                             # munnen
        return d - 0.0040 * h * smooth(0.36, 0.10, cells(p + 0.5, 0.034)[0]) * (q[:, 2] > 0.23) * (q[:, 1] > -0.05)

    def shape(self, p):
        q = mirror(p)
        d = join(self.whole(q), self.limbs(q), 0.034)
        d = cut(d, self.slot(q), 0.004)
        e, v = self.eye, q - self.eye.at
        a, b, c = v @ e.side / (1.10 * e.wide), v @ e.over / (1.20 * e.tall), (v @ e.way - 0.30 * e.wide) / (0.8 * e.wide)
        k = np.sqrt(a * a + b * b + c * c)
        d = cut(d, np.where(k < 4, (k - 1) * e.tall, 9), 0.003)
        return np.maximum(join(d, self.cups(q), 0.003), 0.001 - p[:, 2])

    def spikes(self):
        out = []
        self.teeth(out, 6, self.fangs, (-0.040, 0, 0.05))
        L = self.horn
        if L:                                                           # en krone av horn over brynene og langs kappen
            for x, y, z, big in ((0.088, -0.060, 0.25, 1.0), (0.052, -0.085, 0.24, 0.55)):
                a = out_to(self.whole, (0.5 * x, 0, z - 0.03), vec(x, y, 0.09)) * 1.0
                way = vec(0.55, 0.30, 0.80)
                self.add(out, 'Hode', a - way * 0.008, a + way * L * big, vec(0.14, -0.10, -0.06) * L * big, 0.006 + 0.13 * L * big)
        for row, (x, n) in enumerate(((0.0, self.thorns), (0.6, self.thorns - 1))):
            for k in range(n):
                w = 0.10 + 1.65 * (k + 0.5 * row) / max(1, self.thorns - 1)  # fra pannen og bakover over kappen
                way = vec(x * 0.9, -cos(w), sin(w) * 0.95)
                way /= np.linalg.norm(way)
                if way[1] < -0.72:
                    continue
                a = out_to(self.whole, (0, 0.040, 0.285), way)
                high = self.long * (1 - 0.30 * row)
                self.add(out, 'Hode', a - way * 0.008, a + (way + vec(0, 0.45, 0.10)) * high, vec(0, -0.08, 0.05) * high, 0.006 + 0.13 * high)
        for i, (pts, rr, u) in enumerate(self.arms):                    # pigger på utsiden av armene, og en krok ytterst
            for k in range(6, 26, 4 if self.heavy > 0.6 else 6):
                a, b = vec(*pts[k]), vec(*pts[k + 1])
                along = (b - a) / np.linalg.norm(b - a)
                up = vec(0, 0, 1) if k < 17 else u
                up = up - along * (up @ along)
                up /= np.linalg.norm(up)
                high = self.long * (0.75 - 0.018 * k)
                self.add(out, f'Arm{i}{"abcd"[min(3, k // 7)]}.', a + up * rr[k] * 0.75, a + up * (rr[k] + high) + along * 0.5 * high, up * 0.0, 0.005 + 0.12 * high)
            tip, way = vec(*pts[-1]), vec(*pts[-1]) - vec(*pts[-3])
            way /= np.linalg.norm(way)
            self.add(out, f'Arm{i}d.', tip - way * 0.008, tip + way * (0.008 + self.claws), vec(0, 0, 0.2 * self.claws), 0.0055 + 0.10 * self.claws, 1)
        return out

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        ink = vec(0.014, 0.006, 0.020)
        rough = 0.012 * (noise(p, 40, 3) - 0.5)
        skin, glow = vec(*self.skin_), vec(*self.hot)
        c = mix(skin * 0.45, skin * 1.35, smooth(-0.4, 0.8, n[:, 2] + 0.4 * (noise(p, 14, 3) - 0.5)))
        c = mix(c, vec(*self.belly), 0.60 * smooth(0.30, 0.42, z + 2 * rough) * smooth(0.0, 0.8, n[:, 2]))
        d, k = cells(p + 0.5, 0.034)
        c = c * (0.74 + 0.40 * smooth(0.55, 0.12, d) + 0.10 * (k - 0.5))[:, None]
        d, k = cells(p + 0.41, 0.060)
        d = d * 0.060 + 0.35 * rough
        r = 0.0105 + 0.007 * k
        body = smooth(0.012, 0.0, self.whole(q))
        free = ((np.linalg.norm(q - self.eye.at, axis=1) > 0.052) | (y > 0.02)) * (z > 0.17) * body
        c = mix(c, ink, 0.80 * smooth(r + 0.010, r + 0.002, d) * free)
        c = mix(c, glow, smooth(0.0046, 0.0024, np.abs(d - r)) * free)
        c = mix(c, glow, smooth(0.0040, 0.0020, d) * free)
        for pts, rr, _ in self.arms:
            a = f.along(q, pts)
            near = smooth(0.008, 0.0, tube(q, pts, rr)) * (1 - body)
            c = mix(c, ink, 0.75 * near * smooth(0.0, 0.5, np.sin(a * 2 * pi / 4 + 30 * rough)) * smooth(-0.2, 0.4, n[:, 2]))
            c = mix(c, glow, 0.95 * near * smooth(0.90, 0.98, np.sin(a * 2 * pi / 4)) * smooth(0.0, 0.5, n[:, 2]) * (a > 6) * (a < 25))
            c = mix(c, ink, 0.8 * near * smooth(22, 29, a))
        c = mix(c, vec(0.86, 0.46, 0.46) * (1 - 0.45 * self.night), smooth(0.0035, 0.0005, self.cups(q)))
        deep = -self.whole(q)
        c = mix(c, ink, 0.92 * smooth(0.0085, 0.0030, self.slot(q)) * (deep < 0.006) * body)
        c = mix(c, mix(vec(0.55, 0.050, 0.080), vec(0.050, 0.004, 0.014), smooth(0.004, 0.026, deep)), smooth(0.0035, 0.0005, self.slot(q)) * smooth(0.001, 0.005, deep))
        c = mix(c, ink, smooth(1.45, 1.18, self.eye.far(q)))
        return c * (0.44 + 0.56 * o)[:, None]


class Griper(Dypet):
    """Trinn 2: nysgjerrig og farlig, med de første krokene på armene."""
    name = 'blekk-trinn2'
    heavy, looks, slant, slit, pupil = 0.3, (0.0320, 0.0260, 0.0110), 0.24, 1.0, 0.50
    gape, fangs, horn, thorns, long, claws = 0.0085, 0.012, 0.0, 4, 0.016, 0.008
    night, skin_, hot, belly = 0.2, (0.58, 0.075, 0.240), (0.045, 0.78, 0.76), (0.90, 0.36, 0.30)


class Knuser(Dypet):
    """Trinn 3: mørk lilla, med horn og piggete armer."""
    name = 'blekk-trinn3'
    heavy, looks, slant, slit, pupil = 0.8, (0.0300, 0.0180, 0.0090), 0.42, 0.60, 0.50
    gape, fangs, horn, thorns, long, claws = 0.0125, 0.019, 0.060, 6, 0.032, 0.020
    night, skin_, hot, belly = 0.55, (0.185, 0.030, 0.170), (0.060, 0.86, 0.80), (0.46, 0.085, 0.20)


class Kraken(Dypet):
    """Trinn 4: krakenen. Nesten svart, med ringer som lyser."""
    name = 'blekk-trinn4'
    heavy, looks, slant, slit, pupil = 1.2, (0.0300, 0.0155, 0.0085), 0.50, 0.30, 0.50
    gape, fangs, horn, thorns, long, claws = 0.0170, 0.028, 0.105, 7, 0.056, 0.034
    night, skin_, hot, belly = 1.0, (0.034, 0.020, 0.062), (0.10, 0.95, 0.88), (0.15, 0.022, 0.085)


ALL = [Drake, Wyvern, Storm, Snapper, Hornet, Pestgap, Griper, Knuser, Kraken]

if __name__ == '__main__':
    out = os.path.abspath(sys.argv[1])
    os.makedirs(out, exist_ok=True)
    for kind in ALL:
        if len(sys.argv) < 3 or kind.name in sys.argv[2:]:
            r_.build(kind, out)
