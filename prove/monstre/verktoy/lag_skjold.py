"""Lager det gamle treskjoldet til krigeren i arenaen: råtne planker, rustne bånd og et øye som nesten er slitt av.

Skjoldet er regnet ut som et høydekart, så dybden, skyggene og formen kommer fra det samme. Hver planke er delt i to der
den brekker, og spillet skjuler den øverste delen når den ryker. Kjør: python lag_skjold.py <bilder> ../figurer/skjold.glb

Bildene er rough_wood og rust_coarse_01 fra Poly Haven (CC0), farge og høyde i 1k:
rough_wood_diff.jpg, rough_wood_disp.png, rust_coarse_01_diff.jpg og rust_coarse_01_disp.png.
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

SOURCE, TARGET = sys.argv[1:3]
N, HALF = 1024, 0.47           # punkter og halve bredden av bildet, i meter
STEP = 2 * HALF / N
R = 0.43                       # radien på skjoldet
THICK = 0.026
BEND = 0.55                    # hvor mye det buer
EDGES = [-0.43, -0.262, -0.088, 0.094, 0.258, 0.43]
SPLIT = [-0.06, -0.12, -0.02, -0.09, 0.02]   # der plankene brekker
BANDS = [-0.2, 0.2]
BOSS = 0.142
rng = np.random.default_rng(11)

axis = (np.arange(N) + 0.5) * STEP - HALF
X, Y = np.meshgrid(axis, -axis)               # første rad er øverst


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(sx, sy=None, seed=0, n=N):
    """Myk støy fra 0 til 1 med flekker på sx og sy punkter."""
    a = gaussian_filter(np.random.default_rng(seed).standard_normal((n, n)), (sy or sx, sx), mode='wrap')
    a = (a - a.mean()) / a.std()
    return np.clip(0.5 + a / 4.5, 0, 1)


def picture(name):
    im = Image.open(f'{SOURCE}/{name}')
    a = np.asarray(im.convert('RGB') if name.endswith('jpg') else im, np.float32)
    return a / a.max() if a.ndim == 2 else (a / 255) ** 2.2


def look(image, u, v):
    """Leser et bilde som gjentar seg. u og v er i bilder."""
    at = [np.mod(v, 1) * image.shape[0], np.mod(u, 1) * image.shape[1]]
    if image.ndim == 2:
        return map_coordinates(image, at, order=1, mode='wrap')
    return np.stack([map_coordinates(image[..., c], at, order=1, mode='wrap') for c in range(3)], -1)


wood, wood_h = picture('rough_wood_diff.jpg'), picture('rough_wood_disp.png')
rust, rust_h = picture('rust_coarse_01_diff.jpg'), picture('rust_coarse_01_disp.png')
rust_h = rust_h.mean(-1) if rust_h.ndim == 3 else rust_h
wood_h = (wood_h - np.median(wood_h)) / wood_h.std()
rust_h = (rust_h - np.median(rust_h)) / rust_h.std()


def teeth(x, seed, deep):
    """Fliser i enden av en planke som er brukket eller råtnet: smale og ulike, langs årene."""
    r = np.random.default_rng(seed)
    knots = np.sort(np.concatenate([[-0.5, 0.5], r.uniform(-0.5, 0.5, 90)]))
    high = r.uniform(0, 1, len(knots)) ** 1.8
    return deep * np.interp(x, knots, high)


def side(i, y):
    """Kanten mellom to planker. Den er ikke rett lenger."""
    wave = 0.0035 * np.sin(17 * y + i * 2.1) + 0.0022 * np.sin(41 * y + i * 5.3)
    return EDGES[i] + wave * (1 if 0 < i < 5 else 0.6)


def rim(x, y):
    """Der det fortsatt sitter jern rundt kanten."""
    a = np.degrees(np.arctan2(y, x)) % 360
    return ((a > 62) & (a < 126)) | ((a > 196) & (a < 238)) | ((a > 318) & (a < 356)) | (a < 14)


def ends(i, x):
    """Øverste og nederste ende av planke i."""
    arc = np.sqrt(np.maximum(0.0004, R * R - np.minimum(np.abs(x), R - 0.0005) ** 2))
    arc = np.maximum(arc, 0.09)
    low, high = -arc, arc
    bite = [0.05, 0.0, 0.0, 0.10, 0.06][i]
    high = np.where(rim(x, high), high, high - bite * 0.4 - teeth(x, 20 + i, 0.03 + bite * 0.5))
    bite = [0.03, 0.02, 0.085, 0.03, 0.0][i]
    low = np.where(rim(x, low), low, low + bite * 0.6 + teeth(x, 40 + i, 0.03 + bite * 0.5))
    return low, high


def split(i, x):
    return SPLIT[i] + teeth(x, 60 + i, 0.11) - 0.03


# --- Forsiden ---
high = np.zeros((N, N)) - 0.03
colour = np.zeros((N, N, 3))
inside = np.zeros((N, N), bool)
raw = np.zeros((N, N))         # lyst, friskt tre
grain = np.zeros((N, N))
for i in range(5):
    a, b = side(i, Y), side(i + 1, Y)
    low, top = ends(i, X)
    gap = np.minimum(np.minimum(X - a, b - X), np.minimum(Y - low, top - Y))
    mine = (X >= a) & (X < b)
    u, v = X * 0.78 + 0.31 * i + 0.13, Y * 0.72 + 0.37 * i
    h = look(wood_h, u, v)
    c = look(wood, u, v)
    grey = c.mean(-1, keepdims=True)
    # Gammel eik: brunere enn bildet, og hver planke har sin egen tone.
    tone = np.array([[1.0, 0.74, 0.50], [0.86, 0.66, 0.47], [1.06, 0.80, 0.56], [0.76, 0.60, 0.44], [0.95, 0.68, 0.44]][i])
    c = (0.25 * c + 0.75 * grey * tone) * [1.0, 0.9, 1.1, 0.82, 0.95][i]
    lift = [0.001, -0.002, 0.003, -0.001, 0.002][i]
    h = 0.0018 * np.clip(h, -3.2, 2) + lift - 0.007 * (1 - smooth(0, 0.011, gap)) ** 2
    high = np.where(mine, h, high)
    colour = np.where(mine[..., None], c, colour)
    grain = np.where(mine, look(wood_h, u, v), grain)
    inside |= mine & (gap > 0)
    # Endene er mørke og fulle av vann.
    colour *= np.where(mine, 0.45 + 0.55 * smooth(0.0, 0.09, np.minimum(Y - low, top - Y)), 1)[..., None]

# Sprekker langs årene.
crack = np.abs(noise(5, 90, 5) - 0.5) + 0.35 * np.abs(noise(2, 40, 6) - 0.5)
crack = (1 - smooth(0.0, 0.028, crack)) * smooth(0.45, 0.62, noise(60, 160, 7))
high -= 0.0055 * crack
colour *= (1 - 0.75 * crack)[..., None]

# Råte: mørke, myke huller der treet har smuldret opp.
rot = smooth(0.61, 0.70, 0.6 * noise(34, 70, 8) + 0.4 * noise(9, 24, 9) + 0.09 * smooth(0.05, -0.4, Y))
high -= rot * (0.007 + 0.004 * noise(3, 9, 10))
colour = colour * (1 - 0.72 * rot)[..., None] + (rot * 0.012)[..., None] * [1.0, 0.7, 0.4]

# Hull etter mark.
for x, y, r in zip(rng.uniform(-0.42, 0.42, 130), rng.normal(0, 0.24, 130), rng.uniform(0.0012, 0.003, 130)):
    d = np.hypot(X - x, (Y - y) * 0.8)
    hole = 1 - smooth(r * 0.7, r * 1.25, d)
    high -= 0.004 * hole
    colour *= (1 - 0.88 * hole)[..., None]

# Malingen: øyet fra bannerne i arenaen, nesten borte.
d = np.hypot(X, Y)
lid = np.hypot(X, np.abs(Y) + 0.17) - 0.355
ring = np.abs(d - 0.345)
eye = np.minimum(np.abs(lid), np.abs(d - 0.0)) 
line = (np.abs(lid) < 0.013) & (np.abs(X) < 0.32)
red = (d < 0.36) & (lid > 0.0) | ((d > 0.36) & (d < 0.385) & False)
pale = line | ((lid < 0) & (d < 0.185))
worn = 0.34 * noise(26, 60, 12) + 0.26 * noise(1.6, 16, 13) + 0.40 * np.clip(0.5 + grain * 0.28, 0, 1)
left = smooth(0.47, 0.57, worn) * (1 - rot) * (1 - crack)
for mask, tint, much in ((red, [0.105, 0.016, 0.012], 0.84), (pale, [0.24, 0.165, 0.065], 0.74)):
    m = left * gaussian_filter(mask.astype(float), 1.2) * much
    colour = colour * (1 - m)[..., None] + (m * (0.65 + 0.5 * noise(3, 12, 14)))[..., None] * tint
    high += 0.0007 * m

# Hogg fra sverd. Det friske treet under er lyst.
for x, y, a, long, deep in ((0.17, 0.10, 0.9, 0.12, 1.0), (-0.20, 0.02, -0.65, 0.15, 1.1), (-0.16, -0.055, -0.55, 0.09, 0.7), (0.30, -0.10, 1.15, 0.08, 0.8), (0.03, -0.30, 0.35, 0.10, 0.9)):
    s, c = np.sin(a), np.cos(a)
    along, across = (X - x) * c + (Y - y) * s, -(X - x) * s + (Y - y) * c
    across += 0.0012 * (noise(3, 3, int(1000 * long)) - 0.5) * 2
    wide = 0.0062 * deep * np.sqrt(np.clip(1 - (along / long) ** 2, 0, 1)) + 1e-5
    cutv = np.clip(1 - np.abs(across) / wide, 0, 1) * (np.abs(along) < long)
    high -= 0.010 * deep * cutv
    raw = np.maximum(raw, smooth(0.02, 0.2, cutv) * (1 - 0.85 * smooth(0.45, 0.9, cutv)) * (0.4 + 0.6 * noise(2, 14, 77)))
colour = colour * (1 - 0.8 * raw)[..., None] + (0.8 * raw)[..., None] * np.array([0.30, 0.185, 0.085])

# --- Jernet ---
iron = np.zeros((N, N))
metal_h = np.zeros((N, N))
arc = np.hypot(X, Y)
for y in BANDS:
    bent = y + 0.004 * np.sin(9 * X + 40 * y)
    m = 1 - smooth(0.0235, 0.0265, np.abs(Y - bent))
    if y > 0:  # det øverste båndet er brukket av i enden
        m *= smooth(0.335, 0.325, X + 0.012 * np.sin(Y * 240))
    m *= inside
    metal_h = np.maximum(metal_h, m * 0.0055)
    iron = np.maximum(iron, m)
    for x in (-0.345, -0.185, -0.025 if y < 0 else 0.0, 0.16, 0.30):
        if y < 0 and x == 0.16:
            hole = 1 - smooth(0.004, 0.006, np.hypot(X - x, Y - bent))  # en nagle som har falt ut
            iron *= 1 - hole
            metal_h *= 1 - hole
            continue
        r = np.hypot(X - x, Y - bent)
        dome = np.sqrt(np.clip(1 - (r / 0.0135) ** 2, 0, 1))
        metal_h = np.maximum(metal_h, (dome > 0) * 0.0055 + 0.0065 * dome)
m = smooth(R - 0.034, R - 0.030, arc) * rim(X, Y) * inside * (np.abs(X) < R - 0.02)
metal_h = np.maximum(metal_h, m * 0.005)
iron = np.maximum(iron, m)

# Bulen i midten, med en bulk og et hogg.
r = arc / BOSS
flange = (r < 1) * 0.007
dome = np.clip(1 - (arc / 0.098) ** 2, 0, 1) ** 0.62 * 0.058
dent = np.exp(-(((X - 0.035) / 0.03) ** 2 + ((Y - 0.03) / 0.024) ** 2))
boss_h = flange + dome * (1 - 0.32 * dent) + 0.003 * np.exp(-((arc - 0.103) / 0.006) ** 2)
for k in range(8):
    a = k * np.pi / 4 + 0.25
    q = np.hypot(X - 0.123 * np.cos(a), Y - 0.123 * np.sin(a))
    boss_h = boss_h + (0.0062 * np.sqrt(np.clip(1 - (q / 0.0095) ** 2, 0, 1)) if k != 5 else -0.005 * (q < 0.005))
across = (X + 0.02) * 0.8 + (Y - 0.01) * 0.6
boss_h -= 0.004 * np.clip(1 - np.abs(across) / 0.004, 0, 1) * (np.abs(-(X + 0.02) * 0.6 + (Y - 0.01) * 0.8) < 0.055)
on = (arc < BOSS).astype(float)
hammered = noise(9, 9, 15)

# Rust: jernet er mørkt, og oransje der vannet har stått.
rc, rh = look(rust, X * 1.3, Y * 1.3), look(rust_h, X * 1.3, Y * 1.3)
eaten = smooth(0.30, 0.66, 0.42 * noise(24, 30, 16) + 0.26 * noise(5, 6, 17) + 0.32 * noise(1.4, 1.4, 20))
steel = np.array([0.062, 0.054, 0.047]) * (0.55 + 0.5 * noise(3, 3, 18) + 0.4 * noise(1, 1, 25))[..., None]
plate = steel * (1 - eaten)[..., None] + rc * [0.60, 0.50, 0.44] * (0.55 + 0.9 * noise(2, 2, 26))[..., None] * eaten[..., None]
metal_all = np.maximum(iron, on)
pits = 0.0007 * eaten * np.clip(rh, -2, 2) + 0.0012 * (hammered - 0.5)

# Rusten har rent nedover treet under jernet.
streak = np.zeros((N, N))
run = metal_all.copy()
for k in range(1, 90):
    streak = np.maximum(streak, np.roll(run, k, 0) * (1 - k / 90))
streak *= smooth(0.45, 0.75, noise(5, 120, 19)) * (1 - metal_all)
colour = colour * (1 - 0.62 * streak)[..., None] + (0.62 * streak)[..., None] * [0.115, 0.040, 0.012]
# Treet er mørkt rett ved jernet.
near = gaussian_filter(metal_all, 9) * (1 - metal_all)
colour *= (1 - 0.75 * near)[..., None]

high = np.where(metal_all > 0.5, 0, high) + 0
base = np.where(iron > 0.5, 0.001 + metal_h, high)
plank_h = base + iron * pits
boss_all = 0.001 + boss_h + pits
total = np.where(on > 0.5, boss_all, plank_h)
colour = colour * (1 - metal_all)[..., None] + plate * metal_all[..., None]

# Mose og lav, mest nederst og i sprekkene.
damp = smooth(0.12, -0.38, Y + 0.10 * np.sin(5 * X + 1))
moss = smooth(0.66, 0.78, 0.55 * noise(24, 26, 21) + 0.25 * noise(4, 4, 22) + 0.30 * damp - 6 * np.clip(total, -0.01, 0.01)) * (1 - 0.8 * metal_all)
colour = colour * (1 - 0.85 * moss)[..., None] + (0.85 * moss * (0.4 + 1.1 * noise(1.6, 1.6, 23)))[..., None] * [0.052, 0.068, 0.018]
total = total + moss * (0.0022 + 0.0035 * (noise(1.8, 1.8, 24) - 0.4))
for k in range(15):  # runde flekker av grå lav
    x, y, r = rng.uniform(-0.4, 0.4), rng.normal(-0.05, 0.2), rng.uniform(0.006, 0.022)
    q = np.hypot(X - x, Y - y) / r + 0.5 * (noise(5, 5, 100 + k) - 0.5) * 2
    m = (1 - smooth(0.8, 1.0, q)) * (0.45 + 0.4 * smooth(0.3, 0.95, q)) * smooth(0.35, 0.5, noise(2, 2, 200 + k))
    colour = colour * (1 - m)[..., None] + m[..., None] * [0.13, 0.14, 0.095]
    total = total + 0.0008 * m


def shade(h, step):
    """Skyggen i groper: lavere enn det som er rundt, betyr mørkere."""
    out = np.ones_like(h)
    for size, much in ((2, 0.20), (7, 0.33), (22, 0.33)):
        out *= 1 - much * np.clip((gaussian_filter(h, size) - h) / (size * step * 0.45), 0, 1)
    return out


def bumps(h, soft, step):
    """Helningen som ikke er med i formen, og blankheten i den tredje kanalen."""
    rest = h - soft
    gy, gx = np.gradient(rest, step)
    nx, ny = -gx, gy
    k = 1 / np.sqrt(1 + nx * nx + ny * ny)
    return nx * k, ny * k


flat = np.where(inside | (on > 0.5), total, -0.012)
colour *= shade(flat, STEP)[..., None]
soft = gaussian_filter(np.where(on > 0.5, 0.001, np.where(inside, total, 0)), 7)
dome_soft = gaussian_filter(boss_all, 3)
nx, ny = bumps(total, np.where(on > 0.5, dome_soft, soft), STEP)
edge = gaussian_filter(on, 1) * (1 - gaussian_filter(on, 1)) > 0.02
nx[edge] = ny[edge] = 0
gloss = metal_all * (0.95 - 0.7 * eaten) + 0.10 * (1 - metal_all) * left

# --- Baksiden og bruddflatene, i halv størrelse ---
M = 512
ax = (np.arange(M) + 0.5) * 2 * HALF / M - HALF
BX, BY = np.meshgrid(ax, -ax)
bh = 0.0018 * np.clip(look(wood_h, BX * 0.8 + 0.5, BY * 0.75 + 0.1), -3, 2)
bc = look(wood, BX * 0.8 + 0.5, BY * 0.75 + 0.1).mean(-1, keepdims=True) * [0.62, 0.45, 0.30]
for e in EDGES[1:-1]:
    g = 1 - smooth(0.002, 0.006, np.abs(BX - e))
    bh -= 0.007 * g
    bc *= (1 - 0.85 * g)[..., None]
for y in BANDS:
    m = 1 - smooth(0.033, 0.036, np.abs(BY - y))
    bh = bh * (1 - m) + m * (0.016 + 0.0016 * np.clip(look(wood_h, BY * 0.8 + 0.2, BX * 0.7), -3, 2))
    bc = bc * (1 - m)[..., None] + m[..., None] * look(wood, BY * 0.8 + 0.2, BX * 0.7).mean(-1, keepdims=True) * [0.80, 0.56, 0.36]
bc *= shade(bh, 2 * STEP)[..., None]
bx, by = bumps(bh, np.zeros_like(bh), 2 * STEP)

su, sv = np.meshgrid(np.arange(M) / M, np.arange(M) / M)
sh = np.clip(look(wood_h, su * 0.5, sv * 0.35), -3, 3) + 3 * (noise(1.5, 40, 31, M) - 0.5) + 2 * (noise(4, 70, 32, M) - 0.5)
fresh = (su > 0.5).astype(float)
sc = (0.75 + 0.12 * sh)[..., None] * (fresh[..., None] * [0.29, 0.175, 0.080] + (1 - fresh)[..., None] * [0.062, 0.042, 0.027])
sx, sy = bumps(sh * 0.0014, np.zeros_like(sh), 2 * STEP)

TALL = N + M
image, form = np.zeros((TALL, N, 3)), np.zeros((TALL, N, 3))
form[..., :2] = 0.5
for (y0, x0, c, a, b, g) in ((0, 0, colour, nx, ny, gloss), (N, 0, bc, bx, by, 0.03), (N, M, sc, sx, sy, 0.03)):
    n0, n1 = c.shape[:2]
    image[y0:y0 + n0, x0:x0 + n1] = c
    form[y0:y0 + n0, x0:x0 + n1] = np.stack([0.5 + 0.5 * a, 0.5 + 0.5 * b, np.broadcast_to(g, a.shape)], -1)
image = np.clip(image * 1.18, 0, 1) ** (1 / 2.2)


def webp(a, quality):
    out = io.BytesIO()
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, 'WEBP', quality=quality, method=6)
    return out.getvalue()


# --- Formen ---
P, NO, UV, WHO, IDX = [], [], [], [], []


def at(field, x, y):
    return map_coordinates(field, [(HALF - y) / STEP - 0.5, (x + HALF) / STEP - 0.5], order=1, mode='nearest')


def front_uv(x, y):
    return np.stack([(x + HALF) / (2 * HALF), (HALF - y) / (2 * HALF) * N / TALL], -1)


def add(p, n, uv, who, faces):
    first = sum(len(a) for a in P)
    n = n / np.linalg.norm(n, axis=-1, keepdims=True)
    P.append(p.reshape(-1, 3)); NO.append(n.reshape(-1, 3)); UV.append(uv.reshape(-1, 2))
    WHO.append(np.full((p.size // 3, 2), [who, 0], np.float32)); IDX.append(faces + first)


def grid(rows, cols, flip=False):
    k = np.arange(rows * cols).reshape(rows, cols)
    a, b, c, d = k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]
    f = np.concatenate([np.stack(t, -1).reshape(-1, 3) for t in ((a, b, c), (a, c, d))])
    return f[:, ::-1] if flip else f


gy, gx = np.gradient(soft, STEP)
gy = -gy
COLS = 15


def piece(i, rows, lower, upper, who, broken):
    """En del av en planke fra lower(x) til upper(x). broken er enden som viser friskt tre."""
    t, s = np.linspace(0, 1, COLS), np.linspace(0, 1, rows)
    x0 = side(i, 0) + (side(i + 1, 0) - side(i, 0)) * t
    lo, hi = lower(x0), upper(x0)
    y = lo + (hi - lo) * s[:, None]
    x = side(i, y) + 0.0012 + (side(i + 1, y) - side(i, y) - 0.0024) * t
    bend = -BEND * x * x
    z = at(soft, x, y) + bend
    n = np.stack([-at(gx, x, y) + 2 * BEND * x, -at(gy, x, y), np.ones_like(x)], -1)
    add(np.stack([x, y, z], -1), n, front_uv(x, y), who, grid(rows, COLS))
    # Baksiden trenger ikke så mange punkter.
    k = np.unique(np.linspace(0, rows - 1, max(3, rows // 4)).round().astype(int))
    bx_, by_ = x[k], y[k]
    back = np.stack([bx_, by_, -THICK - BEND * bx_ ** 2], -1)
    uv = np.stack([(bx_ + HALF) / (2 * HALF) * M / N, (N + (HALF - by_) / (2 * HALF) * M) / TALL], -1)
    add(back, np.stack([-2 * BEND * bx_, 0 * bx_, -np.ones_like(bx_)], -1), uv, who, grid(len(k), COLS, True))
    # Kantene rundt.
    for line, out, along, new in (((slice(None), 0), (-1, 0), 1, 0), ((slice(None), -1), (1, 0), 1, 0), ((0, slice(None)), (0, -1), 0, broken == 'nede'), ((-1, slice(None)), (0, 1), 0, broken == 'oppe')):
        lx, ly, lz = x[line], y[line], z[line]
        a = np.stack([lx, ly, lz], -1)
        b = np.stack([lx, ly, -THICK - BEND * lx ** 2], -1)
        p = np.stack([a, b], 1)
        run = (ly if along else lx) + 0.5
        # Langs kanten går årene på langs. I endene ser man rett inn i dem.
        u = (0.5 + (0.25 if new else 0.0) + 0.02 + np.stack([0 * run, 0 * run + 0.03], 1)) if along else (0.52 + (0.25 if new else 0) + np.stack([run, run], 1) % 1 * 0.2)
        v = (N + 20 + (np.stack([run, run], 1) if along else np.broadcast_to([0.1, 0.16], (len(run), 2))) * (M - 40)) / TALL
        nn = np.broadcast_to(np.array([*out, 0.15]), p.shape).copy()
        f = grid(len(run), 2)
        corner = p.reshape(-1, 3)[f[0]]
        if np.dot(np.cross(corner[1] - corner[0], corner[2] - corner[0]), [*out, 0]) < 0:
            f = f[:, ::-1]
        add(p, nn, np.stack([u, v], -1), who, f)


for i in range(5):
    piece(i, 24, lambda x: split(i, x), lambda x: ends(i, x)[1], i + 1, 'nede')
    piece(i, 15, lambda x: ends(i, x)[0], lambda x: split(i, x), i + 11, 'oppe')

# Bulen i midten hører til den midterste planken.
rr = np.concatenate([np.linspace(0, 0.1, 11), [0.107, 0.12, 0.135, 0.1415]])
aa = np.linspace(0, 2 * np.pi, 33)
bx_, by_ = rr[:, None] * np.cos(aa), rr[:, None] * np.sin(aa)
dy, dx = np.gradient(dome_soft, STEP)
z = at(dome_soft, bx_, by_) - 0.5 * BEND * bx_ ** 2
n = np.stack([-at(dx, bx_, by_), at(dy, bx_, by_), np.ones_like(bx_)], -1)
bx2, by2, z2 = [np.concatenate([a, a[-1:]]) for a in (bx_, by_, z)]
z2[-1] = -0.012
n2 = np.concatenate([n, np.stack([np.cos(aa), np.sin(aa), 0.2 * np.ones_like(aa)], -1)[None]])
f = grid(len(rr) + 1, len(aa), True)
add(np.stack([bx2, by2, z2], -1), n2, front_uv(bx2, by2), 3, f[:, ::-1] if np.cross(*(np.stack([bx2, by2, z2], -1).reshape(-1, 3)[f[40]][[1, 2]] - np.stack([bx2, by2, z2], -1).reshape(-1, 3)[f[40]][0]))[2] < 0 else f)

# Et brukket spyd sitter igjen i planken.
start, way = np.array([0.215, 0.085, -0.075]), np.array([0.34, 0.46, 0.82])
way /= np.linalg.norm(way)
e1 = np.cross(way, [0, 1, 0]); e1 /= np.linalg.norm(e1)
e2 = np.cross(way, e1)
aa = np.linspace(0, 2 * np.pi, 9)
r0 = np.random.default_rng(5)
rows = []
for k, (l, w) in enumerate(((0, 0.0105), (0.1, 0.0105), (0.2, 0.0100), (0.245, 0.0095))):
    tip = r0.uniform(-0.012, 0.03, 9) if k == 3 else np.zeros(9)
    tip[-1] = tip[0]
    rows.append(start + way * (l + tip)[:, None] + w * (np.cos(aa)[:, None] * e1 + np.sin(aa)[:, None] * e2))
rows.append(np.repeat((start + way * 0.225)[None], 9, 0))
p = np.stack(rows)
n = np.broadcast_to(np.cos(aa)[:, None] * e1 + np.sin(aa)[:, None] * e2, p.shape).copy()
n[-1] = way
u = 0.52 + 0.2 * aa / (2 * np.pi) + np.array([0, 0, 0, 0.0, 0.25])[:, None]
v = (N + 30 + np.array([0, 180, 360, 440, 470])[:, None] + 0 * aa) / TALL
f = grid(5, 9)
c = p.reshape(-1, 3)[f[0]]
if np.dot(np.cross(c[1] - c[0], c[2] - c[0]), n.reshape(-1, 3)[f[0][0]]) < 0:
    f = f[:, ::-1]
add(p, n, np.stack([u, v], -1), 4, f)

P, NO, UV, WHO = (np.concatenate(a).astype('<f4') for a in (P, NO, UV, WHO))
IDX = np.concatenate(IDX).astype('<u2')
print(len(IDX), 'trekanter', len(P), 'punkter')
parts = [P, NO, UV, WHO, IDX.reshape(-1), webp(image, 84), webp(form, 88)]
blob, views = b'', []
for p in parts:
    raw_ = p if isinstance(p, bytes) else p.tobytes()
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw_)})
    blob += raw_ + b'\0' * (-len(raw_) % 4)
gltf = {
    'asset': {'version': '2.0', 'generator': 'lag_skjold.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'Skjold'}],
    'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
    'meshes': [{'name': 'Skjold', 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2, 'TEXCOORD_1': 3}, 'indices': 4, 'material': 0}]}],
    'materials': [{'name': 'Skjold', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}}, 'normalTexture': {'index': 1}}],
    'textures': [{'extensions': {'EXT_texture_webp': {'source': k}}} for k in (0, 1)],
    'images': [{'bufferView': 5 + k, 'mimeType': 'image/webp'} for k in (0, 1)],
    'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
                  *({'bufferView': 1 + k, 'componentType': 5126, 'count': len(P), 'type': t} for k, t in enumerate(('VEC3', 'VEC2', 'VEC2'))),
                  {'bufferView': 4, 'componentType': 5123, 'count': IDX.size, 'type': 'SCALAR'}],
    'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
}
head = json.dumps(gltf, separators=(',', ':')).encode()
head += b' ' * (-len(head) % 4)
with open(TARGET, 'wb') as out:
    out.write(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(blob)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print('Lagret', TARGET, (28 + len(head) + len(blob)) // 1024, 'kB')
if len(sys.argv) > 3:
    Image.fromarray((image * 255).astype(np.uint8)).save(sys.argv[3])
