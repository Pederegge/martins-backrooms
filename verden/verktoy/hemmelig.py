"""Det store apeansiktet i de hemmelige verdenene, papegøyene i tretoppene og ildsalamanderne i smelteverket.

Kjøres med Python (pip install numpy scipy scikit-image fast-simplification):
    python3 verden/verktoy/hemmelig.py
Lager modeller/hemmelig.glb. Alt er laget her, med leiren fra dypet.py. Alle ser mot +z.
Ansiktet er rundt to høyt, med munnen åpen så noe kan renne ut av den. Fargen i hjørnene der er som i dypet.py.
På dyrene er r stoffet (nummer / 8), g hvor mye lys som slipper til, b kroppsdelen (nummer / 8), og a hvor langt ut på vingen eller halen det er.
"""
import os
import numpy as np
from fast_simplification import simplify
from scipy import ndimage
from skimage.measure import marching_cubes
import dypet
from dypet import Clay, HERE, save, turned

BODY, HEAD, LEFT, RIGHT, TAIL = range(5)


def face():
    """En gammel apekonge hogd i stein: tung panne, bred snute, åpen munn og et bånd rundt hodet."""
    c = Clay((-1.75, -1.35, -0.95), (1.75, 1.75, 1.25), 0.026)
    pale, dark = (1.0, 0, 0), (0.35, 0, 0)
    c.ball((0, 0.3, -0.15), (0.98, 0.98, 0.72))
    for x in (-0.36, 0.36): c.ball((x, 0.36, 0.3), (0.46, 0.44, 0.34), soft=0.12)  # det nakne ansiktet er hjerteformet
    c.ball((0, -0.4, 0.42), (0.86, 0.56, 0.6), soft=0.12, paint=pale)          # den brede snuten
    c.rod([(-0.72, 0.5, 0.42), (-0.36, 0.68, 0.64), (0, 0.6, 0.66), (0.36, 0.68, 0.64), (0.72, 0.5, 0.42)], [0.12, 0.17, 0.15, 0.17, 0.12], soft=0.08)
    for s in (-1, 1):
        c.ball((s * 1.2, 0.24, -0.1), (0.42, 0.44, 0.17), soft=0.05)
        c.ball((s * 1.24, 0.24, 0.06), (0.27, 0.3, 0.12), dig=True, soft=0.05, paint=dark)
        c.ball((s * 0.36, 0.38, 0.68), (0.24, 0.2, 0.2), dig=True, soft=0.05, paint=dark)
        c.ball((s * 0.36, 0.37, 0.5), (0.185, 0.17, 0.13), soft=0.02, paint=(1.2, 1, 1))  # øyet, som kan lyse
        c.rod([(s * 0.14, 0.2, 0.68), (s * 0.4, 0.15, 0.68), (s * 0.62, 0.28, 0.5)], 0.045, soft=0.05)  # posen under øyet
        c.ball((s * 0.15, 0.02, 0.93), (0.12, 0.055, 0.12), dig=True, soft=0.04, paint=dark)  # flat nese med brede nesebor
        c.rod([(s * 0.03, 0.12, 0.86), (s * 0.2, 0.12, 0.88), (s * 0.31, 0.02, 0.86)], 0.055, soft=0.05)
        for k in range(12):                                                    # pelsen står ut rundt hele ansiktet
            a = 0.95 - k * 0.235
            at = np.array([s * np.cos(a) * 0.86, 0.22 + np.sin(a) * 0.86, 0.16])
            way = np.array([s * np.cos(a - 0.35), np.sin(a - 0.35), 0])
            c.rod([at, at + way * 0.2 + (0, 0, 0.05), at + way * (0.36 + 0.05 * (k % 3))], [0.12, 0.095, 0.015], soft=0.03)
    # Munnen er vid åpen, med tunge lepper og fire store tenner.
    c.ball((0, -0.52, 0.62), (0.5, 0.27, 0.7), dig=True, soft=0.05, paint=(0.2, 0, 0))
    c.rod([(-0.6, -0.48, 0.7), (-0.34, -0.25, 0.92), (0, -0.2, 0.99), (0.34, -0.25, 0.92), (0.6, -0.48, 0.7)], 0.075, soft=0.05)
    c.rod([(-0.6, -0.48, 0.7), (-0.36, -0.78, 0.86), (0, -0.84, 0.93), (0.36, -0.78, 0.86), (0.6, -0.48, 0.7)], 0.085, soft=0.05)
    for s in (-1, 1):
        c.rod([(s * 0.33, -0.27, 0.84), (s * 0.31, -0.52, 0.86)], [0.075, 0.018], soft=0.02, paint=(1.35, 0, 0))
        c.rod([(s * 0.38, -0.74, 0.78), (s * 0.36, -0.56, 0.8)], [0.06, 0.02], soft=0.02, paint=(1.35, 0, 0))
    for x in (-0.14, 0, 0.14): c.box((x, -0.27, 0.9), (0.058, 0.075, 0.04), round_=0.02, soft=0.01, paint=(1.3, 0, 0))
    # Båndet med en rund stein midt på, og bladene som stikker opp av det.
    a = np.linspace(-1.45, 1.45, 15)
    c.rod(np.stack([np.sin(a) * 0.9, 1.0 + 0.02 * np.cos(a), np.cos(a) * 0.62 - 0.12], 1), 0.1, flat=((0, 1, 0), 0.8), soft=0.03, paint=(1.15, 0.5, 0))
    c.ball((0, 1.02, 0.52), (0.17, 0.17, 0.1), soft=0.02, paint=(1.2, 0.5, 0.5))
    for t in np.linspace(-1.2, 1.2, 9):
        at = np.array([np.sin(t) * 0.86, 1.08, np.cos(t) * 0.56 - 0.14])
        tall = 0.5 - 0.17 * abs(t)
        c.rod([at, at + (np.sin(t) * 0.12, tall * 0.6, 0.08), at + (np.sin(t) * 0.26, tall, -0.04)], [0.09, 0.12, 0.015], soft=0.02, paint=(1.1, 0.5, 0))
    # Hogget i, sprukket og slitt.
    c.rough(0.022, 0.5)
    c.rough(0.012, 0.13, 2)
    for start, way in (((0.55, 1.1, 0.4), (-0.12, -0.3, 0.12)), ((-0.8, 0.1, 0.4), (0.12, -0.24, 0.06)), ((0.86, -0.1, 0.3), (-0.05, -0.22, 0.08))):
        p = [np.array(start)]
        for k in range(4): p.append(p[-1] + np.array(way) + dypet.rng.uniform(-0.09, 0.09, 3))
        c.rod(p, [0.03, 0.028, 0.024, 0.018, 0.01], dig=True, soft=0.02, paint=dark)
    return c.mesh(9500, ground=False)


class Beast:
    """Et dyr av flere stykker leire, så skillet mellom fargene er skarpt."""

    def __init__(self, low, high, step):
        self.size, self.pieces = (low, high, step), []

    def piece(self, matter, part, count, root=None):
        clay = Clay(*self.size)
        self.pieces.append((clay, matter, part, count, root))
        return clay

    def build(self):
        step = self.size[2]
        whole = np.min([c.d for c, *_ in self.pieces], 0)
        out, start = [], 0
        for clay, matter, part, count, root in self.pieces:
            p, faces, _, _ = marching_cubes(np.pad(clay.d, 1, constant_values=1), 0)
            for hard in (5, 7, 9):
                q, f = simplify(p.astype('f4'), faces.astype('i4'), target_count=count, agg=hard)
                if len(f) < count * 1.2: break
            at = q.T - 1
            n = np.stack([ndimage.map_coordinates(g, at, order=1, mode='nearest') for g in np.gradient(ndimage.gaussian_filter(clay.d, 0.8))], 1)
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
            across = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]])
            if (across * n[f[:, 0]]).sum() < 0: f = f[:, ::-1]
            light = np.ones(len(q), 'f4')
            for reach, much in ((0.02, 0.4), (0.06, 0.5), (0.14, 0.4)):
                free = ndimage.map_coordinates(whole, at + n.T * reach / step, order=1, mode='constant', cval=reach)
                light *= 1 - much * (1 - np.clip(free / reach, 0, 1))
            place = at.T * step + clay.low
            far = np.zeros(len(q)) if root is None else np.clip(np.linalg.norm(place - np.array(root[0]), axis=1) / root[1], 0, 1)
            out.append((place, n, np.stack([np.full(len(q), matter / 8), light, np.full(len(q), part / 8), far], 1), f + start))
            start += len(q)
        return [np.concatenate([o[0] for o in out]).astype('f4'), np.concatenate([o[1] for o in out]).astype('f4'), np.clip(np.concatenate([o[2] for o in out]), 0, 1), np.concatenate([o[3] for o in out]).astype('u4')]


# Stoffene: 0 hovedfargen, 1 den andre fargen, 2 den tredje, 3 nebb og klør, 4 lyst rundt øyet, 5 øyet
def parrot(flying):
    b = Beast((-0.62, -0.4, -0.5), (0.62, 0.36, 0.34), 0.0075)
    lean = 0.0 if flying else 1.0
    k = dict(soft=0.03)
    c = b.piece(0, BODY, 260)
    if flying: c.rod([(0, 0.0, 0.12), (0, -0.015, 0.0), (0, 0.0, -0.16)], [0.055, 0.075, 0.03], **k)
    else: c.rod([(0, 0.1, 0.02), (0, 0.0, 0.03), (0, -0.12, -0.05), (0, -0.17, -0.1)], [0.055, 0.075, 0.055, 0.03], **k)
    t = b.piece(1, TAIL, 90, ((0, -0.13 * lean, -0.1), 0.34))
    for s in (-1, 0, 1):
        if flying: t.rod([(s * 0.012, 0.0, -0.13), (s * 0.035, 0.0, -0.44 + 0.05 * abs(s))], [0.02, 0.014], flat=((0, 1, 0), 0.4), soft=0.01)
        else: t.rod([(s * 0.01, -0.15, -0.09), (s * 0.03, -0.38 + 0.05 * abs(s), -0.2)], [0.02, 0.014], flat=((0, 0.4, -0.92), 0.4), soft=0.01)
    y, z = (0.045, 0.19) if flying else (0.19, 0.045)
    h = b.piece(0, HEAD, 240)
    h.rod([(0, y - 0.05, z - 0.03), (0, y, z)], [0.05, 0.062], **k)
    h.ball((0, y + 0.015, z + 0.012), (0.057, 0.055, 0.062), **k)
    w = b.piece(4, HEAD, 60)
    for s in (-1, 1): w.ball((s * 0.034, y + 0.012, z + 0.036), (0.03, 0.03, 0.032), soft=0.01)
    e = b.piece(5, HEAD, 40)
    for s in (-1, 1): e.ball((s * 0.059, y + 0.02, z + 0.042), (0.012, 0.0135, 0.0135), soft=0.0)
    n = b.piece(3, HEAD, 90)
    n.rod([(0, y + 0.02, z + 0.062), (0, y + 0.01, z + 0.098), (0, y - 0.032, z + 0.108)], [0.03, 0.024, 0.005], soft=0.01)
    n.rod([(0, y - 0.02, z + 0.055), (0, y - 0.03, z + 0.083)], [0.018, 0.009], soft=0.01)
    for s, part in ((-1, LEFT), (1, RIGHT)):
        if flying:
            root = ((s * 0.05, 0.02, 0.03), 0.5)
            a = b.piece(0, part, 60, root)
            a.rod([(s * 0.04, 0.02, 0.05), (s * 0.24, 0.02, 0.075), (s * 0.4, 0.02, 0.03)], [0.045, 0.036, 0.02], flat=((0, 1, 0), 0.35), soft=0.02)
            m = b.piece(2, part, 60, root)
            m.rod([(s * 0.05, 0.016, 0.0), (s * 0.24, 0.016, 0.02), (s * 0.4, 0.016, -0.01)], [0.05, 0.05, 0.03], flat=((0, 1, 0), 0.22), soft=0.02)
            o = b.piece(1, part, 190, root)
            for i in range(9):
                x = 0.07 + i * 0.045
                o.rod([(s * x, 0.013, 0.0), (s * (x + 0.02 + 0.012 * i), 0.01, -0.15 - 0.03 * np.sin(i * 0.5) + 0.012 * max(0, i - 4) ** 1.6)], [0.024, 0.017], flat=((0, 1, 0), 0.3), soft=0.006)
        else:
            root = ((s * 0.06, 0.09, 0.02), 0.32)
            a = b.piece(0, part, 60, root)
            a.ball((s * 0.066, 0.05, 0.015), (0.026, 0.08, 0.06), soft=0.02)
            m = b.piece(2, part, 50, root)
            m.ball((s * 0.071, -0.01, -0.015), (0.023, 0.065, 0.055), soft=0.02)
            o = b.piece(1, part, 90, root)
            for i in range(4): o.rod([(s * 0.07, -0.01, -0.005 - 0.018 * i), (s * (0.045 - 0.006 * i), -0.19 - 0.012 * i, -0.09 - 0.022 * i)], [0.024, 0.01], flat=((1, 0, 0), 0.5), soft=0.006)
    if not flying:
        f = b.piece(3, BODY, 60)
        for s in (-1, 1):
            f.rod([(s * 0.03, -0.12, 0.0), (s * 0.034, -0.19, 0.025)], [0.018, 0.013], soft=0.01)
            for x in (-0.014, 0.014): f.rod([(s * 0.034, -0.19, 0.02), (s * 0.034 + x, -0.2, 0.06)], [0.012, 0.007], soft=0.008)
    return b.build()


# Stoffene: 0 huden, 1 glødende flekker på ryggen, 2 buken, 3 klør, 5 øyet
def salamander():
    b = Beast((-0.36, -0.02, -0.72), (0.36, 0.34, 0.5), 0.0085)
    c = b.piece(0, BODY, 420)
    c.rod([(0, 0.12, 0.2), (0, 0.125, 0.05), (0, 0.12, -0.12), (0, 0.1, -0.24)], [0.075, 0.1, 0.095, 0.06], soft=0.05)
    for s in (-1, 1):
        for z, w in ((0.14, 0.05), (-0.13, -0.05)):
            c.rod([(s * 0.06, 0.11, z), (s * 0.19, 0.12, z + w), (s * 0.24, 0.03, z + w * 1.8)], [0.045, 0.034, 0.026], soft=0.03)
            for k in (-1, 0, 1): c.rod([(s * 0.24, 0.022, z + w * 1.8), (s * (0.285 - 0.012 * abs(k)), 0.014, z + w * 1.8 + 0.035 + 0.03 * k)], [0.018, 0.012], soft=0.01)
    t = b.piece(0, TAIL, 160, ((0, 0.1, -0.2), 0.48))
    t.rod([(0, 0.1, -0.2), (0, 0.07, -0.36), (0, 0.045, -0.52), (0, 0.04, -0.68)], [0.062, 0.05, 0.03, 0.01], soft=0.02)
    h = b.piece(0, HEAD, 320)
    h.ball((0, 0.155, 0.3), (0.105, 0.07, 0.105), soft=0.04)
    h.ball((0, 0.135, 0.37), (0.085, 0.045, 0.07), soft=0.04)
    h.rod([(0, 0.13, 0.17), (0, 0.145, 0.26)], [0.07, 0.075], soft=0.04)
    for s in (-1, 1): h.ball((s * 0.066, 0.21, 0.31), (0.04, 0.038, 0.042), soft=0.02)
    h.rod([(-0.075, 0.125, 0.4), (0, 0.118, 0.45), (0.075, 0.125, 0.4)], 0.008, dig=True, soft=0.006)
    e = b.piece(5, HEAD, 70)
    for s in (-1, 1): e.ball((s * 0.08, 0.22, 0.33), (0.027, 0.028, 0.028), soft=0.0)
    g = b.piece(1, BODY, 190)
    for i in range(7): g.ball((0.028 * (-1) ** i, 0.212 - 0.006 * abs(i - 3), 0.17 - i * 0.06), (0.03, 0.018, 0.024), soft=0.004)
    for s in (-1, 1):
        for i in range(4): g.ball((s * 0.082, 0.155, 0.12 - i * 0.085), (0.02, 0.022, 0.022), soft=0.004)
    r = b.piece(1, TAIL, 60, ((0, 0.1, -0.2), 0.48))
    for i in range(4): r.ball((0, 0.143 - i * 0.022, -0.29 - i * 0.075), (0.022 - 0.003 * i, 0.014, 0.022), soft=0.004)
    return b.build()


if __name__ == '__main__':
    parts = {}
    for i, (name, make) in enumerate({'ansikt': face, 'papegoye': lambda: parrot(False), 'papegoye-flyr': lambda: parrot(True), 'salamander': salamander}.items()):
        dypet.rng = np.random.default_rng(60 + i)
        parts[name] = make()
    save(os.path.join(HERE, '../modeller/hemmelig.glb'), parts)
