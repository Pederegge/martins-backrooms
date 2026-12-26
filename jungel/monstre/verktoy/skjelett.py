"""Felles bevegelser for figurene.

Figuren står i (0, 0, 0) og ser mot -Y i Blender. Alle mål er i meter.
Navnene på knoklene og bevegelsene brukes av spillet, så de må ikke endres.
"""
from math import radians

import bpy
from mathutils import Matrix, Quaternion, Vector

FPS = 24
SIDES = (('L', 1), ('R', -1))  # L er figurens egen venstre side (+X)


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def rig_of(bones):
    """Lager skjelettet. bones er (navn, start, slutt, forelder)."""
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
        hip = rig.pose.bones.get('Hofte')
        if hip:
            hip.location = hip.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get('flytt', (0, 0, 0)))
        for side, _ in SIDES:
            if f'hånd.{side}' in pose:
                hand = place_hand(rig, side, pose[f'hånd.{side}'])
                if pose.get('flat', True):
                    # Hånden ligger flatt på gulvet uansett hvordan armen står.
                    bpy.context.view_layer.update()
                    head = hand.matrix.to_translation()
                    hand.matrix = Matrix.LocRotScale(head, hand.bone.matrix_local.to_quaternion(), None)
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        if hip:
            hip.keyframe_insert('location', frame=frame)


def note(text):
    bpy.data.texts.new('LES MEG').write(text)


def save(path):
    scene = bpy.context.scene
    scene.frame_start = 0
    scene.frame_current = 0
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
