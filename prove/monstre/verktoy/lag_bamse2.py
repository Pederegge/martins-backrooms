"""Bygger bamsen i to utgaver med samme skjelett: den snille fra dagen og den råtne fra natta. Spillet går fra den ene til den andre.

Den snille er lys, så spillet kan gi hver bamse sin farge. Bevegelsene er de samme som i lag_bamse.py.
Den råtne har matte knapper til øyne og en munnsøm som har røket. Ingen lysende øyne og ingen tenner, så den ikke ligner på figurer fra andre spill.
Kjør: python lag_bamse2.py <bamse-3.blend>
"""
import os
import re
import sys
from math import cos, pi, sin

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
# Skjelettet, bevegelsene og kroppen hentes fra den første bamsen.
old = {'__file__': os.path.join(HERE, 'lag_bamse.py'), '__name__': 'bamse'}
exec(re.sub(r'\nmain\(\)\s*$', '\n', open(old['__file__'], encoding='utf8').read()), old)
ARM, arm, leg, torso = (old[k] for k in ('ARM', 'arm', 'leg', 'torso'))
EYE = {m: vec(m * 0.080, -0.150, 0.768) for m in (1, -1)}
CREAM, BROWN = vec(1.0, 0.86, 0.62), vec(0.10, 0.045, 0.03)


# --- Den snille ---

def ears(p, torn=False):
    d = np.full(len(p), 9, np.float32)
    for m in (1, -1):
        e = cut(ball(p, (m * 0.150, 0.010, 0.898), (0.086, 0.050, 0.086)), ball(p, (m * 0.156, -0.056, 0.898), (0.056, 0.036, 0.056)), 0.02)
        if torn and m < 0:  # det ene øret er revet av, og kanten er frynsete
            e = np.maximum(e, (p[:, 2] - 0.888) + 0.5 * (p[:, 0] + 0.15) + 0.045 * (noise(p, 60, 2) - 0.5))
        d = np.minimum(d, e)
    return d


def face(p):
    """Rundt hode med runde kinn og en liten snute."""
    d = ball(p, (0, -0.008, 0.752), (0.208, 0.182, 0.172))
    for m in (1, -1):
        d = join(d, ball(p, (m * 0.105, -0.095, 0.700), (0.080, 0.075, 0.065)), 0.05)
    return d


def head(p):
    d = join(face(p), ears(p), 0.03)
    return join(d, ball(p, (0, -0.172, 0.706), (0.078, 0.056, 0.056)), 0.022)


def smile(p):
    x, z = np.abs(p[:, 0]), p[:, 2]
    arc = np.abs(np.hypot(x - 0.034, z - 0.703) - 0.034) + 9 * (z > 0.703)
    return np.minimum(arc, x + 9 * ((z < 0.700) | (z > 0.725))) + 9 * (p[:, 1] > -0.14)


def seam(p):
    d = np.abs(p[:, 0]) + 9 * ((p[:, 2] > 0.60) & (p[:, 1] < 0))
    for m in (1, -1):
        d = np.minimum(d, np.abs(torso(p) - 0.016) + 9 * (np.minimum(arm(p, m), leg(p, m)) > 0.02))
    return d


def limbs(p, d):
    for m in (1, -1):
        d = join(d, arm(p, m), 0.025)
        d = join(d, leg(p, m), 0.025)
    return d


def kind(p):
    d = limbs(p, join(torso(p), head(p), 0.035))
    return d + 0.006 * (noise(p, 48, 3) - 0.5) + 0.004 * smooth(0.006, 0.001, seam(p)) + 0.005 * smooth(0.006, 0.001, smile(p))


def pale(p):
    """Magen, snuta, ørene og potene er lysere."""
    out = np.maximum(smooth(1.06, 0.94, np.hypot(p[:, 0] / 0.135, (p[:, 2] - 0.375) / 0.160)) * (p[:, 1] < -0.08) * (torso(p) < 0.02),
                     smooth(1.06, 0.92, np.hypot(p[:, 0] / 0.080, (p[:, 2] - 0.704) / 0.055)) * (p[:, 1] < -0.15))
    for m in (1, -1):
        out = np.maximum(out, smooth(1.1, 0.9, np.hypot((p[:, 0] - m * 0.156) / 0.056, (p[:, 2] - 0.898) / 0.056)) * (p[:, 1] < 0.0) * (p[:, 2] > 0.84))
        out = np.maximum(out, smooth(1.1, 0.9, np.hypot((p[:, 0] - m * 0.135) / 0.055, (p[:, 2] - 0.075) / 0.050)) * (p[:, 1] < -0.13))
    return out


def kind_colour(p, n, open_):
    c = f.mix(vec(0.80, 0.80, 0.80), vec(1.0, 1.0, 1.0), smooth(0.25, 0.75, noise(p, 90, 3)))
    c = c * (0.76 + 0.24 * pale(p))[:, None]
    stitches = smooth(0.0045, 0.002, seam(p)) * (np.sin(p[:, 2] * 420) > -0.2)
    c = f.mix(c, c * 0.5, stitches)
    c = f.mix(c, vec(0.10, 0.07, 0.07), smooth(0.0066, 0.003, smile(p)))
    return c * (open_ ** 0.45 * (0.88 + 0.12 * n[:, 2]))[:, None]


# --- Den råtne ---

def line(x):
    """Sømmen der munnen er. Den er smilet til den snille, men henger skjevt."""
    return 0.670 + 1.9 * x * x - 0.10 * x + 0.004 * np.sin(x * 70)


def gape(x):
    """Hvor mye sømmen har sprikt: nesten ikke på den ene siden, mye på den andre."""
    return 0.0045 + 0.033 * np.sqrt(np.clip(1 - ((x - 0.078) / 0.066) ** 2, 0, 1)) + 0.007 * np.sqrt(np.clip(1 - ((x + 0.085) / 0.034) ** 2, 0, 1))


def grin(p):
    """Munnen er en søm som har røket. Mindre enn null inni."""
    x, z = p[:, 0], p[:, 2]
    ragged = 0.009 * (noise(p, 80, 2) - 0.5) * smooth(0.004, 0.014, gape(x))
    return np.maximum(np.maximum(np.abs(z - line(x)) - gape(x) + ragged, np.abs(x - 0.012) - 0.135), p[:, 1] + 0.085)


def rip(p):
    """Sømmen på magen har sprukket."""
    side = p[:, 0] - 0.018 * np.sin(p[:, 2] * 34) - 0.02
    wide = 0.040 * np.sqrt(np.clip(1 - ((p[:, 2] - 0.385) / 0.135) ** 2, 0, 1))
    return np.maximum(np.abs(side) - wide + 0.006 + 0.014 * (noise(p, 80, 2) - 0.5), p[:, 1] + 0.05)


def stuffing(p):
    d = ball(p, (0.02, -0.105, 0.375), (0.060, 0.078, 0.120))
    d = np.minimum(d, ball(p, (0.045, -0.150, 0.300), (0.052, 0.038, 0.034)))
    d = np.minimum(d, ball(p, (-0.135, 0.000, 0.885), (0.034, 0.026, 0.034)))
    d = np.minimum(d, ball(p, (0.072, -0.118, 0.678), (0.052, 0.050, 0.026)))  # fyllet tyter ut av munnen
    d = np.minimum(d, ball(p, (0.088, -0.140, 0.660), (0.028, 0.034, 0.026)))
    d = np.minimum(d, ball(p, (-0.262, -0.030, 0.515), (0.030, 0.034, 0.028)))
    return d + 0.034 * (noise(p, 34, 4) - 0.5)


def shell(p):
    d = join(face(p) + 0.006, ears(p, True), 0.03)
    d = join(d, ball(p, (0, -0.168, 0.722), (0.076, 0.053, 0.044)), 0.022)
    d = limbs(p, join(torso(p) + 0.012 * noise(p, 9), d, 0.035))
    d = d + 0.020 * (noise(p, 20, 3) - 0.5) + 0.008 * (noise(p, 60, 2) - 0.5)
    for m in (1, -1):
        d = d + 0.012 * smooth(1.25, 0.6, np.linalg.norm((p - EYE[m]) / vec(0.05, 0.09, 0.05), axis=1))  # knappen er trukket inn i stoffet
    return d


def rotten(p):
    d = cut(cut(shell(p), grin(p), 0.010), rip(p), 0.012)
    return np.minimum(d, stuffing(p))


def rotten_colour(p, n, open_):
    damp, spots, fine = noise(p, 7, 3), noise(p, 17, 3), noise(p, 90, 3)
    c = f.mix(vec(0.34, 0.29, 0.22), vec(0.66, 0.59, 0.47), smooth(0.2, 0.8, fine))
    c = c * (0.75 + 0.35 * pale(p))[:, None]
    c = f.mix(c, vec(0.10, 0.075, 0.055), smooth(0.46, 0.62, damp) * 0.85)                     # vått og brunt
    moss = smooth(0.50, 0.60, spots) * smooth(-0.5, 0.5, n[:, 2] + 0.8 * (damp - 0.4))
    c = f.mix(c, f.mix(vec(0.09, 0.14, 0.045), vec(0.24, 0.32, 0.09), fine), moss * 0.9)       # mose der det kan ligge vann
    c = f.mix(c, vec(0.62, 0.66, 0.58), smooth(0.66, 0.74, noise(p + 3, 24, 3)) * 0.6)           # mugg
    c = f.mix(c, vec(0.07, 0.05, 0.04), smooth(0.0050, 0.002, seam(p)) * 0.9)
    edge = np.minimum(np.abs(grin(p)), np.abs(rip(p)))
    c = f.mix(c, vec(0.06, 0.045, 0.035), smooth(0.022, 0.004, edge) * (p[:, 1] < 0) * 0.8)
    inside = smooth(0.004, -0.006, grin(p))
    c = f.mix(c, vec(0.020, 0.014, 0.013), inside)
    for m in (1, -1):
        c = f.mix(c, vec(0.05, 0.037, 0.03), 0.85 * smooth(1.5, 0.8, np.linalg.norm((p - EYE[m]) / vec(0.052, 0.09, 0.052), axis=1)))  # skitt rundt knappene
    cotton = smooth(0.006, 0.001, stuffing(p)) * (shell(p) > -0.05)
    c = f.mix(c, f.mix(vec(0.52, 0.49, 0.40), vec(0.88, 0.85, 0.74), fine) * (0.7 + 0.3 * smooth(0.6, 0.4, damp))[:, None], cotton)
    return c * (open_ ** 0.7 * (0.86 + 0.14 * n[:, 2]))[:, None]


def weights(p):
    return old['weights'](p)


# --- Småting med egen farge: øyne, skjerf, nøkkel, tenner. Alt i samme nett, så det blir ett tegnekall ---

class Bits:
    def __init__(self):
        self.points, self.faces, self.colours, self.bones = [], [], [], []

    def add(self, points, faces, colour, bone):
        first = sum(map(len, self.points))
        points = np.asarray(points, np.float32)
        self.points.append(points)
        self.faces.append(np.asarray(faces) + first)
        self.colours.append(np.broadcast_to(np.asarray(colour, np.float32), (len(points), 3)))
        self.bones += [bone] * len(points)

    def dome(self, at, r, colour, bone, deep=0.85, rings=6, around=18, out=(0, -1, 0)):
        """En halvkule som peker ut."""
        o = vec(*out) / np.linalg.norm(out)
        side = np.cross(vec(0, 0, 1), o); side /= np.linalg.norm(side)
        up = np.cross(o, side)
        pts = [np.asarray(at) + r * cos(a) * (cos(b) * side + sin(b) * up) + r * deep * sin(a) * o
               for a in np.linspace(0, pi / 2, rings) for b in np.arange(around) / around * 2 * pi]
        fs = []
        for i in range(rings - 1):
            for k in range(around):
                a, b = i * around + k, i * around + (k + 1) % around
                fs += [(a, b, a + around), (b, b + around, a + around)]
        self.add(pts, fs, colour, bone)

    def cone(self, a, b, r, colour, bone, sides=5, tip=None):
        a, b = vec(*a), vec(*b)
        o = (b - a) / np.linalg.norm(b - a)
        side = np.cross(o, vec(0, 1, 0.3)); side /= np.linalg.norm(side)
        up = np.cross(o, side)
        ring = [a + r * (cos(t) * side + sin(t) * up) for t in np.arange(sides) / sides * 2 * pi]
        shade = np.array([np.asarray(colour) * 0.55] * sides + [np.asarray(tip if tip is not None else colour)])
        self.add(ring + [b], [(i, (i + 1) % sides, sides) for i in range(sides)], shade, bone)

    def form(self, shape, low, high, step, triangles, colour, bone):
        """En form med avstander, forenklet og farget per punkt."""
        points, faces = f.surface(shape, low, high, step)
        o = f.make_mesh('Hjelp', points, faces, triangles)
        points = f.points_of(o.data)
        o.data.calc_loop_triangles()
        faces = np.array([t.vertices[:] for t in o.data.loop_triangles])
        self.add(points, faces, colour(points, f.normals_of(shape, points)), bone)
        bpy.data.objects.remove(o)

    def decal(self, shape, inside, bone, colour, low, high, steps=22, lift=0.004):
        """En lapp som følger flaten under. inside(x, z) er under null der lappen er."""
        xs, zs = np.linspace(low[0], high[0], steps), np.linspace(low[1], high[1], steps)
        gx, gz = (a.ravel() for a in np.meshgrid(xs, zs, indexing='ij'))
        # Punkter utenfor trekkes inn til kanten, så den blir glatt.
        q = np.stack([gx, gz], 1).astype(np.float32)
        for _ in range(12):
            d = inside(q[:, 0], q[:, 1])
            e = 1e-3
            g = np.stack([inside(q[:, 0] + e, q[:, 1]) - inside(q[:, 0] - e, q[:, 1]), inside(q[:, 0], q[:, 1] + e) - inside(q[:, 0], q[:, 1] - e)], 1) / (2 * e)
            q -= (np.maximum(d, 0) / np.maximum((g * g).sum(1), 1e-4))[:, None] * g * 0.8
        p = np.stack([q[:, 0], np.full(len(q), -0.4, np.float32), q[:, 1]], 1)
        for _ in range(40):
            p[:, 1] += shape(p) * 0.8
        puff = np.clip(-inside(q[:, 0], q[:, 1]) / 0.012, 0, 1)
        p += f.normals_of(shape, p) * (lift * puff - 0.001)[:, None]
        fs = []
        d = inside(gx, gz)
        for i in range(steps - 1):
            for k in range(steps - 1):
                a, b, c, e = i * steps + k, (i + 1) * steps + k, (i + 1) * steps + k + 1, i * steps + k + 1
                if min(d[a], d[b], d[c], d[e]) < 0:
                    fs += [(a, b, c), (a, c, e)]
        self.add(p, fs, colour, bone)

    def disc(self, shape, at, wide, high, colour, bone, lift):
        """En rund, myk lapp på flaten."""
        ring = [(k, t) for k in (0.34, 0.68, 1.0) for t in np.arange(20) / 20 * 2 * pi]
        q = np.array([(at[0], -0.4, at[1])] + [(at[0] + wide * k * cos(t), -0.4, at[1] + high * k * sin(t)) for k, t in ring], np.float32)
        for _ in range(50):
            q[:, 1] += shape(q) * 0.8
        q += f.normals_of(shape, q, 0.012) * (lift * np.array([1] + [1 - k ** 4 for k, _ in ring]) + 0.0006)[:, None]
        fs = [(0, 1 + k, 1 + (k + 1) % 20) for k in range(20)]
        for i in range(2):
            for k in range(20):
                a, b, c, d = (1 + i * 20 + k, 1 + i * 20 + (k + 1) % 20, 21 + i * 20 + k, 21 + i * 20 + (k + 1) % 20)
                fs += [(a, c, b), (b, c, d)]
        self.add(q, fs, colour, bone)

    def mesh(self, name, rig, rough):
        points, faces = np.concatenate(self.points), np.concatenate(self.faces)
        o = f.make_mesh(name, points, faces)
        rgba = np.ones((len(points), 4), np.float32)
        rgba[:, :3] = np.concatenate(self.colours)
        assert len(o.data.vertices) == len(points)
        o.data.color_attributes.new('Farge', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', rgba.ravel())
        m = f.material(name, rough=rough, two_sided=True)
        node = m.node_tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name = 'Farge'
        m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        o.data.materials.append(m)
        bones = np.array(self.bones)
        f.bind(o, rig, {b: (bones == b).astype(np.float32) for b in set(self.bones)})
        return o


def scarf(torn):
    def shape(p):
        r = np.hypot(p[:, 0] / 1.02, (p[:, 1] - 0.004) / 0.90)
        rib = 0.0035 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 40)
        d = np.hypot((r - 0.128) / 1.0, (p[:, 2] - 0.620 - 0.05 * p[:, 1]) / 1.15) - 0.036 + rib
        d = join(d, ball(p, (0.075, -0.142, 0.606), (0.042, 0.030, 0.036)), 0.008)
        return np.maximum(d, 0.03 - ball(p, (0.10, 0.05, 0.60), (0.05, 0.07, 0.05))) if torn else d

    def colour(p, n):
        around = np.arctan2(p[:, 1], p[:, 0]) * 0.13
        stripe = np.sin(around * 100) > 0
        c = np.where(stripe[:, None], vec(1.0, 0.90, 0.72), vec(0.16, 0.42, 0.78))
        if torn:
            c = f.mix(c * vec(0.30, 0.26, 0.19), vec(0.05, 0.05, 0.03), smooth(0.4, 0.65, noise(p, 18, 3)) * 0.85)
        return c * (0.72 + 0.28 * np.clip(n[:, 2] * 0.6 + 0.5, 0, 1))[:, None]
    return shape, colour


def tails(b, torn):
    """Endene på skjerfet henger ned foran, med skarpe striper."""
    r = np.random.default_rng(2)
    for x, low, lean, out in ((0.088, 0.430, 0.30, 0.0), (0.062, 0.490, -0.10, 0.012)):
        rows, pts, fs, cs = 7, [], [], []
        for i in range(rows):
            for edge in (i, i + 1):
                z = 0.600 + (low - 0.600) * edge / rows
                for k in range(5):
                    at = x + lean * (0.600 - z) + (k / 4 - 0.5) * 0.062
                    q = vec(at, -0.4, z)[None]
                    for _ in range(30):
                        q[:, 1] += np.minimum(torso(q), 0.1) * 0.8
                    y = min(q[0, 1] - 0.014, -0.128) - out - 0.006 * sin(edge * 1.4 + k) * edge / rows
                    fray = r.uniform(-0.045, 0.01) if torn and edge == rows else 0
                    pts.append((at, y, z - fray))
                    c = vec(1.0, 0.90, 0.72) if i % 2 else vec(0.16, 0.42, 0.78)
                    c = c * (0.80 + 0.20 * cos(k * 1.6))
                    if torn:
                        c = f.mix(c * vec(0.34, 0.30, 0.22), vec(0.05, 0.05, 0.03), np.float32(0.8 * noise(q * 1.0, 30, 2)[0]))
                    cs.append(c)
            first = i * 10
            for k in range(4):
                if torn and (i, k) in ((3, 3), (4, 3), (5, 0), (6, 2)):
                    continue
                fs += [(first + k, first + k + 5, first + k + 1), (first + k + 1, first + k + 5, first + k + 6)]
        b.add(pts, fs, cs, 'Bryst')
        end = np.array(pts[-5:])
        for k in range(9):  # frynser
            t = k / 8 * 4
            i = min(3, int(t))
            q = end[i] + (end[i + 1] - end[i]) * (t - i)
            b.cone(q, q + vec(0, 0.002, -0.022), 0.0038, cs[-1], 'Bryst', 3)


def key(rust):
    """Nøkkelen på ryggen, som en trekkopp-leke."""
    def shape(p):
        d = tube(p, [(0, 0.10, 0.44), (0, 0.235, 0.44)], (0.012, 0.012))
        for m in (1, -1):
            q = p - vec(m * 0.043, 0.245, 0.44)
            d = np.minimum(d, np.hypot(np.hypot(q[:, 0], q[:, 2]) - 0.030, q[:, 1]) - 0.010)
        return d

    def colour(p, n):
        c = np.broadcast_to(vec(0.95, 0.66, 0.16), (len(p), 3)) * (0.65 + 0.35 * np.clip(n[:, 2] + 0.4, 0, 1))[:, None]
        return f.mix(c * 0.35, vec(0.20, 0.07, 0.025), smooth(0.35, 0.6, noise(p, 60, 2))) if rust else c
    return shape, colour


def heart(x, z):
    x, z = np.abs(x + 0.055) / 0.046, (z - 0.425) / 0.046
    return (np.hypot(x, z * 1.12 - 0.72 * np.sqrt(np.abs(x) + 1e-4) + 0.10) - 0.95) * 0.03


def kind_bits(rig):
    b = Bits()
    for m in (1, -1):
        at = EYE[m] + vec(0, -0.006, 0)
        out = vec(m * 0.30, -1, 0.05)
        b.dome(at, 0.046, BROWN * 0.35, 'Hode', 0.85, 7, 24, out)
        o = out / np.linalg.norm(out)
        b.dome(at + o * 0.0215 + vec(0, 0, -0.008), 0.0315, vec(0.30, 0.13, 0.05), 'Hode', 0.52, 4, 20, out)      # brunt skjær nederst
        b.dome(at + o * 0.0250 + vec(0, 0, 0.003), 0.0285, BROWN * 0.12, 'Hode', 0.52, 4, 20, out)
        b.dome(at + o * 0.0345 + vec(0.011, -0.002, 0.016), 0.0115, vec(1, 1, 1), 'Hode', 0.5, 3, 14, out)
        b.dome(at + o * 0.0365 + vec(-0.011, -0.001, -0.013), 0.0055, vec(0.9, 0.95, 1), 'Hode', 0.5, 3, 10, out)
        b.disc(kind, (m * 0.137, 0.704), 0.024, 0.017, vec(1.0, 0.42, 0.40), 'Hode', 0.003)
    b.form(lambda p: ball(p, (0, -0.222, 0.738), (0.029, 0.018, 0.019)), (-0.04, -0.25, 0.71), (0.04, -0.19, 0.77), 0.005, 160,
           lambda p, n: np.where((n[:, 2] > 0.75)[:, None], vec(0.42, 0.24, 0.20), vec(0.13, 0.055, 0.045)), 'Hode')
    b.decal(kind, heart, 'Bryst', vec(0.95, 0.16, 0.20), (-0.12, 0.36), (0.01, 0.49), 26, 0.007)
    b.form(scarf(False)[0], (-0.20, -0.24, 0.53), (0.20, 0.18, 0.70), 0.0065, 1500, scarf(False)[1], 'Bryst')
    tails(b, False)
    b.form(key(False)[0], (-0.10, 0.08, 0.38), (0.10, 0.27, 0.50), 0.0045, 420, key(False)[1], 'Nøkkel')
    return b.mesh('Øyne', rig, 0.3)


def rotten_bits(rig):
    b = Bits()
    r = np.random.default_rng(4)
    twine = vec(0.13, 0.085, 0.06)

    def on(x, z, lift=0.0):
        """Et punkt på framsiden av hodet."""
        q = vec(x, -0.4, z)[None].astype(np.float32)
        for _ in range(60):
            q[:, 1] += shell(q) * 0.7
        return q[0] + vec(0, -lift, 0)

    def thread(points, r=0.0032, colour=twine):
        for p, q in zip(points, points[1:]):
            p, q = vec(*p), vec(*q)
            b.cone(p, p + (q - p) * 1.25, r, colour, 'Hode', 4)
            b.cone(q, q + (p - q) * 1.25, r, colour, 'Hode', 4)

    def button(at, out, r, colour, dirt, rough):
        """En matt knapp med kant og fire hull, og tråden i kryss."""
        o = vec(*out) / np.linalg.norm(out)
        side = np.cross(vec(0.12, 0, 1), o); side /= np.linalg.norm(side)
        up = np.cross(o, side)
        at = vec(*at)
        hole = [(sx * 0.24 * r, sz * 0.24 * r) for sx, sz in ((1, 1), (-1, -1), (1, -1), (-1, 1))]

        def shape(p):
            q = p - at
            x, y, z = q @ side, q @ o, q @ up
            far = np.hypot(x, z)
            chip = 0.006 * (noise(p + rough, 45, 2) > 0.62) * (far > 0.8 * r)
            d = np.maximum(far - r + chip, np.abs(y - 0.004) - 0.0055)
            d = np.minimum(d, np.hypot(far - 0.86 * r + chip, y - 0.0085) - 0.0065)
            for hx, hz in hole:
                d = np.maximum(d, 0.115 * r - np.hypot(x - hx, z - hz))
            return d

        def paint(p, n):
            q = p - at
            far = np.hypot(q @ side, q @ up) / r
            c = np.broadcast_to(vec(*colour), (len(p), 3)) * (0.75 + 0.5 * noise(p, 55, 3))[:, None]
            grime = np.maximum(smooth(0.42, 0.66, noise(p + rough, 26, 3)), smooth(0.06, 0.0, np.abs(far - 0.72)))
            c = f.mix(c, vec(*dirt), grime * 0.75)
            return c * (0.55 + 0.45 * np.clip(n @ o, 0, 1))[:, None]
        reach = r + 0.022
        b.form(shape, at - reach, at + reach, 0.0032, 620, paint, 'Hode')
        # Mørkt bak hullene.
        b.dome(at + o * 0.001, 0.42 * r, vec(0.012, 0.009, 0.008), 'Hode', 0.02, 2, 12, o)
        for (ax, az), (bx, bz) in ((hole[0], hole[1]), (hole[2], hole[3])):
            thread([at + side * x + up * z + o * d for x, z, d in ((ax, az, 0.004), (ax * 0.6, az * 0.6, 0.013), (bx * 0.6, bz * 0.6, 0.013), (bx, bz, 0.004))], 0.0034, vec(0.30, 0.22, 0.14))

    # Øynene er to ulike knapper. Den ene er sydd fast, den andre har løsnet og henger i tråden.
    eye = on(EYE[1][0], EYE[1][2])
    button(eye + vec(0, -0.003, 0), (0.42, -1, 0.10), 0.050, (0.50, 0.43, 0.30), (0.13, 0.095, 0.06), 0.0)
    was = on(EYE[-1][0], EYE[-1][2])
    low = on(EYE[-1][0] - 0.010, EYE[-1][2] - 0.018)
    button(low + vec(-0.004, -0.020, 0), (-0.36, -1, -0.26), 0.043, (0.115, 0.055, 0.045), (0.035, 0.028, 0.02), 4.0)
    for k in (-1, 1):
        thread([was + vec(k * 0.007, 0.004, 0.012), was + vec(k * 0.009 - 0.003, -0.018, 0.004), low + vec(k * 0.010 - 0.004, -0.030, 0.012)])
    thread([was + vec(0.004, 0.004, 0.016), was + vec(0.020, -0.014, 0.010), was + vec(0.026, -0.016, -0.012)], 0.0026)
    # Stingene over munnen. De fleste holder, men der sømmen har sprukket, henger bare endene igjen.
    for i, x in enumerate(np.linspace(-0.112, 0.138, 13)):
        x = x + r.uniform(-0.004, 0.004)
        z, wide = line(x), gape(x)
        lean = r.uniform(-0.010, 0.010)
        top, end = on(x + lean, z + wide + 0.015, -0.002), on(x - lean, z - wide - 0.015, -0.002)
        if wide > 0.016 and i % 3:
            loose = [top, on(x + lean, z + wide + 0.004, 0.005)]
            loose.append(loose[-1] + vec(r.uniform(-0.012, 0.012), -0.006, -r.uniform(0.014, 0.030)))
            thread(loose, 0.0028)
            thread([end, on(x - lean, z - wide - 0.005, 0.005), on(x - lean, z - wide - 0.005, 0.012) + vec(r.uniform(-0.01, 0.01), 0, -0.012)], 0.0028)
        else:
            mid = (top + end) / 2 + vec(0, -0.007 - 0.25 * wide, 0)
            thread([top, mid, end], 0.0034)
    # Snuten er den samme som før, bare tørr og sprukket.
    b.form(lambda p: ball(p, (0.002, -0.218, 0.746), (0.028, 0.017, 0.018)) + 0.006 * (noise(p, 70, 2) - 0.5), (-0.04, -0.25, 0.70), (0.045, -0.19, 0.77), 0.005, 160,
           lambda p, n: f.mix(vec(0.050, 0.036, 0.03), vec(0.17, 0.13, 0.10), smooth(0.4, 0.7, noise(p, 60, 2)) * (n[:, 2] > 0)), 'Hode')
    # Greiner stikker ut av potene som klør.
    for m, side in ((1, 'L'), (-1, 'R')):
        at = vec(*ARM[m][2])
        for k in range(4):
            a = (k - 1.5) * 0.42
            base = at + vec(m * 0.045 * cos(a), -0.050, -0.05 * cos(a)) + vec(0, 0.045 * sin(a) * 2, 0)
            mid = base + vec(m * 0.030, 0.045 * sin(a), -0.055) * r.uniform(0.9, 1.2)
            b.cone(mid, base - (mid - base) * 0.5, 0.0085, vec(0.14, 0.10, 0.06), f'Hånd.{side}', 5)
            b.cone(mid - (mid - base) * 0.12, mid + vec(m * -0.012, -0.022, -0.050) * r.uniform(0.9, 1.3), 0.0085, vec(0.17, 0.125, 0.075), f'Hånd.{side}', 5, vec(0.40, 0.33, 0.22))
    # Sopp på skulderen og hodet.
    for at, size, bone in (((-0.150, -0.055, 0.600), 1.0, 'Bryst'), ((-0.176, -0.020, 0.592), 0.7, 'Bryst'), ((0.062, 0.020, 0.915), 0.8, 'Hode'), ((0.030, 0.036, 0.920), 0.55, 'Hode'), ((-0.120, -0.085, 0.612), 0.55, 'Bryst')):
        at = vec(*at)
        b.cone(at, at + vec(0, 0, 0.055 * size), 0.007 * size, vec(0.52, 0.48, 0.36), bone, 6)
        b.dome(at + vec(0, 0, 0.030 * size), 0.026 * size, vec(0.46, 0.40, 0.25), bone, 0.75, 4, 12, (0.05, -0.1, 1))
    b.form(scarf(True)[0], (-0.20, -0.24, 0.53), (0.20, 0.18, 0.70), 0.0065, 1500, scarf(True)[1], 'Bryst')
    tails(b, True)
    b.form(key(True)[0], (-0.10, 0.08, 0.38), (0.10, 0.27, 0.50), 0.0045, 420, key(True)[1], 'Nøkkel')
    return b.mesh('RåttenØyne', rig, 0.5)


HELP = """Slik endrer dere bamsen

Kropp og Øyne er den snille bamsen. Råtten og RåttenØyne er den samme bamsen når den har råtnet. Bare én av dem synes om gangen i spillet.
Den snille er lys med vilje. Spillet gir den farge. Fargene står i monstre/bamser.js.
Ikke gi nytt navn til deler, knokler eller bevegelser. Figuren skal stå midt på gulvet og se mot -Y.
"""


def main():
    s.clean()
    rig = old['skeleton']()
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    b = rig.data.edit_bones.new('Nøkkel')
    b.head, b.tail, b.parent = (0, 0.12, 0.44), (0, 0.22, 0.44), rig.data.edit_bones['Bryst']
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.pose.bones['Nøkkel'].rotation_mode = 'QUATERNION'
    for name, shape, colour, size, triangles in (('Kropp', kind, kind_colour, 768, 4600), ('Råtten', rotten, rotten_colour, 1024, 7200)):
        points, faces = f.surface(shape, (-0.52, -0.29, -0.03), (0.52, 0.22, 1.02), 0.0075)
        body = f.make_mesh(name, points, faces, triangles)
        body.data.materials.append(f.material(name, image=f.picture(name, f.paint(body, size, shape, colour)), rough=0.95))
        f.bind(body, rig, weights(f.points_of(body.data)))
    kind_bits(rig)
    rotten_bits(rig)
    old['moves'](rig)
    s.note(HELP)
    s.save(OUT)


main()
