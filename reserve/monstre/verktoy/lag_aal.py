"""Bygger den kjempelange ålen i vannet: hodet med kjever, og ett stykke kropp som spillet bruker om og om igjen.

Kroppen er strukket ut langs Y, med snuten mot -Y. Spillet legger leddene langs veien ålen svømmer.
Kjør: python lag_aal.py <aal.blend>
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
LONG = 13.0        # meter fra snuten til halen
NECK = 1.30        # her begynner kroppen
JOINTS = 16
rng = np.random.default_rng(11)

THICK = [(0.0, 0.30), (0.9, 0.52), (1.8, 0.50), (3.0, 0.56), (6.0, 0.50), (9.0, 0.34), (11.5, 0.17), (LONG, 0.03)]


def radius(y):
    return np.interp(y, [a for a, _ in THICK], [b for _, b in THICK]).astype(np.float32)


# --- Kroppen ---

def tube_body(p):
    y = p[:, 1]
    r = radius(y)
    d = np.hypot(p[:, 0] * 1.18, p[:, 2] + 0.03) - r
    # Muskelringer og rygg med pigger.
    rings = 0.020 * np.sin(y * 21 + 2.0 * np.abs(p[:, 2])) * smooth(0.02, 0.2, r)
    d = d + rings + 0.030 * (noise(p, (7, 5, 7), 3) - 0.5)
    return np.maximum(d, np.maximum(0.80 - y, y - LONG)) * 0.8


def fin_edge(y):
    """Hvor høyt finnen går over ryggen. Den er taggete, med en stråle for hver tagg."""
    ray = np.abs((y * 3.4) % 1 - 0.5) * 2
    high = np.interp(y, [1.0, 1.6, 4.0, 9.0, LONG], [0.0, 0.42, 0.55, 0.42, 0.22])
    return high * (0.55 + 0.45 * ray ** 1.6)


def fin(top):
    """Finnen på ryggen eller under buken, som en flat stripe."""
    points, faces, colours = [], [], []
    ys = np.arange(1.1 if top else 6.0, LONG + 0.35, 0.147 if top else 0.22)
    for i, y in enumerate(ys):
        r = float(radius(min(y, LONG)))
        ray = 1.0 if i % 2 == 0 else 0.55
        high = float(np.interp(y, [1.0, 1.6, 4.0, 9.0, LONG + 0.35], [0.05, 0.40, 0.52, 0.42, 0.10])) * ray * (1 if top else 0.6)
        m = 1 if top else -1
        base = m * r * 0.86 - 0.03
        for k, h in enumerate((0, 0.5, 1)):
            points.append((0.035 * sin(i * 1.9) * h, y + 0.16 * h, base + m * high * h))
            inner = np.array((0.48, 0.05, 0.03))
            colours.append(inner if h == 0 else np.array((0.80, 0.42, 0.08)) if ray == 1 else np.array((0.55, 0.12, 0.05)))
        if i:
            a = (i - 1) * 3
            for k in (0, 1):
                faces += [(a + k, a + k + 3, a + k + 1), (a + k + 1, a + k + 3, a + k + 4)]
    return np.array(points), np.array(faces), np.array(colours)


def skin(p):
    """Rosa og rød hud, mørkere på ryggen, med oransje flekker langs sidene."""
    veins = np.abs(noise(p, (9, 4, 9), 3) - 0.5)
    c = f.mix(vec(0.50, 0.13, 0.13), vec(0.80, 0.36, 0.32), noise(p, (5, 3, 5), 3))
    c = f.mix(c, vec(0.24, 0.045, 0.06), smooth(0.02, 0.40, p[:, 2]) * 0.85)
    c = f.mix(c, vec(0.86, 0.62, 0.52), smooth(-0.12, -0.42, p[:, 2]) * 0.7)
    return f.mix(c, vec(0.32, 0.04, 0.07), smooth(0.035, 0.008, veins) * 0.6)


def body_colour(p, n, open_):
    c = skin(p)
    y = p[:, 1]
    at = np.round(y / 0.62) * 0.62
    spot = np.hypot(y - at, (p[:, 2] - 0.05 - 0.05 * np.sin(at * 9)) * 1.1) / np.maximum(0.13 * radius(at) / 0.5, 0.02)
    side = np.abs(p[:, 0]) > radius(y) * 0.35
    c = f.mix(c, vec(0.10, 0.015, 0.02), smooth(1.75, 1.35, spot) * side)
    c = f.mix(c, vec(0.98, 0.50, 0.08), smooth(1.15, 0.8, spot) * side)
    return c * (open_ ** 0.8)[:, None]


# --- Hodet: overkjeven og underkjeven er hver sin del ---

HINGE = (0, 0.62, -0.06)


def gape(p):
    """Rommet inni munnen. Det går dypt ned i svelget."""
    return ball(p, (0, 0.10, -0.10), (0.34, 0.86, 0.20))


def upper(p):
    d = tube(p, [(0, -0.62, 0.10), (0, -0.20, 0.16), (0, 0.45, 0.10), (0, 1.05, 0.0)], (0.13, 0.25, 0.40, 0.50))
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = join(d, ball(q, (0.21, -0.02, 0.30), (0.15, 0.20, 0.12)), 0.10)      # øyebryn
    d = join(d, tube(q, [(0.07, -0.60, 0.20), (0.10, -0.68, 0.34)], (0.045, 0.012)), 0.05)   # horn på snuten
    d = join(d, tube(q, [(0.18, 0.12, 0.40), (0.22, 0.32, 0.58)], (0.060, 0.012)), 0.06)     # og bak øynene
    d = f.cut(d, ball(q, (0.290, -0.10, 0.225), (0.095, 0.100, 0.088)), 0.03)
    for i in range(4):  # gjellefolder
        y = 0.78 + i * 0.13
        d = d + 0.05 * np.exp(-((q[:, 1] - y - 0.20 * (q[:, 2] ** 2)) / 0.022) ** 2) * smooth(0.18, 0.34, q[:, 0])
    d = f.cut(d, gape(p), 0.04)
    # Alt under munnen hører til underkjeven, unntatt helt bakerst.
    d = np.maximum(d, np.where(p[:, 1] < 0.72, -0.09 - p[:, 2], -9))
    return d + 0.020 * (noise(p, (16, 12, 16), 3) - 0.5)


def lower(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    d = tube(q, [(0.03, -0.60, -0.16), (0.16, -0.25, -0.20), (0.27, 0.25, -0.16), (0.27, 0.72, -0.10)], (0.075, 0.085, 0.110, 0.140))
    d = join(d, ball(p, (0, 0.18, -0.27), (0.30, 0.70, 0.085)), 0.06)
    return d + 0.016 * (noise(p, (16, 12, 16), 3) - 0.5)


def upper_colour(p, n, open_):
    c = skin(p)
    gums = smooth(0.055, 0.0, np.abs(gape(p)))
    c = f.mix(c, vec(0.42, 0.02, 0.03), gums)
    c = f.mix(c, vec(0.05, 0.004, 0.006), smooth(0.10, 0.55, p[:, 1]) * (gape(p) < 0.03) * (p[:, 2] < 0.12))
    gill = np.min([np.abs(p[:, 1] - (0.78 + i * 0.13) - 0.20 * p[:, 2] ** 2) for i in range(4)], axis=0)
    c = f.mix(c, vec(0.16, 0.01, 0.02), smooth(0.030, 0.008, gill) * (np.abs(p[:, 0]) > 0.22) * (p[:, 1] < 1.25))
    return c * (open_ ** 0.8)[:, None]


def lower_colour(p, n, open_):
    c = f.mix(skin(p), vec(0.44, 0.025, 0.035), smooth(0.0, 0.5, n[:, 2]) * (p[:, 2] > -0.30))
    c = f.mix(c, vec(0.05, 0.004, 0.006), smooth(0.15, 0.6, p[:, 1]) * (n[:, 2] > 0.1))
    return c * (open_ ** 0.8)[:, None]


def teeth(up):
    """Grå, kjegleformede tenner i to rader, noen lengre enn andre."""
    points, faces, colours = [], [], []
    for m in (1, -1):
        for i in range(13):
            t = i / 12
            y = -0.63 + 1.12 * t
            x = m * float(np.interp(y, [-0.63, -0.25, 0.5], [0.045, 0.165, 0.275]))
            long = (0.23 + 0.13 * (i % 3 == 0)) * rng.uniform(0.8, 1.15) * (1 - 0.45 * t)
            wide = 0.013 + 0.085 * long
            z = -0.035 if up else -0.125
            way = -1 if up else 1
            lean = (m * -0.03, 0.055 + 0.03 * rng.normal())
            first = len(points)
            for k in range(4):
                h = k / 3
                r = wide * (1 - h) ** 0.95
                for j in range(6):
                    a = j / 6 * 2 * pi
                    points.append((x + r * cos(a) + lean[0] * h * h, y + r * sin(a) + lean[1] * h * h, z + way * long * h))
                    colours.append(np.array((0.40, 0.10, 0.08)) if h == 0 else np.array((0.52, 0.50, 0.44)) + 0.24 * h)
            for k in range(3):
                for j in range(6):
                    a, b = first + k * 6 + j, first + k * 6 + (j + 1) % 6
                    faces += [(a, b, a + 6), (b, b + 6, a + 6)]
    return np.array(points), np.array(faces), np.array(colours)


def eyes():
    """Turkise øyne med en ring som ligner metall, og en smal pupill."""
    points, faces, colours = [], [], []
    for m in (1, -1):
        middle = Vector((m * 0.262, -0.10, 0.225))
        out = Vector((m * 0.93, -0.30, 0.10)).normalized()
        side = out.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(out)
        first = len(points)
        for i in range(9):
            t = i / 8 * pi * 0.5
            for k in range(20):
                a = k / 20 * 2 * pi
                p = middle + out * 0.078 * cos(t) + (side * cos(a) + up * sin(a)) * 0.078 * sin(t)
                points.append(tuple(p))
                x, z = abs(cos(a)) * sin(t), abs(sin(a)) * sin(t)
                black = x < 0.10 and z < 0.50
                colours.append(np.array((0.01, 0.01, 0.01) if black else (0.10, 0.95, 0.85) if i < 4 else (0.05, 0.55, 0.60) if i < 6 else (0.62, 0.60, 0.55) if i == 6 else (0.10, 0.03, 0.03)))
        for i in range(8):
            for k in range(20):
                a, b = first + i * 20 + k, first + i * 20 + (k + 1) % 20
                faces += [(a, a + 20, b), (b, a + 20, b + 20)]
    return np.array(points), np.array(faces), np.array(colours)


def painted(name, rig, bone, points, faces, colours, look, flat=False):
    mesh = f.make_mesh(name, points, faces)
    if flat:
        mesh.data.shade_flat()
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = colours
    mesh.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT').data.foreach_set('color_srgb', np.clip(rgba, 0, 1).ravel())
    mesh.data.materials.append(look)
    f.bind(mesh, rig, bone(points) if callable(bone) else {bone: np.ones(len(points))})
    return mesh


def coloured(name, rough, glow=0):
    m = f.material(name, rough=rough, two_sided=True)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


STEP = (LONG - NECK) / JOINTS


def along_body(p):
    """Hvert punkt følger de to leddene det ligger mellom."""
    t = np.clip((np.asarray(p, np.float32)[:, 1] - NECK) / STEP - 0.5, -1, JOINTS - 1)
    out = {'Hode': np.clip(-t, 0, 1)}
    for i in range(JOINTS):
        out[f'Ledd{i}'] = np.clip(1 - np.abs(t - i), 0, 1)
    return out


def skeleton():
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, head, tail, parent=None):
        b = data.edit_bones.new(name)
        b.head, b.tail = Vector(head), Vector(tail)
        b.parent = data.edit_bones[parent] if parent else None

    bone('Hode', (0, NECK, 0), (0, 0.3, 0))
    bone('Kjeve', HINGE, (0, -0.4, -0.2), 'Hode')
    bone('Munn', (0, -0.45, -0.06), (0, -0.6, -0.06), 'Hode')
    # Leddene peker bakover langs kroppen, og henger ikke i hverandre. Spillet legger dem selv.
    for i in range(JOINTS):
        bone(f'Ledd{i}', (0, NECK + i * STEP, 0), (0, NECK + (i + 1) * STEP, 0))
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


HELP = """Slik endrer dere ålen

Den er 13 meter lang og ligger rett ut her. I spillet buer den seg etter veien den svømmer.
Kjeve er knokkelen som åpner munnen. Farger: mal rett på figuren i Texture Paint, og lagre bildene også.
Ikke gi nytt navn til knoklene, og ikke flytt på figuren.
"""


def main():
    s.clean()
    rig = skeleton()
    parts = (('Kropp', tube_body, body_colour, (-0.62, 0.78, -0.66), (0.62, LONG + 0.05, 0.62), 0.045, 5200, 1024, along_body),
             ('Hodet', upper, upper_colour, (-0.62, -0.85, -0.62), (0.62, 1.40, 0.72), 0.018, 4200, 1024, lambda p: {'Hode': np.ones(len(p))}),
             ('Underkjeve', lower, lower_colour, (-0.50, -0.80, -0.50), (0.50, 0.98, 0.10), 0.018, 1800, 512, lambda p: {'Kjeve': np.ones(len(p))}))
    for name, shape, colour, low, high, step, triangles, size, w in parts:
        points, faces = f.surface(shape, low, high, step)
        body = f.make_mesh(name, points, faces, triangles)
        body.data.materials.append(f.material(name, image=f.picture(name, f.paint(body, size, shape, colour)), rough=0.35))
        f.bind(body, rig, w(f.points_of(body.data)))
    horn = coloured('Tenner', 0.4)
    painted('Tenner oppe', rig, 'Hode', *teeth(True), horn)
    painted('Tenner nede', rig, 'Kjeve', *teeth(False), horn)
    painted('Øyne', rig, 'Hode', *eyes(), coloured('Øye', 0.1))
    skin_ = coloured('Finne', 0.6)
    painted('Finne', rig, along_body, *fin(True), skin_, flat=True)
    painted('Finne under', rig, along_body, *fin(False), skin_, flat=True)
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    main()
