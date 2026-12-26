"""Tilskuerne i arenaen: romvesener kledd som romere. En senator, en soldat, en i hette og en feit patrisier.

Kjøres med Python (pip install numpy scipy scikit-image fast-simplification):
    python3 verden/verktoy/publikum.py
Lager modeller/publikum.glb, med en nær og en fjern utgave av hver. Alt er laget her, med leiren fra dypet.py.
De sitter med hofta i null og ser mot +z. Hver del er sitt eget stykke, så arkene mellom hud, tøy og metall blir skarpe.
Fargen i hjørnene: r er stoffet (nummer / 8), g er hvor mye lys som slipper til, b er kroppsdelen (nummer / 8), a er hvor mye hjørnet følger kjeven, eller hvor langt ute i øyet det er.
"""
import os
import numpy as np
from fast_simplification import simplify
from scipy import ndimage
from skimage.measure import marching_cubes
from dypet import Clay, HERE, save, turned

SKIN, CLOTH, TRIM, METAL, ACCENT, DARK, EYE, TOOTH = range(8)
BODY, HEAD, LEFT, RIGHT = range(4)
STEP = 0.0125


class Fine(Clay):
    # Små ting skal smelte lite sammen, ellers eser de ut.
    def put(self, cut, d, soft=0.025, paint=None): super().put(cut, d, soft, paint)


class Figure:
    def __init__(self):
        self.pieces, self.eyes = [], []

    # near og far er hvor mange trekanter stykket får i de to utgavene. 0 er borte.
    def piece(self, matter, part, near, far):
        clay = Fine((-0.62, -0.72, -0.42), (0.62, 1.42, 0.66), STEP)
        self.pieces.append((clay, matter, part, near, far))
        return clay

    def eye(self, at, r, tilt=0.0):
        self.eyes.append((np.array(at), np.array(r), tilt))

    def build(self, far):
        whole = np.min([c.d for c, *_ in self.pieces], 0)
        out, start = [], 0
        for clay, matter, part, near, few in self.pieces:
            count = few if far else near
            if not count: continue
            p, faces, _, _ = marching_cubes(np.pad(clay.d, 1, constant_values=1), 0)
            for hard in (5, 7, 9):
                q, f = simplify(p.astype('f4'), faces.astype('i4'), target_count=count, agg=hard)
                if len(f) < count * 1.2: break
            at = q.T - 1
            soft = ndimage.gaussian_filter(clay.d, 0.8)
            n = np.stack([ndimage.map_coordinates(g, at, order=1, mode='nearest') for g in np.gradient(soft)], 1)
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
            across = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]])
            if (across * n[f[:, 0]]).sum() < 0: f = f[:, ::-1]
            light = np.ones(len(q), 'f4')
            for reach, much in ((0.03, 0.45), (0.08, 0.5), (0.2, 0.5)):
                free = ndimage.map_coordinates(whole, at + n.T * reach / STEP, order=1, mode='constant', cval=reach)
                light *= 1 - much * (1 - np.clip(free / reach, 0, 1))
            place = at.T * STEP + clay.low
            jaw = np.clip((0.735 - place[:, 1]) / 0.03, 0, 1) * np.clip((place[:, 2] + 0.02) / 0.08, 0, 1) if part == HEAD and matter in (SKIN, DARK, TOOTH) else np.zeros(len(q))
            out.append((place, n, matter, light, part, jaw, f + start))
            start += len(q)
        for at, r, tilt in self.eyes:
            corners = np.array([[np.cos(a), np.sin(a) * (1 if np.sin(a) < 0 else 0.7), 0] for a in np.arange(4 if far else 10) / (4 if far else 10) * 2 * np.pi] + [[0, 0, 1]], 'f4')
            k = len(corners) - 1
            face = turned(-0.12, np.sign(at[0]) * 0.55, 0) @ turned(z=np.sign(at[0]) * tilt)
            place = corners * r @ face.T + at
            f = np.array([[i, (i + 1) % k, k] for i in range(k)])
            out.append((place, corners * 0.6 @ face.T + face[:, 2] * 0.7, EYE, np.ones(k + 1), HEAD, np.array([1.0] * k + [0.0]), f + start))
            start += k + 1
        place, n = (np.concatenate([o[i] for o in out]).astype('f4') for i in (0, 1))
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        colour = np.concatenate([np.stack([np.full(len(o[0]), o[2] / 8), o[3], np.full(len(o[0]), o[4] / 8), o[5]], 1) for o in out])
        return place, n, np.clip(colour, 0, 1), np.concatenate([o[6] for o in out]).astype('u4')


def head(f, wide=1.0, tall=1.0, gaunt=1.0, near=560, far=70):
    """Høy panne, dype øyehuler, innhulte kinn og en kjeve full av tynne tenner."""
    c = f.piece(SKIN, HEAD, near, far)
    c.rod([(0, 0.46, -0.03), (0, 0.72, 0.0)], [0.05, 0.045])
    c.ball((0, 0.93 + 0.03 * tall, -0.03), (0.158 * wide, 0.175 * tall, 0.185), soft=0.05)
    c.ball((0, 0.81, 0.055), (0.1 * wide, 0.13, 0.105), soft=0.08)
    c.rod([(-0.06 * wide, 0.7, 0.075), (0, 0.67, 0.12), (0.06 * wide, 0.7, 0.075)], 0.034, soft=0.05)
    c.rod([(-0.115 * wide, 0.905, 0.1), (0, 0.885, 0.158), (0.115 * wide, 0.905, 0.1)], 0.026, soft=0.035)  # pannebeinet
    for s in (-1, 1):
        c.rod([(s * 0.12 * wide, 0.82, 0.05), (s * 0.07, 0.795, 0.13)], 0.022, soft=0.03)
        c.ball((s * 0.07 * wide, 0.852, 0.15), (0.05 * wide, 0.034, 0.05), dig=True, soft=0.025)
        c.ball((s * 0.115 * wide, 0.745, 0.095), (0.035 * gaunt, 0.055, 0.05), dig=True, soft=0.03)
        c.ball((s * 0.013, 0.792, 0.166), (0.008, 0.017, 0.02), dig=True, soft=0.01)
        c.rod([(s * 0.15 * wide, 0.86, -0.02), (s * 0.21 * wide, 0.93, -0.07)], [0.028, 0.008], soft=0.02)  # spisse ører
        f.eye((s * 0.068 * wide, 0.85, 0.124), (0.037 * wide, 0.021, 0.018), 0.32)
    c.ball((0, 0.735, 0.15), (0.05 * wide, 0.027, 0.06), dig=True, soft=0.012)
    d = f.piece(DARK, HEAD, 24, 0)
    d.ball((0, 0.735, 0.105), (0.05 * wide, 0.034, 0.03))
    t = f.piece(TOOTH, HEAD, 70, 0)
    for i in range(5):
        x = (i - 2) * 0.017 * wide
        z = 0.142 - 9 * x * x
        t.rod([(x, 0.77, z), (x, 0.733, z)], [0.0095, 0.004], soft=0)
        if i % 2: t.rod([(x, 0.698, z), (x, 0.727, z)], [0.0085, 0.004], soft=0)
    return c


def hand(c, s, at):
    at = np.array(at)
    c.ball(at, (0.03, 0.018, 0.04), soft=0.02)
    for i in (-1, 0, 1):
        c.rod([at + (i * 0.018, 0, 0.02), at + (i * 0.027, 0.006, 0.075), at + (i * 0.03, -0.022, 0.115)], [0.011, 0.01, 0.006], soft=0.008)
    c.rod([at + (-s * 0.02, 0, 0), at + (-s * 0.052, 0.0, 0.045)], [0.012, 0.007], soft=0.008)


def arms(f, sleeve=(0.6, 0.6), thick=1.0, matter=CLOTH, near=190, far=16):
    """Skulderen de svinger om, er (±0.2, 0.44, 0). Hendene hviler på knærne."""
    for s, part, much in ((1, LEFT, sleeve[0]), (-1, RIGHT, sleeve[1])):
        a, b, h = (np.array(p) for p in ((s * 0.2, 0.44, 0), (s * 0.275, 0.2, 0.09), (s * 0.15, 0.125, 0.33)))
        c = f.piece(SKIN, part, near, far)
        c.rod([a, b, h], [0.042 * thick, 0.03 * thick, 0.022])
        hand(c, s, h)
        if much:
            c = f.piece(matter, part, 74, 14)
            end = a + (b - a) * min(1, much)
            line = [a, end] if much <= 1 else [a, b, b + (h - b) * (much - 1)]
            c.rod(line, np.linspace(0.07, 0.075 if much <= 1 else 0.085, len(line)) * thick)


def lap(c, wide=1.0, low=-0.56, shins=0.075):
    """Lår og legger under tøyet."""
    for s in (-1, 1):
        c.rod([(s * 0.09 * wide, 0.05, 0), (s * 0.13 * wide, 0.05, 0.36)], [0.115 * wide, 0.085], soft=0.06)
        c.rod([(s * 0.13 * wide, 0.03, 0.37), (s * 0.12 * wide, low, 0.36)], [0.085, shins], soft=0.06)
    c.box((0, 0.045, 0.17), (0.12 * wide, 0.05, 0.2), round_=0.04, soft=0.08)
    if low < -0.3: c.box((0, low / 2, 0.36), (0.12 * wide, -low / 2, 0.045), round_=0.03, soft=0.06)  # tøyet mellom leggene


def feet(f, wide=1.0):
    c = f.piece(SKIN, BODY, 60, 0)
    for s in (-1, 1):
        c.rod([(s * 0.12 * wide, -0.45, 0.35), (s * 0.12 * wide, -0.62, 0.36), (s * 0.14 * wide, -0.655, 0.5)], [0.035, 0.034, 0.028])


def folds(c, along, much, size):
    x, y, z = c.everywhere()
    c.d += much * np.sin((x * along[0] + y * along[1] + z * along[2]) * 2 * np.pi / size)


def senator():
    f = Figure()
    head(f, 1.0, 1.12)
    c = f.piece(CLOTH, BODY, 460, 60)
    c.rod([(0, 0.02, -0.02), (0, 0.24, -0.02), (0, 0.4, -0.02)], [0.17, 0.155, 0.15], flat=((0, 0, 1), 0.8))
    c.rod([(-0.17, 0.44, -0.01), (0.19, 0.44, -0.01)], 0.07, soft=0.08)
    lap(c)
    c.rod([(0.13, 0.05, 0.36), (0.12, -0.5, 0.38), (-0.12, -0.5, 0.38), (-0.13, 0.05, 0.36)], 0.07, soft=0.1)
    folds(c, (0.7, 0.35, 0.5), 0.007, 0.085)
    t = f.piece(TRIM, BODY, 130, 22)  # den brede purpurkanten, fra skulderen over brystet og ned i fanget
    t.rod([(0.17, 0.5, -0.1), (0.15, 0.525, 0.03), (0.07, 0.4, 0.13), (-0.06, 0.25, 0.155), (-0.17, 0.12, 0.13)], [0.045, 0.045, 0.043, 0.043, 0.04], flat=((0.3, 0.45, 0.84), 0.6))
    t.rod([(-0.16, -0.52, 0.42), (0.16, -0.52, 0.42)], 0.03)
    arms(f, (1.7, 0.35))
    feet(f)
    w = f.piece(ACCENT, HEAD, 150, 20)  # laurbærkransen
    for i in range(18):
        a = i / 18 * 2 * np.pi
        for up in (-1, 1):
            p = np.array((np.sin(a) * 0.156, 0.965 + 0.02 * np.cos(a), -0.03 + np.cos(a) * 0.185))
            q = p + np.array((np.cos(a) * 0.045, up * 0.028, -np.sin(a) * 0.045)) + np.array((np.sin(a), 0, np.cos(a))) * 0.02
            w.rod([p, (p + q) / 2, q], [0.01, 0.016, 0.006], soft=0.004)
    return f


def soldier():
    f = Figure()
    head(f, 0.96, 0.9)
    c = f.piece(METAL, BODY, 360, 40)  # brynja av bånd
    for i in range(6):
        c.rod([(-0.07, 0.07 + 0.066 * i, 0.0), (0.07, 0.07 + 0.066 * i, 0.0)], 0.135 + 0.004 * i, flat=((0, 1, 0), 0.32), soft=0.012)
    for s in (-1, 1):
        for i in range(3):
            c.rod([(s * (0.13 + 0.045 * i), 0.475 - 0.022 * i, -0.1), (s * (0.145 + 0.05 * i), 0.5 - 0.03 * i, 0), (s * (0.13 + 0.045 * i), 0.475 - 0.022 * i, 0.1)], 0.036, soft=0.012)
    k = f.piece(CLOTH, BODY, 210, 40)  # kappa på ryggen, og skjørtet
    k.box((0, 0.02, -0.16), (0.25, 0.46, 0.03), turn=turned(x=0.08), round_=0.03)
    k.rod([(-0.2, 0.47, -0.08), (0, 0.5, -0.12), (0.2, 0.47, -0.08)], 0.055, soft=0.06)
    folds(k, (1, 0.12, 0), 0.012, 0.11)
    lap(k, low=-0.02)
    g = f.piece(METAL, BODY, 90, 14)  # leggskinner
    for s in (-1, 1): g.rod([(s * 0.13, 0.03, 0.39), (s * 0.125, -0.25, 0.385), (s * 0.12, -0.52, 0.36)], [0.064, 0.058, 0.04])
    feet(f)
    arms(f, (0.45, 0.45), 1.1)
    h = f.piece(METAL, HEAD, 290, 44)  # hjelmen
    h.ball((0, 0.95, -0.03), (0.182, 0.185, 0.21))
    h.ball((0, 0.8, 0.12), (0.112, 0.145, 0.2), dig=True, soft=0.01)
    x, y, z = h.everywhere()
    h.d = np.maximum(h.d, 0.865 - y - 0.0 * x + np.clip(z, -1, 1) * 0.12)
    h.rod([(-0.17, 0.95, 0.06), (0, 0.955, 0.2), (0.17, 0.95, 0.06)], [0.016, 0.026, 0.016], flat=((0, 1, 0), 0.6), soft=0.01)
    h.rod([(-0.15, 0.87, -0.12), (0, 0.8, -0.29), (0.15, 0.87, -0.12)], [0.02, 0.035, 0.02], flat=((0, 1, 0), 0.5), soft=0.03)
    for s in (-1, 1): h.rod([(s * 0.165, 0.9, 0.01), (s * 0.15, 0.78, 0.05), (s * 0.1, 0.695, 0.105)], [0.036, 0.04, 0.02], flat=((s * 0.95, 0, 0.3), 0.4), soft=0.01)
    b = f.piece(ACCENT, HEAD, 190, 34)  # busken går på tvers, som hos en centurion
    for i in range(23):
        a = np.pi * (i / 22 * 1.1 - 0.05)
        d = np.array((np.cos(a), np.sin(a), 0))
        o = np.array((0, 0.95, -0.03))
        b.rod([o + d * 0.2, o + d * (0.33 + 0.012 * (i % 2))], [0.02, 0.028], soft=0.006)
    return f


def hooded():
    f = Figure()
    head(f, 0.92, 1.0, 1.35)
    c = f.piece(CLOTH, BODY, 460, 62)
    c.rod([(0, 0.0, -0.03), (0, 0.25, -0.03), (0, 0.44, -0.03)], [0.21, 0.17, 0.12])
    c.rod([(-0.17, 0.41, -0.02), (0, 0.47, -0.03), (0.17, 0.41, -0.02)], 0.09, soft=0.08)
    lap(c, 1.05)
    c.rod([(0.13, 0.03, 0.36), (0.14, -0.55, 0.39), (-0.14, -0.55, 0.39), (-0.13, 0.03, 0.36)], 0.08, soft=0.12)
    folds(c, (1, 0.2, 0.3), 0.009, 0.1)
    h = f.piece(CLOTH, HEAD, 300, 50)  # hetta, med en spiss bak
    h.ball((0, 0.91, -0.03), (0.215, 0.255, 0.235))
    h.rod([(0, 1.06, -0.05), (0, 1.17, -0.17)], [0.13, 0.035], soft=0.09)
    h.rod([(-0.12, 0.6, 0.0), (0.12, 0.6, 0.0)], 0.1, soft=0.1)
    h.ball((0, 0.86, 0.14), (0.15, 0.225, 0.25), dig=True, soft=0.03)
    folds(h, (0.2, 0.8, 0.6), 0.006, 0.09)
    t = f.piece(TRIM, HEAD, 110, 18)
    ring = [(np.sin(a) * 0.158, 0.865 + np.cos(a) * 0.235, 0.13 - 0.05 * abs(np.sin(a)) - 0.05 * max(0, -np.cos(a))) for a in np.linspace(-2.6, 2.6, 17)]
    t.rod(ring, 0.017)
    m = f.piece(ACCENT, BODY, 60, 0)  # kjede med et øye i
    m.rod([(-0.12, 0.5, 0.07), (-0.06, 0.38, 0.15), (0, 0.33, 0.16), (0.06, 0.38, 0.15), (0.12, 0.5, 0.07)], 0.012)
    m.ball((0, 0.31, 0.165), (0.045, 0.045, 0.018))
    arms(f, (1.75, 1.75), 1.05)
    return f


def patrician():
    f = Figure()
    c = head(f, 1.12, 0.95, 0.4)
    for s in (-1, 1): c.ball((s * 0.09, 0.71, 0.05), (0.06, 0.06, 0.065), soft=0.04)
    c.rod([(-0.1, 0.63, 0.03), (0, 0.61, 0.09), (0.1, 0.63, 0.03)], 0.055, soft=0.04)
    f.eye((0, 0.94, 0.152), (0.026, 0.034, 0.02))
    b = f.piece(SKIN, HEAD, 120, 0)  # følehornene rundt haka
    for i, x in enumerate((-0.08, -0.035, 0.035, 0.08)):
        b.rod([(x, 0.68, 0.11), (x * 1.3, 0.6, 0.15), (x * 1.5 + 0.02 * (-1) ** i, 0.5, 0.15), (x * 1.2 - 0.03 * (-1) ** i, 0.43, 0.19)], [0.02, 0.017, 0.013, 0.006])
    c = f.piece(CLOTH, BODY, 460, 60)
    c.ball((0, 0.17, 0.05), (0.27, 0.25, 0.25))
    c.rod([(-0.19, 0.42, -0.02), (0.19, 0.42, -0.02)], 0.115, soft=0.12)
    lap(c, 1.35)
    c.rod([(0.17, 0.02, 0.36), (0.17, -0.52, 0.38), (-0.17, -0.52, 0.38), (-0.17, 0.02, 0.36)], 0.08, soft=0.1)
    folds(c, (0.55, 0.6, 0.4), 0.008, 0.1)
    t = f.piece(TRIM, BODY, 130, 24)
    t.rod([(0.19, 0.52, -0.08), (0.17, 0.53, 0.07), (0.08, 0.38, 0.23), (-0.08, 0.2, 0.31), (-0.23, 0.08, 0.24)], 0.055, flat=((0.3, 0.4, 0.87), 0.55))
    g = f.piece(ACCENT, BODY, 150, 20)  # halskragen
    for i in range(11):
        a = (i / 10 - 0.5) * 3.4
        p = np.array((np.sin(a) * 0.15, 0.53 - 0.06 * np.cos(a), np.cos(a) * 0.15))
        g.ball(p, 0.028, soft=0.01)
        g.ball(p + np.array((np.sin(a) * 0.035, -0.045, np.cos(a) * 0.035)), 0.02, soft=0.01)
    k = f.piece(ACCENT, HEAD, 170, 26)  # krone med stråler
    ring = [(np.sin(a) * 0.17, 1.02, -0.03 + np.cos(a) * 0.17) for a in np.linspace(0, 2 * np.pi, 19)]
    k.rod(ring, 0.02)
    for a in np.linspace(-1.9, 1.9, 9):
        o = np.array((np.sin(a) * 0.17, 1.02, -0.03 + np.cos(a) * 0.17))
        k.rod([o, o + (np.sin(a) * 0.06, 0.15, np.cos(a) * 0.05)], [0.019, 0.006], soft=0.01)
    arms(f, (1.3, 0.7), 1.45)
    feet(f, 1.35)
    return f


if __name__ == '__main__':
    parts = {}
    for name, make in {'senator': senator, 'soldat': soldier, 'hette': hooded, 'patrisier': patrician}.items():
        figure = make()
        parts[name] = figure.build(False)
        parts[name + '-fjern'] = figure.build(True)
    save(os.path.join(HERE, '../modeller/publikum.glb'), parts)
