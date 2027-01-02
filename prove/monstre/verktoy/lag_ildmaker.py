"""Bygger The Fire Maker etter tegningen til Martin.

Gulaktig hud og bar overkropp, en blank, grå maske uten øyne, en rund boks på hver side av hodet og en reim rundt bakhodet.
Den venstre armen er blitt til en flammekaster: brent, rød skulder med svarte takker, grått rør, og en tank med varselstrekant under.
I den høyre siden er det et brannsår, og den høyre hånden er fri, med sprikende fingre. Brannsårene er tørre, med glør i sprekkene, ikke blod.
Beina er ikke på tegningen. De har svidde vernebukser og støvler.
Kjør: python lag_ildmaker.py <ildmaker.blend>, og så eksporter.py
"""
from math import cos, pi, sin

import bpy
import cv2
import numpy as np
from mathutils import Vector

import form as f
import lag_vakt as v
import skjelett as s
from form import ball, cut, join, noise, smooth, tube, vec

SHOULDER, ELBOW, WRIST = (0.222, 0.012, 1.452), (0.318, 0.050, 1.168), (0.362, -0.045, 0.915)   # høyre arm, speilet
HIP, KNEE, ANKLE = (0.098, 0.010, 0.935), (0.130, -0.022, 0.510), (0.140, 0.035, 0.095)
STUMP = np.array((0.318, 0.050, 1.168))                     # den venstre albuen, der flammekasteren begynner
U = np.array((0.16, -0.34, -0.93)); U /= np.linalg.norm(U)   # langs røret
V = np.array((-0.40, 0.90, 0.0)); V -= U * (U @ V); V /= np.linalg.norm(V)  # den siden tanken henger på, som er under når den sikter
W = np.cross(U, V)
LONG = 0.70                                                 # fra albuen til munningen
HEAD = (0, 0.000, 1.742)
CUP = (0.108, -0.030, 1.690)


def mirror(p):
    return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)


def gun(p):
    """Stedet målt fra albuen: bortover røret, ned mot tanken og ut til siden."""
    q = p - STUMP.astype(np.float32)
    return q @ U.astype(np.float32), q @ V.astype(np.float32), q @ W.astype(np.float32)


# --- Kroppen ---

def right_arm(q):
    a, b, c = (np.array(k) for k in (SHOULDER, ELBOW, WRIST))
    d = tube(q, [SHOULDER, ELBOW, WRIST], (0.062, 0.044, 0.030))
    d = join(d, ball(q, a + (0.014, 0, -0.018), (0.072, 0.074, 0.088)), 0.03)
    d = join(d, ball(q, a * 0.50 + b * 0.50 + (0, -0.022, 0), (0.048, 0.050, 0.094)), 0.03)
    d = join(d, ball(q, a * 0.42 + b * 0.58 + (0, 0.026, 0), (0.046, 0.042, 0.100)), 0.03)
    d = join(d, ball(q, b * 0.72 + c * 0.28 + (0.006, 0, 0), (0.050, 0.046, 0.085)), 0.03)
    x, y, z = WRIST
    d = join(d, ball(q, (x + 0.004, y - 0.016, z - 0.046), (0.026, 0.044, 0.052)), 0.02)
    for k in range(4):       # sprikende fingre, som på tegningen
        g = k - 1.5
        d = join(d, tube(q, [(x + 0.004, y - 0.016 + 0.020 * g, z - 0.078), (x + 0.016, y - 0.020 + 0.037 * g, z - 0.128), (x + 0.006, y - 0.024 + 0.052 * g, z - 0.172 + 0.008 * abs(g)), (x - 0.008, y - 0.028 + 0.058 * g, z - 0.208 + 0.012 * abs(g))], (0.0140, 0.0125, 0.0105, 0.0040)), 0.010)
    return join(d, tube(q, [(x - 0.006, y - 0.040, z - 0.030), (x - 0.022, y - 0.082, z - 0.070), (x - 0.026, y - 0.104, z - 0.112)], (0.0150, 0.0125, 0.0045)), 0.012)


def jag(p, k=13):
    """Takkene der det brente slutter."""
    a = np.arctan2(p[:, 2] - 1.385, p[:, 1] - 0.01)                                          # rundt skulderen, sett fra siden
    a = a * k / (2 * pi) + 0.5 * noise(p, 7, 2)
    return np.abs(a % 1 - 0.5) * 2 * (0.45 + 0.55 * np.abs(np.sin(np.floor(a) * 2.4)))      # noen er lange og noen er korte


def left_arm(p):
    a, b = np.array(SHOULDER), np.array(ELBOW)
    d = tube(p, [SHOULDER, ELBOW, tuple(STUMP + U * 0.05)], (0.066, 0.056, 0.060))
    d = join(d, ball(p, a + (0.016, 0, -0.014), (0.078, 0.078, 0.090)), 0.03)
    d = join(d, ball(p, a * 0.45 + b * 0.55, (0.060, 0.066, 0.100)), 0.03)
    t, _, _ = gun(p)
    return np.maximum(d, t - 0.045 - 0.040 * jag(p, 9))       # kjøttet slutter i flak utenpå metallet


def trunk(p):
    q = mirror(p)
    x, y, z = q.T
    d = ball(q, (0, 0.016, 1.335), (0.172, 0.114, 0.200))
    d = join(d, ball(q, (0, 0.008, 1.100), (0.134, 0.098, 0.170)), 0.07)
    d = join(d, ball(q, (0, 0.012, 0.960), (0.142, 0.106, 0.110)), 0.05)
    d = join(d, tube(q, [(0, 0.030, 1.505), (0.215, 0.016, 1.462)], (0.078, 0.052)), 0.05)
    d = join(d, ball(q, (0.135, 0.050, 1.320), (0.064, 0.060, 0.150)), 0.05)            # ryggen ut mot armhulen
    d = join(d, ball(q, (0.086, -0.060, 1.392), (0.098, 0.044, 0.064)), 0.045)          # brystmusklene
    d = join(d, tube(q, [(0, 0.030, 1.50), (0, 0.008, 1.66)], (0.074, 0.062)), 0.045)
    d = join(d, tube(q, [(0.012, -0.060, 1.462), (0.060, -0.030, 1.620)], (0.014, 0.018)), 0.025)
    return join(d, tube(q, [(0.014, -0.082, 1.462), (0.185, -0.030, 1.486)], (0.011, 0.013)), 0.028)   # kragebein


def muscle(p):
    q = mirror(p)
    x, y, z = q.T
    front, back = smooth(-0.01, -0.05, y), smooth(0.02, 0.06, y)
    belly = smooth(1.02, 1.06, z) * smooth(1.27, 1.22, z) * front
    d = 0.0075 * belly * (np.exp(-(x / 0.011) ** 2) + np.exp(-((x - 0.072) / 0.014) ** 2) + 0.8 * smooth(0.55, 1, np.cos((z - 1.01) * 2 * pi / 0.068)) * smooth(0.075, 0.055, x))
    side = smooth(0.070, 0.105, x) * smooth(1.10, 1.16, z) * smooth(1.34, 1.28, z)
    d += 0.0036 * side * (0.5 - 0.5 * np.cos((z + 0.5 * x + 0.3 * y) * 2 * pi / 0.046))  # ribbeina
    d += 0.0110 * back * np.exp(-(x / 0.013) ** 2) * smooth(1.0, 1.1, z) * smooth(1.60, 1.50, z)
    d += 0.0060 * back * np.exp(-((x - 0.055 - 0.18 * np.maximum(1.42 - z, 0)) / 0.018) ** 2) * smooth(1.18, 1.26, z) * smooth(1.48, 1.42, z)
    return d


def skull(p):
    q = mirror(p)
    d = ball(q, HEAD, (0.094, 0.114, 0.126))
    d = join(d, ball(q, (0, -0.045, 1.655), (0.062, 0.066, 0.062)), 0.05)
    return join(d, ball(q, (0, 0.045, 1.66), (0.066, 0.060, 0.07)), 0.05)


def leg(q):
    d = tube(q, [HIP, KNEE, ANKLE], (0.090, 0.066, 0.055))
    d = join(d, ball(q, (KNEE[0], KNEE[1] + 0.030, 0.36), (0.060, 0.064, 0.115)), 0.04)
    return join(d, ball(q, (HIP[0] + 0.01, HIP[1] + 0.035, 0.90), (0.080, 0.080, 0.10)), 0.05)


def boot(q):
    x, y, z = ANKLE
    d = tube(q, [(x - 0.004, 0.026, 0.315), (x, y, 0.13)], (0.070, 0.062))
    d = join(d, tube(q, [(x, y + 0.012, 0.062), (x + 0.008, y - 0.120, 0.052), (x + 0.012, y - 0.178, 0.050)], (0.060, 0.056, 0.050)), 0.04)
    top = d - 0.006 * smooth(0.012, 0.004, np.abs(q[:, 2] - 0.300))
    for k in (0.165, 0.245):        # reimer
        top = top - 0.007 * smooth(0.018, 0.013, np.abs(q[:, 2] - k - 0.10 * (q[:, 1] - 0.03)))
    sole = np.maximum(d - 0.010, q[:, 2] - 0.032)
    return np.maximum(np.minimum(np.maximum(top, q[:, 2] - 0.325), sole), 0.002 - q[:, 2])


def cloth(p):
    """Buksa. Den er revet og svidd over støvlene."""
    q = mirror(p)
    x, y, z = p.T
    d = np.minimum(join(leg(q), ball(q, (0, 0.012, 0.955), (0.148, 0.112, 0.105)), 0.05), 9) - 0.008
    fold = noise(p, (13, 13, 34), 3) - 0.5
    near = np.maximum(smooth(0.13, 0.02, np.abs(z - 0.50)), smooth(0.13, 0.0, np.abs(z - 0.28)))
    d = d + 0.022 * fold * (0.35 + 0.65 * near) + 0.006 * np.sin(z * 150 + 9 * noise(p, 6, 2)) * near * 0.6
    pad = ball(q, (KNEE[0], KNEE[1] - 0.055, KNEE[2] + 0.005), (0.056, 0.032, 0.070))   # lapper på knærne
    d = join(d, pad, 0.008)
    return np.maximum(np.maximum(d, z - 1.015), 0.250 + 0.060 * (noise(p, (28, 28, 5), 2) - 0.4) - z)


def belt(p):
    x, y, z = p.T
    q = mirror(p)
    d = np.maximum(ball(q, (0, 0.012, 1.000), (0.151, 0.117, 0.19)) - 0.006, np.abs(z - 1.000 - 0.05 * y) - 0.023)
    buckle = np.maximum.reduce([np.abs(x) - 0.033, np.abs(z - 0.992) - 0.029, np.abs(y + 0.116) - 0.013])
    d = np.minimum(d, buckle)
    for a, b in ((-0.142, -0.035), (-0.146, 0.020)):        # små vesker på høyre side
        d = np.minimum(d, join(ball(p, (a, b, 0.972), (0.026, 0.026, 0.040)), np.full(len(p), 9, np.float32), 0.01))
    return d


def cracks(p):
    a = np.abs(noise(p + 3, (20, 20, 15), 3) - 0.5)
    b = np.abs(noise(p + 31, (52, 52, 40), 2) - 0.5)
    return np.maximum(smooth(0.032, 0.006, a), 0.55 * smooth(0.035, 0.008, b))


def burnt(p):
    """Den røde, brente armen, og såret i siden. 1 midt i det, og så kommer de svarte takkene."""
    x, y, z = p.T
    t = (p - vec(*SHOULDER)) @ (vec(*ELBOW) - vec(*SHOULDER)) / np.sum((vec(*ELBOW) - vec(*SHOULDER)) ** 2)
    off = np.maximum(left_arm(p) - trunk(p) - 0.004, 0) / 0.060                               # og litt inn over brystet, i takker
    arm = np.where(x > 0.06, np.minimum((x - 0.215) / 0.16 + 0.80 * jag(p, 15), 0.3 + t * 2) - off * smooth(1.36, 1.30, z) * 1.6, -1)
    cut_ = (p - vec(-0.120, -0.055, 1.098)) @ vec(-0.80, 0.18, -0.57)                     # ut til siden
    across = np.abs((p - vec(-0.120, -0.055, 1.098)) @ vec(-0.57, 0.0, 0.80))
    teeth = np.abs((across / 0.030 + 0.6 * noise(p, 12, 2)) % 1 - 0.5) * 2
    wound = 1 - across / 0.060 + 0.3 * smooth(-0.05, 0.05, cut_) - 1.2 * np.maximum(-cut_ - 0.005, 0) / 0.075 * (0.35 + 0.9 * teeth)
    wound = np.where((x < -0.02) & (x > -0.235) & (y < 0.085) & (np.abs(z - 1.10) < 0.13), wound, -1)
    return np.clip(arm, -1, 1), np.clip(wound, -1, 1)


def flesh(p):
    q = mirror(p)
    x, y, z = p.T
    d = trunk(p) + muscle(p)
    arms = np.where(x > 0, left_arm(p), right_arm(q))
    d = join(d, arms, 0.035)
    d = join(d, skull(p), 0.03)
    arm, wound = burnt(p)
    hot = np.clip(np.maximum(arm, wound), 0, 1)
    d = d + 0.006 * smooth(0.0, 0.5, wound)
    d = d + 0.0050 * cracks(p) * smooth(0, 0.35, hot) - 0.0030 * (noise(p, 46, 2) - 0.5) * (0.4 + 1.6 * hot)
    return np.maximum(d, np.where(np.abs(x) > 0.25, -9, 0.93 - z))


def body(p):
    return np.minimum(np.minimum(flesh(p), cloth(p)), np.minimum(boot(mirror(p)), belt(p)))


# --- Masken og flammekasteren ---

def disc(p, a, b, r, edge=0.006):
    """En sylinder fra a til b med runde kanter."""
    a, b = vec(*a), vec(*b)
    way = b - a
    long = np.linalg.norm(way)
    way = way / long
    t = (p - a) @ way
    r_ = np.linalg.norm(p - a - t[:, None] * way, axis=1)
    k = np.stack([r_ - r + edge, np.abs(t - long / 2) - long / 2 + edge], 1)
    return np.linalg.norm(np.maximum(k, 0), axis=1) + np.minimum(k.max(1), 0) - edge


OUT_ = np.array((0.86, -0.50, 0.02)); OUT_ /= np.linalg.norm(OUT_)        # veien boksene på siden peker


def visor_edge(q):
    """Under 0 er innenfor glasset: rund øverst og smalere nederst, som på tegningen."""
    x, y, z = q.T
    return np.maximum(np.hypot(x / 0.074, (z - 1.765) / 0.090) - 1, -9) * 0.075 * (z > 1.765) + (x - 0.074 + 0.30 * np.maximum(1.735 - z, 0)) * (z <= 1.765)


def mask(p):
    q = mirror(p)
    x, y, z = q.T
    face = np.minimum(ball(q, (HEAD[0], HEAD[1] - 0.004, HEAD[2]), (0.100, 0.128, 0.132)), 9)
    edge = visor_edge(q)
    glass = np.maximum.reduce([np.abs(face) - 0.009, edge, y + 0.02, 1.655 - z])
    frame = np.maximum.reduce([np.abs(face) - 0.014, np.abs(edge - 0.004) - 0.0075, y + 0.01, 1.650 - z])
    jaw = np.maximum(join(ball(q, (0, -0.062, 1.650), (0.066, 0.070, 0.052)), ball(q, (0, -0.02, 1.645), (0.076, 0.06, 0.05)), 0.03), y - 0.01)
    d = np.minimum(np.minimum(glass, frame), jaw)
    mouth = disc(q, (0, -0.105, 1.645), (0, -0.152, 1.637), 0.034)
    mouth = np.maximum(mouth, -np.maximum.reduce([disc(q, (0, -0.143, 1.640), (0, -0.17, 1.634), 0.026, 0.001), 0.0032 - np.abs((x + 0.0045) % 0.009 - 0.0045)]))
    d = np.minimum(d, mouth)
    c = np.array(CUP)
    for a, b, r in ((-0.022, 0.014, 0.060), (0.010, 0.030, 0.050), (0.026, 0.037, 0.022)):
        d = np.minimum(d, disc(q, tuple(c + OUT_ * a), tuple(c + OUT_ * b), r, 0.005))
    t = (q - c.astype(np.float32)) @ OUT_.astype(np.float32)
    ring = np.linalg.norm(q - c.astype(np.float32) - t[:, None] * OUT_.astype(np.float32), axis=1)
    d = np.where((t > 0.024), np.maximum(d, -(np.abs(ring - 0.034) - 0.0035)), d)          # ringen i boksen
    head_ = skull(p)
    strap = np.maximum(np.abs(head_ - 0.004) - 0.006, np.abs(z - 1.800 - 0.10 * y) - 0.017)
    strap = np.maximum(strap, -0.050 - y)
    low = np.maximum(np.abs(head_ - 0.003) - 0.005, np.maximum(np.abs(z - 1.690) - 0.010, -0.03 - y))
    return np.minimum(d, np.minimum(strap, low))


TANK = (0.155, 0.375, 0.118, 0.053)       # fra og til langs røret, hvor langt under det, og hvor tykk


def metal(p):
    u, d_, w = gun(p)
    q = np.stack([u, d_, w], 1).astype(np.float32)
    r = np.hypot(d_, w)
    out = disc(q, (0.010, 0, 0), (0.395, 0, 0), 0.046)
    out = np.minimum(out, disc(q, (0.060, 0, 0), (0.100, 0, 0), 0.061, 0.007))           # festet
    for k in range(6):
        a = 2 * pi * (k + 0.5) / 6
        out = np.minimum(out, disc(q, (0.080, 0.058 * cos(a), 0.058 * sin(a)), (0.080, 0.070 * cos(a), 0.070 * sin(a)), 0.0085, 0.002))
    out = np.minimum(out, disc(q, (0.375, 0, 0), (0.410, 0, 0), 0.056, 0.006))
    for k in range(5):                                                                     # kjøleribber
        out = np.minimum(out, disc(q, (0.262 + 0.019 * k, 0, 0), (0.270 + 0.019 * k, 0, 0), 0.055, 0.003))
    lid = np.maximum.reduce([np.abs(u - 0.185) - 0.060, np.abs(d_ + 0.046) - 0.018, np.abs(w) - 0.024])   # kassen oppå
    out = np.minimum(out, join(lid, np.full(len(p), 9, np.float32), 0.01))
    # Røret ut, og munningen. Skjoldet rundt har hull.
    out = np.minimum(out, disc(q, (0.400, 0, 0), (0.600, 0, 0), 0.027))
    shroud = np.maximum(np.abs(r - 0.040) - 0.0042, np.abs(u - 0.505) - 0.100)
    a = np.arctan2(w, d_)
    hole = np.hypot(((u - 0.415) % 0.045 - 0.0225), ((a + (np.floor((u - 0.415) / 0.045) % 2) * pi / 6) % (pi / 3) - pi / 6) * 0.040) - 0.0125
    shroud = np.maximum(shroud, -np.where((u > 0.415) & (u < 0.595), hole, 9))
    out = np.minimum(out, shroud)
    horn = np.maximum(np.abs(r - 0.040 - 0.22 * np.maximum(u - 0.600, 0)) - 0.0065, np.abs(u - 0.648) - 0.052)
    horn = np.maximum(horn, -(np.hypot(u - 0.700, ((a % (pi / 4)) - pi / 8) * 0.060) - 0.010))            # hakkene ytterst
    out = np.minimum(out, horn)
    out = np.minimum(out, disc(q, (0.585, 0, 0), (0.628, 0, 0), 0.020, 0.004))
    a0, a1, low, thick = TANK
    tank = tube(q, [(a0 + 0.045, low, 0), (a1 - 0.045, low, 0)], (thick, thick))
    tank = np.minimum(tank, np.maximum(tank - 0.006, np.minimum(np.abs(u - 0.215), np.abs(u - 0.318)) - 0.009))   # båndene rundt
    out = np.minimum(out, tank)
    for k in (0.215, 0.318):
        out = np.minimum(out, disc(q, (k, 0.03, 0), (k, 0.085, 0), 0.016, 0.003))
    out = np.minimum(out, disc(q, (a1 - 0.006, low, 0), (a1 + 0.022, low, 0), 0.018, 0.004))      # krana
    out = np.minimum(out, tube(q, [(a1 + 0.012, low, 0), (a1 + 0.052, low - 0.012, 0), (a1 + 0.066, 0.065, 0), (a1 + 0.052, 0.035, 0)], (0.0095,) * 4))
    out = np.minimum(out, tube(q, [(0.245, -0.050, 0.018), (0.420, -0.056, 0.018), (0.655, -0.064, 0.012), (0.690, -0.052, 0.008)], (0.0075, 0.0075, 0.0075, 0.0065)))  # tennflammen
    slang = [(a0 + 0.006, low, 0.0), (a0 - 0.05, low + 0.018, 0.012), (a0 - 0.115, 0.082, 0.030), (a0 - 0.120, 0.045, 0.030)]
    return np.minimum(out, tube(q, slang, (0.0125,) * 4) - 0.0015 * np.cos(u * 2 * pi / 0.010))


def gear(p):
    return np.minimum(mask(p), metal(p))


# --- Farger ---

SKIN, PALE, OCHRE = vec(0.86, 0.72, 0.28), vec(0.93, 0.82, 0.46), vec(0.60, 0.43, 0.15)
PINK, RED, CHAR = vec(0.86, 0.50, 0.38), vec(0.60, 0.115, 0.060), vec(0.040, 0.030, 0.028)


def pores(p):
    return -0.0009 * smooth(0.09, 0, np.abs(noise(p, (46, 46, 60), 3) - 0.5)) + 0.0012 * noise(p, 170, 2)


def skin(p, n, open_):
    x, y, z = p.T
    q = mirror(p)
    c = f.mix(OCHRE, SKIN, smooth(0.25, 0.62, noise(p + 1, 8, 3)))
    c = f.mix(c, PALE, 0.55 * smooth(0.52, 0.75, noise(p + 9, 15, 3)))
    # Gammel, rosa arrhud på bryst, nakke og rygg på den siden flammekasteren er.
    scar = smooth(0.05, -0.05, np.hypot((x - 0.085) / 1.0, (z - 1.38) / 1.5) - 0.085 + 0.13 * (noise(p, 11, 3) - 0.5))
    scar = np.maximum(scar, (y > 0) * smooth(0.04, -0.04, np.hypot((x - 0.060) / 0.9, (z - 1.40) / 2.0) - 0.095 + 0.12 * (noise(p + 5, 11, 3) - 0.5)))
    c = f.mix(c, PINK * (0.80 + 0.35 * noise(p, (70, 70, 22), 2))[:, None], 0.85 * scar)
    # Hendene er sotet og røde ytterst.
    c = f.mix(c, vec(0.72, 0.30, 0.13), 0.75 * smooth(0.90, 0.78, z) * (x < -0.27))
    c = f.mix(c, CHAR * 2, 0.75 * smooth(0.775, 0.725, z) * (x < -0.27))
    vein = smooth(0.022, 0.004, np.abs(noise(p + 17, (13, 13, 7), 2) - 0.5))
    c = f.mix(c, OCHRE * 0.72, 0.35 * vein)
    arm, wound = burnt(p)
    for hot in (arm, wound):
        edge = smooth(-0.34, -0.06, hot + 0.16 * (noise(p, 32, 2) - 0.5))
        c = f.mix(c, vec(0.50, 0.25, 0.10), 0.7 * smooth(-0.60, -0.25, hot))
        c = f.mix(c, CHAR, 0.94 * edge)
        deep = smooth(0.06, 0.28, hot + 0.25 * (noise(p + 3, 24, 2) - 0.5))
        c = f.mix(c, RED * (0.55 + 0.95 * noise(p, (38, 38, 20), 3))[:, None], deep)
        c = f.mix(c, CHAR, 0.85 * deep * smooth(0.25, 0.9, cracks(p)))
        glow_ = deep * smooth(0.62, 0.98, cracks(p)) * smooth(0.48, 0.62, noise(p + 41, 12, 2))
        c = f.mix(c, vec(1.0, 0.46, 0.08), glow_)
    c = f.mix(c, CHAR * 1.5, 0.55 * smooth(0.56, 0.74, noise(p + 23, 7, 3)))                # sot
    c = c * v.lit(p, n, pores)[:, None]
    bare, pants, boots, strap = flesh(p), cloth(p), boot(q), belt(p)
    least = np.minimum(np.minimum(bare, pants), np.minimum(boots, strap)) + 0.0015
    on = pants < least
    if on.any():
        k = p[on]
        weave = lambda a: 0.0024 * noise(a, (110, 110, 45), 3)
        t = f.mix(vec(0.20, 0.175, 0.145), vec(0.34, 0.30, 0.24), smooth(0.3, 0.7, noise(k, 9, 3)))
        pad = ball(q[on], (KNEE[0], KNEE[1] - 0.055, KNEE[2] + 0.005), (0.056, 0.032, 0.070)) < 0.004
        t = f.mix(t, vec(0.16, 0.10, 0.06), 0.9 * pad)
        t = f.mix(t, CHAR, 0.9 * smooth(0.42, 0.27, k[:, 2] + 0.12 * (noise(k, 16, 3) - 0.5)))
        t = f.mix(t, CHAR, 0.7 * smooth(0.57, 0.68, noise(k + 7, 9, 3)))
        rim = smooth(0.285, 0.262, k[:, 2]) * smooth(0.5, 0.62, noise(k, 24, 2))
        t = f.mix(t, vec(0.95, 0.38, 0.07), 0.8 * rim)
        c[on] = t * v.lit(k, n[on], weave)[:, None]
    hide = lambda a: 0.0018 * noise(a, (90, 90, 60), 3)
    for where, tone in ((boots < least, vec(0.13, 0.105, 0.085)), (strap < least, vec(0.24, 0.145, 0.075))):
        if where.any():
            k = p[where]
            t = tone * (0.6 + 0.9 * noise(k, 22, 3))[:, None]
            t = f.mix(t, tone * 2.6, 0.6 * smooth(0.60, 0.74, noise(k + 3, 30, 3)))
            brass = (np.abs(k[:, 0]) < 0.035) & (k[:, 1] < -0.10) & (k[:, 2] > 0.9)
            t = f.mix(t, vec(0.55, 0.45, 0.28), 0.9 * brass)
            c[where] = t * v.lit(k, n[where], hide)[:, None]
    return np.clip(c * 1.08, 0, 1) * (open_ ** 0.95 * (0.84 + 0.16 * n[:, 2]))[:, None]


def triangle(u, w, size):
    """Under 0 inni en trekant med spissen mot munningen."""
    return np.maximum(-(u + size * 0.55), 0.5 * u + 0.866 * np.abs(w) - size * 0.55)


def steel(p, n, open_):
    u, d_, w = gun(p)
    on_mask = mask(p) < metal(p)
    wear = smooth(0.54, 0.70, noise(p + 2, 34, 3))
    c = f.mix(vec(0.27, 0.28, 0.29), vec(0.46, 0.47, 0.48), noise(p, (24, 24, 24), 3))
    c = f.mix(c, vec(0.30, 0.17, 0.09), 0.60 * smooth(0.55, 0.72, noise(p + 13, 17, 3)))    # rust
    c = f.mix(c, vec(0.72, 0.72, 0.70), 0.55 * wear)
    # Ytterst er stålet brent blått, brunt og svart.
    hot = smooth(0.50, 0.66, u + 0.05 * (noise(p, 20, 2) - 0.5)) * ~on_mask
    c = f.mix(c, f.mix(vec(0.42, 0.25, 0.12), vec(0.16, 0.18, 0.30), smooth(0.56, 0.62, u)), 0.8 * hot)
    c = f.mix(c, CHAR, smooth(0.63, 0.69, u + 0.03 * noise(p, 30, 2)) * ~on_mask)
    a0, a1, low, thick = TANK
    near = np.stack([u, d_, w], 1).astype(np.float32)
    tank = (tube(near, [(a0 + 0.045, low, 0), (a1 - 0.045, low, 0)], (thick, thick)) < 0.004) & ~on_mask
    enamel = f.mix(vec(0.74, 0.71, 0.62), vec(0.86, 0.84, 0.76), noise(p, 16, 3))
    for side in (-1, 1):
        k = triangle(u - 0.262, d_ - low - 0.004, 0.050)
        here = tank & (w * side > 0.012)
        enamel = np.where((here & (k < 0))[:, None], vec(0.90, 0.60, 0.06), enamel)
        enamel = np.where((here & (np.abs(k + 0.003) < 0.0042))[:, None], CHAR, enamel)
        flame = np.hypot((u - 0.256) / 0.012, (d_ - low - 0.004) / 0.0085) < 1
        flame |= (np.abs(d_ - low - 0.004) < 0.0085 * (1 - (u - 0.256) / 0.026)) & (u > 0.256) & (u < 0.281)
        enamel = np.where((here & flame)[:, None], CHAR, enamel)
    chip = smooth(0.60, 0.66, noise(p + 5, 26, 3))
    enamel = f.mix(enamel, vec(0.33, 0.19, 0.10), 0.9 * chip)
    enamel = f.mix(enamel, CHAR, 0.55 * smooth(0.50, 0.72, noise(p + 8, (9, 9, 9), 3)))
    c = np.where(tank[:, None], enamel, c)
    # Masken: mørkt, blankt glass, grå ramme, og reimer av lær.
    q = mirror(p)
    glass = on_mask & (visor_edge(q) < -0.004) & (p[:, 1] < -0.02) & (p[:, 2] > 1.672) & (np.linalg.norm(q - vec(*CUP), axis=1) > 0.06)
    dark = f.mix(vec(0.105, 0.112, 0.125), vec(0.165, 0.175, 0.19), smooth(1.66, 1.85, p[:, 2]))
    scratch = smooth(0.035, 0.010, np.abs(noise(p + 4, (9, 9, 60), 2) - 0.5)) * smooth(0.55, 0.68, noise(p + 6, 14, 2))
    dark = f.mix(dark, vec(0.42, 0.43, 0.44), 0.14 * scratch)
    c = np.where(glass[:, None], dark, c)
    leather = on_mask & (np.abs(skull(p) - 0.004) < 0.0115) & (p[:, 1] > -0.05) & (np.linalg.norm(q - vec(*CUP), axis=1) > 0.064)
    c = np.where(leather[:, None], vec(0.115, 0.095, 0.080) * (0.6 + 0.9 * noise(p, 40, 3))[:, None], c)
    c = f.mix(c, CHAR, 0.45 * smooth(0.55, 0.75, noise(p + 29, 11, 3)) * ~glass)
    return np.clip(c * (open_ ** 0.9 * (0.86 + 0.14 * n[:, 2]))[:, None], 0, 1)


# --- Gløden i munningen ---

def glow():
    """En skive langt inne i røret, og den lille tennflammen ytterst på det tynne røret."""
    points, faces = [], []
    def place(u, d, w): return tuple(STUMP + U * u + V * d + W * w)
    n = 14
    points.append(place(0.634, 0, 0))
    points += [place(0.631, 0.030 * cos(2 * pi * i / n), 0.030 * sin(2 * pi * i / n)) for i in range(n)]
    faces += [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    at, m = len(points), 7
    points.append(place(0.752, -0.044, 0.004))
    points += [place(0.706, -0.050 + 0.0125 * cos(2 * pi * i / m), 0.006 + 0.0125 * sin(2 * pi * i / m)) for i in range(m)]
    points.append(place(0.690, -0.052, 0.008))
    for i in range(m):
        faces += [(at, at + 1 + i, at + 1 + (i + 1) % m), (at + m + 1, at + 1 + (i + 1) % m, at + 1 + i)]
    return np.array(points), faces


# --- Knoklene, vektene og bevegelsene ---

BONES = [('Rot', (0, 0, 0), (0, 0, 0.15), None), ('Hofte', (0, 0.01, 0.95), (0, 0.01, 1.07), 'Rot'), ('Rygg', (0, 0.01, 1.07), (0, 0.02, 1.22), 'Hofte'),
         ('Bryst', (0, 0.02, 1.22), (0, 0.025, 1.48), 'Rygg'), ('Hode', (0, 0.022, 1.575), (0, 0.005, 1.87), 'Bryst'), ('Munn', (0, -0.14, 1.64), (0, -0.27, 1.64), 'Hode')]
MUZZLE = tuple(STUMP + U * LONG)
for m, side in ((1, 'L'), (-1, 'R')):
    at = lambda q: (q[0] * m, q[1], q[2])
    wrist = tuple(STUMP + U * 0.27) if side == 'L' else at(WRIST)
    tip = tuple(STUMP + U * 0.37) if side == 'L' else at((WRIST[0], WRIST[1] - 0.03, WRIST[2] - 0.10))
    BONES += [(f'Lår.{side}', at(HIP), at(KNEE), 'Hofte'), (f'Legg.{side}', at(KNEE), at(ANKLE), f'Lår.{side}'), (f'Fot.{side}', at(ANKLE), at((ANKLE[0], -0.18, 0.03)), f'Legg.{side}'),
              (f'Overarm.{side}', at(SHOULDER), at(ELBOW), 'Bryst'), (f'Underarm.{side}', at(ELBOW), wrist, f'Overarm.{side}'), (f'Hånd.{side}', wrist, tip, f'Underarm.{side}')]


def weights(p):
    x, y, z = p.T
    q = mirror(p)
    out, used = {}, np.zeros(len(p), np.float32)
    core = trunk(p)
    for side, m in s.SIDES:
        mine = x * m > 0
        d = left_arm(p) if side == 'L' else right_arm(q)
        w = smooth(-0.045, 0.045, core - d) * mine * (z < 1.60) * (np.where(z < 1.06, q[:, 0] > 0.24, True))
        t = f.along(q, [SHOULDER, ELBOW, WRIST if side == 'R' else tuple(STUMP + U * 0.3)])
        low, last = smooth(0.80, 1.18, t), smooth(1.90, 2.0, t) * (side == 'R')
        out[f'Overarm.{side}'], out[f'Underarm.{side}'], out[f'Hånd.{side}'] = w * (1 - low), w * low * (1 - last), w * last
        used += w
    for side, m in s.SIDES:
        w = smooth(0.985, 0.840, z + 0.25 * np.abs(q[:, 0] - 0.10)) * smooth(-0.03, 0.03, x * m) * (1 - np.clip(used, 0, 1))
        t = f.along(q, [HIP, KNEE, ANKLE])
        low, last = smooth(0.84, 1.14, t), smooth(0.135, 0.085, z)
        out[f'Lår.{side}'], out[f'Legg.{side}'], out[f'Fot.{side}'] = w * (1 - low), w * low * (1 - last), w * last
        used += w
    rest = 1 - np.clip(used, 0, 1)
    head, chest, back = smooth(1.53, 1.62, z), smooth(1.15, 1.30, z), smooth(0.99, 1.13, z)
    out['Hode'], out['Bryst'] = rest * head, rest * chest * (1 - head)
    out['Rygg'], out['Hofte'] = rest * back * (1 - chest), rest * (1 - back)
    return out


def raise_gun(rig, elbow, way):
    """Albuen mot elbow, og røret den veien."""
    upper, lower = rig.pose.bones['Overarm.L'], rig.pose.bones['Underarm.L']
    bpy.context.view_layer.update()
    s.aim(rig, upper, elbow)
    bpy.context.view_layer.update()
    s.aim(rig, lower, lower.matrix.to_translation() + Vector(way))


def action(rig, name, frames):
    """'fot.L' er (y, z, vinkel), 'hånd' er stedet til den høyre hånden, og 'rør' er stedet til den venstre albuen og veien røret peker."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    hip = rig.pose.bones['Hofte']
    for frame, pose in frames.items():
        for b in rig.pose.bones:
            s.turn_bone(b, *pose.get(b.name, (0, 0, 0)))
            b.location = (0, 0, 0)
        hip.location = hip.bone.matrix_local.to_quaternion().inverted() @ Vector(pose.get('flytt', (0, 0, 0)))
        for side, m in s.SIDES:
            y, z, tilt = pose[f'fot.{side}']
            v.bend(rig, f'Lår.{side}', f'Legg.{side}', (m * (0.150 + pose.get('bredt', 0)), y + 0.035, z + 0.095), (m * 0.22, -1, 0))
            v.hold(rig, f'Fot.{side}', tilt, 0, m * 9)
        v.bend(rig, 'Overarm.R', 'Underarm.R', pose['hånd'], (-0.7, 0.7, -0.2))
        raise_gun(rig, *pose['rør'])
        for b in rig.pose.bones:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        hip.keyframe_insert('location', frame=frame)


def stand():
    """Tung pust gjennom masken. Røret henger, og hodet legger seg på skakke et øyeblikk."""
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        air = sin(2 * w)
        tilt = 13 * (smooth(0.36, 0.44, t) - smooth(0.66, 0.78, t))
        out[84 * t] = {'Hofte': (4, 0, 2 * sin(w)), 'Rygg': (7 - 1.5 * air, 2, 0), 'Bryst': (9 - 3 * air, 3, 3 * sin(w)), 'Hode': (-14 + 3 * air, tilt, 7 * sin(w)), 'flytt': (0.016 * sin(w), 0.01, -0.055 + 0.005 * air), 'bredt': 0.03,
                       'fot.L': (-0.11, 0, 0), 'fot.R': (0.10, 0, 0), 'hånd': (-0.44, -0.16, 0.99 + 0.012 * air), 'rør': ((0.40, 0.10, 1.13 + 0.008 * air), (0.10 + 0.03 * sin(w), -0.55, -0.80))}
    return out


def walk(length, reach, lift, lean, run=False):
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        still = 0.42 if run else 0.56
        out[length * t] = {
            'Hofte': (lean * 0.4, 4 * sin(w), 9 * cos(w)), 'Rygg': (lean * 0.4 + 4, 2, -5 * cos(w)), 'Bryst': (lean * 0.5 + 6, 3 - 3 * sin(w), -11 * cos(w)), 'Hode': (-lean * 1.2 - 9, 3 * sin(w), 6 * cos(w)), 'bredt': 0.02,
            'flytt': (0.030 * sin(w), -0.02, (-0.095 if run else -0.065) + (0.034 if run else 0.018) * cos(2 * w + (1.2 if run else 0))), 'fot.L': v.foot(t, reach, lift, still), 'fot.R': v.foot(t + 0.5, reach, lift, still),
            'hånd': (-0.42, -0.14 + (0.22 if run else 0.13) * sin(w), 1.02 + 0.04 * cos(2 * w)), 'rør': ((0.40, 0.13 - 0.03 * sin(w), 1.14 + 0.012 * cos(2 * w)), (0.02, -0.85 if run else -0.68, -0.42 + 0.06 * sin(2 * w)))}
    return out


def struck():
    out = {}
    for frame, hit in ((0, 0), (3, 1), (8, 0.7), (13, 0.3), (20, 0)):
        out[frame] = {'Hofte': (4 - 12 * hit, 0, 12 * hit), 'Rygg': (7 - 15 * hit, 0, 0), 'Bryst': (9 - 22 * hit, 8 * hit, 10 * hit), 'Hode': (-14 - 18 * hit, 14 * hit, -14 * hit), 'flytt': (0, 0.10 * hit, -0.055 - 0.05 * hit), 'bredt': 0.03,
                      'fot.L': (-0.11, 0, 0), 'fot.R': (0.10 + 0.14 * hit, 0, 0), 'hånd': (-0.44 - 0.12 * hit, -0.14, 0.99 + 0.26 * hit), 'rør': ((0.40 + 0.04 * hit, 0.10, 1.13 + 0.12 * hit), (0.10 + 0.5 * hit, -0.55, -0.80 + 0.9 * hit))}
    return out


HELP = """The Fire Maker, etter tegningen til Martin.

Den skal se mot -Y. Bevegelsene heter Stå, Gå, Løp og Truffet. Når den sikter, flytter spillet den venstre armen, se monstre/skyttere.js.
Ikke gi nytt navn til knokler eller bevegelser. Flammekasteren følger Underarm.L.
"""


def pieces(regions, shape, step, least=300):
    """Flaten i hver av boksene, satt sammen til én."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    all_points, all_faces, at = [], [], 0
    for low, high in regions:
        points, faces = f.surface(shape, low, high, step)
        n = len(points)
        _, part = connected_components(coo_matrix((np.ones(len(faces) * 2), (np.r_[faces[:, 0], faces[:, 1]], np.r_[faces[:, 1], faces[:, 2]])), (n, n)), directed=False)
        keep = np.bincount(part)[part] >= least
        new = np.cumsum(keep) - 1
        faces = new[faces[keep[faces].all(1)]]
        all_points.append(points[keep]); all_faces.append(faces + at)
        at += keep.sum()
    return np.concatenate(all_points), np.concatenate(all_faces)


def main():
    s.clean()
    v.BONES = BONES
    rig = v.skeleton()
    points, faces = pieces([((-0.52, -0.30, -0.02), (0.46, 0.24, 1.90))], body, 0.0052)
    figure = f.make_mesh('Kropp', points, faces, 9600)
    image = cv2.resize(f.paint(figure, 2048, body, skin), (1024, 1024), interpolation=cv2.INTER_AREA)
    figure.data.materials.append(f.material('Hud', image=f.picture('Hud', image), rough=0.6))
    f.bind(figure, rig, weights(f.points_of(figure.data)))
    far = [tuple(STUMP + U * k + V * b + W * c) for k in (-0.02, 0.72) for b in (-0.09, 0.19) for c in (-0.08, 0.08)]
    points, faces = pieces([((-0.19, -0.18, 1.56), (0.19, 0.15, 1.89)), (tuple(np.min(far, 0)), tuple(np.max(far, 0)))], gear, 0.0036)
    things = f.make_mesh('Utstyr', points, faces, 6800, spread=50)
    image = cv2.resize(f.paint(things, 2048, gear, steel), (1024, 1024), interpolation=cv2.INTER_AREA)
    things.data.materials.append(f.material('Utstyr', image=f.picture('Utstyr', image), rough=0.35))
    p = f.points_of(things.data)
    on_head = (p[:, 2] > 1.5).astype(np.float32)
    f.bind(things, rig, {'Hode': on_head, 'Underarm.L': 1 - on_head})
    points, faces = glow()
    mesh = f.make_mesh('Glød', points, v.Faces(faces))
    mesh.data.materials.append(f.material('Glød', (1.0, 0.42, 0.08), glow=1, two_sided=True))
    f.bind(mesh, rig, {'Underarm.L': np.ones(len(points), np.float32)})
    for o in (figure, things):
        print(o.name, len(o.data.polygons), 'trekanter')
    action(rig, 'Stå', stand())
    action(rig, 'Gå', walk(28, 0.25, 0.10, 7))
    action(rig, 'Løp', walk(17, 0.40, 0.20, 18, run=True))
    action(rig, 'Truffet', struck())
    s.note(HELP)
    s.save(v.OUT)


if __name__ == '__main__':
    main()
