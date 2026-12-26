"""Bygger det enorme blekksprutmonsteret i stormen, etter Martins tegning av monster 3.

Høyt, rett hode med to store øyne og smale pupiller, hengende kjeve med taggete tenner, og en lang kropp som blir bredere nedover.
I spillet er det ti ganger så stort som her. De åtte lange armene lages av spillet, så de kan nå båten.
Kjør: python lag_blekksprut.py <blekksprut.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
TRIANGLES = 12500
PURPLE, VIOLET = vec(0.31, 0.12, 0.45), vec(0.55, 0.30, 0.64)
BLUE, NAVY = vec(0.10, 0.24, 0.52), vec(0.035, 0.050, 0.150)
PISTACHIO = vec(0.62, 0.78, 0.43)
EYES = [(0.162, -0.318, 2.055), (-0.162, -0.318, 2.055)]
EYE = 0.132
MOUTH = 1.685  # høyden på midten av gapet


def feeler(i):
    """Korte tentakler henger som et skjegg langs kjeven og bak hodet."""
    m = 1 if i % 2 else -1
    k = i // 2
    x, y = 0.245 + 0.030 * k, -0.13 + 0.125 * k
    long = 0.46 + 0.10 * ((k * 2 + (m > 0)) % 3)
    return [(m * (x - 0.05), y, 1.78 + 0.05 * k), (m * (x + 0.035), y - 0.02, 1.66 + 0.04 * k), (m * (x + 0.055), y - 0.045, 1.66 - long * 0.38), (m * (x + 0.02 + 0.03 * sin(i * 2.1)), y - 0.02, 1.66 - long * 0.72), (m * (x + 0.07), y - 0.07, 1.66 - long)]


FEELERS = [feeler(i) for i in range(6)]
FEELER_R = (0.050, 0.058, 0.044, 0.028, 0.006)


def feelers(p):
    return np.minimum.reduce([tube(p, t, FEELER_R) for t in FEELERS])


def trunk(p):
    x, y, z = p.T
    d = tube(p, [(0, 0.10, 1.80), (0, 0.10, 1.50), (0, 0.06, 1.15), (0, 0.03, 0.70), (0, 0.0, 0.20), (0, 0, -0.60)], (0.24, 0.215, 0.245, 0.315, 0.405, 0.52))
    # Foldene går nedover kroppen, som tykke muskler som tvinner seg.
    turn = np.arctan2(y, x) + 1.1 * z
    d = d - 0.026 * smooth(1.55, 1.1, z) * (np.abs(np.sin(turn * 4)) ** 0.7 - 0.55)
    for m in (-1, 1):  # skuldre der de øverste armene kommer ut
        d = join(d, ball(p, (m * 0.17, 0.06, 1.24), (0.17, 0.15, 0.15)), 0.10)
        d = join(d, ball(p, (m * 0.19, 0.02, 0.86), (0.18, 0.18, 0.15)), 0.10)
    return d


def head(p):
    x, y, z = p.T
    d = ball(p, (0, 0.06, 2.065), (0.345, 0.420, 0.285))
    d = join(d, ball(p, (0, 0.36, 2.02), (0.235, 0.330, 0.235)), 0.15)
    # Kjeven er høy og rett.
    q = np.abs(np.stack([x, y + 0.075, z - 1.635], 1)) - np.stack([0.190 + 0 * x - 0.03 * smooth(0.12, 0, np.abs(z - 1.86)), 0.185 + 0 * x, 0.225 + 0 * x], 1)
    d = join(d, np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.075, 0.12)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.010, -0.385, 2.075), (m * 0.150, -0.395, 2.185), (m * 0.310, -0.165, 2.235)], (0.050, 0.072, 0.050)), 0.10)
        d = join(d, tube(p, [(m * 0.060, -0.385, 1.905), (m * 0.200, -0.360, 1.895), (m * 0.310, -0.12, 1.945)], (0.030, 0.044, 0.028)), 0.06)
        for k in range(4):  # rygger bakover hodet
            d = join(d, tube(p, [(m * (0.035 + 0.075 * k), -0.24 + 0.06 * k, 2.315 - 0.020 * k * k), (m * (0.060 + 0.085 * k), 0.12, 2.375 - 0.035 * k * k), (m * (0.050 + 0.065 * k), 0.58, 2.175 - 0.040 * k)], (0.016, 0.034, 0.012)), 0.05)
        for k in range(4):  # hud strammet over kjeven
            d = join(d, tube(p, [(m * 0.262, -0.20 + 0.075 * k, 1.90), (m * 0.246, -0.215 + 0.075 * k, 1.68), (m * 0.262, -0.18 + 0.070 * k, 1.42)], (0.020, 0.011, 0.020)), 0.03)
        d = cut(d, ball(p, (m * 0.038, -0.405, 1.935), (0.016, 0.050, 0.034)), 0.02)
    for c in EYES:
        m = 1 if c[0] > 0 else -1
        d = join(d, ball(p, c, (EYE * 1.20,) * 3), 0.05)
        # Lokkene ligger tungt over øyet. Sprekken er mandelformet og heller inn mot nesen.
        u, v = m * (x - c[0]), z - c[2] + 0.012
        u, v = u * 0.93 - v * 0.36, v * 0.93 - u * 0.36
        d = cut(d, ball(np.stack([u, y, v], 1), (0, c[1] - 0.13, 0), (0.122, 0.20, 0.064)), 0.012)
        d = np.maximum(d, -(np.linalg.norm(p - vec(*c), axis=1) - EYE * 1.02))
    drop = 1.6 * x * x
    d = cut(d, ball(np.stack([x, y, z + drop], 1), (0, -0.335, MOUTH), (0.232, 0.270, 0.150)), 0.025)
    # Kjøttet rundt tennene.
    for up in (-1, 1):
        d = join(d, tube(np.stack([x, y, z + drop], 1), [(-0.215, -0.17, MOUTH), (-0.150, -0.285, MOUTH + up * 0.118), (0, -0.335, MOUTH + up * 0.142), (0.150, -0.285, MOUTH + up * 0.118), (0.215, -0.17, MOUTH)], (0.018, 0.024, 0.026, 0.024, 0.018)), 0.02)
    return d


def shape(p):
    d = join(trunk(p), head(p), 0.08)
    d = join(d, feelers(p), 0.045)
    wart = np.maximum(0, noise(p, 19, 2) - 0.62)
    return d - 0.075 * wart * smooth(-0.40, -0.10, p[:, 1]) + 0.016 * (noise(p, (6, 6, 5), 3) - 0.5)


def rough(p):
    fold = np.abs(noise(p, (17, 17, 24), 3) - 0.5)
    return -0.0060 * smooth(0.09, 0, fold) + 0.0050 * noise(p, 70, 3)


def lit(p, n, height, e=0.003):
    h = height(p)
    slope = np.stack([(height(p + e * axis) - h) / e for axis in np.eye(3, dtype=np.float32)], 1)
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    bent = n - 1.4 * slope
    bent /= np.linalg.norm(bent, axis=1, keepdims=True)
    return np.clip(1 + (bent - n) @ vec(0.2, -0.45, 0.87), 0.45, 1.7)


def suckers(p, c, points):
    t = f.along(p, points)
    path = np.array(points, np.float32)
    i = np.clip(t.astype(int), 0, len(points) - 2)
    u = np.clip(t - i, 0, 1)[:, None]
    away = p - path[i] * (1 - u) - path[i + 1] * u
    away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-6)
    inward = vec(-0.35 * np.sign(points[0][0]), -0.93, 0)
    side = np.cross(inward, path[i + 1] - path[i])
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    a = np.abs(np.einsum('ij,ij->i', away, side))
    face = smooth(0.0, 0.3, away @ inward)
    ring = np.hypot((a - 0.42) / 0.34, ((t * 3.2) % 1 - 0.5) / 0.44)
    c = f.mix(c, VIOLET, 0.6 * face)
    c = f.mix(c, PISTACHIO * 0.85, 0.85 * smooth(1.0, 0.85, ring) * face)
    return f.mix(c, NAVY, 0.9 * smooth(0.62, 0.45, ring) * face)


def skin(p, n, open_):
    x, y, z = p.T
    patch, spots = noise(p, 3.2, 3), noise(p + 7, 12, 3)
    c = f.mix(PURPLE, BLUE, smooth(0.40, 0.62, 0.65 * patch + 0.35 * smooth(1.6, 0.2, z)))
    c = f.mix(c, VIOLET, 0.75 * smooth(0.55, 0.75, noise(p + 5, 5, 3)) * smooth(0.6, 1.5, z))
    c = f.mix(c, NAVY, 0.80 * smooth(0.48, 0.66, noise(p + 13, 4.5, 3)))
    c = f.mix(c, NAVY, 0.7 * smooth(0.55, 0.0, z))
    # Pistasjgrønne flekker, tettest på pannen og ryggen.
    c = f.mix(c, PISTACHIO * 0.8, 0.8 * smooth(0.66, 0.72, spots) * smooth(0.42, 0.55, noise(p + 31, 3, 2)))
    vein = np.abs(noise(p + 2, 5, 3) - 0.5)
    c = f.mix(c, vec(0.40, 0.10, 0.30), 0.5 * smooth(0.025, 0.004, vein) * smooth(0.45, 0.6, patch))
    c = c * lit(p, n, rough)[:, None]
    near = feelers(p)
    for t in FEELERS:
        mine = (tube(p, t, FEELER_R) < near + 1e-4) & (near < 0.02)
        if mine.any():
            c[mine] = suckers(p[mine], c[mine], t)
    for e in EYES:
        q = np.linalg.norm((p - vec(*e)) / (EYE * 1.12, EYE * 1.12, EYE * 0.72), axis=1)
        c = f.mix(c, vec(0.05, 0.015, 0.06), 0.9 * smooth(1.55, 1.10, q) * (y < e[1] + 0.05))
    gap = np.linalg.norm((np.stack([x, y, z + 1.6 * x * x], 1) - vec(0, -0.330, MOUTH)) / vec(0.240, 0.280, 0.158), axis=1)
    lips = smooth(1.30, 1.02, gap) * (y < -0.10)
    c = f.mix(c, vec(0.36, 0.10, 0.24), 0.75 * lips)
    inside = smooth(1.06, 0.96, gap)
    c = f.mix(c, f.mix(vec(0.016, 0.004, 0.018), vec(0.26, 0.05, 0.16), smooth(-0.16, -0.34, y)), inside)
    return c * (open_ ** 1.25 * (0.82 + 0.18 * n[:, 2]))[:, None]


def pieces():
    """Taggete tenner og de to øynene. Alfa 0 i fargen betyr øye, og det males av spillet."""
    rng = np.random.default_rng(7)
    points, faces, colours, bones, eyes = [], [], [], [], []
    for up in (1, -1):
        for row in range(2):
            many = 11 - 2 * row
            for i in range(many):
                a = (i / (many - 1) * 2 - 1) * (1.25 - 0.15 * row)
                x, y = (0.198 - 0.030 * row) * sin(a), -0.170 - (0.150 - 0.045 * row) * cos(a)
                edge = MOUTH - 1.6 * x * x + up * 0.128 * max(0.35, cos(a * 0.85))
                big = (i % 2 == (up > 0)) * 0.6 + 0.4
                long = (0.125 + 0.085 * rng.random()) * big * (1 if up < 0 else 0.85) * (0.7 if row else 1)
                wide = 0.022 * (0.75 + 0.4 * big)
                out, side = np.array((sin(a), -cos(a), 0)), np.array((cos(a), sin(a), 0))
                first = len(points)
                lean = side * long * 0.25 * (rng.random() - 0.5)
                for h, w, shift in ((-0.030, 1.0, 0), (long * 0.5, 0.72, 0.010)):
                    for k in range(5):
                        w2 = k / 5 * 2 * pi
                        points.append(np.array((x, y, edge - up * h)) + (side * cos(w2) + out * sin(w2)) * wide * w + out * shift)
                        colours.append(vec(0.42, 0.36, 0.30) if h < 0 else vec(0.74, 0.72, 0.56))
                points.append(np.array((x, y, edge - up * long)) + out * 0.004 + lean)
                colours.append(vec(0.86, 0.85, 0.70))
                bones += ['Hode' if up > 0 else 'Kjeve'] * 11
                for k in range(5):
                    j = (k + 1) % 5
                    faces += [(first + k, first + j, first + 5 + j, first + 5 + k), (first + 5 + k, first + 5 + j, first + 10)]
    for e, name in zip(EYES, ('Øye.L', 'Øye.R')):
        first, rows, sides = len(points), 7, 20
        for i in range(rows + 1):  # halvkulen som vender fram
            r = i / rows * pi * 0.56
            for k in range(sides):
                w = k / sides * 2 * pi
                points.append(np.array(e) + np.array((sin(r) * cos(w), -cos(r), sin(r) * sin(w))) * EYE)
                colours.append(vec(1, 1, 1)); bones.append(name); eyes.append(len(points) - 1)
        for i in range(rows):
            for k in range(sides):
                a, b = first + i * sides + k, first + i * sides + (k + 1) % sides
                faces.append((a, b, b + sides, a + sides) if i else (a, b + sides, a + sides))
    return np.array(points), faces, np.array(colours), bones, eyes


BONES = [('Rot', (0, 0, -0.6), (0, 0, -0.4), None), ('Kropp0', (0, 0, -0.1), (0, 0.02, 0.45), 'Rot'), ('Kropp1', (0, 0.03, 0.55), (0, 0.05, 1.0), 'Kropp0'), ('Kropp2', (0, 0.06, 1.05), (0, 0.10, 1.40), 'Kropp1'),
         ('Hode', (0, 0.10, 1.48), (0, 0.10, 2.30), 'Kropp2'), ('Kjeve', (0, 0.03, 1.72), (0, -0.30, 1.50), 'Hode'), ('Øye.L', EYES[0], (0.165, -0.5, 2.045), 'Hode'), ('Øye.R', EYES[1], (-0.165, -0.5, 2.045), 'Hode')]
for i, t in enumerate(FEELERS):
    for k in range(3):
        BONES.append((f'Skjegg{i}_{k}', t[k + 1], t[k + 2], f'Skjegg{i}_{k - 1}' if k else 'Hode'))


def weights(p):
    x, y, z = p.T
    near = feelers(p)
    rest_ = join(trunk(p), head(p), 0.08)
    loose = smooth(-0.015, 0.03, rest_ - near) * smooth(1.78, 1.68, z)
    out = {}
    for i, t in enumerate(FEELERS):
        mine = loose * (tube(p, t, FEELER_R) < near + 1e-4)
        at = f.along(p, t)
        one, two = smooth(1.7, 2.3, at), smooth(2.7, 3.3, at)
        for k, w in enumerate((1 - one, one * (1 - two), two)):
            out[f'Skjegg{i}_{k}'] = mine * w
    rest = 1 - loose
    skull = smooth(1.38, 1.50, z)
    jaw = skull * smooth(MOUTH + 0.03, MOUTH - 0.07, z + 1.6 * x * x) * smooth(0.02, -0.10, y)
    out['Hode'], out['Kjeve'] = rest * (skull - jaw), rest * jaw
    low = rest * (1 - skull)
    a, b = smooth(0.30, 0.75, z), smooth(0.85, 1.25, z)
    out['Kropp0'], out['Kropp1'], out['Kropp2'] = low * (1 - a), low * a * (1 - b), low * b
    return out


HELP = """Dette er blekksprutmonsteret i stormen, etter Martins tegning. I spillet er det ti ganger så stort.

De åtte lange armene og øynene males og beveges av spillet (monstre/blekksprut.js).
Vil du endre fargene, kan du male rett på bildet Hud i Texture Paint.
Ikke gi nytt navn til knoklene. Det skal se mot -Y.
"""


class Faces(list):
    def tolist(self):
        return list(self)


def main():
    s.clean()
    rig = s.rig_of(BONES)
    points, faces = f.surface(shape, (-0.66, -0.66, -0.62), (0.66, 0.80, 2.46), 0.0125)
    body = f.make_mesh('Kropp', points, faces, TRIANGLES)
    body.data.materials.append(f.material('Hud', image=f.picture('Hud', f.paint(body, 2048, shape, skin)), rough=0.35))
    f.bind(body, rig, weights(f.points_of(body.data)))
    points, faces, colours, bones, eyes = pieces()
    mesh = f.make_mesh('Tenner og øyne', points, Faces(faces))
    layer = mesh.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT')
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = colours
    rgba[eyes, 3] = 0
    layer.data.foreach_set('color_srgb', rgba.ravel())
    m = f.material('Tann', rough=0.35, two_sided=True)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    m.node_tree.links.new(node.outputs['Alpha'], m.node_tree.nodes['Principled BSDF'].inputs['Alpha'])
    mesh.data.materials.append(m)
    f.bind(mesh, rig, {n: np.array([b == n for b in bones], np.float32) for n in set(bones)})
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    main()
