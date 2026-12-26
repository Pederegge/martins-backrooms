"""Bygger det kjempestore romvesenet: hodet med tentakler, og armen det griper med.

I spillet er det mange ganger så stort som her, og står bak veggene i mørket.
Kjør: python lag_romvesen.py <romvesen.blend> <arm.blend>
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
from form import ball, cut, join, noise, smooth, tube, vec

HEAD, ARM = (os.path.abspath(p) for p in sys.argv[1:3])
MOUTH = (0, -0.40, 0.80)
EYES = [(0.150, -0.300, 1.075, 0.066), (-0.150, -0.300, 1.075, 0.066), (0.232, -0.215, 0.965, 0.030), (-0.232, -0.215, 0.965, 0.030),
        (0.095, -0.262, 1.300, 0.026), (-0.095, -0.262, 1.300, 0.026)]


# --- Hodet ---

def tentacle(i):
    """Åtte tentakler henger rundt munnen. De ytterste er lengst."""
    side = -1 + 2 * i / 7
    long = 0.62 + 0.24 * abs(side) + 0.10 * ((i * 3) % 4) / 3
    x, y = np.sign(side) * abs(side) ** 0.6 * 0.215, -0.33 + 0.13 * abs(side) ** 1.5
    bend = 0.06 * sin(i * 2.4)
    return [(x * 0.8, y + 0.10, 0.78 + 0.08 * abs(side)), (x * 1.15, y - 0.07, 0.68 + 0.08 * abs(side)),
            (x * 1.35 + bend, y - 0.09, 0.70 - long * 0.40), (x * 1.45 - bend, y - 0.03, 0.70 - long * 0.72), (x * 1.55 - bend * 0.5, y - 0.11, 0.70 - long * 0.92)]


TENTACLES = [tentacle(i) for i in range(8)]
THICK = (0.050, 0.050, 0.038, 0.023, 0.006)


def tentacles(p):
    d = np.full(len(p), 9, np.float32)
    for t in TENTACLES:
        d = np.minimum(d, tube(p, t, THICK))
    return d


def skull(p):
    d = ball(p, (0, 0.16, 1.27), (0.335, 0.42, 0.40))
    d = join(d, ball(p, (0, 0.52, 1.12), (0.27, 0.36, 0.30)), 0.14)
    d = join(d, ball(p, (0, -0.10, 0.98), (0.265, 0.255, 0.26)), 0.10)
    for m in (-1, 1):
        # Brynene skrår ned mot midten. Det er det som gjør det sint.
        d = join(d, tube(p, [(m * 0.015, -0.320, 1.090), (m * 0.13, -0.318, 1.160), (m * 0.265, -0.165, 1.235)], (0.046, 0.054, 0.030)), 0.09)
        d = join(d, tube(p, [(m * 0.07, -0.310, 0.970), (m * 0.20, -0.245, 0.985), (m * 0.265, -0.05, 1.03)], (0.030, 0.036, 0.022)), 0.08)
        # Rygger bakover skallen.
        for k in range(3):
            d = join(d, tube(p, [(m * (0.05 + 0.09 * k), -0.24 + 0.08 * k, 1.42 + 0.05 * (2 - k)), (m * (0.09 + 0.11 * k), 0.15, 1.655 - 0.08 * k), (m * (0.07 + 0.08 * k), 0.62, 1.40 - 0.10 * k)], (0.018, 0.030, 0.014)), 0.05)
    for x, y, z, r in EYES:
        d = cut(d, ball(p, (x * 1.02, y - r * 0.9, z), (r * 1.25, r * 1.7, r * 0.86)), 0.03)
        d = join(d, ball(p, (x, y + r * 0.35, z), (r, r, r)), 0.004)
    return cut(d, ball(p, (0, -0.36, 0.80), (0.135, 0.20, 0.110)), 0.03)


def body(p):
    d = tube(p, [(0, 0.20, 0.95), (0, 0.24, 0.55), (0, 0.24, 0.20)], (0.20, 0.20, 0.30))
    d = join(d, tube(p, [(-0.80, 0.26, 0.16), (-0.35, 0.22, 0.34), (0, 0.22, 0.36), (0.35, 0.22, 0.34), (0.80, 0.26, 0.16)], (0.17, 0.17, 0.15, 0.17, 0.17)), 0.16)
    d = join(d, ball(p, (0, 0.22, -0.10), (0.52, 0.30, 0.50)), 0.20)
    for m in (-1, 1):
        for k in range(4):
            d = join(d, tube(p, [(m * 0.05, 0.02 - 0.02 * k, 0.66 - 0.12 * k), (m * (0.16 + 0.05 * k), 0.04, 0.60 - 0.14 * k), (m * (0.24 + 0.08 * k), 0.16, 0.56 - 0.15 * k)], (0.014, 0.024, 0.012)), 0.035)
    return d


def shape(p):
    d = join(skull(p), body(p), 0.10)
    d = join(d, tentacles(p), 0.035)
    wart = np.maximum(0, noise(p, 26, 2) - 0.60)
    return d - 0.05 * wart + 0.012 * (noise(p, (9, 9, 14), 3) - 0.5)


def rough(p):
    fold = np.abs(noise(p, (22, 22, 34), 3) - 0.5)
    return -0.0035 * smooth(0.09, 0, fold) + 0.0035 * noise(p, 120, 2)


def lit(p, n, height, e=0.004):
    h = height(p)
    slope = np.stack([(height(p + e * axis) - h) / e for axis in np.eye(3, dtype=np.float32)], 1)
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    bent = n - 1.4 * slope
    bent /= np.linalg.norm(bent, axis=1, keepdims=True)
    return np.clip(1 + (bent - n) @ vec(0.2, -0.45, 0.87), 0.45, 1.7)


def hide(p):
    """Våt, mørk hud med flekker, som på en blekksprut."""
    patch = noise(p, 4, 3)
    spots = noise(p + 7, 17, 3)
    c = f.mix(vec(0.10, 0.135, 0.125), vec(0.30, 0.34, 0.27), smooth(0.35, 0.68, 0.6 * patch + 0.4 * spots))
    c = f.mix(c, vec(0.25, 0.13, 0.20), 0.65 * smooth(0.52, 0.72, noise(p + 13, 6, 3)))
    c = f.mix(c, vec(0.40, 0.40, 0.28), 0.6 * smooth(0.62, 0.72, spots))
    vein = np.abs(noise(p + 2, 8, 3) - 0.5)
    return f.mix(c, vec(0.30, 0.07, 0.10), 0.5 * smooth(0.03, 0.004, vein) * smooth(0.45, 0.6, patch))


def suckers(p, points, inward, spacing, width):
    """Sugekopper i to rader langs innsiden av en tentakel."""
    t = f.along(p, points) * 4
    path = np.array(points, np.float32)
    i = np.clip(f.along(p, points).astype(int), 0, len(points) - 2)
    u = np.clip(f.along(p, points) - i, 0, 1)[:, None]
    centre = path[i] * (1 - u) + path[i + 1] * u
    away = p - centre
    away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-6)
    side = np.cross(inward, path[i + 1] - path[i])
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    a = np.abs(np.einsum('ij,ij->i', away, side))
    facing = away @ inward
    ring = np.hypot((a - 0.38) / width, ((t * spacing) % 1 - 0.5) / 0.42)
    return ring, facing > 0.1


def skin(p, n, open_):
    c = hide(p) * lit(p, n, rough)[:, None]
    for x, y, z, r in EYES:
        d = np.linalg.norm(p - vec(x, y + r * 0.35, z), axis=1) / r
        c = f.mix(c, vec(0.24, 0.05, 0.035), 0.8 * smooth(1.9, 1.15, d) * (p[:, 1] < y + r * 0.5))
        iris = np.hypot(p[:, 0] - x, p[:, 2] - z) / r
        ball_ = f.mix(vec(0.30, 0.05, 0.01), vec(0.035, 0.010, 0.01), smooth(0.35, 0.85, iris + 0.25 * (noise(p, 60, 2) - 0.5)))
        c = f.mix(c, ball_, smooth(1.12, 1.03, d) * (p[:, 1] < y + r * 0.5))
    inner = np.linalg.norm((p - vec(0, -0.34, 0.80)) / vec(0.145, 0.22, 0.120), axis=1)
    c = f.mix(c, f.mix(vec(0.20, 0.02, 0.03), vec(0.45, 0.10, 0.10), noise(p, 30, 2)), smooth(1.35, 0.95, inner))
    c = f.mix(c, vec(0.015, 0.002, 0.004), smooth(-0.40, -0.26, p[:, 1]) * smooth(1.0, 0.8, inner))
    near = tentacles(p)
    for t in TENTACLES:
        mine = (tube(p, t, THICK) < near + 1e-4) & (near < 0.02)
        if mine.any():
            ring, inside = suckers(p[mine], t, vec(0, 0.8, 0.6), 2.2, 0.26)
            q = c[mine]
            q = f.mix(q, vec(0.50, 0.36, 0.32), 0.85 * smooth(1.0, 0.8, ring) * inside)
            q = f.mix(q, vec(0.10, 0.03, 0.04), 0.9 * smooth(0.55, 0.35, ring) * inside)
            c[mine] = q
    return c * (open_ ** 1.3 * (0.78 + 0.22 * n[:, 2]))[:, None]


def teeth():
    """En krans av tenner som peker innover."""
    points, faces = [], []
    for ring, (many, radius, depth, long) in enumerate(((15, 0.118, -0.420, 0.095), (12, 0.095, -0.34, 0.075))):
        for i in range(many):
            a = (i + 0.5 * ring) / many * 2 * pi
            root = np.array((cos(a) * radius * 1.12, depth + 0.05 * abs(cos(a)), 0.80 + sin(a) * radius * 0.92))
            to = root + np.array((-cos(a) * long, -0.012, -sin(a) * long)) * (0.50 + 0.65 * ((i * 7 + 3 * ring) % 5) / 4)
            across = np.array((-sin(a), 0, cos(a))) * 0.013
            first = len(points)
            points += [root + across, root + (0, -0.014, 0), root - across, root + (0, 0.014, 0), to]
            faces += [(first + k, first + (k + 1) % 4, first + 4) for k in range(4)]
    return np.array(points), np.array(faces)


def eyes():
    """Glødende øyne med smal, loddrett pupill. Tynne ringer gjør at de ser ut til å brenne."""
    points, faces = [], []
    for x, y, z, r in EYES:
        c = vec(x, y + r * 0.35, z)
        # Den innerste ringen har et smalt hull i midten. Det er pupillen.
        for inner, outer, slit in ((0.42, 0.50, True), (0.60, 0.65, False)):
            first = len(points)
            for i in range(20):
                a = i / 20 * 2 * pi
                for q, thin in ((inner, slit), (outer, False)):
                    dx, dz = cos(a) * q * (0.22 if thin else 1), sin(a) * q
                    # Øyelokket skrår ned mot midten, så blikket blir sint.
                    dz = min(dz, 0.14 + 0.55 * dx * np.sign(x))
                    points.append(c + r * 1.05 * vec(dx, -np.sqrt(1 - dx * dx - dz * dz), dz))
            for i in range(20):
                a, b = first + 2 * i, first + 2 * ((i + 1) % 20)
                faces += [(a, a + 1, b + 1), (a, b + 1, b)]
    return np.array(points), np.array(faces)


def weights(p):
    d = join(skull(p), body(p), 0.10)
    out = {}
    near = tentacles(p)
    loose = smooth(-0.02, 0.03, d - near) * smooth(0.90, 0.80, p[:, 2]) * (p[:, 1] < 0.0)
    for i, t in enumerate(TENTACLES):
        mine = loose * (tube(p, t, THICK) < near + 1e-4)
        at = f.along(p, t)
        steps = [1 - smooth(1.6, 2.2, at), smooth(1.6, 2.2, at) * (1 - smooth(2.7, 3.2, at)), smooth(2.7, 3.2, at)]
        for k, w in enumerate(steps):
            out[f'Tentakkel{i}.{k}'] = mine * w
    rest = 1 - loose
    high = smooth(0.35, 0.78, p[:, 2])
    out['Hode'] = rest * high
    out['Bryst'] = rest * (1 - high)
    return out


def rig_of(bones):
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, head, tail, parent in bones:
        b = data.edit_bones.new(name)
        b.head, b.tail = Vector(head), Vector(tail)
        b.parent = data.edit_bones[parent] if parent else None
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def sway(length, wild, lean=0):
    """Tentaklene bukter seg hver for seg. wild er hvor mye."""
    out = {}
    for j in range(13):
        w = 2 * pi * j / 12
        pose = {'Bryst': (lean + 2 * sin(w), 0, 3 * sin(w)), 'Hode': (3 * sin(w + 1), 4 * sin(w), 4 * cos(w))}
        for i in range(8):
            for k in range(3):
                a = w + i * 1.7 - k * 0.9
                pose[f'Tentakkel{i}.{k}'] = (wild * (5 + 6 * k) * sin(a), 0, 0) if i % 2 else (wild * 3 * sin(a), wild * (4 + 6 * k) * cos(a), 0)
        out[length * j / 12] = pose
    return out


def attack():
    """Tentaklene sprer seg, og munnen kommer fram."""
    out = {}
    for frame, spread in ((0, 0), (7, 1), (20, 1.1), (26, 0.7), (36, 0.7)):
        pose = {'Hode': (-8 * spread, 0, 0), 'Bryst': (10 * spread, 0, 0)}
        for i, t in enumerate(TENTACLES):
            side = -1 + 2 * i / 7
            for k in range(3):
                pose[f'Tentakkel{i}.{k}'] = (-spread * (34 - 12 * k) * (1.1 - abs(side)), -spread * side * (46 - 14 * k), 0)
        out[frame] = pose
    return out


HELP = """Dette er det kjempestore romvesenet. I spillet er det mye større enn her.

Bevegelsene heter Stå (tentaklene bukter seg) og Angrep (tentaklene sprer seg og munnen kommer fram).
Knokkelen Munn viser hvor øynene til spilleren er når det tar deg.
Armen ligger i en egen fil, romvesen-arm.blend. Den beveges av spillet.

Ikke gi nytt navn til knokler eller bevegelser. Det skal se mot -Y.
"""


def make_head():
    s.clean()
    bones = [('Rot', (0, 0.2, -0.5), (0, 0.2, -0.3), None), ('Bryst', (0, 0.24, -0.3), (0, 0.24, 0.5), 'Rot'), ('Hode', (0, 0.22, 0.55), (0, 0.22, 1.5), 'Bryst'),
             ('Munn', MOUTH, (0, -0.55, 0.80), 'Hode')]
    for i, t in enumerate(TENTACLES):
        for k in range(3):
            bones.append((f'Tentakkel{i}.{k}', t[k + 1], t[k + 2], f'Tentakkel{i}.{k - 1}' if k else 'Hode'))
    rig = rig_of(bones)
    points, faces = f.surface(shape, (-1.05, -0.62, -0.55), (1.05, 0.95, 1.78), 0.0105)
    mesh = f.make_mesh('Kropp', points, faces, 9000)
    mesh.data.materials.append(f.material('Hud', image=f.picture('Hud', f.paint(mesh, 2048, shape, skin)), rough=0.3))
    f.bind(mesh, rig, weights(f.points_of(mesh.data)))
    points, faces = teeth()
    mesh = f.make_mesh('Tenner', points, faces)
    mesh.data.materials.append(f.material('Tann', (0.42, 0.36, 0.22), rough=0.35, two_sided=True))
    f.bind(mesh, rig, {'Hode': np.ones(len(points))})
    points, faces = eyes()
    mesh = f.make_mesh('Øyne', points, faces)
    mesh.data.materials.append(f.material('Glød', (0.95, 0.13, 0.01), glow=1, two_sided=True))
    f.bind(mesh, rig, {'Hode': np.ones(len(points))})
    s.action(rig, 'Stå', sway(96, 1))
    s.action(rig, 'Angrep', attack())
    s.note(HELP)
    s.save(HEAD)


# --- Armen ---

LONG = 8.0
JOINTS = 10
HAND = [(0, 0, 7.75), (0, 0, 8.25)]
CLAWS = [[(m * 0.10, y, 8.10), (m * 0.30, y * 1.6 - 0.05, 8.55), (m * 0.36, y * 1.6 - 0.12, 9.05), (m * 0.20, y * 1.4 - 0.25, 9.55)] for m, y in ((-1, 0.10), (-0.35, 0.16), (0.35, 0.16), (1, 0.10))]
CLAWS.append([(0.05, -0.12, 8.0), (0.08, -0.38, 8.35), (0.06, -0.50, 8.75), (0.0, -0.42, 9.15)])
STALK = [(0, 0, 0), (0, 0, 2.0), (0, 0, 4.0), (0, 0, 6.0), (0, 0, 8.0)]


def arm(p):
    z = p[:, 2]
    d = tube(p, STALK, (0.42, 0.34, 0.27, 0.20, 0.16))
    # Muskler og sener som tvinner seg rundt.
    for k in range(3):
        a = z * 1.1 + k * 2 * pi / 3
        r = 0.30 - 0.021 * z
        q = np.hypot(p[:, 0] - np.cos(a) * r * 0.72, p[:, 1] - np.sin(a) * r * 0.72) - (0.13 - 0.009 * z)
        d = join(d, np.where((z > 0) & (z < 8), q, 9), 0.10)
    d = join(d, ball(p, (0, 0, 8.05), (0.26, 0.17, 0.26)), 0.10)
    for claw in CLAWS:
        d = join(d, tube(p, claw, (0.085, 0.070, 0.055, 0.006)), 0.05)
        for knuckle in claw[1:3]:
            d = join(d, ball(p, knuckle, (0.088, 0.088, 0.088)), 0.05)
    return d + 0.035 * (noise(p, (4, 4, 5), 3) - 0.5)


def arm_skin(p, n, open_):
    c = hide(p * 0.45) * lit(p, n, lambda q: 2.2 * rough(q * 0.45), 0.009)[:, None]
    ring, inside = suckers(p, STALK, vec(0, -1, 0), 1.6, 0.30)
    on = inside * (p[:, 2] < 7.9) * (p[:, 2] > 1)
    c = f.mix(c, vec(0.50, 0.36, 0.32), 0.85 * smooth(1.0, 0.8, ring) * on)
    c = f.mix(c, vec(0.10, 0.03, 0.04), 0.9 * smooth(0.55, 0.35, ring) * on)
    for claw in CLAWS:
        t = f.along(p, claw)
        c = f.mix(c, vec(0.045, 0.040, 0.035), smooth(2.2, 2.6, t) * (tube(p, claw, (0.085, 0.070, 0.055, 0.006)) < 0.03))
    return c * (open_ ** 1.2)[:, None]


def arm_weights(p):
    z = p[:, 2]
    out = {}
    step = LONG / JOINTS
    fingers = np.array([tube(p, c, (0.085, 0.070, 0.055, 0.006)) for c in CLAWS])
    which = fingers.argmin(0)
    loose = smooth(8.12, 8.42, z) + smooth(8.12, 8.42, z * 0 + 8.3) * (which == 4) * (p[:, 1] < -0.24) * (z > 7.8)
    loose = np.clip(loose, 0, 1)
    for i in range(JOINTS):
        low = 1 if i == 0 else smooth(i * step - 0.22, i * step + 0.22, z)
        high = 0 if i == JOINTS - 1 else smooth((i + 1) * step - 0.22, (i + 1) * step + 0.22, z)
        out[f'Ledd{i}'] = (low - high) * (1 - loose) * np.ones(len(p))
    for k, claw in enumerate(CLAWS):
        t = f.along(p, claw)
        far = smooth(1.0, 1.5, t)
        out[f'Klo{k}.0'] = loose * (which == k) * (1 - far)
        out[f'Klo{k}.1'] = loose * (which == k) * far
    return out


def make_arm():
    s.clean()
    step = LONG / JOINTS
    bones = [(f'Ledd{i}', (0, 0, i * step), (0, 0, (i + 1) * step), f'Ledd{i - 1}' if i else None) for i in range(JOINTS)]
    for k, claw in enumerate(CLAWS):
        bones += [(f'Klo{k}.0', claw[0], claw[1], f'Ledd{JOINTS - 1}'), (f'Klo{k}.1', claw[1], claw[3], f'Klo{k}.0')]
    rig = rig_of(bones)
    points, faces = f.surface(arm, (-0.62, -0.72, -0.5), (0.62, 0.55, 9.7), 0.028)
    mesh = f.make_mesh('Arm', points, faces, 4200)
    mesh.data.materials.append(f.material('Hud', image=f.picture('Armhud', f.paint(mesh, 1024, arm, arm_skin)), rough=0.3))
    f.bind(mesh, rig, arm_weights(f.points_of(mesh.data)))
    s.note(HELP)
    s.save(ARM)


make_head()
make_arm()
