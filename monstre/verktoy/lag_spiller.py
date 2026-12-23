"""Bygger den blå spilleren til Martin etter tegningene hans, forside og bakside.

Tall for form og plassering er målt på tegningen, der figuren er 1,3 meter høy.
Kjør: python lag_spiller.py <spiller.blend>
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
rng = np.random.default_rng(4)

EYES = 1.19  # øyehøyden. Spillet trenger den for å sette kroppen riktig under brillene.
LIMBS = {}
THICK = {}
for side, m in (('L', 1), ('R', -1)):
    LIMBS['Arm', side] = [(m * 0.150, 0, 0.955), (m * 0.235, 0.01, 0.745), (m * 0.315, -0.01, 0.535)]
    LIMBS['Bein', side] = [(m * 0.078, 0, 0.50), (m * 0.105, -0.015, 0.27), (m * 0.12, 0.01, 0.055)]
    THICK['Arm', side] = (0.047, 0.040, 0.029)
    THICK['Bein', side] = (0.066, 0.048, 0.036)
TAIL = [(0, 0.13, 0.55), (0.07, 0.27, 0.50), (0.16, 0.33, 0.66), (0.20, 0.36, 0.82), (0.28, 0.38, 0.97)]
NAMES = {'Arm': ('Overarm', 'Underarm', 'Hånd'), 'Bein': ('Lår', 'Legg', 'Fot')}


def ends(p, kind, side):
    """Hender og føtter med få, tykke fingre, som på tegningen."""
    m = 1 if side == 'L' else -1
    x, y, z = LIMBS[kind, side][2]
    if kind == 'Arm':
        d = ball(p, (x + m * 0.012, y, z - 0.03), (0.026, 0.036, 0.042))
        for dx, dy in ((0.028, -0.026), (0.034, 0.0), (0.028, 0.026)):
            d = join(d, tube(p, [(x + m * 0.012, y + dy, z - 0.045), (x + m * dx, y + dy * 1.25, z - 0.105)], (0.014, 0.0105)), 0.008)
        return join(d, tube(p, [(x, y - 0.02, z - 0.02), (x - m * 0.004, y - 0.055, z - 0.055)], (0.013, 0.010)), 0.010)
    d = ball(p, (x, y - 0.045, 0.034), (0.040, 0.085, 0.034))
    for dx in (-0.026, 0.0, 0.026):
        d = join(d, tube(p, [(x + dx * 0.8, y - 0.09, 0.024), (x + dx * 1.3, y - 0.145, 0.018)], (0.017, 0.014)), 0.010)
    return d


def limb(p, kind, side):
    return join(tube(p, LIMBS[kind, side], THICK[kind, side]), ends(p, kind, side), 0.025)


def trunk(p):
    q = p.copy()
    q[:, 1] *= 1.22  # litt flatere enn den er bred
    body = tube(q, [(0, 0, 0.625), (0, 0, 0.88)], (0.166, 0.148))
    return join(body, tube(p, [(0, 0, 0.95), (0, 0, 1.03)], (0.075, 0.07)), 0.05)


def tail(p):
    return tube(p, TAIL, (0.036, 0.040, 0.038, 0.034, 0.016))


def body_shape(p):
    d = join(trunk(p), tail(p), 0.03)
    for (kind, side) in LIMBS:
        d = join(d, limb(p, kind, side), 0.035)
    return d + 0.006 * (noise(p, 45, 2) - 0.5)


def ear(p, m):
    q = p - vec(m * 0.185, 0.015, 1.165)
    d = ball(q, (0, 0, 0), (0.074, 0.030, 0.100))
    return f.cut(d, ball(q, (m * 0.004, -0.032, 0), (0.055, 0.028, 0.077)), 0.012)


def head_shape(p):
    d = ball(p, (0, 0, 1.155), (0.150, 0.135, 0.142))
    for m in (-1, 1):
        d = join(d, ear(p, m), 0.02)
    d = join(d, ball(p, (0, -0.118, 1.105), (0.050, 0.030, 0.030)), 0.03)  # liten snute
    mouth = np.minimum(*(np.abs(np.hypot(p[:, 0] - m * 0.013, p[:, 2] - 1.108) - 0.013) + 9 * (p[:, 2] > 1.108) for m in (-1, 1)))
    d = d + 0.005 * smooth(0.005, 0.001, mouth) * (p[:, 1] < -0.1)
    return d + 0.005 * (noise(p, 50, 2) - 0.5)


def fur(p, dark, light, way=(70, 70, 9)):
    hair = noise(p, way, 3)
    fine = noise(p + 5, (190, 190, 24), 2)
    return f.mix(vec(*dark), vec(*light), smooth(0.25, 0.75, 0.6 * hair + 0.4 * fine))


def panel(p):
    """Den grå magen, med blå kant rundt."""
    q = np.stack([np.abs(p[:, 0]) - 0.075, np.abs(p[:, 2] - 0.735) - 0.165], 1)
    d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.032
    d = d + 0.012 * (noise(p, 60, 2) - 0.5)
    return smooth(0.004, -0.006, d) * (p[:, 1] < -0.03)


BLUE = ((0.10, 0.36, 0.68), (0.38, 0.70, 0.98))
GREY = ((0.42, 0.42, 0.43), (0.70, 0.70, 0.69))


def body_colour(p, n, open_):
    c = fur(p, *BLUE)
    c = f.mix(c, fur(p, *GREY), panel(p) * (trunk(p) < 0.02))
    return c * (open_ ** 0.6 * (0.86 + 0.14 * n[:, 2]))[:, None]


def head_colour(p, n, open_):
    c = fur(p, *BLUE)
    grey = fur(p, *GREY)
    face = np.hypot(p[:, 0] / 0.118, (p[:, 2] - 1.150) / 0.112) + 0.10 * (noise(p, 60, 2) - 0.5)
    c = f.mix(c, grey, smooth(1.03, 0.95, face) * (p[:, 1] < -0.03))
    for m in (-1, 1):
        inner = np.hypot((p[:, 0] - m * 0.189) / 0.055, (p[:, 2] - 1.165) / 0.077)
        c = f.mix(c, grey * 0.9, smooth(1.0, 0.85, inner) * (p[:, 1] < 0.012))
        nose = np.hypot((p[:, 0] - m * 0.011) / 0.005, (p[:, 2] - 1.122) / 0.004)
        c = f.mix(c, vec(0.08, 0.07, 0.07), 0.8 * smooth(1.2, 0.8, nose) * (p[:, 1] < -0.1))
        line = np.abs(np.hypot(p[:, 0] - m * 0.013, p[:, 2] - 1.108) - 0.013) + 9 * (p[:, 2] > 1.108)
        c = f.mix(c, vec(0.10, 0.09, 0.09), 0.8 * smooth(0.0045, 0.0015, line) * (p[:, 1] < -0.1))
    return c * (open_ ** 0.6 * (0.86 + 0.14 * n[:, 2]))[:, None]


def body_weights(p):
    x = p[:, 0]
    out = {}
    base = np.minimum(trunk(p), 9)
    used = np.zeros(len(p), np.float32)
    near = {key: limb(p, *key) for key in LIMBS}
    for (kind, side), line in LIMBS.items():
        others = np.min([base, tail(p), *(d for key, d in near.items() if key != (kind, side))], axis=0)
        w = smooth(-0.03, 0.03, others - near[kind, side]) * ((x > 0) == (side == 'L'))
        t = f.along(p, line)
        lower = smooth(0.78, 1.22, t)
        last = smooth(1.86, 2.0, t)
        a, b, c = NAMES[kind]
        out[f'{a}.{side}'] = w * (1 - lower)
        out[f'{b}.{side}'] = w * lower * (1 - last)
        out[f'{c}.{side}'] = w * last
        used += w
    w = smooth(-0.03, 0.03, base - tail(p)) * (1 - np.clip(used, 0, 1))
    t = f.along(p, TAIL)
    for i in range(4):
        up = smooth(i - 0.25, i + 0.25, t) if i else 1
        down = 1 - smooth(i + 0.75, i + 1.25, t) if i < 3 else 1
        out[f'Hale{i + 1}'] = w * up * down
    rest = 1 - np.clip(used + w, 0, 1)
    z = p[:, 2]
    neck = smooth(0.96, 1.02, z)
    chest = smooth(0.74, 0.86, z)
    back = smooth(0.60, 0.70, z)
    out['Nakke'] = rest * neck
    out['Bryst'] = rest * chest * (1 - neck)
    out['Rygg'] = rest * back * (1 - chest)
    out['Hofte'] = rest * (1 - back)
    return out


def hair(body, shape, count, keep, longest):
    """Små hårstrå som stikker ut av pelsen, så kanten ikke ser glatt ut. Hvert strå er én trekant."""
    mesh = body.data
    mesh.calc_loop_triangles()
    p = f.points_of(mesh)
    tris = np.array([t.vertices[:] for t in mesh.loop_triangles])
    loops = np.array([t.loops[:] for t in mesh.loop_triangles])
    uv = np.array([d.uv[:] for d in mesh.uv_layers.active.data], np.float32)
    a, b, c = p[tris[:, 0]], p[tris[:, 1]], p[tris[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = rng.choice(len(tris), count, p=area / area.sum())
    w = rng.dirichlet((1, 1, 1), count).astype(np.float32)
    root = np.einsum('ij,ijk->ik', w, p[tris[pick]])
    spot = np.einsum('ij,ijk->ik', w, uv[loops[pick]])
    ok = keep(root)
    root, spot = root[ok], spot[ok]
    n = f.normals_of(shape, root)
    down = vec(0, 0, -1) - n * (n @ vec(0, 0, -1))[:, None]
    lean = n * 0.55 + down * 0.9 + 0.35 * rng.normal(size=n.shape)
    lean /= np.linalg.norm(lean, axis=1, keepdims=True)
    side = np.cross(lean, n)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    size = longest * rng.uniform(0.5, 1, (len(root), 1))
    root = root - n * 0.003
    points = np.stack([root - side * 0.0022, root + side * 0.0022, root + lean * size], 1).reshape(-1, 3).astype(np.float32)
    faces = np.arange(len(points)).reshape(-1, 3)
    return points, faces, np.repeat(spot, 3, 0), np.repeat(root, 3, 0).astype(np.float32), np.repeat(n, 3, 0)


def furry(name, shape, colour, low, high, step, triangles, size, hairs, keep):
    points, faces = f.surface(shape, low, high, step)
    body = f.make_mesh(name, points, faces, triangles)
    image = f.picture(f'Pels {name}', f.paint(body, size, shape, colour))
    look = f.material(f'Pels {name}', image=image, rough=0.9)
    body.data.materials.append(look)
    points, faces, spots, roots, normals = hair(body, shape, hairs, keep, 0.018)
    mesh = bpy.data.meshes.new('Hår')
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    mesh.uv_layers.new(name=body.data.uv_layers.active.name).data.foreach_set('uv', spots.ravel())
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(normals.tolist())  # stråene får samme lys som pelsen under
    thin = f.material(f'Hår {name}', image=image, rough=0.9, two_sided=True)
    mesh.materials.append(thin)
    extra = bpy.data.objects.new(f'{name} hår', mesh)
    bpy.context.scene.collection.objects.link(extra)
    return body, extra, roots


def eyes():
    """Store blanke øyne med to lysflekker, som på tegningen."""
    points, faces, spots = [], [], []

    def disc(cx, cz, rx, rz, out, colour):
        first = len(points)
        points.append((cx, out - 0.012, cz))
        for i in range(24):
            a = i / 24 * 2 * pi
            points.append((cx + cos(a) * rx, out, cz + sin(a) * rz))
        faces.extend((first, first + 1 + i, first + 1 + (i + 1) % 24) for i in range(24))
        spots.extend([colour] * 25)

    for m in (-1, 1):
        x = m * 0.052
        disc(x, 1.183, 0.037, 0.043, -0.119, (0.72, 0.72, 0.72))
        disc(x - 0.002, 1.182, 0.029, 0.036, -0.124, (0.02, 0.02, 0.025))
        disc(x + 0.008, 1.194, 0.012, 0.015, -0.131, (0.97, 0.97, 0.97))
        disc(x + 0.004, 1.163, 0.006, 0.006, -0.131, (0.80, 0.80, 0.80))
    return np.array(points), np.array(faces), np.array(spots)


def skeleton():
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, head, tail_, parent=None):
        b = data.edit_bones.new(name)
        b.head, b.tail = Vector(head), Vector(tail_)
        b.parent = data.edit_bones[parent] if parent else None

    bone('Rot', (0, 0, 0), (0, 0, 0.1))
    bone('Hofte', (0, 0, 0.52), (0, 0, 0.64), 'Rot')
    bone('Rygg', (0, 0, 0.64), (0, 0, 0.80), 'Hofte')
    bone('Bryst', (0, 0, 0.80), (0, 0, 0.98), 'Rygg')
    bone('Nakke', (0, 0, 0.98), (0, 0, 1.03), 'Bryst')
    bone('Hode', (0, 0, 1.03), (0, 0, 1.30), 'Nakke')
    bone('Øyne', (0, -0.12, EYES), (0, -0.2, EYES), 'Hode')
    for i, (a, b) in enumerate(zip(TAIL, TAIL[1:])):
        bone(f'Hale{i + 1}', a, b, f'Hale{i}' if i else 'Hofte')
    for (kind, side), (a, b, c) in LIMBS.items():
        m = 1 if side == 'L' else -1
        n1, n2, n3 = NAMES[kind]
        bone(f'{n1}.{side}', a, b, 'Bryst' if kind == 'Arm' else 'Hofte')
        bone(f'{n2}.{side}', b, c, f'{n1}.{side}')
        bone(f'{n3}.{side}', c, (c[0] + m * 0.03, c[1], c[2] - 0.1) if kind == 'Arm' else (c[0], c[1] - 0.13, 0.03), f'{n2}.{side}')
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def with_tail(keys, length, much):
    """Halen svinger litt etter kroppen."""
    for frame, pose in keys.items():
        w = 2 * pi * frame / length
        for i in range(4):
            pose[f'Hale{i + 1}'] = (much * 0.3 * sin(2 * w - i * 0.7), 0, much * sin(w - i * 0.7))
    return keys


HELP = """Slik endrer dere spilleren

Bevegelsene heter Stå, Gå og Løp. Klikk på skjelettet, åpne fanen Animation og velg
bevegelse i Action Editor. Mellomrom spiller av. I VR følger armene kontrollerne.

Bøy knoklene: klikk på skjelettet, trykk Ctrl+Tab, trykk R for å vri, og I for å lagre stillingen.
Farger: pelsen er bilder som heter Pels. Mal rett på figuren i fanen Texture Paint, og lagre bildet også.
Form: klikk på kroppen og bruk fanen Sculpting.

Hodet er en egen del, og spillet skjuler det for deg selv. Ellers ville du sett innsiden av det.
Ikke gi nytt navn til knokler, bevegelser eller delene som heter Hodet. Figuren skal stå midt på gulvet og se mot -Y.
"""


def main():
    s.clean()
    rig = skeleton()
    rig.show_in_front = False

    body, strands, roots = furry('Kropp', body_shape, body_colour, (-0.46, -0.22, -0.02), (0.46, 0.46, 1.06), 0.0075, 8000, 1024, 2600,
                                 lambda p: (panel(p) < 0.5) & (p[:, 2] > 0.09) & ~((np.abs(p[:, 0]) > 0.29) & (p[:, 2] < 0.53)))
    f.bind(body, rig, body_weights(f.points_of(body.data)))
    f.bind(strands, rig, body_weights(roots))

    def outside_face(p):
        return (np.hypot(p[:, 0] / 0.125, (p[:, 2] - 1.150) / 0.12) > 1) | (p[:, 1] > -0.03)

    head, strands, roots = furry('Hodet', head_shape, head_colour, (-0.28, -0.20, 0.98), (0.28, 0.18, 1.34), 0.006, 4500, 1024, 1100, outside_face)
    points, faces, colours = eyes()
    look = f.make_mesh('Hodet øyne', points, faces)
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = colours
    look.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT').data.foreach_set('color_srgb', rgba.ravel())
    m = f.material('Øye', rough=0.1, two_sided=True)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    look.data.materials.append(m)
    for part in (head, strands, look):
        f.bind(part, rig, {'Hode': np.ones(len(part.data.vertices))})

    s.action(rig, 'Stå', with_tail(s.idle(72), 72, 9))
    s.action(rig, 'Gå', with_tail(s.stride(24, 34, 45, 24, 15, 0, 0.02, 1), 24, 10))
    s.action(rig, 'Løp', with_tail(s.stride(15, 46, 80, 40, 70, 6, 0.03, 1), 15, 14))
    lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA'))
    lamp.location = (0.9, -1.6, 1.9)
    lamp.rotation_euler = (Vector((0, 0, 0.7)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy = 45
    bpy.context.scene.collection.objects.link(lamp)
    bpy.context.scene.frame_end = 72
    s.note(HELP)
    s.save(OUT)


main()
