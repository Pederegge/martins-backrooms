"""Bygger det kjempestore romvesenet: hodet med tentakler, og armen det griper med.

I spillet er det mange ganger så stort som her, og står bak veggene i mørket.
Kjør: python lag_romvesen.py <romvesen.blend> [arm.blend]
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
from form import ball, cut, join, noise, smooth, tube, vec

HEAD, ARM = (os.path.abspath(p) for p in (*sys.argv[1:3], '')[:2])
MOUTH = (0, -0.40, 0.80)
CENTRE = (0.0, 0.815)          # midten av gapet, sett forfra: x og z
RIM = 0.108                    # så stort er gapet innenfor leppene
LIPS = 6                       # knokler rundt gapet, så det kan trekke seg sammen og vrenge seg
EYES = [(0.150, -0.300, 1.075, 0.066), (-0.150, -0.300, 1.075, 0.066), (0.232, -0.215, 0.965, 0.030), (-0.232, -0.215, 0.965, 0.030),
        (0.095, -0.262, 1.300, 0.026), (-0.095, -0.262, 1.300, 0.026)]


# --- Hodet ---

def tentacle(i):
    """Åtte tentakler henger rundt munnen. De ytterste er lengst."""
    side = -1 + 2 * i / 7
    long = 0.62 + 0.24 * abs(side) + 0.10 * ((i * 3) % 4) / 3
    x, y = np.sign(side) * abs(side) ** 0.6 * 0.215, -0.33 + 0.13 * abs(side) ** 1.5
    bend = 0.06 * sin(i * 2.4)
    return [(x * 0.8, y + 0.10, 0.78 + 0.08 * abs(side)), (x * 1.15, y - 0.07, 0.68 + 0.08 * abs(side)),
            (x * 1.35 + bend, y - 0.09, 0.70 - long * 0.40), (x * 1.45 - bend, y - 0.03, 0.70 - long * 0.72), (x * 1.55 - bend * 0.5, y - 0.11, 0.70 - long * 0.92)]


TENTACLES = [tentacle(i) for i in range(8)]
THICK = (0.050, 0.050, 0.038, 0.023, 0.006)


def tentacles(p):
    d = np.full(len(p), 9, np.float32)
    for t in TENTACLES:
        d = np.minimum(d, tube(p, t, THICK))
    return d


def skull(p):
    d = ball(p, (0, 0.16, 1.27), (0.335, 0.42, 0.40))
    d = join(d, ball(p, (0, 0.52, 1.12), (0.27, 0.36, 0.30)), 0.14)
    d = join(d, ball(p, (0, -0.10, 0.98), (0.265, 0.255, 0.26)), 0.10)
    for m in (-1, 1):
        # Brynene skrår ned mot midten. Det er det som gjør det sint.
        d = join(d, tube(p, [(m * 0.015, -0.320, 1.090), (m * 0.13, -0.318, 1.160), (m * 0.265, -0.165, 1.235)], (0.046, 0.054, 0.030)), 0.09)
        d = join(d, tube(p, [(m * 0.07, -0.310, 0.970), (m * 0.20, -0.245, 0.985), (m * 0.265, -0.05, 1.03)], (0.030, 0.036, 0.022)), 0.08)
        # Rygger bakover skallen.
        for k in range(3):
            d = join(d, tube(p, [(m * (0.05 + 0.09 * k), -0.24 + 0.08 * k, 1.42 + 0.05 * (2 - k)), (m * (0.09 + 0.11 * k), 0.15, 1.655 - 0.08 * k), (m * (0.07 + 0.08 * k), 0.62, 1.40 - 0.10 * k)], (0.018, 0.030, 0.014)), 0.05)
    for x, y, z, r in EYES:
        d = cut(d, ball(p, (x * 1.02, y - r * 0.9, z), (r * 1.25, r * 1.7, r * 0.86)), 0.03)
        d = join(d, ball(p, (x, y + r * 0.35, z), (r, r, r)), 0.004)
    return d


# --- Gapet ---
# En rund, våt sugemunn: hovne lepper som er rynket sammen, tre kranser med krokete tenner nedover svelget,
# og en tunge innerst med sitt eget lille gap.

def around(p):
    """Hvor langt fra midten av gapet, og i hvilken retning. Gapet er litt skjevt, og litt bredere enn det er høyt."""
    x, z = p[:, 0] - CENTRE[0], (p[:, 2] - CENTRE[1]) * 1.10
    a = np.arctan2(z, x)
    return np.hypot(x, z) - 0.007 * np.sin(2 * a + 0.6) - 0.005 * np.sin(3 * a + 2.1) - 0.004 * np.sin(5 * a), a


def throat(y):
    """Hvor vidt svelget er. Det smalner bakover, med ringer av muskler."""
    back = np.clip((y + 0.47) / 0.42, 0, 1)
    return RIM * (1 - 0.62 * back ** 0.8) - 0.006 * np.cos(back * 30) * smooth(0.05, 0.25, back)


def folds(a, r):
    """Rynkene rundt gapet: 0 nede i dem og 1 oppå. Noen er dype, og imellom ligger det mange små."""
    twist = a + 1.6 * (r - RIM)
    deep = np.abs(np.sin(twist * 6.5 + 1.1 * np.sin(2 * a + 1) + 0.7 * np.sin(5 * a)))
    fine = np.abs(np.sin(twist * 14.5 + 1.7 * np.sin(3 * a + 2) + 0.9 * np.sin(7 * a)))
    return np.minimum(deep, 0.30 + 0.75 * fine)


def lips(p, a, r):
    """Leppene er en hoven ring, delt i valker av dype rynker."""
    fold = folds(a, r)
    fat = 0.034 + 0.009 * np.sin(3 * a + 0.8) + 0.006 * np.sin(7 * a)
    outer = np.hypot((r - RIM - 0.030) / 1.15, p[:, 1] + 0.440) - fat
    inner = np.hypot(r - RIM - 0.004, (p[:, 1] + 0.462) / 1.1) - 0.017
    return join(outer, inner, 0.018) + 0.014 * (1 - smooth(0.0, 0.55, fold)) - 0.004 * fold + 0.004 * (noise(p, 60, 2) - 0.5)


def tongue(p):
    d = tube(p, TONGUE, (0.052, 0.040, 0.028, 0.034))
    for k in range(4):
        # Tuppen er spaltet i fire kjøttfulle fliker rundt et lite hull.
        w = k * pi / 2 + 0.5
        d = join(d, tube(p, [(0.012 * cos(w), -0.335, 0.800 + 0.012 * sin(w)), (0.032 * cos(w), -0.375, 0.798 + 0.030 * sin(w)), (0.022 * cos(w), -0.402, 0.798 + 0.020 * sin(w))], (0.018, 0.015, 0.006)), 0.012)
    return cut(d, ball(p, (0, -0.392, 0.798), (0.012, 0.050, 0.012)), 0.008)


TONGUE = [(0, 0.02, 0.79), (0, -0.14, 0.775), (0, -0.27, 0.785), (0, -0.345, 0.799)]


def gape(d, p):
    """Skjærer svelget ut av hodet og legger leppene rundt."""
    near = (np.abs(p[:, 0]) < 0.30) & (np.abs(p[:, 2] - CENTRE[1]) < 0.30) & (p[:, 1] < 0.10)
    if not near.any():
        return d
    q, part = p[near], d[near]
    r, a = around(q)
    muzzle = np.hypot(np.maximum(r - 0.105, 0), (q[:, 1] + 0.345)) - 0.075
    part = join(part, muzzle, 0.09)
    part = join(part, lips(q, a, r), 0.022)
    hole = np.maximum(r - throat(q[:, 1]), q[:, 1] + 0.045)
    part = cut(part, hole, 0.012)
    for root, bend, tip, thick in TEETH:
        # Tannkjøttet er hovent rundt hver tann.
        part = join(part, ball(q, root, (thick * 1.7, thick * 1.7, thick * 1.7)), 0.010)
    part = np.minimum(part, tongue(q))
    out = d.copy()
    out[near] = part
    return out


def fangs():
    """Hvor tennene står: rot, bøy og spiss. Ingen er like, og noen peker helt feil vei."""
    rng = np.random.default_rng(12)
    out = []
    for many, y, long, thick in ((19, -0.462, 0.066, 0.0068), (17, -0.395, 0.060, 0.0062), (13, -0.315, 0.046, 0.0052)):
        for i in range(many):
            a = (i + rng.uniform(-0.28, 0.28)) / many * 2 * pi
            r = RIM * (1 - 0.62 * max(0, (y + 0.47) / 0.42) ** 0.8) + 0.004
            l = long * rng.choice([0.45, 0.75, 1.0, 1.0, 1.35]) * rng.uniform(0.85, 1.1)
            side = rng.uniform(-0.35, 0.35)
            def at(inward, deep, turn):
                w = a + turn
                return np.array((CENTRE[0] + cos(w) * (r - inward), y + deep, CENTRE[1] + sin(w) * (r - inward) / 1.10))
            # Ut fra tannkjøttet og fram, og så krokt innover mot svelget.
            out.append((at(0, 0, 0), at(l * 0.45, -l * 0.42, side * 0.4), at(l * 0.98, l * 0.10, side), thick * rng.uniform(0.8, 1.25)))
    return out


TEETH = fangs()


def body(p):
    d = tube(p, [(0, 0.20, 0.95), (0, 0.24, 0.55), (0, 0.24, 0.20)], (0.20, 0.20, 0.30))
    d = join(d, tube(p, [(-0.80, 0.26, 0.16), (-0.35, 0.22, 0.34), (0, 0.22, 0.36), (0.35, 0.22, 0.34), (0.80, 0.26, 0.16)], (0.17, 0.17, 0.15, 0.17, 0.17)), 0.16)
    d = join(d, ball(p, (0, 0.22, -0.10), (0.52, 0.30, 0.50)), 0.20)
    for m in (-1, 1):
        for k in range(4):
            d = join(d, tube(p, [(m * 0.05, 0.02 - 0.02 * k, 0.66 - 0.12 * k), (m * (0.16 + 0.05 * k), 0.04, 0.60 - 0.14 * k), (m * (0.24 + 0.08 * k), 0.16, 0.56 - 0.15 * k)], (0.014, 0.024, 0.012)), 0.035)
    return d


def shape(p):
    d = join(skull(p), body(p), 0.10)
    d = join(d, tentacles(p), 0.035)
    d = gape(d, p)
    wart = np.maximum(0, noise(p, 26, 2) - 0.60)
    wart = wart * smooth(0.16, 0.22, around(p)[0])
    return d - 0.05 * wart + 0.012 * (noise(p, (9, 9, 14), 3) - 0.5)


def rough(p):
    fold = np.abs(noise(p, (22, 22, 34), 3) - 0.5)
    return -0.0035 * smooth(0.09, 0, fold) + 0.0035 * noise(p, 120, 2)


def lit(p, n, height, e=0.004):
    h = height(p)
    slope = np.stack([(height(p + e * axis) - h) / e for axis in np.eye(3, dtype=np.float32)], 1)
    slope -= n * np.einsum('ij,ij->i', slope, n)[:, None]
    bent = n - 1.4 * slope
    bent /= np.linalg.norm(bent, axis=1, keepdims=True)
    return np.clip(1 + (bent - n) @ vec(0.2, -0.45, 0.87), 0.45, 1.7)


def hide(p):
    """Våt, mørk hud med flekker, som på en blekksprut."""
    patch = noise(p, 4, 3)
    spots = noise(p + 7, 17, 3)
    c = f.mix(vec(0.10, 0.135, 0.125), vec(0.30, 0.34, 0.27), smooth(0.35, 0.68, 0.6 * patch + 0.4 * spots))
    c = f.mix(c, vec(0.25, 0.13, 0.20), 0.65 * smooth(0.52, 0.72, noise(p + 13, 6, 3)))
    c = f.mix(c, vec(0.40, 0.40, 0.28), 0.6 * smooth(0.62, 0.72, spots))
    vein = np.abs(noise(p + 2, 8, 3) - 0.5)
    return f.mix(c, vec(0.30, 0.07, 0.10), 0.5 * smooth(0.03, 0.004, vein) * smooth(0.45, 0.6, patch))


def suckers(p, points, inward, spacing, width):
    """Sugekopper i to rader langs innsiden av en tentakel."""
    t = f.along(p, points) * 4
    path = np.array(points, np.float32)
    i = np.clip(f.along(p, points).astype(int), 0, len(points) - 2)
    u = np.clip(f.along(p, points) - i, 0, 1)[:, None]
    centre = path[i] * (1 - u) + path[i + 1] * u
    away = p - centre
    away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-6)
    side = np.cross(inward, path[i + 1] - path[i])
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    a = np.abs(np.einsum('ij,ij->i', away, side))
    facing = away @ inward
    ring = np.hypot((a - 0.38) / width, ((t * spacing) % 1 - 0.5) / 0.42)
    return ring, facing > 0.1


def skin(p, n, open_):
    c = hide(p) * lit(p, n, rough)[:, None]
    for x, y, z, r in EYES:
        d = np.linalg.norm(p - vec(x, y + r * 0.35, z), axis=1) / r
        c = f.mix(c, vec(0.24, 0.05, 0.035), 0.8 * smooth(1.9, 1.15, d) * (p[:, 1] < y + r * 0.5))
        iris = np.hypot(p[:, 0] - x, p[:, 2] - z) / r
        ball_ = f.mix(vec(0.30, 0.05, 0.01), vec(0.035, 0.010, 0.01), smooth(0.35, 0.85, iris + 0.25 * (noise(p, 60, 2) - 0.5)))
        c = f.mix(c, ball_, smooth(1.12, 1.03, d) * (p[:, 1] < y + r * 0.5))
    near = tentacles(p)
    for t in TENTACLES:
        mine = (tube(p, t, THICK) < near + 1e-4) & (near < 0.02)
        if mine.any():
            ring, inside = suckers(p[mine], t, vec(0, 0.8, 0.6), 2.2, 0.26)
            q = c[mine]
            q = f.mix(q, vec(0.50, 0.36, 0.32), 0.85 * smooth(1.0, 0.8, ring) * inside)
            q = f.mix(q, vec(0.10, 0.03, 0.04), 0.9 * smooth(0.55, 0.35, ring) * inside)
            c[mine] = q
    c = flesh(p, n, c)
    return c * (open_ ** 1.3 * (0.78 + 0.22 * n[:, 2]))[:, None]


def flesh(p, n, c):
    """Leppene er bleke og blålige ytterst, og blir rå og mørke innover. Årer og hvite flekker, som på noe som har ligget i vann."""
    r, a = around(p)
    front = p[:, 1] < 0.08
    raw = smooth(RIM + 0.078, RIM + 0.018, r + 0.055 * (noise(p, 24, 3) - 0.5)) * smooth(-0.33, -0.40, p[:, 1])
    raw = np.maximum(raw, smooth(RIM + 0.03, RIM + 0.012, r) * front)
    lip = f.mix(vec(0.27, 0.20, 0.21), vec(0.45, 0.33, 0.31), smooth(0.3, 0.7, noise(p + 3, 22, 3)))
    lip = f.mix(lip, vec(0.24, 0.13, 0.20), 0.75 * smooth(0.50, 0.66, noise(p + 9, 13, 3)))
    vein = np.abs(noise(p + 21, 30, 2) - 0.5)
    lip = f.mix(lip, vec(0.22, 0.08, 0.15), 0.7 * smooth(0.035, 0.006, vein))
    lip = f.mix(lip, vec(0.58, 0.52, 0.42), 0.7 * smooth(0.70, 0.78, noise(p + 5, 60, 2)))
    fold = folds(a, r)
    lip = f.mix(lip, vec(0.10, 0.035, 0.05), 0.85 * smooth(0.55, 0.05, fold))
    lip = f.mix(lip, vec(0.40, 0.12, 0.13), 0.75 * smooth(RIM + 0.030, RIM + 0.012, r + 0.012 * (noise(p + 8, 40, 2) - 0.5)))
    deep = f.mix(vec(0.36, 0.13, 0.15), vec(0.24, 0.07, 0.10), noise(p + 1, 34, 3))
    lip = f.mix(lip, deep, smooth(RIM + 0.012, RIM - 0.006, r))
    c = f.mix(c, lip, raw)
    inside = smooth(RIM + 0.012, RIM - 0.004, r) * front
    c = f.mix(c, vec(0.030, 0.006, 0.010), inside * smooth(-0.40, -0.17, p[:, 1]))
    # Tunga er lysere enn svelget, så man ser at det er noe der inne som rører seg.
    on = smooth(0.010, 0.003, np.abs(tongue(p))) * (r < 0.09) * (p[:, 1] < 0)
    meat = f.mix(vec(0.52, 0.33, 0.34), vec(0.36, 0.15, 0.20), smooth(0.4, 0.62, noise(p + 4, 44, 3)))
    c = f.mix(c, meat, on * smooth(-0.10, -0.28, p[:, 1]))
    for root, bend, tip, thick in TEETH:
        c = f.mix(c, vec(0.25, 0.05, 0.07), 0.7 * smooth(thick * 2.4, thick * 1.1, np.linalg.norm(p - vec(*root), axis=1)))
    return c


def ivory():
    """Fargen på tennene fra rot til spiss, og på slimet ved siden av. Brune ved tannkjøttet, gulnet og gjennomskinnelige i spissen."""
    size = 128
    v, u = np.meshgrid(np.linspace(0, 1, size, dtype=np.float32), np.linspace(0, 1, size, dtype=np.float32), indexing='ij')
    p = np.stack([u, v, u * 0], -1).reshape(-1, 3)
    streak = noise(p, (40, 3, 1), 3)
    c = f.mix(vec(0.11, 0.045, 0.04), vec(0.33, 0.27, 0.19), smooth(0.02, 0.40, p[:, 1] + 0.35 * (streak - 0.5)))
    c = f.mix(c, vec(0.58, 0.55, 0.45), smooth(0.40, 0.95, p[:, 1]))
    c = f.mix(c, vec(0.17, 0.10, 0.05), 0.6 * smooth(0.55, 0.72, streak) * smooth(0.95, 0.5, p[:, 1]))
    slime = f.mix(vec(0.34, 0.37, 0.30), vec(0.50, 0.52, 0.43), noise(p + 2, (5, 30, 1), 2))
    c = np.where(p[:, :1] > 0.75, slime, c)
    return c.reshape(size, size, 3)


def rod(spine, radii, sides, u0, u1, points, faces, uvs):
    """Et bøyd rør med rund kant langs spine. uvs går fra 0 ved roten til 1 i spissen."""
    first, last = len(points), len(spine) - 1
    for i, (at, r) in enumerate(zip(spine, radii)):
        way = spine[min(i + 1, last)] - spine[max(i - 1, 0)]
        way = way / max(np.linalg.norm(way), 1e-9)
        one = np.cross(way, (0.3, 0.9, 0.2))
        one /= np.linalg.norm(one)
        two = np.cross(way, one)
        for k in range(sides):
            w = k / sides * 2 * pi
            points.append(at + r * (cos(w) * one + sin(w) * two))
            uvs.append((u0 + (u1 - u0) * k / sides, i / last))
    for i in range(last):
        for k in range(sides):
            a, b = first + i * sides + k, first + i * sides + (k + 1) % sides
            faces += [(a, b, b + sides), (a, b + sides, a + sides)]


# Seige tråder av slim: [retning oppe, retning nede, hvor langt fram, tykkelse]
SLIME = [(2.35, -2.75, -0.476, 0.0010), (0.95, -0.25, -0.470, 0.0007), (2.75, -2.35, -0.462, 0.0006), (0.55, -0.60, -0.480, 0.0008), (1.75, -1.30, -0.430, 0.0005)]


def teeth():
    """Tennene og slimet. Svarer også med vekten på knoklene, så hver tann følger leppa den står i og ikke bøyer seg."""
    points, faces, uvs, roots = [], [], [], []
    t = np.linspace(0, 1, 6)[:, None]
    for i, (root, bend, tip, thick) in enumerate(TEETH):
        spine = root * (1 - t) ** 2 + 2 * bend * t * (1 - t) + tip * t ** 2
        spine[0] = root + (root - bend) * 0.12
        u = 0.02 + 0.6 * ((i * 7) % 10) / 10
        before = len(points)
        rod(spine, thick * np.array((1.15, 1.0, 0.82, 0.60, 0.34, 0.03)), 6, u, u + 0.08, points, faces, uvs)
        roots += [root] * (len(points) - before)
    # Små tenner i gapet på tunga.
    for k in range(7):
        w = k / 7 * 2 * pi
        root = np.array((0.016 * cos(w), -0.385, 0.798 + 0.016 * sin(w)))
        tip = np.array((0.004 * cos(w), -0.408, 0.798 + 0.004 * sin(w)))
        before = len(points)
        rod(np.array([root, (root + tip) / 2 + (0, -0.006, 0), tip]), (0.0032, 0.0024, 0.0002), 5, 0.3, 0.36, points, faces, uvs)
        roots += [root] * (len(points) - before)
    solid = len(points)
    for up, down, y, thick in SLIME:
        a, b = (np.array((CENTRE[0] + cos(w) * (RIM + 0.012), y, CENTRE[1] + sin(w) * (RIM + 0.012) / 1.10)) for w in (up, down))
        t = np.linspace(0, 1, 9)
        spine = a + (b - a) * t[:, None] + np.outer(np.sin(t * pi), (0.018 * sin(up * 5), -0.016, 0))
        # Tykt der det henger fast, tynt på midten, med en dråpe som er på vei ned.
        width = thick * (0.45 + 2.2 * np.abs(t - 0.45) ** 1.6 * 2 + 1.1 * np.exp(-((t - 0.66) / 0.07) ** 2))
        rod(spine, width, 5, 0.80, 0.98, points, faces, uvs)
    points = np.array(points)
    held = weights(np.array(roots, np.float32))
    loose = weights(np.asarray(points[solid:], np.float32), slime=True)
    names = {**held, **loose}
    return points, np.array(faces), np.array(uvs), {n: np.concatenate([held.get(n, np.zeros(solid)), loose.get(n, np.zeros(len(points) - solid))]) for n in names}


def eyes():
    """Glødende øyne med smal, loddrett pupill. Tynne ringer gjør at de ser ut til å brenne."""
    points, faces = [], []
    for x, y, z, r in EYES:
        c = vec(x, y + r * 0.35, z)
        # Den innerste ringen har et smalt hull i midten. Det er pupillen.
        for inner, outer, slit in ((0.42, 0.50, True), (0.60, 0.65, False)):
            first = len(points)
            for i in range(20):
                a = i / 20 * 2 * pi
                for q, thin in ((inner, slit), (outer, False)):
                    dx, dz = cos(a) * q * (0.22 if thin else 1), sin(a) * q
                    # Øyelokket skrår ned mot midten, så blikket blir sint.
                    dz = min(dz, 0.14 + 0.55 * dx * np.sign(x))
                    points.append(c + r * 1.05 * vec(dx, -np.sqrt(1 - dx * dx - dz * dz), dz))
            for i in range(20):
                a, b = first + 2 * i, first + 2 * ((i + 1) % 20)
                faces += [(a, a + 1, b + 1), (a, b + 1, b)]
    return np.array(points), np.array(faces)


def lip_at(k):
    a = k / LIPS * 2 * pi
    return np.array((CENTRE[0] + cos(a) * (RIM + 0.02), -0.455, CENTRE[1] + sin(a) * (RIM + 0.02) / 1.10))


def mouth_weights(p, slime=False):
    """Hvor mye hver leppe og hvert ledd i tunga eier av punktene."""
    r, a = around(p)
    inside = (r < 0.075) & (p[:, 1] < 0.03)
    lick = np.where(inside, smooth(0.022, 0.008, tongue(p)), 0) * (0 if slime else 1)
    tip = smooth(-0.16, -0.28, p[:, 1])
    hold = smooth(0.235, 0.135, r) * smooth(-0.24, -0.40, p[:, 1]) * (1 - lick)
    if slime:
        hold = np.ones(len(p))
        u = np.clip(0.5 + (p[:, 2] - CENTRE[1]) / (2 * RIM), 0, 1)
        above, below = (np.array([np.exp(-((p[:, 0] - lip_at(k)[0]) / 0.08) ** 2) * (np.sign(lip_at(k)[2] - CENTRE[1]) == s_) for k in range(LIPS)]) + 1e-6 * np.ones((LIPS, 1)) for s_ in (1, -1))
        share = above / above.sum(0) * u + below / below.sum(0) * (1 - u)
        out = {f'Leppe{k}': share[k] for k in range(LIPS)}
    else:
        turn = (a / (2 * pi) * LIPS) % LIPS
        out = {}
        for k in range(LIPS):
            away = np.abs(turn - k)
            away = np.minimum(away, LIPS - away)
            out[f'Leppe{k}'] = hold * np.maximum(0, 1 - away)
    out['Tunge0'] = lick * (1 - tip) * smooth(0.0, -0.10, p[:, 1])
    out['Tunge1'] = lick * tip
    return out


def weights(p, slime=False):
    if slime:
        return mouth_weights(p, True)
    out = head_weights(p)
    mine = mouth_weights(p)
    rest = 1 - np.clip(sum(mine.values()), 0, 1)
    return {**{n: w * rest for n, w in out.items()}, **mine}


def head_weights(p):
    d = join(skull(p), body(p), 0.10)
    out = {}
    near = tentacles(p)
    loose = smooth(-0.02, 0.03, d - near) * smooth(0.90, 0.80, p[:, 2]) * (p[:, 1] < 0.0)
    for i, t in enumerate(TENTACLES):
        mine = loose * (tube(p, t, THICK) < near + 1e-4)
        at = f.along(p, t)
        steps = [1 - smooth(1.6, 2.2, at), smooth(1.6, 2.2, at) * (1 - smooth(2.7, 3.2, at)), smooth(2.7, 3.2, at)]
        for k, w in enumerate(steps):
            out[f'Tentakkel{i}.{k}'] = mine * w
    rest = 1 - loose
    high = smooth(0.35, 0.78, p[:, 2])
    out['Hode'] = rest * high
    out['Bryst'] = rest * (1 - high)
    return out


def rig_of(bones):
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


def lips_to(open_, pout=0, uneven=0, phase=0):
    """Flytter leppene. open_ er meter ut fra midten (minus trekker dem sammen), og pout er hvor langt de skyves fram."""
    out = {}
    for k in range(LIPS):
        a = k / LIPS * 2 * pi
        d = open_ + uneven * sin(phase + k * 2.4)
        out[f'Leppe{k}'] = (cos(a) * d, -pout - 0.5 * uneven * cos(phase * 2 + k * 1.7), sin(a) * d * 0.9)
    return out


def sway(length, wild, lean=0):
    """Tentaklene bukter seg hver for seg. wild er hvor mye. Gapet puster, og tunga kjenner seg fram."""
    turns, shifts = {}, {}
    for j in range(25):
        w = 2 * pi * j / 24
        pose = {'Bryst': (lean + 2 * sin(w), 0, 3 * sin(w)), 'Hode': (3 * sin(w + 1), 4 * sin(w), 4 * cos(w))}
        for i in range(8):
            for k in range(3):
                a = w + i * 1.7 - k * 0.9
                pose[f'Tentakkel{i}.{k}'] = (wild * (5 + 6 * k) * sin(a), 0, 0) if i % 2 else (wild * 3 * sin(a), wild * (4 + 6 * k) * cos(a), 0)
        # Rolig pust, og én plutselig sammentrekning midtveis, som når noe svelger.
        gulp = np.exp(-((j - 15) / 1.3) ** 2)
        out = max(0, sin(2 * w - 0.8)) ** 2
        pose['Tunge0'] = (6 * sin(2 * w), 0, 9 * sin(3 * w))
        pose['Tunge1'] = (14 * sin(3 * w + 1), 0, 18 * sin(2 * w + 2))
        frame = length * j / 24
        turns[frame] = pose
        shifts[frame] = {**lips_to(0.010 + 0.010 * sin(2 * w) - 0.050 * gulp, 0.022 * gulp, 0.006, 3 * w), 'Tunge0': (0, 0.05 - 0.09 * out * (1 - gulp) + 0.10 * gulp, 0)}
    return turns, shifts


def attack():
    """Tentaklene sprer seg, leppene vrenger seg ut, og tunga skyter fram."""
    turns, shifts = {}, {}
    for frame, spread, lick in ((0, 0, 0), (3, -0.25, -0.4), (7, 1, 0.1), (10, 1.05, 1), (14, 1.0, 0.75), (20, 1.1, 1.05), (26, 0.7, 0.4), (36, 0.7, 0.55)):
        wide = max(0, spread)
        pose = {'Hode': (-8 * wide, 0, 0), 'Bryst': (10 * wide, 0, 0), 'Tunge0': (0, 0, 5 * sin(frame)), 'Tunge1': (10 * sin(frame * 0.8), 0, 12 * cos(frame))}
        for i, t in enumerate(TENTACLES):
            side = -1 + 2 * i / 7
            for k in range(3):
                pose[f'Tentakkel{i}.{k}'] = (-wide * (34 - 12 * k) * (1.1 - abs(side)), -wide * side * (46 - 14 * k), 0)
        turns[frame] = pose
        shifts[frame] = {**lips_to(0.045 * spread, 0.012 * wide, 0.006, frame), 'Tunge0': (0, 0.05 - 0.17 * lick, 0)}
    return turns, shifts


def move(rig, name, turns, shifts):
    """Bevegelsen med knoklene som også flytter seg, ikke bare dreier."""
    s.action(rig, name, turns)
    for frame, pose in shifts.items():
        for bone, way in pose.items():
            b = rig.pose.bones[bone]
            b.location = b.bone.matrix_local.to_quaternion().inverted() @ Vector(way)
            b.keyframe_insert('location', frame=frame)


HELP = """Dette er det kjempestore romvesenet. I spillet er det mye større enn her.

Bevegelsene heter Stå (tentaklene bukter seg) og Angrep (tentaklene sprer seg og munnen kommer fram).
Leppe0 til Leppe5 åpner og lukker gapet, og Tunge0 og Tunge1 er tunga innerst.
Knokkelen Munn viser hvor øynene til spilleren er når det tar deg.
Armen ligger i en egen fil, romvesen-arm.blend. Den beveges av spillet.

Ikke gi nytt navn til knokler eller bevegelser. Det skal se mot -Y.
"""


def region(p, wide):
    """Punktene som hører til gapet: leppene og alt innenfor."""
    return (around(p)[0] < wide) & (p[:, 1] < 0.03)


def tidy(points, faces):
    """Fjerner punkter ingen flater bruker."""
    used, back = np.unique(faces, return_inverse=True)
    return points[used], back.reshape(faces.shape)


def plain(name, points, faces, uvs):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    layer = mesh.uv_layers.new(name='UVMap')
    layer.data.foreach_set('uv', uvs[[l.vertex_index for l in mesh.loops]].astype(np.float32).ravel())
    body = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(body)
    mesh.shade_smooth()
    return body


def make_head():
    s.clean()
    bones = [('Rot', (0, 0.2, -0.5), (0, 0.2, -0.3), None), ('Bryst', (0, 0.24, -0.3), (0, 0.24, 0.5), 'Rot'), ('Hode', (0, 0.22, 0.55), (0, 0.22, 1.5), 'Bryst'),
             ('Munn', MOUTH, (0, -0.55, 0.80), 'Hode')]
    for i, t in enumerate(TENTACLES):
        for k in range(3):
            bones.append((f'Tentakkel{i}.{k}', t[k + 1], t[k + 2], f'Tentakkel{i}.{k - 1}' if k else 'Hode'))
    for k in range(LIPS):
        at = lip_at(k)
        bones.append((f'Leppe{k}', (at[0], -0.36, at[2]), tuple(at), 'Hode'))
    bones += [('Tunge0', (0, -0.02, 0.79), (0, -0.22, 0.78), 'Hode'), ('Tunge1', (0, -0.22, 0.78), (0, -0.39, 0.80), 'Tunge0')]
    rig = rig_of(bones)
    points, faces = f.surface(shape, (-1.05, -0.62, -0.55), (1.05, 0.95, 1.78), 0.0105)
    # Gapet får sitt eget, finere nett. De to overlapper litt, og følger samme form, så skjøten synes ikke.
    faces = faces[~region(points[faces].mean(1), 0.196)]
    points, faces = tidy(points, faces)
    mesh = f.make_mesh('Kropp', points, faces, 8000)
    mesh.data.materials.append(f.material('Hud', image=f.picture('Hud', f.paint(mesh, 2048, shape, skin)), rough=0.3))
    f.bind(mesh, rig, weights(f.points_of(mesh.data)))
    points, faces = f.surface(shape, (-0.27, -0.56, 0.54), (0.27, 0.08, 1.09), 0.0042)
    faces = faces[region(points[faces].mean(1), 0.206)]
    points, faces = tidy(points, faces)
    # Dette er bare et utsnitt av formen, så hvilken vei flatene vender, må måles mot formen selv.
    a, b, c = (points[faces[:, i]] for i in range(3))
    if np.einsum('ij,ij->i', np.cross(b - a, c - a), f.normals_of(shape, ((a + b + c) / 3).astype(np.float32))).sum() < 0:
        faces = faces[:, ::-1]
    mesh = f.make_mesh('Gap', points, faces, 6500)
    mesh.data.materials.append(f.material('Gaphud', image=f.picture('Gaphud', f.paint(mesh, 1024, shape, skin)), rough=0.2))
    f.bind(mesh, rig, weights(f.points_of(mesh.data)))
    points, faces, uvs, held = teeth()
    mesh = plain('Tenner', points, faces, uvs)
    mesh.data.materials.append(f.material('Tann', image=f.picture('Tann', ivory()), rough=0.25))
    f.bind(mesh, rig, held)
    points, faces = eyes()
    mesh = f.make_mesh('Øyne', points, faces)
    mesh.data.materials.append(f.material('Glød', (0.95, 0.13, 0.01), glow=1, two_sided=True))
    f.bind(mesh, rig, {'Hode': np.ones(len(points))})
    move(rig, 'Stå', *sway(96, 1))
    move(rig, 'Angrep', *attack())
    s.note(HELP)
    s.save(HEAD)


# --- Armen ---

LONG = 8.0
JOINTS = 10
HAND = [(0, 0, 7.75), (0, 0, 8.25)]
CLAWS = [[(m * 0.10, y, 8.10), (m * 0.30, y * 1.6 - 0.05, 8.55), (m * 0.36, y * 1.6 - 0.12, 9.05), (m * 0.20, y * 1.4 - 0.25, 9.55)] for m, y in ((-1, 0.10), (-0.35, 0.16), (0.35, 0.16), (1, 0.10))]
CLAWS.append([(0.05, -0.12, 8.0), (0.08, -0.38, 8.35), (0.06, -0.50, 8.75), (0.0, -0.42, 9.15)])
STALK = [(0, 0, 0), (0, 0, 2.0), (0, 0, 4.0), (0, 0, 6.0), (0, 0, 8.0)]


def arm(p):
    z = p[:, 2]
    d = tube(p, STALK, (0.42, 0.34, 0.27, 0.20, 0.16))
    # Muskler og sener som tvinner seg rundt.
    for k in range(3):
        a = z * 1.1 + k * 2 * pi / 3
        r = 0.30 - 0.021 * z
        q = np.hypot(p[:, 0] - np.cos(a) * r * 0.72, p[:, 1] - np.sin(a) * r * 0.72) - (0.13 - 0.009 * z)
        d = join(d, np.where((z > 0) & (z < 8), q, 9), 0.10)
    d = join(d, ball(p, (0, 0, 8.05), (0.26, 0.17, 0.26)), 0.10)
    for claw in CLAWS:
        d = join(d, tube(p, claw, (0.085, 0.070, 0.055, 0.006)), 0.05)
        for knuckle in claw[1:3]:
            d = join(d, ball(p, knuckle, (0.088, 0.088, 0.088)), 0.05)
    return d + 0.035 * (noise(p, (4, 4, 5), 3) - 0.5)


def arm_skin(p, n, open_):
    c = hide(p * 0.45) * lit(p, n, lambda q: 2.2 * rough(q * 0.45), 0.009)[:, None]
    ring, inside = suckers(p, STALK, vec(0, -1, 0), 1.6, 0.30)
    on = inside * (p[:, 2] < 7.9) * (p[:, 2] > 1)
    c = f.mix(c, vec(0.50, 0.36, 0.32), 0.85 * smooth(1.0, 0.8, ring) * on)
    c = f.mix(c, vec(0.10, 0.03, 0.04), 0.9 * smooth(0.55, 0.35, ring) * on)
    for claw in CLAWS:
        t = f.along(p, claw)
        c = f.mix(c, vec(0.045, 0.040, 0.035), smooth(2.2, 2.6, t) * (tube(p, claw, (0.085, 0.070, 0.055, 0.006)) < 0.03))
    return c * (open_ ** 1.2)[:, None]


def arm_weights(p):
    z = p[:, 2]
    out = {}
    step = LONG / JOINTS
    fingers = np.array([tube(p, c, (0.085, 0.070, 0.055, 0.006)) for c in CLAWS])
    which = fingers.argmin(0)
    loose = smooth(8.12, 8.42, z) + smooth(8.12, 8.42, z * 0 + 8.3) * (which == 4) * (p[:, 1] < -0.24) * (z > 7.8)
    loose = np.clip(loose, 0, 1)
    for i in range(JOINTS):
        low = 1 if i == 0 else smooth(i * step - 0.22, i * step + 0.22, z)
        high = 0 if i == JOINTS - 1 else smooth((i + 1) * step - 0.22, (i + 1) * step + 0.22, z)
        out[f'Ledd{i}'] = (low - high) * (1 - loose) * np.ones(len(p))
    for k, claw in enumerate(CLAWS):
        t = f.along(p, claw)
        far = smooth(1.0, 1.5, t)
        out[f'Klo{k}.0'] = loose * (which == k) * (1 - far)
        out[f'Klo{k}.1'] = loose * (which == k) * far
    return out


def make_arm():
    s.clean()
    step = LONG / JOINTS
    bones = [(f'Ledd{i}', (0, 0, i * step), (0, 0, (i + 1) * step), f'Ledd{i - 1}' if i else None) for i in range(JOINTS)]
    for k, claw in enumerate(CLAWS):
        bones += [(f'Klo{k}.0', claw[0], claw[1], f'Ledd{JOINTS - 1}'), (f'Klo{k}.1', claw[1], claw[3], f'Klo{k}.0')]
    rig = rig_of(bones)
    points, faces = f.surface(arm, (-0.62, -0.72, -0.5), (0.62, 0.55, 9.7), 0.028)
    mesh = f.make_mesh('Arm', points, faces, 4200)
    mesh.data.materials.append(f.material('Hud', image=f.picture('Armhud', f.paint(mesh, 1024, arm, arm_skin)), rough=0.3))
    f.bind(mesh, rig, arm_weights(f.points_of(mesh.data)))
    s.note(HELP)
    s.save(ARM)


if __name__ == '__main__':  # huden og gapet brukes også av lag_produsent.py
    make_head()
    if len(sys.argv) > 2:
        make_arm()
