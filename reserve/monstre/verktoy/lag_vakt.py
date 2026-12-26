"""Bygger vakten som passer på håndtakene i byen og portalen på øya.

Hodet, øynene og kjeven er i slekt med det store blekksprutmonsteret: høyt og smalt, med smale pupiller og taggete tenner.
Kjør: python lag_vakt.py <vakt.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
TRIANGLES = 4900

# Fargene til Martins monster 3.
PURPLE, VIOLET = vec(0.34, 0.15, 0.48), vec(0.54, 0.31, 0.62)
BLUE, NAVY = vec(0.12, 0.27, 0.54), vec(0.045, 0.065, 0.18)
PISTACHIO = vec(0.60, 0.76, 0.42)

SPEAR = [(-0.23, 0, 1.40), (-0.37, 0.05, 1.14), (-0.41, -0.10, 0.92)]           # høyre arm, skulder, albue og håndledd
WHIP = [(0.23, 0, 1.40), (0.36, 0.03, 1.10), (0.42, -0.02, 0.78), (0.44, -0.12, 0.50), (0.38, -0.24, 0.32)]  # venstre arm er en tentakel
WHIP_R = (0.080, 0.074, 0.062, 0.042, 0.010)
GRIP = (-0.41, -0.17, 0.86)
EYES = [(0.068, -0.118, 1.838), (-0.068, -0.118, 1.838)]
EYE = (0.044, 0.040, 0.050)


def leg(m):
    return [(m * 0.115, 0, 0.90), (m * 0.150, -0.03, 0.50), (m * 0.160, 0.03, 0.10)]


def skirt(i):
    """Korte tentakler henger rundt livet, så kroppen blir bredere nedover."""
    a = (i + 0.5) / 7 * 2 * pi
    x, y = sin(a), cos(a)
    long = 0.40 + 0.09 * ((i * 3) % 4) / 3
    return [(x * 0.10, y * 0.08, 1.00), (x * 0.22, y * 0.18, 0.88), (x * 0.27, y * 0.23, 0.88 - long * 0.5), (x * 0.25 + 0.03 * cos(3 * i), y * 0.22, 0.88 - long)]


SKIRT = [skirt(i) for i in range(7)]
SKIRT_R = (0.060, 0.062, 0.046, 0.010)


# --- Formen ---

def head(p):
    x, y, z = p.T
    d = ball(p, (0, 0.05, 1.850), (0.138, 0.190, 0.130))
    # Kjeven er rett og høy som en kasse, smalere midt på, med strenge kinnbein.
    pinch = 0.018 * smooth(0.10, 0.0, np.abs(z - 1.70))
    q = np.abs(np.stack([x, y + 0.030, z - 1.590], 1)) - np.stack([0.072 - pinch, 0.072 + 0 * x, 0.145 + 0 * x], 1)
    box = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.036
    d = join(d, box, 0.06)
    for m in (-1, 1):
        # Tunge bryn som henger over øynene og skrår ned mot midten.
        d = join(d, tube(p, [(m * 0.006, -0.158, 1.862), (m * 0.070, -0.162, 1.893), (m * 0.138, -0.080, 1.925)], (0.024, 0.030, 0.018)), 0.030)
        d = join(d, tube(p, [(m * 0.050, -0.140, 1.768), (m * 0.105, -0.095, 1.775), (m * 0.125, 0.02, 1.80)], (0.016, 0.022, 0.014)), 0.030)
        # Hud og sener strammer nedover kjeven.
        d = join(d, tube(p, [(m * 0.112, -0.03, 1.76), (m * 0.104, -0.06, 1.62), (m * 0.108, -0.05, 1.47)], (0.012, 0.009, 0.014)), 0.018)
        # Tynne tentakler legger seg bakover hodet.
        for k in range(3):
            d = join(d, tube(p, [(m * (0.03 + 0.045 * k), -0.02 + 0.05 * k, 1.965 - 0.035 * k), (m * (0.06 + 0.055 * k), 0.17, 1.985 - 0.075 * k), (m * (0.07 + 0.060 * k), 0.30, 1.880 - 0.110 * k), (m * (0.055 + 0.055 * k), 0.36, 1.740 - 0.120 * k)], (0.022, 0.030, 0.024, 0.005)), 0.030)
        d = join(d, tube(p, [(m * 0.05, 0.05, 1.50), (m * 0.09, 0.06, 1.44), (m * 0.14, 0.05, 1.40)], (0.026, 0.028, 0.030)), 0.03)
    for c in EYES:
        d = cut(d, ball(p, (c[0], c[1] - 0.034, c[2] - 0.002), (EYE[0] * 1.12, 0.050, EYE[2] * 0.95)), 0.014)
        d = np.minimum(d, ball(p, c, EYE))
    # Gapet er bredt, og munnvikene trekkes ned.
    drop = 5.5 * x * x
    return cut(d, ball(np.stack([x, y, z + drop], 1), (0, -0.135, 1.625), (0.106, 0.110, 0.076)), 0.010)


def torso(p):
    d = tube(p, [(0, 0.03, 1.56), (0, 0.02, 1.36), (0, 0.01, 1.12), (0, 0, 0.94)], (0.078, 0.150, 0.098, 0.135))
    d = join(d, ball(p, (0, 0.01, 1.34), (0.225, 0.150, 0.165)), 0.08)
    return d


def limbs(p):
    d = tube(p, SPEAR, (0.066, 0.047, 0.036))
    d = join(d, ball(p, GRIP, (0.058, 0.062, 0.066)), 0.03)
    for i in range(3):
        d = join(d, tube(p, [(-0.455, -0.17, 0.895 - 0.032 * i), (-0.425, -0.225, 0.895 - 0.032 * i), (-0.375, -0.215, 0.895 - 0.032 * i)], (0.020, 0.020, 0.016)), 0.010)
    d = np.minimum(d, tube(p, WHIP, WHIP_R))
    for m in (-1, 1):
        d = np.minimum(d, tube(p, leg(m), (0.092, 0.058, 0.046)))
        for k in (-1, 0, 1):
            d = join(d, tube(p, [(m * 0.160, 0.03, 0.07), (m * 0.160 + 0.055 * k, -0.10, 0.045), (m * 0.160 + 0.085 * k, -0.215, 0.028)], (0.050, 0.042, 0.022)), 0.03)
    return d


def skirts(p):
    return np.minimum.reduce([tube(p, t, SKIRT_R) for t in SKIRT])


def flesh(p):
    d = join(torso(p), limbs(p), 0.05)
    d = join(d, head(p), 0.03)
    return join(d, skirts(p), 0.035)


def shell(p, centre, outer, thick, keep):
    near = ball(p, centre, outer)
    return np.maximum(np.maximum(near, -near - thick), keep)


def armour(p):
    """Mørkeblå skall over skuldrene, brystet og leggene."""
    x, y, z = p.T
    # Brystplaten er delt i overlappende bånd med en kjøl midt på.
    d = np.full(len(p), 9, np.float32)
    keel = np.stack([x, y + 0.045 * smooth(0.10, 0.0, np.abs(x)), z], 1)
    for i in range(4):
        top, big = 1.455 - 0.080 * i, 0.012 * (3 - i)
        d = np.minimum(d, shell(keel, (0, 0.005, 1.31), (0.222 + big, 0.166 + big, 0.235), 0.024, np.maximum(top - 0.092 - z + 0.42 * np.abs(x), z - top - 0.30 * np.abs(x))))
    for m in (-1, 1):
        for i in range(2):
            d = np.minimum(d, shell(p, (m * (0.255 + 0.035 * i), 0.005, 1.40 - 0.075 * i), (0.140 - 0.016 * i, 0.128 - 0.010 * i, 0.112), 0.024, 1.385 - 0.075 * i - z + 0.25 * (np.abs(x) - 0.26)))
        d = np.minimum(d, tube(p, [(m * 0.27, 0.01, 1.49), (m * 0.34, 0.03, 1.555), (m * 0.375, 0.06, 1.64)], (0.028, 0.017, 0.002)))
        d = np.minimum(d, shell(p, (m * 0.155, -0.005, 0.31), (0.092, 0.100, 0.215), 0.022, y + 0.035))
    # Et belte som holder skjørtet av tentakler.
    return np.minimum(d, np.maximum(np.abs(np.hypot(x / 1.05, (y + 0.0) / 0.92) - 0.172) - 0.016, np.abs(z - 1.005) - 0.032))


def shape(p):
    return np.minimum(flesh(p) + 0.005 * (noise(p, 14, 3) - 0.5), armour(p) + 0.003 * (noise(p, 30, 2) - 0.5))


# --- Fargene ---

def rough(p):
    fold = np.abs(noise(p, (40, 40, 55), 3) - 0.5)
    return -0.0020 * smooth(0.09, 0, fold) + 0.0016 * noise(p, 150, 2)


def lit(p, n, height, e=0.003):
    h = height(p)
    slope = np.stack([(height(p + e * axis) - h) / e for axis in np.eye(3, dtype=np.float32)], 1)
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    bent = n - 1.3 * slope
    bent /= np.linalg.norm(bent, axis=1, keepdims=True)
    return np.clip(1 + (bent - n) @ vec(0.2, -0.45, 0.87), 0.5, 1.6)


def suckers(p, c, points, radii, inward, spacing):
    """Sugekopper i to rader på innsiden, som på tegningen."""
    t = f.along(p, points)
    path = np.array(points, np.float32)
    i = np.clip(t.astype(int), 0, len(points) - 2)
    u = np.clip(t - i, 0, 1)[:, None]
    away = p - path[i] * (1 - u) - path[i + 1] * u
    away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-6)
    side = np.cross(inward, path[i + 1] - path[i])
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    a = np.abs(np.einsum('ij,ij->i', away, side))
    face = smooth(-0.05, 0.25, away @ inward)
    ring = np.hypot((a - 0.42) / 0.34, ((t * spacing) % 1 - 0.5) / 0.44)
    c = f.mix(c, f.mix(VIOLET, PISTACHIO, 0.35) * 0.9, 0.75 * face)
    c = f.mix(c, PISTACHIO, 0.9 * smooth(1.0, 0.85, ring) * face)
    return f.mix(c, NAVY, 0.9 * smooth(0.62, 0.45, ring) * face)


def skin(p, n, open_):
    x, y, z = p.T
    patch, spots = noise(p, 7, 3), noise(p + 7, 26, 3)
    low = np.maximum(smooth(0.95, 0.35, z), smooth(0.24, 0.42, np.abs(x)))  # lilla på midten, blått utover
    c = f.mix(f.mix(PURPLE, VIOLET, smooth(0.35, 0.7, patch)), BLUE, 0.9 * low)
    c = f.mix(c, NAVY * 1.6, 0.75 * smooth(0.50, 0.68, noise(p + 13, 9, 3)))
    c = f.mix(c, PISTACHIO, 0.60 * smooth(0.64, 0.70, spots) * smooth(0.45, 0.55, patch))
    c = c * lit(p, n, rough)[:, None]

    near = tube(p, WHIP, WHIP_R) < 0.02
    if near.any():
        c[near] = suckers(p[near], c[near], WHIP, WHIP_R, vec(-0.35, -0.9, -0.2), 2.6)

    for e in EYES:
        q = np.linalg.norm((p - vec(*e)) / vec(*EYE), axis=1)
        front = y < e[1] + 0.02
        c = f.mix(c, NAVY * 0.7, 0.85 * smooth(1.55, 1.12, q) * front)
        iris = np.hypot(x - e[0], (z - e[2]) * 0.9) / EYE[0]
        rays = noise(np.stack([np.arctan2(z - e[2], x - e[0]) * 0.9, iris * 0.2, 0 * x], 1), 9, 2)
        ball_ = f.mix(PISTACHIO * 0.62, vec(0.10, 0.16, 0.07), smooth(0.25, 0.95, iris + 0.5 * (rays - 0.5)))
        ball_ = f.mix(ball_, vec(0.004, 0.004, 0.008), smooth(1.25, 0.9, np.hypot((x - e[0]) / 0.0070, (z - e[2]) / 0.040)))
        c = f.mix(c, ball_, smooth(1.10, 1.04, q) * front)
    gap = np.linalg.norm((np.stack([x, y, z + 5.5 * x * x], 1) - vec(0, -0.130, 1.625)) / vec(0.112, 0.115, 0.084), axis=1)
    inside = smooth(1.12, 0.98, gap) * (y > -0.17)
    c = f.mix(c, f.mix(vec(0.02, 0.004, 0.03), vec(0.25, 0.05, 0.22), smooth(-0.07, -0.15, y)), inside)

    plate = smooth(0.006, 0.001, armour(p) - flesh(p) + 0.002)
    if plate.any():
        metal = f.mix(NAVY * 0.8, BLUE * 0.55, smooth(0.35, 0.75, noise(p, (12, 12, 5), 3)))
        metal = f.mix(metal, vec(0.02, 0.02, 0.05), 0.7 * smooth(0.03, 0.0, np.abs(noise(p + 3, 11, 3) - 0.5)))
        metal *= (0.75 + 0.6 * np.clip(n[:, 2], 0, 1))[:, None]
        # En tynn, pistasjgrønn kant langs platene.
        rim = np.full(len(p), 9, np.float32)
        rim = np.minimum(rim, np.abs(z - 1.123 - 0.42 * np.abs(x)) + 9 * (np.abs(x) > 0.21))
        for i in range(2):
            rim = np.minimum(rim, np.abs(z - 1.385 + 0.075 * i - 0.25 * (np.abs(x) - 0.26)) + 9 * (np.abs(x) < 0.21))
        rim = np.minimum(rim, np.minimum(np.abs(z - 0.985), np.abs(z - 1.027)) + 9 * (np.abs(x) > 0.2))
        rim = np.minimum(rim, np.abs(y + 0.045) + 9 * (z > 0.6))
        c = f.mix(c, f.mix(metal, PISTACHIO * 0.75, 0.9 * smooth(0.009, 0.005, rim)), plate)
    return c * (open_ ** 1.2 * (0.80 + 0.20 * n[:, 2]))[:, None]


# --- Tenner, spyd og øyne ---

class Pieces:
    """Kantete småting med én farge per punkt."""

    def __init__(self):
        self.points, self.faces, self.colours, self.bones = [], [], [], []

    def ring(self, centres, radii, colours, bone, sides=6, across=((1, 0, 0), (0, 1, 0))):
        first = len(self.points)
        a, b = (np.array(v, float) for v in across)
        for c, r, colour in zip(centres, radii, colours):
            for k in range(sides):
                w = 2 * pi * k / sides
                self.points.append(np.array(c, float) + (a * cos(w) + b * sin(w)) * r)
                self.colours.append(colour)
                self.bones.append(bone)
        for i in range(len(centres) - 1):
            for k in range(sides):
                p, q = first + i * sides + k, first + i * sides + (k + 1) % sides
                self.faces.append((p, q, q + sides, p + sides))

    def blade(self, outline, thick, colour, edge, bone):
        """En flat, slipt klinge: omrisset er tynt, og midten er tykk."""
        first = len(self.points)
        middle = np.mean(outline, 0)
        for q in outline:
            self.points.append(np.array(q, float)); self.colours.append(edge); self.bones.append(bone)
        for side in (-1, 1):
            self.points.append(middle + (0, side * thick, 0)); self.colours.append(colour); self.bones.append(bone)
        n = len(outline)
        for k in range(n):
            a, b = first + k, first + (k + 1) % n
            self.faces += [(a, b, first + n), (b, a, first + n + 1)]


def bits():
    out = Pieces()
    bone, pale = vec(0.80, 0.80, 0.62), vec(0.45, 0.40, 0.45)
    # Taggete tenner. De nede er lengst, som på tegningen.
    rng = np.random.default_rng(4)
    for i in range(10):
        t = (i + 0.5) / 10 * 2 - 1
        x, y = 0.094 * t, -0.150 + 0.060 * t * t
        for up in (1, -1):
            long = (0.026 if up > 0 else 0.036) + (0.030 if up > 0 else 0.046) * rng.random() ** 1.6
            z = 1.625 - 5.5 * x * x + up * 0.072 * np.sqrt(max(0.05, 1 - 0.75 * t * t))
            lean = 0.010 * (rng.random() - 0.5)
            out.ring([(x, y, z + up * 0.010), (x + lean * 0.4, y - 0.010, z - up * long * 0.5), (x + lean, y - 0.002, z - up * long)], [0.0085, 0.0050, 0.0005], [pale, bone * 0.85, bone], 'Hode' if up > 0 else 'Kjeve', 4)
    # Spydet: skaft, krage og et tregrenet blad som minner om en tentakkel.
    wood, dark = NAVY * 1.3, NAVY * 0.7
    x, y = GRIP[:2]
    out.ring([(x, y, 0.03), (x, y, 0.10), (x, y, 1.0), (x, y, 1.78), (x, y, 1.80), (x, y, 1.86)], [0.010, 0.017, 0.016, 0.016, 0.028, 0.018], [dark, wood, wood * 1.6, wood, PISTACHIO * 0.5, dark], 'Hånd.R')
    edge = VIOLET * 0.9
    out.blade([(x - 0.030, y, 1.84), (x - 0.044, y, 1.96), (x, y, 2.24), (x + 0.044, y, 1.96), (x + 0.030, y, 1.84)], 0.014, NAVY * 1.8, edge, 'Hånd.R')
    for m in (-1, 1):
        out.blade([(x + m * 0.014, y, 1.83), (x + m * 0.085, y, 1.86), (x + m * 0.112, y, 1.95), (x + m * 0.088, y, 2.06), (x + m * 0.078, y, 1.95), (x + m * 0.050, y, 1.90)][::m], 0.010, NAVY * 1.8, edge, 'Hånd.R')
    return out


def glow():
    """Øynene lyser pistasjgrønt rundt en smal, loddrett pupill, og spydet har en glødende stripe."""
    points, faces, bones = [], [], []
    for e in EYES:
        first, n = len(points), 18
        for i in range(n):
            a = i / n * 2 * pi
            # Bare en tynn ring rundt pupillen lyser, så øynene brenner uten å bli flate.
            for dx, dz in ((0.17 * cos(a), 0.80 * sin(a)), (0.34 * cos(a), 0.86 * sin(a))):
                dz = min(dz, 0.50 + 0.45 * dx * np.sign(e[0]))  # øyelokket skrår ned mot midten
                points.append((e[0] + EYE[0] * dx, e[1] - EYE[1] * 1.10 * np.sqrt(max(0, 1 - dx * dx - dz * dz)) - 0.0015, e[2] + EYE[2] * dz))
                bones.append('Hode')
        for i in range(n):
            a, b = first + 2 * i, first + 2 * ((i + 1) % n)
            faces.append((a, a + 1, b + 1, b))
    x, y = GRIP[:2]
    for side in (-1, 1):
        first = len(points)
        points += [(x - 0.007, y + side * 0.016, 1.92), (x + 0.007, y + side * 0.016, 1.92), (x, y + side * 0.005, 2.17)]
        bones += ['Hånd.R'] * 3
        faces.append((first, first + 1, first + 2))
    return np.array(points), faces, bones


# --- Skjelettet og vektene ---

BONES = [('Rot', (0, 0, 0), (0, 0, 0.15), None), ('Hofte', (0, 0, 0.92), (0, 0, 1.08), 'Rot'), ('Rygg', (0, 0.01, 1.08), (0, 0.01, 1.24), 'Hofte'),
         ('Bryst', (0, 0.01, 1.24), (0, 0.02, 1.48), 'Rygg'), ('Hode', (0, 0.03, 1.52), (0, 0.02, 1.93), 'Bryst'), ('Kjeve', (0, 0.03, 1.60), (0, -0.14, 1.545), 'Hode'),
         ('Munn', (0, -0.17, 1.64), (0, -0.30, 1.64), 'Hode')]
for m, side in ((1, 'L'), (-1, 'R')):
    a, b, c = leg(m)
    BONES += [(f'Lår.{side}', a, b, 'Hofte'), (f'Legg.{side}', b, c, f'Lår.{side}'), (f'Fot.{side}', c, (c[0], -0.18, 0.03), f'Legg.{side}')]
BONES += [('Overarm.R', SPEAR[0], SPEAR[1], 'Bryst'), ('Underarm.R', SPEAR[1], SPEAR[2], 'Overarm.R'), ('Hånd.R', SPEAR[2], (-0.41, -0.22, 0.82), 'Underarm.R'),
          ('Overarm.L', WHIP[0], WHIP[1], 'Bryst'), ('Underarm.L', WHIP[1], WHIP[2], 'Overarm.L'), ('Hånd.L', WHIP[2], WHIP[3], 'Underarm.L'), ('Tupp.L', WHIP[3], WHIP[4], 'Hånd.L')]


def skeleton():
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, a, b, parent in BONES:
        e = data.edit_bones.new(name)
        e.head, e.tail = Vector(a), Vector(b)
        e.parent = data.edit_bones[parent] if parent else None
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def weights(p):
    x, y, z = p.T
    thick = {'Hofte': 0.13, 'Rygg': 0.12, 'Bryst': 0.17, 'Hode': 0.12, 'Kjeve': 0.03}
    w = {}
    for name, a, b, _ in BONES:
        if name in ('Rot', 'Munn'):
            continue
        d = np.maximum(tube(p, [a, b], (thick.get(name, 0.05),) * 2), 0.001)
        w[name] = 1 / (d + 0.012) ** 4
    # Hver side for seg, og hodet for seg.
    for name in w:
        if name.endswith('.L'):
            w[name] = w[name] * (x > -0.01)
        if name.endswith('.R'):
            w[name] = w[name] * (x < 0.01)
    neck = smooth(1.48, 1.54, z) * (np.abs(x) < 0.19)
    for name in w:
        w[name] = w[name] * (neck if name in ('Hode', 'Kjeve') else 1 - neck)
    jaw = smooth(1.635, 1.610, z + 5.5 * x * x) * smooth(0.06, 0.0, y) * neck
    w['Hode'], w['Kjeve'] = neck * (1 - jaw) * 1e6, neck * jaw * 1e6
    # Skjørtet følger mest med hoften, og litt med låret på samme side.
    loose = (skirts(p) < np.minimum(limbs(p), torso(p)) + 0.004) & (z < 0.95)
    for name in w:
        w[name] = np.where(loose, 0, w[name])
    sway = 0.55 * smooth(0.92, 0.55, z)
    w['Hofte'] = np.where(loose, 1 - sway, w['Hofte'])
    side = smooth(-0.06, 0.06, x)
    w['Lår.L'] = np.where(loose, sway * side, w['Lår.L'])
    w['Lår.R'] = np.where(loose, sway * (1 - side), w['Lår.R'])
    total = sum(w.values())
    return {k: v / np.maximum(total, 1e-9) for k, v in w.items()}


# --- Bevegelsene ---

def bend(rig, upper, lower, target, out):
    """Bøyer et ledd så enden havner i target. out er veien leddet peker."""
    upper, lower = rig.pose.bones[upper], rig.pose.bones[lower]
    bpy.context.view_layer.update()
    a = upper.matrix.to_translation()
    l1, l2 = upper.bone.length, lower.bone.length
    d = Vector(target) - a
    away = min(d.length, l1 + l2 - 0.002)
    d.normalize()
    out = Vector(out)
    out = (out - d * out.dot(d)).normalized()
    c = max(-1, min(1, (l1 * l1 + away * away - l2 * l2) / (2 * l1 * away)))
    s.aim(rig, upper, a + (d * c + out * (1 - c * c) ** 0.5))
    s.aim(rig, lower, a + d * away)


def hold(rig, name, x=0, y=0, z=0):
    """Låser retningen til en hånd eller fot, uansett hvordan resten står. Vinklene er i grader."""
    b = rig.pose.bones[name]
    bpy.context.view_layer.update()
    r = pi / 180
    q = Quaternion((0, 0, 1), z * r) @ Quaternion((0, 1, 0), y * r) @ Quaternion((1, 0, 0), x * r)
    b.matrix = Matrix.LocRotScale(b.matrix.to_translation(), q @ b.bone.matrix_local.to_quaternion(), None)


def action(rig, name, frames):
    """En stilling har knokler i grader, 'flytt' for hoften, 'fot.L' som (y, z, vinkel), 'hånd' som sted og 'spyd' som vinkler."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    hip, root = rig.pose.bones['Hofte'], rig.pose.bones['Rot']
    for frame, pose in frames.items():
        for b in rig.pose.bones:
            s.turn_bone(b, *pose.get(b.name, (0, 0, 0)))
            b.location = (0, 0, 0)
        for b, key in ((hip, 'flytt'), (root, 'rot')):
            b.location = b.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get(key, (0, 0, 0)))
        for side, m in s.SIDES:
            if f'fot.{side}' in pose:
                y, z, tilt = pose[f'fot.{side}']
                bend(rig, f'Lår.{side}', f'Legg.{side}', (m * 0.165, y + 0.03, z + 0.10), (m * 0.15, -1, 0))
                hold(rig, f'Fot.{side}', tilt)
        if 'hånd' in pose:
            bend(rig, 'Overarm.R', 'Underarm.R', pose['hånd'], (-0.7, 0.8, -0.2))
        if 'spyd' in pose:
            hold(rig, 'Hånd.R', *pose['spyd'])
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        for b in (hip, root):
            b.keyframe_insert('location', frame=frame)


def whip(w, wild=1, lift=0, out=0):
    """Tentakkelarmen svinger etter seg selv, ledd for ledd."""
    return {n: (lift * k + wild * (4 + 5 * i) * sin(w - i * 0.8), -out * k, wild * 5 * cos(w - i * 0.8))
            for i, (n, k) in enumerate((('Overarm.L', 1), ('Underarm.L', 0.8), ('Hånd.L', 0.7), ('Tupp.L', 0.6)))}


def foot(t, reach, lift, still=0.5):
    """Halve runden står foten og går bakover, resten svinger den fram. Fram er mot -Y."""
    t %= 1
    if t < still:
        return (-reach + 2 * reach * t / still, 0, 0)
    u = (t - still) / (1 - still)
    return (reach * cos(pi * u), lift * sin(pi * u), 32 * sin(pi * u) * (1 - 1.5 * u))


def stand(length):
    out = {}
    for i in range(9):
        w = 2 * pi * i / 8
        out[length * i / 8] = {'Hode': (2 * sin(w), 0, 16 * sin(w)), 'Bryst': (3 + 1.5 * sin(2 * w), 0, 3 * sin(w)), 'Kjeve': (4 + 4 * sin(2 * w), 0, 0),
                               'flytt': (0.012 * sin(w), 0, -0.025 + 0.006 * sin(2 * w)), 'fot.L': (-0.05, 0, 0), 'fot.R': (0.06, 0, 0),
                               'hånd': (-0.42, -0.14, 0.99), 'spyd': (2, -3, 0), **whip(w)}
    return out


def walk(length, reach, lift, lean, run=False):
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        out[length * t] = {
            'Hofte': (lean * 0.5, 3 * sin(w), 7 * cos(w)), 'Rygg': (lean * 0.3, 0, -4 * cos(w)), 'Bryst': (lean * 0.4, 0, -8 * cos(w)), 'Hode': (-lean * 1.0, -3 * sin(w), 4 * cos(w)),
            'Kjeve': (16 + 6 * sin(2 * w) if run else 3, 0, 0), 'flytt': (0.018 * sin(w), -0.05 if run else 0, (-0.085 if run else -0.045) + (0.04 if run else 0.018) * cos(2 * w + (1.2 if run else 2.6))),
            'fot.L': foot(t, reach, lift, 0.40 if run else 0.55), 'fot.R': foot(t + 0.5, reach, lift, 0.40 if run else 0.55),
            # I jakten er spydet senket og peker mot deg.
            'hånd': (-0.38, -0.10 + 0.05 * sin(w), 1.12 + 0.02 * cos(2 * w)) if run else (-0.42, -0.14 + 0.05 * sin(w), 1.0), 'spyd': (78 + 3 * sin(2 * w), 0, 6) if run else (6 + 3 * sin(w), -3, 0),
            **whip(w, 2.4 if run else 1.5, -20 if run else 0, 22 if run else 4)}
    return out


def attack():
    """Trekker spydet tilbake, støter det fram og henter seg inn. Støtet treffer i bilde 12."""
    out = {}
    for frame, back, push in ((0, 0.3, 0), (7, 1, 0), (9, 1, 0), (12, 0, 1), (16, 0, 0.95), (24, 0.3, 0)):
        out[frame] = {
            'Hofte': (4 + 14 * push - 4 * back, 0, -22 * back + 24 * push), 'Rygg': (6 * push, 0, -8 * back + 8 * push), 'Bryst': (4 + 8 * push, 0, -14 * back + 14 * push), 'Hode': (-24 * push, 0, 40 * back - 42 * push),
            'Kjeve': (5 + 24 * push, 0, 0), 'flytt': (0, 0.05 * back - 0.20 * push, -0.05 - 0.09 * push),
            'fot.L': (0.02 - 0.14 * back - 0.30 * push, 0, 0), 'fot.R': (0.14 + 0.05 * back + 0.10 * push, 0, 14 * push),
            'hånd': (-0.36 + 0.10 * push, 0.16 * back - 0.62 * push - 0.05, 1.14 + 0.06 * push), 'spyd': (84 + 2 * push, 0, 4), **whip(frame / 4, 1.5, -30 * push, 30 * back + 20 * push)}
    return out


def struck():
    """Rygger ett skritt med hodet kastet bakover."""
    out = {}
    for frame, hit, back in ((0, 0, 0), (3, 1, 0.3), (8, 0.8, 0.9), (13, 0.35, 1), (20, 0, 1)):
        out[frame] = {'Hofte': (-10 * hit, 0, 10 * hit), 'Rygg': (-8 * hit, 0, 0), 'Bryst': (-12 * hit, 5 * hit, 8 * hit), 'Hode': (-26 * hit, 0, -12 * hit), 'Kjeve': (5 + 26 * hit, 0, 0),
                      'flytt': (0, 0.42 * back, -0.03 - 0.06 * hit), 'fot.L': (-0.05 + 0.42 * smooth(0.5, 1, back), 0.08 * hit * (0.4 < back < 1), 0), 'fot.R': (0.06 + 0.42 * smooth(0, 0.85, back), 0.10 * (frame == 3), -10 * hit),
                      'hånd': (-0.46 - 0.12 * hit, 0.42 * back - 0.14, 1.02 + 0.16 * hit), 'spyd': (-14 * hit, -22 * hit, 0), **whip(frame / 3, 1 + 2 * hit, -45 * hit, 45 * hit)}
    return out


def fall():
    """Går bakover og blir liggende på ryggen."""
    out = {}
    for frame, down, slack in ((0, 0, 0), (4, 8, 0.6), (9, 34, 1), (14, 72, 1), (17, 89, 0.8), (20, 84, 0.7), (23, 89, 0.6), (36, 89, 0.5)):
        k = down / 89
        out[frame] = {'Rot': (-down, 0, 0), 'rot': (0, 0.10 * k, 0.17 * k), 'Rygg': (-8 * slack * (1 - k), 0, 0), 'Bryst': (-10 * slack * (1 - k), 0, 5 * k), 'Hode': (-16 * slack * (1 - k) + 6 * k, 0, 30 * k),
                      'Kjeve': (24 * slack, 0, 0), 'Lår.L': (-22 * slack, 0, 0), 'Legg.L': (34 * slack, 0, 0), 'Lår.R': (-9 * slack, 0, 0), 'Legg.R': (12 * slack, 0, 0), 'Fot.L': (20 * k, 0, 0), 'Fot.R': (24 * k, 0, 0),
                      'Overarm.R': (0, 44 * slack, 0), 'Underarm.R': (0, 14 * slack, 0), 'Overarm.L': (-14 * slack * (1 - k), -52 * slack, 0), 'Underarm.L': (0, -10 * k, 24 * k), 'Hånd.L': (0, 20 * k, 0), 'Tupp.L': (18 * k, 40 * k, 0)}
    return out


HELP = """Dette er vakten. Den passer på håndtakene i byen og portalen på øya.

Bevegelsene: Stå, Gå, Jakt, Angrep (støtet treffer i bilde 12), Truffet og Fall.
Vil du endre fargene, kan du male rett på bildet Hud i Texture Paint.
Ikke gi nytt navn til knokler eller bevegelser. Den skal se mot -Y.
"""


def coloured(name, points, faces, colours, rough_=0.4):
    mesh = f.make_mesh(name, np.array(points), Faces(faces))
    layer = mesh.data.color_attributes.new('Farge', 'BYTE_COLOR', 'POINT')
    rgba = np.ones((len(points), 4), np.float32)
    rgba[:, :3] = np.clip(colours, 0, 1)
    layer.data.foreach_set('color_srgb', rgba.ravel())
    m = f.material(name, rough=rough_, two_sided=True)
    node = m.node_tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name = 'Farge'
    m.node_tree.links.new(node.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    mesh.data.materials.append(m)
    return mesh


class Faces(list):
    def tolist(self):
        return list(self)


def one_each(names):
    return {n: np.array([b == n for b in names], np.float32) for n in set(names)}


def main():
    s.clean()
    rig = skeleton()
    points, faces = f.surface(shape, (-0.62, -0.36, -0.02), (0.62, 0.42, 2.06), 0.0068)
    body = f.make_mesh('Kropp', points, faces, TRIANGLES)
    body.data.materials.append(f.material('Hud', image=f.picture('Hud', f.paint(body, 2048, shape, skin)), rough=0.45))
    f.bind(body, rig, weights(f.points_of(body.data)))
    b = bits()
    f.bind(coloured('Tenner og spyd', b.points, b.faces, b.colours), rig, one_each(b.bones))
    points, faces, bones = glow()
    mesh = f.make_mesh('Glød', points, Faces(faces))
    mesh.data.materials.append(f.material('Glød', (0.55, 0.86, 0.26), glow=1, two_sided=True))
    f.bind(mesh, rig, one_each(bones))
    action(rig, 'Stå', stand(72))
    action(rig, 'Gå', walk(26, 0.27, 0.10, 6))
    action(rig, 'Jakt', walk(15, 0.42, 0.22, 24, run=True))
    action(rig, 'Angrep', attack())
    action(rig, 'Truffet', struck())
    action(rig, 'Fall', fall())
    s.note(HELP)
    s.save(OUT)


if __name__ == '__main__':
    main()
