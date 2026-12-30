"""Bygger stolen til Produsenten: en høy, svingbar skinnstol med loddrette puter og ben av stål.

Ryggen er så høy og bred at man bakfra bare ser armen som ligger på lenet. Passer til bevegelsen Sitt.
Kjør: python lag_produsentstol.py <produsentstol.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec


def box(p, c, half, r):
    q = np.abs(p - vec(*c)) - (vec(*half) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def bent(p):
    """Ryggen krummer seg rundt den som sitter, og heller litt bakover."""
    z = p[:, 2]
    return np.stack([p[:, 0], p[:, 1] + 0.55 * p[:, 0] ** 2 - 0.13 * (z - 0.6) + 0.10 * smooth(1.55, 2.2, z), z], 1)


def ribs(p):
    """Loddrette puter i ryggen, både foran og bak."""
    wave = np.abs(np.sin(p[:, 0] * pi / 0.105))
    return 0.013 * wave ** 0.45


def back(p):
    q = bent(p)
    wide = 0.450 - 0.05 * smooth(1.6, 2.25, q[:, 2]) - 0.03 * smooth(1.0, 0.55, q[:, 2])
    r = q * vec(1, 1, 1)
    r[:, 0] = q[:, 0] * 0.450 / wide
    inner = smooth(0.435, 0.375, np.abs(q[:, 0])) * smooth(2.20, 2.12, q[:, 2]) * smooth(0.64, 0.68, q[:, 2])
    return box(r, (0, 0.345, 1.41), (0.450, 0.075, 0.86), 0.07) - ribs(q) * inner


def shape(p):
    d = back(p)
    d = join(d, box(p, (0, 0.02, 0.475), (0.375, 0.36, 0.085), 0.065) - 0.006 * np.abs(np.sin(p[:, 0] * pi / 0.105)) ** 0.5 * (p[:, 2] > 0.5), 0.03)
    q = p.copy()
    q[:, 0] = np.abs(p[:, 0])
    d = np.minimum(d, box(q, (0.505, -0.205, 0.875), (0.074, 0.555, 0.040), 0.038))
    return d


def steel(p):
    q = p.copy()
    q[:, 0] = np.abs(p[:, 0])
    d = join(tube(p, [(0, 0.04, 0.42), (0, 0.04, 0.06)], (0.050, 0.036)), np.maximum(ball(p, (0, 0.04, 0.0), (0.36, 0.36, 0.055)), -p[:, 2]), 0.05)
    d = np.minimum(d, box(q, (0.505, -0.42, 0.63), (0.026, 0.012, 0.235), 0.010))
    d = np.minimum(d, box(q, (0.505, -0.09, 0.405), (0.026, 0.340, 0.012), 0.010))
    d = np.minimum(d, box(q, (0.42, 0.0, 0.405), (0.10, 0.030, 0.012), 0.010))
    return np.minimum(d, box(q, (0.505, 0.24, 0.63), (0.026, 0.012, 0.235), 0.010))


def leather(p, n, open_):
    c = np.tile(vec(0.150, 0.042, 0.036), (len(p), 1)) * (0.75 + 0.5 * noise(p, (9, 9, 5), 3))[:, None]
    q = bent(p)
    groove = smooth(0.35, 0.05, np.abs(np.sin(q[:, 0] * pi / 0.105))) * smooth(0.435, 0.375, np.abs(q[:, 0])) * (p[:, 2] > 0.56)
    c = c * (1 - 0.6 * groove)[:, None]
    worn = smooth(0.62, 0.76, noise(p + 3, 14, 3)) * smooth(-0.1, 0.6, n[:, 2])
    c = f.mix(c, vec(0.28, 0.12, 0.09), 0.45 * worn)
    grain = 0.90 + 0.20 * noise(p, 150, 2)
    seam = smooth(0.0045, 0.002, np.abs(np.abs(q[:, 0]) - 0.418)) * (p[:, 2] > 0.6)
    c = f.mix(c, vec(0.50, 0.36, 0.18), 0.35 * seam * (np.sin(p[:, 2] * 420) > -0.3))
    return np.clip(c * grain[:, None], 0, 1) * (0.3 + 0.7 * open_)[:, None]


def brushed(p, n, open_):
    return np.tile(vec(0.20, 0.195, 0.19), (len(p), 1)) * (0.80 + 0.25 * noise(p, (12, 12, 160), 2))[:, None] * (0.35 + 0.65 * open_)[:, None]


s.clean()
rig = s.rig_of([('Rot', (0, 0.04, 0), (0, 0.04, 0.3), None)])
for name, form_, low, high, many, skin, size in (('Skinn', shape, (-0.64, -0.80, 0.34), (0.64, 0.62, 2.34), 5200, leather, 1024), ('Stål', steel, (-0.64, -0.80, -0.02), (0.64, 0.46, 0.92), 1700, brushed, 512)):
    pts, faces = f.surface(form_, low, high, 0.0090)
    mesh = f.make_mesh(name, pts, faces, many)
    mesh.data.materials.append(f.material(name, image=f.picture(name, f.paint(mesh, size, form_, skin)), rough=0.35))
    f.bind(mesh, rig, {'Rot': np.ones(len(mesh.data.vertices))})
rig.animation_data_create()
act = bpy.data.actions.new('Stå')
act.use_fake_user = True
rig.animation_data.action = act
for frame in (0, 24):
    rig.pose.bones['Rot'].keyframe_insert('rotation_quaternion', frame=frame)
s.save(os.path.abspath(sys.argv[1]))
