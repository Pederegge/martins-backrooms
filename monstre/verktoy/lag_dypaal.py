"""Den store ålen i havet: samme lange kropp som lag_aal.py, men med hodet til en breiflabb fra dyphavet.

Enorm underkjeve med lange, tynne tenner, små bleke øyne, og en stilk i pannen med et lysende agn. Agnet er den siste perlen.
Kjør: python lag_dypaal.py <dypaal.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import lag_aal as a
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
rng = np.random.default_rng(23)
HINGE = (0, 0.46, -0.10)
# Lippene, fra midten foran og bakover til munnviken. Overkjeven er en bue, og underkjeven stikker langt fram.
UPPER = [(0.0, -0.56, 0.26), (0.20, -0.50, 0.21), (0.37, -0.26, 0.10), (0.46, 0.08, -0.02), (0.48, 0.38, -0.09)]
LOWER = [(0.0, -1.04, -0.02), (0.26, -0.95, -0.09), (0.43, -0.55, -0.22), (0.51, -0.05, -0.23), (0.50, 0.42, -0.14)]
STALK = [(0, -0.12, 0.74), (0, -0.20, 1.06), (0, -0.48, 1.34), (0, -0.88, 1.45), (0, -1.24, 1.36)]
LURE = (0, -1.36, 1.22)


def mirrored(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


def ridges(p, k=1.0):
    """Lange folder i huden, som om den er skåret i tre. De følger formen bakover."""
    warp = noise(p, (2.6, 1.8, 2.6), 3)
    wide = np.abs(np.sin(p[:, 2] * 11 + 15 * warp + np.abs(p[:, 0]) * 7 + 2.5 * p[:, 1])) ** 0.7
    fine = np.abs(np.sin(p[:, 2] * 31 + 34 * warp + np.abs(p[:, 0]) * 19 + 5 * p[:, 1])) ** 0.8
    return k * (0.45 * wide + 0.55 * fine - 0.6)


def hollow(p):
    """Rommet i munnen. Det går langt ned i svelget."""
    return np.minimum(ball(p, (0, -0.10, -0.06), (0.43, 0.74, 0.30)), ball(p, (0, 0.40, -0.10), (0.30, 0.62, 0.20)))


def upper(p):
    q = mirrored(p)
    d = tube(p, [(0, -0.34, 0.36), (0, 0.10, 0.36), (0, 0.70, 0.16), (0, 1.15, 0.0), (0, 1.42, 0.0)], (0.26, 0.45, 0.58, 0.51, 0.46))
    d = join(d, tube(q, UPPER, (0.080, 0.085, 0.085, 0.080, 0.085)), 0.09)
    d = join(d, tube(q, [(0.20, -0.42, 0.52), (0.36, -0.12, 0.62), (0.44, 0.24, 0.52)], (0.05, 0.10, 0.06)), 0.10)   # panna over øyet
    d = join(d, tube(q, [(0.34, -0.06, 0.66), (0.40, 0.02, 0.86)], (0.045, 0.008)), 0.05)       # pigger
    d = join(d, tube(q, [(0.46, 0.30, 0.46), (0.58, 0.42, 0.60)], (0.045, 0.008)), 0.05)
    d = join(d, tube(q, [(0.50, 0.66, 0.24), (0.66, 0.80, 0.32)], (0.050, 0.008)), 0.05)
    d = join(d, tube(p, [(0, 0.10, 0.74), (0, -0.12, 0.76)], (0.10, 0.065)), 0.12)              # festet til stilken
    d = cut(d, ball(q, (0.425, -0.17, 0.44), (0.105, 0.095, 0.085)), 0.05)
    d = cut(d, hollow(p), 0.05)
    d = np.maximum(d, np.where(p[:, 1] < 0.62, -0.13 - p[:, 2] - 0.25 * np.maximum(-p[:, 1], 0), -9))
    return d + 0.034 * ridges(p) + 0.045 * (noise(p, (13, 10, 13), 3) - 0.5)


def lower(p):
    q = mirrored(p)
    d = tube(q, LOWER, (0.095, 0.095, 0.095, 0.095, 0.105))
    bag = ball(p, (0, -0.16, -0.40), (0.52, 0.86, 0.40))
    bag = join(bag, ball(p, (0, 0.45, -0.38), (0.46, 0.50, 0.34)), 0.12)
    bag = cut(bag, ball(p, (0, -0.22, -0.16), (0.43, 0.76, 0.40)), 0.05)
    bag = np.maximum(bag, p[:, 2] + 0.16)
    d = join(d, bag, 0.10)
    for x, y in ((0.12, -0.92), (0.30, -0.72), (0.40, -0.36)):   # små pigger under haka
        d = join(d, tube(q, [(x, y, -0.42 + 0.3 * abs(y + 0.4)), (x * 1.25, y - 0.10, -0.62 + 0.3 * abs(y + 0.4))], (0.035, 0.006)), 0.05)
    return d + 0.034 * ridges(p) + 0.045 * (noise(p, (13, 10, 13), 3) - 0.5)


def hide(p):
    """Mørk, brun hud med lyse striper oppe på foldene."""
    c = f.mix(vec(0.10, 0.095, 0.090), vec(0.27, 0.25, 0.22), noise(p, (6, 4, 6), 3))
    c = f.mix(c, vec(0.66, 0.62, 0.55), smooth(0.10, 0.36, ridges(p)) * smooth(0.25, 0.75, noise(p, (7, 5, 7), 3)) * 0.9)
    return f.mix(c, vec(0.015, 0.013, 0.014), smooth(-0.32, -0.56, ridges(p)) * 0.8)


def head_colour(p, n, open_):
    inside = smooth(0.11, 0.02, hollow(p))
    c = f.mix(hide(p), vec(0.07, 0.015, 0.015), inside)
    c = f.mix(c, vec(0.006, 0.003, 0.004), inside * smooth(-0.35, 0.15, p[:, 1]))
    return c * (open_ ** 0.9)[:, None]


def jaw_colour(p, n, open_):
    inside = smooth(0.10, 0.02, ball(p, (0, -0.22, -0.16), (0.43, 0.76, 0.40))) * smooth(-0.5, 0.1, n[:, 2])
    c = f.mix(hide(p), vec(0.05, 0.012, 0.012), inside)
    c = f.mix(c, vec(0.006, 0.003, 0.004), inside * smooth(-0.55, 0.05, p[:, 1]))
    return c * (open_ ** 0.9)[:, None]


def body_colour(p, n, open_):
    y = p[:, 1]
    c = hide(p)
    at = np.round(y / 0.62) * 0.62
    spot = np.hypot(y - at, (p[:, 2] - 0.05 - 0.05 * np.sin(at * 9)) * 1.1) / np.maximum(0.10 * a.radius(at) / 0.5, 0.02)
    c = f.mix(c, vec(0.75, 0.50, 0.12), smooth(1.1, 0.6, spot) * (np.abs(p[:, 0]) > a.radius(y) * 0.35))
    return c * (open_ ** 0.8)[:, None]


class Net:
    """Samler flater som males punkt for punkt."""

    def __init__(self):
        self.points, self.faces, self.colours = [], [], []

    def tube(self, line, radii, colours, sides=6):
        line = [Vector(p) for p in line]
        first = len(self.points)
        for i, p in enumerate(line):
            way = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
            side = way.cross(Vector((0.31, 0.2, 0.93))).normalized()
            up = side.cross(way)
            for k in range(sides):
                w = 2 * pi * k / sides
                self.points.append(tuple(p + (side * cos(w) + up * sin(w)) * radii[i]))
                self.colours.append(np.array(colours[i]))
        for i in range(len(line) - 1):
            for k in range(sides):
                p, q = first + i * sides + k, first + i * sides + (k + 1) % sides
                self.faces += [(p, q, p + sides), (q, q + sides, p + sides)]

    def leaf(self, line, widths, side, colours):
        first = len(self.points)
        for p, w, c in zip(line, widths, colours):
            for k in (-1, 1):
                self.points.append(tuple(Vector(p) + Vector(side) * w * k))
                self.colours.append(np.array(c))
        for i in range(len(line) - 1):
            p = first + i * 2
            self.faces += [(p, p + 1, p + 2), (p + 1, p + 3, p + 2)]

    def out(self):
        return np.array(self.points), np.array(self.faces), np.array(self.colours)


def on(line, t):
    """Stedet t av veien langs en lippe."""
    line = np.array(line, float)
    far = np.concatenate(([0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))))
    return np.array([np.interp(t * far[-1], far, line[:, k]) for k in range(3)])


def teeth(up):
    """Lange, tynne nåler i ulik lengde. De nederste er lengst og bøyer seg innover."""
    net = Net()
    line = UPPER if up else LOWER
    many = 13 if up else 14
    for m in (1, -1):
        for i in range(many):
            t = (i + 0.35 + 0.35 * rng.random()) / many * 0.94
            root = on(line, t)
            root[0] *= m
            long = rng.uniform(0.6, 1.0) * (1.45 if i % 3 == 1 else 0.85) * ((0.34 if up else 0.50) * (1 - 0.55 * t))
            z = -1 if up else 1
            inward = Vector((-m * 0.16 * (0.3 + t), 0.30, 0)) + Vector((rng.normal() * 0.07, rng.normal() * 0.07, 0))
            points, radii, colours = [], [], []
            for k in range(6):
                h = k / 5
                points.append(Vector(root) + Vector((0, 0, z * (long * h - 0.02))) + inward * long * h ** 1.8)
                radii.append((0.013 + 0.034 * long) * (1 - h) ** 0.8 + 0.0008)
                colours.append(np.array((0.20, 0.12, 0.10)) * (1 - min(1, 3 * h)) + np.array((0.60, 0.66, 0.64)) * min(1, 3 * h))
            net.tube(points, radii, colours, 5)
    return net.out()


def dark_fin(top):
    """Finnen langs kroppen, i samme mørke hud som resten."""
    points, faces, colours = a.fin(top)
    light = np.array([c[0] for c in colours])[:, None]
    return points, faces, np.array((0.10, 0.09, 0.08)) + light * np.array((0.26, 0.24, 0.20))


def eyes():
    """Små, bleke øyne som ikke ser på noe."""
    net = Net()
    for m in (1, -1):
        middle, out = Vector((m * 0.395, -0.165, 0.44)), Vector((m * 0.88, -0.46, 0.06)).normalized()
        line, radii, colours = [], [], []
        for i in range(8):
            t = i / 7 * pi * 0.62
            line.append(middle + out * 0.050 * cos(t))
            radii.append(max(0.0005, 0.050 * sin(t)))
            colours.append((0.42, 0.56, 0.60) if i < 2 else (0.78, 0.92, 0.94) if i < 5 else (0.30, 0.40, 0.44))
        net.tube(line, radii, colours, 14)
    return net.out()


def fins():
    """Fillete finner bak gjellene, og tynne tråder under haka og på ryggen av hodet."""
    net = Net()
    pale, dark = np.array((0.42, 0.36, 0.28)), np.array((0.09, 0.075, 0.065))
    for m in (1, -1):
        for i in range(11):
            w = -0.75 + 1.7 * i / 10
            long = rng.uniform(0.55, 0.95) * (1 - 0.35 * abs(i - 5) / 5)
            root = Vector((m * 0.46, 0.92 + 0.05 * cos(w), 0.02 + 0.16 * sin(w)))
            way = Vector((m * 0.62, 0.66, 0.0)) + Vector((0, 0.0, 0.75 * sin(w)))
            line = [root + way * long * h + Vector((0, 0.16, 0)) * h * h for h in (0, 0.25, 0.5, 0.75, 1)]
            net.tube(line, [0.017, 0.013, 0.009, 0.006, 0.002], [pale * (0.6 + 0.4 * h) for h in (0, 0.25, 0.5, 0.75, 1)], 4)
            # Huden mellom strålene er revet opp.
            net.leaf(line[:4], [0.020, 0.052, 0.050, 0.012], (0, -0.25, 0.97), [dark, dark * 1.4, dark * 1.2, dark])
    for i in range(16):
        w = rng.uniform(-1, 1)
        if i % 2:
            root = Vector((0.36 * w, 0.30 + 0.5 * rng.random(), 0.66 - 0.22 * w * w))
            way = Vector((0.35 * w, 0.75, 0.60))
        else:
            root = Vector((0.40 * w, -0.55 + 0.7 * rng.random(), -0.70))
            way = Vector((0.2 * w, 0.42, -0.62))
        long = rng.uniform(0.35, 0.8)
        net.tube([root + way * long * h + Vector((0, 0.25 * h * h * long, 0)) for h in (0, 0.33, 0.66, 1)], [0.012, 0.008, 0.005, 0.0015], [pale * 0.7] * 4, 4)
    return net.out()


def curve(points, n):
    """En myk linje gjennom punktene."""
    pts = [Vector(p) for p in points]
    out = []
    for i in range(n + 1):
        t = i / n * (len(pts) - 1)
        k = min(int(t), len(pts) - 2)
        u = t - k
        p0, p1, p2, p3 = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, len(pts) - 1)]
        out.append(0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    return out


def stalk():
    net = Net()
    line = curve(STALK + [LURE], 26)
    net.tube(line, [0.058 * (1 - 0.72 * (i / 26)) + 0.006 * sin(i * 2.4) for i in range(27)], [np.array((0.16, 0.15, 0.14)) * (1 - i / 26) + np.array((0.35, 0.55, 0.58)) * (i / 26) for i in range(27)], 8)
    return net.out()


def lure():
    """Agnet: en klar perle med korte, flisete tråder rundt."""
    net = Net()
    middle = Vector(LURE) + Vector((0, -0.05, -0.05))
    line = [middle + Vector((0, 0, 1)) * 0.105 * cos(i / 9 * pi) for i in range(10)]
    net.tube(line, [max(0.0008, 0.105 * sin(i / 9 * pi)) for i in range(10)], [(0.75, 1.0, 0.98)] * 10, 14)
    beads = net.out()
    net = Net()
    for i in range(18):
        w = rng.uniform(0, 2 * pi)
        way = Vector((cos(w) * 0.55, sin(w) * 0.55 - 0.25, -rng.uniform(0.35, 1.0))).normalized()
        long = rng.uniform(0.16, 0.36)
        net.tube([middle + way * (0.07 + long * h) + Vector((0.03 * sin(5 * h + i), 0, -0.05 * h * h)) for h in (0, 0.35, 0.7, 1)], [0.012, 0.009, 0.006, 0.0015], [np.array((0.35, 0.85, 0.85)) * (1 - 0.5 * h) for h in (0, 0.35, 0.7, 1)], 4)
    return beads, net.out()


def skeleton():
    a.HINGE = HINGE
    rig = a.skeleton()
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    line = STALK + [LURE]
    parent = 'Hode'
    for i in range(len(line) - 1):
        b = bones.new(f'Stilk{i}')
        b.head, b.tail, b.parent = Vector(line[i]), Vector(line[i + 1]), bones[parent]
        parent = b.name
    b = bones.new('Agn')
    b.head, b.tail, b.parent = Vector(LURE), Vector(LURE) + Vector((0, -0.05, -0.12)), bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def along_stalk(p):
    line = np.array(STALK + [LURE], float)
    far = np.linalg.norm(p[:, None, :] - (line[:-1] + line[1:])[None] / 2, axis=2)
    near = 1 / np.maximum(far, 0.02) ** 4
    near /= near.sum(axis=1, keepdims=True)
    return {f'Stilk{i}': near[:, i] for i in range(len(line) - 1)}


HELP = """Slik endrer dere den store ålen

Den er 13 meter lang og ligger rett ut her. I spillet er den 28 meter og buer seg etter veien den svømmer.
Kjeve er knokkelen som åpner munnen. Stilk0 til Stilk4 bøyer stilken, og Agn er lyset, den siste perlen.
Farger: mal rett på figuren i Texture Paint, og lagre bildene også.
Ikke gi nytt navn til knoklene, og ikke flytt på figuren.
"""


def main():
    s.clean()
    rig = skeleton()
    parts = (('Kropp', a.tube_body, body_colour, (-0.62, 0.78, -0.66), (0.62, a.LONG + 0.05, 0.62), 0.045, 5000, 1024, a.along_body),
             ('Hodet', upper, head_colour, (-0.80, -0.80, -0.70), (0.80, 1.50, 1.00), 0.022, 5400, 1024, lambda p: {'Hode': np.ones(len(p))}),
             ('Underkjeve', lower, jaw_colour, (-0.76, -1.20, -1.00), (0.76, 1.05, 0.12), 0.022, 2900, 1024, lambda p: {'Kjeve': np.ones(len(p))}))
    for name, shape, colour, low, high, step, triangles, size, w in parts:
        points, faces = f.surface(shape, low, high, step)
        body = f.make_mesh(name, points, faces, triangles)
        body.data.materials.append(f.material(name, image=f.picture(name, f.paint(body, size, shape, colour)), rough=0.35))
        f.bind(body, rig, w(f.points_of(body.data)))
    horn = a.coloured('Tenner', 0.4)
    a.painted('Tenner oppe', rig, 'Hode', *teeth(True), horn)
    a.painted('Tenner nede', rig, 'Kjeve', *teeth(False), horn)
    a.painted('Øyne', rig, 'Hode', *eyes(), a.coloured('Øye', 0.1))
    skin = a.coloured('Finne', 0.6)
    a.painted('Finner', rig, 'Hode', *fins(), skin, flat=True)
    a.painted('Finne', rig, a.along_body, *dark_fin(True), skin, flat=True)
    a.painted('Finne under', rig, a.along_body, *dark_fin(False), skin, flat=True)
    a.painted('Stilk', rig, along_stalk, *stalk(), a.coloured('Stilk', 0.5))
    bead, threads = lure()
    glow = a.coloured('Agn', 0.2)
    a.painted('Perle', rig, 'Agn', *bead, glow)
    a.painted('Tråder', rig, 'Agn', *threads, glow, flat=True)
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    main()
