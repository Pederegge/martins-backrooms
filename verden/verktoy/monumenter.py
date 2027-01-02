# Lager de store steinformene i arenaen: kolossene, masken rundt den store porten og de brukne takbuene.
# python3 verden/verktoy/monumenter.py [navn]   Trenger numpy, scikit-image og fast-simplification. Skriver verden/modeller/monumenter-2.glb.
# Hver form er et avstandsfelt som gjøres om til flater, og så forenkles. Fargen i punktet er hvor åpent det er: 1 er fritt, 0 er dypt i en krok.
# x er bortover, y er opp og z er inn mot midten av arenaen. Null er muren, med føttene på null.
import json, os, struct, sys
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'modeller', 'monumenter-2.glb')

# --- Byggeklosser. p er x, y og z hver for seg.
def ln(*a): return np.sqrt(sum(c * c for c in a))
def smooth(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def carve(a, b, k): return -smooth(-a, b, k)
def step(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def box(x, y, z, w, h, d, r=0.05):
    q = [np.abs(x) - w + r, np.abs(y) - h + r, np.abs(z) - d + r]
    return ln(*[np.maximum(c, 0) for c in q]) + np.minimum(np.maximum.reduce(q), 0) - r
def ball(x, y, z, w, h, d):
    k0, k1 = ln(x / w, y / h, z / d), ln(x / w ** 2, y / h ** 2, z / d ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def rod(x, y, z, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float); d = b - a
    t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1)
    return ln(x - a[0] - t * d[0], y - a[1] - t * d[1], z - a[2] - t * d[2]) - ra - (rb - ra) * t
def turn(a, b, w): c, s = np.cos(w), np.sin(w); return c * a - s * b, s * a + c * b
def rough(x, y, z, seed=0.0):
    return (np.sin(x * 2.1 + seed) * np.sin(y * 1.7 + 1.3 * seed) * np.sin(z * 2.3 + 0.7) + 0.5 * np.sin(x * 5.3 + y * 3.1 + seed) * np.sin(z * 4.7 - y * 4.1 + seed))
# Øyet fra fanene: en mandel. Under null er inne i den.
def almond(x, y, w, h): return (np.abs(y) - h * (1 - np.minimum((x / w) ** 2, 4))) * 0.8

def colossus(x, y, z, broken):
    z = z - 0.55 # dybden på kroppen måles fra ryggen
    # Kappen: en tung søyle av stein med folder som blir dypere nedover.
    up = np.clip((y - 0.4) / 5.0, 0, 1)
    wide = 1.42 - 0.34 * step(0, 0.55, up) + 0.36 * step(0.62, 0.95, up)
    deep = 0.74 - 0.12 * step(0, 0.5, up) + 0.04 * step(0.6, 0.9, up)
    a = np.arctan2(x / wide, z / deep)
    fold = (np.abs(np.sin(a * 5.5 + 0.25 * np.sin(y * 0.9))) ** 0.7 - 0.5) * (0.26 * (1 - up) ** 0.8 + 0.03)
    d = (ln(x / wide, z / deep) - 1) * np.minimum(wide, deep) * 0.9 - fold
    d = np.maximum(d, np.maximum(0.35 - y, y - 5.25))
    # Framme er kappen åpen. Der henger remmene i skjørtet, og under dem står leggene.
    gap = box(x, y - 1.75, z - 0.8, 0.74 + 0.05 * np.sin(y * 3), 1.55, 0.42, 0.1)
    d = carve(d, gap, 0.12)
    for s in (-1, 1):
        d = np.minimum(d, rod(x, y, z, (s * 0.38, 0.5, 0.42), (s * 0.36, 1.9, 0.36), 0.25, 0.31))
        d = np.minimum(d, box(x - s * 0.38, y - 1.75, z - 0.6, 0.2, 0.2, 0.14, 0.09)) # kneet på beinskinna
        d = np.minimum(d, box(x - s * 0.4, y - 0.5, z - 0.72, 0.25, 0.17, 0.42, 0.1))
    for i in range(5):
        u = (i - 2) * 0.31
        d = np.minimum(d, box(x - u * (1 + 0.1 * (3 - y)), y - 2.42, z - 0.62 - 0.05 * (i % 2) - 0.05 * (3 - y), 0.135, 0.62, 0.07, 0.05))
    # Brystplata, med belte og øyet hugget inn.
    chest = smooth(ball(x, y - 4.35, z - 0.12, 1.12, 1.2, 0.78), box(x, y - 3.45, z - 0.1, 0.82, 0.5, 0.52, 0.25), 0.35)
    d = smooth(d, chest, 0.06)
    d = np.minimum(d, box(x, y - 3.08, z - 0.1, 0.92, 0.15, 0.64, 0.07))
    eye = almond(x, y - 4.42, 0.56, 0.3)
    front = np.maximum(-(z - 0.3), 0)
    d = np.maximum(d, -np.maximum(np.maximum(np.abs(eye) - 0.055, 0.45 - z), -(chest + 0.1)))
    d = np.maximum(d, -np.maximum(np.maximum(ln(x, y - 4.42) - 0.13, 0.45 - z), -(chest + 0.12)))
    # Skuldrene: tre plater utenpå hverandre.
    for s in (-1, 1):
        for i, (r, dx, dy) in enumerate([(0.62, 1.05, 5.0), (0.6, 1.24, 4.78), (0.54, 1.36, 4.52)]):
            plate = ball(x - s * dx, y - dy, z - 0.02, r, r * 0.72, 0.66)
            d = np.minimum(d, np.maximum(plate, dy - 0.2 - y))
    # Armene går ned og fram til ringen foran hoften.
    for s in (-1, 1):
        d = smooth(d, rod(x, y, z, (s * 1.36, 4.6, 0.05), (s * 1.46, 3.72, 0.3), 0.36, 0.31), 0.08)
        d = np.minimum(d, rod(x, y, z, (s * 1.46, 3.72, 0.3), (s * 0.66, 3.62, 1.0), 0.31, 0.24))
        d = np.minimum(d, rod(x, y, z, (s * 1.22, 3.69, 0.52), (s * 0.84, 3.64, 0.85), 0.36, 0.31)) # skinna på underarmen
        fist = box(*turn(x - s * 0.5, z - 1.08, s * 0.5)[:1], y - 3.62, turn(x - s * 0.5, z - 1.08, s * 0.5)[1], 0.29, 0.33, 0.27, 0.13)
        for k in range(4):
            fist = np.minimum(fist, rod(x, y, z, (s * 0.42, 3.38 + k * 0.155, 1.3), (s * 0.68, 3.38 + k * 0.155, 1.22), 0.085, 0.085))
        d = np.minimum(d, fist)
    d = np.minimum(d, ln(ln(x, y - 3.35) - 0.46, z - 1.1) - 0.115) # ringen
    # Hodet, bøyd ned mot sanden. Bredt øverst og smalt nede, med tomme øyne.
    hy, hz = turn(y - 5.95, z - 0.18, -0.3)
    hx = x
    neck = rod(x, y, z, (0, 5.0, 0), (0, 5.9, 0.15), 0.46, 0.36)
    skull = smooth(ball(hx, hy - 0.42, hz - 0.02, 0.78, 0.62, 0.7), ball(hx, hy + 0.08, hz - 0.2, 0.36, 0.55, 0.44), 0.32)
    for s in (-1, 1): # kinnbein
        skull = smooth(skull, ball(hx - s * 0.42, hy - 0.08, hz - 0.42, 0.2, 0.13, 0.18), 0.12)
    skull = smooth(skull, rod(hx, hy, hz, (0, 0.42, 0.62), (0, 0.02, 0.62), 0.05, 0.09), 0.1)
    for s in (-1, 1):
        ex, ey = turn(hx - s * 0.33, hy - 0.26, s * 0.32)
        socket = np.maximum(almond(ex, ey, 0.33, 0.19), 0.28 - hz)
        skull = carve(skull, socket, 0.05)
    skull = np.maximum(skull, -box(hx, hy + 0.27, hz - 0.62, 0.2, 0.022, 0.2, 0.01)) # munnen er en smal strek
    # Hjelmen er åpen framme, med kant i panna og plater ned langs kinnene.
    shell = ball(hx, hy - 0.44, hz + 0.02, 0.92, 0.76, 0.84)
    face = np.maximum(box(hx, hy + 0.1, hz - 0.8, 0.62 - 0.1 * np.clip(-hy, 0, 1), 0.68, 0.75, 0.1), -10)
    helm = np.maximum(shell, -face)
    helm = np.minimum(helm, np.maximum(np.abs(shell) - 0.08, np.abs(hy - 0.66 + 0.1 * hz) - 0.09)) # kanten
    for s in (-1, 1):
        helm = np.minimum(helm, box(hx - s * 0.66, hy + 0.12, hz - 0.3, 0.09, 0.5 , 0.26, 0.06))
    helm = np.minimum(helm, np.maximum(ball(hx, hy + 0.35, hz + 0.35, 1.02, 0.5, 0.75), hz + 0.05)) # nakkevernet
    # Kammen står på tvers, fra øre til øre.
    r, w = ln(hx, hy - 0.42), np.arctan2(hx, hy - 0.42)
    ribs = 0.035 * np.abs(np.sin(w * 15))
    crest = np.maximum(np.maximum(r - 1.42 + ribs * 1.2 + 0.05 * np.cos(w * 2), 0.8 - r), np.maximum(np.abs(hz + 0.08) - 0.2 + ribs, 0.02 - (hy - 0.42)))
    crest = np.minimum(crest, np.maximum(np.maximum(r - 0.98, 0.7 - r), np.maximum(np.abs(hz + 0.08) - 0.26, -(hy - 0.42))))
    if broken: crest = np.maximum(crest, 0.75 * (hx * 0.8 + (hy - 0.42) * 0.62 - 0.92 + 0.12 * np.sin(hy * 9) + 0.08 * np.sin(hx * 13 + 1)))
    head = np.minimum(np.minimum(neck, skull), np.minimum(helm, crest))
    d = smooth(d, head, 0.05)
    # Foten han står på.
    d = np.minimum(d, box(x, y - 0.18, z - 0.1, 1.62, 0.2, 1.0, 0.06))
    d = np.minimum(d, box(x, y + 0.9, z - 0.05, 1.5, 1.0, 0.9, 0.05)) # sokkelen går ned mellom benkene
    if broken: # en dyp sprekk over den ene skulderen, og et stykke av den er borte
        line = np.abs(x + 0.9 + 0.28 * (y - 4) + 0.1 * np.sin(y * 5) + 0.05 * np.sin(y * 13)) - 0.05
        d = np.maximum(d, -np.maximum(np.maximum(line, 3.4 - y), 5.6 - y - 2.4))
        d = np.maximum(d, -(ball(x + 1.7, y - 5.25, z - 0.35, 0.55, 0.5, 0.6) + 0.06 * np.sin(x * 9) * np.sin(y * 11)))
    return d + 0.012 * rough(x, y, z, 3.0 if broken else 0.0)

def mask(x, y, z):
    ax = np.abs(x)
    # Hodet: smalt nede ved porten, bredt over, rundt på toppen.
    half = 2.42 + 1.32 * step(3.0, 4.5, y) - 0.5 * step(5.0, 6.0, y)
    top = 5.95 - 0.055 * x * x
    front = -0.16 + 0.58 * step(2.35, 2.9, y) - 0.22 * (ax / 3.8) ** 2 * step(3, 4, y)
    d = np.maximum(np.maximum(ax - half, y - top) * 0.8, np.maximum(z - front, -2.2 - z))
    d = smooth(d, np.maximum(ball(x, y - 4.75, z + 0.9, 3.75, 1.2, 1.5), -2.2 - z), 0.25)
    # Kinnene.
    for s in (-1, 1):
        d = smooth(d, ball(x - s * 2.45, y - 3.62, z - 0.18, 0.82, 0.5, 0.45), 0.2)
        # Kjevene: tunge og furete, ned langs porten til sanden.
        d = smooth(d, box(x - s * (2.02 + 0.05 * np.sin(y * 2.2)), y - 1.45, z + 0.12, 0.56, 1.75, 0.31, 0.12) + 0.05 * np.abs(np.sin(2.6 * ax + 0.5 * y + 0.4)) ** 6 * step(2.6, 2.2, y), 0.1)
        # Øyehulene: samme form som på fanene, skrådd ned mot nesa, og dype.
    # Brynet er en tung bjelke som henger over øynene.
    bow = 5.24 - 0.05 * ax ** 2 + 0.2 * np.clip(ax / 1.4, 0, 1)
    brow = box(x, y - bow, z - 0.42, 3.3, 0.3, 0.5, 0.2)
    d = smooth(d, brow, 0.12)
    for s in (-1, 1):
        ex, ey = turn(x - s * 1.55, y - 4.36, -s * 0.27)
        d = carve(d, np.maximum(almond(ex, ey, 1.08, 0.63), -0.12 - z), 0.05) # grunnere enn gitteret i porten, som heises opp bak
        d = np.minimum(d, np.maximum(np.maximum(np.abs(almond(ex, ey, 1.18, 0.68)) - 0.07, z - 0.5), 0.1 - z)) # kanten rundt
    # Nesa er kort og bred, med to furer opp i panna.
    nose = smooth(rod(x, y, z, (0, 5.1, 0.7), (0, 4.02, 0.62), 0.3, 0.3), ball(x, y - 3.93, z - 0.5, 0.6, 0.2, 0.36), 0.2)
    d = smooth(d, nose, 0.1)
    for s in (-1, 1): d = carve(d, box(*turn(x - s * 0.2, y - 3.95, s * 0.25), z - 0.88, 0.035, 0.17, 0.2, 0.02), 0.03) # smale spalter, ikke nesebor
    # Åpningen: et gap i full høyde, med overleppa som en tung bue over. Gangen innenfor har plass under den.
    lip = 2.43 - 0.06 * x * x
    d = np.maximum(d, -np.maximum(np.maximum(ax - 1.5, y - lip), -9.0))
    d = np.maximum(d, np.where(y < 2.95, -0.22 - z, -9)) # bak er det ingenting
    d = smooth(d, np.maximum(ln((y - lip - 0.17) * 0.95, (z - 0.12) * 0.9) - 0.21, ax - 1.86 + 0.1 * np.abs(y - lip)), 0.07)
    # Seks tenner i overkjeven, lengst ytterst, og to hjørnetenner som står opp av sanden. En av dem er brukket.
    for i in range(6):
        u = (i - 2.5) * 0.49; long = (0.98, 0.72, 0.5, 0.62, 0.34, 0.98)[i]
        t = np.clip((lip + 0.06 - y) / (long + 0.06), 0, 1.2); w = 0.235 * (1 - 0.76 * t ** 1.5)
        tooth = box(x - u - 0.02 * np.sin(i * 5), y - lip + long / 2 - 0.06, z - 0.09 + 0.05 * t, w, long / 2 + 0.06, 0.13 * (1 - 0.5 * t), 0.03)
        if i == 4: tooth = np.maximum(tooth, (lip - 0.26 - y + 0.3 * (x - u) + 0.03 * np.sin(x * 31)) * 0.9)
        d = np.minimum(d, tooth * 0.85)
    for s in (-1, 1):
        t = np.clip(y / 0.86, 0, 1.2); w = 0.22 * (1 - 0.75 * t ** 1.6)
        d = np.minimum(d, box(x - s * (1.3 - 0.05 * t), y - 0.36, z - 0.02, w, 0.5, 0.15 * (1 - 0.5 * t), 0.035) * 0.85)
    # Kransen av laurbærblader langs brynet. To er brukket av.
    for i in range(10):
        s = -1 if i < 5 else 1; k = i % 5 if s > 0 else 4 - i
        if k in (0, 3): continue # tre på hver side
        cx, cy = s * (0.42 + 0.66 * k), 5.64 - 0.05 * (0.42 + 0.66 * k) ** 2 + 0.06
        lx, ly = turn(x - cx, y - cy, -s * (0.55 + 0.1 * k)) if s > 0 else turn(x - cx, y - cy, 0.55 + 0.1 * k)
        lz = z - 0.62 + 0.03 * k
        leaf = np.maximum(almond(lx, ly, 0.52, 0.23), np.abs(lz - 0.1 * np.abs(ly) / 0.23) - 0.1)
        d = np.minimum(d, leaf)
    # Brudd: et hjørne er borte øverst, og en sprekk går ned over det ene øyet.
    d = np.maximum(d, -(ball(x - 3.3, y - 5.6, z - 0.3, 0.9, 0.6, 1.1) + 0.09 * np.sin(x * 8) * np.sin(y * 9 + z * 5)))
    line = np.abs(x + 1.9 + 0.35 * np.sin(y * 1.3) + 0.09 * np.sin(y * 7) + 0.04 * np.sin(y * 17)) - 0.035
    d = np.maximum(d, -np.maximum(np.maximum(line, 3.4 - y), 0.15 - z))
    return d + 0.02 * rough(x * 0.8, y * 0.8, z, 5.0)

# Buene ligger i planet x (bortover, tykkelsen) og z (inn mot midten). Null er på murkanten, en meter under toppen.
def arch(x, y, z, until, seed):
    A, B = 10.5, 5.3
    # Nærmeste punkt på ellipsen, funnet ved å prøve mange.
    t = np.linspace(0, np.pi / 2, 90)
    cz, cy = A * (1 - np.cos(t)), B * np.sin(t)
    best = np.full(x.shape, 1e9); at = np.zeros(x.shape)
    for ti, a, b in zip(t, cz, cy):
        q = (z - a) ** 2 + (y - b) ** 2; m = q < best; best[m] = q[m]; at[m] = ti
    tz, ty = A * np.sin(at), B * np.cos(at); n = np.hypot(tz, ty)
    off = ((y - B * np.sin(at)) * tz - (z - A * (1 - np.cos(at))) * ty) / n # opp er pluss
    al = ((z - A * (1 - np.cos(at))) * tz + (y - B * np.sin(at)) * ty) / n
    lengths = np.concatenate([[0], np.cumsum(np.hypot(np.diff(cz), np.diff(cy)))])
    s = np.interp(at, t, lengths) + al
    k = np.clip(s / lengths[-1], 0, 1)
    h, w = 0.8 - 0.38 * k, 0.58 - 0.22 * k
    # Blokker med synlig skjøt, og litt ulik størrelse.
    i = np.floor(s / 1.3); f = np.abs(s / 1.3 - i - 0.5) * 1.3
    j = np.abs(np.sin(i * 12.9 + seed) * 43.7) % 1
    seam = 0.06 * step(0.57, 0.65, f)
    q = [np.abs(x) - w * (0.96 + 0.1 * j) + seam, np.abs(off) - h * (0.95 + 0.12 * j) + seam]
    d = ln(np.maximum(q[0], 0), np.maximum(q[1], 0)) + np.minimum(np.maximum(q[0], q[1]), 0)
    d = np.minimum(d, np.maximum(np.maximum(np.abs(x) - w - 0.14, np.abs(off - h) - 0.13), s - 99)) # en list langs oversiden
    gone = np.floor(until / 1.3 * 0.55)
    d = np.maximum(d, -np.maximum(np.maximum(np.abs(s / 1.3 - gone - 0.5) * 1.3 - 0.6, off + h * 0.25), -9)) # her mangler en blokk under
    tear = s - until - 0.5 * off * np.sin(seed + 1) - 0.4 * x + 0.16 * np.sin(off * 6 + seed) * np.sin(x * 7) + 0.1 * np.sin(off * 13 + x * 9)
    d = np.maximum(d, tear * 0.7)
    d = np.maximum(d, -0.2 - s)
    # Jernstengene som stikker ut av bruddet.
    e = np.interp(until, lengths, t); ez, ey = A * (1 - np.cos(e)), B * np.sin(e); dz, dy = A * np.sin(e), B * np.cos(e); m = np.hypot(dz, dy); dz, dy = dz / m, dy / m
    for r, (bx, bo, long, droop) in enumerate([(0.2, 0.2, 0.95, -0.2), (-0.18, -0.05, 0.7, -0.45), (0.04, -0.25, 1.1, -0.1)]):
        a = (bx, ey + bo - 0.4 * dy, ez - 0.4 * dz); b = (bx * 1.3, ey + bo + 0.4 * long * dy, ez + 0.55 * long * dz); c = (bx * 1.9, ey + bo + long * (dy + droop), ez + long * dz)
        d = np.minimum(d, np.minimum(rod(x, y, z, a, b, 0.055, 0.055), rod(x, y, z, b, c, 0.055, 0.045)))
    return d + 0.015 * rough(x * 2, y, z, seed)

SHAPES = { # felt, kasse, rute, trekanter, trekanter i den lette utgaven
    'koloss': (lambda x, y, z: colossus(x, y, z, False), [(-2, 2), (-1.6, 7.9), (-0.6, 2.2)], 0.034, 5200, 1500),
    'koloss-brukket': (lambda x, y, z: colossus(x, y, z, True), [(-2, 2), (-1.6, 7.9), (-0.6, 2.2)], 0.034, 5200, 1500),
    'maske': (mask, [(-4.2, 4.2), (-0.1, 6.7), (-2.4, 1.5)], 0.045, 6400, 2400),
    'bue-lang': (lambda x, y, z: arch(x, y, z, 11.6, 0.4), [(-1, 1), (-0.4, 7), (-1.4, 12.2)], 0.055, 1100, 420),
    'bue-midt': (lambda x, y, z: arch(x, y, z, 7.4, 2.2), [(-1, 1), (-0.4, 7), (-1.4, 8.4)], 0.055, 800, 300),
    'bue-stump': (lambda x, y, z: arch(x, y, z, 3.1, 4.1), [(-1, 1), (-0.4, 5), (-1.4, 3.2)], 0.05, 450, 180),
}

def make(name):
    f, lim, cell, many, few = SHAPES[name]
    axes = [np.arange(a, b, cell) for a, b in lim]
    field = f(*[g.astype(np.float32) for g in np.meshgrid(*axes, indexing='ij')])
    v, tri, _, _ = marching_cubes(field, 0, spacing=(cell,) * 3)
    v += [a for a, _ in lim]
    out = []
    for count in (many, few):
        p, t = fast_simplification.simplify(v.astype(np.float32), tri.astype(np.int32), target_count=count, agg=8)
        face = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        e = cell * 0.9
        g = np.stack([f(*(p + e * o).T.astype(np.float64)) - f(*(p - e * o).T.astype(np.float64)) for o in np.eye(3)], 1)
        n = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        if np.sum(np.einsum('ij,ij->i', face, n[t[:, 0]])) < 0: t = t[:, ::-1]; face = -face
        # Der flaten har en skarp kant, skal lyset også skifte skarpt: hvert hjørne får sin egen normal når den er langt fra flatens.
        flat = face / np.maximum(np.linalg.norm(face, axis=1, keepdims=True), 1e-9)
        P, N, I, seen = [], [], [], {}
        for ti in range(len(t)):
            for c in t[ti]:
                hard = n[c] @ flat[ti] < 0.72
                key = (c, tuple(np.round(flat[ti] * 3)) if hard else None)
                if key not in seen: seen[key] = len(P); P.append(p[c]); N.append(flat[ti] if hard else n[c])
                I.append(seen[key])
        P, N = np.array(P), np.array(N)
        # Hvor åpent det er rundt punktet.
        shut = np.zeros(len(P))
        for far, w in ((0.12, 0.3), (0.3, 0.3), (0.7, 0.25), (1.4, 0.15)):
            shut += w * np.clip((far - f(*(P + N * far).T)) / far, 0, 1)
        if name == 'maske': # øynene er tomme og svarte
            for s in (-1, 1):
                ex, ey = turn(P[:, 0] - s * 1.55, P[:, 1] - 4.36, -s * 0.27)
                shut = np.maximum(shut, 0.95 * step(0.06, -0.08, almond(ex, ey, 1.08, 0.63)) * step(0.34, 0.1, P[:, 2]))
        out.append((P, N, np.clip(1 - 1.15 * shut, 0, 1), np.array(I)))
        print(name, 'trekanter', len(t), 'punkter', len(P), 'høyde', P[:, 1].max().round(2), flush=True)
    return out

def write(all_):
    blob, views, accs, meshes, nodes = b'', [], [], [], []
    def add(a, kind, comp, target, norm=False, lim=False):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4)
        stride = a.strides[0] if kind != 'SCALAR' else None
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes, 'target': target, **({'byteStride': stride} if stride else {})})
        accs.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind, **({'normalized': True} if norm else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if lim else {})})
        blob += a.tobytes(); return len(accs) - 1
    for name, (P, N, O, I) in all_:
        pad = lambda a, v: np.concatenate([a, np.full((len(a), 1), v, a.dtype)], 1)
        attr = {'POSITION': add(P.astype('<f4'), 'VEC3', 5126, 34962, lim=True),
                'NORMAL': add(pad(np.round(N * 127).astype(np.int8), 0), 'VEC3', 5120, 34962, True),
                'COLOR_0': add(np.repeat(np.round(O * 255).astype(np.uint8)[:, None], 4, 1), 'VEC4', 5121, 34962, True)}
        meshes.append({'name': name, 'primitives': [{'attributes': attr, 'indices': add(I.astype('<u2'), 'SCALAR', 5123, 34963)}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1})
    blob += b'\0' * (-len(blob) % 4)
    doc = json.dumps({'asset': {'version': '2.0', 'generator': 'monumenter.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}, separators=(',', ':')).encode()
    doc += b' ' * (-len(doc) % 4)
    with open(OUT, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(doc) + len(blob)) + struct.pack('<II', len(doc), 0x4E4F534A) + doc + struct.pack('<II', len(blob), 0x004E4942) + blob)
    print(OUT, os.path.getsize(OUT) // 1024, 'kB')

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    names = list(SHAPES)
    with ProcessPoolExecutor(3) as pool: made = list(pool.map(make, names))
    write([(n + s, m) for n, two in zip(names, made) for s, m in zip(('', '-lett'), two)])
