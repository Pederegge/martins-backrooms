"""Bygger den nye utgaven av vakten: grå hud, slitt stål, lær og tøy i stedet for blank lilla og blått.

Skjelettet, spydet og målene er de samme som i lag_vakt.py, så alt som bruker vakten, virker som før.
Kjør: python lag_vakt2.py <vakt-2.blend>
"""
from math import cos, pi, sin

import cv2
import numpy as np

import form as f
import lag_vakt as v
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

TRIANGLES = 8600

PALE, ASH, DUSK = vec(0.50, 0.46, 0.46), vec(0.33, 0.30, 0.33), vec(0.15, 0.13, 0.17)
STEEL, BARE, SOOT = vec(0.125, 0.133, 0.150), vec(0.46, 0.45, 0.42), vec(0.045, 0.045, 0.050)
RUST, LEATHER, CLOTH, DUST = vec(0.27, 0.15, 0.085), vec(0.200, 0.135, 0.090), vec(0.185, 0.125, 0.140), vec(0.36, 0.32, 0.26)
LIFT = 1.4  # så mye lysere males alt, for i spillet er det mørkt nesten overalt
BONE = vec(0.62, 0.57, 0.45)

HELMET = ((0, 0.050, 1.840), (0.156, 0.212, 0.168))


# --- Formen ---

def legs(p):
    d = np.full(len(p), 9, np.float32)
    for m in (-1, 1):
        a, b, c = v.leg(m)
        one = tube(p, [a, b, c], (0.094, 0.060, 0.044))
        one = join(one, ball(p, (m * 0.150, 0.045, 0.36), (0.058, 0.066, 0.135)), 0.05)  # legg
        one = join(one, ball(p, (m * 0.128, -0.035, 0.74), (0.082, 0.082, 0.165)), 0.05)  # lår
        for k in (-1, 0, 1):
            one = join(one, tube(p, [(m * 0.160, 0.03, 0.07), (m * 0.160 + 0.050 * k, -0.10, 0.050), (m * 0.160 + 0.078 * k, -0.195, 0.030)], (0.050, 0.040, 0.026)), 0.03)
            one = np.minimum(one, tube(p, [(m * 0.160 + 0.078 * k, -0.195, 0.034), (m * 0.160 + 0.086 * k, -0.245, 0.012)], (0.017, 0.003)))  # klo
        d = np.minimum(d, one)
    return d


def arms(p):
    d = tube(p, v.SPEAR, (0.066, 0.050, 0.036))
    d = join(d, ball(p, (-0.31, 0.015, 1.27), (0.066, 0.064, 0.105)), 0.04)
    d = join(d, ball(p, (-0.392, -0.02, 1.06), (0.054, 0.056, 0.085)), 0.04)
    d = join(d, ball(p, v.GRIP, (0.050, 0.056, 0.060)), 0.03)
    for i in range(3):
        d = join(d, tube(p, [(-0.455, -0.17, 0.898 - 0.034 * i), (-0.430, -0.222, 0.898 - 0.034 * i), (-0.378, -0.215, 0.898 - 0.034 * i)], (0.019, 0.019, 0.014)), 0.006)
    d = join(d, tube(p, [(-0.375, -0.14, 0.87), (-0.352, -0.19, 0.90), (-0.385, -0.225, 0.915)], (0.020, 0.018, 0.013)), 0.008)
    return np.minimum(d, tube(p, v.WHIP, v.WHIP_R))


def body(p):
    x, y, z = p.T
    d = v.torso(p)
    for m in (-1, 1):
        d = join(d, tube(p, [(m * 0.03, 0.04, 1.55), (m * 0.13, 0.055, 1.47), (m * 0.22, 0.02, 1.42)], (0.045, 0.050, 0.040)), 0.05)  # nakken går ut i skuldrene
        for i in range(3):
            d = join(d, ball(p, (m * 0.042, -0.092 - 0.004 * i, 1.185 - 0.060 * i), (0.036, 0.022, 0.026)), 0.02)  # mage
    d = join(d, join(legs(p), arms(p), 0.02), 0.05)
    return join(d, v.head(p), 0.03)


def plate(p, centre, outer, thick, keep):
    return v.shell(p, centre, outer, thick, keep)


def helmet(p):
    """Hjelmen dekker issen, har en kam midt på og to plater ned langs kinnene. Ansiktet er bart."""
    x, y, z = p.T
    centre, outer = HELMET
    edge = 1.868 + 0.10 * np.abs(x) - 0.10 * smooth(-0.05, 0.12, y)      # lav i nakken, høyere over øynene
    d = plate(p, centre, outer, 0.020, edge - z)
    d = np.minimum(d, np.maximum(np.abs(x) - 0.012, np.maximum(ball(p, (0, 0.06, 1.862), (0.03, 0.245, 0.205)), 1.90 - z)))
    # Et bryn av stål rett over øynene.
    d = np.minimum(d, tube(p, [(-0.138, -0.060, 1.900), (-0.078, -0.143, 1.893), (0, -0.170, 1.868), (0.078, -0.143, 1.893), (0.138, -0.060, 1.900)], (0.012, 0.017, 0.021, 0.017, 0.012)))
    for m in (-1, 1):
        cheek = plate(p, (m * 0.02, 0.0, 1.76), (0.140, 0.172, 0.235), 0.018, np.maximum(np.maximum(-0.085 - 0.10 * (z - 1.75) - y, y - 0.075), np.maximum(1.60 + 0.6 * np.maximum(y, 0) - z, z - 1.90)))
        d = np.minimum(d, np.maximum(cheek, 0.075 - m * x))
        d = np.minimum(d, ball(p, (m * 0.152, 0.040, 1.850), (0.018, 0.026, 0.026)))   # hengslet
    return d


def armour(p):
    x, y, z = p.T
    # Brystplaten i to deler, med kjøl, og tre bånd over magen som går over hverandre.
    keel = np.stack([x, y + 0.040 * smooth(0.12, 0.0, np.abs(x)), z], 1)
    d = plate(keel, (0, 0.005, 1.335), (0.246, 0.186, 0.190), 0.024, np.maximum(np.maximum(1.245 + 0.10 * np.abs(x) - z, z - 1.452 - 0.22 * np.abs(x)), np.abs(x) - 0.215))
    d = cut(d, np.abs(x) - 0.0035 + 9 * (y > 0) + 9 * (np.abs(z - 1.36) > 0.07), 0.004)
    for i in range(3):
        top = 1.262 - 0.066 * i
        big = 0.004 * i
        d = np.minimum(d, plate(keel, (0, 0.005, top - 0.03), (0.182 - 0.010 * i + big, 0.142 + big, 0.20), 0.016, np.maximum(top - 0.076 - z, z - top)))
    # Krage rundt halsen.
    d = np.minimum(d, np.maximum(np.abs(np.hypot(x / 1.12, (y - 0.035) / 1.02) - 0.122 - 0.25 * (z - 1.47)) - 0.010, np.abs(z - 1.478 - 0.20 * np.maximum(y, 0)) - 0.036))
    for m in (-1, 1):
        # Tre plater over hver skulder. Den øverste har en rygg.
        for i in range(3):
            c = (m * (0.262 + 0.022 * i), 0.008, 1.402 - 0.062 * i)
            d = np.minimum(d, plate(p, c, (0.128 - 0.010 * i, 0.128 - 0.008 * i, 0.108), 0.019, np.maximum(c[2] - 0.012 - z + 0.30 * (np.abs(x) - 0.26), 0.150 - m * x)))
        d = np.minimum(d, tube(p, [(m * 0.215, -0.02, 1.500), (m * 0.290, 0.01, 1.522), (m * 0.372, 0.03, 1.470)], (0.010, 0.014, 0.007)))
        # Leggskinner med knebeskytter.
        d = np.minimum(d, plate(p, (m * 0.155, 0.005, 0.30), (0.086, 0.100, 0.205), 0.018, y + 0.012))
        d = np.minimum(d, plate(p, (m * 0.150, -0.020, 0.520), (0.082, 0.088, 0.075), 0.018, y + 0.035))
    # Underarmen har en skinne, med to remmer.
    d = np.minimum(d, np.maximum(np.abs(tube(p, [(-0.372, 0.045, 1.115), (-0.405, -0.075, 0.955)], (0.064, 0.052))) - 0.008, 0.005 - (x * -0.9 + y * 0.35 - 0.345)))
    return np.minimum(d, helmet(p))


def straps(p):
    """Lær: beltet, remmen over brystet, remmene på leggene og bandasjen på tentakkelen."""
    x, y, z = p.T
    d = np.maximum(np.abs(np.hypot(x / 1.05, (y - 0.005) / 0.93) - 0.160) - 0.015, np.abs(z - 1.010 - 0.05 * x) - 0.030)
    around = np.abs(np.hypot(x, (y - 0.005) * 1.28) - 0.246) - 0.010
    for m in (-1, 1):
        shin = np.hypot(x - m * 0.153, y - 0.008)
        for h in (0.40, 0.24):
            d = np.minimum(d, np.maximum(np.abs(shin - (0.068 + 0.05 * (h - 0.24))) - 0.010, np.abs(z - h) - 0.017))
    whip = tube(p, v.WHIP[:3], [r + 0.009 for r in v.WHIP_R[:3]])
    t = f.along(p, v.WHIP[:3])
    d = np.minimum(d, np.maximum(whip, np.abs(t - 1.0) - 0.20))
    pouch = np.abs(np.stack([x - 0.150, y + 0.085, z - 0.955], 1)) - vec(0.036, 0.024, 0.044)
    d = np.minimum(d, np.linalg.norm(np.maximum(pouch, 0), axis=1) + np.minimum(pouch.max(1), 0) - 0.012)
    return d


def cloth(p):
    """Et skjørt av tungt, revet tøy: et langt stykke foran og bak, og kortere fliker på sidene."""
    x, y, z = p.T
    a = np.arctan2(x, -y)
    low = smooth(1.0, 0.5, z)
    folds = 0.010 * np.sin(a * 13 + 2.0 * np.sin(a * 3)) * smooth(1.0, 0.8, z)
    r = np.hypot(x / 1.04, y / 0.96) - (0.150 + 0.115 * low ** 0.8 + folds)
    front, back = np.abs(a) < 0.62, np.abs(a) > pi - 0.75
    end = np.where(front, 0.46, np.where(back, 0.42, 0.66)) + 0.045 * (noise(np.stack([a * 0.5, 0 * a, 0 * a], 1), 9, 2) - 0.5) * 2 + 0.020 * np.abs(np.sin(a * 9))
    split = 0.055 * smooth(0.93, 0.70, z) - np.minimum(np.abs(np.abs(a) - 0.66), np.minimum(np.abs(np.abs(a) - 1.45), np.abs(np.abs(a) - 2.32))) * 0.20
    return np.maximum(np.maximum(np.abs(r) - 0.0085, np.maximum(end - z, z - 1.0)), split)


def shape(p):
    d = np.minimum(body(p) + 0.005 * (noise(p, 14, 3) - 0.5), armour(p) + 0.003 * (noise(p, 24, 2) - 0.5))
    return np.minimum(np.minimum(d, straps(p)), cloth(p))


# --- Fargene ---

def rough(p):
    fold = np.abs(noise(p, (34, 34, 50), 3) - 0.5)
    return -0.0026 * smooth(0.10, 0, fold) + 0.0022 * noise(p, 130, 2)


def dents(p):
    line = np.abs(noise(p, (9, 9, 60), 2) - 0.5)
    return 0.0050 * noise(p, 26, 2) - 0.0012 * smooth(0.02, 0, line) + 0.0008 * noise(p, 190, 1)


def weave(p):
    x, y, z = p.T
    return 0.0010 * np.sin(z * 900) * np.sin(np.arctan2(x, -y) * 190) + 0.006 * noise(p, (16, 16, 5), 3)


def hide(p):
    return 0.0040 * noise(p, 45, 3) + 0.0014 * noise(p, 210, 1)


def edges(shape_, p, n, h=0.012):
    """Kanter og hjørner stikker ut. Der er malingen slitt bort."""
    return np.clip(shape_(p - n * h) / h + 1.0, 0, 1)


def skin(p, n, open_):
    x, y, z = p.T
    blot = noise(p, 6, 3)
    c = f.mix(ASH, PALE, 0.55 * smooth(0.42, 0.66, blot))
    c = f.mix(c, DUSK, 0.80 * smooth(0.48, 0.68, noise(p + 13, 10, 3)))
    c = f.mix(c, vec(0.40, 0.25, 0.27), 0.30 * smooth(0.60, 0.72, noise(p + 5, 17, 2)))            # rødt under huden
    vein = np.abs(noise(p + 21, (12, 12, 7), 3) - 0.5)
    c = f.mix(c, vec(0.19, 0.20, 0.27), 0.55 * smooth(0.030, 0.006, vein))
    c = f.mix(c, DUSK * 0.8, 0.55 * smooth(0.55, 0.20, z))
    c = c * v.lit(p, n, rough)[:, None]

    near = tube(p, v.WHIP, v.WHIP_R) < 0.02
    if near.any():
        t = f.along(p[near], v.WHIP)
        base = c[near]
        kept = v.suckers(p[near], base, v.WHIP, v.WHIP_R, vec(-0.35, -0.9, -0.2), 2.6)
        grey = kept @ vec(0.3, 0.5, 0.2)
        c[near] = 0.35 * base + 0.65 * (grey[:, None] * vec(1.12, 0.98, 0.94)) * (1 - 0.25 * smooth(2.5, 4, t))[:, None]

    for e in v.EYES:
        q = np.linalg.norm((p - vec(*e)) / vec(*v.EYE), axis=1)
        front = y < e[1] + 0.02
        c = f.mix(c, vec(0.050, 0.030, 0.040), 0.85 * smooth(1.75, 1.10, q) * front)
        iris = np.hypot(x - e[0], (z - e[2]) * 0.9) / v.EYE[0]
        rays = noise(np.stack([np.arctan2(z - e[2], x - e[0]) * 0.9, iris * 0.2, 0 * x], 1), 9, 2)
        eye = f.mix(vec(0.50, 0.40, 0.13), vec(0.13, 0.075, 0.030), smooth(0.25, 0.95, iris + 0.5 * (rays - 0.5)))
        eye = f.mix(eye, vec(0.004, 0.004, 0.006), smooth(1.25, 0.9, np.hypot((x - e[0]) / 0.0070, (z - e[2]) / 0.040)))
        c = f.mix(c, eye / LIFT, smooth(1.10, 1.04, q) * front)
    gap = np.linalg.norm((np.stack([x, y, z + 5.5 * x * x], 1) - vec(0, -0.130, 1.625)) / vec(0.112, 0.115, 0.084), axis=1)
    c = f.mix(c, vec(0.26, 0.13, 0.14), 0.6 * smooth(1.35, 1.10, gap) * (y < -0.05))
    c = f.mix(c, f.mix(vec(0.015, 0.006, 0.010), vec(0.17, 0.055, 0.065), smooth(-0.07, -0.15, y)), smooth(1.12, 0.98, gap) * (y > -0.17))
    claw = (z < 0.055) & (y < -0.19)
    c = f.mix(c, vec(0.10, 0.085, 0.075), 0.9 * claw)

    flesh, steel, strap, rag = body(p), armour(p), straps(p), cloth(p)
    least = np.minimum(np.minimum(flesh, steel), np.minimum(strap, rag))
    grime = smooth(0.45, 0.70, noise(p + 31, 8, 3))

    on = steel < least + 0.0025
    if on.any():
        q, m = p[on], n[on]
        worn = edges(armour, q, m, 0.007)
        metal = f.mix(STEEL * 0.72, STEEL * 1.35, smooth(0.30, 0.72, noise(q, (10, 10, 4), 3)))
        metal = f.mix(metal, RUST, 0.62 * smooth(0.52, 0.70, noise(q + 3, 13, 3)) * (1 - worn))
        scratch = smooth(0.018, 0.004, np.abs(noise(q + 9, (7, 7, 70), 2) - 0.5)) * smooth(0.45, 0.6, noise(q + 4, 9, 2))
        metal = f.mix(metal, BARE, np.clip(0.80 * smooth(0.45, 0.85, worn + 0.35 * (noise(q, 40, 2) - 0.5)) + 0.55 * scratch, 0, 1))
        metal *= v.lit(q, m, dents)[:, None] * (0.70 + 0.55 * np.clip(m[:, 2], 0, 1))[:, None]
        # Nagler langs kanten på brystplaten og hjelmen.
        for a in np.linspace(-1.1, 1.1, 9):
            for r, h, big in ((0.215, 1.268, 0.0075), (0.165, 1.905, 0.0060)):
                spot = np.linalg.norm(q - vec(r * sin(a), -r * 0.80 * cos(a) + (0.03 if h > 1.8 else 0), h + (0.014 * abs(sin(a)))), axis=1)
                metal = f.mix(metal, BARE * 0.95, smooth(big, big * 0.6, np.hypot(np.arctan2(q[:, 0], -q[:, 1] + 0.03) - a, (q[:, 2] - h) / 0.2) * 0.2) * (q[:, 1] < 0.05))
                metal = f.mix(metal, SOOT, 0.7 * smooth(0.012, 0.009, spot) * smooth(0.006, 0.009, spot))
        c[on] = metal
    on = strap < least + 0.0015
    if on.any():
        q, m = p[on], n[on]
        hidden = f.mix(LEATHER * 0.60, LEATHER * 1.25, smooth(0.3, 0.7, noise(q, 20, 3)))
        hidden = f.mix(hidden, LEATHER * 2.0, 0.55 * edges(straps, q, m, 0.008))
        c[on] = hidden * v.lit(q, m, hide)[:, None]
        buckle = np.maximum(np.abs(np.abs(q[:, 0]) - 0.0) - 0.034, np.abs(q[:, 2] - 1.010) - 0.026)
        c[on] = f.mix(c[on], BARE * 0.8, 0.95 * (buckle < 0) * (np.maximum(np.abs(q[:, 0]) - 0.022, np.abs(q[:, 2] - 1.010) - 0.015) > 0) * (q[:, 1] < 0))
    on = rag < least + 0.0015
    if on.any():
        q, m = p[on], n[on]
        rags = f.mix(CLOTH * 0.62, CLOTH * 1.30, smooth(0.3, 0.7, noise(q, (9, 9, 3), 3)))
        rags = f.mix(rags, DUST * 0.62, 0.65 * smooth(0.74, 0.46, q[:, 2] + 0.12 * (noise(q, 12, 2) - 0.5)))
        c[on] = rags * v.lit(q, m, weave)[:, None]
    # Støv nederst, og skitt i alle folder.
    c = f.mix(c, DUST * 0.7, 0.45 * smooth(0.34, 0.02, z) * (0.4 + 0.6 * grime))
    c = f.mix(c, SOOT, 0.30 * grime * (1 - open_))
    return LIFT * c * (open_ ** 1.15 * (0.80 + 0.20 * n[:, 2]))[:, None]


# --- Løse deler ---

def bits():
    out = v.bits()
    x, y = v.GRIP[:2]
    for i, (point, colour) in enumerate(zip(out.points, out.colours)):
        if out.bones[i] != 'Hånd.R':
            grey = float(np.mean(colour))
            out.colours[i] = BONE * min(1.25, 0.35 + grey)
            continue
        away = np.hypot(point[0] - x, point[1] - y)
        if point[2] < 1.79 and away < 0.024:
            out.colours[i] = vec(0.115, 0.085, 0.062) * (1.0 + 0.5 * (i % 2))       # treskaft
        elif point[2] < 1.87 and away < 0.032:
            out.colours[i] = LEATHER * 0.9
        else:
            out.colours[i] = BARE * (0.55 if away < 0.016 and abs(point[1] - y) > 0.004 else 1.05)  # stål med lys egg
    return out


# --- Vekter og bevegelser ---

def weights(p):
    w = v.weights(p)
    x, y, z = p.T
    loose = (cloth(p) < np.minimum(np.minimum(body(p), armour(p)), straps(p)) + 0.004) & (z < 0.985)
    # Det v.weights kaller skjørtet, er fra den gamle formen. Der er det beina som teller nå.
    leg_ = (z < 0.93) & (np.abs(x) < 0.29) & ~loose
    if leg_.any():
        near = {}
        for m, side in ((1, 'L'), (-1, 'R')):
            a, b, c = v.leg(m)
            mine = (x * m > 0).astype(np.float32)
            for name, one, two in ((f'Lår.{side}', a, b), (f'Legg.{side}', b, c), (f'Fot.{side}', c, (c[0], -0.18, 0.03))):
                near[name] = mine / (np.maximum(tube(p, [one, two], (0.05, 0.05)), 0.001) + 0.012) ** 4
        near['Hofte'] = 1 / (np.maximum(tube(p, [(0, 0, 0.92), (0, 0, 1.08)], (0.13, 0.13)), 0.001) + 0.012) ** 4
        total = sum(near.values())
        for name in w:
            w[name] = np.where(leg_, near.get(name, 0) / total if name in near else 0, w[name])
    sway = 0.85 * smooth(0.97, 0.62, z)
    side = smooth(-0.10, 0.10, x)
    for name in w:
        w[name] = np.where(loose, 0, w[name])
    w['Hofte'] = np.where(loose, 1 - sway, w['Hofte'])
    w['Lår.L'] = np.where(loose, sway * side, w['Lår.L'])
    w['Lår.R'] = np.where(loose, sway * (1 - side), w['Lår.R'])
    return w


def run(length, reach, lift, lean, carries=False):
    """Løp med tyngde: han faller ned i steget, skuldrene går imot hoftene, og hodet holder seg rolig."""
    out = {}
    for i in range(25):
        t = i / 24
        w = 2 * pi * t
        drop = cos(2 * w + 1.2)
        kick = max(0, cos(2 * w + 0.4)) ** 2
        pose = {
            'Hofte': (lean * 0.5 + 3 * kick, 5 * sin(w), 11 * cos(w)), 'Rygg': (lean * 0.3, -2 * sin(w), -7 * cos(w)), 'Bryst': (lean * 0.3 + 3 * sin(2 * w), -2 * sin(w), -13 * cos(w)), 'Hode': (-lean * 0.95 - 2 * sin(2 * w), -2 * sin(w), 8 * cos(w)),
            'Kjeve': (10 + 7 * kick, 0, 0), 'flytt': (0.030 * sin(w), -0.05, -0.095 + 0.050 * drop),
            'fot.L': v.foot(t, reach, lift, 0.40), 'fot.R': v.foot(t + 0.5, reach, lift, 0.40)}
        if carries:
            # Tentakkelen ligger over det han bærer, og spydet holder han lavt.
            pose |= {'hånd': (-0.44, -0.12 + 0.13 * sin(w), 0.98 + 0.03 * drop), 'spyd': (64 + 8 * sin(w), 0, 10), 'Overarm.L': (-66 + 4 * drop, -14, 0), 'Underarm.L': (-74 - 4 * drop, 0, 0), 'Hånd.L': (-58, 0, 8), 'Tupp.L': (-40, 0, 14 * sin(w))}
        else:
            pose |= {'hånd': (-0.38, -0.12 + 0.10 * sin(w), 1.10 + 0.035 * drop), 'spyd': (76 + 5 * sin(2 * w), 0, 6 + 4 * sin(w)), **v.whip(w, 3.0, -22, 24)}
        out[length * t] = pose
    return out


def dazed():
    """Truffet i hodet: det slenger til siden, han vakler to skritt, tar seg til hodet, og så svikter knærne."""
    out = {}
    for frame, hit, hold, sway, sink in ((0, 0, 0, 0, 0), (2, 1, 0, 0.3, 0.1), (5, 0.7, 0.2, 1, 0.15), (9, 0.3, 0.8, 0.2, 0.2), (13, 0.1, 1, -0.9, 0.35), (17, 0, 1, -0.3, 0.65), (21, 0, 0.6, 0.5, 1), (24, 0, 0.3, 0.7, 1.15)):
        left, right = frame in (5, 17), frame in (9, 13)
        out[frame] = {
            'Hofte': (-8 * hit + 6 * sink, 9 * sway, 12 * hit), 'Rygg': (-7 * hit + 7 * sink, 5 * sway, 0), 'Bryst': (-10 * hit + 12 * sink, 8 * sway, 14 * hit - 8 * hold), 'Hode': (-20 * hit + 16 * sink, 26 * hit + 10 * sway, -26 * hit + 14 * sway),
            'Kjeve': (26 * hit + 12, 0, 0), 'flytt': (0.09 * sway, 0, -0.03 - 0.05 * hit - 0.20 * sink),
            'fot.L': (-0.10 + 0.10 * sway, 0.09 * left, 0), 'fot.R': (0.12 - 0.12 * sway, 0.09 * right, 0),
            # Spydet blir støtten hans.
            'hånd': (-0.44 - 0.06 * hit, -0.20 - 0.04 * sway, 1.02 - 0.10 * sink), 'spyd': (4 - 10 * hit + 10 * sink, -10 * hit - 9 * sway, 0),
            'Overarm.L': (-60 * hold - 20 * hit, -40 * hit - 16 * hold, 0), 'Underarm.L': (-78 * hold, -20 * hit, 0), 'Hånd.L': (-62 * hold, 0, 14 * sway), 'Tupp.L': (-50 * hold, 0, 20 * sway)}
    return out


HELP = v.HELP + '\nNytt i denne utgaven: Bær (løper med noen over skulderen) og Svimmel (vakler etter et slag i hodet).\n'


def main():
    s.clean()
    rig = v.skeleton()
    points, faces = f.surface(shape, (-0.62, -0.40, -0.02), (0.62, 0.44, 2.10), 0.0062)
    figure = f.make_mesh('Kropp', points, faces, TRIANGLES)
    image = cv2.resize(f.paint(figure, 2048, shape, skin), (1024, 1024), interpolation=cv2.INTER_AREA)
    figure.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.75))
    f.bind(figure, rig, weights(f.points_of(figure.data)))
    b = bits()
    f.bind(v.coloured('Tenner og spyd', b.points, b.faces, b.colours, 0.5), rig, v.one_each(b.bones))
    points, faces, bones = v.glow()
    keep = [i for i, b_ in enumerate(bones) if b_ == 'Hode']      # bare øynene lyser, ikke spydet
    faces = [q for q in faces if max(q) < len(keep)]
    mesh = f.make_mesh('Glød', points[:len(keep)], v.Faces(faces))
    mesh.data.materials.append(f.material('Glød', (0.70, 0.52, 0.16), glow=0.8, two_sided=True))
    f.bind(mesh, rig, v.one_each(bones[:len(keep)]))
    v.action(rig, 'Stå', v.stand(72))
    v.action(rig, 'Gå', v.walk(26, 0.27, 0.10, 6))
    v.action(rig, 'Jakt', run(15, 0.42, 0.22, 22))
    v.action(rig, 'Bær', run(15, 0.40, 0.19, 12, carries=True))
    v.action(rig, 'Angrep', v.attack())
    v.action(rig, 'Truffet', v.struck())
    v.action(rig, 'Svimmel', dazed())
    v.action(rig, 'Fall', v.fall())
    s.note(HELP)
    s.save(v.OUT)


if __name__ == '__main__':
    main()
