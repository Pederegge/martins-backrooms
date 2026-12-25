"""Bygger den blå spilleren til Martin etter tegningene hans, forside og bakside.

Han er en apekatt. Fargene, den grå magen, ørene og halen er fra tegningen. Snuten, pannen, skuldrene og
hendene er bygget som på en ekte sjimpanse. I starten av spillet har han bein og sitter på huk. Så tar
romvesenene dem, og da har han to stubber med bandasje rundt. Beina og stubbene er hver sin del, som heter
Bein og Stubber, og spillet viser bare den ene. Til slutt settes han ned på gulvet.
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

SEAT = 0.44  # så høyt over gulvet er enden av stumpene før figuren settes ned
EYES = 1.19  # øyehøyden. Spillet trenger den for å sette kroppen riktig under brillene.
EYE = (0.061, -0.088, 1.163)  # midten av øyeeplet, før hodet gjøres større
BIG = 0.050                    # og størrelsen på det
HEAD = 1.16                   # hodet er stort i forhold til kroppen, som på en unge
LIMBS = {}
THICK = {}
for side, m in (('L', 1), ('R', -1)):
    LIMBS['Arm', side] = [(m * 0.172, 0.005, 0.940), (m * 0.275, 0.01, 0.700), (m * 0.360, -0.01, 0.440)]
    THICK['Arm', side] = (0.064, 0.056, 0.034)
LEGS = {side: [(m * 0.078, 0.0, 0.565), (m * 0.150, -0.185, 0.590), (m * 0.140, -0.030, 0.478)] for side, m in (('L', 1), ('R', -1))}
TAIL = [(0, 0.13, 0.55), (0.07, 0.27, 0.50), (0.16, 0.33, 0.66), (0.20, 0.36, 0.82), (0.28, 0.38, 0.97)]
NAMES = {'Arm': ('Overarm', 'Underarm', 'Hånd')}


def fingers(side):
    """Fire lange fingre og en kort tommel, som punkter fra knoken og ut."""
    m = 1 if side == 'L' else -1
    x, y, z = LIMBS['Arm', side][2]
    out = []
    for dy, long, spread in ((-0.036, 0.92, -0.010), (-0.012, 1.0, -0.003), (0.012, 0.97, 0.004), (0.035, 0.82, 0.012)):
        out.append([(x + m * 0.012, y + dy, z - 0.066), (x + m * 0.030, y + dy + spread * 0.5, z - 0.066 - 0.040 * long),
                    (x + m * 0.028, y + dy + spread, z - 0.066 - 0.076 * long), (x + m * 0.014, y + dy + spread, z - 0.066 - 0.104 * long)])
    out.append([(x - m * 0.002, y - 0.030, z - 0.022), (x - m * 0.012, y - 0.060, z - 0.052), (x - m * 0.012, y - 0.068, z - 0.082)])
    return out


def ends(p, kind, side):
    """Store hender med lange fingre, for de skal bære hele kroppen."""
    m = 1 if side == 'L' else -1
    x, y, z = LIMBS[kind, side][2]
    d = ball(p, (x + m * 0.010, y, z - 0.040), (0.024, 0.046, 0.050))
    for line in fingers(side):
        d = join(d, tube(p, line, (0.0150, 0.0135, 0.0125, 0.0095) if len(line) == 4 else (0.0165, 0.0140, 0.0105)), 0.006)
        for q in line[1:-1]:  # knokene
            d = join(d, ball(p, q, (0.0150, 0.0145, 0.0130)), 0.005)
    return d


def skin(p):
    """1 der huden er bar: på hendene."""
    out = np.zeros(len(p), np.float32)
    for side in 'LR':
        m = 1 if side == 'L' else -1
        x, y, z = LIMBS['Arm', side][2]
        edge = z - 0.030 - 0.022 * (m * (p[:, 0] - x) > 0.004) + 0.022 * (noise(p, 60, 2) - 0.5)
        out = np.maximum(out, smooth(edge + 0.007, edge - 0.007, p[:, 2]) * (np.abs(p[:, 0] - x) < 0.09))
    return out


# Lårene som er igjen: brede ved hoften, smalere utover, og de peker fram og ut til hver sin side.
STUBS = {side: [(m * 0.088, 0.015, 0.566), (m * 0.157, -0.130, 0.552), (m * 0.228, -0.280, 0.530)] for side, m in (('L', 1), ('R', -1))}
WRAPPED = 0.50  # så langt ut på låret begynner bandasjen


def thigh(p):
    """Hvor langt ut på låret (0 til 1), avstanden fra midten, og vinkelen rundt det. 0 er rett opp."""
    left = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    a, b = (np.array(q, np.float32) for q in (STUBS['L'][0], STUBS['L'][2]))
    size = np.linalg.norm(b - a)
    way = (b - a) / size
    t = (left - a) @ way / size
    off = left - a - t[:, None] * (b - a)
    side = np.cross(way, (0, 0, 1))
    side /= np.linalg.norm(side)
    return t, off @ side, off @ np.cross(side, way)


def wrap(p):
    """Bandasjen: hvor langt ut man er, og hvor man er på tvers av hver runde (0 til 1)."""
    t, x, y = thigh(p)
    around = np.arctan2(x, y) / (2 * pi)
    # Rundene ligger på skrå og litt ulikt, slik de blir når noen har dårlig tid.
    lap = (t * 8.0 + around + 0.30 * np.sin(around * 2 * pi + 1) + 0.22 * (noise(p, 12, 2) - 0.5)) % 1
    # Over den flate enden ligger strimlene på tvers.
    over = ((0.8 * x + 0.6 * y) / 0.030 + 0.25 * noise(p, 20, 2)) % 1
    # Én strimmel går på kryss over de andre.
    cross = np.abs(((t - 0.72) * 2.2 - around * 1.4 + 0.5) % 1.4 - 0.5)
    return t, np.where(t > 0.985, over, lap), smooth(0.115, 0.095, cross) * (t < 0.985) * smooth(WRAPPED + 0.04, WRAPPED + 0.08, t)


LOOSE = [(0.255, -0.225, 0.560), (0.284, -0.232, 0.535), (0.289, -0.243, 0.500), (0.299, -0.236, 0.468), (0.291, -0.250, 0.446)]


def loose(p):
    """Den løse enden: en flat strimmel som henger ned på utsiden av det ene låret."""
    q = p.copy()
    path = np.array(LOOSE, np.float32)
    q[:, 1] = path[0, 1] + (p[:, 1] - path[0, 1]) * 0.30
    path[:, 1] = path[0, 1] + (path[:, 1] - path[0, 1]) * 0.30
    return tube(q, path, (0.0050, 0.0050, 0.0048, 0.0046, 0.0044))


def stubs_shape(p):
    t, x, y = thigh(p)
    d = np.minimum(*(tube(p, [*STUBS[side], tuple(np.array(STUBS[side][2]) * 2 - np.array(STUBS[side][1]))], (0.074, 0.062, 0.049, 0.036)) for side in 'LR'))
    # Enden er flat, med en liten avrunding i kanten.
    d = -join(-d, -(t - 1.0) * 0.335, 0.016)
    _, turn, cross = wrap(p)
    on = smooth(WRAPPED - 0.01, WRAPPED + 0.01, t + 0.035 * (noise(p, 30, 2) - 0.5))
    cloth = 0.004 + 0.0055 * smooth(0.0, 0.80, turn) - 0.0055 * smooth(0.92, 1.0, turn) + 0.0045 * cross + 0.0015 * (noise(p, 160, 2) - 0.5)
    tufts = 0.012 * (noise(p, (44, 44, 20), 3) - 0.5)
    return np.minimum(d - cloth * on + tufts * (1 - on), loose(p))


def stubs_colour(p, n, open_):
    t, turn, cross = wrap(p)
    hanging = loose(p) < 0.002
    on = np.maximum(smooth(WRAPPED - 0.01, WRAPPED + 0.005, t + 0.035 * (noise(p, 30, 2) - 0.5)), hanging)
    weave = 0.5 + 0.5 * noise(p, (320, 320, 320), 2)
    cloth = f.mix(vec(0.50, 0.46, 0.38), vec(0.78, 0.75, 0.67), 0.55 * noise(p, 24, 3) + 0.45 * weave)
    # Mørke skygger der én runde slutter og den neste begynner.
    edge = np.maximum(smooth(0.86, 0.98, turn), smooth(0.10, 0.0, turn)) * (1 - cross) * ~hanging
    cloth = f.mix(cloth, vec(0.17, 0.145, 0.115), 0.82 * edge)
    rim = smooth(0.0, 0.35, cross) * smooth(1.0, 0.65, cross)
    cloth = f.mix(cloth, vec(0.17, 0.145, 0.115), 0.6 * rim)
    stain = smooth(0.90, 1.25, t + 0.75 * (noise(p, 17, 3) - 0.5)) * ~hanging
    cloth = f.mix(cloth, f.mix(vec(0.20, 0.045, 0.030), vec(0.34, 0.13, 0.08), noise(p, 50, 2)), 0.50 * stain)
    c = f.mix(fur(p, *BLUE), cloth, on)
    return c * (open_ ** 0.7 * (0.82 + 0.18 * n[:, 2]))[:, None]


# --- Beina han har i starten ---

def toes(side):
    """Fire lange tær framover, og en stortå som spriker innover og kan gripe."""
    m = 1 if side == 'L' else -1
    x, y, _ = LEGS[side][2]
    out = [[(x + m * dx, y - 0.085, 0.462), (x + m * dx * 1.35, y - 0.085 - 0.034 * long, 0.462), (x + m * dx * 1.5, y - 0.085 - 0.070 * long, 0.451)]
           for dx, long in ((-0.022, 1.0), (-0.004, 1.05), (0.014, 0.95), (0.031, 0.80))]
    out.append([(x - m * 0.022, y - 0.030, 0.460), (x - m * 0.055, y - 0.060, 0.460), (x - m * 0.066, y - 0.092, 0.452)])
    return out


def foot(p, side):
    x, y, _ = LEGS[side][2]
    d = join(ball(p, (x, y + 0.012, 0.468), (0.030, 0.036, 0.028)), ball(p, (x, y - 0.045, 0.466), (0.038, 0.062, 0.024)), 0.02)
    for line in toes(side):
        d = join(d, tube(p, line, (0.0135, 0.0125, 0.0095)), 0.006)
    return d


def leg(p, side):
    a, b, c = (np.array(q) for q in LEGS[side])
    d = tube(p, LEGS[side], (0.080, 0.050, 0.029))
    d = join(d, tube(p, [a, a * 0.45 + b * 0.55], (0.082, 0.060)), 0.03)                       # låret
    d = join(d, tube(p, [b * 0.75 + c * 0.25 + (0, 0, -0.012), b * 0.4 + c * 0.6], (0.043, 0.030)), 0.02)  # leggen
    return join(d, foot(p, side), 0.018)


def sole(p):
    """1 der huden er bar: på føttene."""
    return smooth(0.488, 0.474, p[:, 2] + 0.016 * (noise(p, 60, 2) - 0.5)) * (p[:, 1] < 0.02)


def legs_shape(p):
    d = np.minimum(leg(p, 'L'), leg(p, 'R'))
    bare = sole(p)
    return np.maximum(d + 0.014 * (noise(p, (44, 44, 18), 3) - 0.5) * (1 - bare) + 0.003 * (noise(p, (60, 200, 60), 2) - 0.5) * bare, 0.441 - p[:, 2])


def legs_colour(p, n, open_):
    c = f.mix(fur(p, *BLUE, (60, 24, 24)), hide(p), sole(p))
    return c * (open_ ** 0.6 * (0.86 + 0.14 * n[:, 2]))[:, None]


def legs_weights(p):
    out = {}
    for side in 'LR':
        mine = (p[:, 0] > 0) == (side == 'L')
        t = f.along(p, LEGS[side])
        t = np.where((p[:, 2] < 0.492) & (leg(p, side) > foot(p, side) - 0.002), 2, t)
        knee = smooth(0.80, 1.20, t)
        ankle = smooth(1.80, 2.0, t)
        out[f'Lår.{side}'] = mine * (1 - knee)
        out[f'Legg.{side}'] = mine * knee * (1 - ankle)
        out[f'Fot.{side}'] = mine * ankle
    return out


def limb(p, kind, side):
    return join(tube(p, LIMBS[kind, side], THICK[kind, side]), ends(p, kind, side), 0.025)


def trunk(p):
    q = p.copy()
    q[:, 1] *= 1.22  # litt flatere enn den er bred
    body = tube(q, [(0, 0, 0.625), (0, 0, 0.76), (0, 0.01, 0.89)], (0.166, 0.158, 0.156))
    for m in (-1, 1):  # brede skuldre og ryggmuskler
        body = join(body, ball(p, (m * 0.120, 0.012, 0.925), (0.085, 0.080, 0.070)), 0.05)
        body = join(body, ball(p, (m * 0.070, 0.070, 0.900), (0.080, 0.060, 0.100)), 0.05)
    return join(body, tube(p, [(0, 0.015, 0.95), (0, 0.005, 1.04)], (0.100, 0.085)), 0.05)


def tail(p):
    return tube(p, TAIL, (0.036, 0.040, 0.038, 0.034, 0.016))


def body_shape(p):
    d = join(trunk(p), tail(p), 0.03)
    for (kind, side) in LIMBS:
        d = join(d, limb(p, kind, side), 0.035)
    bare = skin(p)
    tufts = 0.016 * (noise(p, (44, 44, 13), 3) - 0.5) * (1 - bare)
    wrinkles = 0.0035 * (noise(p, (60, 60, 230), 2) - 0.5) * bare
    return d + tufts + wrinkles


def ear(p, m):
    q = p - vec(m * 0.188, 0.015, 1.178)
    d = ball(q, (0, 0, 0), (0.082, 0.032, 0.092))
    return f.cut(d, ball(q, (m * 0.004, -0.036, -0.002), (0.060, 0.030, 0.068)), 0.014)


def face_parts(p):
    """Den lille snuten, haken og knappenesen."""
    d = ball(p, (0, -0.116, 1.086), (0.058, 0.050, 0.038))
    d = join(d, ball(p, (0, -0.104, 1.056), (0.045, 0.044, 0.027)), 0.020)
    return join(d, button(p), 0.006)


def button(p):
    return ball(p, (0, -0.163, 1.107), (0.0185, 0.0125, 0.0120))


def lips(p):
    """Hvor langt et punkt er fra streken mellom leppene. Munnvikene går godt opp i et smil."""
    return np.abs(p[:, 2] - (1.070 + 9.0 * p[:, 0] ** 2)) + 9 * ((np.abs(p[:, 0]) > 0.050) | (p[:, 1] > -0.085))


CURLS = [[(0.0, -0.020, 1.300), (0.004, -0.040, 1.338), (0.006, -0.068, 1.352), (0.004, -0.086, 1.338)],
         [(0.018, 0.000, 1.298), (0.034, -0.008, 1.332), (0.050, -0.026, 1.342)],
         [(-0.018, 0.000, 1.298), (-0.032, 0.004, 1.334), (-0.050, -0.006, 1.346)]]


def head_shape(p):
    d = ball(p, (0, 0.010, 1.172), (0.148, 0.140, 0.138))
    for m in (-1, 1):
        d = join(d, ear(p, m), 0.018)
        d = join(d, ball(p, (m * 0.080, -0.072, 1.094), (0.054, 0.048, 0.044)), 0.035)   # runde kinn
    for line in CURLS:  # en liten hårtust
        d = join(d, tube(p, line, (0.021, 0.015, 0.010, 0.005) if len(line) == 4 else (0.018, 0.012, 0.005)), 0.012)
    d = join(d, face_parts(p), 0.026)
    for m in (-1, 1):
        d = f.cut(d, ball(p, (m * EYE[0], EYE[1] - 0.012, EYE[2]), (BIG - 0.003, BIG, BIG - 0.003)), 0.010)
        d = f.cut(d, ball(p, (m * 0.0075, -0.177, 1.104), (0.0032, 0.0050, 0.0028)), 0.002)
    d = d + 0.0060 * smooth(0.0050, 0.0010, lips(p))
    bare = face(p)
    return d + 0.0010 * (noise(p, 120, 2) - 0.5) * bare + 0.013 * (noise(p, (46, 46, 20), 3) - 0.5) * (1 - bare)


def face(p):
    """Det lyse ansiktet er formet som et hjerte: en bue over hvert øye, og rundt kinn og hake."""
    x = np.abs(p[:, 0])
    eye = np.hypot((x - 0.056) / 0.070, (p[:, 2] - 1.170) / 0.072)
    low = np.hypot(x / 0.112, (p[:, 2] - 1.095) / 0.066)
    return smooth(1.05, 0.95, np.minimum(eye, low) + 0.10 * (noise(p, 50, 2) - 0.5)) * (p[:, 1] < -0.02)


def soft(p):
    """Lys, varm hud i ansiktet og ørene."""
    return f.mix(vec(0.70, 0.60, 0.53), vec(0.86, 0.77, 0.69), noise(p, 22, 3))


def hide(p, tint=(0.60, 0.51, 0.47)):
    """Mørk, litt skinnende hud med rynker og flekker."""
    c = f.mix(vec(*tint) * 0.55, vec(*tint) * 1.15, noise(p, 26, 3))
    c = f.mix(c, vec(*tint) * 0.45, 0.55 * smooth(0.58, 0.72, noise(p, (55, 55, 200), 2)))
    return c


def fur(p, dark, light, way=(60, 60, 11)):
    hair = noise(p, way, 3)
    fine = noise(p + 5, (190, 190, 24), 2)
    return f.mix(vec(*dark), vec(*light), smooth(0.25, 0.75, 0.6 * hair + 0.4 * fine))


def panel(p):
    """Den grå magen, med blå kant rundt."""
    q = np.stack([np.abs(p[:, 0]) - 0.075, np.abs(p[:, 2] - 0.735) - 0.165], 1)
    d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.032
    d = d + 0.012 * (noise(p, 60, 2) - 0.5)
    return smooth(0.004, -0.006, d) * (p[:, 1] < -0.03)


BLUE = ((0.035, 0.17, 0.42), (0.26, 0.58, 0.92))
GREY = ((0.42, 0.42, 0.43), (0.70, 0.70, 0.69))


def body_colour(p, n, open_):
    c = fur(p, *BLUE)
    c = f.mix(c, fur(p, *GREY), panel(p) * (trunk(p) < 0.02))
    c = f.mix(c, hide(p), skin(p))
    return c * (open_ ** 0.6 * (0.86 + 0.14 * n[:, 2]))[:, None]


def head_colour(p, n, open_):
    c = fur(p, *BLUE)
    c = f.mix(c, soft(p), face(p))
    front = p[:, 1] < -0.03
    for m in (-1, 1):
        cheek = np.hypot((p[:, 0] - m * 0.092) / 0.034, (p[:, 2] - 1.090) / 0.026)
        c = f.mix(c, vec(0.90, 0.52, 0.47), 0.50 * smooth(1.1, 0.1, cheek) * front)
        inner = np.hypot((p[:, 0] - m * 0.192) / 0.060, (p[:, 2] - 1.176) / 0.068)
        c = f.mix(c, f.mix(soft(p), vec(0.86, 0.54, 0.50), 0.45), smooth(1.0, 0.82, inner) * (p[:, 1] < 0.012))
        rim = np.hypot(p[:, 0] - m * EYE[0], p[:, 2] - EYE[2]) / BIG
        c = f.mix(c, vec(0.30, 0.22, 0.20), 0.65 * smooth(1.10, 0.96, rim) * (p[:, 1] < -0.07))
    c = f.mix(c, vec(0.30, 0.17, 0.16), 0.85 * smooth(0.0065, 0.0020, lips(p)))
    c = f.mix(c, vec(0.16, 0.11, 0.12), smooth(0.0030, 0.0005, button(p)))
    return c * (open_ ** 0.45 * (0.90 + 0.10 * n[:, 2]))[:, None]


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
        z = p[:, 2] - line[2][2]
        lines = fingers(side)
        far = [np.min([ball(p, q, (0.001,) * 3) for q in points], 0) for points in ([np.linspace(l[i], l[i + 1], 7)[j] for l in lines[:4] for i in range(3) for j in range(7)], [np.linspace(lines[4][i], lines[4][i + 1], 7)[j] for i in range(2) for j in range(7)])]
        thumb = smooth(-0.004, 0.004, far[0] - far[1]) * smooth(-0.022, -0.040, z)
        bent, tip = smooth(-0.056, -0.078, z) * (1 - thumb), smooth(-0.096, -0.116, z)
        out[f'{c}.{side}'] = w * last * (1 - thumb - bent)
        out[f'Fingre.{side}'] = w * last * bent * (1 - tip)
        out[f'Tupper.{side}'] = w * last * bent * tip
        out[f'Tommel.{side}'] = w * last * thumb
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
    lean = n * 0.30 + down * 1.0 + 0.22 * rng.normal(size=n.shape)
    lean /= np.linalg.norm(lean, axis=1, keepdims=True)
    side = np.cross(lean, n)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    size = longest * rng.uniform(0.5, 1, (len(root), 1))
    root = root - n * 0.003
    points = np.stack([root - side * 0.0024, root + side * 0.0024, root + lean * size], 1).reshape(-1, 3).astype(np.float32)
    faces = np.arange(len(points)).reshape(-1, 3)
    return points, faces, np.repeat(spot, 3, 0), np.repeat(root, 3, 0).astype(np.float32), np.repeat(n, 3, 0)


def furry(name, shape, colour, low, high, step, triangles, size, hairs, keep, longest=0.030):
    points, faces = f.surface(shape, low, high, step)
    body = f.make_mesh(name, points, faces, triangles)
    image = f.picture(f'Pels {name}', f.paint(body, size, shape, colour))
    look = f.material(f'Pels {name}', image=image, rough=0.9)
    body.data.materials.append(look)
    points, faces, spots, roots, normals = hair(body, shape, hairs, keep, longest)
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
    """Store, runde og snille øyne: hvitt ytterst, varm gyllenbrun iris, stor pupill og et lite lysglimt."""
    points, faces, spots = [], [], []
    rings, around, big = 26, 40, BIG
    for m in (-1, 1):
        first = len(points)
        middle = Vector((m * EYE[0], EYE[1], EYE[2]))
        look = Vector((m * 0.04, -1, 0.03)).normalized()   # ser så vidt innover, så blikket møter deg
        side = look.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(look)
        glints = [((side * 0.30 + up * 0.38 + look).normalized(), 0.200), ((side * -0.26 - up * 0.30 + look).normalized(), 0.095)]
        for i in range(rings + 1):
            t = i / rings * pi * 0.60
            for k in range(around):
                w = k / around * 2 * pi
                way = look * cos(t) + (side * cos(w) + up * sin(w)) * sin(t)
                points.append(tuple(middle + way * big))
                stripe = 0.85 + 0.15 * sin(w * 11) * sin(w * 5 + 1)
                c = (0.012, 0.010, 0.010) if t < 0.60 else tuple(v * stripe for v in (0.46, 0.25, 0.09)) if t < 0.92 else (0.16, 0.09, 0.05) if t < 1.00 else (0.90, 0.88, 0.84) if t < 1.25 else (0.55, 0.50, 0.46)
                if any(way.angle(g) < r for g, r in glints):
                    c = (1.0, 1.0, 1.0)
                if way.z > 0.70 or way.z < -0.90:   # øyelokkene, som gjør blikket mykt
                    c = (0.66, 0.56, 0.50) if way.z > 0.76 or way.z < 0 else (0.13, 0.08, 0.08)
                spots.append(c)
        for i in range(rings):
            for k in range(around):
                a, b = first + i * around + k, first + i * around + (k + 1) % around
                faces += [(a, a + around, b), (b, a + around, b + around)]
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
        # Fingrene og tommelen, så hånden kan lukke seg rundt sverdet og blasteren.
        lines = fingers(side)
        k1, k2, k3 = (np.mean([line[i] for line in lines[:4]], 0) for i in (0, 1, 3))
        bone(f'Fingre.{side}', k1, k2, f'{n3}.{side}')
        bone(f'Tupper.{side}', k2, k3, f'Fingre.{side}')
        bone(f'Tommel.{side}', lines[4][0], lines[4][2], f'{n3}.{side}')
    for side, (a, b, c) in LEGS.items():
        bone(f'Lår.{side}', a, b, 'Hofte')
        bone(f'Legg.{side}', b, c, f'Lår.{side}')
        bone(f'Fot.{side}', c, (c[0], c[1] - 0.11, 0.455), f'Legg.{side}')
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def rest(length):
    """Hviler på hendene."""
    out = {}
    for i in range(5):
        a = sin(i / 4 * 2 * pi)
        out[length * i / 4] = {'Bryst': (1.5 * a, 0, 0), 'Hode': (-1.5 * a, 0, 3 * a), 'hånd.L': (0.30, -0.16, 0.14), 'hånd.R': (-0.30, -0.16, 0.14)}
    return out


def drag(length, apart):
    """Drar seg fram med armene. apart er hvor mye hendene er i utakt: 0,5 er annenhver."""
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (6 + 4 * sin(2 * w if apart > 0.3 else w), 0, 0), 'Bryst': (4, 0, 10 * cos(w) if apart > 0.3 else 0),
                'Hode': (-8, 0, 0), 'flytt': (0, 0, 0.02 + 0.02 * sin(2 * w if apart > 0.3 else w))}
        for side, m, phase in (('L', 1, 0), ('R', -1, apart)):
            u = (t + phase) % 1
            if u < 0.55:  # hånden står på gulvet og kroppen dras forbi
                y, z = -0.46 + 0.62 * u / 0.55, 0.14
            else:         # hånden kastes fram igjen
                k = (u - 0.55) / 0.45
                y, z = 0.16 - 0.62 * (0.5 - 0.5 * cos(pi * k)), 0.14 + 0.20 * sin(pi * k)
            pose[f'hånd.{side}'] = (m * 0.25, y, z)
        out[length * t] = pose
    return out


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
Bein og Stubber er to deler som ligger oppå hverandre her. Spillet viser bare den ene. Skjul den andre med øyet til høyre.
Ikke gi nytt navn til knokler, bevegelser eller delene som heter Hodet, Bein eller Stubber. Figuren skal stå midt på gulvet og se mot -Y.
"""


def main():
    s.clean()
    rig = skeleton()
    rig.show_in_front = False

    body, strands, roots = furry('Kropp', body_shape, body_colour, (-0.46, -0.22, -0.02), (0.46, 0.46, 1.06), 0.0065, 8000, 1024, 3200,
                                 lambda p: (panel(p) < 0.5) & (p[:, 2] > 0.09) & (skin(p) < 0.4) & ~((np.abs(p[:, 0]) > 0.29) & (p[:, 2] < 0.44)))
    f.bind(body, rig, body_weights(f.points_of(body.data)))
    f.bind(strands, rig, body_weights(roots))

    legs, strands, roots = furry('Bein', legs_shape, legs_colour, (-0.27, -0.26, 0.42), (0.27, 0.10, 0.68), 0.005, 3200, 512, 1100, lambda p: (sole(p) < 0.3) & (p[:, 2] > 0.49))
    f.bind(legs, rig, legs_weights(f.points_of(legs.data)))
    f.bind(strands, rig, legs_weights(roots))
    stubs, strands, roots = furry('Stubber', stubs_shape, stubs_colour, (-0.33, -0.34, 0.42), (0.33, 0.12, 0.66), 0.0042, 4200, 1024, 700, lambda p: thigh(p)[0] < WRAPPED + 0.01)
    for part, p in ((stubs, f.points_of(stubs.data)), (strands, roots)):
        f.bind(part, rig, {'Lår.L': (p[:, 0] > 0) * 1.0, 'Lår.R': (p[:, 0] <= 0) * 1.0})

    def outside_face(p):
        return (face(p) < 0.3) & (np.hypot((np.abs(p[:, 0]) - 0.192) / 0.064, (p[:, 2] - 1.176) / 0.072) > 1)

    head, strands, roots = furry('Hodet', head_shape, head_colour, (-0.30, -0.24, 0.98), (0.30, 0.18, 1.39), 0.005, 5600, 1024, 1300, outside_face, 0.017)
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
    # Hodet gjøres større til slutt, og øynene havner i øyehøyden spillet bruker.
    for part in (head, strands, look):
        points = f.points_of(part.data)
        middle = vec(0, 0.010, EYE[2])
        part.data.vertices.foreach_set('co', ((points - middle) * HEAD + vec(0, 0.010, EYES)).astype(np.float32).ravel())
        part.data.update()
    for part in (head, strands, look):
        f.bind(part, rig, {'Hode': np.ones(len(part.data.vertices))})

    # Setter figuren ned på gulvet.
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.transform.translate(value=(0, 0, -SEAT))
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)

    s.action(rig, 'Stå', with_tail(rest(72), 72, 9))
    s.action(rig, 'Gå', with_tail(drag(26, 0.5), 26, 10))
    s.action(rig, 'Løp', with_tail(drag(18, 0.08), 18, 14))
    lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA'))
    lamp.location = (0.9, -1.6, 1.9)
    lamp.rotation_euler = (Vector((0, 0, 0.7)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy = 45
    bpy.context.scene.collection.objects.link(lamp)
    bpy.context.scene.frame_end = 72
    s.note(HELP)
    s.save(OUT)


main()
