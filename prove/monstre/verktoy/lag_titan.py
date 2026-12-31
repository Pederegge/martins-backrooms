"""Bygger titanen i den ødelagte byen: en utmagret, kritthvit kjempe med sprukken hud og hengende kjeve.

I spillet er den ti ganger så stor som her, altså rundt 26 meter. Spillet beveger alle leddene selv.
Kjør: python lag_titan.py <titan.blend>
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
TRIANGLES = 11800
HIP, KNEE, ANKLE = (0.150, 0.02, 1.320), (0.185, -0.055, 0.720), (0.200, 0.075, 0.130)
SHOULDER, ELBOW, WRIST = (0.330, -0.02, 2.060), (0.455, 0.07, 1.500), (0.480, -0.08, 0.980)
MOUTH = (0, -0.425, 2.265)
EYES = [(0.054, -0.418, 2.425), (-0.054, -0.418, 2.425)]


def flip(point, m):
    return (point[0] * m, *point[1:])


def finger(k):
    """Fire lange fingre og en tommel."""
    if k == 4:
        return [(0.455, -0.115, 0.93), (0.420, -0.190, 0.84), (0.425, -0.225, 0.74), (0.440, -0.235, 0.67)]
    x, y = 0.505 - 0.010 * k, -0.045 - 0.034 * k
    long = (0.30, 0.36, 0.37, 0.31)[k]
    return [(x - 0.012, y - 0.01, 0.90), (x + 0.010, y - 0.012, 0.90 - long * 0.42), (x + 0.002, y - 0.030, 0.90 - long * 0.75), (x - 0.020, y - 0.055, 0.90 - long)]


def toe(k):
    x = -0.082 + 0.052 * k
    long = (0.225, 0.262, 0.250, 0.205)[k]
    return [(0.200 + x * 0.75, -0.02, 0.060), (0.200 + x * 1.25, -0.06 - long * 0.45, 0.062), (0.200 + x * 1.42, -0.06 - long * 0.78, 0.044), (0.200 + x * 1.45, -0.06 - long, 0.022)]


def leg(p, m):
    q = p * vec(m, 1, 1)
    d = tube(q, [HIP, (0.175, -0.035, 1.04), KNEE], (0.098, 0.082, 0.058))
    d = join(d, tube(q, [KNEE, (0.195, 0.035, 0.50), ANKLE], (0.060, 0.064, 0.040)), 0.05)
    d = join(d, ball(q, (0.187, -0.075, 0.728), (0.062, 0.058, 0.072)), 0.03)          # kneskål
    d = join(d, tube(q, [(0.178, -0.095, 0.69), (0.196, -0.018, 0.38), (0.198, 0.02, 0.14)], (0.020, 0.017, 0.014)), 0.03)  # skinnebein
    d = join(d, tube(q, [(0.190, 0.06, 0.62), (0.200, 0.115, 0.44), (0.200, 0.135, 0.16)], (0.030, 0.042, 0.018)), 0.04)
    for x in (-0.045, 0.045):  # sener langs låret
        d = join(d, tube(q, [(0.155 + x, -0.055, 1.24), (0.178 + x * 1.2, -0.075, 1.00), (0.186 + x * 0.7, -0.065, 0.78)], (0.020, 0.024, 0.010)), 0.035)
    # Foten er bred og flat, med fire lange tær.
    d = join(d, ball(q, (0.200, -0.005, 0.070), (0.088, 0.150, 0.062)), 0.05)
    d = join(d, ball(q, (0.200, 0.135, 0.050), (0.056, 0.060, 0.050)), 0.04)
    for k in range(4):
        d = join(d, tube(q, toe(k), (0.040, 0.034, 0.026, 0.006)), 0.022)
        d = join(d, ball(q, toe(k)[1], (0.035, 0.035, 0.032)), 0.02)
        d = join(d, tube(q, [(0.200, 0.03, 0.135), toe(k)[1]], (0.012, 0.012)), 0.02)
    return d


def arm(p, m):
    q = p * vec(m, 1, 1)
    d = tube(q, [SHOULDER, (0.405, 0.03, 1.78), ELBOW], (0.075, 0.056, 0.042))
    d = join(d, tube(q, [ELBOW, (0.470, 0.01, 1.28), WRIST], (0.044, 0.046, 0.028)), 0.035)
    d = join(d, ball(q, (0.455, 0.088, 1.500), (0.045, 0.045, 0.055)), 0.02)
    d = join(d, tube(q, [(0.480, 0.03, 1.42), (0.500, -0.03, 1.18), (0.492, -0.07, 1.0)], (0.016, 0.018, 0.010)), 0.02)
    d = join(d, ball(q, (0.482, -0.095, 0.925), (0.034, 0.070, 0.065)), 0.03)
    for k in range(5):
        d = join(d, tube(q, finger(k), (0.024, 0.019, 0.015, 0.003)), 0.014)
        for knuckle in finger(k)[1:3]:
            d = join(d, ball(q, knuckle, (0.022, 0.022, 0.024)), 0.012)
    return d


def torso(p):
    x, y, z = p.T
    d = ball(p, (0, 0.03, 1.360), (0.200, 0.125, 0.115))
    for m in (-1, 1):  # hoftekammer
        d = join(d, tube(p, [(m * 0.05, -0.085, 1.33), (m * 0.17, -0.075, 1.43), (m * 0.19, 0.05, 1.46), (m * 0.06, 0.13, 1.42)], (0.016, 0.026, 0.026, 0.016)), 0.04)
    d = join(d, tube(p, [(0, 0.045, 1.38), (0, 0.065, 1.56), (0, 0.035, 1.74)], (0.110, 0.088, 0.130)), 0.09)
    chest = ball(p, (0, 0.005, 1.900), (0.265, 0.190, 0.265))
    # Ribbeina står ut under huden.
    bow = z + 0.30 * np.abs(x) - 0.35 * y
    rib = np.abs(((bow * 13.5) % 1) - 0.5) * 2
    chest += 0.020 * smooth(0.75, 0.15, rib) * smooth(2.08, 1.98, z) * smooth(1.66, 1.74, z) * smooth(0.015, 0.05, np.abs(x) + (y > 0.05) * 0.1)
    d = join(d, chest, 0.08)
    d = cut(d, ball(p, (0, -0.215, 1.640), (0.150, 0.105, 0.150)), 0.08)  # innsunken mage
    d = join(d, tube(p, [(-0.33, 0.0, 2.075), (-0.15, -0.095, 2.090), (0, -0.115, 2.045), (0.15, -0.095, 2.090), (0.33, 0.0, 2.075)], (0.045, 0.024, 0.018, 0.024, 0.045)), 0.05)
    d = join(d, tube(p, [(-0.32, 0.06, 2.07), (0, 0.13, 2.12), (0.32, 0.06, 2.07)], (0.055, 0.075, 0.055)), 0.10)
    for i in range(13):  # ryggraden
        t = i / 12
        at = (0, 0.155 + 0.055 * sin(pi * min(1, t * 1.15)) - 0.07 * t * t, 1.42 + 0.76 * t)
        d = join(d, ball(p, at, (0.024, 0.036, 0.022)), 0.025)
    d = join(d, tube(p, [(0, 0.03, 2.10), (0, -0.11, 2.235), (0, -0.215, 2.350)], (0.095, 0.066, 0.070)), 0.07)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.03, -0.105, 2.07), (m * 0.060, -0.17, 2.19), (m * 0.075, -0.225, 2.32)], (0.013, 0.015, 0.012)), 0.025)
    return d


def head(p):
    x, y, z = p.T
    d = ball(p, (0, -0.265, 2.450), (0.118, 0.165, 0.128))
    d = join(d, ball(p, (0, -0.365, 2.390), (0.090, 0.085, 0.095)), 0.05)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.012, -0.440, 2.452), (m * 0.060, -0.432, 2.472), (m * 0.108, -0.355, 2.468)], (0.012, 0.018, 0.012)), 0.025)
        d = join(d, tube(p, [(m * 0.040, -0.432, 2.360), (m * 0.090, -0.385, 2.378), (m * 0.112, -0.28, 2.392)], (0.013, 0.019, 0.012)), 0.025)
        # Kjeven henger i strenger av hud.
        for k in range(3):
            d = join(d, tube(p, [(m * (0.098 - 0.004 * k), -0.30 - 0.036 * k, 2.36), (m * (0.080 - 0.002 * k), -0.29 - 0.040 * k, 2.26), (m * (0.086 - 0.004 * k), -0.275 - 0.040 * k, 2.165)], (0.013, 0.0065, 0.013)), 0.012)
    d = join(d, tube(p, [(-0.092, -0.250, 2.185), (-0.075, -0.370, 2.140), (0, -0.425, 2.125), (0.075, -0.370, 2.140), (0.092, -0.250, 2.185)], (0.026, 0.027, 0.030, 0.027, 0.026)), 0.03)
    d = join(d, tube(p, [(0, -0.23, 2.20), (0, -0.33, 2.145)], (0.060, 0.045)), 0.04)
    for c in EYES:
        d = cut(d, ball(p, (c[0], c[1] - 0.010, c[2]), (0.033, 0.055, 0.027)), 0.014)
    for m in (-1, 1):
        d = cut(d, ball(p, (m * 0.014, -0.455, 2.375), (0.009, 0.030, 0.020)), 0.008)
    return cut(d, ball(p, (0, -0.400, 2.255), (0.074, 0.130, 0.078)), 0.018)


def shape(p):
    d = join(torso(p), head(p), 0.03)
    for m in (-1, 1):
        d = join(d, leg(p, m), 0.06)
        d = join(d, arm(p, m), 0.06)
    # Huden er sprukket som tørr leire.
    return d + 0.012 * (noise(p, (9, 9, 6), 3) - 0.5) + 0.006 * smooth(0.035, 0.0, cracks(p))


def cracks(p):
    bend = 0.06 * np.stack([noise(p + 3, 9, 2), noise(p + 11, 9, 2), noise(p + 19, 9, 2)], 1)
    return np.abs(noise(p + bend, 7.5, 2) - 0.5) + 0.03 * smooth(0.45, 0.6, noise(p + 5, 3, 2))


def rough(p):
    fine = np.abs(noise(p, 34, 3) - 0.5)
    return -0.0040 * smooth(0.05, 0, fine) + 0.0028 * noise(p, 95, 3) - 0.010 * smooth(0.028, 0, cracks(p))


def lit(p, n, height, e=0.0025):
    h = height(p)
    slope = np.stack([(height(p + e * axis) - h) / e for axis in np.eye(3, dtype=np.float32)], 1)
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    bent = n - 1.3 * slope
    bent /= np.linalg.norm(bent, axis=1, keepdims=True)
    return np.clip(1 + 0.8 * ((bent - n) @ vec(0.3, -0.45, 0.84)), 0.45, 1.35)


def skin(p, n, open_):
    x, y, z = p.T
    patch = noise(p, 5, 3)
    c = f.mix(vec(0.66, 0.655, 0.64), vec(0.90, 0.89, 0.87), smooth(0.30, 0.65, patch))
    c = f.mix(c, vec(0.55, 0.52, 0.50), 0.6 * smooth(0.55, 0.72, noise(p + 9, (17, 17, 8), 3)))
    vein = np.abs(noise(p + 2, 6, 3) - 0.5)  # blågrå årer under huden
    c = f.mix(c, vec(0.42, 0.47, 0.53), 0.45 * smooth(0.022, 0.004, vein) * smooth(0.4, 0.55, noise(p + 21, 3, 2)))
    c = c * lit(p, n, rough)[:, None]
    # Sot og støv på føtter, hender og nedover skinnebeina.
    dirt = np.maximum(smooth(0.55, 0.05, z + 0.25 * (noise(p, 8, 3) - 0.5)), smooth(1.05, 0.68, z) * (np.abs(x) > 0.36))
    c = f.mix(c, c * vec(0.40, 0.36, 0.33), 0.85 * dirt)
    run = smooth(0.62, 0.75, noise(p, (30, 30, 2.5), 2))  # striper som har rent nedover
    c = f.mix(c, c * vec(0.52, 0.50, 0.50), 0.5 * run * smooth(0.3, -0.2, n[:, 2]))
    c = f.mix(c, vec(0.075, 0.060, 0.060), 0.9 * smooth(0.020, 0.004, cracks(p)))
    for e in EYES:
        q = np.linalg.norm((p - vec(e[0], e[1] + 0.012, e[2])) / vec(0.042, 0.060, 0.036), axis=1)
        c = f.mix(c, vec(0.012, 0.010, 0.012), smooth(1.05, 0.70, q))
        c = f.mix(c, vec(0.16, 0.10, 0.11), 0.7 * smooth(1.7, 1.05, q) * smooth(0.85, 1.05, q))
    gap = np.linalg.norm((p - vec(0, -0.395, 2.255)) / vec(0.080, 0.136, 0.084), axis=1)
    inside = smooth(1.16, 0.98, gap)
    c = f.mix(c, f.mix(vec(0.020, 0.008, 0.010), vec(0.26, 0.09, 0.09), smooth(-0.34, -0.44, y)), inside)
    return c * (open_ ** 1.25)[:, None]


def teeth():
    """Lange, ujevne tenner oppe og nede. Fargen ligger i punktene."""
    rng = np.random.default_rng(11)
    points, faces, colours, bones = [], [], [], []
    for up in (1, -1):
        for i in range(13):
            a = (i / 12 * 2 - 1) * 1.15
            x, y = 0.070 * sin(a), -0.300 - 0.122 * cos(a)
            z = MOUTH[2] + (0.064 if up > 0 else -0.090)
            long = 0.026 + 0.040 * rng.random() ** 1.5
            out = np.array((sin(a) * 0.4, -cos(a), 0))
            side = np.array((cos(a), sin(a) * 0.4, 0))
            first = len(points)
            wide = 0.0056 + 0.002 * rng.random()
            for h, w in ((-0.012, 1.0), (long * 0.55, 0.75)):
                for u, v in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                    points.append(np.array((x, y, z - up * h)) + side * u * wide * w + out * v * wide * w)
                    colours.append(vec(0.50, 0.42, 0.33) if h < 0 else vec(0.72, 0.68, 0.56))
            points.append(np.array((x, y, z - up * long)) + out * 0.004)
            colours.append(vec(0.80, 0.77, 0.66))
            bones += ['Hode' if up > 0 else 'Kjeve'] * 9
            for k in range(4):
                j = (k + 1) % 4
                faces += [(first + k, first + j, first + 4 + j, first + 4 + k), (first + 4 + k, first + 4 + j, first + 8)]
    # Øynene er to små, bleke lys dypt inne i hulene. Alfa 0 i fargen betyr at de lyser av seg selv.
    glow = []
    for e in EYES:
        first = len(points)
        c = np.array((e[0], e[1] + 0.022, e[2]))
        points.append(c + (0, -0.004, 0)); colours.append(vec(1, 1, 1)); bones.append('Hode'); glow.append(first)
        for k in range(8):
            w = k / 8 * 2 * pi
            points.append(c + np.array((cos(w), 0, sin(w))) * 0.0085)
            colours.append(vec(1, 1, 1)); bones.append('Hode'); glow.append(first + 1 + k)
            faces.append((first, first + 1 + k, first + 1 + (k + 1) % 8))
    return np.array(points), faces, np.array(colours), bones, glow


BONES = [('Rot', (0, 0, 0), (0, 0, 0.2), None), ('Hofte', (0, 0.03, 1.36), (0, 0.05, 1.52), 'Rot'), ('Rygg', (0, 0.06, 1.54), (0, 0.04, 1.74), 'Hofte'), ('Bryst', (0, 0.04, 1.76), (0, 0.03, 2.08), 'Rygg'),
         ('Hals', (0, 0.0, 2.12), (0, -0.16, 2.30), 'Bryst'), ('Hode', (0, -0.20, 2.35), (0, -0.28, 2.57), 'Hals'), ('Kjeve', (0, -0.235, 2.285), (0, -0.42, 2.12), 'Hode')]
for m, side in ((1, 'L'), (-1, 'R')):
    a, b, c, d, e, g = (flip(q, m) for q in (HIP, KNEE, ANKLE, SHOULDER, ELBOW, WRIST))
    BONES += [(f'Lår.{side}', a, b, 'Hofte'), (f'Legg.{side}', b, c, f'Lår.{side}'), (f'Fot.{side}', c, (c[0], -0.06, 0.05), f'Legg.{side}'), (f'Tær.{side}', (c[0], -0.10, 0.05), (c[0], -0.30, 0.03), f'Fot.{side}'),
              (f'Overarm.{side}', d, e, 'Bryst'), (f'Underarm.{side}', e, g, f'Overarm.{side}'), (f'Hånd.{side}', g, (g[0], -0.10, 0.88), f'Underarm.{side}'), (f'Fingre.{side}', (g[0], -0.10, 0.86), (g[0], -0.14, 0.58), f'Hånd.{side}')]


def weights(p):
    x, y, z = p.T
    thick = {'Hofte': 0.14, 'Rygg': 0.09, 'Bryst': 0.20, 'Hals': 0.07, 'Hode': 0.12, 'Fot': 0.07, 'Tær': 0.05, 'Hånd': 0.05, 'Fingre': 0.06}
    w = {}
    for name, a, b, _ in BONES[1:]:
        d = np.maximum(tube(p, [a, b], (thick.get(name.split('.')[0], 0.055),) * 2), 0.001)
        w[name] = 1 / (d + 0.02) ** 4
        if name.endswith('.L'):
            w[name] = w[name] * (x > 0)
        if name.endswith('.R'):
            w[name] = w[name] * (x < 0)
    # Hodet er stivt, og kjeven er for seg.
    skull = smooth(-0.13, -0.20, y) * smooth(2.10, 2.16, z + 0.5 * (y + 0.3))
    front = smooth(-0.22, -0.26, y) * (z > 2.04) * (abs(x) < 0.14)   # her er det bare underkjeve, halsen er lenger bak
    skull = np.maximum(skull, front * (z < 2.30))
    jaw = skull * smooth(2.30, 2.22, z) * front
    for name in w:
        w[name] = w[name] * (1 - skull) if name not in ('Hode', 'Kjeve') else w[name] * 0
    total = sum(w.values())
    w = {k: v / np.maximum(total, 1e-9) * (1 - skull) for k, v in w.items()}
    w['Hode'], w['Kjeve'] = skull - jaw, jaw
    return w


HELP = """Dette er titanen i den ødelagte byen. I spillet er den ti ganger så stor.

Den har ingen ferdige bevegelser. Spillet bestemmer hvor føttene lander og bøyer leddene selv.
Vil du endre fargene, kan du male rett på bildet Hud i Texture Paint.
Ikke gi nytt navn til knoklene. Den skal se mot -Y.
"""


class Faces(list):
    def tolist(self):
        return list(self)


def coloured(name, points, faces, colours, glow=()):
    mesh = f.make_mesh(name, points, Faces(faces))
    layer = mesh.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT')
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = colours
    rgba[list(glow), 3] = 0
    layer.data.foreach_set('color_srgb', rgba.ravel())
    m = f.material(name, rough=0.4, two_sided=True)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    m.node_tree.links.new(node.outputs['Alpha'], m.node_tree.nodes['Principled BSDF'].inputs['Alpha'])
    mesh.data.materials.append(m)
    return mesh


def main():
    s.clean()
    rig = s.rig_of(BONES)
    points, faces = f.surface(shape, (-0.64, -0.52, -0.02), (0.64, 0.34, 2.62), 0.0095)
    body = f.make_mesh('Kropp', points, faces, TRIANGLES)
    body.data.materials.append(f.material('Hud', image=f.picture('Hud', f.paint(body, 2048, shape, skin)), rough=0.8))
    f.bind(body, rig, weights(f.points_of(body.data)))
    points, faces, colours, bones, glow = teeth()
    f.bind(coloured('Tenner', points, faces, colours, glow), rig, {n: np.array([b == n for b in bones], np.float32) for n in set(bones)})
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    main()
