"""Bygger bamsen som klemmer deg på gresset om dagen. Den er lys og nøytral, så spillet kan gi hver bamse sin farge.

Kjør: python lag_bamse.py <bamse.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
ARM = {m: [(m * 0.17, 0, 0.56), (m * 0.30, -0.02, 0.46), (m * 0.41, -0.03, 0.36)] for m in (1, -1)}
LEG = {m: [(m * 0.10, 0, 0.22), (m * 0.13, -0.02, 0.12), (m * 0.135, -0.04, 0.075)] for m in (1, -1)}


def arm(p, m):
    return join(tube(p, ARM[m], (0.070, 0.074, 0.070)), ball(p, ARM[m][2], (0.080, 0.080, 0.080)), 0.03)


def leg(p, m):
    return join(tube(p, LEG[m], (0.088, 0.088, 0.075)), ball(p, (m * 0.135, -0.055, 0.075), (0.082, 0.115, 0.075)), 0.03)


def torso(p):
    return join(ball(p, (0, 0, 0.36), (0.205, 0.175, 0.225)), ball(p, (0, 0, 0.53), (0.150, 0.130, 0.120)), 0.08)


def head(p):
    d = ball(p, (0, -0.010, 0.755), (0.200, 0.180, 0.175))
    for m in (1, -1):
        e = f.cut(ball(p, (m * 0.150, 0.010, 0.905), (0.078, 0.045, 0.078)), ball(p, (m * 0.155, -0.050, 0.905), (0.050, 0.034, 0.050)), 0.02)
        d = join(d, e, 0.03)
        d = f.cut(d, ball(p, (m * 0.072, -0.196, 0.785), (0.026, 0.020, 0.026)), 0.02)
    return join(d, ball(p, (0, -0.165, 0.710), (0.095, 0.070, 0.072)), 0.025)


def smile(p):
    line = np.minimum(*(np.abs(np.hypot(p[:, 0] - m * 0.030, p[:, 2] - 0.703) - 0.030) + 9 * (p[:, 2] > 0.703) for m in (1, -1)))
    return np.minimum(line, np.abs(p[:, 0]) + 9 * ((p[:, 2] < 0.70) | (p[:, 2] > 0.735))) + 9 * (p[:, 1] > -0.15)


def seam(p):
    """Sømmen midt på magen og hodet, og rundt armer og bein."""
    d = np.abs(p[:, 0]) + 9 * ((p[:, 2] > 0.62) & (p[:, 1] < 0))
    for m in (1, -1):
        d = np.minimum(d, np.abs(torso(p) - 0.016) + 9 * (np.minimum(arm(p, m), leg(p, m)) > 0.02))
    return d


def shape(p):
    d = join(torso(p), head(p), 0.035)
    for m in (1, -1):
        d = join(d, arm(p, m), 0.025)
        d = join(d, leg(p, m), 0.025)
    return d + 0.007 * (noise(p, 48, 3) - 0.5) + 0.004 * smooth(0.006, 0.001, seam(p)) + 0.005 * smooth(0.006, 0.001, smile(p))


def colour(p, n, open_):
    curls = noise(p, 90, 3)
    c = f.mix(vec(0.80, 0.80, 0.80), vec(1.0, 1.0, 1.0), smooth(0.25, 0.75, curls))
    pale = np.maximum(smooth(1.06, 0.94, np.hypot(p[:, 0] / 0.135, (p[:, 2] - 0.375) / 0.160)) * (p[:, 1] < -0.08) * (torso(p) < 0.02),
                      smooth(1.06, 0.92, np.hypot(p[:, 0] / 0.090, (p[:, 2] - 0.708) / 0.066)) * (p[:, 1] < -0.15))
    for m in (1, -1):
        pale = np.maximum(pale, smooth(1.1, 0.9, np.hypot((p[:, 0] - m * 0.155) / 0.050, (p[:, 2] - 0.905) / 0.050)) * (p[:, 1] < 0.0))
        pale = np.maximum(pale, smooth(1.1, 0.9, np.hypot((p[:, 0] - m * 0.135) / 0.055, (p[:, 2] - 0.075) / 0.050)) * (p[:, 1] < -0.13))
    # Alt over 1 blir lysere enn fargen bamsen får.
    c = c * (0.78 + 0.22 * pale)[:, None]
    stitches = smooth(0.0045, 0.002, seam(p)) * (np.sin(p[:, 2] * 420) > -0.2)
    c = f.mix(c, c * 0.45, stitches)
    c = f.mix(c, vec(0.10, 0.07, 0.07), smooth(0.0062, 0.003, smile(p)))
    nose = np.hypot(p[:, 0] / 0.030, (p[:, 2] - 0.748) / 0.019)
    c = f.mix(c, vec(0.10, 0.06, 0.07), smooth(1.1, 0.9, nose) * (p[:, 1] < -0.17))
    return c * (open_ ** 0.5 * (0.88 + 0.12 * n[:, 2]))[:, None]


def weights(p):
    out = {}
    used = np.zeros(len(p), np.float32)
    base = np.minimum(torso(p), head(p))
    for m, side in ((1, 'L'), (-1, 'R')):
        for limb, line, names in ((arm, ARM[m], ('Overarm', 'Underarm', 'Hånd')), (leg, LEG[m], ('Lår', 'Fot'))):
            w = smooth(-0.035, 0.035, np.minimum(base, 9) - limb(p, m)) * (1 - used)
            t = f.along(p, line)
            low = smooth(0.7, 1.3, t)
            if len(names) == 3:
                last = smooth(1.7, 2.0, t)
                parts = (1 - low, low * (1 - last), low * last)
            else:
                parts = (1 - low, low)
            for name, k in zip(names, parts):
                out[f'{name}.{side}'] = w * k
            used = used + w
    rest = 1 - np.clip(used, 0, 1)
    up = smooth(0.58, 0.66, p[:, 2])
    chest = smooth(0.34, 0.50, p[:, 2])
    out['Hode'] = rest * up
    out['Bryst'] = rest * chest * (1 - up)
    out['Hofte'] = rest * (1 - chest)
    return out


def buttons():
    """Knappeøyne og en liten lysflekk i hver."""
    points, faces, spots = [], [], []
    for m in (1, -1):
        for x, y, z, r, tone in ((m * 0.072, -0.181, 0.785, 0.027, 0.02), (m * 0.072 + 0.008, -0.2065, 0.795, 0.0075, 0.95)):
            first = len(points)
            for i in range(5):
                a = i / 4 * pi / 2
                for k in range(14):
                    b = k / 14 * 2 * pi
                    points.append((x + r * cos(b) * cos(a), y - r * 0.85 * sin(a), z + r * sin(b) * cos(a)))
                    spots.append((tone, tone, tone))
            for i in range(4):
                for k in range(14):
                    a, b = first + i * 14 + k, first + i * 14 + (k + 1) % 14
                    faces += [(a, b, a + 14), (b, b + 14, a + 14)]
    return np.array(points), np.array(faces), np.array(spots)


def skeleton():
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, head_, tail, parent=None):
        b = data.edit_bones.new(name)
        b.head, b.tail = Vector(head_), Vector(tail)
        b.parent = data.edit_bones[parent] if parent else None

    bone('Rot', (0, 0, 0), (0, 0, 0.1))
    bone('Hofte', (0, 0, 0.22), (0, 0, 0.40), 'Rot')
    bone('Bryst', (0, 0, 0.40), (0, 0, 0.62), 'Hofte')
    bone('Hode', (0, 0, 0.62), (0, 0, 0.90), 'Bryst')
    for m, side in ((1, 'L'), (-1, 'R')):
        a, b, c = ARM[m]
        bone(f'Overarm.{side}', a, b, 'Bryst')
        bone(f'Underarm.{side}', b, c, f'Overarm.{side}')
        bone(f'Hånd.{side}', c, (c[0] + m * 0.06, c[1], c[2] - 0.05), f'Underarm.{side}')
        a, b, c = LEG[m]
        bone(f'Lår.{side}', a, b, 'Hofte')
        bone(f'Fot.{side}', b, (b[0], b[1] - 0.10, b[2] - 0.04), f'Lår.{side}')
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def moves(rig):
    def loop(length, steps, pose):
        return {length * i / steps: pose(2 * pi * i / steps) for i in range(steps + 1)}

    s.action(rig, 'Stå', loop(48, 8, lambda w: {'Hode': (0, 6 * sin(w), 4 * cos(w)), 'Bryst': (0, 3 * sin(w), 0), 'flytt': (0, 0, -0.008 + 0.008 * cos(2 * w)),
                                                'Overarm.L': (0, 8 * sin(w), 0), 'Overarm.R': (0, 8 * sin(w), 0)}))
    # Vagger som en bamse: hele kroppen fra side til side.
    s.action(rig, 'Gå', loop(20, 12, lambda w: {'Hofte': (4, 10 * sin(w), 6 * cos(w)), 'Bryst': (0, -4 * sin(w), 0), 'Hode': (0, -7 * sin(w), 0), 'flytt': (0, 0, 0.03 * abs(sin(w))),
                                                'Lår.L': (-32 * cos(w), 0, 0), 'Lår.R': (32 * cos(w), 0, 0), 'Overarm.L': (30 * cos(w), -20, 0), 'Overarm.R': (-30 * cos(w), 20, 0)}))
    s.action(rig, 'Vink', loop(24, 12, lambda w: {'Hode': (0, 8 * sin(w), 0), 'Bryst': (0, 4 * sin(w), 0), 'flytt': (0, 0, 0.025 * abs(sin(w))),
                                                  'Overarm.L': (0, -112 + 16 * sin(2 * w), 0), 'Underarm.L': (0, -20 + 18 * sin(2 * w), 0), 'Overarm.R': (0, 18, 0)}))
    wide = {'Overarm.L': (0, -72, 14), 'Overarm.R': (0, 72, -14), 'Underarm.L': (0, -6, 10), 'Underarm.R': (0, 6, -10), 'Hode': (-8, 0, 0)}

    def hug(w, more):
        return {'Bryst': (7, 4 * sin(w), 0), 'Hode': (6, 9 + 5 * sin(w), 6), 'Overarm.L': (0, -44, -72), 'Overarm.R': (0, 44, 72),
                'Underarm.L': (0, 0, -22 - more), 'Underarm.R': (0, 0, 22 + more), 'Hånd.L': (0, 0, -20), 'Hånd.R': (0, 0, 20)}
    s.action(rig, 'Klem', {0: wide, 7: wide, 13: hug(0, 8), **{13 + 6 * i: hug(pi * i, 8 * (i % 2)) for i in range(1, 7)}, 58: wide})
    sit = {'flytt': (0, 0, -0.135), 'Hofte': (-6, 0, 0), 'Lår.L': (-78, 0, 16), 'Lår.R': (-78, 0, -16), 'Bryst': (12, 0, 0), 'Hode': (16, 14, 0), 'Overarm.L': (-14, 26, 0), 'Overarm.R': (-14, -26, 0)}
    s.action(rig, 'Sitt', {0: sit, 24: sit})


HELP = """Slik endrer dere bamsen

Bevegelsene heter Stå, Gå, Vink, Klem og Sitt. Velg dem i Action Editor, og trykk mellomrom.
Bamsen er lys med vilje. Spillet farger den rosa, gul, turkis, lilla eller oransje. Fargene står i monstre/bamser.js.
Ikke gi nytt navn til knokler eller bevegelser. Figuren skal stå midt på gulvet og se mot -Y.
"""


def main():
    s.clean()
    rig = skeleton()
    points, faces = f.surface(shape, (-0.52, -0.27, -0.03), (0.52, 0.22, 1.02), 0.0085)
    body = f.make_mesh('Kropp', points, faces, 4200)
    body.data.materials.append(f.material('Plysj', image=f.picture('Plysj', f.paint(body, 512, shape, colour)), rough=0.95))
    f.bind(body, rig, weights(f.points_of(body.data)))
    points, faces, colours = buttons()
    look = f.make_mesh('Øyne', points, faces)
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = colours
    look.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT').data.foreach_set('color_srgb', rgba.ravel())
    m = f.material('Knapp', rough=0.15, two_sided=True)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    look.data.materials.append(m)
    f.bind(look, rig, {'Hode': np.ones(len(points))})
    moves(rig)
    s.note(HELP)
    s.save(OUT)


main()
