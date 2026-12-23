"""Bygger monsteret til Martin etter tegningene hans, forside og bakside.

Tall for form og plassering er målt på tegningen, der figuren er 1,85 meter høy.
Kjør: python lag_monster.py <monster.blend>
"""
import os
import sys
from math import cos, pi, radians, sin

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
rng = np.random.default_rng(3)

# Armene på tegningen er tegnet ved siden av kroppen. De når akkurat ned til gulvet.
ARMS = {
    'L': [(0.30, 0, 0.93), (0.52, 0.05, 0.50), (0.60, -0.06, 0.09)],
    'R': [(-0.30, 0, 0.93), (-0.50, 0.05, 0.50), (-0.57, -0.06, 0.09)],
}
THICK = {'L': (0.095, 0.075, 0.036), 'R': (0.085, 0.062, 0.032)}
HINGE = (0, 0.06, 1.25)
MOUTH = (0, -0.38, 1.27)


def fingers(side):
    m = 1 if side == 'L' else -1
    x, y, z = ARMS[side][2]
    return [[(x, y, z), (x + m * 0.045, y - 0.09, 0.03), (x + m * 0.05, y - 0.15, 0.02)],
            [(x, y, z), (x - m * 0.005, y - 0.11, 0.03), (x - m * 0.01, y - 0.18, 0.02)],
            [(x, y, z), (x - m * 0.06, y - 0.05, 0.035), (x - m * 0.075, y - 0.10, 0.02)]]


def torso(p):
    body = ball(p, (0.02, 0.0, 0.52), (0.355, 0.27, 0.53))
    body = join(body, ball(p, (0.0, 0.0, 0.86), (0.33, 0.27, 0.30)), 0.12)
    head = ball(p, (0, 0, 1.43), (0.445, 0.40, 0.42))
    jaw = ball(p, (0, -0.045, 1.18), (0.415, 0.365, 0.25))
    return join(body, join(head, jaw, 0.10), 0.07)


def arm(p, side):
    d = tube(p, ARMS[side], THICK[side])
    x, y, z = ARMS[side][2]
    d = join(d, ball(p, (x, y - 0.03, 0.06), (0.055, 0.07, 0.035)), 0.03)
    for finger in fingers(side):
        d = join(d, tube(p, finger, (0.022, 0.02, 0.013)), 0.015)
    return d


def slant(p):
    """Underkjeven er høyere på figurens venstre side, som på tegningen."""
    return 0.17 * p[:, 0] * smooth(1.33, 1.12, p[:, 2])


def shape(p):
    d = torso(p)
    for side in ARMS:
        d = join(d, arm(p, side), 0.06)
    lowered = p - np.stack([0 * p[:, 0], 0 * p[:, 0], slant(p)], 1)
    d = cut(d, ball(lowered, (0, -0.37, 1.27), (0.375, 0.36, 0.245)), 0.03)
    for m in (-1, 1):
        q = p - vec(m * 0.2, -0.36, 1.645)
        q = q @ np.array([[cos(m * 0.2), 0, -sin(m * 0.2)], [0, 1, 0], [sin(m * 0.2), 0, cos(m * 0.2)]], np.float32)
        d = cut(d, ball(q, (0, 0, 0), (0.125, 0.15, 0.115)), 0.025)
    # Såret i siden går tvers gjennom kroppen. På baksiden av tegningen er det en hvit flekk der.
    wound = tube(p, [(0.20, -0.4, 0.27), (0.17, 0.4, 0.44)], (0.05, 0.042))
    d = cut(d, wound + 0.02 * (noise(p, 30) - 0.5), 0.05)
    # Rynker og sener som følger blyantstrekene på tegningen, og sømmen over hodet.
    d = d + 0.010 * (noise(p, (26, 26, 3.5), 2) - 0.5) + 0.010 * (noise(p, 7, 2) - 0.5)
    return d + 0.012 * np.exp(-(seam(p) / 0.010) ** 2)


def seam(p):
    return np.where(p[:, 2] > 1.3, p[:, 2] - 1.755 + 0.55 * p[:, 0] ** 2 + 0.008 * np.sin(p[:, 0] * 40), 9)


def splash(p, centre, radii, run):
    """Blod med ujevn kant som renner nedover."""
    q = (p - vec(*centre)) / vec(*radii)
    streak = noise(p, (34, 34, 2.5), 2)
    q[:, 2] = np.where(q[:, 2] < 0, q[:, 2] / (0.5 + run * streak), q[:, 2])
    return smooth(1.15, 0.55, np.linalg.norm(q, axis=1) + 0.7 * (noise(p, 24, 3) - 0.5))


def skin(p, n, open_):
    streak = noise(p, (60, 60, 5), 3)
    patch = noise(p, 5, 3)
    pore = noise(p, 160, 2)
    c = f.mix(vec(0.40, 0.39, 0.37), vec(0.66, 0.64, 0.60), 0.6 * patch + 0.55 * streak - 0.1)
    c = f.mix(c, vec(0.42, 0.40, 0.46), 0.45 * smooth(0.55, 0.8, noise(p + 3, 8, 2)))
    veins = np.abs(noise(p, (9, 9, 6), 3) - 0.5)
    c = f.mix(c, vec(0.27, 0.22, 0.30), 0.28 * smooth(0.03, 0.002, veins) * smooth(0.45, 0.7, noise(p + 9, 6, 2)))
    c *= (0.86 + 0.28 * pore)[:, None]
    # Armene er mørkere enn kroppen på tegningen, mest ytterst.
    reach = smooth(0.30, 0.62, np.abs(p[:, 0])) * smooth(1.0, 0.75, p[:, 2])
    c *= (1 - 0.5 * reach)[:, None]
    c = f.mix(c, vec(0.12, 0.07, 0.07), 0.8 * np.exp(-(seam(p) / 0.008) ** 2))
    stitch = np.exp(-(seam(p) / 0.032) ** 2) * (np.abs(((np.arctan2(p[:, 0], -p[:, 1]) * 9) % 1) - 0.5) < 0.09)
    c = f.mix(c, vec(0.10, 0.08, 0.08), 0.75 * stitch)

    # Øyehuler og munn.
    for m in (-1, 1):
        d = np.linalg.norm((p - vec(m * 0.2, -0.33, 1.645)) / vec(0.14, 0.2, 0.13), axis=1)
        c = f.mix(c, vec(0.012, 0.011, 0.013), smooth(1.12, 0.82, d + 0.12 * (streak - 0.5)) * (p[:, 1] < -0.1))
    q = p.copy()
    q[:, 2] -= slant(p)
    d = np.linalg.norm((q - vec(0, -0.37, 1.27)) / vec(0.375, 0.36, 0.245), axis=1)
    front = (p[:, 1] < 0.05).astype(np.float32)
    gum = f.mix(vec(0.30, 0.045, 0.04), vec(0.48, 0.12, 0.10), noise(p, 40, 2))
    c = f.mix(c, gum, front * smooth(1.13, 1.03, d + 0.08 * (streak - 0.5)))
    deep = front * smooth(-0.36, -0.24, p[:, 1]) * smooth(1.10, 1.02, d)
    c = f.mix(c, vec(0.06, 0.006, 0.006) + 0.09 * streak[:, None] * vec(1, 0.1, 0.1), deep)

    # Blodet der Martin har tegnet det.
    x, y, z = p.T
    blood = np.zeros(len(p), np.float32)
    ahead = smooth(0.05, -0.05, y)
    behind = 1 - ahead
    blood = np.maximum(blood, ahead * splash(p, (-0.19, -0.25, 0.97), (0.15, 0.3, 0.09), 5))
    blood = np.maximum(blood, ahead * splash(p, (0.20, -0.22, 0.36), (0.17, 0.3, 0.24), 0.9))
    blood = np.maximum(blood, behind * splash(p, (-0.27, 0.2, 1.05), (0.13, 0.3, 0.26), 1.0))
    blood = np.maximum(blood, behind * splash(p, (0.17, 0.2, 0.52), (0.21, 0.3, 0.24), 0.9))
    blood = np.maximum(blood, (x < -0.33) * splash(p, (-0.42, 0, 0.72), (0.2, 0.3, 0.24), 0.8))
    wet = noise(p, (50, 50, 8), 2)
    red = f.mix(vec(0.20, 0.008, 0.008), vec(0.52, 0.03, 0.02), wet)
    c = f.mix(c, red, 0.93 * blood)
    t = np.clip((y + 0.4) / 0.8, 0, 1)
    hole = np.hypot(x - 0.20 + 0.03 * t, z - 0.27 - 0.17 * t)
    c = f.mix(c, vec(0.10, 0.006, 0.006), smooth(0.085, 0.05, hole))

    # Merket på ryggen: en M, slik den står på tegningen.
    if (y > 0.1).any():
        points = [(-0.13, 0.50), (-0.15, 0.59), (-0.18, 0.53), (-0.21, 0.58), (-0.235, 0.47)]
        near = np.full(len(p), 9, np.float32)
        for (ax, az), (bx, bz) in zip(points, points[1:]):
            u = np.clip(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)
            near = np.minimum(near, np.hypot(x - ax - u * (bx - ax), z - az - u * (bz - az)))
        c = f.mix(c, vec(0.16, 0.03, 0.03), 0.85 * (y > 0.1) * smooth(0.010, 0.004, near + 0.004 * (pore - 0.5)))
    # Litt lys ovenfra gjør at formen synes også i jevnt lys.
    return c * (open_ ** 1.2 * (0.86 + 0.14 * n[:, 2]))[:, None]


def weights(p):
    x, y, z = p.T
    out = {}
    limbs = np.zeros(len(p), np.float32)
    body = torso(p)
    for side in ARMS:
        w = smooth(-0.05, 0.05, body - arm(p, side)) * ((x > 0) == (side == 'L'))
        t = f.along(p, ARMS[side])
        t = np.where(z < 0.07, 2, t)
        lower = smooth(0.8, 1.2, t)
        hand = smooth(1.86, 1.98, t)
        out[f'Overarm.{side}'] = w * (1 - lower)
        out[f'Underarm.{side}'] = w * lower * (1 - hand)
        out[f'Hånd.{side}'] = w * hand
        limbs += w
    rest = 1 - np.clip(limbs, 0, 1)
    head = smooth(0.93, 1.07, z)
    chest = smooth(0.55, 0.80, z) * (1 - head)
    back = smooth(0.22, 0.45, z) * (1 - smooth(0.55, 0.80, z))
    jaw = jaw_weight(p)
    out['Kjeve'] = rest * jaw
    rest = rest * (1 - jaw)
    out['Hode'] = rest * head
    out['Bryst'] = rest * chest
    out['Rygg'] = rest * back
    out['Hofte'] = rest * np.clip(1 - head - chest - back, 0, 1)
    return out


def jaw_weight(p):
    z = p[:, 2] - slant(p)
    return smooth(1.36, 1.14, z) * smooth(0.10, -0.12, p[:, 1]) * smooth(0.90, 1.02, p[:, 2])


def tooth(width, height, depth, seed):
    """En klumpete tann. Roten er i origo, og den peker nedover."""
    r = np.random.default_rng(seed)
    points, faces = [], []
    rows = 7
    around = 14
    for j in range(rows):
        t = j / (rows - 1)
        wide = (0.86 + 0.22 * sin(pi * min(1, t * 1.15))) * (1 if t < 0.9 else 0.84)
        for i in range(around):
            a = i / around * 2 * pi
            sx = np.sign(cos(a)) * abs(cos(a)) ** 0.55
            sy = np.sign(sin(a)) * abs(sin(a)) ** 0.7
            jag = 0.025 * height * r.normal() if j == rows - 1 else 0
            points.append((sx * wide * width / 2, sy * depth / 2 * (1 - 0.35 * t), -t * height + jag))
    for j in range(rows - 1):
        for i in range(around):
            a, b = j * around + i, j * around + (i + 1) % around
            faces += [(a, a + around, b), (b, a + around, b + around)]
    points.append((0, 0, 0))
    faces += [(i, (i + 1) % around, len(points) - 1) for i in range(around)]
    points.append((0, 0, -height * 1.02))
    end = len(points) - 1
    first = (rows - 1) * around
    faces += [(first + i, end, first + (i + 1) % around) for i in range(around)]
    return np.array(points, np.float32), np.array(faces)


def teeth():
    """Sju tenner oppe og seks nede, med mellomrom, som på tegningen."""
    points, faces, info = [], [], []
    count = 0
    rows = [(True, x, h) for x, h in zip((-0.325, -0.232, -0.125, 0.012, 0.122, 0.218, 0.315), (0.12, 0.105, 0.12, 0.13, 0.12, 0.115, 0.145))]
    rows += [(False, x, h) for x, h in zip((-0.255, -0.155, -0.045, 0.075, 0.19, 0.295), (0.10, 0.115, 0.13, 0.145, 0.15, 0.13))]
    for i, (upper, x, h) in enumerate(rows):
        w = 0.092 + 0.012 * rng.normal() + (0.03 if upper and abs(x) < 0.05 else 0)
        p, t = tooth(w, h, 0.06, i)
        local = p.copy()
        a = np.arcsin(np.clip(x / 0.42, -1, 1))
        lift = 0.245 * np.sqrt(max(0.02, 1 - (x / 0.40) ** 2))
        z = 1.27 + lift + 0.012 if upper else 1.27 - lift - 0.012 + 0.17 * x
        if not upper:
            p = p * vec(1, 1, -1)
            t = t[:, ::-1]
        turn = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(0.13 * rng.normal(), 3, 'Y') @ Matrix.Rotation(0.08 if upper else -0.08, 3, 'X')
        p = p @ np.array(turn, np.float32).T + vec(x, -0.375 * cos(a) + 0.03, z)
        points.append(p)
        faces.append(t + count)
        count += len(p)
        info += [(upper, h, i, *q) for q in local]
    return np.concatenate(points), np.concatenate(faces), np.array(info, np.float32)


def tooth_colour(info):
    """Gule med rødt i midten og grønnbrune kanter."""
    t = np.clip(-info[:, 5] / info[:, 1], 0, 1)
    side = np.abs(info[:, 3]) / 0.05
    spot = noise(info[:, 3:6] + info[:, 2:3], 60, 2)
    c = f.mix(vec(0.62, 0.54, 0.24), vec(0.74, 0.69, 0.42), spot)
    c = f.mix(c, vec(0.56, 0.17, 0.10), 0.65 * smooth(0.9, 0.2, side) * smooth(1.0, 0.45, np.abs(t - 0.45) * 2 + 0.5 * spot))
    c = f.mix(c, vec(0.24, 0.24, 0.08), 0.8 * smooth(0.72, 1.08, side + 0.2 * (spot - 0.5)))
    c = f.mix(c, vec(0.26, 0.05, 0.03), 0.85 * smooth(0.22, 0.02, t))
    return f.mix(c, vec(0.30, 0.27, 0.10), 0.6 * smooth(0.88, 1, t))


def eyes():
    """Små lyse pupiller langt inne i mørket, hver med en ring rundt."""
    points, faces = [], []
    for m in (-1, 1):
        centre = vec(m * 0.195, -0.245, 1.65)
        for inner, outer in ((0, 0.011), (0.020, 0.026)):
            first = len(points)
            for i in range(16):
                a = i / 16 * 2 * pi
                for r in (inner, outer):
                    points.append(centre + vec(cos(a) * r, 0, sin(a) * r))
            for i in range(16):
                a, b = first + 2 * i, first + 2 * ((i + 1) % 16)
                faces += [(a, a + 1, b + 1), (a, b + 1, b)]
    return np.array(points), np.array(faces)


# --- Skjelett og bevegelser ---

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

    bone('Rot', (0, 0, 0), (0, 0, 0.15))
    bone('Hofte', (0, 0, 0.12), (0, 0, 0.38), 'Rot')
    bone('Rygg', (0, 0, 0.38), (0, 0, 0.68), 'Hofte')
    bone('Bryst', (0, 0, 0.68), (0, 0, 1.0), 'Rygg')
    bone('Hode', (0, 0, 1.0), (0, 0, 1.85), 'Bryst')
    bone('Kjeve', HINGE, (0, -0.36, 1.06), 'Hode')
    bone('Munn', MOUTH, (0, -0.5, 1.27), 'Hode')  # hit flyttes øynene til spilleren når det biter
    for side, (a, b, c) in ARMS.items():
        bone(f'Overarm.{side}', a, b, 'Bryst')
        bone(f'Underarm.{side}', b, c, f'Overarm.{side}')
        bone(f'Hånd.{side}', c, (c[0], c[1] - 0.12, 0.03), f'Underarm.{side}')
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def turn_bone(b, x=0, y=0, z=0):
    rest = b.bone.matrix_local.to_quaternion()
    q = Quaternion((0, 0, 1), radians(z)) @ Quaternion((0, 1, 0), radians(y)) @ Quaternion((1, 0, 0), radians(x))
    b.rotation_quaternion = rest.inverted() @ q @ rest


def aim(rig, b, target):
    bpy.context.view_layer.update()
    m = b.matrix.copy()
    head = m.to_translation()
    now = (m.to_quaternion() @ Vector((0, 1, 0))).normalized()
    q = now.rotation_difference((Vector(target) - head).normalized()) @ m.to_quaternion()
    b.matrix = Matrix.LocRotScale(head, q, None)


def place_hand(rig, side, target, pull=(0, 0.6, 0.3)):
    """Bøyer albuen så hånden havner i target."""
    upper, lower, hand = (rig.pose.bones[f'{n}.{side}'] for n in ('Overarm', 'Underarm', 'Hånd'))
    bpy.context.view_layer.update()
    a = upper.matrix.to_translation()
    l1, l2 = upper.bone.length, lower.bone.length
    d = Vector(target) - a
    away = min(d.length, l1 + l2 - 0.004)
    d.normalize()
    m = 1 if side == 'L' else -1
    out = Vector((m * 0.8, *pull[1:]))
    out = (out - d * out.dot(d)).normalized()
    c = max(-1, min(1, (l1 * l1 + away * away - l2 * l2) / (2 * l1 * away)))
    aim(rig, upper, a + (d * c + out * (1 - c * c) ** 0.5))
    aim(rig, lower, a + d * away)
    return hand


def action(rig, name, frames):
    """frames er {bilde: stilling}. Pluss x på Kjeve åpner munnen. En stilling har knokler i grader, 'flytt', og 'hånd.L' og 'hånd.R' som steder."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for frame, pose in frames.items():
        for b in rig.pose.bones:
            turn_bone(b, *pose.get(b.name, (0, 0, 0)))
            b.location = (0, 0, 0)
        hip = rig.pose.bones['Hofte']
        hip.location = hip.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get('flytt', (0, 0, 0)))
        for side in ARMS:
            if f'hånd.{side}' in pose:
                hand = place_hand(rig, side, pose[f'hånd.{side}'])
                if pose.get('flat', True):
                    # Hånden ligger flatt på gulvet uansett hvordan armen står.
                    bpy.context.view_layer.update()
                    head = hand.matrix.to_translation()
                    hand.matrix = Matrix.LocRotScale(head, hand.bone.matrix_local.to_quaternion(), None)
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        hip.keyframe_insert('location', frame=frame)


def step(t, reach, lift):
    """Én hånd: halve runden står den på gulvet og går bakover, resten svinger den fram."""
    t %= 1
    if t < 0.5:
        return -reach + 4 * reach * t, 0.09
    u = (t - 0.5) * 2
    return reach * cos(pi * u), 0.09 + lift * sin(pi * u)


def walk(length, reach):
    """Går på hendene, én om gangen, og drar kroppen etter seg."""
    out = {}
    for i in range(0, 17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (9 + 2 * sin(2 * w), 7 * sin(w + 0.4), 0), 'Rygg': (4, 3 * sin(w), 6 * cos(w)), 'Bryst': (3, 0, 7 * cos(w)),
                'Hode': (-13 + 3 * sin(2 * w + 1), -9 * sin(w), -10 * cos(w)), 'Kjeve': (6 - 4 * sin(w), 0, 0),
                'flytt': (0.05 * sin(w), 0.03, 0.06 + 0.035 * sin(2 * w))}
        for side, phase in (('L', 0), ('R', 0.5)):
            y, z = step(t + phase, reach, 0.16)
            x = ARMS[side][2][0]
            pose[f'hånd.{side}'] = (x * 0.92, y - 0.12, z)
        out[length * t] = pose
    return out


def run(length, reach):
    """Kaster seg fram på begge hendene og svinger kroppen mellom armene."""
    out = {}
    for i in range(0, 17):
        t = i / 16
        w = 2 * pi * t
        lean = 24 - 15 * cos(w - 0.5)
        pose = {'Hofte': (lean, 4 * sin(w), 0), 'Rygg': (5 - 6 * sin(w), 0, 0), 'Bryst': (2, 0, 5 * cos(w)),
                'Hode': (-lean - 4 + 6 * sin(w), 6 * sin(w), -4 * cos(w)), 'Kjeve': (12 - 8 * sin(w), 0, 0),
                'flytt': (0, 0.06 - 0.10 * cos(w), 0.12 + 0.10 * sin(w - 0.6))}
        for side, phase in (('L', 0), ('R', 0.1)):
            y, z = step(t + phase, reach, 0.34)
            x = ARMS[side][2][0]
            pose[f'hånd.{side}'] = (x * 0.95, y - 0.22, z)
        out[length * t] = pose
    return out


def swim(length):
    """Ligger på skrå i vannet og tar tak med én arm om gangen. Vannflaten er 1,13 meter over rota."""
    out = {}
    for i in range(0, 17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (46 + 2 * sin(2 * w), 0, 7 * sin(w)), 'Rygg': (4, 5 * sin(w), 0), 'Bryst': (0, 8 * sin(w), 0),
                'Hode': (-46 + 2 * sin(2 * w), -9 * sin(w), -4 * sin(w)), 'Kjeve': (4 + 5 * sin(w), 0, 0), 'flat': False,
                'flytt': (0, 0.35, 0.04 + 0.025 * sin(2 * w))}
        for side, phase in (('L', 0), ('R', pi)):
            a = w + phase
            m = 1 if side == 'L' else -1
            pose[f'hånd.{side}'] = (m * (0.5 + 0.12 * cos(a)), -0.35 - 0.62 * sin(a), 0.85 + 0.5 * cos(a))
        out[length * t] = pose
    return out


def stand(length):
    out = {}
    for i in range(9):
        w = 2 * pi * i / 8
        out[length * i / 8] = {
            'Hofte': (2 * sin(w), 2 * sin(w), 0), 'Bryst': (2 * sin(w + 0.5), 0, 0), 'Hode': (-3 * sin(w), 7 * sin(w), 5 * sin(2 * w)),
            'Kjeve': (-4 - 4 * sin(w), 0, 0), 'flytt': (0, 0, 0.03 + 0.012 * sin(w)),
            'hånd.L': (0.58, -0.08, 0.09), 'hånd.R': (-0.55, -0.08, 0.09)}
    return out


def attack():
    """Reiser seg, griper rundt hodet ditt, rister deg, og biter igjen. Tennene møtes på bilde 26."""
    def grip(roll, open_, lean=8):
        return {'Hofte': (lean, roll * 0.4, 0), 'Bryst': (6, roll * 0.3, 0), 'Hode': (-4, roll, 0), 'Kjeve': (open_, 0, 0), 'flat': False,
                'flytt': (0, -0.1, 0.12), 'hånd.L': (0.34, -0.86, 1.12), 'hånd.R': (-0.34, -0.86, 1.18)}
    return {
        0: {'Hofte': (14, 0, 0), 'Hode': (-14, 0, 0), 'Kjeve': (6, 0, 0), 'hånd.L': (0.55, -0.25, 0.09), 'hånd.R': (-0.52, -0.25, 0.09), 'flytt': (0, 0, 0.05)},
        6: {'Hofte': (-10, 0, 0), 'Bryst': (-8, 0, 0), 'Hode': (6, 0, 0), 'Kjeve': (18, 0, 0), 'flytt': (0, 0.05, 0.25), 'flat': False,
            'hånd.L': (0.78, -0.35, 1.55), 'hånd.R': (-0.76, -0.35, 1.6)},
        12: grip(0, 20), 15: grip(8, 22), 18: grip(-8, 20), 21: grip(7, 23), 24: grip(0, 24, 14),
        26: grip(0, -27, 17), 36: grip(0, -27, 17),
    }


HELP = """Slik endrer dere monsteret

Bevegelsene heter Stå, Gå, Løp, Svøm og Angrep. Klikk på skjelettet, åpne fanen Animation og velg
bevegelse i Action Editor. Mellomrom spiller av.

Se angrepet med spillerens øyne: velg Angrep og trykk 0 på talltastaturet,
eller View > Cameras > Active Camera. I spillet kommer monsteret alltid rett mot øynene.

Bøy knoklene: klikk på skjelettet, trykk Ctrl+Tab, trykk R for å vri, og I for å lagre stillingen.
Farger: huden er et bilde som heter Hud. Mal rett på figuren i fanen Texture Paint, og lagre bildet også.
Form: klikk på kroppen og bruk fanen Sculpting.

Ikke gi nytt navn til knokler eller bevegelser. Figuren skal stå midt på gulvet og se mot -Y.
"""


def main():
    s.clean()
    bpy.context.view_layer.update()
    rig = skeleton()

    points, faces = f.surface(shape, (-0.8, -0.55, -0.03), (0.8, 0.5, 1.95), 0.011)
    body = f.make_mesh('Kropp', points, faces, 11000)
    image = f.paint(body, 2048, shape, skin)
    body.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.55))
    f.bind(body, rig, weights(f.points_of(body.data)))

    points, faces, info = teeth()
    mesh = f.make_mesh('Tenner', points, faces)
    colours = mesh.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT')
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = tooth_colour(info)
    colours.data.foreach_set('color_srgb', rgba.ravel())
    m = f.material('Tann', rough=0.35)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    mesh.data.materials.append(m)
    f.bind(mesh, rig, {'Hode': info[:, 0], 'Kjeve': 1 - info[:, 0]})

    points, faces = eyes()
    mesh = f.make_mesh('Pupiller', points, faces)
    mesh.data.materials.append(f.material('Pupill', (0.9, 0.86, 0.7), glow=1, two_sided=True))
    f.bind(mesh, rig, {'Hode': np.ones(len(points))})

    action(rig, 'Stå', stand(72))
    action(rig, 'Gå', walk(24, 0.30))
    action(rig, 'Løp', run(14, 0.44))
    action(rig, 'Svøm', swim(28))
    action(rig, 'Angrep', attack())

    # Kameraet er der øynene til spilleren er mens det angriper.
    data = bpy.data.cameras.new('Spillerens øyne')
    data.lens_unit = 'FOV'
    data.angle = 1.6
    data.clip_start = 0.02
    camera = bpy.data.objects.new('Spillerens øyne', data)
    camera.rotation_euler = (pi / 2, 0, 0)
    bpy.context.scene.collection.objects.link(camera)
    scene = bpy.context.scene
    scene.camera = camera
    for frame, gap in ((0, 0.8), (6, 0.75), (12, 0.45), (24, 0.32), (26, 0.12), (36, 0.12)):
        scene.frame_set(frame)
        camera.location = rig.pose.bones['Munn'].matrix.to_translation() + Vector((0, -gap, 0))
        camera.keyframe_insert('location', frame=frame)
    camera.animation_data.action.name = 'Kamera'
    lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA'))
    lamp.location = (1.2, -2.2, 2.6)
    lamp.rotation_euler = (Vector((0, 0, 1)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy = 90
    scene.collection.objects.link(lamp)
    scene.frame_end = 36
    s.note(HELP)
    s.save(OUT)


main()
