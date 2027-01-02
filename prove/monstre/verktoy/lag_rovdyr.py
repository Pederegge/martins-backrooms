"""Bygger trinnene et dyr vokser gjennom, fra villkatt til sabeltann. Det første trinnet er dyret slik det er i lag_dyr.py.

Kjør: python lag_rovdyr.py <mappe> [navn ...]   Lager <mappe>/<navn>.glb
Merkene er de samme hele veien, så du kjenner igjen dyret ditt: hvite sokker, hvit snute, rustrød neserygg og ravgule øyne.
Kjeven er laget åpen, og lukkes i monstre/smaadyr.js. Tennene og klørne er en del av kroppen, så de koster ingen egne tegnekall.
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np

sys.path.insert(0, os.environ.get('VERKTOY', os.path.dirname(os.path.abspath(__file__))))
import form as f
import lag_dyr as d_
import skjelett as s
from form import ball, cut, join, mix, noise, smooth, tube, vec
from lag_dyr import Eye, cells, curve, mirror, mouth, paw, rims, socket, spread, strokes, toes, turned

OPEN = 0.42                   # så mye står kjeven åpen i figuren, i radianer
HINGE = vec(0, -0.012, -0.040) # kjeveleddet, i hodets egne mål
STRIP = 0.035                 # nederste del av bildet er fargen på tennene og klørne


class Villkatt:
    """Trinn 2: halvvoksen, mager og høybeint, med dusker på ørene og de første hoggtennene."""
    name = 'katt-trinn2'
    low, high, step, triangles = (-0.20, -0.46, -0.01), (0.20, 0.52, 0.66), 0.0042, 7500
    HEAD, S, M = vec(0, -0.205, 0.352), 0.94, 0.014        # hvor hodet er, hvor stort, og hvor lang snuten er
    CHEST, WAIST, HIPS = (0, -0.105, 0.240), (0, 0.025, 0.232), (0, 0.130, 0.243)
    THICKS = (0.072, 0.058, 0.066)
    FRONT = [(0.046, -0.108, 0.222), (0.051, -0.094, 0.122), (0.051, -0.110, 0.024)]
    BACK = [(0.046, 0.132, 0.226), (0.060, 0.092, 0.140), (0.057, 0.158, 0.070), (0.057, 0.138, 0.024)]
    LEGS, SHINS, PAW = (0.038, 0.027, 0.026), (0.056, 0.036, 0.023, 0.025), 0.95
    TAIL = curve([(0, 0.175, 0.262), (0, 0.250, 0.275), (0, 0.325, 0.330), (0.004, 0.365, 0.415), (0.016, 0.400, 0.490), (0.034, 0.448, 0.505)])
    THICK = spread([0.026, 0.030, 0.033, 0.035, 0.033, 0.014])
    eyes = dict(start=(0.0370, -0.03, 0.010), out=0.38, up=0.03, wide=0.0225, tall=0.0210, deep=0.0070)
    pupil, slit, lugs = 0.62, 0.72, 1.0
    lobe, square = (0.060, 0.038, 0.026), 1.0
    fierce, sock = 0.0, 0.056                             # fierce er 1 når ansiktet er kantet og øynene smale
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.45, 0.75, 1.0, 0.0, 0, 0.024, 0.010, 0.0, 0

    def __init__(self):
        S, H = self.S, self.HEAD
        self.CORE, self.FAT = [self.CHEST, self.HIPS], (self.THICKS[0], self.THICKS[2])
        self.NECK = (0, float(0.45 * self.CHEST[1] + 0.55 * H[1]), float(0.45 * self.CHEST[2] + 0.55 * H[2]) - 0.01)
        self.EARS = (tuple(H + S * vec(0.060, 0.015, 0.062)), tuple(H + S * vec(0.088, 0.022, 0.120)))
        e = dict(self.eyes)
        slant = e.pop('slant', 0)
        self.eye = Eye(self.solid, tuple(H + S * vec(*e.pop('start'))), e.pop('out'), e.pop('up'), *(S * e[k] for k in ('wide', 'tall', 'deep')))
        side, over = self.eye.side, self.eye.over                      # den ytre kroken opp og den indre ned
        self.eye.side, self.eye.over = cos(slant) * side + sin(slant) * over, cos(slant) * over - sin(slant) * side

    def picture(self, size=256):
        """Ravgult som før, men lysere og med smalere pupill."""
        axis = (np.arange(size) + 0.5) / size * 2 - 1
        x, y = np.meshgrid(axis, axis)
        edge, turn = np.hypot(x, y), np.arctan2(y, x)
        low = smooth(0.85, -0.75, y)[..., None]
        threads = 0.5 + 0.25 * np.sin(turn * 37 + 3 * np.sin(turn * 5)) + 0.25 * np.sin(turn * 61 + 2)
        c = (vec(0.62, 0.22, 0.010) * (1 - low) + vec(1.0, 0.66, 0.06) * low) * (0.84 + 0.24 * threads)[..., None]
        c = mix(c, vec(1.0, 0.86, 0.32), 0.6 * smooth(0.30, 0.05, np.abs(np.hypot(x / self.slit, y) - self.pupil - 0.12)))
        out = mix(np.ones((size, size, 3), np.float32) * vec(0.030, 0.014, 0.008), c, smooth(0.98, 0.86, edge))
        return mix(out, vec(0.008, 0.005, 0.005), smooth(self.pupil + 0.05, self.pupil - 0.05, np.hypot(x / self.slit, y))).astype(np.float32)

    # --- Hodet. l er punktet i hodets egne mål ---

    def local(self, p):
        return (p - self.HEAD) / self.S

    def shut(self, l):
        """Stedet på underkjeven slik det er når munnen er lukket."""
        c, k = cos(OPEN), sin(OPEN)
        v = l - HINGE
        return np.column_stack([v[:, 0], c * v[:, 1] + k * v[:, 2], -k * v[:, 1] + c * v[:, 2]]).astype(np.float32) + HINGE

    def opened(self, v):
        """Motsatt vei, for tennene i underkjeven."""
        c, k = cos(OPEN), sin(OPEN)
        w = vec(*v) - HINGE
        return vec(w[0], c * w[1] - k * w[2], k * w[1] + c * w[2]) + HINGE

    def upper(self, l):
        M = self.M
        d = ball(l, (0, 0, 0), (0.088, 0.100, 0.080))
        d = join(d, ball(l, (0.052, -0.030, -0.018), (0.044, 0.056, 0.040)), 0.035)
        for a, b, r in (((0.078, -0.010, 0.000), (0.124, 0.030, -0.016), 0.026), ((0.074, -0.006, -0.026), (0.112, 0.034, -0.062), 0.026), ((0.056, 0.004, -0.048), (0.080, 0.036, -0.098), 0.024)):
            d = join(d, tube(l, [a, vec(*a) + self.ruff * (vec(*b) - vec(*a))], (r, 0.004)), 0.018)
        d = join(d, tube(l, [(0, -0.066, 0.020), (0, -0.092 - M, -0.012)], (0.030, 0.0235)), 0.022)
        d = join(d, ball(l, (0.0205, -0.084 - M, -0.031), (0.0275, 0.034 + 0.3 * M, 0.0215)), 0.010)
        return join(d, tube(l, [(0.010, -0.090, 0.019), (0.040, -0.082, 0.034), (0.070, -0.054, 0.050)], (0.0130, 0.0125, 0.0090)), 0.018) if self.brow > 0.6 else join(d, tube(l, [(0.016, -0.086, 0.034), (0.064, -0.058, 0.050)], (0.0100, 0.008)), 0.014)

    def lower(self, l):
        M, v = self.M, self.shut(l)
        d = tube(v, [(0.042, -0.002, -0.046), (0.020, -0.070 - M, -0.066)], (0.023, 0.0175))
        return join(d, ball(v, (0, -0.079 - M, -0.069), (0.0250, 0.030, 0.0185)), 0.012)

    def solid(self, p):
        l = self.local(mirror(p))
        d = join(self.upper(l), self.lower(l), 0.004)
        # Svelget: hult innover mellom kjevene.
        return self.S * cut(d, tube(l, [(0, -0.034, -0.060), (0, -0.075 - self.M, -0.078)], (0.012, 0.020)), 0.004)

    def ear(self, q):
        root = vec(0.060, 0.014, 0.050)
        l = (self.local(q) - root) / self.lugs + root
        d = join(turned(l, (0.062, 0.014, 0.066), (0.037, 0.017, 0.034), 0.32, 0.28), tube(l, [(0.065, 0.014, 0.078), (0.082, 0.018, 0.116 + 0.012 * self.tufts)], (0.025, 0.004)), 0.018)
        if self.tufts:
            d = join(d, tube(l, [(0.080, 0.018, 0.112), (0.094, 0.024, 0.112 + 0.052 * self.tufts)], (0.0075, 0.0018)), 0.006)
        return self.S * self.lugs * cut(d, join(turned(l, (0.062, -0.008, 0.068), (0.023, 0.013, 0.021), 0.32, 0.28), tube(l, [(0.065, -0.005, 0.078), (0.077, 0.000, 0.104)], (0.015, 0.003)), 0.010), 0.005)

    def nose(self, q):
        l, M = self.local(q), self.M
        return self.S * join(ball(l, (0, -0.1130 - M, -0.0080), (0.0135, 0.0085, 0.0070)), ball(l, (0, -0.1130 - M, -0.0145), (0.0060, 0.0085, 0.0070)), 0.005)

    # --- Kroppen ---

    def pit(self, d, q):
        return socket(d, q, self.eye)

    def ridge(self, q):
        """Busten langs nakken og ryggen."""
        d = np.full(len(q), 9, np.float32)
        a, b = vec(0, self.HEAD[1] + 0.035, self.HEAD[2] + 0.050 * self.S), vec(0, 0.055, self.WAIST[2] + self.THICKS[1] - 0.016)
        top = self.CHEST[2] + self.THICKS[0] + self.hump * 0.030
        for k in range(self.crest):
            t = k / (self.crest - 1)
            at = a + (b - a) * t
            at[2] = (1 - t) ** 2 * a[2] + 2 * t * (1 - t) * (2 * top - 0.5 * (a[2] + b[2])) * 1.0 + t * t * b[2] - 0.018
            high = 0.066 * (0.60 + 0.40 * sin(pi * min(1, t * 1.25 + 0.15))) * (1 if k % 2 else 0.80)
            side = 0.010 if k % 2 else 0.002
            d = join(d, tube(q, [at, at + vec(side, 0.45 * high, 0.55 * high), at + vec(side * 1.6, 1.15 * high, 0.92 * high)], (0.024, 0.015, 0.0015)), 0.008)
        return d

    def torso(self, q):
        b = tube(q, [self.CHEST, self.WAIST, self.HIPS], self.THICKS)
        c, H, S = vec(*self.CHEST), self.HEAD, self.S
        b = join(b, ball(q, c + vec(0, -0.010, -0.020), (self.THICKS[0] * 0.92, self.THICKS[0] * 0.95, self.THICKS[0] * 1.10)), 0.03)
        b = join(b, tube(q, [c + vec(0, 0.005, 0.020), H + vec(0, 0.045, -0.030) * S], (self.THICKS[0] * 0.90, 0.066 * S)), 0.05)
        if self.hump:                                                  # skulderbladene og musklene
            t = self.THICKS[0]
            b = join(b, ball(q, c + vec(0.034, 0.012, 0.62 * t), (0.034, 0.062, 0.050 * self.hump)), 0.030)
            b = join(b, turned(q, c + vec(0.62 * t, 0.004, -0.012), (0.036 * self.hump, 0.054, 0.070), 0.12), 0.024)
            b = join(b, turned(q, vec(*self.HIPS) + vec(0.62 * self.THICKS[2], 0.002, -0.020), (0.034 * self.hump, 0.060, 0.066), 0.10), 0.024)
        for x, y, z in ((0.0, -0.058, -0.052), (0.028, -0.048, -0.056), (0.012, -0.044, -0.086)):   # pelsen på brystet
            at = c + vec(x, y, z)
            b = join(b, tube(q, [at + vec(0, 0.030, 0.040), at], (0.036, 0.008)), 0.020)
        return b

    def body(self, p):
        q = mirror(p)
        b = self.torso(q)
        b = join(b, join(tube(q, self.FRONT, self.LEGS), paw(q, self.FRONT[-1], self.PAW, 1.20), 0.014), 0.024)
        b = join(b, join(tube(q, self.BACK, self.SHINS), paw(q, self.BACK[-1], self.PAW, 1.22), 0.014), 0.026)
        if self.crest:
            b = join(b, self.ridge(q), 0.014)
        tail = tube(p, self.TAIL, self.THICK) - 0.006 * (noise(p, (34, 34, 34), 2) - 0.5)
        return join(b, tail, 0.018)

    def shape(self, p):
        q = mirror(p)
        ear = self.ear(q)
        if self.scars > 1:                                             # et hakk i det ene øret
            l = self.local(p)
            ear = cut(ear, self.S * ball(l, (0.098, 0.015, 0.088), (0.014, 0.03, 0.009)), 0.002)
        d = join(join(self.pit(self.solid(p), q), ear, 0.010), self.nose(q), 0.003)
        # Nakken stopper bak kjeven, så munnen er åpen.
        l = self.local(q)
        b = np.maximum(self.body(p), self.S * -(l[:, 1] + 0.012 + 0.3 * np.maximum(0, l[:, 2])))
        return np.maximum(join(d, b, 0.018), 0.001 - p[:, 2])

    # --- Fargen ---

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        l = self.local(q)
        lx, ly, lz = l.T
        M, dark = self.M, self.dark
        rough = 0.012 * (noise(p, 50, 3) - 0.5)
        fade = lambda c: vec(*c) * mix(np.ones((1, 3), np.float32), vec(0.76, 0.50, 0.32), np.array([dark], np.float32))[0]
        base, buff, white, ink, silver = fade((0.450, 0.250, 0.100)), fade((0.86, 0.520, 0.225)), vec(0.93, 0.89, 0.83), vec(0.024, 0.016, 0.013), fade((0.390, 0.330, 0.265))
        head = smooth(0.012, -0.004, np.minimum(self.solid(p), self.ear(q))) * (ly < 0.075) * (lz > -0.125)
        body = 1 - head
        c = mix(base * 0.72, base * 1.25, smooth(-0.4, 0.9, n[:, 2]))
        c = mix(c, buff, 0.45 * smooth(0.46, 0.66, noise(p + 4, (70, 34, 52), 2)))
        a = f.along(p, self.TAIL)
        tail = smooth(0.014, 0.002, tube(p, self.TAIL, self.THICK)) * (y > self.HIPS[1] + 0.055)
        trunk = body * (1 - tail)
        knee = self.CHEST[2] * 0.60
        c = mix(c, buff, 0.75 * trunk * smooth(-0.25, -0.75, n[:, 2] + 5 * rough) * (z > 0.11))
        # Tigerstripene, bredere og svartere for hvert trinn.
        broad = 0.054 + 0.010 * dark
        wave = np.sin((y + 0.25 * np.maximum(0, self.CHEST[2] + 0.03 - z) + 1.5 * rough) * 2 * pi / broad + 1.5 * np.sin(z * 30 + 0.6))
        torn = 0.9 * (noise(p + 6, (36, 70, 26), 2) - 0.5)
        band = smooth(0.02 - 0.15 * dark, 0.36, wave + 1.6 * torn - 0.45 * smooth(knee + 0.08, knee, z))
        back_of = smooth(knee - 0.02, knee + 0.02, z)
        ahead = smooth(self.CHEST[1] - 0.055, self.CHEST[1] - 0.030, y)
        c = mix(c, silver, 0.75 * trunk * smooth(-0.62, -0.92, wave + 0.6 * torn) * back_of * ahead)
        c = mix(c, ink, 0.92 * trunk * band * back_of * ahead)
        c = mix(c, ink, (0.90 + 0.05 * dark) * trunk * smooth(0.020 + 0.022 * dark, 0.009 + 0.010 * dark, x + 0.8 * np.abs(rough)) * (n[:, 2] > 0.25) * (z > self.CHEST[2]))
        if self.crest:
            c = mix(c, ink * 0.9, 0.96 * trunk * smooth(0.010, 0.001, self.ridge(q)) * smooth(0.0, 0.010, self.torso(q)))
        # Halsen: mørke bånd ut mot sidene av brystet.
        chest = vec(*self.CHEST)
        bib = np.linalg.norm((q - chest - vec(0, -0.062, -0.012)) / vec(0.050, 0.085, 0.085), axis=1)
        c = mix(c, mix(buff, white, 0.75), trunk * smooth(1.10, 0.72, bib + 5 * rough) * (n[:, 1] < 0.1))
        front = smooth(0.028, 0.050, x) * trunk * smooth(chest[1] - 0.015, chest[1] - 0.040, y) * (z > knee)
        neck = z + 0.55 * x + 1.2 * rough
        for at in (0.062, 0.022, -0.016):
            c = mix(c, ink, 0.85 * front * smooth(0.0095, 0.0050, np.abs(neck - chest[2] - at) + 0.010 * torn))
        legs = trunk * smooth(knee + 0.01, knee - 0.01, z)
        c = mix(c, ink, 0.90 * legs * smooth(0.10 - 0.3 * dark, 0.45, np.sin((z + 0.25 * y + 1.2 * rough) * 2 * pi / 0.036)) * smooth(0.046, 0.060, z))
        sock = trunk * smooth(0.004, -0.004, z - self.sock - 0.012 * (y > 0) + 1.8 * rough)
        c = mix(c, white, 0.97 * sock)
        c = mix(c, ink, 0.92 * tail * np.maximum(smooth(-0.10, 0.30, np.sin(a * 2 * pi / 4.4 + 34 * rough)), smooth(23.0, 25.5, a)))
        # --- Ansiktet ---
        side = np.hypot((lx - 0.074) / 0.036, (lz + 0.034) / 0.028)
        c = mix(c, buff, 0.60 * (1 - self.fierce) * head * smooth(1.2, 0.6, side + 5 * rough) * (n[:, 1] < 0.2))
        ridge = np.hypot(lx / 0.0150, (lz - 0.006) / 0.036)
        c = mix(c, vec(0.54, 0.165, 0.038), 0.92 * head * smooth(1.15, 0.70, ridge + 3 * rough) * (n[:, 1] < 0.1) * (ly < -0.055))
        pads = self.muzzle(l)
        c = mix(c, white * (1 - 0.18 * self.fierce), head * smooth(1.14, 0.90, pads + 4 * rough))
        v = np.column_stack([lx, np.zeros_like(lx), lz])
        lines = [((0.000, 0.052), (0.000, 0.092), 0.0044), ((0.0140, 0.044), (0.0190, 0.090), 0.0052), ((0.032, 0.052), (0.043, 0.086), 0.0052),
                 ((0.064, 0.004), (0.112, 0.000), 0.0064), ((0.056, -0.020), (0.110, -0.030), 0.0060), ((0.050, -0.044), (0.096, -0.066), 0.0056), ((0.0215, 0.004), (0.0165, -0.014), 0.0034)]
        for a_, b_, w in lines:
            c = mix(c, ink, 0.94 * head * smooth(0.0014, -0.0014, tube(v, [(a_[0], 0, a_[1]), (b_[0], 0, b_[1])], (w * (1 + 0.25 * dark), 0.5 * w)) + 0.4 * rough) * (n[:, 1] < 0.35) * (pads > 1.1))
        return self.finish(p, n, o, c, head, trunk, buff, white)

    def muzzle(self, l):
        """Under 1 er den lyse delen av snuten."""
        return np.linalg.norm((l - vec(0.020, -0.086 - self.M, -0.031)) / vec(0.036, 0.048 + 0.3 * self.M, 0.0260), axis=1)

    def finish(self, p, n, o, c, head, trunk, buff, white):
        """Det som er likt på alle kattedyrene: munnen, ørene, øynene, nesa og arrene."""
        q = mirror(p)
        x, y, z = q.T
        l = self.local(q)
        lx, ly, lz = l.T
        M, dark, chest = self.M, self.dark, vec(*self.CHEST)
        rough = 0.012 * (noise(p, 50, 3) - 0.5)
        # Underkjeven er hvit utenpå og mørk rød inni, og det samme er ganen.
        t = self.shut(l)
        jaw = smooth(0.004, -0.001, self.lower(l) - self.upper(l)) * head
        c = mix(c, white * 0.96, jaw * smooth(0.0, -0.02, t[:, 1] + 0.030))
        hole = smooth(0.0045, 0.0005, tube(l, [(0, -0.034, -0.060), (0, -0.075 - M, -0.078)], (0.012, 0.020)))
        inside = np.maximum(hole, jaw * smooth(-0.056, -0.053, t[:, 2]) * smooth(0.4, 0.75, n[:, 2]) * (lx < 0.026)) * (ly > -0.108 - M)
        c = mix(c, mix(vec(0.075, 0.010, 0.012), vec(0.42, 0.085, 0.080), smooth(-0.045, -0.085 - M, ly)), head * inside)
        lip = head * (1 - inside) * smooth(0.0075, 0.0035, tube(l, [(0, -0.034, -0.060), (0, -0.075 - M, -0.078)], (0.012, 0.020)))
        c = mix(c, vec(0.030, 0.014, 0.014), 0.9 * lip)
        # Ørene: mørke bak med en lys flekk, og rosa inni.
        ear = smooth(0.006, 0.0, self.ear(q)) * (lz > 0.052)
        c = mix(c, vec(*self.lobe), ear)
        spot = np.hypot((lx - 0.068) / 0.013, (lz - 0.080) / 0.013)
        c = mix(c, white * 0.9, ear * smooth(1.1, 0.8, spot) * (n[:, 1] > 0.3))
        le = (l - vec(0.060, 0.014, 0.050)) / self.lugs + vec(0.060, 0.014, 0.050)
        inner = join(turned(le, (0.062, -0.008, 0.068), (0.029, 0.024, 0.027), 0.32, 0.28), tube(le, [(0.065, -0.005, 0.078), (0.077, 0.000, 0.104)], (0.019, 0.006)), 0.010)
        c = mix(c, mix(vec(0.52, 0.25, 0.19), buff, 0.8 * smooth(0.42, 0.60, noise(p + 2, (160, 60, 44), 1))), ear * smooth(0.001, -0.004, inner) * (n[:, 1] < -0.05))
        c = c * strokes(p, n, 0.24, (120, 40, 56))
        e = self.eye.far(q)
        c = mix(c, vec(0.93, 0.76, 0.55), (0.60 - 0.45 * dark) * (1 - self.fierce) * smooth(1.65, 1.25, e) * (n[:, 2] < 0.75))
        c = mix(c, vec(0.028, 0.015, 0.012), smooth(1.26 + 0.10 * dark, 1.10, e))
        if self.fierce:
            # Svart strek fra den indre øyekroken og ned langs snuten, og ut og opp fra den ytre. Rynker i snuten, som når den flekker tenner.
            ink = vec(0.016, 0.010, 0.010)
            at, side = (self.eye.at - self.HEAD) / self.S, self.eye.side
            w = self.eye.wide / self.S
            flat = np.column_stack([lx, np.zeros_like(lx), lz])
            lay = lambda v: (float(v[0]), 0, float(v[2]))
            inner, outer = at - side * w * 0.9, at + side * w * 0.9
            c = mix(c, ink, 0.96 * head * (n[:, 1] < 0.3) * smooth(0.0012, -0.0012, tube(flat, [lay(inner), (float(inner[0]) + 0.002, 0, float(inner[2]) - 0.020), (float(inner[0]) + 0.010, 0, float(inner[2]) - 0.046)], (0.0052, 0.0040, 0.0018)) + 0.2 * rough))
            c = mix(c, ink, 0.96 * head * (n[:, 1] < 0.6) * smooth(0.0012, -0.0012, tube(flat, [lay(outer), lay(outer + side * 0.020 + vec(0, 0, 0.004))], (0.0052, 0.0010)) + 0.2 * rough))
            c = mix(c, ink, 0.75 * head * (n[:, 1] < 0.35) * smooth(1.0, 0.4, np.abs(e - 1.45) / 0.35) * smooth(0.0, 0.4, self.eye.height(q)))
            for k in range(3):
                a0 = -0.012 - 0.0085 * k
                c = mix(c, ink, 0.55 * head * (ly < -0.078) * smooth(0.0010, -0.0008, tube(flat, [(0.013, 0, a0 + 0.004), (0.030, 0, a0 - 0.001)], (0.0014, 0.0008))))
        for dx, dz in ((0.014, -0.026), (0.023, -0.029), (0.018, -0.035), (0.030, -0.033), (0.026, -0.023)):
            c = mix(c, vec(0.08, 0.045, 0.03), 0.9 * smooth(0.0022, 0.0010, np.hypot(lx - dx, lz - dz)) * (ly < -0.080) * head)
        c = mix(c, vec(0.12, 0.05, 0.04), head * smooth(0.0018, 0.0007, lx) * (ly < -0.095 - M) * (lz < -0.016) * (lz > -0.052))
        c = mix(c, vec(0.050, 0.022, 0.020), 0.85 * smooth(0.0050, 0.0028, self.nose(q)) * (lz > -0.018))
        c = mix(c, mix(vec(0.66, 0.24, 0.20), vec(0.035, 0.018, 0.018), max(0.75 * dark, 0.92 * self.fierce)), smooth(0.0016, 0.0004, self.nose(q)))
        # Arr: lyse, tynne streker uten pels, bare på den ene siden.
        px, (ax, ay, az) = p[:, 0], self.local(p).T
        cuts = []
        if self.scars:
            flat = np.column_stack([np.zeros(len(p)), y, z]).astype(np.float32)
            for k in range(3):
                b0 = chest + vec(0, 0.055 + 0.022 * k, 0.040)
                cuts.append((tube(flat, [(0, b0[1], b0[2]), (0, b0[1] + 0.030, b0[2] - 0.085)], (0.0036, 0.0012)), (px < -0.02) * trunk))
        if self.scars > 1:
            face = np.column_stack([ax, np.zeros(len(p)), az]).astype(np.float32)
            cuts.append((tube(face, [(0.030, 0, 0.062), (0.041, 0, 0.020), (0.045, 0, -0.030)], (0.0016, 0.0022, 0.0006)), (n[:, 1] < 0.2) * (ay > -0.105) * head))
            cuts.append((tube(face, [(-0.004, 0, 0.004), (-0.032, 0, -0.022)], (0.0018, 0.0005)), (n[:, 1] < 0.2) * (ay < -0.05) * head))
        for d, where in cuts:
            c = mix(c, vec(0.12, 0.05, 0.04), 0.7 * where * smooth(0.0028, 0.0006, d))
            c = mix(c, vec(0.56, 0.27, 0.21), 0.90 * where * smooth(0.0004, -0.0008, d))
        for at, long in ((self.FRONT[-1], 1.20), (self.BACK[-1], 1.22)):
            c = mix(c, vec(0.08, 0.045, 0.03), smooth(0.0026, 0.0008, toes(p, at, self.PAW, long)))
        return c * (0.42 + 0.58 * o)[:, None]

    # --- Tenner og klør ---

    def spikes(self):
        """(knokkel, start, slutt, bøy, tykkelse, slag) for hver tann og klo. slag er 0 for tann og 1 for klo."""
        out, M, S, H = [], self.M, self.S, self.HEAD
        def tooth(bone, a, b, bow, r):
            for m in (1, -1):
                flip = vec(m, 1, 1)
                out.append((bone, (H + S * vec(*a)) * flip, (H + S * vec(*b)) * flip, vec(*bow) * flip * S, r * S, 0))
        L = self.fangs
        tooth('Hode', (0.0215, -0.098 - M, -0.040), (0.0195, -0.092 - M + 0.16 * L, -0.047 - L), (0.001, -0.10 * L, 0), 0.0052 + 0.040 * L)
        for k in range(3):
            tooth('Hode', (0.0045 + 0.0045 * k, -0.111 - M + 0.0015 * k, -0.044), (0.0045 + 0.0045 * k, -0.110 - M, -0.054), (0, 0, 0), 0.0024)
        for k in range(3):
            y = -0.070 - M + 0.017 * k
            tooth('Hode', (0.0290 + 0.003 * k, y, -0.042), (0.0280 + 0.003 * k, y + 0.002, -0.058 - 0.1 * L), (0, 0, 0), 0.0045)
            w = -0.066 - M + 0.017 * k
            tooth('Kjeve', self.opened((0.0200 + 0.005 * k, w, -0.056)), self.opened((0.0210 + 0.005 * k, w, -0.040)), (0, 0, 0), 0.0040)
        l = min(0.026, 0.016 + 0.2 * L)
        tooth('Kjeve', self.opened((0.0135, -0.091 - M, -0.056)), self.opened((0.0150, -0.092 - M, -0.052 + l)), (0, -0.002, 0), 0.0046 + 0.02 * L)
        size, C = self.PAW, self.claws
        for at, bone, long in ((self.FRONT[-1], 'Pote', 1.20), (self.BACK[-1], 'Bakfot', 1.22)):
            for dx, dy in ((-0.021, -0.034), (0, -0.042), (0.021, -0.034)):
                a = vec(at[0] + dx * size, at[1] + (dy - 0.0125) * size * long, 0.018 * size)
                b = a + vec(0.12 * dx, -C, -0.018 * size + 0.003)
                for m, side in ((1, 'L'), (-1, 'R')):
                    out.append((f'{bone}.{side}', a * vec(m, 1, 1), b * vec(m, 1, 1), vec(0, -0.10 * C, 0.30 * C), 0.0030 + 0.13 * C, 1))
        return out


class Rovkatt(Villkatt):
    """Felles for de to siste trinnene: flat skalle, tung bryn over smale, skrå øyne, kantet snute og kjeve, og en slank kropp som henger mellom skuldrene."""
    fierce, sock = 1.0, 0.044
    square = 1.0                                                       # hvor bred kjeven og snuten er

    def upper(self, l):
        M, w = self.M, self.square
        d = ball(l, (0, 0.012, 0.004), (0.072, 0.098, 0.060))
        d = join(d, ball(l, (0.050 * w, -0.022, -0.020), (0.030, 0.050, 0.028)), 0.022)      # kinnbeinet
        d = join(d, ball(l, (0.046 * w, 0.018, -0.040), (0.030, 0.042, 0.036)), 0.026)       # kjevemuskelen
        for a, b, r in (((0.070, 0.010, -0.006), (0.100, 0.076, -0.010), 0.022), ((0.066, 0.012, -0.034), (0.092, 0.080, -0.052), 0.022), ((0.050, 0.020, -0.056), (0.066, 0.076, -0.090), 0.020)):
            d = join(d, tube(l, [a, vec(*a) + self.ruff * (vec(*b) - vec(*a))], (r, 0.004)), 0.016)     # pelsen er strøket bakover
        d = join(d, tube(l, [(0, -0.030, 0.030), (0, -0.070, 0.016), (0, -0.098 - M, -0.008)], (0.030, 0.0235, 0.0170)), 0.014)     # rett, bred nese
        d = join(d, tube(l, [(0.012 * w, -0.066, -0.020), (0.0165 * w, -0.092 - M, -0.030)], (0.0260, 0.0185)), 0.012)
        d = join(d, ball(l, (0.0170 * w, -0.092 - M, -0.031), (0.0190 * w, 0.0215, 0.0165)), 0.007)
        # Brynet går fra roten av nesa og opp og ut, og henger over øyet.
        return join(d, tube(l, [(0.012, -0.088, 0.018), (0.032, -0.084, 0.031), (0.055, -0.058, 0.042), (0.066, -0.010, 0.040)], (0.0085, 0.0112, 0.0092, 0.0040)), 0.010)

    def lower(self, l):
        M, v, w = self.M, self.shut(l), self.square
        d = tube(v, [(0.040 * w, 0.004, -0.050), (0.030 * w, -0.040, -0.064), (0.0150 * w, -0.080 - M, -0.064)], (0.022, 0.0170, 0.0150))
        return join(d, ball(v, (0, -0.088 - M, -0.066), (0.0200 * w, 0.0190, 0.0175)), 0.008)      # haka er firkantet

    def pit(self, d, q):
        """Øyet ligger dypt, i en smal sprekk under brynet."""
        e, v = self.eye, q - self.eye.at
        a, b, c = v @ e.side / (1.12 * e.wide), v @ e.over / (1.25 * e.tall), (v @ e.way - 0.35 * e.wide) / (0.85 * e.wide)
        k = np.sqrt(a * a + b * b + c * c)
        return cut(d, np.where(k < 4, (k - 1) * e.tall, 9), 0.003)

    def ear(self, q):
        root = vec(0.054, 0.030, 0.040)
        l = (self.local(q) - root) / self.lugs + root
        l = l - vec(0, 1, 0) * 0.45 * np.maximum(0, l[:, 2:3] - 0.05)  # lagt litt bakover
        d = join(turned(l, (0.056, 0.030, 0.058), (0.034, 0.016, 0.032), 0.45, 0.35), tube(l, [(0.060, 0.030, 0.070), (0.080, 0.036, 0.112)], (0.022, 0.003)), 0.014)
        return self.S * self.lugs * cut(d, join(turned(l, (0.056, 0.010, 0.060), (0.021, 0.013, 0.020), 0.45, 0.35), tube(l, [(0.060, 0.013, 0.070), (0.074, 0.020, 0.100)], (0.014, 0.003)), 0.010), 0.005)

    def muzzle(self, l):
        """Bare leppekanten og haka er lys, så det ikke ser ut som en bart."""
        return np.linalg.norm((l - vec(0.017 * self.square, -0.094 - self.M, -0.043)) / vec(0.027, 0.036, 0.0190), axis=1)

    def torso(self, q):
        c, H, S, t = vec(*self.CHEST), self.HEAD, self.S, self.THICKS[0]
        w, h = vec(*self.WAIST), vec(*self.HIPS)
        b = tube(q, [c, 0.5 * (c + w) + vec(0, 0, -0.012), w, h], (t * 0.90, 0.5 * (t + self.THICKS[1]), self.THICKS[1], self.THICKS[2]))
        b = join(b, ball(q, c + vec(0, -0.012, -0.030), (t * 0.80, t * 0.92, t * 1.12)), 0.028)          # dypt bryst
        b = join(b, tube(q, [c + vec(0, -0.005, 0.016), 0.5 * (c + H) + vec(0, 0.010, 0.006), H + vec(0, 0.040, -0.016) * S], (t * 0.86, 0.070, 0.056 * S)), 0.036)
        # Skulderbladene står opp over ryggen, og musklene er tydelige på skulderen, overarmen og låret.
        b = join(b, turned(q, c + vec(0.42 * t, 0.018, 0.70 * t), (0.020, 0.050, 0.046 * self.hump), 0.10, 0, 0.35), 0.016)
        b = join(b, turned(q, c + vec(0.74 * t, -0.012, -0.010), (0.030 * self.hump, 0.046, 0.062), 0.14, 0, -0.25), 0.012)
        b = join(b, turned(q, c + vec(0.74 * t, 0.028, -0.052), (0.024 * self.hump, 0.034, 0.046), 0.10, 0, 0.3), 0.010)
        b = join(b, turned(q, h + vec(0.66 * self.THICKS[2], -0.012, -0.022), (0.032 * self.hump, 0.056, 0.066), 0.10), 0.014)
        return b


class Jeger(Rovkatt):
    """Trinn 3: en ung jeger. Slank og senet, med hodet lavere enn skuldrene og de første arrene."""
    name = 'katt-trinn3'
    low, high, step, triangles = (-0.20, -0.58, -0.01), (0.20, 0.66, 0.58), 0.0040, 8500
    HEAD, S, M = vec(0, -0.305, 0.338), 0.90, 0.024
    CHEST, WAIST, HIPS = (0, -0.130, 0.272), (0, 0.055, 0.268), (0, 0.165, 0.272)
    THICKS = (0.080, 0.054, 0.066)
    FRONT = [(0.056, -0.132, 0.236), (0.060, -0.106, 0.130), (0.058, -0.134, 0.026)]
    BACK = [(0.050, 0.168, 0.250), (0.064, 0.116, 0.158), (0.060, 0.206, 0.086), (0.060, 0.178, 0.026)]
    LEGS, SHINS, PAW = (0.044, 0.031, 0.027), (0.062, 0.038, 0.024, 0.026), 1.02
    TAIL = curve([(0, 0.215, 0.292), (0, 0.290, 0.262), (0, 0.375, 0.225), (0.004, 0.460, 0.225), (0.016, 0.540, 0.275), (0.034, 0.600, 0.330)])
    THICK = spread([0.026, 0.023, 0.022, 0.022, 0.023, 0.013])
    eyes = dict(start=(0.0350, -0.03, 0.012), out=0.46, up=0.02, wide=0.0178, tall=0.0098, deep=0.0044, slant=0.42)
    pupil, slit, lugs = 0.62, 0.36, 0.84
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.8, 0.70, 0.0, 1.0, 0, 0.042, 0.016, 0.45, 1
    square = 0.96


class Sabeltann(Jeger):
    """Trinn 4: sabeltannen. Bred over skuldrene, smal i livet, bust langs nakken, lange sabler og arr over øyet."""
    name = 'katt-trinn4'
    low, high, step, triangles = (-0.22, -0.64, -0.01), (0.22, 0.70, 0.58), 0.0042, 10500
    HEAD, S, M = vec(0, -0.350, 0.318), 0.96, 0.032
    CHEST, WAIST, HIPS = (0, -0.150, 0.284), (0, 0.060, 0.268), (0, 0.175, 0.266)
    THICKS = (0.096, 0.058, 0.074)
    FRONT = [(0.068, -0.150, 0.244), (0.074, -0.118, 0.134), (0.072, -0.152, 0.028)]
    BACK = [(0.056, 0.178, 0.246), (0.072, 0.120, 0.156), (0.068, 0.218, 0.086), (0.068, 0.188, 0.028)]
    LEGS, SHINS, PAW = (0.055, 0.038, 0.032), (0.070, 0.043, 0.027, 0.029), 1.16
    TAIL = curve([(0, 0.230, 0.284), (0, 0.310, 0.246), (0, 0.400, 0.205), (0.004, 0.490, 0.205), (0.016, 0.575, 0.255), (0.034, 0.640, 0.315)])
    THICK = spread([0.029, 0.025, 0.024, 0.024, 0.026, 0.013])
    eyes = dict(start=(0.0350, -0.03, 0.011), out=0.46, up=0.00, wide=0.0180, tall=0.0094, deep=0.0044, slant=0.46)
    pupil, slit, lugs = 0.60, 0.26, 0.78
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 1.0, 0.95, 0.0, 1.25, 9, 0.082, 0.022, 0.85, 2
    square = 1.06


class Flekket:
    """Jaguaren: gull med rosetter, grønne øyne og kort, tett pels. For hvert trinn blir den svartere, til bare rosettene synes."""
    IRIS = ((0.10, 0.30, 0.03), (0.60, 0.86, 0.10), (0.86, 0.95, 0.34))

    def picture(self, size=256):
        """Øyet i fargene i IRIS: mørk øverst, lys nederst, og en glans rundt pupillen."""
        axis = (np.arange(size) + 0.5) / size * 2 - 1
        x, y = np.meshgrid(axis, axis)
        edge, turn = np.hypot(x, y), np.arctan2(y, x)
        low = smooth(0.85, -0.75, y)[..., None]
        threads = 0.5 + 0.25 * np.sin(turn * 37 + 3 * np.sin(turn * 5)) + 0.25 * np.sin(turn * 61 + 2)
        c = (vec(*self.IRIS[0]) * (1 - low) + vec(*self.IRIS[1]) * low) * (0.84 + 0.24 * threads)[..., None]
        c = mix(c, vec(*self.IRIS[2]), 0.6 * smooth(0.30, 0.05, np.abs(np.hypot(x / self.slit, y) - self.pupil - 0.12)))
        out = mix(np.ones((size, size, 3), np.float32) * vec(0.016, 0.018, 0.008), c, smooth(0.98, 0.86, edge))
        return mix(out, vec(0.004, 0.006, 0.004), smooth(self.pupil + 0.05, self.pupil - 0.05, np.hypot(x / self.slit, y))).astype(np.float32)

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        l = self.local(q)
        lx, ly, lz = l.T
        M, night = self.M, self.night
        rough = 0.012 * (noise(p, 50, 3) - 0.5)
        coal = vec(0.030, 0.027, 0.034) * (1 if night < 0.9 else 0.45)
        turn_ = lambda c, k=1.0: mix(np.ones((1, 3), np.float32) * vec(*c), coal, np.array([night * k], np.float32))[0]
        gold, deep, cream, ink = turn_((0.74, 0.300, 0.045)), turn_((0.50, 0.170, 0.026)), turn_((0.93, 0.85, 0.70), 0.86), vec(0.012, 0.008, 0.009)
        head = smooth(0.012, -0.004, np.minimum(self.solid(p), self.ear(q))) * (ly < 0.075) * (lz > -0.125)
        body = 1 - head
        c = mix(gold * 0.74, gold * 1.22, smooth(-0.3, 0.9, n[:, 2]))
        c = mix(c, deep, 0.5 * smooth(0.45, 0.68, noise(p + 4, (60, 26, 44), 2)))
        tail = smooth(0.014, 0.002, tube(p, self.TAIL, self.THICK)) * (y > self.HIPS[1] + 0.055)
        trunk = body * (1 - tail)
        knee, top = self.CHEST[2] * 0.60, self.CHEST[2]
        belly = smooth(-0.25, -0.70, n[:, 2] + 5 * rough) * (z > 0.11)
        front = smooth(-0.45, -0.85, n[:, 1] + 5 * rough) * (z > 0.13) * smooth(0.060, 0.036, x)
        pale = np.maximum(belly, front)
        c = mix(c, cream, trunk * pale)
        # Rosettene. Når pelsen er svart, er det de som er lyse, som på en ekte svart jaguar.
        ring = mix(np.ones((1, 3), np.float32) * ink, vec(0.105, 0.052, 0.026), np.array([smooth(0.6, 0.9, night)], np.float32))[0]
        big = 0.058 * self.spots
        d, k = cells(p * vec(1, 0.86, 1), big)
        d = d * big + 0.9 * rough
        r = big * (0.30 + 0.07 * k)
        gaps = smooth(0.30, 0.42, noise(p + 9, 62, 1))
        side = trunk * smooth(knee - 0.005, knee + 0.02, z) * (1 - pale)
        c = mix(c, deep * 0.8, 0.8 * side * smooth(r, r - 0.005, d))
        c = mix(c, ring, 0.96 * side * smooth(0.0088, 0.0052, np.abs(d - r)) * gaps)
        c = mix(c, ring, 0.9 * side * (k > 0.45) * smooth(0.0058, 0.0032, d))
        d, k = cells(p + 0.7, 0.030)
        d = d * 0.030 + 0.5 * rough
        small = np.maximum(trunk * smooth(knee + 0.02, knee - 0.01, z) * smooth(0.040, 0.058, z), np.maximum(0.8 * trunk * pale, head * np.maximum(smooth(0.046, 0.062, lz), smooth(-0.02, 0.01, ly)) * (lz > -0.07)))
        c = mix(c, ring, np.clip(small, 0, 1) * smooth(0.0082, 0.0050, d - 0.002 * k) * (self.ear(q) > 0.004))
        a = f.along(p, self.TAIL)
        c = mix(c, ring, 0.94 * tail * smooth(0.0, 0.4, np.sin(a * 2 * pi / 4.0 + 30 * rough)))
        c = mix(c, ink, tail * smooth(24.5, 26, a))
        # Ansiktet: lys snute, en lys flekk over øyet og under, og en mørk strek fra øyet og ned.
        pads = self.muzzle(l)
        c = mix(c, cream, head * smooth(1.14, 0.90, pads + 4 * rough))
        e = self.local(self.eye.at[None, :] if hasattr(self.eye.at, 'shape') else vec(*self.eye.at)[None, :])[0]
        for dx, dz, w, h in ((-0.002, 0.030, 0.024, 0.0095), (0.004, -0.030, 0.027, 0.012)):
            spot = np.hypot((lx - abs(e[0]) - dx) / w, (lz - e[2] - dz) / h)
            c = mix(c, cream, 0.85 * head * smooth(1.1, 0.8, spot + 3 * rough) * (n[:, 1] < 0.1))
        v = np.column_stack([lx, np.zeros_like(lx), lz])
        for a_, b_, w in (((0.012, 0.040), (0.020, 0.074), 0.0050), ((0.030, 0.050), (0.044, 0.080), 0.0050), ((0.066, 0.000), (0.112, -0.006), 0.0050), ((0.058, -0.026), (0.108, -0.038), 0.0048), ((0.0225, 0.004), (0.0185, -0.020), 0.0042)):
            c = mix(c, ring, 0.94 * head * smooth(0.0014, -0.0014, tube(v, [(a_[0], 0, a_[1]), (b_[0], 0, b_[1])], (w, 0.5 * w)) + 0.4 * rough) * (n[:, 1] < 0.35) * (pads > 1.1))
        return self.finish(p, n, o, c, head, trunk, cream, cream)


class Streifer(Flekket, Villkatt):
    """Trinn 2 av jaguaren: ung og sterk, lav og bred, med runde ører og de første hoggtennene."""
    name = 'jaguar-trinn2'
    HEAD, S, M = vec(0, -0.215, 0.330), 1.00, 0.018
    CHEST, WAIST, HIPS = (0, -0.105, 0.226), (0, 0.025, 0.222), (0, 0.130, 0.228)
    THICKS = (0.084, 0.070, 0.074)
    LEGS, SHINS, PAW = (0.048, 0.037, 0.032), (0.064, 0.043, 0.028, 0.029), 1.12
    TAIL = curve([(0, 0.180, 0.246), (0, 0.255, 0.252), (0, 0.325, 0.295), (0.004, 0.368, 0.370), (0.016, 0.405, 0.430), (0.034, 0.450, 0.435)])
    THICK = spread([0.026, 0.024, 0.023, 0.023, 0.025, 0.018])
    eyes = dict(start=(0.0370, -0.03, 0.010), out=0.40, up=0.02, wide=0.0200, tall=0.0160, deep=0.0055, slant=0.25)
    pupil, slit, lugs = 0.58, 0.74, 0.90
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.45, 0.35, 0.0, 0.55, 0, 0.026, 0.012, 0.0, 0
    night, spots = 0.0, 0.78


class Jaguar(Flekket, Jeger):
    """Trinn 3: bredere og tyngre enn jegeren, med det største bittet av alle kattedyr. Pelsen er blitt mørkere."""
    name = 'jaguar-trinn3'
    HEAD, S, M = vec(0, -0.292, 0.312), 0.98, 0.016
    CHEST, WAIST, HIPS = (0, -0.128, 0.250), (0, 0.050, 0.246), (0, 0.155, 0.250)
    THICKS = (0.090, 0.066, 0.076)
    FRONT = [(0.064, -0.130, 0.216), (0.070, -0.106, 0.120), (0.068, -0.132, 0.028)]
    BACK = [(0.054, 0.158, 0.228), (0.070, 0.108, 0.144), (0.066, 0.192, 0.078), (0.066, 0.166, 0.028)]
    LEGS, SHINS, PAW = (0.052, 0.038, 0.033), (0.070, 0.044, 0.029, 0.030), 1.16
    lugs, square, sock = 0.72, 1.14, 0
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.9, 0.35, 0.0, 1.0, 0, 0.036, 0.019, 0.45, 1
    night, spots = 0.42, 0.80


class Skygge(Flekket, Sabeltann):
    """Trinn 4: den svarte jaguaren. Tung over skuldrene, lavt hode, brede kjever, og rosetter som bare så vidt synes."""
    name = 'jaguar-trinn4'
    HEAD, S, M = vec(0, -0.338, 0.300), 1.06, 0.022
    CHEST, WAIST, HIPS = (0, -0.146, 0.266), (0, 0.056, 0.252), (0, 0.170, 0.254)
    THICKS = (0.108, 0.070, 0.084)
    FRONT = [(0.078, -0.146, 0.228), (0.086, -0.116, 0.126), (0.083, -0.148, 0.030)]
    BACK = [(0.060, 0.172, 0.232), (0.078, 0.116, 0.148), (0.074, 0.210, 0.082), (0.074, 0.182, 0.030)]
    LEGS, SHINS, PAW = (0.065, 0.046, 0.039), (0.080, 0.050, 0.032, 0.034), 1.34
    lugs, square, sock = 0.66, 1.22, 0
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 1.0, 0.45, 0.0, 1.18, 0, 0.054, 0.026, 0.9, 2
    night, spots = 1.0, 0.84


class Rust:
    """Den røde pandaen: rustrød med svarte bein, lyse flekker i ansiktet og ringer på halen. Den ender som et svart beist med glødende rygg."""
    IRIS = ((0.42, 0.10, 0.010), (1.0, 0.50, 0.04), (1.0, 0.80, 0.25))
    picture = Flekket.picture
    lobe, bristle = (0.86, 0.74, 0.58), (0.60, 0.115, 0.016)

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        l = self.local(q)
        lx, ly, lz = l.T
        night = self.night
        rough = 0.014 * (noise(p, 44, 3) - 0.5)
        rust, fire, coal, cream = vec(0.50, 0.105, 0.020) * (1 - 0.25 * night), vec(0.80, 0.24, 0.035), vec(0.030, 0.015, 0.013), vec(0.90, 0.79, 0.63) * (1 - 0.15 * night)
        head = smooth(0.012, -0.004, np.minimum(self.solid(p), self.ear(q))) * (ly < 0.075) * (lz > -0.125)
        body = 1 - head
        c = mix(rust * 0.72, rust * 1.20, smooth(-0.3, 0.8, n[:, 2]))
        c = mix(c, fire, 0.65 * smooth(0.42, 0.70, noise(p + 3, (60, 16, 30), 2)))
        tail = smooth(0.014, 0.002, tube(p, self.TAIL, self.THICK)) * (y > self.HIPS[1] + 0.055)
        trunk = body * (1 - tail)
        # Det svarte kryper opp fra beina og magen for hvert trinn, i spisse tunger som flammer.
        top = self.CHEST[2]
        tongues = 0.030 * np.sin(y * 88 + 2.5 * np.sin(y * 31)) + 0.05 * (noise(p + 8, (60, 60, 14), 2) - 0.5)
        line = 0.62 * top + 0.52 * top * night
        c = mix(c, coal, trunk * np.maximum(smooth(0.008, -0.008, z + 2 * rough - line - tongues * (0.4 + night)), smooth(-0.3, -0.65, n[:, 2])))
        if self.crest:
            c = mix(c, fire * 1.15, 0.9 * trunk * smooth(0.012, 0.001, self.ridge(q)) * smooth(0.0, 0.010, self.torso(q)) * smooth(0.40, 0.62, noise(p, (90, 40, 40), 2) + 0.12))
        a = f.along(p, self.TAIL)
        ring = smooth(-0.25, 0.25, np.sin((a + 24 * rough) * 2 * pi / 5.0))
        c = mix(c, mix(coal if night > 0.6 else vec(0.32, 0.055, 0.014), fire if night > 0.6 else vec(0.86, 0.50, 0.22), ring), tail)
        c = mix(c, coal, tail * smooth(24.5, 26, a))
        # Ansiktet: en maske. Lyst over øyet og i kinnet, og en mørk stripe fra øyet og ned.
        pads = self.muzzle(l)
        e = (self.eye.at - self.HEAD) / self.S
        v = np.column_stack([lx, np.zeros_like(lx), lz])
        face = head * (n[:, 1] < 0.45)
        c = mix(c, coal, 0.85 * night * head * smooth(-0.02, 0.05, ly))
        c = mix(c, cream, face * smooth(0.002, -0.002, tube(v, [(e[0] - 0.016, 0, e[2] + 0.018), (e[0] + 0.022, 0, e[2] + 0.040)], (0.0090, 0.0050)) + 0.6 * rough))
        c = mix(c, cream, face * smooth(0.002, -0.002, tube(v, [(0.050, 0, -0.030), (0.080, 0, -0.012), (0.100, 0, 0.012)], (0.0170, 0.0135, 0.0030)) + 0.6 * rough))
        c = mix(c, cream, head * smooth(1.14, 0.90, pads + 4 * rough))
        c = mix(c, coal, 0.92 * face * (pads > 1.1) * smooth(0.002, -0.002, tube(v, [(e[0] + 0.004, 0, e[2] - 0.006), (e[0] + 0.008, 0, e[2] - 0.034), (e[0] + 0.016, 0, e[2] - 0.062)], (0.0100, 0.0088, 0.0040)) + 0.5 * rough))
        return self.finish(p, n, o, c, head, trunk, cream, cream)


class Raner(Rust, Villkatt):
    """Trinn 2 av den røde pandaen: en frekk raner, lav og rask, med kraftig hale."""
    name = 'panda-trinn2'
    HEAD, S, M = vec(0, -0.205, 0.322), 1.00, 0.008
    CHEST, WAIST, HIPS = (0, -0.098, 0.216), (0, 0.025, 0.214), (0, 0.125, 0.216)
    THICKS = (0.084, 0.078, 0.080)
    LEGS, SHINS, PAW = (0.047, 0.037, 0.032), (0.060, 0.042, 0.030, 0.030), 1.12
    TAIL = curve([(0, 0.175, 0.232), (0, 0.255, 0.236), (0, 0.330, 0.282), (0.006, 0.372, 0.365), (0.014, 0.398, 0.440), (0.020, 0.430, 0.490)])
    THICK = spread([0.034, 0.048, 0.058, 0.060, 0.048, 0.014])
    eyes = dict(start=(0.0370, -0.03, 0.010), out=0.42, up=0.02, wide=0.0195, tall=0.0160, deep=0.0055, slant=0.28)
    pupil, slit, lugs = 0.58, 0.85, 0.92
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.45, 0.95, 0.0, 0.45, 0, 0.024, 0.016, 0.0, 0
    night, sock = 0.10, 0


class Herjer(Rust, Jeger):
    """Trinn 3: som en jerv, bred og hissig, med lange klør. Det svarte har krøpet opp over sidene."""
    name = 'panda-trinn3'
    HEAD, S, M = vec(0, -0.275, 0.300), 1.02, 0.008
    CHEST, WAIST, HIPS = (0, -0.120, 0.236), (0, 0.045, 0.240), (0, 0.145, 0.240)
    THICKS = (0.094, 0.082, 0.086)
    FRONT = [(0.066, -0.122, 0.204), (0.078, -0.098, 0.114), (0.074, -0.126, 0.028)]
    BACK = [(0.056, 0.148, 0.218), (0.076, 0.100, 0.138), (0.072, 0.180, 0.074), (0.072, 0.154, 0.028)]
    LEGS, SHINS, PAW = (0.056, 0.043, 0.037), (0.072, 0.048, 0.033, 0.033), 1.26
    TAIL = curve([(0, 0.205, 0.258), (0, 0.285, 0.240), (0, 0.370, 0.238), (0.004, 0.450, 0.268), (0.012, 0.515, 0.325), (0.020, 0.570, 0.380)])
    THICK = spread([0.036, 0.050, 0.060, 0.062, 0.048, 0.012])
    lugs, square, sock, pupil, slit = 0.86, 1.08, 0, 0.56, 0.50
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.9, 1.05, 0.0, 1.0, 0, 0.034, 0.032, 0.35, 1
    night = 0.50


class Ildbeist(Rust, Sabeltann):
    """Trinn 4: ildbeistet. Svart med glødende rygg og hale, enorme klør og en kjeve som knuser bein."""
    name = 'panda-trinn4'
    HEAD, S, M = vec(0, -0.318, 0.298), 1.12, 0.010
    CHEST, WAIST, HIPS = (0, -0.138, 0.262), (0, 0.055, 0.250), (0, 0.160, 0.246)
    THICKS = (0.114, 0.084, 0.092)
    FRONT = [(0.082, -0.140, 0.222), (0.098, -0.108, 0.124), (0.092, -0.144, 0.030)]
    BACK = [(0.060, 0.164, 0.224), (0.082, 0.110, 0.144), (0.078, 0.200, 0.080), (0.078, 0.172, 0.030)]
    LEGS, SHINS, PAW = (0.068, 0.052, 0.045), (0.080, 0.054, 0.037, 0.037), 1.50
    TAIL = curve([(0, 0.225, 0.266), (0, 0.310, 0.240), (0, 0.400, 0.226), (0.004, 0.490, 0.252), (0.012, 0.565, 0.315), (0.020, 0.625, 0.385)])
    THICK = spread([0.040, 0.054, 0.064, 0.066, 0.050, 0.010])
    lugs, square, sock, pupil, slit = 0.80, 1.18, 0, 0.52, 0.34
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 1.0, 1.25, 0.0, 1.15, 11, 0.050, 0.046, 0.85, 2
    night = 0.95


class Stripet:
    """Tapiren: mørk brun med lyse striper og prikker, og snabel. Den får støttenner, pigger langs ryggen og hud som panser."""
    IRIS = ((0.34, 0.035, 0.010), (0.95, 0.26, 0.04), (1.0, 0.60, 0.20))
    picture = Flekket.picture
    lobe = (0.050, 0.026, 0.018)
    tusk, thorns = 0.05, 0

    def upper(self, l):
        """Som på rovkattene, men med kort snabel foran."""
        M = self.M
        d = super().upper(l)
        return join(d, tube(l, [(0, -0.070 - 0.5 * M, 0.000), (0, -0.112 - M, -0.006), (0, -0.140 - M, -0.022), (0, -0.152 - M, -0.042)], (0.030, 0.0265, 0.0215, 0.0180)), 0.012)

    def nose(self, q):
        l, M = self.local(q), self.M
        return self.S * ball(l, (0, -0.1640 - M, -0.0400), (0.0150, 0.0070, 0.0130))

    def spikes(self):
        out, M, S, H = super().spikes(), self.M, self.S, self.HEAD
        def add(bone, a, b, bow, r, claw=0):
            for m in (1, -1) if abs(a[0]) > 0.002 else (1,):
                flip = vec(m, 1, 1)
                name = bone
                out.append((name, vec(*a) * flip, vec(*b) * flip, vec(*bow) * flip, r, claw))
        T, w = self.tusk, self.square
        a = H + S * self.opened((0.024 * w, -0.074 - M, -0.058))
        add('Kjeve', a, a + vec(0.42 * T, -0.35 * T, 0.95 * T) * S, vec(0.16 * T, -0.14 * T, 0), S * (0.0055 + 0.09 * T))
        b = H + S * vec(0.030 * w, -0.050 - M, -0.046)
        if T > 0.07:
            add('Hode', b, b + vec(0.34 * T, -0.16 * T, 0.40 * T) * S, vec(0.10 * T, 0, -0.10 * T), S * (0.004 + 0.06 * T))
        # Pigger i to rader langs ryggen, størst over skuldrene.
        n = self.thorns
        for k in range(n):
            t = k / max(1, n - 1)
            y = self.HEAD[1] + 0.07 + (self.HIPS[1] + 0.02 - self.HEAD[1] - 0.07) * t
            x = 0.020 + 0.012 * sin(pi * min(1, 1.3 * t))
            span = self.THICKS[0] * (1 - t) + self.THICKS[2] * t
            z = np.interp(y, [self.HEAD[1], self.CHEST[1], self.WAIST[1], self.HIPS[1]], [H[2] + 0.055 * S, self.CHEST[2] + 1.0 * self.THICKS[0], self.WAIST[2] + 0.95 * self.THICKS[1], self.HIPS[2] + 0.94 * self.THICKS[2]])
            high = self.long * (0.45 + 0.55 * sin(pi * min(1, 0.25 + 0.75 * t) ** 1.2))
            add('Bryst' if y < 0.02 else 'Bakkropp', (x, y, z - 0.014), (1.7 * x, y + 0.45 * high, z - 0.014 + high), (0, -0.10 * high, 0.06 * high), 0.0075 + 0.11 * high)
        return out

    def colour(self, p, n, o):
        q = mirror(p)
        x, y, z = q.T
        l = self.local(q)
        lx, ly, lz = l.T
        night = self.night
        rough = 0.012 * (noise(p, 46, 3) - 0.5)
        brown, cream, coal = mix(np.ones((1, 3), np.float32) * vec(0.205, 0.080, 0.036), vec(0.070, 0.052, 0.050), np.array([night], np.float32))[0], vec(0.93, 0.80, 0.56) * (1 - 0.12 * night), vec(0.024, 0.016, 0.015)
        head = smooth(0.012, -0.004, np.minimum(self.solid(p), self.ear(q))) * (ly < 0.075) * (lz > -0.125)
        tail = smooth(0.014, 0.002, tube(p, self.TAIL, self.THICK)) * (y > self.HIPS[1] + 0.055)
        trunk = (1 - head) * (1 - tail)
        c = mix(brown * 0.60, brown * 1.40, smooth(-0.5, 0.8, n[:, 2] + 0.5 * (noise(p, (30, 12, 20), 2) - 0.5)))
        # Huden sprekker opp i plater.
        d, k = cells(p + 0.2, 0.034)
        c = c * (1 - night * 0.42 * smooth(0.36, 0.56, d) + 0.16 * night * (k - 0.5))[:, None]
        mid = self.CHEST[2] - 0.010
        turn = np.arctan2(x, z - mid) / 0.31
        row = np.floor(turn + 0.5)
        off = np.abs(turn - row) * 0.031 + 0.45 * np.abs(rough)
        wave = np.sin(y * (46 + 9 * np.sin(row * 2.3)) + row * 2.6 + 1.3 * np.sin(y * 19 + row))
        long = np.where(row.astype(int) % 2 == 1, smooth(0.10, 0.45, wave), smooth(-0.80, -0.45, wave))
        side = trunk * (row >= 1) * (row <= 6) * smooth(0.10, 0.12, z) * smooth(self.CHEST[1] - 0.10, self.CHEST[1] - 0.07, y)
        c = mix(c, cream, (1 - 0.35 * night) * side * long * smooth(0.0085 - 0.002 * night, 0.0058 - 0.002 * night, off))
        legs = trunk * smooth(0.120, 0.100, z) * smooth(0.040, 0.050, z)
        d, k = cells(p + 0.31, 0.036)
        c = mix(c, cream, (1 - 0.6 * night) * legs * smooth(0.0075, 0.0050, d * 0.036 + 0.4 * rough))
        c = mix(c, coal, trunk * smooth(0.060, 0.030, z))
        v = np.column_stack([lx, np.zeros_like(lx), lz])
        for k in range(3):                                              # tre lyse streker i kinnet, som krigsmaling
            c = mix(c, cream, 0.95 * head * (n[:, 1] < 0.45) * smooth(0.0014, -0.0014, tube(v, [(0.056, 0, 0.004 - 0.020 * k), (0.104, 0, 0.012 - 0.026 * k)], (0.0052, 0.0014)) + 0.4 * rough))
        fold = smooth(0.35, 0.0, np.abs((ly / 0.012) % 1 - 0.5) * 2) * (ly < -0.098 - self.M) * (lz > -0.05)
        c = c * (1 - 0.30 * fold * head)[:, None]
        return self.finish(p, n, o, c, head, trunk, cream, vec(0.62, 0.42, 0.30) * (1 - 0.45 * night))

    def muzzle(self, l):
        return np.full(len(l), 9, np.float32)


class Villsvin(Stripet, Villkatt):
    """Trinn 2 av tapiren: hissig og bredbeint, med de første støttennene."""
    name = 'tapir-trinn2'
    HEAD, S, M = vec(0, -0.205, 0.318), 0.98, 0.020
    CHEST, WAIST, HIPS = (0, -0.095, 0.232), (0, 0.025, 0.224), (0, 0.120, 0.230)
    THICKS = (0.096, 0.092, 0.092)
    LEGS, SHINS, PAW = (0.050, 0.039, 0.034), (0.060, 0.043, 0.033, 0.032), 1.02
    TAIL, THICK = curve([(0, 0.190, 0.262), (0, 0.215, 0.258), (0, 0.240, 0.246), (0, 0.258, 0.228), (0, 0.270, 0.208), (0, 0.276, 0.190)]), spread([0.020, 0.015, 0.011, 0.009, 0.010, 0.006])
    eyes = dict(start=(0.0370, -0.03, 0.010), out=0.46, up=0.02, wide=0.0185, tall=0.0145, deep=0.0050, slant=0.28)
    pupil, slit, lugs = 0.58, 0.9, 0.85
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.45, 0.10, 0.0, 0.5, 0, 0.012, 0.006, 0.0, 0
    night, sock, tusk, thorns, long = 0.15, 0, 0.042, 0, 0


class Piggrygg(Stripet, Jeger):
    """Trinn 3: piggryggen. Tung foran, med støttenner som krummer seg opp og pigger som bryter gjennom huden."""
    name = 'tapir-trinn3'
    HEAD, S, M = vec(0, -0.262, 0.290), 1.02, 0.030
    CHEST, WAIST, HIPS = (0, -0.112, 0.250), (0, 0.040, 0.236), (0, 0.140, 0.236)
    THICKS = (0.108, 0.090, 0.090)
    FRONT = [(0.072, -0.114, 0.206), (0.080, -0.094, 0.114), (0.078, -0.114, 0.028)]
    BACK = [(0.058, 0.144, 0.216), (0.076, 0.098, 0.138), (0.072, 0.172, 0.074), (0.072, 0.150, 0.028)]
    LEGS, SHINS, PAW = (0.060, 0.045, 0.039), (0.072, 0.048, 0.034, 0.034), 1.18
    TAIL, THICK = curve([(0, 0.210, 0.262), (0, 0.240, 0.256), (0, 0.268, 0.240), (0, 0.290, 0.216), (0, 0.304, 0.190), (0, 0.312, 0.165)]), spread([0.022, 0.016, 0.012, 0.010, 0.012, 0.006])
    lugs, square, pupil, slit = 0.70, 1.16, 0.55, 0.55
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 0.9, 0.10, 0.0, 1.1, 0, 0.020, 0.013, 0.45, 1
    night, sock, tusk, thorns, long = 0.55, 0, 0.080, 7, 0.042


class Kolossen(Stripet, Sabeltann):
    """Trinn 4: kolossen. Et panser på fire bein, med fire støttenner og en vegg av pigger."""
    name = 'tapir-trinn4'
    low, high, step, triangles = (-0.24, -0.66, -0.01), (0.24, 0.50, 0.62), 0.0042, 9500
    HEAD, S, M = vec(0, -0.302, 0.282), 1.14, 0.034
    CHEST, WAIST, HIPS = (0, -0.128, 0.278), (0, 0.050, 0.250), (0, 0.155, 0.242)
    THICKS = (0.130, 0.098, 0.096)
    FRONT = [(0.090, -0.130, 0.224), (0.104, -0.106, 0.124), (0.100, -0.130, 0.030)]
    BACK = [(0.062, 0.160, 0.220), (0.082, 0.108, 0.142), (0.078, 0.192, 0.078), (0.078, 0.166, 0.030)]
    LEGS, SHINS, PAW = (0.076, 0.056, 0.049), (0.082, 0.054, 0.038, 0.038), 1.42
    TAIL, THICK = curve([(0, 0.225, 0.268), (0, 0.258, 0.262), (0, 0.290, 0.244), (0, 0.315, 0.218), (0, 0.332, 0.188), (0, 0.342, 0.158)]), spread([0.024, 0.018, 0.014, 0.012, 0.015, 0.006])
    lugs, square, pupil, slit = 0.62, 1.24, 0.50, 0.36
    brow, ruff, tufts, hump, crest, fangs, claws, dark, scars = 1.0, 0.10, 0.0, 1.25, 0, 0.026, 0.018, 0.9, 2
    night, sock, tusk, thorns, long = 0.95, 0, 0.122, 9, 0.072


def horn(a, b, bow, r, around=7, rings=5):
    """En spiss, bøyd kjegle fra a til b. Svarer med punkter, flater og hvor langt ut hvert punkt er."""
    way = (b - a) / np.linalg.norm(b - a)
    u = np.cross(way, vec(0, 0, 1) if abs(way[2]) < 0.9 else vec(0, 1, 0))
    u /= np.linalg.norm(u)
    w = np.cross(way, u)
    points, out = [], []
    for i in range(rings):
        t = i / rings
        c = a + (b - a) * t + bow * 4 * t * (1 - t)
        for k in range(around):
            g = 2 * pi * k / around
            points.append(c + (u * cos(g) + w * sin(g)) * r * (1 - t) ** 0.62)
            out.append(t)
    points.append(b)
    out.append(1)
    faces = []
    for i in range(rings - 1):
        for k in range(around):
            p0, p1 = i * around + k, i * around + (k + 1) % around
            faces += [(p0, p1, p1 + around), (p0, p1 + around, p0 + around)]
    faces += [((rings - 1) * around + k, (rings - 1) * around + (k + 1) % around, rings * around) for k in range(around)]
    return np.array(points, np.float32), faces, np.array(out, np.float32)


def build(kind, folder, size=1024):
    s.clean()
    pet = kind()
    bones, far = d_.pieces(pet)
    jawed = hasattr(pet, 'lower')                                      # frosken og blekkspruten har ingen kjeve som åpner seg
    at = pet.HEAD + pet.S * HINGE if jawed else None
    if jawed:
        bones.append(('Kjeve', tuple(map(float, at)), tuple(map(float, at + vec(0, -0.08, -0.03))), 'Hode'))
    rig = s.rig_of(bones)
    points, faces = f.surface(pet.shape, pet.low, pet.high, pet.step)
    body = f.make_mesh('Kropp', points, faces, pet.triangles, 46)
    # Bildet får en stripe nederst til tenner og klør.
    mesh = body.data
    uv = np.empty(len(mesh.loops) * 2, np.float32)
    mesh.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    uv[:, 1] = STRIP + 0.012 + uv[:, 1] * (1 - STRIP - 0.012)
    mesh.uv_layers.active.data.foreach_set('uv', uv.ravel())
    image = f.paint(body, size, pet.shape, pet.colour)
    wide, high = np.meshgrid((np.arange(size) + 0.5) / size, np.arange(int(STRIP * size)))
    t = np.clip(2 * (wide % 0.5), 0, 1)
    bone_ = mix(np.ones(t.shape + (3,), np.float32) * vec(0.50, 0.33, 0.15), vec(0.95, 0.90, 0.76), smooth(0.0, 0.45, t))
    claw = mix(np.ones(t.shape + (3,), np.float32) * vec(0.10, 0.070, 0.055), vec(0.36, 0.30, 0.25), smooth(0.2, 1.0, t))
    image[:int(STRIP * size)] = np.where((wide < 0.5)[..., None], bone_, claw)
    weights = d_.weigh(pet, body, far)
    # Hele poten følger foten. Ellers henger klørne igjen når den løftes.
    spot, foot = f.points_of(body.data), pet.FRONT[-1] if jawed else vec(0, 0, -1)
    grip = smooth(foot[2] + 0.030, foot[2] + 0.004, spot[:, 2]) * smooth(0.075, 0.045, spot[:, 1] - foot[1])
    for side, m in (('L', 1), ('R', -1)):
        if not jawed:
            break
        on = grip * (spot[:, 0] * m > 0)
        weights = {k: w * (1 - on) for k, w in weights.items()}
        weights[f'Pote.{side}'] = weights[f'Pote.{side}'] + on
    p = f.points_of(mesh)
    if jawed:
        l = pet.local(mirror(p))
        jaw = smooth(0.0035, -0.0035, pet.lower(l) - pet.upper(l)) * smooth(HINGE[1] + 0.004, HINGE[1] - 0.026, l[:, 1]) * smooth(0.02, 0.008, pet.lower(l))
        weights['Kjeve'] = weights['Hode'] * jaw
        weights['Hode'] = weights['Hode'] * (1 - jaw)
    # Tennene og klørne legges til i samme flate.
    more, tris, spots, owner = [p], [list(q.vertices) for q in mesh.polygons], [uv], []
    n = len(p)
    for bone, a, b, bow, r, claw_ in pet.spikes():
        points, faces, out = horn(a, b, bow, r)
        more.append(points)
        owner.append((bone, n, len(points)))
        for q in faces:
            tris.append([n + k for k in q])
            spots.append(np.array([[0.5 * claw_ + 0.02 + 0.46 * out[k], 0.5 * STRIP] for k in q], np.float32))
        n += len(points)
    fresh = bpy.data.meshes.new('Kropp')
    fresh.from_pydata(np.concatenate(more).tolist(), [], tris)
    fresh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(spots).ravel())
    fresh.shade_smooth()
    body.data = fresh
    full = {k: np.concatenate([w, np.zeros(n - len(p), np.float32)]) for k, w in weights.items()}
    for bone, first, count in owner:
        full.setdefault(bone, np.zeros(n, np.float32))[first:first + count] = 1
    fresh.materials.append(f.material(f'{pet.name} pels', image=f.picture(f'{pet.name} pels', np.clip(image, 0, 1) ** (1 / 2.2)), rough=0.5))
    thick = np.full(n, 0.8, np.float32)
    thick[len(p):] = 0.25
    fresh.attributes.new('_STREK', 'FLOAT', 'POINT').data.foreach_set('value', thick)
    f.bind(body, rig, full)
    points, faces, spots = pet.eye.mesh()
    mesh = bpy.data.meshes.new('Hodet øyne')
    mesh.from_pydata(points.tolist(), [], [list(map(int, q)) for q in faces])
    corner = np.array([k.vertex_index for k in mesh.loops])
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
    print(pet.name, len(body.data.polygons), 'trekanter. Øyet:', np.round(pet.eye.at, 3), 'hodet:', pet.HEAD if jawed else '', flush=True)


ALL = [Villkatt, Jeger, Sabeltann, Streifer, Jaguar, Skygge, Raner, Herjer, Ildbeist, Villsvin, Piggrygg, Kolossen]

if __name__ == '__main__':
    out = os.path.abspath(sys.argv[1])
    os.makedirs(out, exist_ok=True)
    for kind in ALL:
        if len(sys.argv) < 3 or kind.name in sys.argv[2:]:
            build(kind, out)
