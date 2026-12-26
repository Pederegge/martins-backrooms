"""Bygger kroppene til bossene som ikke ligner på de andre monstrene: steinkjempen, edderkoppen, bukken, sandormen, krabben og flaggermusa.

Kjør: python lag_bosser.py <golem|edderkopp|bukk|orm|krabbe|flaggermus> <figur.blend>
Etterpå: python eksporter.py <figur.blend> ../figurer/boss-<navn>.glb
Virker i Blender 5.3 fra PyPI (pip install bpy opencv-python-headless scikit-image scipy).
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

WHICH, OUT = sys.argv[1], os.path.abspath(sys.argv[2])
rng = np.random.default_rng(11)
PAIR = ((1, 'L'), (-1, 'R'))


def side(m, *at):
    return (m * at[0], *at[1:])


# --- Felles: knokler, vekter og bevegelser ---

def weights(p, bones, thick, power=5, only=None):
    """Hvert punkt følger knokkelen det er nærmest. thick er hvor tykk kroppen er rundt den."""
    w = {}
    for name, a, b, _ in bones:
        if name in ('Rot', 'Munn'):
            continue
        d = np.maximum(tube(p, [a, b], (thick.get(name.split('.')[0], 0.06),) * 2), 0.001)
        w[name] = 1 / (d + 0.014) ** power
        if name.endswith('.L'): w[name] = w[name] * (p[:, 0] > -0.005)
        if name.endswith('.R'): w[name] = w[name] * (p[:, 0] < 0.005)
    if only: only(p, w)
    total = sum(w.values())
    return {k: v / np.maximum(total, 1e-9) for k, v in w.items()}


def bend(rig, upper, lower, target, out):
    upper, lower = rig.pose.bones[upper], rig.pose.bones[lower]
    bpy.context.view_layer.update()
    a = upper.matrix.to_translation()
    l1, l2 = upper.bone.length, lower.bone.length
    d = Vector(target) - a
    away = max(abs(l1 - l2) + 0.01, min(d.length, l1 + l2 - 0.002))
    d.normalize()
    out = Vector(out)
    out = (out - d * out.dot(d)).normalized()
    c = max(-1, min(1, (l1 * l1 + away * away - l2 * l2) / (2 * l1 * away)))
    s.aim(rig, upper, a + (d * c + out * (1 - c * c) ** 0.5) * l1)
    s.aim(rig, lower, a + d * away)


def action(rig, name, frames):
    """En stilling har knokler i grader, 'flytt' for hoften, og 'ledd' som (øvre, nedre, sted, veien leddet peker, knokkelen ytterst som holdes rett). 'pek' er (knokkel, sted den peker mot)."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    hip = rig.pose.bones['Hofte']
    for frame, pose in frames.items():
        for b in rig.pose.bones:
            s.turn_bone(b, *pose.get(b.name, (0, 0, 0)))
            b.location = (0, 0, 0)
        hip.location = hip.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get('flytt', (0, 0, 0)))
        for upper, lower, target, out, last in pose.get('ledd', ()):
            bend(rig, upper, lower, target, out)
            if last:
                bpy.context.view_layer.update()
                b = rig.pose.bones[last]
                b.matrix = Matrix.LocRotScale(b.matrix.to_translation(), b.bone.matrix_local.to_quaternion(), None)
        for bone, target in pose.get('pek', ()): s.aim(rig, rig.pose.bones[bone], target)
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        hip.keyframe_insert('location', frame=frame)


def foot(t, reach, lift, still=0.55):
    """(fram, opp). Fram er mot -Y."""
    t %= 1
    if t < still:
        return -reach + 2 * reach * t / still, 0
    u = (t - still) / (1 - still)
    return reach * cos(pi * u), lift * sin(pi * u)


class Pieces:
    """Tenner, pigger og øyne: skarpe former som ikke tåler å smelte sammen med resten."""
    def __init__(self): self.points, self.faces, self.colours, self.bones = [], [], [], []

    def cone(self, points, radii, colours, bone, sides=7):
        at = len(self.points)
        pts = [Vector(p) for p in points]
        for i, (p, r) in enumerate(zip(pts, radii)):
            way = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            a = way.orthogonal().normalized()
            b = way.cross(a)
            for k in range(sides):
                w = 2 * pi * k / sides
                self.points.append(tuple(p + a * r * cos(w) + b * r * sin(w)))
                self.colours.append(colours[i])
                self.bones.append(bone)
        for i in range(len(pts) - 1):
            for k in range(sides):
                n = (k + 1) % sides
                self.faces.append((at + i * sides + k, at + i * sides + n, at + (i + 1) * sides + n, at + (i + 1) * sides + k))

    def eye(self, at, r, colour, bone, rows=6, sides=10):
        start = len(self.points)
        for i in range(rows + 1):
            for k in range(sides):
                u, w = pi * i / rows, 2 * pi * k / sides
                self.points.append((at[0] + r[0] * sin(u) * cos(w), at[1] + r[1] * cos(u), at[2] + r[2] * sin(u) * sin(w)))
                self.colours.append(colour)
                self.bones.append(bone)
        for i in range(rows):
            for k in range(sides):
                n = (k + 1) % sides
                self.faces.append((start + i * sides + k, start + (i + 1) * sides + k, start + (i + 1) * sides + n, start + i * sides + n))

    def mesh(self, name, rig, glow=None):
        class Faces(list):
            def tolist(self): return list(self)
        body = f.make_mesh(name, np.array(self.points), Faces(self.faces))
        if glow:
            body.data.materials.append(f.material(name, glow, glow=1, two_sided=True))
        else:
            layer = body.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT')
            rgba = np.ones((len(body.data.vertices), 4), np.float32)
            rgba[:, :3] = np.clip(self.colours, 0, 1)
            layer.data.foreach_set('color_srgb', rgba.ravel())
            m = f.material(name, rough=0.4, two_sided=True)
            node = m.node_tree.nodes.new('ShaderNodeVertexColor')
            node.layer_name = 'Farge'
            m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
            body.data.materials.append(m)
        f.bind(body, rig, {n: np.array([b == n for b in self.bones], np.float32) for n in set(self.bones)})


def bumps(p, n, height, e=0.004):
    """Lys og mørke som om flaten hadde små ujevnheter."""
    base = height(p)
    light = np.array([0.35, -0.5, 0.8], np.float32)
    slope = np.stack([height(p + e * axis) - base for axis in np.eye(3, dtype=np.float32)], 1) / e
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    m = n - slope
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-6)
    return np.clip(0.78 + 0.55 * (m - n) @ light, 0.25, 1.5)


# Så mye lysere hver hud må males for å synes i fakkellyset i arenaen.
LIFT, SPIDER_LIFT, RAM_LIFT, WORM_LIFT = 1.2, 1.6, 1.4, 1.05
IVORY, TIP = vec(0.80, 0.72, 0.52), vec(0.95, 0.90, 0.74)


# --- Steinkjempen ---

class Golem:
    low, high, step, triangles, size = (-1.05, -0.72, -0.02), (1.05, 0.55, 1.80), 0.0115, 11000, 2048
    thick = {'Hofte': 0.2, 'Rygg': 0.2, 'Bryst': 0.28, 'Hode': 0.12, 'Kjeve': 0.06, 'Overarm': 0.14, 'Underarm': 0.17, 'Hånd': 0.17, 'Lår': 0.12, 'Legg': 0.11, 'Fot': 0.1}
    power = 9
    glow = (1.0, 0.42, 0.07)
    bones = [('Rot', (0, 0, 0), (0, 0, 0.2), None), ('Hofte', (0, 0.05, 0.62), (0, 0.05, 0.82), 'Rot'), ('Rygg', (0, 0.05, 0.82), (0, 0.03, 1.08), 'Hofte'), ('Bryst', (0, 0.03, 1.08), (0, 0.0, 1.45), 'Rygg'),
             ('Hode', (0, -0.18, 1.45), (0, -0.36, 1.55), 'Bryst'), ('Kjeve', (0, -0.26, 1.38), (0, -0.46, 1.33), 'Hode'), ('Munn', (0, -0.42, 1.40), (0, -0.52, 1.40), 'Hode')]
    for m, n in PAIR:
        bones += [(f'Overarm.{n}', side(m, 0.54, 0, 1.40), side(m, 0.69, -0.03, 0.94), 'Bryst'), (f'Underarm.{n}', side(m, 0.69, -0.03, 0.94), side(m, 0.73, -0.12, 0.34), f'Overarm.{n}'), (f'Hånd.{n}', side(m, 0.73, -0.12, 0.34), side(m, 0.73, -0.20, 0.06), f'Underarm.{n}'),
                  (f'Lår.{n}', side(m, 0.20, 0.05, 0.62), side(m, 0.24, 0.02, 0.36), 'Hofte'), (f'Legg.{n}', side(m, 0.24, 0.02, 0.36), side(m, 0.25, 0.06, 0.12), f'Lår.{n}'), (f'Fot.{n}', side(m, 0.25, 0.06, 0.12), side(m, 0.25, -0.16, 0.05), f'Legg.{n}')]
    rocks = [((0, 0.04, 1.28), (0.42, 0.31, 0.30)), ((0.12, 0.20, 1.52), (0.27, 0.22, 0.19)), ((-0.17, 0.17, 1.49), (0.25, 0.22, 0.19)), ((0.20, -0.20, 1.26), (0.20, 0.15, 0.19)), ((-0.20, -0.20, 1.24), (0.20, 0.15, 0.18)),
             ((0.09, 0.02, 0.93), (0.22, 0.21, 0.13)), ((-0.10, 0.03, 0.90), (0.20, 0.20, 0.13)), ((0, 0.05, 0.70), (0.28, 0.22, 0.13)),
             ((0, -0.31, 1.50), (0.15, 0.16, 0.135)), ((0, -0.43, 1.565), (0.17, 0.07, 0.048)), ((0, -0.40, 1.345), (0.135, 0.12, 0.062))]
    for m in (1, -1):
        for c, r in [((0.54, 0.02, 1.44), (0.23, 0.24, 0.19)), ((0.67, 0.10, 1.34), (0.13, 0.15, 0.14)), ((0.65, -0.02, 1.11), (0.14, 0.15, 0.17)), ((0.73, -0.06, 0.76), (0.19, 0.20, 0.20)), ((0.72, -0.10, 0.50), (0.21, 0.22, 0.15)),
                  ((0.73, -0.16, 0.18), (0.23, 0.22, 0.17)), ((0.62, -0.33, 0.12), (0.09, 0.12, 0.11)), ((0.76, -0.35, 0.12), (0.09, 0.12, 0.11)), ((0.89, -0.30, 0.13), (0.08, 0.12, 0.11)),
                  ((0.22, 0.04, 0.47), (0.155, 0.16, 0.13)), ((0.25, 0.05, 0.24), (0.145, 0.15, 0.10)), ((0.25, -0.05, 0.08), (0.16, 0.22, 0.085))]:
            rocks.append((side(m, *c), r))
    planes = []
    for i, _ in enumerate(rocks):
        n = rng.standard_normal((15, 3)); n /= np.linalg.norm(n, axis=1, keepdims=True)
        planes.append((n.astype('f4'), (0.80 + 0.16 * rng.random(15)).astype('f4')))

    @classmethod
    def stones(cls, p):
        """Kantete steiner: en avrundet blokk som er hugget flat på tilfeldige steder."""
        d = np.full(len(p), 9, np.float32)
        for (c, r), (n, k) in zip(cls.rocks, cls.planes):
            q = p - vec(*c)
            near = np.abs(q).max(1) < max(r) + 0.12
            if not near.any(): continue
            one = np.full(len(p), 9, np.float32)
            q = q[near] / vec(*r)
            flat = np.max(q @ n.T - k, 1)
            one[near] = np.maximum(np.linalg.norm(q, axis=1) - 1, flat) * min(r)
            d = join(d, one, 0.012)
        return d

    @staticmethod
    def core(p):
        """Det som gløder mellom steinene."""
        d = join(ball(p, (0, 0.03, 1.25), (0.36, 0.26, 0.28)), ball(p, (0, 0.04, 0.85), (0.22, 0.17, 0.26)), 0.1)
        d = join(d, ball(p, (0, -0.28, 1.45), (0.11, 0.16, 0.12)), 0.08)
        for m in (1, -1):
            d = join(d, tube(p, [side(m, 0.35, 0.02, 1.36), side(m, 0.62, 0, 1.24), side(m, 0.69, -0.03, 0.94), side(m, 0.73, -0.12, 0.34), side(m, 0.73, -0.17, 0.16)], (0.15, 0.10, 0.10, 0.13, 0.11)), 0.05)
            d = join(d, tube(p, [side(m, 0.18, 0.05, 0.66), side(m, 0.24, 0.03, 0.36), side(m, 0.25, 0.03, 0.10)], (0.11, 0.09, 0.09)), 0.04)
        return d

    @classmethod
    def shape(cls, p):
        rock = cls.stones(p) + 0.016 * (noise(p, 9, 3) - 0.5) + 0.05 * smooth(0.035, 0.0, np.abs(noise(p + 5, 3.4, 2) - 0.5)) * 0.4
        return np.minimum(rock, cls.core(p) + 0.012 * (noise(p, 14, 2) - 0.5))

    @classmethod
    def skin(cls, p, n, open_):
        big, fine = noise(p, (3, 3, 9), 3), noise(p + 9, 30, 3)
        c = f.mix(vec(0.36, 0.33, 0.29), vec(0.56, 0.49, 0.38), smooth(0.3, 0.7, big))
        c = f.mix(c, vec(0.20, 0.19, 0.19), 0.7 * smooth(0.55, 0.75, noise(p + 3, 6, 3)))
        c = f.mix(c, vec(0.68, 0.61, 0.48), 0.55 * smooth(0.6, 0.75, fine))
        c *= bumps(p, n, lambda q: 0.012 * noise(q, 34, 3) + 0.02 * noise(q + 2, 11, 2))[:, None]
        # Mose der regnet ville samlet seg.
        c = f.mix(c, vec(0.24, 0.31, 0.12) * (0.7 + 0.6 * fine)[:, None], 0.8 * smooth(0.45, 0.8, n[:, 2] + 0.5 * (noise(p + 21, 7, 3) - 0.5)) * smooth(0.7, 1.2, p[:, 2]))
        c *= LIFT * (0.4 + 0.6 * open_ ** 1.1)[:, None]
        # Glød i sprekkene: gult inne, oransje ut mot steinen. Gult lyser av seg selv i spillet.
        deep = smooth(0.004, -0.006, cls.core(p) - cls.stones(p) - 0.004)
        split = 0.75 * smooth(0.016, 0.004, np.abs(noise(p + 5, 3.4, 2) - 0.5)) * smooth(0.5, 0.62, noise(p + 31, 2.6, 2))
        hot = np.maximum(deep, split)
        return f.mix(c, f.mix(vec(0.55, 0.16, 0.02), vec(1.0, 0.66, 0.12), smooth(0.35, 0.65, noise(p, 13, 3))), hot)

    @classmethod
    def extra(cls, rig):
        e = Pieces()
        for m in (1, -1): e.eye(side(m, 0.062, -0.468, 1.503), (0.030, 0.018, 0.016), (1, 1, 1), 'Hode')
        e.mesh('Glød', rig, cls.glow)

    @staticmethod
    def pose(l, r, lean=0, flytt=(0, 0, 0), feet=((0, 0), (0, 0)), **more):
        """l og r er hvor nevene er, som (x, y, z)."""
        out = {'Rygg': (lean * 0.5, 0, 0), 'Bryst': (lean * 0.5, 0, 0), 'Hode': (-lean * 0.8, 0, 0), 'flytt': flytt, **more}
        out['ledd'] = [(f'Overarm.{n}', f'Underarm.{n}', side(m, *h), side(m, 0.8, 0.7, 0.1), f'Hånd.{n}' if h[2] < 0.5 else None) for (m, n), h in zip(PAIR, (l, r))]
        out['ledd'] += [(f'Lår.{n}', f'Legg.{n}', side(m, 0.25, 0.06 + y, 0.12 + z), side(m, 0.4, -1, 0), f'Fot.{n}') for (m, n), (y, z) in zip(PAIR, feet)]
        return out

    @classmethod
    def clips(cls, rig):
        P = cls.pose
        action(rig, 'Stå', {72 * i / 8: P((0.73, -0.12, 0.34), (0.73, -0.12, 0.34), 3 + 2 * sin(2 * pi * i / 8), (0.012 * sin(2 * pi * i / 8), 0, -0.02 + 0.012 * cos(2 * pi * i / 8)), Kjeve=(4 + 4 * sin(4 * pi * i / 8), 0, 0)) for i in range(9)})
        for name, length, reach, lift, lean in (('Gå', 34, 0.26, 0.12, 6), ('Løp', 20, 0.42, 0.24, 14)):
            out = {}
            for i in range(17):
                t, w = i / 16, 2 * pi * i / 16
                hand = [foot(t + k, reach, lift) for k in (0, 0.5)]
                feet = [foot(t + k, reach * 0.55, lift * 0.6) for k in (0.55, 0.05)]
                out[length * t] = P(*[(0.70, -0.12 + y, 0.34 + z) for y, z in hand], lean, (0.05 * sin(w), 0, -0.05 + 0.035 * cos(2 * w)), feet, Hofte=(0, 5 * sin(w), 6 * cos(w)), Bryst=(lean * 0.5, -5 * sin(w), -10 * cos(w)))
            action(rig, name, out)
        up = lambda k: (0.42 + 0.1 * (1 - k), -0.15 - 0.1 * (1 - k), 0.34 + 1.55 * k)
        ground = (0.73, -0.12, 0.34)
        # Begge nevene opp over hodet, og ned. Treffer i bilde 30.
        action(rig, 'Smell', {0: P(ground, ground, 3), 10: P(up(0.5), up(0.5), -10, (0, 0.05, -0.02)), 20: P(up(1), up(1), -24, (0, 0.10, 0.06), Kjeve=(24, 0, 0)), 26: P(up(1), up(1), -28, (0, 0.12, 0.07), Kjeve=(26, 0, 0)),
                              30: P((0.36, -0.72, 0.24), (0.36, -0.72, 0.24), 38, (0, -0.10, -0.16), Kjeve=(4, 0, 0)), 36: P((0.36, -0.70, 0.26), (0.36, -0.70, 0.26), 34, (0, -0.09, -0.14)), 52: P(ground, ground, 3)})
        # Et svingslag fra siden. Treffer i bilde 26.
        action(rig, 'Angrep', {0: P(ground, ground, 3), 12: P(ground, (1.05, 0.25, 0.95), 0, (0.04, 0.04, -0.02), Bryst=(0, 0, -28)), 20: P(ground, (1.10, 0.35, 1.10), -2, (0.05, 0.05, -0.02), Bryst=(-2, 0, -38), Kjeve=(20, 0, 0)),
                               26: P(ground, (0.05, -0.85, 0.95), 14, (-0.03, -0.12, -0.05), Bryst=(10, 0, 26)), 31: P(ground, (-0.30, -0.62, 0.85), 14, (-0.05, -0.12, -0.05), Bryst=(10, 0, 40)), 48: P(ground, ground, 3)})
        # Setter seg på huk, spenner fra og er i lufta. Tar av i bilde 20.
        action(rig, 'Hopp', {0: P(ground, ground, 3), 14: P((0.8, 0.10, 0.42), (0.8, 0.10, 0.42), 26, (0, 0, -0.22)), 20: P((0.8, 0.15, 0.46), (0.8, 0.15, 0.46), 30, (0, 0, -0.24)), 25: P(up(0.9), up(0.9), -20, (0, 0, 0.12), ((0.12, 0.12), (0.12, 0.12)), Kjeve=(26, 0, 0)), 60: P(up(1), up(1), -10, (0, 0, 0.05), ((-0.1, 0.18), (-0.1, 0.18)))})


# --- Edderkoppen ---

class Spider:
    low, high, step, triangles, size = (-1.52, -1.35, -0.03), (1.52, 1.45, 1.42), 0.0165, 12500, 2048
    thick = {'Hofte': 0.12, 'Rygg': 0.12, 'Bryst': 0.16, 'Bak': 0.36, 'Hode': 0.12, 'Kjeve': 0.05, 'Overarm': 0.05, 'Underarm': 0.04, 'Hånd': 0.03, 'Bein1': 0.05, 'Bein2': 0.04, 'Bein3': 0.03}
    power = 6
    glow = (1.0, 0.30, 0.05)
    # Beina fra fram til bak: feste, kne, ankel og spiss.
    legs = [[(0.17, -0.26, 0.62), (0.50, -0.72, 1.16), (0.70, -1.02, 0.60), (0.66, -1.24, 0.02)], [(0.21, -0.12, 0.62), (0.72, -0.30, 1.24), (1.12, -0.44, 0.62), (1.32, -0.50, 0.0)],
            [(0.21, 0.02, 0.62), (0.74, 0.18, 1.26), (1.14, 0.34, 0.62), (1.34, 0.42, 0.0)], [(0.17, 0.14, 0.62), (0.58, 0.58, 1.20), (0.90, 0.98, 0.62), (1.02, 1.22, 0.0)]]
    radii = (0.075, 0.062, 0.040, 0.012)
    bones = [('Rot', (0, 0, 0), (0, 0, 0.2), None), ('Hofte', (0, 0.16, 0.60), (0, 0.10, 0.62), 'Rot'), ('Rygg', (0, 0.10, 0.62), (0, 0.0, 0.62), 'Hofte'), ('Bryst', (0, 0.0, 0.62), (0, -0.30, 0.62), 'Rygg'), ('Bak', (0, 0.18, 0.66), (0, 0.95, 0.92), 'Hofte'),
             ('Hode', (0, -0.32, 0.62), (0, -0.52, 0.60), 'Bryst'), ('Kjeve', (0, -0.46, 0.56), (0, -0.56, 0.34), 'Hode'), ('Munn', (0, -0.52, 0.52), (0, -0.6, 0.5), 'Hode')]
    for m, n in PAIR:
        for i, leg in enumerate(legs):
            names = ('Overarm', 'Underarm', 'Hånd') if i == 0 else (f'Bein1_{i}', f'Bein2_{i}', f'Bein3_{i}')
            for k, bone in enumerate(names):
                bones.append((f'{bone}.{n}', side(m, *leg[k]), side(m, *leg[k + 1]), 'Bryst' if k == 0 else f'{names[k - 1]}.{n}'))
    for i in (1, 2, 3):
        for k, r in ((1, 0.05), (2, 0.04), (3, 0.03)): thick[f'Bein{k}_{i}'] = r

    @classmethod
    def limbs(cls, p):
        d = np.full(len(p), 9, np.float32)
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
        for leg in cls.legs:
            one = tube(q, leg, cls.radii)
            for joint, r in zip(leg[1:3], (0.078, 0.052)): one = join(one, np.linalg.norm(q - vec(*joint), axis=1) - r, 0.03)
            d = np.minimum(d, one)
        return d

    @staticmethod
    def rear(p):
        d = ball(p, (0, 0.66, 0.86), (0.41, 0.52, 0.37))
        d = join(d, ball(p, (0, 1.14, 0.80), (0.10, 0.12, 0.10)), 0.12)
        # Fem kraftige pigger bakover langs ryggen.
        for y, h in ((0.36, 0.13), (0.54, 0.20), (0.74, 0.22), (0.93, 0.16)):
            for x in (-0.15, 0.15): d = join(d, tube(p, [(x, y, 1.12), (x * 1.7, y + 0.10, 1.14 + h)], (0.06, 0.006)), 0.05)
        return d

    @classmethod
    def trunk(cls, p):
        d = join(ball(p, (0, -0.06, 0.64), (0.25, 0.32, 0.18)), ball(p, (0, -0.42, 0.62), (0.175, 0.16, 0.145)), 0.07)
        d = join(d, tube(p, [(0, 0.15, 0.64), (0, 0.34, 0.72)], (0.09, 0.09)), 0.05)
        return join(d, ball(p, (0, -0.10, 0.80), (0.12, 0.20, 0.06)), 0.07)

    @classmethod
    def shape(cls, p):
        d = join(cls.trunk(p), cls.limbs(p), 0.05)
        return join(d, cls.rear(p), 0.03) + 0.010 * (noise(p, 22, 2) - 0.5)

    @classmethod
    def skin(cls, p, n, open_):
        x, y, z = p.T
        hair = noise(p, (46, 46, 13), 3)
        c = f.mix(vec(0.09, 0.07, 0.10), vec(0.24, 0.16, 0.17), smooth(0.35, 0.7, hair))
        rear = smooth(0.24, 0.32, y) * (cls.rear(p) < cls.limbs(p))
        # Et varselmønster på bakkroppen: gule flammer på rødt. Gult lyser av seg selv i spillet.
        band = np.abs(np.sin(y * 13 + 2.2 * np.abs(x) * 3 + 1.5 * (noise(p, 5, 2) - 0.5)))
        c = f.mix(c, vec(0.46, 0.06, 0.05) * (0.7 + 0.6 * hair)[:, None], rear * smooth(0.55, 0.75, band))
        c = f.mix(c, vec(0.96, 0.66, 0.10), rear * smooth(0.90, 0.955, band) * smooth(0.34, 0.24, np.abs(x)) * smooth(0.7, 0.9, z))
        # Røde ringer på beina, ved leddene.
        q = np.stack([np.abs(x), y, z], 1)
        ring = np.zeros(len(p), np.float32)
        for leg in cls.legs:
            t = f.along(q, leg)
            on = tube(q, leg, cls.radii) < 0.03
            ring = np.where(on, np.maximum(ring, smooth(0.13, 0.07, np.abs(t - 0.78)) + smooth(0.13, 0.07, np.abs(t - 1.62))), ring)
        c = f.mix(c, vec(0.52, 0.10, 0.05), 0.9 * np.clip(ring, 0, 1))
        c *= bumps(p, n, lambda q: 0.014 * noise(q, (60, 60, 20), 3))[:, None]
        return c * SPIDER_LIFT * (0.35 + 0.65 * open_)[:, None]

    @classmethod
    def extra(cls, rig):
        t = Pieces()
        for m in (1, -1):
            t.cone([side(m, 0.075, -0.52, 0.56), side(m, 0.10, -0.62, 0.46), side(m, 0.085, -0.60, 0.33), side(m, 0.045, -0.53, 0.24)], (0.050, 0.044, 0.026, 0.003), [vec(0.12, 0.08, 0.09), vec(0.22, 0.10, 0.08), IVORY * 0.7, TIP], 'Kjeve', 9)
            t.cone([side(m, 0.13, -0.50, 0.58), side(m, 0.19, -0.68, 0.62), side(m, 0.17, -0.82, 0.48)], (0.026, 0.022, 0.006), [vec(0.12, 0.08, 0.09)] * 3, 'Hode')
        t.mesh('Tenner', rig)
        e = Pieces()
        for x, y, z, r in ((0.052, -0.565, 0.655, 0.036), (0.125, -0.52, 0.675, 0.024), (0.075, -0.50, 0.735, 0.020), (0.142, -0.44, 0.715, 0.017)):
            for m in (1, -1): e.eye(side(m, x, y, z), (r, r * 0.8, r), (1, 1, 1), 'Hode')
        e.mesh('Glød', rig, cls.glow)

    @classmethod
    def pose(cls, move, flytt=(0, 0, 0), front=None, **more):
        """move(i, m) er hvor langt fram og opp spissen av bein i er."""
        out = {'flytt': flytt, 'ledd': [], **more}
        for m, n in PAIR:
            for i, leg in enumerate(cls.legs):
                y, z = move(i, m)
                names = ('Overarm', 'Underarm', 'Hånd') if i == 0 else (f'Bein1_{i}', f'Bein2_{i}', f'Bein3_{i}')
                x0, y0, z0 = leg[2]
                at = (x0, y0 + y, z0 + z)
                if front and i == 0: at = front
                out['ledd'].append((f'{names[0]}.{n}', f'{names[1]}.{n}', side(m, *at), side(m, 0.35, 0, 1), None if front and i == 0 else f'{names[2]}.{n}'))
        return out

    @classmethod
    def clips(cls, rig):
        P = cls.pose
        still = lambda i, m: (0, 0)
        action(rig, 'Stå', {60 * i / 8: P(lambda k, m, i=i: (0, 0.10 * max(0, sin(2 * pi * i / 8)) if (k, m) == (0, 1) else 0.10 * max(0, -sin(2 * pi * i / 8)) if (k, m) == (0, -1) else 0), (0, 0, -0.03 + 0.02 * sin(2 * pi * i / 8)), Bak=(4 * sin(2 * pi * i / 8), 0, 0), Kjeve=(10 + 10 * sin(4 * pi * i / 8), 0, 0)) for i in range(9)})
        for name, length, reach, lift in (('Gå', 22, 0.20, 0.16), ('Løp', 11, 0.32, 0.24)):
            action(rig, name, {length * i / 16: P(lambda k, m, i=i: foot(i / 16 + (0.5 if (k % 2 == 0) == (m > 0) else 0) + 0.06 * k, reach, lift, 0.5), (0, 0, -0.05 + 0.02 * cos(4 * pi * i / 16)), Bak=(3 * sin(4 * pi * i / 16), 0, 4 * sin(2 * pi * i / 16)), Hode=(0, 0, 5 * sin(2 * pi * i / 16))) for i in range(17)})
        # Reiser seg på bakbeina med de fremste løftet, og hugger. Treffer i bilde 26.
        action(rig, 'Angrep', {0: P(still), 12: P(still, (0, 0.12, 0.05), (0.52, -0.62, 1.35), Hofte=(-22, 0, 0), Bak=(14, 0, 0)), 21: P(still, (0, 0.18, 0.08), (0.46, -0.50, 1.55), Hofte=(-32, 0, 0), Bak=(22, 0, 0), Kjeve=(40, 0, 0)),
                               26: P(still, (0, -0.18, -0.10), (0.26, -1.20, 0.75), Hofte=(14, 0, 0), Bak=(-6, 0, 0), Kjeve=(-6, 0, 0)), 32: P(still, (0, -0.16, -0.10), (0.26, -1.15, 0.70), Hofte=(12, 0, 0)), 48: P(still)})
        # Dukker ned og spretter. Tar av i bilde 18.
        tuck = lambda i, m: (0.10 * (i - 1.5), 0.30)
        action(rig, 'Hopp', {0: P(still), 12: P(still, (0, 0.05, -0.26), Hofte=(6, 0, 0)), 18: P(still, (0, 0.06, -0.30), Hofte=(8, 0, 0), Kjeve=(30, 0, 0)), 23: P(tuck, (0, 0, 0.10), (0.42, -0.90, 1.30), Hofte=(-20, 0, 0), Kjeve=(40, 0, 0)), 60: P(tuck, (0, 0, 0.08), (0.40, -1.00, 1.10), Hofte=(-8, 0, 0), Kjeve=(40, 0, 0))})
        # Bakkroppen svinges opp over hodet, og spruter. Slipper i bilde 24.
        action(rig, 'Sprut', {0: P(still), 14: P(still, (0, -0.02, 0.02), Hofte=(10, 0, 0), Bak=(-44, 0, 0)), 21: P(still, (0, 0.0, 0.0), Hofte=(12, 0, 0), Bak=(-62, 0, 0)), 24: P(still, (0, 0.06, -0.06), Hofte=(6, 0, 0), Bak=(-78, 0, 0)), 30: P(still, (0, 0.04, -0.04), Hofte=(6, 0, 0), Bak=(-66, 0, 0)), 46: P(still)})


# --- Bukken ---

def horn(m):
    """Hornet krøller seg ut, bakover, ned og fram igjen."""
    out = []
    for i in range(15):
        t = i / 14
        a = 0.35 + 4.9 * t
        r = 0.27 * (1 - 0.42 * t)
        out.append((m * (0.10 + 0.34 * t ** 0.8), -0.80 + r * sin(a) * 0.95 + 0.05, 1.16 - 0.10 + r * cos(a)))
    return out


class Ram:
    low, high, step, triangles, size = (-0.62, -1.30, -0.02), (0.62, 1.10, 1.62), 0.0125, 12500, 2048
    thick = {'Hofte': 0.27, 'Rygg': 0.28, 'Bryst': 0.32, 'Hals': 0.2, 'Hode': 0.13, 'Kjeve': 0.05, 'Overarm': 0.12, 'Underarm': 0.08, 'Hånd': 0.07, 'Lår': 0.15, 'Legg': 0.07, 'Fot': 0.07, 'Hale': 0.05}
    power = 5
    glow = (0.35, 0.85, 1.0)
    bones = [('Rot', (0, 0, 0), (0, 0, 0.2), None), ('Hofte', (0, 0.62, 0.92), (0, 0.32, 0.96), 'Rot'), ('Rygg', (0, 0.32, 0.96), (0, 0.02, 1.02), 'Hofte'), ('Bryst', (0, 0.02, 1.02), (0, -0.36, 1.06), 'Rygg'), ('Hals', (0, -0.36, 1.06), (0, -0.70, 1.06), 'Bryst'),
             ('Hode', (0, -0.70, 1.06), (0, -1.04, 0.84), 'Hals'), ('Kjeve', (0, -0.82, 0.86), (0, -1.02, 0.72), 'Hode'), ('Munn', (0, -1.02, 0.80), (0, -1.12, 0.78), 'Hode'), ('Hale', (0, 0.88, 1.0), (0, 1.02, 0.76), 'Hofte')]
    fore = [(0.24, -0.24, 0.92), (0.29, -0.16, 0.50), (0.28, -0.22, 0.16), (0.28, -0.29, 0.02)]
    hind = [(0.21, 0.60, 0.90), (0.27, 0.46, 0.52), (0.27, 0.72, 0.18), (0.27, 0.64, 0.02)]
    for m, n in PAIR:
        for names, leg, root in ((('Overarm', 'Underarm', 'Hånd'), fore, 'Bryst'), (('Lår', 'Legg', 'Fot'), hind, 'Hofte')):
            for k, bone in enumerate(names): bones.append((f'{bone}.{n}', side(m, *leg[k]), side(m, *leg[k + 1]), root if k == 0 else f'{names[k - 1]}.{n}'))

    @staticmethod
    def horns(p):
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
        line = horn(1)
        r = np.interp(np.arange(15) / 14, [0, 0.2, 0.7, 1], [0.105, 0.105, 0.070, 0.012])
        return tube(q, line, r) - 0.010 * np.abs(np.sin(f.along(q, line) * 5.2))

    @classmethod
    def hoofs(cls, p):
        q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
        d = np.full(len(p), 9, np.float32)
        for leg in (cls.fore, cls.hind):
            a, b = leg[2], leg[3]
            d = np.minimum(d, np.maximum(tube(q, [(a[0], a[1], 0.13), (b[0], b[1] - 0.01, 0.0)], (0.075, 0.115)), -q[:, 2]))
        return d

    @staticmethod
    def face(p):
        d = tube(p, [(0, -0.72, 1.10), (0, -0.90, 0.98), (0, -1.06, 0.82)], (0.155, 0.125, 0.092))
        d = join(d, tube(p, [(-0.12, -0.84, 1.10), (0.12, -0.84, 1.10)], (0.055, 0.055)), 0.05)      # panna
        d = join(d, tube(p, [(0, -0.84, 0.88), (0, -1.02, 0.735)], (0.075, 0.055)), 0.02)              # kjeven
        for m in (1, -1):
            d = cut(d, np.linalg.norm(p - vec(*side(m, 0.105, -0.93, 1.03)), axis=1) - 0.040, 0.02)
            d = cut(d, np.linalg.norm(p - vec(*side(m, 0.045, -1.145, 0.83)), axis=1) - 0.022, 0.015)
        return d

    @classmethod
    def fleece(cls, p):
        x, y, z = p.T
        q = np.stack([np.abs(x), y, z], 1)
        d = join(ball(p, (0, -0.16, 1.10), (0.36, 0.44, 0.37)), ball(p, (0, 0.50, 0.96), (0.29, 0.44, 0.30)), 0.16)
        d = join(d, ball(p, (0, -0.12, 1.36), (0.22, 0.32, 0.17)), 0.14)                                   # pukkelen
        d = join(d, tube(p, [(0, -0.36, 1.08), (0, -0.66, 1.06)], (0.28, 0.19)), 0.10)
        d = join(d, tube(p, [(0, -0.50, 0.90), (0, -0.62, 0.58)], (0.17, 0.02)), 0.10)                     # skjegget under halsen
        for leg, r in ((cls.fore, (0.155, 0.090, 0.062, 0.062)), (cls.hind, (0.185, 0.105, 0.060, 0.060))): d = join(d, tube(q, leg, r), 0.07)
        d = join(d, tube(p, [(0, 0.86, 1.02), (0, 1.00, 0.80)], (0.07, 0.03)), 0.05)
        # Ragget pels i store tjafser, tettest foran.
        locks = np.abs(np.sin(9 * z + 5 * (noise(p, 3.2, 2) - 0.5)) * np.sin(np.arctan2(x, z - 0.95) * 7 + 3 * noise(p + 4, 3, 2)))
        thick = smooth(0.35, -0.15, y) * smooth(0.55, 0.8, z)
        return d - 0.055 * thick * locks - 0.020 * noise(p, (24, 24, 7), 3)

    @classmethod
    def shape(cls, p):
        d = join(cls.fleece(p), cls.face(p), 0.03)
        return np.minimum(np.minimum(d, cls.horns(p)), cls.hoofs(p))

    @classmethod
    def skin(cls, p, n, open_):
        x, y, z = p.T
        hair = noise(p, (52, 52, 10), 3)
        front = smooth(0.35, -0.2, y)
        c = f.mix(vec(0.30, 0.17, 0.10), vec(0.14, 0.09, 0.08), front)
        c = f.mix(c, vec(0.52, 0.34, 0.20), 0.65 * smooth(0.42, 0.75, hair))
        c = f.mix(c, vec(0.10, 0.07, 0.07), smooth(0.55, 0.30, z))
        # Krigsmaling: lyseblå striper over sidene.
        paint = smooth(0.80, 0.90, np.abs(np.sin(y * 10 + 0.9 * z * 4))) * smooth(0.16, 0.24, np.abs(x)) * smooth(0.0, 0.12, y) * smooth(0.72, 0.62, y) * smooth(0.78, 0.86, z)
        c = f.mix(c, vec(0.22, 0.52, 0.66), 0.85 * paint * smooth(0.35, 0.5, noise(p, 14, 2)))
        head = cls.face(p) < cls.fleece(p)
        c = np.where(head[:, None], f.mix(vec(0.62, 0.55, 0.46), vec(0.30, 0.24, 0.20), smooth(0.35, 0.7, noise(p, 11, 3))), c)
        for m in (1, -1):
            c = f.mix(c, vec(0.03, 0.02, 0.03), smooth(0.062, 0.045, np.linalg.norm(p - vec(*side(m, 0.115, -0.94, 1.03)), axis=1)))
        ridge = noise(p, 26, 3)
        horned = cls.horns(p) < np.minimum(cls.fleece(p), cls.face(p)) + 0.004
        q = np.stack([np.abs(x), y, z], 1)
        t = f.along(q, horn(1)) / 14
        bone = f.mix(vec(0.33, 0.25, 0.17), vec(0.86, 0.76, 0.56), smooth(0.1, 0.9, t)) * (0.72 + 0.5 * np.abs(np.sin(t * 14 * 5.2)) * 0.6 + 0.2 * ridge)[:, None]
        c = np.where(horned[:, None], bone, c)
        c = np.where((cls.hoofs(p) < cls.fleece(p) + 0.004)[:, None], vec(0.16, 0.13, 0.12) * (0.7 + 0.7 * ridge)[:, None], c)
        c *= bumps(p, n, lambda q: 0.014 * noise(q, (60, 60, 14), 3))[:, None]
        return c * RAM_LIFT * (0.35 + 0.65 * open_)[:, None]

    @staticmethod
    def only(p, w):
        # Hornene er stive og følger hodet.
        on = Ram.horns(p) < Ram.fleece(p) + 0.01
        for name in w: w[name] = np.where(on, 1.0 * (name == 'Hode'), w[name])

    @classmethod
    def extra(cls, rig):
        t = Pieces()
        for m in (1, -1):
            t.cone([side(m, 0.050, -1.03, 0.76), side(m, 0.075, -1.09, 0.80), side(m, 0.080, -1.10, 0.89)], (0.022, 0.017, 0.002), [IVORY * 0.8, IVORY, TIP], 'Kjeve')
            for i in range(5): t.cone([side(m, 0.10, -0.10 + 0.17 * i, 1.46 - 0.075 * i - (0.05 if i == 0 else 0)), side(m, 0.15, -0.06 + 0.18 * i, 1.64 - 0.09 * i)], (0.036, 0.003), [IVORY * 0.55, TIP * 0.9], 'Bryst' if i < 1 else 'Rygg' if i < 3 else 'Hofte')
        t.mesh('Tenner', rig)
        e = Pieces()
        for m in (1, -1): e.eye(side(m, 0.098, -0.945, 1.03), (0.022, 0.022, 0.017), (1, 1, 1), 'Hode')
        e.mesh('Glød', rig, cls.glow)

    @classmethod
    def pose(cls, move, flytt=(0, 0, 0), **more):
        """move(framme?, m) er hvor langt fram og opp hoven er."""
        out = {'flytt': flytt, 'ledd': [], **more}
        for m, n in PAIR:
            for fore, names, leg, way in ((True, ('Overarm', 'Underarm', 'Hånd'), cls.fore, (0, 1, 0)), (False, ('Lår', 'Legg', 'Fot'), cls.hind, (0, -1, 0))):
                y, z = move(fore, m)
                out['ledd'].append((f'{names[0]}.{n}', f'{names[1]}.{n}', side(m, leg[2][0], leg[2][1] + y, leg[2][2] + z), way, f'{names[2]}.{n}'))
        return out

    @classmethod
    def clips(cls, rig):
        P = cls.pose
        still = lambda fore, m: (0, 0)
        action(rig, 'Stå', {64 * i / 8: P(still, (0, 0, -0.03 + 0.012 * sin(2 * pi * i / 8)), Hals=(4 * sin(2 * pi * i / 8), 0, 5 * sin(2 * pi * i / 8)), Hode=(5 * sin(2 * pi * i / 8), 0, 0), Hale=(0, 0, 22 * sin(4 * pi * i / 8))) for i in range(9)})
        walk = {}
        for i in range(17):
            t, w = i / 16, 2 * pi * i / 16
            walk[28 * t] = P(lambda fore, m, t=t: foot(t + (0 if m > 0 else 0.5) + (0 if fore else 0.25), 0.22, 0.12, 0.6), (0.02 * sin(w), 0, -0.05 + 0.015 * cos(2 * w)), Hals=(5 * sin(2 * w), 0, 4 * sin(w)), Hofte=(0, 0, 4 * sin(w)), Hale=(0, 0, 20 * sin(w)))
        action(rig, 'Gå', walk)
        run = {}
        for i in range(17):
            t, w = i / 16, 2 * pi * i / 16
            run[13 * t] = P(lambda fore, m, t=t: foot(t + (0.08 if m > 0 else 0) + (0 if fore else 0.45), 0.40, 0.24, 0.4), (0, 0, 0.0 + 0.07 * sin(w)), Hofte=(9 * sin(w), 0, 0), Bryst=(-7 * sin(w), 0, 0), Hals=(20 + 7 * sin(w), 0, 0), Hode=(16, 0, 0), Hale=(-40, 0, 0))
        action(rig, 'Løp', run)
        # Skraper med hoven og senker hornene. Setter av i bilde 36.
        paw = lambda y, z: (lambda fore, m: (y, z) if fore and m > 0 else (0, 0))
        low = dict(Hals=(26, 0, 0), Hode=(24, 0, 0))
        action(rig, 'Stang', {0: P(still), 6: P(paw(-0.18, 0.18), (0, 0.04, -0.05), **low), 12: P(paw(0.22, 0.02), (0, 0.06, -0.06), **low), 18: P(paw(-0.18, 0.18), (0, 0.06, -0.06), **low), 24: P(paw(0.22, 0.02), (0, 0.10, -0.08), **low), 30: P(still, (0, 0.16, -0.12), **low), 36: P(still, (0, 0.18, -0.13), **low), 40: P(still, (0, -0.05, -0.05), **low)})
        # Steiler og tramper. Treffer i bilde 30.
        high = lambda fore, m: (-0.42, 0.95) if fore else (-0.10, 0)
        action(rig, 'Smell', {0: P(still), 12: P(high, (0, -0.02, 0.05), Hofte=(-34, 0, 0), Hals=(14, 0, 0), Hale=(-30, 0, 0)), 20: P(high, (0, -0.06, 0.10), Hofte=(-48, 0, 0), Hals=(22, 0, 0), Kjeve=(24, 0, 0)), 26: P(high, (0, -0.06, 0.10), Hofte=(-50, 0, 0), Hals=(24, 0, 0), Kjeve=(24, 0, 0)),
                              30: P(still, (0, -0.02, -0.14), Hofte=(4, 0, 0), Hals=(16, 0, 0)), 36: P(still, (0, 0, -0.10)), 50: P(still)})
        # Slenger hornene fra den ene siden til den andre. Treffer i bilde 24.
        action(rig, 'Angrep', {0: P(still), 12: P(still, (0, 0.06, -0.06), Bryst=(0, 0, -16), Hals=(16, 0, -34), Hode=(14, 0, -20)), 19: P(still, (0, 0.08, -0.07), Bryst=(0, 0, -20), Hals=(18, 0, -42), Hode=(16, 0, -26), Kjeve=(20, 0, 0)),
                               24: P(still, (0, -0.14, -0.03), Bryst=(-4, 0, 6), Hals=(-6, 0, 12), Hode=(-14, 0, 10)), 29: P(still, (0, -0.12, 0), Bryst=(-6, 0, 18), Hals=(-16, 0, 40), Hode=(-20, 0, 26)), 44: P(still)})


# --- Sandormen ---

SPINE = [(0, 0.20, -0.75), (0, 0.22, -0.30), (0, 0.28, 0.20), (0, 0.30, 0.70), (0, 0.20, 1.18), (0, -0.02, 1.56), (0, -0.32, 1.74), (0, -0.62, 1.74)]


class Worm:
    low, high, step, triangles, size = (-0.62, -1.06, -0.74), (0.62, 0.78, 2.22), 0.0135, 12000, 2048
    thick = {'Hofte': 0.33, 'Rygg': 0.33, 'Midt': 0.32, 'Bryst': 0.31, 'Hals': 0.30, 'Hode': 0.30, 'Kjeve': 0.05, 'Blad1': 0.05, 'Blad2': 0.05, 'Blad3': 0.05}
    power = 4
    glow = (1.0, 0.78, 0.20)
    names = ('Hofte', 'Rygg', 'Midt', 'Bryst', 'Hals', 'Hode')
    bones = [('Rot', (0, 0.2, -0.95), (0, 0.2, -0.75), None)]
    for i, name in enumerate(names): bones.append((name, SPINE[i + 1] if i else SPINE[0], SPINE[i + 2] if i else SPINE[1], names[i - 1] if i else 'Rot'))
    bones[2] = ('Rygg', SPINE[1], SPINE[3], 'Hofte')
    radii = (0.34, 0.36, 0.36, 0.33, 0.31, 0.30, 0.31, 0.33)
    # Fire kjever rundt gapet: ned, opp og til sidene.
    blades = [('Kjeve', -pi / 2), ('Blad1', 0.35), ('Blad2', pi / 2), ('Blad3', pi - 0.35)]

    @staticmethod
    def blade(w):
        out = lambda r, y: (r * cos(w), y, 1.74 + r * sin(w))
        return [out(0.27, -0.56), out(0.37, -0.74), out(0.33, -0.90), out(0.17, -1.00)]

    @classmethod
    def jaws(cls, p):
        d = np.full(len(p), 9, np.float32)
        for _, w in cls.blades: d = np.minimum(d, tube(p, cls.blade(w), (0.105, 0.085, 0.055, 0.012)))
        return d

    @classmethod
    def trunk(cls, p):
        t = f.along(p, SPINE)
        d = tube(p, SPINE, cls.radii)
        # Ringene i kroppen: hver er tykkest bak, så de ligger som takstein.
        ring = (t * 2.6) % 1
        d = d - 0.045 * ring ** 1.5 * smooth(6.9, 6.2, t) + 0.012
        gap = tube(p, [(0, -0.66, 1.74), (0, -0.34, 1.74), (0, -0.05, 1.56)], (0.27, 0.19, 0.06))
        return cut(d, gap, 0.03)

    @classmethod
    def shape(cls, p):
        d = join(cls.trunk(p), cls.jaws(p), 0.05)
        for i in range(9):                                                               # pigger langs ryggen
            t = 1.3 + i * 0.6
            k = int(t)
            a = np.array(SPINE[k]) + (np.array(SPINE[k + 1]) - np.array(SPINE[k])) * (t - k)
            way = np.array(SPINE[k + 1]) - np.array(SPINE[k])
            back = np.array([0, way[2], -way[1]]) / np.linalg.norm(way)
            back = back if back[1] > 0 or back[2] > 0.5 else -back
            for x in (-0.11, 0.11): d = join(d, tube(p, [a + back * 0.27 + (x, 0, 0), a + back * (0.50 - 0.05 * abs(i - 4) / 4) + (x * 1.8, 0, 0)], (0.055, 0.006)), 0.04)
        return d + 0.010 * (noise(p, 20, 2) - 0.5)

    @classmethod
    def skin(cls, p, n, open_):
        t = f.along(p, SPINE)
        ring = (t * 2.6) % 1
        patch, fine = noise(p, 6, 3), noise(p + 3, 34, 3)
        c = f.mix(vec(0.66, 0.42, 0.26), vec(0.46, 0.22, 0.19), smooth(0.35, 0.7, patch))
        c = f.mix(c, vec(0.86, 0.68, 0.44), 0.6 * smooth(0.55, 0.95, ring))
        c = f.mix(c, vec(0.24, 0.10, 0.12), 0.75 * smooth(0.22, 0.03, ring))
        belly = smooth(0.1, 0.7, -n[:, 1]) * smooth(5.4, 4.6, t)
        c = f.mix(c, vec(0.84, 0.70, 0.52) * (0.8 + 0.4 * fine)[:, None], 0.6 * belly)
        c = f.mix(c, vec(0.17, 0.08, 0.11), 0.7 * smooth(0.60, 0.68, noise(p + 17, 13, 3)) * (1 - belly))
        inside = smooth(0.0, -0.05, tube(p, [(0, -0.70, 1.74), (0, -0.05, 1.60)], (0.285, 0.18)))
        c = f.mix(c, f.mix(vec(0.34, 0.07, 0.16), vec(0.05, 0.01, 0.04), smooth(-0.55, -0.20, p[:, 1])), inside)
        c = f.mix(c, vec(0.30, 0.14, 0.13), 0.8 * smooth(0.02, 0.0, cls.jaws(p) - 0.004) * smooth(-0.74, -0.95, p[:, 1]))
        c *= bumps(p, n, lambda q: 0.012 * noise(q, 38, 3) + 0.01 * noise(q, 15, 2))[:, None]
        return c * WORM_LIFT * (0.35 + 0.65 * open_)[:, None]

    @staticmethod
    def only(p, w):
        # Kjevene følger hver sin knokkel, og bare ytterst.
        out = smooth(-0.60, -0.70, p[:, 1])
        for i, (name, a) in enumerate(Worm.blades):
            near = tube(p, Worm.blade(a), (0.105, 0.085, 0.055, 0.012))
            w[name] = np.where(near < 0.03, out * 1e6, 0)

    @classmethod
    def extra(cls, rig):
        t = Pieces()
        # Tre kranser med tenner innover i svelget.
        for row, (y, r, count, long) in enumerate(((-0.60, 0.262, 16, 0.13), (-0.48, 0.215, 13, 0.11), (-0.36, 0.165, 10, 0.09))):
            for i in range(count):
                a = 2 * pi * (i + 0.5 * (row % 2)) / count
                at = lambda k, dy: (k * cos(a), y + dy, 1.74 + k * sin(a))
                t.cone([at(r + 0.02, 0.02), at(r - long * 0.55, -0.02), at(r - long, -0.045)], (0.026, 0.017, 0.002), [IVORY * 0.6, IVORY, TIP], 'Hode', 6)
        for name, a in cls.blades:
            line = cls.blade(a)
            t.cone([line[2], line[3], tuple(np.array(line[3]) + (np.array([0, line[3][1], 1.74]) - np.array(line[3])) * 0.55 + (0, -0.05, 0))], (0.045, 0.026, 0.002), [vec(0.30, 0.18, 0.14), IVORY, TIP], name)
        t.mesh('Tenner', rig)
        e = Pieces()
        for m in (1, -1):
            for i, (a, y, r) in enumerate(((0.95, -0.42, 0.030), (0.62, -0.36, 0.022), (1.22, -0.33, 0.020))):
                e.eye((m * 0.322 * cos(a), y, 1.74 + 0.322 * sin(a)), (r, r, r), (1, 1, 1), 'Hode')
        e.mesh('Glød', rig, cls.glow)

    @classmethod
    def pose(cls, bends, open_=8, flytt=(0, 0, 0), swing=0, w=0):
        """bends er hvor mye hvert ledd bøyes framover, i grader. open_ er hvor langt ut kjevene er."""
        out = {n: (b, 0, swing * sin(w - 0.7 * i)) for i, (n, b) in enumerate(zip(cls.names, bends))}
        out['flytt'] = flytt
        for name, a in cls.blades: out[name] = (-open_ * sin(a), 0, open_ * cos(a))
        return out

    @classmethod
    def clips(cls, rig):
        P = cls.pose
        sway = lambda i, n, much: [much * sin(2 * pi * i / n - 0.8 * k) for k in range(6)]
        action(rig, 'Stå', {70 * i / 12: P(sway(i, 12, 4), 14 + 12 * sin(4 * pi * i / 12), (0, 0, 0.03 * sin(2 * pi * i / 12)), 5, 2 * pi * i / 12) for i in range(13)})
        action(rig, 'Gå', {30 * i / 12: P([a + b for a, b in zip((0, 6, 6, 4, -6, -8), sway(i, 12, 7))], 8, (0, 0, -0.18 + 0.05 * sin(2 * pi * i / 12)), 9, 2 * pi * i / 12) for i in range(13)})
        action(rig, 'Løp', {16 * i / 12: P([a + b for a, b in zip((4, 12, 12, 8, -14, -20), sway(i, 12, 9))], 24, (0, 0, -0.30 + 0.07 * sin(2 * pi * i / 12)), 12, 2 * pi * i / 12) for i in range(13)})
        # Trekker seg bakover med gapet oppe, og hugger. Treffer i bilde 26.
        action(rig, 'Angrep', {0: P((0,) * 6), 12: P((-10, -16, -16, -10, 14, 24), 30), 21: P((-14, -22, -22, -14, 20, 32), 52), 26: P((14, 26, 26, 14, -22, -34), 40, (0, -0.10, 0)), 29: P((16, 28, 28, 16, -24, -36), -16, (0, -0.12, 0)), 48: P((0,) * 6)})
        # Løfter seg så høyt den kan og slår hele kroppen i bakken. Treffer i bilde 30.
        action(rig, 'Smell', {0: P((0,) * 6), 14: P((-6, -10, -10, -14, -14, -10), 30, (0, 0, 0.25)), 25: P((-8, -12, -12, -16, -18, -14), 46, (0, 0, 0.34)), 30: P((14, 26, 24, 14, -4, -14), 10, (0, 0, -0.05)), 38: P((13, 25, 23, 14, -4, -13), 10, (0, 0, -0.05)), 56: P((0,) * 6)})
        # Kaster hodet bakover og spytter. Slipper i bilde 24.
        action(rig, 'Sprut', {0: P((0,) * 6), 14: P((-4, -10, -14, -16, -14, -10), 18), 21: P((-6, -12, -18, -20, -18, -14), 30), 24: P((6, 10, 12, 10, 4, -8), 58), 32: P((5, 8, 10, 8, 2, -6), 44), 46: P((0,) * 6)})


# --- Krabben ---

class Crab:
    low, high, step, triangles, size = (-1.36, -1.62, -0.03), (1.36, 0.72, 1.36), 0.0135, 12000, 2048
    thick = {'Hofte': 0.26, 'Rygg': 0.24, 'Bryst': 0.24, 'Hode': 0.10, 'Kjeve': 0.05, 'Overarm': 0.10, 'Underarm': 0.10, 'Hånd': 0.17, 'Finger': 0.06, 'Bein1': 0.07, 'Bein2': 0.045}
    power = 7
    glow = (0.35, 1.0, 0.85)
    trunk = ('Hofte', 'Rygg', 'Bryst', 'Hode')
    claw = [(0.40, -0.26, 0.66), (0.86, -0.46, 0.84), (0.80, -0.92, 0.66)]        # skulder, albue, håndledd
    tip, thumb = [(0.72, -1.22, 0.70), (0.50, -1.50, 0.66)], [(0.60, -1.04, 0.62), (0.40, -1.24, 0.62), (0.40, -1.46, 0.64)]
    legs = [[(0.46, -0.06, 0.60), (0.96, -0.24, 0.98), (1.24, -0.34, 0.0)], [(0.50, 0.12, 0.60), (1.02, 0.18, 1.00), (1.30, 0.24, 0.0)], [(0.42, 0.28, 0.60), (0.82, 0.50, 0.94), (1.04, 0.66, 0.0)]]
    bones = [('Rot', (0, 0, 0), (0, 0, 0.2), None), ('Hofte', (0, 0.22, 0.62), (0, 0.10, 0.66), 'Rot'), ('Rygg', (0, 0.10, 0.66), (0, 0.0, 0.68), 'Hofte'), ('Bryst', (0, 0.0, 0.68), (0, -0.28, 0.68), 'Rygg'),
             ('Hode', (0, -0.34, 0.74), (0, -0.46, 1.08), 'Bryst'), ('Kjeve', (0, -0.40, 0.60), (0, -0.50, 0.44), 'Hode'), ('Munn', (0, -0.48, 0.58), (0, -0.58, 0.56), 'Hode')]
    for m, n in PAIR:
        bones += [(f'Overarm.{n}', side(m, *claw[0]), side(m, *claw[1]), 'Bryst'), (f'Underarm.{n}', side(m, *claw[1]), side(m, *claw[2]), f'Overarm.{n}'),
                  (f'Hånd.{n}', side(m, *claw[2]), side(m, *tip[1]), f'Underarm.{n}'), (f'Finger.{n}', side(m, *thumb[0]), side(m, *thumb[2]), f'Hånd.{n}')]
        for i, leg in enumerate(legs):
            bones += [(f'Bein1_{i}.{n}', side(m, *leg[0]), side(m, *leg[1]), 'Rygg'), (f'Bein2_{i}.{n}', side(m, *leg[1]), side(m, *leg[2]), f'Bein1_{i}.{n}')]
    for i in (0, 1, 2): thick[f'Bein1_{i}'], thick[f'Bein2_{i}'] = 0.07, 0.045

    @staticmethod
    def mirror(p): return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)

    @staticmethod
    def torso(p):
        """Det myke under skallet."""
        d = join(ball(p, (0, 0.04, 0.68), (0.60, 0.42, 0.22)), ball(p, (0, -0.30, 0.64), (0.26, 0.18, 0.15)), 0.08)
        q = Crab.mirror(p)
        d = join(d, tube(q, [(0.10, -0.36, 0.76), (0.15, -0.44, 1.02)], (0.045, 0.030)), 0.03)       # øynene står på stilker
        d = join(d, np.linalg.norm(q - vec(0.155, -0.455, 1.05), axis=1) - 0.062, 0.02)
        for x, y in ((0.05, -0.46), (0.12, -0.44)): d = join(d, tube(q, [(x, y, 0.62), (x * 0.7, y - 0.06, 0.44)], (0.045, 0.018)), 0.02)
        return d

    @classmethod
    def fingers(cls, p): return tube(cls.mirror(p), cls.thumb, (0.060, 0.070, 0.012))

    @classmethod
    def claws(cls, p):
        q = cls.mirror(p)
        d = tube(q, cls.claw, (0.095, 0.115, 0.085))
        d = join(d, np.linalg.norm(q - vec(*cls.claw[1]), axis=1) - 0.13, 0.04)
        d = join(d, ball(q, (0.76, -1.06, 0.68), (0.17, 0.24, 0.20)), 0.05)                            # hånden
        d = join(d, tube(q, [(0.80, -1.18, 0.72), (0.76, -1.36, 0.73), (0.52, -1.54, 0.67)], (0.115, 0.095, 0.014)), 0.05)
        # Knuter langs utsiden, så den ser tung ut.
        for i, (y, z) in enumerate(((-0.92, 0.84), (-1.08, 0.88), (-1.24, 0.84))): d = join(d, tube(q, [(0.80, y, z - 0.06), (0.86, y + 0.02, z + 0.07)], (0.050, 0.008)), 0.03)
        return d

    @classmethod
    def limbs(cls, p):
        q = cls.mirror(p)
        d = np.full(len(p), 9, np.float32)
        for leg in cls.legs: d = np.minimum(d, join(tube(q, leg, (0.085, 0.072, 0.010)), np.linalg.norm(q - vec(*leg[1]), axis=1) - 0.082, 0.03))
        return d

    @classmethod
    def shape(cls, p):
        d = join(join(cls.torso(p), cls.claws(p), 0.04), cls.limbs(p), 0.05)
        return np.minimum(d, cls.fingers(p)) + 0.010 * (noise(p, 18, 2) - 0.5)

    @classmethod
    def skin(cls, p, n, open_):
        q = cls.mirror(p)
        big, fine = noise(p, 5, 3), noise(p + 4, 34, 3)
        # Mykt og rosa der skallet satt, og blågrønt med oransje tupper ellers.
        c = f.mix(vec(0.72, 0.36, 0.34), vec(0.88, 0.60, 0.50), smooth(0.35, 0.7, big))
        c = f.mix(c, vec(0.50, 0.14, 0.18), 0.7 * smooth(0.12, 0.03, np.abs(noise(p + 8, 9, 2) - 0.5)))
        hard = smooth(0.03, -0.02, np.minimum(np.minimum(cls.claws(p), cls.limbs(p)), cls.fingers(p)) - np.minimum(cls.torso(p), 0.05))
        shell = f.mix(vec(0.05, 0.27, 0.34), vec(0.12, 0.46, 0.48), smooth(0.35, 0.7, big))
        ends = np.maximum(smooth(-1.18, -1.44, p[:, 1]), np.maximum.reduce([smooth(1.55, 1.9, f.along(q, leg)) * (tube(q, leg, (0.085, 0.072, 0.010)) < 0.03) for leg in cls.legs]))
        shell = f.mix(shell, vec(0.92, 0.42, 0.10), ends)
        shell = f.mix(shell, vec(0.80, 0.74, 0.58), 0.75 * smooth(0.62, 0.72, noise(p + 17, 22, 2)))      # lyse vorter
        under = smooth(0.1, 0.8, -n[:, 2])
        shell = f.mix(shell, vec(0.86, 0.74, 0.54), 0.75 * under)
        c = f.mix(c, shell, hard)
        c *= bumps(p, n, lambda k: 0.012 * noise(k, 36, 3) + 0.012 * noise(k + 2, 13, 2))[:, None]
        return c * 1.25 * (0.35 + 0.65 * open_)[:, None] * (0.85 + 0.3 * fine)[:, None]

    # Ryggskallet er en egen del, for det sprekker av når det har fått nok slag.
    armour = ((-0.92, -0.62, 0.52), (0.92, 0.74, 1.32), 0.0125, 5200, 1024)

    @classmethod
    def lid(cls, p):
        x, y, z = p.T
        q = cls.mirror(p)
        d = ball(p, (0, 0.06, 0.72), (0.74, 0.54, 0.34))
        d = join(d, ball(q, (0.28, 0.04, 0.90), (0.26, 0.30, 0.16)), 0.08)
        d = d - 0.022 * smooth(0.10, 0.0, np.abs(noise(p + 3, 4.2, 2) - 0.5)) * -1
        for a in np.linspace(-0.55, 1.25, 6):                                                               # tagger langs kanten
            at = np.array([0.72 * cos(a), 0.06 + 0.52 * sin(a), 0.72])
            d = join(d, tube(q, [at * (0.96, 0.96, 1), at + (0.15 * cos(a), 0.13 * sin(a), 0.05)], (0.075, 0.008)), 0.04)
        for bx, by, r in ((0.20, -0.10, 0.075), (0.36, 0.22, 0.09), (0.06, 0.30, 0.07), (0.47, -0.04, 0.055), (0.18, 0.12, 0.05)):   # rur
            top = 0.72 + 0.34 * np.sqrt(max(0.05, 1 - (bx / 0.74) ** 2 - ((by - 0.06) / 0.54) ** 2)) + 0.05
            cup = tube(q, [(bx, by, top - 0.06), (bx, by, top + r * 1.1)], (r * 1.25, r * 0.7))
            d = join(d, cut(cup, np.linalg.norm(q - vec(bx, by, top + r * 1.5), axis=1) - r * 0.75, 0.01), 0.02)
        d = cut(d, ball(p, (0, 0.06, 0.62), (0.68, 0.48, 0.33)), 0.01)                                      # hult inni
        return np.maximum(d, 0.60 - z - 0.05 * np.abs(np.sin(x * 9))) + 0.012 * (noise(p, 20, 2) - 0.5)

    @classmethod
    def lidskin(cls, p, n, open_):
        big, fine = noise(p, 4.5, 3), noise(p + 4, 30, 3)
        c = f.mix(vec(0.04, 0.22, 0.32), vec(0.10, 0.44, 0.46), smooth(0.35, 0.7, big))
        ring = np.abs(np.sin(9 * np.hypot(p[:, 0] / 0.74, (p[:, 1] - 0.06) / 0.54) + 2.4 * big))
        c = f.mix(c, vec(0.90, 0.44, 0.12), 0.7 * smooth(0.86, 0.96, ring))
        c = f.mix(c, vec(0.92, 0.46, 0.12), smooth(0.70, 0.84, np.hypot(p[:, 0], (p[:, 1] - 0.06) * 1.3)))
        c = f.mix(c, vec(0.84, 0.80, 0.68) * (0.7 + 0.5 * fine)[:, None], smooth(0.030, 0.045, -ball(p, (0, 0.06, 0.72), (0.74, 0.54, 0.34)) * -1) * smooth(0.85, 0.95, p[:, 2]))
        c = f.mix(c, vec(0.16, 0.24, 0.10), 0.55 * smooth(0.6, 0.72, noise(p + 21, 6, 3)))
        c *= bumps(p, n, lambda k: 0.012 * noise(k, 34, 3) + 0.018 * noise(k + 2, 11, 2))[:, None]
        return c * 1.25 * (0.35 + 0.65 * open_)[:, None]

    @staticmethod
    def only(p, w):
        # Fingeren som klyper, følger bare sin egen knokkel. Øynene følger hodet.
        thumb = Crab.fingers(p) < 0.012
        for name in w: w[name] = np.where(thumb, 1.0 * (name == ('Finger.L' if name.endswith('.L') else 'Finger.R')) * ((p[:, 0] > 0) == name.endswith('.L')), w[name] * (0 if name.startswith('Finger') else 1))
        eyes = smooth(0.78, 0.86, p[:, 2]) * (np.abs(p[:, 0]) < 0.3) * (p[:, 1] < -0.3)
        w['Hode'] = w['Hode'] + eyes * 1e7

    @classmethod
    def extra(cls, rig):
        low, high, step, triangles, size = cls.armour
        points, faces = f.surface(cls.lid, low, high, step)
        lid = f.make_mesh('Panser', points, faces, triangles)
        lid.data.materials.append(f.material('Skall', image=f.picture('Skall', f.paint(lid, size, cls.lid, cls.lidskin)), rough=0.35))
        f.bind(lid, rig, {'Rygg': np.ones(len(lid.data.vertices), np.float32)})
        t = Pieces()
        for m, n in PAIR:                                                                                  # tennene i klørne
            for i in range(4):
                a = np.array(cls.thumb[1]) + (np.array(cls.thumb[2]) - np.array(cls.thumb[1])) * i / 4.2
                t.cone([side(m, *(a + (0.02, 0, 0.01))), side(m, *(a + (0.095, -0.02, 0.03)))], (0.028, 0.003), [IVORY, TIP], f'Finger.{n}')
        t.mesh('Tenner', rig)
        e = Pieces()
        for m in (1, -1): e.eye(side(m, 0.160, -0.488, 1.062), (0.040, 0.036, 0.040), (1, 1, 1), 'Hode')
        e.mesh('Glød', rig, cls.glow)

    @classmethod
    def pose(cls, move=lambda i, m: (0, 0), l=None, r=None, flytt=(0, 0, 0), nip=6, turn=0, point=None, **more):
        """l og r er hvor håndleddene er. nip er hvor åpne klørne er, turn hvor mye hele den er vridd, og point hvor klørne peker."""
        spun = lambda v: (v[0] * cos(turn) - v[1] * sin(turn), v[0] * sin(turn) + v[1] * cos(turn), v[2])
        out = {'flytt': flytt, 'ledd': [], 'pek': [], 'Rot': (0, 0, turn * 180 / pi), **more}
        for (m, n), hand in zip(PAIR, (l or cls.claw[2], r or cls.claw[2])):
            out[f'Finger.{n}'] = (0, 0, m * nip)
            out['ledd'].append((f'Overarm.{n}', f'Underarm.{n}', spun(side(m, *hand)), spun(side(m, 0.8, 0.5, 0.5)), None))
            out['pek'].append((f'Hånd.{n}', spun(side(m, *(point or (hand[0] - 0.30, hand[1] - 0.58, hand[2]))))))
            for i, leg in enumerate(cls.legs):
                y, z = move(i, m)
                out['ledd'].append((f'Bein1_{i}.{n}', f'Bein2_{i}.{n}', spun(side(m, leg[2][0], leg[2][1] + y, leg[2][2] + z)), spun(side(m, 0.4, 0, 1)), None))
        return out

    @classmethod
    def clips(cls, rig):
        P = cls.pose
        rest = (0.80, -0.88, 0.62)
        action(rig, 'Stå', {64 * i / 8: P(l=(0.80, -0.88, 0.62 + 0.05 * sin(2 * pi * i / 8)), r=(0.80, -0.88, 0.62 - 0.05 * sin(2 * pi * i / 8)), flytt=(0, 0, -0.02 + 0.015 * cos(2 * pi * i / 8)), nip=10 + 8 * sin(4 * pi * i / 8), Hode=(4 * sin(2 * pi * i / 8), 0, 6 * sin(2 * pi * i / 8))) for i in range(9)})
        for name, length, reach, lift in (('Gå', 20, 0.16, 0.12), ('Løp', 11, 0.26, 0.18)):
            action(rig, name, {length * i / 16: P(lambda k, m, i=i: foot(i / 16 + (0.5 if (k % 2 == 0) == (m > 0) else 0), reach, lift, 0.5), (0.84, -0.80, 0.74), (0.84, -0.80, 0.74), (0.03 * sin(2 * pi * i / 16), 0, -0.02 + 0.02 * cos(4 * pi * i / 16)), 14) for i in range(17)})
        # Løfter den høyre kloa ut til siden, og klyper tvers over. Treffer i bilde 26.
        action(rig, 'Angrep', {0: P(l=rest, r=rest), 12: P(l=rest, r=(1.10, -0.30, 1.05), nip=26, point=(1.15, -0.95, 1.15), Bryst=(0, 0, -16)), 21: P(l=rest, r=(1.12, -0.20, 1.10), nip=34, point=(1.35, -0.80, 1.20), Bryst=(0, 0, -22)),
                               26: P(l=rest, r=(0.42, -1.05, 0.80), nip=2, point=(-0.10, -1.55, 0.78), flytt=(0, -0.14, -0.04), Bryst=(0, 0, 18)), 32: P(l=rest, r=(0.30, -1.02, 0.78), nip=0, point=(-0.25, -1.45, 0.76), flytt=(0, -0.12, -0.04), Bryst=(0, 0, 24)), 48: P(l=rest, r=rest)})
        # Begge klørne høyt over seg, og rett ned i bakken. Treffer i bilde 30.
        up = dict(l=(0.62, -0.40, 1.38), r=(0.62, -0.40, 1.38), point=(0.55, -0.60, 2.0))
        action(rig, 'Smell', {0: P(l=rest, r=rest), 14: P(**up, nip=24, flytt=(0, 0.06, 0.06), Hofte=(-12, 0, 0)), 26: P(**up, nip=32, flytt=(0, 0.10, 0.12), Hofte=(-20, 0, 0)),
                              30: P(l=(0.50, -1.02, 0.30), r=(0.50, -1.02, 0.30), point=(0.35, -1.55, 0.02), nip=0, flytt=(0, -0.10, -0.16), Hofte=(14, 0, 0)), 40: P(l=(0.50, -1.02, 0.30), r=(0.50, -1.02, 0.30), point=(0.35, -1.55, 0.02), nip=0, flytt=(0, -0.10, -0.15), Hofte=(13, 0, 0)), 58: P(l=rest, r=rest)})
        # Klapper med klørne og blåser bobler. Slipper i bilde 24.
        wide = dict(l=(1.10, -0.55, 0.85), r=(1.10, -0.55, 0.85), point=(1.35, -1.05, 1.0))
        action(rig, 'Sprut', {0: P(l=rest, r=rest), 8: P(**wide, nip=30, flytt=(0, 0.04, -0.08)), 13: P(**wide, nip=2, flytt=(0, 0.05, -0.12)), 18: P(**wide, nip=32, flytt=(0, 0.08, -0.16), Hofte=(-10, 0, 0)), 24: P(**wide, nip=4, flytt=(0, -0.08, 0.02), Hofte=(10, 0, 0), Kjeve=(-26, 0, 0)), 34: P(**wide, nip=20, flytt=(0, -0.05, 0), Hofte=(6, 0, 0), Kjeve=(-20, 0, 0)), 50: P(l=rest, r=rest)})
        # Snur siden til og løper sidelengs. Setter av i bilde 36.
        side_on = lambda k, i=0, reach=0, low=0: P(lambda leg, m: foot(i / 4 + (0.5 if (leg % 2 == 0) == (m > 0) else 0), reach, reach * 0.6, 0.5) if reach else (0, 0), (0.95, -0.62, 0.95), (0.95, -0.62, 0.95), (0, 0, low), 26, k * 1.25, (1.25, -1.0, 1.25))
        action(rig, 'Stang', {0: side_on(0), 10: side_on(0.6, low=-0.06), 18: side_on(1, low=-0.12), 26: side_on(1, low=-0.18), 36: side_on(1, low=-0.20), 37: side_on(1, 1, 0.22, -0.08), 38: side_on(1, 2, 0.22, -0.08), 39: side_on(1, 3, 0.22, -0.08), 40: side_on(1, 4, 0.22, -0.08)})


# --- Flaggermusa ---

class Bat:
    low, high, step, triangles, size = (-2.14, -0.52, 0.16), (2.14, 0.46, 2.16), 0.0145, 13000, 2048
    thick = {'Hofte': 0.14, 'Rygg': 0.17, 'Bryst': 0.20, 'Hals': 0.12, 'Hode': 0.15, 'Kjeve': 0.05, 'Overarm': 0.05, 'Underarm': 0.04, 'Hånd': 0.025, 'Finger1': 0.02, 'Finger2': 0.02, 'Lår': 0.06, 'Legg': 0.045, 'Fot': 0.04}
    power = 4
    glow = (0.95, 1.0, 0.25)
    trunk = ('Hofte', 'Rygg', 'Bryst', 'Hals', 'Hode')
    BACK = 0.13
    shoulder, elbow, wrist, tips, ankle = (0.15, 1.30), (0.70, 1.72), (1.22, 1.58), [(2.02, 1.50), (1.90, 0.86), (1.30, 0.52)], (0.20, 0.60)
    leg = [(0.10, 0.06, 0.74), (0.17, -0.08, 0.56), (0.17, 0.04, 0.38), (0.17, -0.10, 0.30)]
    bones = [('Rot', (0, 0, 0), (0, 0, 0.2), None), ('Hofte', (0, 0.06, 0.72), (0, 0.06, 0.90), 'Rot'), ('Rygg', (0, 0.06, 0.90), (0, 0.04, 1.08), 'Hofte'), ('Bryst', (0, 0.04, 1.08), (0, 0.0, 1.32), 'Rygg'), ('Hals', (0, 0.0, 1.32), (0, -0.06, 1.44), 'Bryst'),
             ('Hode', (0, -0.06, 1.44), (0, -0.12, 1.62), 'Hals'), ('Kjeve', (0, -0.14, 1.42), (0, -0.32, 1.37), 'Hode'), ('Munn', (0, -0.30, 1.42), (0, -0.40, 1.42), 'Hode')]
    for m, n in PAIR:
        w3 = lambda q, m=m, b=BACK: (m * q[0], b, q[1])
        bones += [(f'Overarm.{n}', w3(shoulder), w3(elbow), 'Bryst'), (f'Underarm.{n}', w3(elbow), w3(wrist), f'Overarm.{n}'), (f'Hånd.{n}', w3(wrist), w3(tips[0]), f'Underarm.{n}'),
                  (f'Finger1.{n}', w3(wrist), w3(tips[1]), f'Underarm.{n}'), (f'Finger2.{n}', w3(wrist), w3(tips[2]), f'Underarm.{n}'),
                  (f'Lår.{n}', side(m, *leg[0]), side(m, *leg[1]), 'Hofte'), (f'Legg.{n}', side(m, *leg[1]), side(m, *leg[2]), f'Lår.{n}'), (f'Fot.{n}', side(m, *leg[2]), side(m, *leg[3]), f'Legg.{n}')]

    @staticmethod
    def mirror(p): return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)

    @classmethod
    def ribs(cls, q):
        """Armen og fingrene som vingen er spent ut mellom."""
        at = lambda v: (v[0], cls.BACK, v[1])
        d = tube(q, [at(cls.shoulder), at(cls.elbow), at(cls.wrist)], (0.075, 0.050, 0.038))
        for t in cls.tips:
            mid = ((cls.wrist[0] + t[0]) / 2 + 0.05, (cls.wrist[1] + t[1]) / 2 + 0.05)
            d = np.minimum(d, tube(q, [at(cls.wrist), at(mid), at(t)], (0.034, 0.022, 0.009)))
        return join(d, tube(q, [(cls.wrist[0], cls.BACK, cls.wrist[1]), (cls.wrist[0] - 0.02, cls.BACK - 0.03, cls.wrist[1] + 0.17)], (0.035, 0.004)), 0.02)    # kloa på vingen

    @classmethod
    def sail(cls, q):
        """Huden i vingen: en tynn flate innenfor omrisset, med buer i bakkanten."""
        line = np.array([cls.shoulder, cls.elbow, cls.wrist, *cls.tips, cls.ankle, (0.05, 0.75), (0.05, 1.2)], np.float32)
        x = q[:, [0, 2]]
        far, sign = np.full(len(q), 9, np.float32), np.ones(len(q), np.float32)
        for a, b in zip(line, np.roll(line, -1, 0)):
            e, w = b - a, x - a
            t = np.clip(w @ e / (e @ e), 0, 1)
            far = np.minimum(far, np.linalg.norm(w - t[:, None] * e, axis=1))
            c = np.stack([x[:, 1] >= a[1], x[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]])
            sign = np.where(c.all(0) | (~c).all(0), -sign, sign)
        flat = far * sign
        for a, b, deep in ((cls.tips[0], cls.tips[1], 0.62), (cls.tips[1], cls.tips[2], 0.62), (cls.tips[2], cls.ankle, 0.95)):
            a, b = np.array(a), np.array(b)
            out = np.array([b[1] - a[1], a[0] - b[0]]) * -1
            out = out / np.linalg.norm(out)
            mid = (a + b) / 2
            if (mid + out * 0.1 - np.array([0.9, 1.2])) @ out < 0: out = -out
            r = np.hypot(np.linalg.norm(b - a) / 2, deep * 0.62)
            flat = np.maximum(flat, r - np.linalg.norm(x - (mid + out * deep * 0.62), axis=1))
        fold = 0.020 * np.sin(q[:, 0] * 11 + q[:, 2] * 6)
        return np.maximum(np.abs(q[:, 1] - cls.BACK - fold) - 0.0125, flat)

    @staticmethod
    def skull(p):
        q = Bat.mirror(p)
        d = ball(p, (0, -0.08, 1.55), (0.175, 0.175, 0.165))
        d = join(d, ball(p, (0, -0.24, 1.49), (0.105, 0.12, 0.075)), 0.06)
        d = join(d, tube(p, [(0, -0.33, 1.52), (0, -0.33, 1.62)], (0.045, 0.012)), 0.02)            # bladet på nesa
        d = join(d, tube(q, [(0.03, -0.24, 1.605), (0.15, -0.17, 1.665)], (0.030, 0.028)), 0.03)     # sinte bryn
        ear = tube(q, [(0.11, -0.03, 1.64), (0.20, -0.01, 1.84), (0.27, 0.02, 2.10)], (0.085, 0.105, 0.006))
        ear = cut(ear, tube(q, [(0.11, -0.10, 1.68), (0.20, -0.095, 1.84), (0.255, -0.05, 2.02)], (0.045, 0.078, 0.01)), 0.02)
        d = join(d, ear, 0.03)
        d = cut(d, np.linalg.norm(q - vec(0.085, -0.225, 1.575), axis=1) - 0.036, 0.015)
        return cut(d, ball(p, (0, -0.29, 1.405), (0.085, 0.13, 0.038)), 0.015)

    @classmethod
    def jaw(cls, p): return tube(p, [(0, -0.13, 1.405), (0, -0.30, 1.365)], (0.075, 0.050))

    @classmethod
    def fur(cls, p):
        q = cls.mirror(p)
        d = join(ball(p, (0, 0.04, 1.14), (0.235, 0.19, 0.24)), ball(p, (0, 0.06, 0.84), (0.155, 0.135, 0.20)), 0.10)
        d = join(d, ball(p, (0, -0.02, 1.36), (0.225, 0.20, 0.13)), 0.07)                              # kragen
        d = join(d, tube(q, cls.leg, (0.085, 0.058, 0.036, 0.030)), 0.04)
        for x in (-0.05, 0.0, 0.05): d = join(d, tube(q, [(0.17, 0.02, 0.36), (0.17 + x, -0.14, 0.25)], (0.026, 0.004)), 0.015)   # klør
        d = join(d, tube(q, [(0.17, 0.05, 0.37), (0.17, 0.14, 0.27)], (0.026, 0.004)), 0.015)
        tuft = np.abs(np.sin(11 * p[:, 2] + 5 * (noise(p, 4, 2) - 0.5)) * np.sin(np.arctan2(p[:, 0], -p[:, 1]) * 8 + 3 * noise(p + 4, 4, 2)))
        return d - 0.040 * smooth(0.95, 1.2, p[:, 2]) * tuft

    @classmethod
    def shape(cls, p):
        q = cls.mirror(p)
        d = join(cls.fur(p), cls.skull(p), 0.03)
        d = join(d, cls.ribs(q), 0.03)
        return np.minimum(np.minimum(d, cls.sail(q)), cls.jaw(p))

    @classmethod
    def skin(cls, p, n, open_):
        x, y, z = p.T
        q = cls.mirror(p)
        hair = noise(p, (50, 50, 13), 3)
        c = f.mix(vec(0.17, 0.09, 0.22), vec(0.36, 0.22, 0.40), smooth(0.35, 0.72, hair))
        c = f.mix(c, vec(0.78, 0.60, 0.52), 0.8 * smooth(0.17, 0.05, np.abs(x)) * smooth(-0.02, -0.12, y) * smooth(0.75, 0.9, z) * smooth(1.38, 1.24, z) * smooth(0.3, 0.6, hair))   # lys mage
        head = np.minimum(cls.skull(p), cls.jaw(p)) < cls.fur(p)
        c = np.where(head[:, None], f.mix(vec(0.42, 0.22, 0.30), vec(0.24, 0.12, 0.24), smooth(0.35, 0.7, noise(p, 12, 3))), c)
        c = f.mix(c, vec(0.86, 0.42, 0.42), 0.8 * smooth(1.66, 1.76, z) * smooth(0.0, 0.5, -n[:, 1]) * (np.abs(x) > 0.08))   # rosa inni ørene
        c = f.mix(c, vec(0.05, 0.02, 0.04), smooth(0.05, 0.03, np.linalg.norm(q - vec(0.085, -0.235, 1.575), axis=1)))
        c = f.mix(c, vec(0.35, 0.05, 0.08), smooth(0.02, 0.0, ball(p, (0, -0.29, 1.405), (0.085, 0.13, 0.038))) * head)
        wing = np.minimum(cls.sail(q), cls.ribs(q)) < np.minimum(cls.fur(p), cls.skull(p))
        # Vingene er mørkerøde med årer, og gløder svakt oransje ut mot kanten som om lyset skinner gjennom.
        out = smooth(0.4, 1.9, np.hypot(q[:, 0], (z - 1.4) * 0.8))
        s_ = f.mix(vec(0.36, 0.06, 0.10), vec(0.80, 0.26, 0.10), out)
        vein = smooth(0.055, 0.012, np.abs(noise(p + 6, (5, 5, 7), 3) - 0.5))
        s_ = f.mix(s_, vec(0.20, 0.02, 0.08), 0.75 * vein)
        s_ = f.mix(s_, vec(0.15, 0.07, 0.17) * (0.8 + 0.5 * hair)[:, None], smooth(0.012, 0.0, cls.ribs(q)))
        c = np.where(wing[:, None], s_ * (0.8 + 0.35 * noise(p, 20, 2))[:, None], c)
        c = np.where((z < 0.33)[:, None], vec(0.14, 0.11, 0.12), c)
        c *= bumps(p, n, lambda k: 0.010 * noise(k, (50, 50, 16), 3))[:, None]
        return c * 1.35 * np.where(wing, 0.8 + 0.2 * open_, 0.35 + 0.65 * open_)[:, None]

    @staticmethod
    def only(p, w):
        jaw = Bat.jaw(p) < Bat.skull(p) - 0.004
        for name in w: w[name] = np.where(jaw & (p[:, 1] < -0.18), 1.0 * (name == 'Kjeve'), w[name] * (0 if name == 'Kjeve' else 1))
        head = p[:, 2] > 1.48
        mid = np.abs(p[:, 0]) < 0.34
        for name in w:
            if name not in ('Hode', 'Hals', 'Kjeve'): w[name] = np.where(head & mid & (p[:, 1] < 0.09), 0, w[name])

    @classmethod
    def extra(cls, rig):
        t = Pieces()
        for m in (1, -1):
            t.cone([side(m, 0.050, -0.320, 1.445), side(m, 0.050, -0.340, 1.385), side(m, 0.044, -0.335, 1.325)], (0.020, 0.014, 0.002), [IVORY, IVORY, TIP], 'Hode')
            t.cone([side(m, 0.020, -0.345, 1.445), side(m, 0.020, -0.350, 1.405)], (0.010, 0.002), [IVORY, TIP], 'Hode')
            t.cone([side(m, 0.036, -0.315, 1.390), side(m, 0.036, -0.325, 1.440)], (0.013, 0.002), [IVORY, TIP], 'Kjeve')
        t.mesh('Tenner', rig)
        e = Pieces()
        for m in (1, -1): e.eye(side(m, 0.084, -0.226, 1.574), (0.030, 0.022, 0.026), (1, 1, 1), 'Hode')
        e.mesh('Glød', rig, cls.glow)

    @staticmethod
    def pose(flap=0, sweep=0, fold=0, flytt=(0, 0, 0), legs=0, **more):
        """flap er vingene opp, sweep er vingene fram, og fold er hvor mye de er trukket inn, alt i grader."""
        out = {'flytt': flytt, **more}
        for m, n in PAIR:
            out[f'Overarm.{n}'] = (0, -m * (flap - 0.35 * fold), -m * sweep)
            out[f'Underarm.{n}'] = (0, -m * (0.45 * flap - 1.1 * fold), -m * sweep * 0.5)
            out[f'Hånd.{n}'] = (0, -m * (0.4 * flap + 1.2 * fold) * -1, -m * sweep * 0.4)
            out[f'Finger1.{n}'] = (0, m * 0.75 * fold, -m * sweep * 0.3)
            out[f'Finger2.{n}'] = (0, m * 0.35 * fold, -m * sweep * 0.2)
            out[f'Lår.{n}'], out[f'Legg.{n}'] = (legs, 0, 0), (-legs * 0.6, 0, 0)
        return out

    @classmethod
    def clips(cls, rig):
        P = cls.pose
        beat = lambda i, n, much, k=0: much * cos(2 * pi * i / n + k)
        # Den er alltid i lufta. Kroppen synker når vingene går opp.
        action(rig, 'Stå', {22 * i / 12: P(6 + beat(i, 12, 30), 10 + beat(i, 12, 16, 1.2), 6, (0, 0, 0.06 - beat(i, 12, 0.07, 0.5)), -8 + beat(i, 12, 6), Hode=(beat(i, 12, 3), 0, 0)) for i in range(13)})
        action(rig, 'Gå', {20 * i / 12: P(6 + beat(i, 12, 32), 12 + beat(i, 12, 18, 1.2), 6, (0, 0, 0.06 - beat(i, 12, 0.08, 0.5)), 14, Hofte=(12, 0, 0), Hode=(-10, 0, 0)) for i in range(13)})
        action(rig, 'Løp', {13 * i / 12: P(4 + beat(i, 12, 38), 8 + beat(i, 12, 20, 1.2), 10, (0, 0, 0.08 - beat(i, 12, 0.09, 0.5)), 34, Hofte=(30, 0, 0), Hode=(-26, 0, 0)) for i in range(13)})
        # Bena fram, og ned med klørne. Treffer i bilde 26.
        action(rig, 'Angrep', {0: P(10, 10, 6), 8: P(-24, 16, 6, (0, 0.06, 0.16)), 14: P(34, 0, 0, (0, 0.10, 0.26), -30, Hofte=(-14, 0, 0)), 21: P(42, -8, 0, (0, 0.14, 0.32), -50, Hofte=(-24, 0, 0), Kjeve=(24, 0, 0)),
                               26: P(-10, 30, 4, (0, -0.26, 0.02), -95, Hofte=(-16, 0, 0), Kjeve=(30, 0, 0)), 32: P(-20, 34, 8, (0, -0.22, 0), -80, Hofte=(-10, 0, 0)), 40: P(24, 12, 6, (0, 0, 0.06), -20), 48: P(10, 10, 6)})
        # Suger inn luft med vingene bakover, og skriker. Slipper i bilde 24.
        action(rig, 'Sprut', {0: P(10, 10, 6), 7: P(-20, 10, 6, (0, 0.02, 0.05)), 14: P(26, -18, 0, (0, 0.08, 0.10), -10, Hals=(-14, 0, 0), Hode=(-16, 0, 0)), 21: P(34, -26, 0, (0, 0.12, 0.12), -16, Hals=(-20, 0, 0), Hode=(-20, 0, 0), Kjeve=(10, 0, 0)),
                              24: P(6, 34, 0, (0, -0.10, 0.04), 10, Hals=(12, 0, 0), Hode=(10, 0, 0), Kjeve=(40, 0, 0)), 34: P(-6, 36, 0, (0, -0.10, 0.02), 10, Hals=(12, 0, 0), Hode=(10, 0, 0), Kjeve=(42, 0, 0)), 42: P(26, 12, 6), 50: P(10, 10, 6)})
        # Legger seg fram med vingene trukket inn, og stuper. Setter av i bilde 36.
        dive = dict(Hofte=(66, 0, 0), Hals=(-16, 0, 0), Hode=(-44, 0, 0))
        action(rig, 'Stang', {0: P(10, 10, 6), 8: P(-24, 10, 6, (0, 0.05, 0.12)), 15: P(30, 0, 4, (0, 0.10, 0.30), 10, Hofte=(10, 0, 0)), 22: P(-20, 10, 6, (0, 0.14, 0.42), 20, Hofte=(20, 0, 0)), 29: P(34, -6, 4, (0, 0.16, 0.50), 30, Hofte=(34, 0, 0), Hode=(-24, 0, 0)),
                              36: P(26, -20, 26, (0, 0.10, 0.36), 60, Hofte=(60, 0, 0), Hode=(-44, 0, 0)), 38: P(16, -26, 34, (0, 0, 0.22), 66, **dive, Kjeve=(30, 0, 0)), 40: P(14, -28, 34, (0, 0, 0.20), 66, **dive, Kjeve=(30, 0, 0))})
        # Slår seg opp fra bakken. Er borte i bilde 18.
        action(rig, 'Hopp', {0: P(10, 10, 6), 7: P(40, 0, 0, (0, 0, -0.10), -30), 12: P(-44, 14, 4, (0, 0, 0.10), 10), 18: P(44, 0, 0, (0, 0, 0.14), 14), 23: P(-44, 14, 4, (0, 0, 0.16), 14), 30: P(44, 0, 0, (0, 0, 0.10), 10), 36: P(10, 10, 6)})


BODY = {'golem': Golem, 'edderkopp': Spider, 'bukk': Ram, 'orm': Worm, 'krabbe': Crab, 'flaggermus': Bat}[WHICH]


def main():
    s.clean()
    # Ryggen og hodet peker rett opp i skjelettet, også på dem som ligger framover. Da dreier spillet dem riktig vei.
    trunk = ('Hofte', 'Rygg', 'Midt', 'Bryst', 'Hals', 'Hode', 'Bak')
    bones = [(n, a, (a[0], a[1], a[2] + 0.15), up) if n in trunk else (n, a, b, up) for n, a, b, up in BODY.bones]
    rig = s.rig_of(bones + [(n, BODY.blade(a)[0], BODY.blade(a)[2], 'Hode') for n, a in getattr(BODY, 'blades', ())])
    points, faces = f.surface(BODY.shape, BODY.low, BODY.high, BODY.step)
    print(len(faces), 'flater')
    body = f.make_mesh('Kropp', points, faces, BODY.triangles)
    body.data.materials.append(f.material('Hud', image=f.picture('Hud', f.paint(body, BODY.size, BODY.shape, BODY.skin)), rough=0.6))
    f.bind(body, rig, weights(f.points_of(body.data), BODY.bones, BODY.thick, BODY.power, getattr(BODY, 'only', None)))
    BODY.extra(rig)
    BODY.clips(rig)
    s.note(f'Dette er bossen «{WHICH}». Laget av lag_bosser.py. Ikke gi nytt navn til knokler eller bevegelser. Den skal se mot -Y.')
    s.save(OUT)


if __name__ == '__main__':
    main()
