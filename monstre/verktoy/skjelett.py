"""Felles bevegelser for figurene.

Figuren står i (0, 0, 0) og ser mot -Y i Blender. Alle mål er i meter.
Navnene på knoklene og bevegelsene brukes av spillet, så de må ikke endres.
"""
from math import cos, pi, radians, sin

import bpy
from mathutils import Quaternion, Vector

FPS = 24
SIDES = (('L', 1), ('R', -1))  # L er figurens egen venstre side (+X)


def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS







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
