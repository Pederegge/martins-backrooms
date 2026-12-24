"""Angrepene i arenaen, ett for hvert slag, og spydet til krigeren.

Bevegelsene ligger i egne filer, så figurene Martin og Peder endrer på, slipper å bygges på nytt.
Alle bruker samme skjelett som figurene. Bildene der varselet er over og der slaget treffer, står i monstre/angrep.js.
Kjør: python lag_angrep.py <angrep.blend> [sag]
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1])
SAW = len(sys.argv) > 2 and sys.argv[2] == 'sag'
sys.argv = sys.argv[:2]
import form as f
import skjelett as s

if SAW:
    import lag_monster2 as body
else:
    import lag_monster as body

REST = {'L': (0.62, -0.30, 0.09), 'R': (-0.58, -0.30, 0.09)}


def pose(lean=22, yaw=0, chest=8, head=-26, jaw=0, left=None, right=None, move=(0, 0, 0.03), roll=0, look=0, turn=None):
    """lean er hvor mye den lener seg fram, yaw hvor mye overkroppen er vridd, og left og right er hvor hendene er.

    En hånd som ikke er oppgitt, står på gulvet. turn vrir høyre hånd, og dermed spydet, i grader."""
    out = {'Hofte': (lean, roll * 0.5, yaw * 0.35), 'Rygg': (chest * 0.4, roll * 0.3, yaw * 0.3), 'Bryst': (chest * 0.6, roll * 0.2, yaw * 0.35), 'Kjeve': (jaw, 0, 0), 'flytt': move,
           'hånd.L': left or REST['L'], 'hånd.R': right or REST['R'], 'løftet': {'L': left is not None, 'R': right is not None}, 'snu': turn}
    if SAW:
        out['Hals0'], out['Hals1'] = (head * 0.55, 0, -yaw * 0.3), (head * 0.45, 0, -yaw * 0.2)
        out['Hode'] = (0, look, 0)
    else:
        out['Hode'] = (head, look, -yaw * 0.85)
    return out


def action(rig, name, frames):
    """Som i skjelett.py, men hver hånd kan være løftet for seg, og den høyre kan vris."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for frame, p in frames.items():
        for b in rig.pose.bones:
            s.turn_bone(b, *p.get(b.name, (0, 0, 0)))
            b.location = (0, 0, 0)
        hip = rig.pose.bones['Hofte']
        hip.location = hip.bone.matrix_local.to_quaternion().inverted() @ Vector(p['flytt'])
        for side, _ in s.SIDES:
            hand = s.place_hand(rig, side, p[f'hånd.{side}'])
            turn = p['snu'] if side == 'R' else None
            if not p['løftet'][side] or turn is not None:
                bpy.context.view_layer.update()
                rest = hand.bone.matrix_local.to_quaternion()
                if turn is not None:
                    rest = Euler([a * pi / 180 for a in turn]).to_quaternion() @ rest
                hand.matrix = Matrix.LocRotScale(hand.matrix.to_translation(), rest, None)
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        hip.keyframe_insert('location', frame=frame)


def grip():
    """Reiser seg med armene ut, og kaster seg rundt deg."""
    wide = dict(left=(0.88, -0.10, 1.50), right=(-0.86, -0.10, 1.56), move=(0, 0.14, 0.16))
    return {0: pose(), 11: pose(-8, chest=-10, head=8, jaw=14, **wide), 24: pose(-12, chest=-12, head=10, jaw=24, look=8, **wide),
            28: pose(34, chest=14, head=-34, jaw=30, left=(0.20, -1.02, 1.08), right=(-0.20, -1.02, 1.12), move=(0, -0.16, 0.12)),
            35: pose(36, chest=14, head=-34, jaw=-20, left=(0.06, -0.92, 0.98), right=(-0.06, -0.92, 1.02), move=(0, -0.14, 0.10)), 48: pose()}


def leap():
    """Huker seg sammen, og hopper rett på."""
    return {0: pose(), 9: pose(46, chest=10, head=-52, left=(0.50, -0.42, 0.09), right=(-0.48, -0.42, 0.09), move=(0, 0.10, -0.02)),
            22: pose(54, chest=14, head=-62, jaw=20, look=-10, left=(0.48, -0.46, 0.09), right=(-0.46, -0.46, 0.09), move=(0, 0.24, -0.06)),
            26: pose(60, chest=0, head=-60, jaw=34, left=(0.34, -1.16, 0.86), right=(-0.34, -1.16, 0.90), move=(0, -0.20, 0.16)),
            34: pose(52, chest=10, head=-54, jaw=-24, left=(0.42, -0.98, 0.14), right=(-0.42, -0.98, 0.14), move=(0, -0.12, 0.02)),
            42: pose(48, chest=12, head=-40, look=14, move=(0, 0, -0.02)), 54: pose()}


def dart():
    """Holder seg helt nede og kaster seg fra side til side, og så rett fram."""
    low = lambda m, jaw=8: pose(56, yaw=18 * m, chest=6, head=-58, jaw=jaw, roll=20 * m, look=16 * m, left=(0.60 + 0.10 * m, -0.40 - 0.22 * m, 0.09 + 0.10 * (m < 0)), right=(-0.60 + 0.10 * m, -0.40 + 0.22 * m, 0.09 + 0.10 * (m > 0)), move=(0.12 * m, 0.10, -0.05))
    return {0: pose(), 5: low(1), 12: low(-1), 19: low(1, 16), 24: pose(60, chest=10, head=-66, jaw=26, left=(0.46, -0.30, 0.09), right=(-0.46, -0.30, 0.09), move=(0, 0.26, -0.08)),
            28: pose(68, chest=0, head=-70, jaw=36, left=(0.26, -1.24, 0.50), right=(-0.26, -1.24, 0.52), move=(0, -0.24, 0.0)),
            34: pose(62, chest=6, head=-60, jaw=-24, left=(0.36, -1.04, 0.10), right=(-0.36, -1.04, 0.10), move=(0, -0.12, -0.04)), 50: pose()}


def claws():
    """To tunge slag med klørne: først fra høyre, så fra venstre."""
    return {0: pose(), 13: pose(6, yaw=-34, chest=-6, head=-4, jaw=8, right=(-0.86, 0.34, 1.62), move=(0, 0.06, 0.08)), 27: pose(2, yaw=-42, chest=-8, head=0, jaw=18, right=(-0.84, 0.42, 1.70), move=(0, 0.08, 0.08)),
            30: pose(26, yaw=2, chest=10, head=-24, jaw=22, right=(-0.34, -1.04, 1.14), move=(0, -0.10, 0.07)), 33: pose(32, yaw=36, chest=12, head=-28, jaw=10, right=(0.52, -0.78, 0.66), move=(0, -0.14, 0.05)),
            37: pose(14, yaw=40, chest=0, head=-12, jaw=16, left=(0.88, 0.30, 1.58), right=(0.10, -0.62, 0.30), move=(0, -0.06, 0.07)),
            42: pose(26, yaw=-2, chest=10, head=-24, jaw=26, left=(0.34, -1.04, 1.14), right=(-0.40, -0.44, 0.12), move=(0, -0.14, 0.06)), 45: pose(32, yaw=-36, chest=12, head=-28, jaw=8, left=(-0.52, -0.78, 0.66), move=(0, -0.16, 0.05)),
            50: pose(32, yaw=-36, chest=12, head=-28, left=(-0.50, -0.70, 0.50), move=(0, -0.14, 0.04)), 64: pose()}


def thrust():
    """Trekker spydet langt tilbake, sikter, og støter det rett fram."""
    back = lambda y, z: dict(right=(-0.52, y, z), turn=(-24, 0, 4))
    return {0: pose(turn=(0, 0, 0)), 13: pose(10, yaw=-34, chest=0, head=-10, jaw=6, move=(0, 0.10, 0.06), **back(0.44, 1.02)), 26: pose(8, yaw=-40, chest=-2, head=-8, jaw=14, move=(0, 0.16, 0.06), **back(0.54, 1.06)),
            30: pose(34, yaw=26, chest=12, head=-34, jaw=30, right=(-0.10, -1.14, 1.02), turn=(-20, 0, 0), left=(0.66, 0.10, 0.60), move=(0, -0.24, 0.05)),
            37: pose(34, yaw=24, chest=12, head=-34, jaw=20, right=(-0.10, -1.08, 0.96), turn=(-20, 0, 0), left=(0.66, 0.10, 0.50), move=(0, -0.22, 0.05)), 56: pose(turn=(0, 0, 0))}


def ram():
    """Skraper i bakken med den ene hånden og senker hornene. Så løper den."""
    scrape = lambda y, z, head: pose(38, yaw=8, chest=8, head=head, jaw=4, left=(0.55, -0.48, 0.09), right=(-0.52, y, z), move=(0, 0.06, 0.02))
    return {0: pose(), 7: scrape(-0.75, 0.24, -30), 12: scrape(-0.20, 0.09, -18), 17: scrape(-0.75, 0.24, -20), 22: scrape(-0.20, 0.09, -8),
            34: pose(60, chest=12, head=-6, jaw=0, left=(0.52, -0.50, 0.09), right=(-0.50, -0.50, 0.09), move=(0, 0.20, -0.05)), 40: pose(64, chest=10, head=0, left=(0.46, -0.98, 0.26), right=(-0.46, -0.98, 0.26), move=(0, -0.08, 0.05))}


def pound():
    """Løfter begge nevene høyt over hodet, holder dem der, og hamrer dem i bakken."""
    high = lambda z, lean: pose(lean, chest=-14, head=16, jaw=24, left=(0.30, 0.10, z), right=(-0.30, 0.10, z), move=(0, 0.16, 0.14))
    down = dict(left=(0.24, -0.92, 0.13), right=(-0.24, -0.92, 0.13))
    return {0: pose(), 18: high(1.96, -12), 34: high(2.02, -18), 36: high(2.02, -19), 40: pose(50, chest=18, head=-44, jaw=34, move=(0, -0.16, 0.02), **down), 43: pose(47, chest=16, head=-42, jaw=20, move=(0, -0.14, 0.05), **down),
            54: pose(48, chest=16, head=-44, jaw=6, move=(0, -0.14, 0.02), **down), 72: pose()}


def sweep():
    """Trekker saga langt ut til siden, og drar den i en bred bue rundt seg."""
    return {0: pose(left=(0.62, -0.32, 0.34)), 15: pose(8, yaw=48, chest=0, head=-6, jaw=10, left=(0.96, 0.44, 1.02), move=(0, 0.06, 0.05)), 30: pose(12, yaw=58, chest=2, head=-10, jaw=24, left=(0.92, 0.56, 0.96), move=(0, 0.08, 0.04)),
            33: pose(20, yaw=26, chest=8, head=-18, jaw=30, left=(0.98, -0.52, 1.00), move=(0, -0.02, 0.05)), 36: pose(24, yaw=-14, chest=10, head=-20, jaw=30, left=(0.18, -1.12, 1.00), move=(0, -0.08, 0.05)),
            39: pose(22, yaw=-52, chest=8, head=-18, jaw=16, left=(-0.66, -0.76, 1.02), move=(0, -0.06, 0.05)), 46: pose(22, yaw=-58, chest=8, head=-16, jaw=6, left=(-0.74, -0.56, 0.86), move=(0, -0.04, 0.04)), 64: pose(left=(0.62, -0.32, 0.34))}


def spear(rig):
    """Et spyd av bein: et langt lårbein til skaft, ryggvirvler surret fast med sener, og en rusten, tagget odd."""
    points, faces, colours = [], [], []
    rng = np.random.default_rng(5)
    pale, dark, sinew, rust = (0.52, 0.45, 0.33), (0.20, 0.13, 0.09), (0.30, 0.07, 0.05), (0.20, 0.12, 0.08)

    def tube(line, sides=8):
        first = len(points)
        for y, r, c in line:
            bend = 0.010 * sin(y * 5)
            for k in range(sides):
                w = 2 * pi * k / sides
                points.append((bend + r * cos(w) * (1 + 0.12 * rng.random()), y, r * sin(w) * (1 + 0.12 * rng.random())))
                shade = 0.75 + 0.5 * rng.random()
                colours.append([min(1, v * shade) for v in c])
        for i in range(len(line) - 1):
            for k in range(sides):
                a, b = first + i * sides + k, first + i * sides + (k + 1) % sides
                faces.append((a, a + sides, b + sides, b))

    tube([(0.62, 0.003, dark), (0.60, 0.022, pale), (0.55, 0.030, pale), (0.50, 0.018, pale), (0.30, 0.0145, pale), (0.10, 0.0155, sinew), (-0.10, 0.0155, sinew), (-0.40, 0.0145, pale), (-0.80, 0.0150, pale), (-1.02, 0.020, dark), (-1.10, 0.026, sinew), (-1.18, 0.016, dark)])
    for i in range(6):  # virvlene
        y = -0.52 - 0.085 * i
        tube([(y + 0.028, 0.016, dark), (y + 0.016, 0.031, pale), (y - 0.016, 0.031, pale), (y - 0.028, 0.016, dark)], 7)
    # Odden: et flatt blad med egg på begge sider og mothaker.
    edge = [(0.022, -1.10), (0.060, -1.20), (0.034, -1.24), (0.066, -1.33), (0.040, -1.37), (0.052, -1.45), (0.0, -1.72)]
    outline = edge + [(-x, y + 0.012) for x, y in reversed(edge[:-1])]
    first = len(points)
    for x, y in outline:
        points.append((0, y, x)); colours.append((0.55, 0.52, 0.48))
    for k in (-1, 1):
        points.append((k * 0.013, -1.32, 0)); colours.append(rust)
    n = len(outline)
    for i in range(n):
        a, b = first + i, first + (i + 1) % n
        faces.extend([(a, b, first + n), (b, a, first + n + 1)])
    mesh = bpy.data.meshes.new('Spyd')
    mesh.from_pydata(points, [], faces)
    mesh.validate()
    o = bpy.data.objects.new('Spyd', mesh)
    bpy.context.scene.collection.objects.link(o)
    rgba = np.ones((len(mesh.vertices), 4), np.float32)
    rgba[:, :3] = colours
    mesh.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT').data.foreach_set('color_srgb', rgba.ravel())
    m = f.material('Spyd', rough=0.6, two_sided=True)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    mesh.materials.append(m)
    # I høyre neve. I ro peker det fram og litt opp.
    wrist = Vector(body.ARMS['R'][2])
    o.matrix_world = Matrix.Translation(wrist + Vector((0.01, -0.06, 0.0))) @ Euler((-22 * pi / 180, 0, 0)).to_matrix().to_4x4()
    bpy.context.view_layer.update()
    world = o.matrix_world.copy()
    o.parent, o.parent_type, o.parent_bone = rig, 'BONE', 'Hånd.R'
    bpy.context.view_layer.update()
    o.matrix_world = world


def main():
    s.clean()
    bpy.context.view_layer.update()
    rig = body.skeleton()
    if not SAW:
        spear(rig)
    for name, make in ({'Sveip': sweep} if SAW else {'Grip': grip, 'Sprang': leap, 'Pil': dart, 'Klor': claws, 'Stikk': thrust, 'Stang': ram, 'Smell': pound}).items():
        action(rig, name, make())
    for b in rig.pose.bones:
        b.rotation_quaternion = (1, 0, 0, 0)
        b.location = (0, 0, 0)
    s.save(OUT)


main()
