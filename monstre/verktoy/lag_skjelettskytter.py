"""Bygger skjelettet med bue, som skyter fra langt unna i arenaen: gamle, tørre bein med tørkede sener, revet tøy, horn og et kogger på ryggen.

Navnene på knoklene er de samme som hos vakten. Buen ligger ikke her, den settes i hånden av spillet, se monstre/skyttere.js.
Kjør: python lag_skjelettskytter.py <skjelett.blend>, og så eksporter.py
"""
from math import cos, pi, sin

import bpy
import cv2
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from mathutils import Vector

import form as f
import lag_vakt as v
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

TRIANGLES = 9800
LIFT = 1.35
BONE, OLD, STAIN = vec(0.86, 0.79, 0.63), vec(0.60, 0.50, 0.35), vec(0.26, 0.175, 0.10)
SINEW, SOOT = vec(0.21, 0.085, 0.06), vec(0.035, 0.030, 0.028)
LEATHER, CLOTH, DUST = vec(0.17, 0.105, 0.065), vec(0.155, 0.060, 0.050), vec(0.36, 0.30, 0.22)

# Høyre side er minus x. Alt er likt på begge sider, så formen regnes ut på den ene.
SHOULDER, ELBOW, WRIST = (0.205, 0.02, 1.435), (0.315, 0.06, 1.150), (0.350, -0.07, 0.900)
HIP, KNEE, ANKLE = (0.100, 0.01, 0.940), (0.135, -0.030, 0.510), (0.140, 0.035, 0.095)
EYE = (0.052, -0.098, 1.752)


def around(p, low, high, make):
    """Regner bare ut formen der den er. Lenger unna er svaret avstanden til boksen rundt den."""
    q = np.maximum(vec(*low) - p, p - vec(*high))
    away = np.linalg.norm(np.maximum(q, 0), axis=1)
    out = away + 0.03
    near = away < 0.03
    if near.any():
        out[near] = make(p[near])
    return out


def long_bone(p, a, b, thin, head):
    """En knokkel: smal på midten og tykk i endene."""
    a, b = np.array(a), np.array(b)
    at = lambda t: tuple(a + (b - a) * t)
    d = tube(p, [at(0), at(0.12), at(0.5), at(0.88), at(1)], (head, thin * 1.15, thin, thin * 1.15, head * 0.92))
    return d


def rib(i):
    top = 1.415 - 0.043 * i
    wide = (0.092, 0.122, 0.140, 0.148, 0.146, 0.134, 0.112)[i]
    deep = (0.075, 0.095, 0.108, 0.114, 0.112, 0.092, 0.060)[i]
    out = []
    for k in range(9):
        a = pi * k / 8 * (0.93 if i < 5 else 0.72)
        out.append((0.012 + wide * sin(a) ** 0.85, 0.012 + 0.052 * cos(a) + (deep * (cos(a) - 1) / 2 if a < pi / 2 else -deep / 2 + deep * 0.75 * cos(a)), top - 0.075 * (a / pi) ** 1.3 + 0.018 * sin(a)))
    return out


RIBS = [rib(i) for i in range(7)]


def cage(q):
    d = np.full(len(q), 9, np.float32)
    for i, line in enumerate(RIBS):
        if i == 5:
            line = line[:6]  # denne er brukket på begge sider
        d = np.minimum(d, tube(q, line, np.linspace(0.0125, 0.0100, len(line))))
    d = join(d, tube(q, [(0, -0.100, 1.395), (0, -0.112, 1.31), (0, -0.108, 1.205), (0, -0.098, 1.165)], (0.020, 0.017, 0.016, 0.008)), 0.014)
    d = join(d, tube(q, [(0.012, -0.095, 1.412), (0.10, -0.055, 1.448), (0.195, 0.005, 1.462)], (0.015, 0.012, 0.016)), 0.012)  # kragebein
    blade = np.maximum(ball(q, (0.120, 0.098, 1.350), (0.072, 0.016, 0.098)), -9)
    d = join(d, blade, 0.012)
    return join(d, tube(q, [(0.070, 0.105, 1.395), (0.150, 0.090, 1.440), (0.205, 0.045, 1.465)], (0.008, 0.012, 0.016)), 0.014)


def spine(q):
    x, y, z = q.T
    beat = np.cos(z * 2 * pi / 0.043)
    line = [(0, 0.030, 0.93), (0, 0.022, 1.05), (0, 0.040, 1.18), (0, 0.062, 1.32), (0, 0.055, 1.45), (0, 0.022, 1.56), (0, 0.015, 1.64)]
    d = tube(q, line, (0.028, 0.028, 0.026, 0.024, 0.022, 0.021, 0.022)) - 0.0055 * beat
    spur = tube(q, [(a, b + 0.040, c - 0.008) for a, b, c in line], (0.010,) * 7) - 0.010 * beat
    wing = np.maximum(tube(q, [(0.030, b + 0.008, c) for a, b, c in line], (0.008,) * 7) - 0.009 * beat, -9)
    return join(join(d, spur, 0.012), wing, 0.012)


def pelvis(q):
    x, y, z = q.T
    bowl = v.shell(q, (0.062, 0.010, 1.005), (0.105, 0.098, 0.105), 0.017, np.maximum(z - 1.075 + 0.25 * np.maximum(-y, 0), 0.935 - z))
    d = np.maximum(bowl, -(y + 0.045 + 0.9 * (x - 0.02)))        # åpen foran
    d = join(d, tube(q, [(0.012, -0.055, 0.925), (0.055, -0.058, 0.938), (0.100, -0.012, 0.955)], (0.015, 0.012, 0.024)), 0.018)
    d = join(d, tube(q, [(0.052, -0.030, 0.905), (0.062, 0.030, 0.872), (0.085, 0.040, 0.935)], (0.011, 0.016, 0.014)), 0.014)
    return join(d, tube(q, [(0, 0.055, 1.03), (0, 0.075, 0.95), (0, 0.052, 0.88)], (0.034, 0.024, 0.006)), 0.020)


def arm(q):
    d = long_bone(q, SHOULDER, ELBOW, 0.0165, 0.031)
    for k in (-1, 1):
        a = (ELBOW[0] + 0.012 * k, ELBOW[1] - 0.008 * k, ELBOW[2] - 0.004)
        b = (WRIST[0] + 0.012 * k, WRIST[1] - 0.004 * k, WRIST[2] + 0.004)
        m = (np.array(a) + b) / 2 + (0.009 * k, 0, 0)
        d = np.minimum(d, tube(q, [a, tuple(m), b], (0.0165, 0.0105, 0.0145)))
    x, y, z = WRIST
    d = join(d, ball(q, (x, y - 0.018, z - 0.024), (0.029, 0.022, 0.026)), 0.012)
    for k in range(4):
        side = (k - 1.5) * 0.017
        d = np.minimum(d, tube(q, [(x + side * 0.6, y - 0.028, z - 0.036), (x + side * 1.05, y - 0.055, z - 0.082), (x + side * 1.15, y - 0.088, z - 0.118), (x + side * 1.1, y - 0.092, z - 0.156), (x + side, y - 0.076, z - 0.196 + 0.010 * abs(k - 1.4))], (0.0085, 0.0108, 0.0098, 0.0080, 0.0022)))
    return np.minimum(d, tube(q, [(x - 0.020, y - 0.022, z - 0.022), (x - 0.050, y - 0.055, z - 0.055), (x - 0.048, y - 0.080, z - 0.098)], (0.010, 0.0100, 0.0028)))


def leg(q):
    d = join(long_bone(q, (HIP[0] + 0.022, HIP[1], HIP[2] - 0.022), KNEE, 0.021, 0.037), ball(q, HIP, (0.030, 0.030, 0.030)), 0.03)
    d = join(d, ball(q, (KNEE[0], KNEE[1] - 0.038, KNEE[2] + 0.004), (0.024, 0.017, 0.028)), 0.010)  # kneskjell
    d = np.minimum(d, long_bone(q, (KNEE[0], KNEE[1], KNEE[2] - 0.030), ANKLE, 0.0175, 0.034))
    d = np.minimum(d, tube(q, [(KNEE[0] + 0.030, KNEE[1] + 0.012, KNEE[2] - 0.060), (KNEE[0] + 0.036, 0.022, 0.30), (ANKLE[0] + 0.026, ANKLE[1] + 0.004, ANKLE[2] - 0.004)], (0.013, 0.0085, 0.014)))
    x, y, z = ANKLE
    d = join(d, tube(q, [(x, y + 0.006, z - 0.035), (x, y + 0.055, 0.030)], (0.028, 0.024)), 0.02)
    for k in (-1, 0, 1):
        d = np.minimum(d, tube(q, [(x + 0.012 * k, y - 0.005, z - 0.040), (x + 0.034 * k, y - 0.095, 0.042), (x + 0.050 * k, y - 0.165, 0.030), (x + 0.056 * k, y - 0.225, 0.010)], (0.017, 0.0130, 0.0125, 0.0025)))
    return d


HORN = [(0.082, 0.000, 1.858), (0.142, 0.020, 1.905), (0.178, 0.075, 1.965), (0.172, 0.135, 2.035), (0.140, 0.165, 2.105)]


def skull(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    x, y, z = q.T
    d = ball(q, (0, 0.028, 1.805), (0.100, 0.128, 0.108))
    d = join(d, tube(q, [(0, -0.092, 1.795), (0.052, -0.106, 1.803), (0.098, -0.045, 1.812)], (0.020, 0.0195, 0.014)), 0.020)  # tungt bryn
    d = join(d, tube(q, [(0.022, -0.115, 1.690), (0.070, -0.088, 1.706), (0.098, -0.015, 1.738), (0.092, 0.030, 1.750)], (0.018, 0.0155, 0.0095, 0.012)), 0.016)  # kinnbein
    d = join(d, np.maximum(ball(q, (0, -0.072, 1.690), (0.058, 0.066, 0.062)), 1.648 - z), 0.022)  # overkjeven
    d = cut(d, ball(q, (EYE[0], EYE[1] - 0.012, EYE[2]), (0.0345, 0.052, 0.0310)), 0.010)
    d = cut(d, tube(q, [(0.004, -0.150, 1.728), (0.012, -0.140, 1.700)], (0.007, 0.013)), 0.006)
    d = cut(d, ball(q, (0.112, 0.000, 1.775), (0.022, 0.048, 0.034)), 0.012)   # tinningen
    d = np.minimum(d, jaw(q))
    left, right = tube(p, HORN[:4], (0.025, 0.022, 0.017, 0.012)), tube(p, [(-a, b, c) for a, b, c in HORN], (0.025, 0.022, 0.017, 0.011, 0.002))
    broken = np.maximum(left, (p @ vec(0.0, 0.62, 0.78)) - 1.585 + 0.012 * np.sin(p[:, 0] * 190))
    ridges = 0.0022 * np.sin((p[:, 2] + p[:, 1]) * 260)
    return join(d, np.minimum(broken, right) + ridges, 0.012)


def jaw(q):
    d = tube(q, [(0.088, 0.018, 1.735), (0.086, 0.000, 1.640), (0.050, -0.085, 1.592), (0, -0.112, 1.590)], (0.012, 0.0165, 0.0165, 0.0190))
    return join(d, tube(q, [(0, -0.108, 1.612), (0.045, -0.085, 1.612)], (0.012, 0.012)), 0.010)


def bones(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    d = around(q, (0, -0.15, 1.12), (0.25, 0.14, 1.50), cage)
    for low, high, make in (((0, -0.06, 0.88), (0.06, 0.13, 1.68), spine), ((0, -0.10, 0.84), (0.19, 0.12, 1.10), pelvis), ((0.15, -0.22, 0.68), (0.42, 0.12, 1.48), arm), ((0.05, -0.23, -0.02), (0.23, 0.12, 0.99), leg)):
        d = join(d, around(q, low, high, make), 0.008)
    return join(d, around(p, (-0.24, -0.20, 1.55), (0.24, 0.20, 2.13), skull), 0.008)


def sinews(p):
    """Tørkede sener og hudfiller som holder beina sammen."""
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    lines = [[(0.190, 0.035, 1.455), (0.240, 0.050, 1.360), (0.300, 0.075, 1.190)], [(0.030, 0.030, 1.630), (0.060, 0.040, 1.520), (0.120, 0.030, 1.455)], [(0.018, -0.030, 1.590), (0.030, -0.050, 1.490), (0.020, -0.098, 1.400)],
             [(0.305, 0.075, 1.160), (0.340, 0.030, 1.040), (0.350, -0.040, 0.930)], [(0.110, 0.035, 0.990), (0.150, 0.045, 0.760), (0.140, 0.010, 0.530)], [(0.135, 0.010, 0.500), (0.140, 0.062, 0.330), (0.140, 0.070, 0.090)],
             [(0.045, 0.015, 1.170), (0.070, -0.010, 1.090), (0.090, 0.000, 1.050)]]
    d = np.full(len(p), 9, np.float32)
    for line in lines:
        low, high = np.min(line, 0) - 0.03, np.max(line, 0) + 0.03
        d = np.minimum(d, around(q, low, high, lambda o, line=line: tube(o, line, (0.013, 0.0075, 0.011))))
    return d + 0.004 * (noise(p, (40, 40, 12), 2) - 0.5)


def wear(p):
    """Revet tøy: et sjal over skuldrene og høyre bryst, og filler rundt hoftene. Lær: belte, reim til koggeret og en skinne på venstre underarm."""
    x, y, z = p.T
    a = np.arctan2(x, -y)
    ragged = 0.05 * (noise(np.stack([a * 0.6, 0 * a, 0 * a], 1), 9, 2) - 0.5) * 2 + 0.018 * np.abs(np.sin(a * 8 + 1))
    # Sjalet ligger rundt halsen og faller ned over skuldrene.
    fall = np.clip((1.545 - z) / 0.17, 0, 1)
    wide = np.hypot(x / (0.070 + 0.205 * fall ** 0.75), (y - 0.025) / (0.075 + 0.085 * fall ** 0.8)) - 1
    fold = 0.075 * np.sin(a * 10 + 2 * np.sin(a * 3)) * fall
    shawl = np.maximum(np.abs((wide + fold) * (0.075 + 0.06 * fall)) - 0.0085, np.maximum(z - 1.560 - 0.02 * np.cos(a * 2), 1.405 - 0.05 * np.cos(a) ** 2 - 0.045 * (x < -0.05) + ragged * 1.2 - z))
    # Fillene rundt hoftene.
    low = smooth(1.02, 0.55, z)
    skirt = np.hypot(x / 1.08, (y - 0.01) / 0.90) - (0.128 + 0.095 * low + 0.012 * np.sin(a * 12 + 2 * np.sin(a * 3)) * low)
    end = np.where(np.abs(a) < 0.55, 0.60, np.where(np.abs(a) > 2.3, 0.52, 0.80)) + ragged
    split = 0.050 * smooth(0.96, 0.75, z) - np.minimum(np.abs(np.abs(a) - 0.62), np.abs(np.abs(a) - 2.2)) * 0.17
    return np.minimum(shawl, np.maximum(np.maximum(np.abs(skirt) - 0.0085, np.maximum(end - z, z - 1.015)), split))


def straps(p):
    x, y, z = p.T
    d = np.maximum(np.abs(np.hypot(x / 1.08, (y - 0.010) / 0.90) - 0.137) - 0.013, np.abs(z - 1.018 - 0.06 * x) - 0.022)
    band = np.abs((x * 0.62 + (z - 1.29) * 0.78) - 0.0) - 0.019    # fra høyre skulder... til venstre hofte, over ribbeina
    hull = np.abs(np.hypot(x / 1.05, (y - 0.005) / 0.86) - 0.158) - 0.007
    d = np.minimum(d, np.maximum(np.maximum(hull, band), np.maximum(1.03 - z, z - 1.47)))
    e, w = vec(*ELBOW), vec(*WRIST)
    brace = tube(p, [tuple(e + (w - e) * 0.28), tuple(e + (w - e) * 0.90)], (0.039, 0.032))
    d = np.minimum(d, np.maximum(np.abs(brace) - 0.007, np.where(x < 0, 9, -9)))
    return np.minimum(d, quiver(p))


Q0, Q1 = (0.075, 0.150, 1.130), (-0.115, 0.190, 1.535)      # koggeret, fra bunnen til åpningen bak høyre skulder


def quiver(p):
    d = tube(p, [Q0, Q1], (0.043, 0.056))
    t = f.along(p, [Q0, Q1])
    d = np.minimum(d, np.maximum(tube(p, [Q0, Q1], (0.050, 0.063)), np.minimum(np.abs(t - 0.90) - 0.035, np.abs(t - 0.22) - 0.03)))
    way = (vec(*Q1) - vec(*Q0)) / np.linalg.norm(vec(*Q1) - vec(*Q0))
    out = (p - vec(*Q1)) @ way
    inner = np.linalg.norm((p - vec(*Q1)) - out[:, None] * way, axis=1) - 0.043
    return np.maximum(np.maximum(d, out - 0.004), -np.maximum(inner, -out - 0.10))


def parts(p):
    return (around(p, (-0.45, -0.24, -0.02), (0.45, 0.20, 2.13), bones) + 0.0022 * (noise(p, 60, 2) - 0.5), sinews(p),
            around(p, (-0.30, -0.24, 0.46), (0.30, 0.25, 1.60), wear) + 0.003 * (noise(p, 26, 2) - 0.5), around(p, (-0.40, -0.18, 0.86), (0.40, 0.28, 1.62), straps))


def shape(p):
    a, b, c, d = parts(p)
    return np.minimum(np.minimum(join(a, b, 0.010), c), d)


# --- Fargene ---

def pores(p):
    crack = np.abs(noise(p, (26, 26, 9), 3) - 0.5)
    return -0.0022 * smooth(0.030, 0, crack) + 0.0016 * noise(p, 150, 2) + 0.0030 * noise(p, 38, 2)


def weave(p):
    x, y, z = p.T
    return 0.0011 * np.sin(z * 850) * np.sin(np.arctan2(x, -y) * 170) + 0.006 * noise(p, (16, 16, 5), 3)


def hide(p):
    return 0.0040 * noise(p, 45, 3) + 0.0014 * noise(p, 210, 1)


def edges(p, n, h=0.009):
    return np.clip(shape(p - n * h) / h + 1.0, 0, 1)


def skin(p, n, open_):
    x, y, z = p.T
    bare, flesh, rag, strap = parts(p)
    worn = edges(p, n)
    c = f.mix(OLD, BONE, smooth(0.30, 0.66, noise(p, 9, 3)))
    c = f.mix(c, STAIN, 0.75 * smooth(0.50, 0.72, noise(p + 13, 7, 3)))
    c = f.mix(c, STAIN * 0.7, 0.8 * smooth(0.022, 0.004, np.abs(noise(p, (26, 26, 9), 3) - 0.5)) * smooth(0.40, 0.55, noise(p + 5, 12, 2)))  # sprekker
    c = f.mix(c, vec(0.80, 0.75, 0.62), 0.45 * smooth(0.35, 0.85, worn))      # blankslitt på kantene
    horn = (z > 1.875) & (np.abs(x) > 0.085)
    c = f.mix(c, f.mix(vec(0.055, 0.045, 0.040), vec(0.28, 0.22, 0.15), smooth(2.02, 1.90, z)), 0.92 * horn)
    q = np.stack([np.abs(x), y, z], 1)
    socket = np.linalg.norm((q - vec(EYE[0], EYE[1] + 0.006, EYE[2])) / vec(0.040, 0.050, 0.036), axis=1)
    c = f.mix(c, SOOT * 0.5, 0.95 * smooth(1.12, 0.92, socket) * (y < 0.0))
    nose = tube(q, [(0.004, -0.128, 1.728), (0.012, -0.122, 1.700)], (0.012, 0.016))
    c = f.mix(c, SOOT * 0.5, 0.9 * smooth(0.006, -0.004, nose))
    c = f.mix(c, STAIN * 0.55, 0.6 * smooth(0.07, 0.0, np.abs(z - 1.630)) * (y < -0.02) * (np.abs(x) < 0.08))
    claw = ((z < 0.045) & (y < -0.13)) | ((np.abs(x) > 0.26) & (z < 0.765))
    c = f.mix(c, vec(0.085, 0.065, 0.050), 0.85 * claw)
    c = c * v.lit(p, n, pores)[:, None]
    on = smooth(0.004, -0.002, flesh - bare) * (flesh < 0.012)
    c = f.mix(c, SINEW * (0.55 + 0.9 * noise(p, (60, 60, 14), 2))[:, None], on)
    least = np.minimum(np.minimum(bare, flesh), np.minimum(rag, strap))
    on = rag < least + 0.0015
    if on.any():
        q_, m = p[on], n[on]
        rags = f.mix(CLOTH * 0.55, CLOTH * 1.35, smooth(0.3, 0.7, noise(q_, (9, 9, 3), 3)))
        rags = f.mix(rags, DUST * 0.6, 0.55 * smooth(0.55, 0.75, noise(q_ + 3, 7, 3)))
        c[on] = rags * v.lit(q_, m, weave)[:, None]
    on = strap < least + 0.0015
    if on.any():
        q_, m = p[on], n[on]
        skin_ = f.mix(LEATHER * 0.55, LEATHER * 1.3, smooth(0.3, 0.7, noise(q_, 20, 3)))
        skin_ = f.mix(skin_, LEATHER * 2.4, 0.6 * smooth(0.45, 0.9, worn[on]))
        t = f.along(q_, [Q0, Q1])
        ring = (quiver(q_) < 0.003) & ((np.abs(t - 0.90) < 0.036) | (np.abs(t - 0.22) < 0.031))
        skin_ = f.mix(skin_, vec(0.30, 0.20, 0.085), 0.8 * ring)
        c[on] = skin_ * v.lit(q_, m, hide)[:, None]
    grime = smooth(0.45, 0.70, noise(p + 31, 8, 3))
    c = f.mix(c, DUST * 0.75, 0.45 * smooth(0.34, 0.02, z) * (0.4 + 0.6 * grime))
    c = f.mix(c, SOOT, 0.35 * grime * (1 - open_))
    return LIFT * c * (open_ ** 1.05 * (0.80 + 0.20 * n[:, 2]))[:, None]


# --- Tennene, pilene i koggeret og glørne i øynene ---

def bits():
    out = v.Pieces()
    rng = np.random.default_rng(9)
    tooth, root = vec(0.74, 0.66, 0.48), vec(0.34, 0.24, 0.15)
    for i in range(10):
        t = (i + 0.5) / 10 * 2 - 1
        for up in (1, -1):
            if (i, up) in ((3, 1), (7, -1)):
                continue     # to er slått ut
            x, y = 0.050 * t, -0.132 + 0.052 * t * t + (0.006 if up < 0 else 0)
            long = (0.030 if up > 0 else 0.027) + 0.012 * rng.random() + (0.012 if abs(abs(t) - 0.5) < 0.12 else 0)
            z = 1.660 if up > 0 else 1.612
            out.ring([(x, y + 0.004, z + up * 0.004), (x, y - 0.003, z - up * long * 0.55), (x, y + 0.001, z - up * long)], [0.0068, 0.0052, 0.0008], [root, tooth * 0.9, tooth], 'Hode' if up > 0 else 'Kjeve', 5)
    q0, q1 = np.array(Q0), np.array(Q1)
    way = (q1 - q0) / np.linalg.norm(q1 - q0)
    a = np.cross(way, (0, 1, 0)); a /= np.linalg.norm(a)
    b = np.cross(way, a)
    for i in range(5):
        w = i * 2 * pi / 5 + 0.4
        foot = q1 + (a * cos(w) + b * sin(w)) * 0.022 - way * 0.09
        lean = way + (a * cos(w) + b * sin(w)) * 0.10
        top = foot + lean * (0.20 + 0.025 * (i % 3))
        out.ring([foot, top], [0.0045, 0.0045], [LEATHER, LEATHER * 1.4], 'Bryst', 5, (a, b))
        for k in range(3):
            u = w + k * 2 * pi / 3
            side = a * cos(u) + b * sin(u)
            first = len(out.points)
            for q in (top - lean * 0.075 + side * 0.004, top - lean * 0.060 + side * 0.021, top - lean * 0.008 + side * 0.019, top - lean * 0.002 + side * 0.004):
                out.points.append(q); out.colours.append(vec(0.30, 0.045, 0.035) * (1.3 if k else 0.8)); out.bones.append('Bryst')
            out.faces.append((first, first + 1, first + 2, first + 3))
    return out


def glow():
    points, faces = [], []
    for m in (-1, 1):
        first, n = len(points), 10
        points.append((m * EYE[0], EYE[1] + 0.020, EYE[2] - 0.001))
        for i in range(n):
            w = 2 * pi * i / n
            points.append((m * EYE[0] + 0.0135 * cos(w), EYE[1] + 0.028, EYE[2] - 0.001 + 0.0115 * sin(w)))
        faces += [(first, first + 1 + i, first + 1 + (i + 1) % n) for i in range(n)]
    return np.array(points), faces


# --- Knoklene, vektene og bevegelsene ---

NAMES = [('Rot', (0, 0, 0), (0, 0, 0.15), None), ('Hofte', (0, 0.02, 0.96), (0, 0.02, 1.09), 'Rot'), ('Rygg', (0, 0.03, 1.09), (0, 0.045, 1.22), 'Hofte'),
         ('Bryst', (0, 0.045, 1.22), (0, 0.040, 1.48), 'Rygg'), ('Hode', (0, 0.020, 1.57), (0, 0.015, 1.92), 'Bryst'), ('Kjeve', (0, 0.018, 1.725), (0, -0.12, 1.600), 'Hode'), ('Munn', (0, -0.14, 1.64), (0, -0.27, 1.64), 'Hode')]
for m, side in ((1, 'L'), (-1, 'R')):
    at = lambda q: (q[0] * m, q[1], q[2])
    NAMES += [(f'Lår.{side}', at(HIP), at(KNEE), 'Hofte'), (f'Legg.{side}', at(KNEE), at(ANKLE), f'Lår.{side}'), (f'Fot.{side}', at(ANKLE), at((ANKLE[0], -0.18, 0.03)), f'Legg.{side}'),
              (f'Overarm.{side}', at(SHOULDER), at(ELBOW), 'Bryst'), (f'Underarm.{side}', at(ELBOW), at(WRIST), f'Overarm.{side}'), (f'Hånd.{side}', at(WRIST), at((WRIST[0], WRIST[1] - 0.05, WRIST[2] - 0.09)), f'Underarm.{side}')]


def weights(p):
    """Hver knokkel er stiv. Bare tøyet, halsen og ryggen bøyer seg."""
    x, y, z = p.T
    zero = np.zeros(len(p), np.float32)
    w = {name: zero.copy() for name, *_ in NAMES if name not in ('Rot', 'Munn')}
    bare, flesh, rag, strap = parts(p)
    q = np.stack([np.abs(x), y, z], 1)
    body_ = np.minimum(np.minimum(cage(q), spine(q)), pelvis(q))
    head_, arms_, legs_ = skull(p), arm(q), leg(q)
    limb = np.minimum(arms_, legs_)
    # Resten: ryggen fra hoften til brystet.
    up, mid = smooth(1.13, 1.21, z), smooth(1.03, 1.11, z)
    w['Bryst'], w['Rygg'], w['Hofte'] = up, (1 - up) * mid, (1 - up) * (1 - mid)
    def put(where, name, share=None):
        k = np.where(where, 1 if share is None else share, 0)
        for o in w:
            w[o] = w[o] * (1 - k)
        w[name] = w[name] + k
    neck = smooth(1.50, 1.58, z) * (np.abs(x) < 0.25)
    put(neck > 0, 'Hode', neck)
    put((jaw(q) < np.minimum(cut(head_, jaw(q) - 0.002, 0.001), 9) + 0.004) & (z < 1.715) & (z < 1.640 + 0.9 * np.maximum(y + 0.03, 0)), 'Kjeve')
    cloth = (rag < np.minimum(np.minimum(bare, flesh), strap) + 0.003)
    for m, side in ((1, 'L'), (-1, 'R')):
        mine = x * m > 0
        near = mine & (arms_ < np.minimum(body_, legs_) + 0.004) & ~cloth & (q[:, 0] > 0.165) & (z < 1.49)
        near |= mine & (strap < 0.006) & (q[:, 0] > 0.27) & (z < 1.2)
        near |= mine & (flesh < bare) & (q[:, 0] > 0.215) & (z > 0.8)
        lower = smooth(ELBOW[2] + 0.012, ELBOW[2] - 0.012, z)
        hand = smooth(WRIST[2] + 0.010, WRIST[2] - 0.012, z)
        put(near, f'Overarm.{side}'); put(near, f'Underarm.{side}', lower); put(near, f'Hånd.{side}', hand)
        near = mine & (legs_ < np.minimum(body_, arms_) + 0.002) & ~cloth & (z < 0.985) & (q[:, 0] < 0.26)
        near |= mine & (flesh < bare) & (z < 0.93) & (q[:, 0] < 0.26)
        low = smooth(KNEE[2] - 0.004, KNEE[2] - 0.026, z)
        foot = smooth(ANKLE[2] - 0.010, ANKLE[2] - 0.030, z)
        put(near, f'Lår.{side}'); put(near, f'Legg.{side}', low); put(near, f'Fot.{side}', foot)
    # Fillene følger hoften og lårene. Sjalet følger brystet, og litt med armene ytterst.
    skirt = cloth & (z < 1.03)
    sway, half = 0.85 * smooth(0.98, 0.64, z), smooth(-0.10, 0.10, x)
    put(skirt, 'Hofte'); put(skirt, 'Lår.L', sway * half); put(skirt, 'Lår.R', np.where(half < 1, sway * (1 - half) / np.maximum(1 - sway * half, 1e-6), 0))
    shawl = cloth & (z > 1.2)
    put(shawl, 'Bryst')
    for m, side in ((1, 'L'), (-1, 'R')):
        put(shawl & (x * m > 0), f'Overarm.{side}', 0.35 * smooth(0.17, 0.27, q[:, 0]))
    put(quiver(p) < 0.004, 'Bryst')
    total = np.maximum(sum(w.values()), 1e-6)
    return {k: a / total for k, a in w.items()}


def action(rig, name, frames):
    """Som i lag_vakt.py, men med en hånd på hver side: 'hånd.L' og 'hånd.R' er steder."""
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
                v.bend(rig, f'Lår.{side}', f'Legg.{side}', (m * 0.145, y + 0.035, z + 0.095), (m * 0.15, -1, 0))
                v.hold(rig, f'Fot.{side}', tilt)
            if f'hånd.{side}' in pose:
                v.bend(rig, f'Overarm.{side}', f'Underarm.{side}', pose[f'hånd.{side}'], (m * 0.6, 0.8, -0.2))
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        for b in (hip, root):
            b.keyframe_insert('location', frame=frame)


def stand():
    """Hodet rykker litt til siden, og kjeven klaprer. Et skjelett puster ikke."""
    out = {}
    for i in range(17):
        w = 2 * pi * i / 16
        tick = 9 * (smooth(0.30, 0.34, i / 16) - smooth(0.62, 0.66, i / 16))
        rattle = 7 * abs(sin(5 * w)) * (0.30 < i / 16 < 0.52)
        out[72 * i / 16] = {'Hofte': (3, 1.5 * sin(w), 2 * sin(w)), 'Rygg': (6, 0, 0), 'Bryst': (9 + sin(2 * w), 0, 3 * sin(w)), 'Hode': (-12 + sin(2 * w), tick, 9 * sin(w)), 'Kjeve': (5 + rattle, 0, 0),
                            'flytt': (0.010 * sin(w), 0.01, -0.050 + 0.004 * sin(2 * w)), 'fot.L': (-0.09, 0, 0), 'fot.R': (0.10, 0, 0), 'hånd.L': (0.34, -0.20, 1.00 + 0.01 * sin(w)), 'hånd.R': (-0.36, -0.06, 0.93 + 0.01 * cos(w))}
    return out


def walk(length, reach, lift, lean, run=False):
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        out[length * t] = {
            'Hofte': (lean * 0.4, 4 * sin(w), 9 * cos(w)), 'Rygg': (lean * 0.4 + 3, 0, -5 * cos(w)), 'Bryst': (lean * 0.5 + 5, -3 * sin(w), -11 * cos(w)), 'Hode': (-lean * 1.2 - 6, 4 * sin(2 * w), 5 * cos(w)), 'Kjeve': (6 + 8 * abs(sin(2 * w)), 0, 0),
            'flytt': (0.022 * sin(w), -0.02, (-0.095 if run else -0.060) + (0.035 if run else 0.016) * cos(2 * w + (1.2 if run else 0))), 'fot.L': v.foot(t, reach, lift, 0.42 if run else 0.56), 'fot.R': v.foot(t + 0.5, reach, lift, 0.42 if run else 0.56),
            'hånd.L': (0.33, -0.22 - 0.09 * sin(w), 1.03), 'hånd.R': (-0.35, -0.10 + (0.20 if run else 0.12) * sin(w), 0.97 + 0.03 * cos(2 * w))}
    return out


def struck():
    out = {}
    for frame, hit in ((0, 0), (3, 1), (8, 0.7), (13, 0.3), (20, 0)):
        out[frame] = {'Hofte': (-9 * hit, 0, 12 * hit), 'Rygg': (6 - 14 * hit, 0, 0), 'Bryst': (9 - 22 * hit, 8 * hit, 10 * hit), 'Hode': (-12 - 24 * hit, 14 * hit, -14 * hit), 'Kjeve': (5 + 28 * hit, 0, 0), 'flytt': (0, 0.10 * hit, -0.05 - 0.05 * hit),
                      'fot.L': (-0.09, 0, 0), 'fot.R': (0.10 + 0.14 * hit, 0, 0), 'hånd.L': (0.34 + 0.10 * hit, -0.20, 1.0 + 0.18 * hit), 'hånd.R': (-0.36 - 0.12 * hit, -0.02, 0.93 + 0.20 * hit)}
    return out


def whole(points, faces, least=400):
    """Tar bort løse smuler, ellers bruker forenklingen opp trekantene på dem."""
    n = len(points)
    _, part = connected_components(coo_matrix((np.ones(len(faces) * 2), (np.r_[faces[:, 0], faces[:, 1]], np.r_[faces[:, 1], faces[:, 2]])), (n, n)), directed=False)
    many = np.bincount(part)
    keep = many[part] >= least
    print('deler', len(many), 'beholdt', (many >= least).sum(), sorted(many)[-12:])
    new = np.cumsum(keep) - 1
    return points[keep], new[faces[keep[faces].all(1)]]


def main():
    s.clean()
    v.BONES = NAMES
    rig = v.skeleton()
    points, faces = f.surface(shape, (-0.46, -0.27, -0.02), (0.46, 0.29, 2.14), 0.0052)
    points, faces = whole(points, faces)
    figure = f.make_mesh('Kropp', points, faces, TRIANGLES)
    image = cv2.resize(f.paint(figure, 2048, shape, skin), (1024, 1024), interpolation=cv2.INTER_AREA)
    figure.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.8))
    f.bind(figure, rig, weights(f.points_of(figure.data)))
    b = bits()
    f.bind(v.coloured('Tenner og piler', b.points, b.faces, b.colours, 0.6), rig, v.one_each(b.bones))
    points, faces = glow()
    mesh = f.make_mesh('Glød', points, v.Faces(faces))
    mesh.data.materials.append(f.material('Glød', (0.30, 0.80, 0.95), glow=0.9, two_sided=True))
    f.bind(mesh, rig, {'Hode': np.ones(len(points), np.float32)})
    action(rig, 'Stå', stand())
    action(rig, 'Gå', walk(28, 0.25, 0.10, 6))
    action(rig, 'Løp', walk(16, 0.40, 0.20, 20, run=True))
    action(rig, 'Truffet', struck())
    s.note('Dette er skjelettet med bue. Den skal se mot -Y. Ikke gi nytt navn til knokler eller bevegelser.\n')
    s.save(v.OUT)


if __name__ == '__main__':
    main()
