"""Tingene på bunnen av havet: skjelettet, apehodet i stein, det havarerte romskipet, porten og steinene.

Kjøres med Python (pip install numpy scipy scikit-image fast-simplification):
    python3 verden/verktoy/dypet.py [navn ...]
Lager modeller/dypet.glb. Formene bygges av myke kuler, stenger og flater som smelter sammen, og alt er laget her.
Fargen i hjørnene: r er hvor lyst det er (delt på 1,5), g er hvor mye lys som slipper til, b er stoffet (0 stein og bein, 0,5 metall, 1 glass), og a er hvor mye den lyser selv.
"""
import json, math, os, struct, sys
import numpy as np
from fast_simplification import simplify
from scipy import ndimage
from skimage.measure import marching_cubes

HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(4)


def smooth_noise(shape, size, octaves=3):
    """Tilfeldige klumper omtrent size ruter store, fra rundt -1 til 1."""
    out = np.zeros(shape, 'f4')
    for o in range(octaves):
        s = max(size / 2 ** o, 1.5)
        small = rng.standard_normal([int(n / s) + 4 for n in shape]).astype('f4')
        grid = [np.linspace(0, n / s, n, dtype='f4') + 1 for n in shape]
        for axis, at in enumerate(grid):  # en akse om gangen er mye raskere enn alle tre
            low = np.minimum(at.astype(int), small.shape[axis] - 2)
            t = at - low
            t = (t * t * (3 - 2 * t)).reshape([-1 if a == axis else 1 for a in range(3)])
            small = np.take(small, low, axis) * (1 - t) + np.take(small, low + 1, axis) * t
        out += small * 0.5 ** o
    return out * 0.7


class Clay:
    """En blokk med leire. d er avstanden til flaten i hver rute, og paint er lyshet, stoff og glød."""

    def __init__(self, low, high, step):
        self.low, self.step = np.array(low, 'f4'), step
        self.axes = [np.arange(a, b, step, dtype='f4') for a, b in zip(low, high)]
        self.shape = tuple(len(a) for a in self.axes)
        self.d = np.full(self.shape, 9.0, 'f4')
        self.paint = np.zeros((*self.shape, 3), 'f4')
        self.paint[..., 0] = 1

    def near(self, low, high, wide=0.8):
        cut = tuple(slice(max(0, int((a - wide - l) / self.step)), max(1, int((b + wide - l) / self.step) + 2)) for a, b, l in zip(low, high, self.low))
        x, y, z = (a[c].reshape([-1 if i == k else 1 for i in range(3)]) for k, (a, c) in enumerate(zip(self.axes, cut)))
        return cut, x, y, z

    def put(self, cut, d, soft=0.2, paint=None):
        old = self.d[cut]
        if paint is not None: self.paint[cut][d < np.minimum(old, 0.07)] = paint
        h = np.maximum(soft - np.abs(old - d), 0) / soft if soft else 0
        self.d[cut] = np.minimum(old, d) - h * h * soft / 4

    def dig(self, cut, d, soft=0.1, paint=None):
        old, d = self.d[cut], -d
        if paint is not None: self.paint[cut][(d > old - 0.12) & (d > -0.12)] = paint
        h = np.maximum(soft - np.abs(old - d), 0) / soft if soft else 0
        self.d[cut] = np.maximum(old, d) + h * h * soft / 4

    def ball(self, at, r, dig=False, **more):
        r = np.broadcast_to(np.array(r, 'f4'), 3)
        cut, x, y, z = self.near(np.array(at) - r, np.array(at) + r)
        v = [(c - a) / b for c, a, b in zip((x, y, z), at, r)]
        k0 = np.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
        k1 = np.sqrt((v[0] / r[0]) ** 2 + (v[1] / r[1]) ** 2 + (v[2] / r[2]) ** 2)
        (self.dig if dig else self.put)(cut, k0 * (k0 - 1) / np.maximum(k1, 1e-4), **more)

    def rod(self, points, radii, flat=None, dig=False, **more):
        """En stang gjennom punktene. flat er (retning, hvor smal den er den veien)."""
        points = np.array(points, 'f4')
        radii = np.broadcast_to(np.array(radii, 'f4'), len(points))
        for a, b, ra, rb in zip(points, points[1:], radii, radii[1:]):
            r = max(ra, rb)
            cut, x, y, z = self.near(np.minimum(a, b) - r, np.maximum(a, b) + r, 0.5)
            ab = b - a
            v = [x - a[0], y - a[1], z - a[2]]
            t = np.clip((v[0] * ab[0] + v[1] * ab[1] + v[2] * ab[2]) / max(float(ab @ ab), 1e-6), 0, 1)
            v = [c - t * k for c, k in zip(v, ab)]
            extra = 0
            if flat is not None:
                n, thin = np.array(flat[0], 'f4'), flat[1]
                extra = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) ** 2 * (1 / thin ** 2 - 1)
            d = np.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2 + extra) - (ra + (rb - ra) * t)
            (self.dig if dig else self.put)(cut, d, **more)

    def box(self, at, half, turn=None, round_=0.06, dig=False, **more):
        at, half = np.array(at, 'f4'), np.array(half, 'f4')
        turn = np.eye(3) if turn is None else turn
        wide = np.abs(turn) @ half
        cut, x, y, z = self.near(at - wide, at + wide, 0.5)
        v = [x - at[0], y - at[1], z - at[2]]
        q = [np.abs(sum(v[i] * turn[i, k] for i in range(3))) - half[k] + round_ for k in range(3)]
        d = np.sqrt(sum(np.maximum(c, 0) ** 2 for c in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - round_
        (self.dig if dig else self.put)(cut, d, **more)

    def everywhere(self):
        return np.meshgrid(*self.axes, indexing='ij', sparse=True)

    def rough(self, much, size, octaves=3):
        self.d += much * smooth_noise(self.shape, size / self.step, octaves)

    def mesh(self, count, ground=True):
        if ground:  # det som ligger under bunnen, ses aldri
            _, y, _ = self.everywhere()
            self.d = np.maximum(self.d, -(y + 0.3))
        d = np.pad(self.d, 1, constant_values=1)
        p, faces, _, _ = marching_cubes(d, 0)
        print(f'  {len(faces)} trekanter før forenkling')
        for hard in (5, 7, 9):  # noen former må presses hardere for å komme ned i antall
            p, faces = simplify(p.astype('f4'), faces.astype('i4'), target_count=count, agg=hard)
            if len(faces) < count * 1.2: break
        at = p.T - 1
        slope = [ndimage.map_coordinates(g, at, order=1, mode='nearest') for g in np.gradient(ndimage.gaussian_filter(self.d, 0.7))]
        n = np.stack(slope, 1)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        # Vendt slik at utsiden er forsiden.
        across = np.cross(p[faces[:, 1]] - p[faces[:, 0]], p[faces[:, 2]] - p[faces[:, 0]])
        if (across * n[faces[:, 0]]).sum() < 0: faces = faces[:, ::-1]
        place = at.T * self.step + self.low
        # Hvor mye lys som slipper til: hvor langt det er til nærmeste flate når man går ut fra denne.
        light = np.ones(len(p), 'f4')
        for far, much in ((0.12, 0.5), (0.35, 0.6), (0.9, 0.7), (1.8, 0.5)):
            there = at + n.T * far / self.step
            free = ndimage.map_coordinates(self.d, there, order=1, mode='constant', cval=far)
            if ground: free = np.minimum(free, place[:, 1] + n[:, 1] * far + 0.12)
            light *= 1 - much * (1 - np.clip(free / far, 0, 1))
        paint = np.stack([ndimage.map_coordinates(self.paint[..., k], at, order=0, mode='nearest') for k in range(3)], 1)
        colour = np.stack([paint[:, 0] / 1.5, light, paint[:, 1], paint[:, 2]], 1)
        return place.astype('f4'), n, np.clip(colour, 0, 1), faces.astype('u4')


def turned(x=0, y=0, z=0):
    (a, b), (c, d), (e, f) = ((math.cos(t), math.sin(t)) for t in (x, y, z))
    return np.array([[1, 0, 0], [0, a, -b], [0, b, a]]) @ np.array([[c, 0, d], [0, 1, 0], [-d, 0, c]]) @ np.array([[e, -f, 0], [f, e, 0], [0, 0, 1]])


def whale():
    """Noe som var tjue meter langt. Ribbeina går ned i sanden, og man svømmer inn mellom dem."""
    c = Clay((-4.6, -0.4, -16.5), (4.6, 6.6, 12.6), 0.065)
    spine = lambda k: np.array([math.sin(k * 2.4) * 1.6, 4.3 * math.sin(min(1, k * 1.25) * math.pi * 0.62) + 0.5, (k - 0.42) * 21])
    for i in range(30):
        k = i / 29
        p, on = spine(k), spine(k + 0.01) - spine(k)
        on /= np.linalg.norm(on)
        s = 1 - 0.68 * k
        c.rod([p - on * 0.24, p, p + on * 0.24], [0.36 * s, 0.27 * s, 0.36 * s], soft=0.08)
        lean = 0.25 + 0.3 * rng.random()
        if i not in (4, 13, 19): c.rod([p + (0, 0.2 * s, 0), p + (0, 0.75 * s, lean * 0.6), p + (0, 1.15 * s, lean)], [0.17 * s, 0.12 * s, 0.17 * s], flat=((1, 0, 0), 0.5), soft=0.14)
        for side in (-1, 1): c.rod([p, p + (side * 0.8 * s, 0.02, 0.1)], [0.16 * s, 0.1 * s], flat=((0, 1, 0), 0.5), soft=0.14)
    for i in range(11):
        p = spine(0.13 + i * 0.05)
        r = 2.0 + 1.1 * math.sin((i + 0.6) / 11 * math.pi)
        for side in (-1, 1):
            wild = rng.random(3) - 0.5
            end = 1.75
            if (i, side) == (7, 1): end = 0.55                                     # ett ribbein er brukket
            arc = [p + (side * (r + 0.2 * wild[0]) * math.sin(a), (math.cos(a) - 1) * (p[1] + 0.25), (0.9 + wild[1] * 0.5) * math.sin(a * 0.75) ** 2) for a in np.linspace(0.05, end, 11)]
            c.rod(arc, np.interp(np.linspace(0, 1, 11), [0, 0.12, 0.6, 1], [0.21, 0.13, 0.15, 0.1]), soft=0.1)
    c.rod([(2.2, 0.12, 0.2), (3.0, 0.3, 1.1), (3.4, 0.2, 2.2), (3.3, 0.05, 3.2)], [0.13, 0.15, 0.14, 0.09], soft=0.05)
    # Hodeskallen: bred bak, og en lang, spiss snute med åpne kjever.
    h = spine(0.02) + (0, 0.3, 0)
    b = lambda x, y, z: (h[0] + x, h[1] + y, h[2] + z)
    c.ball(b(0, 0.35, -1.5), (1.35, 0.95, 1.35), soft=0.3)
    c.ball(b(0, 0.75, -1.1), (0.75, 0.75, 0.9), soft=0.5)
    c.rod([b(0, 0.25, -2.2), b(0, 0.12, -4.2), b(0, -0.15, -6.2)], [0.72, 0.42, 0.14], flat=((0, 1, 0), 0.55), soft=0.5)
    c.rod([b(0, 0.5, -2.6), b(0, 0.32, -4.4), b(0, 0, -6)], [0.16, 0.12, 0.05], soft=0.3)
    for side in (-1, 1):
        c.rod([b(side * 0.6, 0.35, -2), b(side * 1.35, 0.2, -1.7), b(side * 1.5, 0.05, -0.8)], [0.22, 0.2, 0.26], soft=0.25)
        c.ball(b(side * 1.12, 0.12, -2.1), (0.5, 0.36, 0.46), dig=True, soft=0.12, paint=(0.25, 0, 0.0))
        c.ball(b(side * 0.62, 0.06, -2.1), 0.2, soft=0.05, paint=(0.3, 0, 0.45))
        c.ball(b(side * 0.24, 0.66, -2.75), (0.13, 0.3, 0.42), dig=True, soft=0.1, paint=(0.3, 0, 0))
        c.rod([b(side * 1.4, -0.35, -0.9), b(side * 1.5, -0.75, -2.4), b(side * 0.95, -0.95, -4.4), b(side * 0.18, -0.85, -6.1)], [0.3, 0.26, 0.2, 0.12], soft=0.12)
        for i in range(15):                                                        # tennene
            t = i / 14
            x, z = side * (1.12 - 0.95 * t), -3.0 - 3.0 * t
            c.rod([b(x * 0.55, 0.0 - 0.18 * t, z), b(x * 0.58, -0.32 - 0.16 * t, z)], [0.085, 0.025], soft=0.05)
            c.rod([b(side * (1.36 - 1.1 * t), -0.68 - 0.12 * math.sin(t * 3), z), b(side * (1.32 - 1.1 * t), -0.4 - 0.12 * t, z)], [0.08, 0.025], soft=0.05)
        # Luffen: overarm, underarm og fingre som ligger på bunnen.
        a = spine(0.15)
        w = [a + (side * 1.5, -a[1] * 0.45, 0.2), a + (side * 2.2, -a[1] + 0.55, 0.5)]
        c.rod(w, [0.27, 0.2], soft=0.1)
        for j in range(2): c.rod([w[1], w[1] + (side * 0.5, -0.28, 0.75 + 0.35 * j)], [0.13, 0.11], soft=0.08)
        for j in range(4):
            q = w[1] + (side * 0.55, -0.3, 0.8 + 0.16 * j)
            for m in range(4 - (j == 0)):
                e = q + np.array([side * (0.36 - 0.1 * j), -0.03, 0.22 + 0.1 * j]) * (1 - 0.13 * m)
                c.rod([q * 0.94 + e * 0.06, q * 0.5 + e * 0.5, e * 0.92 + q * 0.08], [0.1, 0.065, 0.095], soft=0.02)
                q = e
    c.rough(0.008, 0.35)
    return c.mesh(26000)


def idol():
    """Et apehode i stein, ti meter høyt, som noen har hugget for lenge siden. Øynene lyser fortsatt."""
    c = Clay((-5, -0.4, -4.8), (5, 10.8, 5.2), 0.058)
    x, y, z = c.everywhere()
    pair = (-1, 1)
    c.ball((0, 6.0, -0.7), (3.15, 3.5, 3.1))
    c.ball((0, 8.7, -1.1), (1.1, 1.5, 2.1), soft=1.6)                              # kammen på hodet
    c.ball((0, 0.7, -0.6), (3.2, 2.0, 2.7), soft=1.2)
    c.ball((0, 5.2, 0.9), (2.55, 2.7, 1.7), soft=0.6)
    for s in pair: c.ball((s * 2.15, 3.7, 0.7), (1.25, 1.9, 1.45), soft=0.8)
    # Pels hugget som striper ut fra ansiktet.
    ring = np.sqrt((x / 2.55) ** 2 + ((y - 4.75) / 3.05) ** 2)
    fur = np.clip((ring - 1.0) * 5, 0, 1) + np.clip((-z + 0.2) * 1.5, 0, 1) * (ring <= 1.2)
    turn = np.arctan2(y - 4.4, x)
    wave = np.abs(np.sin(turn * 21 + 1.1 * np.sin(ring * 6 + turn * 3)))
    c.d += 0.11 * np.clip(fur, 0, 1) * (0.5 - wave)
    c.d -= 0.17 * np.exp(-((ring - 1.03) / 0.07) ** 2) * (z > 0.2)                  # kanten rundt ansiktet
    # Snuten, haka og leppene.
    c.ball((0, 3.35, 2.15), (2.0, 1.35, 1.75), soft=0.7)
    c.ball((0, 1.95, 1.75), (1.75, 1.0, 1.6), soft=0.5)
    lip = lambda up, wide, front: [(wide * math.sin(a), up + 0.2 * (1 - math.cos(a)) * 1.6, 1.75 + front * math.cos(a)) for a in np.linspace(-1.35, 1.35, 13)]
    c.rod(lip(2.95, 1.8, 2.05), 0.26, soft=0.3)
    c.rod(lip(2.02, 1.68, 1.9), 0.25, soft=0.3)
    # Munnen står åpen, med tenner.
    gap = np.maximum(np.maximum(np.abs(y - 2.5 - 0.07 * x * x) - 0.32 * np.sqrt(np.clip(1 - (x / 1.68) ** 2, 0, 1)), np.abs(x) - 1.66), 0.9 - z)
    whole = (slice(None),) * 3
    c.dig(whole, np.broadcast_to(gap, c.shape), soft=0.12, paint=(0.12, 0, 0.0))
    for s in pair:
        for i, (a, big) in enumerate(((0.09, 1), (0.28, 1), (0.5, 1.9), (0.7, 1), (0.9, 0.9))):
            front = (1.62 * math.sin(a), 1.62 + 1.93 * math.cos(a))
            c.rod([(s * front[0], 2.86, front[1]), (s * front[0], 2.7 - 0.2 * big, front[1] + 0.03)], [0.16, 0.13 if big < 1.5 else 0.03], soft=0.04, paint=(1.25, 0, 0))
            c.rod([(s * front[0] * 0.94, 2.08, front[1] - 0.12), (s * front[0] * 0.94, 2.3 + 0.1 * (big > 1.5), front[1] - 0.1)], [0.15, 0.12 if big < 1.5 else 0.05], soft=0.04, paint=(1.2, 0, 0))
    # Nesa. Lyset i øynene står i dypet.js, for det må ha skarpere kant enn hjørnene kan gi.
    c.rod([(0, 6.0, 2.35), (0, 5.2, 2.75), (0, 4.62, 3.35)], [0.34, 0.36, 0.42], soft=0.5)
    for s in pair:
        c.ball((s * 0.52, 4.42, 3.35), (0.5, 0.4, 0.46), soft=0.25)
        c.ball((s * 0.44, 4.3, 3.82), (0.23, 0.19, 0.3), dig=True, soft=0.12, paint=(0.2, 0, 0))
        # Tunge bryn, dype øyehuler og øyne som ligger langt inne.
        c.ball((s * 1.2, 5.5, 2.85), (0.82, 0.62, 0.95), dig=True, soft=0.35, paint=(0.55, 0, 0))
        c.rod([(0, 6.25, 2.72), (s * 0.95, 6.42, 2.88), (s * 1.9, 6.1, 2.2), (s * 2.35, 5.4, 1.5)], [0.42, 0.5, 0.42, 0.3], soft=0.35)
        c.ball((s * 1.16, 5.46, 2.08), 0.5, soft=0.03, paint=(0.8, 0, 0))
        c.rod([(s * 0.65, 5.12, 2.45), (s * 1.2, 4.95, 2.45), (s * 1.75, 5.15, 2.1)], 0.17, soft=0.2)
        c.rod([(s * 0.75, 4.75, 2.6), (s * 1.35, 4.2, 2.55), (s * 1.75, 3.5, 2.2)], 0.07, dig=True, soft=0.12)  # rynker ned fra øyet
        # Ørene.
        c.ball((s * 3.35, 5.35, -0.35), (0.45, 1.3, 1.05), soft=0.25)
        c.ball((s * 3.72, 5.35, -0.15), (0.32, 0.88, 0.68), dig=True, soft=0.15, paint=(0.5, 0, 0))
        c.ball((s * 3.5, 5.0, 0.05), (0.22, 0.42, 0.3), soft=0.12)
    # Et bånd over panna med hugde tegn.
    band = np.clip(1 - np.abs(y - 7.55 + 0.1 * x * x) / 0.42, 0, 1) > 0
    c.d -= 0.14 * band * (z > -2.2)
    sign = np.maximum(np.abs(np.mod(turn * 9, 1) - 0.5) * 0.7, np.abs(y - 7.55 + 0.1 * x * x)) - 0.2
    c.d += 0.13 * ((np.abs(sign) < 0.05) & band & (z > -1.5))
    # Tida har tatt noe: et øre, en bit av kammen og en lang sprekk.
    dent = 0.45 * smooth_noise(c.shape, 0.9 / c.step, 3)
    for at, r in (((3.95, 6.4, -0.4), 1.0), ((-1.5, 9.9, 0.3), 1.35), ((-3.0, 1.6, 1.9), 1.0), ((1.6, 1.0, 3.2), 0.7)):
        c.dig(whole, np.sqrt((x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2) - r + dent, soft=0.06, paint=(1.15, 0, 0))
    split = np.abs(x + 0.55 * y - 6.4 + 0.5 * smooth_noise(c.shape, 1.1 / c.step, 3) - 0.6 * (z < 0)) - 0.05 * np.clip((y - 3.2) / 2, 0, 1.3)
    c.dig(whole, np.maximum(split, -(c.d + 0.4)), soft=0.05, paint=(0.3, 0, 0))
    c.rough(0.035, 0.5, 4)
    return c.mesh(26000)


def wreck():
    """Et romskip som falt ned for lenge siden. Skroget er revet opp, og noe lyser fortsatt inni."""
    c = Clay((-9.1, -1.6, -9.1), (9.1, 3.7, 9.1), 0.075)
    x, y, z = c.everywhere()
    r, turn = np.sqrt(x * x + z * z), np.arctan2(z, x)
    line = np.interp
    top = line(r[:, 0, :], [0, 1.0, 2.2, 3.0, 3.35, 3.7, 6, 8.1, 8.5], [2.95, 2.85, 2.35, 1.6, 1.3, 1.18, 0.78, 0.26, 0.0])[:, None, :].astype('f4')
    low = line(r[:, 0, :], [0, 2, 2.4, 4.8, 7.8, 8.5], [-1.25, -1.2, -0.95, -0.85, -0.42, 0.0])[:, None, :].astype('f4')
    whole = (slice(None),) * 3
    hull = np.maximum(np.maximum(y - top, low - y), r - 8.45) * 0.93
    inner = hull + 0.17
    c.d[:] = hull
    dome = (r < 3.0) & (y > 1.35)
    c.paint[np.broadcast_to(dome, c.shape)] = (0.3, 1.0, 0)
    c.paint[np.broadcast_to(~dome, c.shape)] = (1, 0.5, 0)
    # Riften ligger rett over perla, så lyset fra den står opp gjennom hullet. Kuppelen har også fått en smell.
    tear = 0.55 * smooth_noise(c.shape, 1.0 / c.step, 3)
    hole = np.sqrt((x + 5.3) ** 2 + ((y - 0.6) * 1.2) ** 2 + ((z + 1.1) * 0.85) ** 2) - 2.35 + tear
    small = np.sqrt((x + 1.3) ** 2 + (y - 2.6) ** 2 + (z - 1.6) ** 2) - 1.0 + tear * 0.6
    c.d = np.maximum(c.d, -np.maximum(inner, -9)).astype('f4')                       # skroget er hult
    c.dig(whole, np.minimum(hole, small), soft=0.03)
    # Spanter og et kjernerom som synes gjennom riften.
    for i in range(24):
        a = i / 24 * math.tau
        k, s = math.cos(a), math.sin(a)
        c.rod([(k * 2.6, 1.05, s * 2.6), (k * 6, 0.52, s * 6), (k * 7.9, 0.08, s * 7.9)], [0.11, 0.1, 0.07], soft=0.02, paint=(0.55, 0.5, 0))
        if i % 2: c.rod([(k * 3.5, 1.27, s * 3.5), (k * 6, 0.83, s * 6), (k * 7.9, 0.36, s * 7.9)], 0.075, soft=0.05, paint=(0.8, 0.5, 0)) if math.hypot(k * 5.6 + 5.3, s * 5.6 + 1.1) > 3 else None
    for q in (4.4, 6.3):
        c.rod([(q * math.cos(a), 0.78 - 0.16 * (q - 4.4) - 0.1, q * math.sin(a)) for a in np.linspace(0, math.tau, 40)], 0.07, soft=0.02, paint=(0.5, 0.5, 0))
    c.ball((-2.7, 0.1, 1.3), (0.75, 0.55, 0.75), soft=0.05, paint=(0.7, 0.5, 0.7))
    c.rod([(-2.7 + 0.85 * math.cos(a), 0.1, 1.3 + 0.85 * math.sin(a)) for a in np.linspace(0, math.tau, 16)], 0.12, soft=0.05, paint=(0.4, 0.5, 0))
    # Kanten: en tykk ring med lamper, og noen av dem virker.
    c.rod([(8.35 * math.cos(a), 0.02, 8.35 * math.sin(a)) for a in np.linspace(0, math.tau, 80)], 0.2, soft=0.12, paint=(0.7, 0.5, 0))
    c.rod([(3.32 * math.cos(a), 1.36, 3.32 * math.sin(a)) for a in np.linspace(0, math.tau, 48)], 0.16, soft=0.08, paint=(0.7, 0.5, 0))
    for i in range(22):
        a = (i + 0.5) / 22 * math.tau
        at = (8.42 * math.cos(a), 0.04, 8.42 * math.sin(a))
        c.ball(at, (0.27, 0.15, 0.27), soft=0.04, paint=(0.5, 0.5, (0.8, 0.12, 0)[i % 3]))
    # Løse deler: en bøyd antenne og et panel som er slått opp.
    c.rod([(5.0, 0.9, 1), (5.3, 1.9, 1.2), (6.1, 2.6, 1.5), (7.0, 2.75, 1.7)], [0.1, 0.08, 0.06, 0.04], soft=0.05, paint=(0.7, 0.5, 0))
    c.box((-3.6, 1.75, -3.4), (1.0, 0.05, 0.7), turned(0.9, -0.5, 0.3), round_=0.03, soft=0.05, paint=(1, 0.5, 0))
    c.box((-6.3, 1.1, 1.5), (0.7, 0.05, 0.5), turned(-0.6, 0.2, -0.5), round_=0.03, soft=0.05, paint=(1, 0.5, 0))
    c.rough(0.03, 1.4, 2)
    return c.mesh(26000, ground=False)


def gateway():
    c = Clay((-4.6, -0.4, -2.4), (7.6, 8.6, 3.8), 0.055)
    whole = (slice(None),) * 3
    x, y, z = c.everywhere()
    for s in (-1, 1):
        for i in range(7 if s < 0 else 5):
            at = (s * 2.9 + 0.14 * (rng.random() - 0.5), 0.95 + i * 0.98, 0.16 * (rng.random() - 0.5))
            dx, dz = x - at[0], z - at[2]
            r, a = np.sqrt(dx * dx + dz * dz), np.arctan2(dz, dx) + rng.random() * 0.3
            shaft = r - 0.7 + 0.012 * i + 0.06 * np.abs(np.cos(a * 9))
            cut, *_ = c.near((at[0] - 1, at[1] - 0.6, -1), (at[0] + 1, at[1] + 0.6, 1))
            c.put(cut, np.broadcast_to(np.maximum(shaft, np.abs(y - at[1]) - 0.475), c.shape)[cut], soft=0.03, paint=(0.85 + 0.3 * rng.random(), 0, 0))
        c.box((s * 2.9, 0.1, 0), (1.1, 0.24, 1.1), round_=0.05, soft=0.02)
        c.box((s * 2.9, 0.4, 0), (0.92, 0.12, 0.92), round_=0.08, soft=0.02)
    c.box((-2.9, 7.55, 0), (1.05, 0.22, 1.05), round_=0.08, soft=0.05)
    # Bjelken er knekt og heller ned i åpningen, med hugde ruter på forsiden.
    t = turned(z=-0.62)
    c.box((-1.5, 6.75, 0), (2.3, 0.55, 0.72), t, soft=0.03)
    for i in range(4):
        at = np.array((-1.5, 6.75, 0)) + t @ np.array((-1.6 + i * 1.05, 0, 0.74))
        c.box(at, (0.36, 0.3, 0.08), t, round_=0.02, dig=True, soft=0.02, paint=(0.6, 0, 0))
        c.ball(at - (0, 0, 0.02), (0.2, 0.2, 0.08), soft=0.03)
    for k in range(2):
        a, b = np.array((4.5 + k * 1.3, 0.42, 1.6 + k * 0.9)), np.array((5.3 + k * 1.3, 0.5, 2.3 + k * 0.7))
        c.rod([a, b], 0.62, soft=0.02)
    dent = 0.4 * smooth_noise(c.shape, 0.7 / c.step, 3)
    for at, r in (((-2.1, 4.2, 0.7), 0.55), ((2.5, 5.7, 0.3), 0.75), ((0.6, 5.4, 0.6), 0.7), ((-3.6, 7.6, 0.9), 0.6), ((3.4, 2.6, -0.6), 0.5)):
        c.dig(whole, np.sqrt((x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2) - r + dent, soft=0.05, paint=(1.2, 0, 0))
    c.rough(0.03, 0.4, 4)
    return c.mesh(14000)


def rock(count=420):
    """En stein med radius omtrent 1, kløyvd av noen flater og slitt rund igjen."""
    c = Clay((-1.7,) * 3, (1.7,) * 3, 0.05)
    x, y, z = c.everywhere()
    c.ball((0, 0, 0), (1.25, 0.95, 1.1), soft=0)
    for _ in range(9):
        n = rng.standard_normal(3)
        n /= np.linalg.norm(n)
        c.dig((slice(None),) * 3, 0.62 + 0.28 * rng.random() - (n[0] * x + n[1] * y + n[2] * z), soft=0.12)
    c.rough(0.12, 0.7, 4)
    return c.mesh(count, ground=False)


def save(path, parts):
    data, views, access, meshes = b'', [], [], []

    def add(a, kind, component, target, normalized=False, limits=False):
        nonlocal data
        data += b'\0' * (-len(data) % 4)
        views.append({'buffer': 0, 'byteOffset': len(data), 'byteLength': a.nbytes, 'target': target, **({'byteStride': a.nbytes // len(a)} if target == 34962 else {})})
        access.append({'bufferView': len(views) - 1, 'componentType': component, 'count': len(a), 'type': kind, **({'normalized': True} if normalized else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if limits else {})})
        data += a.tobytes()
        return len(access) - 1

    for name, (place, n, colour, faces) in parts.items():
        normal = np.zeros((len(n), 4), 'i1')
        normal[:, :3] = np.round(n * 127)
        index = faces.ravel().astype('u2' if len(place) < 65536 else 'u4')
        meshes.append({'name': name, 'primitives': [{'attributes': {
            'POSITION': add(place, 'VEC3', 5126, 34962, limits=True), 'NORMAL': add(normal, 'VEC3', 5120, 34962, True),
            'COLOR_0': add(np.round(colour * 255).astype('u1'), 'VEC4', 5121, 34962, True)},
            'indices': add(index, 'SCALAR', 5123 if index.dtype == 'u2' else 5125, 34963)}]})
        print(name, len(place), 'hjørner,', len(faces), 'trekanter')
    data += b'\0' * (-len(data) % 4)
    head = json.dumps({'asset': {'version': '2.0', 'generator': 'dypet.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
                       'scene': 0, 'scenes': [{'nodes': list(range(len(meshes)))}], 'nodes': [{'name': m['name'], 'mesh': i} for i, m in enumerate(meshes)],
                       'meshes': meshes, 'accessors': access, 'bufferViews': views, 'buffers': [{'byteLength': len(data)}]}).encode()
    head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(data)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(data), 0x004E4942) + data)
    print(path, os.path.getsize(path))


MAKE = {'hval': whale, 'hode': idol, 'vrak': wreck, 'port': gateway, **{f'stein{i}': rock for i in range(4)}}

if __name__ == '__main__':
    parts = {}
    for i, (name, make) in enumerate(MAKE.items()):
        rng = np.random.default_rng(40 + i)  # hver ting blir lik hver gang, uansett hva som lages før den
        parts[name] = make()
    save(os.path.join(HERE, '../modeller/dypet.glb'), parts)
