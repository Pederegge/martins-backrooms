"""Bygger stolen til Produsenten: en høy, svingbar skinnstol med loddrette puter og ben av stål.

Lenene er polstret i skinn med kantsnor, sømmer og messingnagler, og en list av mørkt tre under. Det høyre er finest, for der ligger hånden rett foran kameraet.
Skinnets egne porer og rynker legges på i spillet, se leatherLook i produsent.js.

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
    return join(back(p), box(p, (0, 0.02, 0.475), (0.375, 0.36, 0.085), 0.065) - 0.006 * np.abs(np.sin(p[:, 0] * pi / 0.105)) ** 0.5 * (p[:, 2] > 0.5), 0.03)


# --- Lenene. u er bredden fra midten av lenet, og det går fra y = -0.76 foran til 0.35 bak.
LONG, WIDE, MID, TOP = 0.555, 0.082, (0.505, -0.205), 0.915


def outline(p, m, grow=0.0, corner=0.046):
    """Avstanden til omrisset av lenet sett ovenfra."""
    q = np.abs(np.stack([p[:, 0] - m * MID[0], p[:, 1] - MID[1]], 1)) - (vec(WIDE + grow, LONG + grow) - corner)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - corner


def around(p, m):
    """Hvor langt rundt kanten punktet er, i meter."""
    y = p[:, 1] - MID[1]
    side = np.abs(p[:, 0] - m * MID[0]) >= np.abs(y) - (LONG - WIDE)
    return np.where(side, y, np.sign(y) * (LONG - WIDE) + (p[:, 0] - m * MID[0]))


def rest(m):
    def form_(p):
        o, z, y, x = outline(p, m), p[:, 2], p[:, 1], p[:, 0] - m * MID[0]
        # Puta på toppen: rund over, trukket inn mot kantsnora, med folder der skinnet er strammet rundt fronten.
        k = around(p, m)
        fold = 0.0022 * np.abs(np.sin(k * pi / 0.026 + 2.5 * noise(p, 14, 2))) ** 0.6 * smooth(-0.60, -0.70, y) * smooth(0.910, 0.880, z)
        crease = sum(0.0030 * np.exp(-((y - at + 0.10 * x + 0.018 * (noise(p, 11, 2) - 0.5)) / 0.0045) ** 2) for at in (-0.615, -0.452, -0.300, -0.265, -0.05, 0.08))
        hollow = 0.0035 * np.exp(-(x / 0.040) ** 2) * smooth(-0.55, -0.35, y)                    # slitt ned der armen ligger
        d2 = np.stack([o + 0.046, np.abs(z - 0.872) - 0.043 + 0.040], 1)
        cushion = np.linalg.norm(np.maximum(d2, 0), axis=1) + np.minimum(d2.max(1), 0) - 0.043
        d = cushion + fold + crease * smooth(0.880, 0.900, z) + hollow * smooth(0.89, 0.91, z) + 0.0016 * (noise(p, 26, 3) - 0.5)
        d = np.minimum(d, np.hypot(o + 0.002, z - 0.848) - 0.0050)                                # kantsnora
        side = np.maximum(o + 0.008, np.abs(z - 0.815) - 0.034)
        side = side + 0.0012 * np.sin(k * pi / 0.030) ** 2 * smooth(0.012, 0.0, np.abs(z - 0.800))  # skinnet trekkes inn mot hver nagle
        return join(d, side, 0.006)
    return form_


def rest_skin(m):
    def skin(p, n, open_):
        o, z, k = outline(p, m), p[:, 2], around(p, m)
        c = np.tile(vec(0.185, 0.044, 0.034), (len(p), 1)) * (0.80 + 0.4 * noise(p, (12, 9, 12), 3))[:, None]
        # Lysere og blankere der armer har ligget i førti år, mørkt i folder og søm.
        worn = smooth(0.40, 0.75, noise(p + 5, 10, 3)) * smooth(0.5, 0.95, n[:, 2]) * smooth(0.075, 0.035, np.abs(p[:, 0] - m * MID[0]))
        c = f.mix(c, vec(0.34, 0.135, 0.085), 0.55 * worn)
        c = f.mix(c, vec(0.30, 0.10, 0.065), 0.5 * smooth(0.0035, 0.0, np.abs(np.hypot(o + 0.002, z - 0.848) - 0.0050)) * smooth(-0.004, 0.003, o))
        for at in (0.8605, 0.8360):
            near = smooth(0.0021, 0.0011, np.abs(z - at))
            c = f.mix(c, vec(0.030, 0.008, 0.007), 0.75 * smooth(0.0045, 0.0015, np.abs(z - at)))
            c = f.mix(c, vec(0.66, 0.47, 0.22), 0.9 * near * smooth(-0.35, 0.1, np.sin(k * 2 * pi / 0.0085)))
        return np.clip(c, 0, 1) * (0.22 + 0.78 * open_ ** 1.3)[:, None]
    return skin


def studs(m):
    """Messingnagler tett i tett langs hele kanten av lenet."""
    a, b, r = WIDE - 0.006, LONG - 0.006, 0.040
    path = [(m * MID[0] + sx * (a - r) + r * cos(t), MID[1] + sy * (b - r) + r * sin(t)) for sx, sy, t0 in ((1, -1, -pi / 2), (1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi)) for t in np.linspace(t0, t0 + pi / 2, 9)]
    path = np.array(path + path[:1])
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    many = int(far[-1] / 0.0215)
    pts, faces = [], []
    for i in range(many):
        s_ = far[-1] * i / many
        at, on = [np.array([np.interp(s_ + e, far, path[:, k], period=None) for k in (0, 1)]) for e in (0, 0.002)]
        go = (on - at) / max(np.linalg.norm(on - at), 1e-9)
        if not go.any():
            go = np.array([1.0, 0.0])
        out, start = np.array([go[1], -go[0]]), len(pts)
        for ring, (rad, lift) in enumerate(((0.0088, 0.0), (0.0078, 0.0034), (0.0045, 0.0058))):
            for h in range(8):
                w = 2 * pi * h / 8
                pts.append((*(at + go * rad * cos(w) + out * lift), 0.800 + rad * sin(w)))
        pts.append((*(at + out * 0.0066), 0.800))
        for ring in range(2):
            for h in range(8):
                a_, b_ = start + ring * 8 + h, start + ring * 8 + (h + 1) % 8
                faces += [(a_, b_, b_ + 8), (a_, b_ + 8, a_ + 8)]
        faces += [(start + 16 + h, start + 16 + (h + 1) % 8, start + 24) for h in range(8)]
    pts, faces = np.array(pts), np.array(faces)
    n = np.cross(pts[faces[:, 1]] - pts[faces[:, 0]], pts[faces[:, 2]] - pts[faces[:, 0]])
    mid = pts[faces].mean(1) - np.array([m * MID[0], MID[1], 0.8])
    wrong = np.einsum('ij,ij->i', n[:, :2], np.stack([mid[:, 0] * 6, mid[:, 1]], 1)) < 0
    faces[wrong] = faces[wrong][:, ::-1]
    return pts, faces


def brass(p, n, open_):
    return np.tile(vec(0.62, 0.40, 0.14), (len(p), 1)) * (0.55 + 0.7 * noise(p, 60, 2))[:, None]


def rail(p):
    """Listen av mørkt tre under lenene."""
    d = np.full(len(p), 9, np.float32)
    for m in (1, -1):
        o = outline(p, m)
        d = np.minimum(d, np.maximum(o + 0.004 + 0.004 * np.sin((p[:, 2] - 0.755) * 260), np.abs(p[:, 2] - 0.768) - 0.016) - 0.002)
    return d


def walnut(p, n, open_):
    ring = noise(p * vec(1, 0.12, 1) + 2, (70, 40, 70), 3)
    return np.clip(np.tile(vec(0.115, 0.050, 0.024), (len(p), 1)) * (0.45 + 1.1 * ring)[:, None], 0, 1) * (0.3 + 0.7 * open_)[:, None]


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
QUICK = '--rask' in sys.argv
for name, form_, low, high, many, skin, size, step in (
        ('Skinn', shape, (-0.52, -0.42, 0.34), (0.52, 0.62, 2.34), 5200, leather, 1024, 0.0090), ('Stål', steel, (-0.64, -0.80, -0.02), (0.64, 0.46, 0.78), 1500, brushed, 512, 0.0090),
        ('LeneR', rest(-1), (-0.605, -0.775, 0.772), (-0.405, 0.365, 0.930), 7000, rest_skin(-1), 2048, 0.0028), ('LeneL', rest(1), (0.405, -0.775, 0.772), (0.605, 0.365, 0.930), 2200, rest_skin(1), 1024, 0.0045),
        ('List', rail, (-0.61, -0.78, 0.745), (0.61, 0.37, 0.795), 1400, walnut, 1024, 0.0050)):
    if QUICK:
        size, step = size // 2, step * 1.4
    pts, faces = f.surface(form_, low, high, step)
    mesh = f.make_mesh(name, pts, faces, many)
    mesh.data.materials.append(f.material(name, image=f.picture(name, f.paint(mesh, size, form_, skin)), rough=0.35))
    f.bind(mesh, rig, {'Rot': np.ones(len(mesh.data.vertices))})
for name, m in (('NaglerR', -1), ('NaglerL', 1)):
    pts, faces = studs(m)
    mesh = f.make_mesh(name, pts, faces)
    mesh.data.materials.append(f.material(name, (0.60, 0.38, 0.13), rough=0.3))
    f.bind(mesh, rig, {'Rot': np.ones(len(mesh.data.vertices))})
rig.animation_data_create()
act = bpy.data.actions.new('Stå')
act.use_fake_user = True
rig.animation_data.action = act
for frame in (0, 24):
    rig.pose.bones['Rot'].keyframe_insert('rotation_quaternion', frame=frame)
s.save(os.path.abspath(sys.argv[1]))
