"""Felles verktøy for figurene: skjelett, enkel kropp og bevegelser.

Figuren står i (0, 0, 0) og ser mot -Y i Blender. Alle mål er i meter.
Navnene på knoklene og bevegelsene brukes av spillet, så de må ikke endres.
"""
from math import cos, pi, radians, sin

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

FPS = 24
SIDES = (('L', 1), ('R', -1))  # L er figurens egen venstre side (+X)


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def skeleton(height):
    """Lager et menneskelig skjelett. Målene følger høyden."""
    k = height / 1.8
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, head, tail, parent=None):
        b = data.edit_bones.new(name)
        b.head = Vector(head) * k
        b.tail = Vector(tail) * k
        b.parent = data.edit_bones[parent] if parent else None

    bone('Rot', (0, 0, 0), (0, 0, 0.2))
    bone('Hofte', (0, 0, 0.95), (0, 0, 1.08), 'Rot')
    bone('Rygg', (0, 0, 1.08), (0, 0, 1.25), 'Hofte')
    bone('Bryst', (0, 0, 1.25), (0, 0, 1.48), 'Rygg')
    bone('Nakke', (0, 0, 1.48), (0, 0, 1.57), 'Bryst')
    bone('Hode', (0, 0, 1.57), (0, 0, 1.8), 'Nakke')
    for s, m in SIDES:
        bone(f'Overarm.{s}', (m * 0.2, 0, 1.44), (m * 0.25, 0, 1.15), 'Bryst')
        bone(f'Underarm.{s}', (m * 0.25, 0, 1.15), (m * 0.29, 0, 0.89), f'Overarm.{s}')
        bone(f'Hånd.{s}', (m * 0.29, 0, 0.89), (m * 0.3, 0, 0.72), f'Underarm.{s}')
        bone(f'Lår.{s}', (m * 0.1, 0, 0.93), (m * 0.105, 0, 0.5), 'Hofte')
        bone(f'Legg.{s}', (m * 0.105, 0, 0.5), (m * 0.105, 0, 0.09), f'Lår.{s}')
        bone(f'Fot.{s}', (m * 0.105, 0, 0.09), (m * 0.105, -0.17, 0.03), f'Legg.{s}')
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.show_in_front = True
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def material(name, colour):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*colour, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*colour, 1)
    shader.inputs['Roughness'].default_value = 0.8
    return m


# Tykkelsen på dukkens deler: (bredde ved starten, bredde ved enden, dybde i forhold til bredde)
PARTS = {
    'Hofte': (0.15, 0.13, 0.7), 'Rygg': (0.12, 0.13, 0.7), 'Bryst': (0.14, 0.17, 0.62),
    'Nakke': (0.05, 0.05, 1), 'Hode': (0.075, 0.09, 1.1),
    'Overarm': (0.05, 0.04, 1), 'Underarm': (0.042, 0.032, 1), 'Hånd': (0.036, 0.028, 0.6),
    'Lår': (0.08, 0.058, 1), 'Legg': (0.056, 0.038, 1), 'Fot': (0.045, 0.04, 0.8),
}


def puppet(rig, name, bones, look, joint, k):
    """En dukke av avrundede deler. Hver del følger én knokkel."""
    bm = bmesh.new()
    weights = bm.verts.layers.deform.verify()
    mesh = bpy.data.meshes.new(name)
    body = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(body)
    for bone in bones:
        group = body.vertex_groups.new(name=bone).index
        b = rig.data.bones[bone]
        start, end, depth = PARTS[bone.split('.')[0]]
        length = b.length
        across = Vector((1, 0, 0))
        along = (b.tail_local - b.head_local).normalized()
        across = (across - along * across.dot(along)).normalized()
        turn = Matrix((across, across.cross(along) * -1, along)).transposed()
        rings = []
        rows = [(-0.9, 0), (-0.6, 0), (0, 0), (0, 0.5), (0, 1), (0.6, 1), (0.9, 1)]
        for bulge, t in rows:
            r = (start + (end - start) * t) * k * (1 - bulge * bulge) ** 0.5
            z = length * t + bulge * (start if bulge < 0 else end) * k * 0.6
            ring = []
            for i in range(12):
                a = i / 12 * 2 * pi
                v = bm.verts.new(b.head_local + turn @ Vector((cos(a) * r, sin(a) * r * depth, z)))
                v[weights][group] = 1
                ring.append(v)
            rings.append(ring)
        faces = [bm.faces.new(rings[0]), bm.faces.new(rings[-1])]
        for a, c in zip(rings, rings[1:]):
            for i in range(12):
                faces.append(bm.faces.new((a[i], a[(i + 1) % 12], c[(i + 1) % 12], c[i])))
        for f in faces:
            f.smooth = True
            f.material_index = 1 if bone.split('.')[0] in ('Hånd', 'Fot', 'Nakke') else 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(look)
    mesh.materials.append(joint)
    follow(body, rig)
    return body


def follow(body, rig):
    body.parent = rig
    body.modifiers.new('Skjelett', 'ARMATURE').object = rig


def sign(rig, text, bone, place, size, look):
    """Et skilt på figuren, så ingen tror den er ferdig."""
    curve = bpy.data.curves.new(text, 'FONT')
    curve.body = text
    curve.size = size
    curve.align_x = 'CENTER'
    curve.resolution_u = 2
    temp = bpy.data.objects.new('tekst', curve)
    bpy.context.scene.collection.objects.link(temp)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(temp)
    bpy.data.objects.remove(temp)
    mesh.transform(Matrix.Translation(place) @ Matrix.Rotation(pi / 2, 4, 'X'))
    mesh.materials.clear()
    mesh.materials.append(look)
    body = bpy.data.objects.new('Skilt', mesh)
    bpy.context.scene.collection.objects.link(body)
    body.vertex_groups.new(name=bone).add(range(len(mesh.vertices)), 1, 'REPLACE')
    follow(body, rig)


def action(rig, name, keys):
    """Lager en bevegelse. keys er {bilde: {knokkel: (x, y, z) i grader}}.

    Aksene er figurens egne: x bøyer fram og tilbake, y til siden, z vrir.
    Pluss x bøyer ryggen fram og leggen bak. Minus x løfter armer og lår fram.
    'flytt' flytter hoften i meter.
    """
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for frame, pose in keys.items():
        for b in rig.pose.bones:
            rest = b.bone.matrix_local.to_quaternion()
            x, y, z = (radians(v) for v in pose.get(b.name, (0, 0, 0)))
            turn = Quaternion((0, 0, 1), z) @ Quaternion((0, 1, 0), y) @ Quaternion((1, 0, 0), x)
            b.rotation_quaternion = rest.inverted() @ turn @ rest
            b.keyframe_insert('rotation_quaternion', frame=frame)
        hip = rig.pose.bones['Hofte']
        hip.location = hip.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get('flytt', (0, 0, 0)))
        hip.keyframe_insert('location', frame=frame)
    return act


def stride(length, swing, knee, arm, elbow, lean, bounce, k):
    """Gange og løp. length er antall bilder for to steg."""
    keys = {}
    for i in range(9):
        t = i / 8 * 2 * pi
        pose = {'Rygg': (lean, 0, 0), 'Hode': (-lean * 0.6, 0, 0), 'Bryst': (0, 0, 6 * sin(t)),
                'flytt': (0, 0, -bounce * k * (0.5 + 0.5 * cos(2 * t + pi)))}
        for s, m in SIDES:
            leg = m * sin(t)
            lift = max(0, m * cos(t))
            pose[f'Lår.{s}'] = (-swing * leg - knee * 0.3 * lift, 0, 0)
            pose[f'Legg.{s}'] = (6 + knee * lift, 0, 0)
            pose[f'Fot.{s}'] = (swing * leg * 0.5, 0, 0)
            pose[f'Overarm.{s}'] = (arm * leg, 0, 0)
            pose[f'Underarm.{s}'] = (-elbow, 0, 0)
        keys[length * i / 8] = pose
    return keys


def idle(length):
    keys = {}
    for i in range(5):
        s = sin(i / 4 * 2 * pi)
        keys[length * i / 4] = {'Bryst': (1.5 * s, 0, 0), 'Hode': (-1.5 * s, 0, 3 * s),
                                    'Underarm.L': (-8, 0, 0), 'Underarm.R': (-8, 0, 0)}
    return keys


def note(text):
    bpy.data.texts.new('LES MEG').write(text)


def save(path):
    scene = bpy.context.scene
    scene.frame_start = 0
    scene.frame_current = 0
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
