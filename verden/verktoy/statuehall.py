"""Statuehallen i Be a statue: et lite museum med en rund hall i midten under en kuppel, fire saler i hjørnene, og lyset regnet ut på forhånd.

Kjøres med Python og bpy (pip install bpy numpy pillow opencv-python-headless):
    python3 verden/verktoy/statuehall.py [--rask]
Leser rom/statuehall.json. Endres noe der, må dette kjøres på nytt. Statuene er ikke med her, de settes ut i statuer.js.

Lager modeller/statuehall.glb og bilder/statuehall-*.webp. I statuehall-lys er lampene, og i statuehall-blink er månen gjennom takvinduene og hvor mørkt det er i krokene.
Maleriene på veggene er laget av bildene fra spillets egne baner. Parketten er fra Poly Haven (CC0). Resten er tegnet her.
"""
import json, math, os, sys
import bpy, cv2
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import tinghus as T
from tinghus_bilder import Paper, aged, noise

OUT = os.path.join(HERE, '..')
plan = json.load(open(os.path.join(OUT, 'rom/statuehall.json')))
rows, TALL, RING, (MX, MZ) = plan['rows'], plan['tall'], plan['ring'], plan['middle']
W, H, CELL, WALL, DOOR = len(rows[0]), len(rows), 2, 0.12, 2.35
OPEN = 1.5                       # halve bredden på det runde vinduet i kuppelen
DRUM, TOP = TALL + 0.75, 6.5     # der kuppelen begynner, og der vinduet er
HOLE = 0.7                       # halve bredden på takvinduene
T.WALL = WALL
bild = lambda name: os.path.join(OUT, f'bilder/statuehall-{name}.webp')
room = lambda x, y: rows[y][x] if 0 <= x < W and 0 <= y < H and rows[y][x] != '.' else None

COLOURS = [(222, 214, 198), (190, 140, 58), (74, 46, 28), (30, 27, 26), (128, 26, 30), (255, 236, 196), (120, 84, 50), (24, 62, 66), (52, 92, 44), (108, 104, 98), (206, 200, 186), (28, 42, 70), (150, 140, 122), (74, 122, 58)]
WIDE, HIGH = 1024, 1024
PLACES = {f'farge{i}': (8 + i * 64, 8, 48, 48) for i in range(len(COLOURS))}
ART = ['havet', 'ruinbyen', 'arena', 'tretopp', 'maane', 'jungel', 'romskip', 'lava', 'takene']
for i in range(9): PLACES[f'bilde{i}'] = (8 + (i % 3) * 336, 80 + (i // 3) * 312, 320, 300)
T.PLACES, T.WIDE, T.HIGH, T.COLOURS = PLACES, WIDE, HIGH, COLOURS


# --- Bildene ---

def pictures():
    im = Image.new('RGB', (WIDE, HIGH), (60, 50, 40))
    pen = ImageDraw.Draw(im)
    for i, c in enumerate(COLOURS): pen.rectangle([i * 64, 0, i * 64 + 63, 63], fill=c)
    for i, name in enumerate(ART):
        f = sorted(n for n in os.listdir(os.path.join(OUT, 'bilder')) if n.startswith(f'portal-{name}-'))[-1]
        a = Image.open(os.path.join(OUT, 'bilder', f)).convert('RGB')
        w, h = a.size
        side = min(w, h) * 0.86
        a = np.asarray(a.crop((int((w - side) / 2), int((h - side) / 2), int((w + side) / 2), int((h + side) / 2))).resize((320, 300), Image.LANCZOS))
        a = cv2.stylization(cv2.bilateralFilter(a, 9, 60, 9), sigma_s=14, sigma_r=0.4)
        # Gammel ferniss, og strøk etter penselen
        n = noise(320, 300, 90, i) * 26 + noise(320, 300, 9, i + 20) * 30
        a = np.clip(a.astype('f') * (1.16, 1.0, 0.78) + n[..., None], 0, 255)
        x, y, *_ = PLACES[f'bilde{i}']
        im.paste(Image.fromarray(a.astype('uint8')), (x, y))
    im.save(bild('ting'), quality=88, method=6)
    # Tapetene: bananblader i to toner, speilet om midten
    for name, base, leaf, vein in (('rod', (112, 25, 27), (134, 36, 33), (156, 60, 42)), ('bla', (20, 66, 72), (30, 84, 88), (66, 116, 108))):
        p = Paper(base)
        for x, y in ((128, 128), (384, 384)):
            for m in (-1, 1):
                for k, (a, long) in enumerate(((0.25, 120), (0.85, 112), (1.35, 92))): p.leaf(x + m * 5, y + 66 - k * 22, -math.pi / 2 + m * a, long, 17 - 2 * k, leaf, vein)
                p.leaf(x + m * 3, y + 74, math.pi / 2 - m * 0.75, 58, 9, leaf, vein)
            for k in range(3): p.leaf(x, y - 36 + k * 26, -math.pi / 2 + (k - 1) * 0.12, 52, 7, vein, leaf)
        for x, y in ((384, 128), (128, 384)): p.star(x, y, 13, vein, 8); p.dot(x, y, 5, leaf)
        aged(p.im.resize((512, 512), Image.LANCZOS), 5, 0.08, 0.04).save(bild(name), quality=86, method=6)
    # Marmorgulvet: to og to plater, med tynne årer og en smal fuge
    n, S = 1024, 512
    def marble(base, vein, seed, much):
        w = sum(noise(n, n, c, seed + c) / k for k, c in ((1, 3), (2, 7), (4, 15), (8, 31)))
        v = np.exp(-np.abs(w + 0.35 * noise(n, n, 5, seed + 90)) * 46) * np.clip(0.4 + 2.4 * (noise(n, n, 4, seed + 50) + 0.18), 0, 1)
        shade = 1 + 0.32 * noise(n, n, 6, seed + 7) + 0.05 * noise(n, n, 200, seed + 8)
        return np.clip(np.array(base)[None, None] * shade[..., None] * (1 - much * v[..., None]) + np.array(vein)[None, None] * much * v[..., None], 0, 255)
    pale, dark = marble((214, 203, 184), (120, 100, 82), 1, 0.7), marble((42, 58, 54), (188, 186, 168), 2, 0.62)
    yy, xx = np.mgrid[0:n, 0:n]
    odd = ((xx // S + yy // S) % 2)[..., None]
    a = np.where(odd, dark, pale)
    for (i, j), k in {(0, 0): 1.03, (0, 1): 0.95, (1, 0): 1.06, (1, 1): 0.97}.items(): a[i * S:(i + 1) * S, j * S:(j + 1) * S] *= k
    edge = np.minimum.reduce([xx % S, S - 1 - xx % S, yy % S, S - 1 - yy % S])
    a *= np.clip(0.42 + edge / 5, 0, 1)[..., None]
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(bild('gulv'), quality=86, method=6)
    # Veggene i den store hallen: blokker av kalkstein. Søylene bruker en jevn del av den samme steinen, i den øverste raden
    a = marble((196, 184, 160), (150, 132, 104), 3, 0.35)
    for r in range(4):
        y0 = r * 256
        band = (yy >= y0) & (yy < y0 + 256)
        off = 256 if r % 2 else 0
        for k in range(2): a[band & (((xx + off) // S) % 2 == k)] *= (0.96, 1.05, 1.0, 0.93)[(r + k) % 4]
        e = np.minimum.reduce([(xx + off) % S, S - 1 - (xx + off) % S, yy - y0, y0 + 255 - yy])
        a[band] *= np.clip(0.55 + e / 7, 0, 1)[band][:, None]
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(bild('stein'), quality=86, method=6)
    Image.fromarray(np.clip(marble((226, 217, 200), (142, 126, 108), 9, 0.6), 0, 255).astype('uint8')).resize((512, 512), Image.LANCZOS).save(bild('marmor'), quality=86, method=6)


# --- Formene ---

class Shape(T.Shape):
    """Som i tinghus.py, men runde ting er myke: hvert hjørne av en flate har sin egen retning."""
    def __init__(self): super().__init__(); self.n = {}

    def round(self, x, z, profile, look, many=16, lean=(0, 0), size=1.0, turn=0.0):
        at = lambda i, r, y: (x + r * math.cos(turn + i / many * math.tau) + lean[0] * y, y, z + r * math.sin(turn + i / many * math.tau) + lean[1] * y)
        slope = [math.atan2(r0 - r1, y1 - y0) for (r0, y0), (r1, y1) in zip(profile, profile[1:])]
        soft = lambda k, j: (slope[k] + slope[j]) / 2 if 0 <= j < len(slope) and abs(slope[k] - slope[j]) < 0.8 else slope[k]
        for k, ((r0, y0), (r1, y1)) in enumerate(zip(profile, profile[1:])):
            low, high = soft(k, k - 1), soft(k, k + 1)
            for i in range(many):
                way = lambda j, s: (math.cos(turn + j / many * math.tau) * math.cos(s), -math.sin(turn + j / many * math.tau) * math.cos(s), math.sin(s))
                f = len(self.f)
                q = at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1)
                if look in PLACES or look[0] == 'c': self.quad(*q, look)
                else:
                    u0, u1 = -(i + 1) / many * math.tau * max(r0, r1) / size, -i / many * math.tau * max(r0, r1) / size
                    self.face(list(q), look, [(u0, y0 / size), (u1, y0 / size), (u1, y1 / size), (u0, y1 / size)])
                self.n[f] = [way(i + 1, low), way(i, low), way(i, high), way(i + 1, high)]

    def object(self, name, looks):
        o = super().object(name, looks)
        for i in self.n: o.data.polygons[i].use_smooth = True
        o.data.update()
        flat = [n for i, p in enumerate(o.data.polygons) for n in self.n.get(i, [tuple(p.normal)] * p.loop_total)]
        o.data.normals_split_custom_set(flat)
        return o


PAPER = {'A': 'rod', 'B': 'bla', 'D': 'bla', 'F': 'rod', 'C': 'stein', 'E': 'stein'}
def side(s, vertical, line, into, a, b, r, low=0.0, ends=(False, False)):
    """Én side av en vegg fra a til b i rommet r, eller bare det over en åpning når low er satt."""
    face = line + into * WALL
    flip = (into > 0) == vertical
    p = (lambda u, y, o: (face + into * o, y, u)) if vertical else (lambda u, y, o: (u, y, face + into * o))
    def put(u0, y0, u1, y1, out, look, size=1.0):
        q = [p(u1, y0, out), p(u0, y0, out), p(u0, y1, out), p(u1, y1, out)] if flip else [p(u0, y0, out), p(u1, y0, out), p(u1, y1, out), p(u0, y1, out)]
        s.quad(*q, look, size, (-u1 if flip else u0, y0))
    def bar(u0, y0, u1, y1, out, look):
        d0, d1 = sorted((face, face + into * out))
        s.box(*((d0, y0, u0, d1, y1, u1) if vertical else (u0, y0, d0, u1, y1, d1)), look, skip=('w' if into > 0 else 'e') if vertical else ('n' if into > 0 else 's'))
    hall = r in 'CE'
    a0, b0 = a - (WALL if ends[0] else 0), b + (WALL if ends[1] else 0)
    base = 0.92 if not hall else 0.34
    if low: put(a, low, b, TALL, 0, PAPER[r], 2.4 if hall else 1.5)
    else:
        put(a0, base, b0, TALL, 0, PAPER[r], 2.4 if hall else 1.5)
        if hall: put(a0, 0, b0, base, 0.03, 'c9'); bar(a0, base - 0.05, b0, base, 0.05, 'c9')
        else:
            put(a0, 0, b0, base, 0.006, 'c2')
            for i in range(2):
                u0, u1 = a + (b - a) * i / 2 + 0.09, a + (b - a) * (i + 1) / 2 - 0.09
                for q in ((u0, 0.24, u1, 0.265), (u0, 0.76, u1, 0.785), (u0, 0.265, u0 + 0.025, 0.76), (u1 - 0.025, 0.265, u1, 0.76)): bar(*q, 0.022, 'c2')
            bar(a0, 0, b0, 0.15, 0.03, 'c2'); bar(a0, base - 0.03, b0, base + 0.03, 0.045, 'c2')
    # Gesimsen under taket, i tre trinn
    for y, out, c in ((TALL - 0.3, 0.035, 'c0'), (TALL - 0.2, 0.08, 'c0'), (TALL - 0.09, 0.15, 'c0')): bar(a0, y, b0, y + 0.1 if y < TALL - 0.1 else TALL, out, c)
    bar(a0, TALL - 0.335, b0, TALL - 0.31, 0.03, 'c1')


def casing(s, vertical, line, a, b):
    """Karmen rundt en åpning, i lys stein med en gavl over."""
    def bar(u0, y0, u1, y1, wide, look='marmor'): s.box(*((line - wide, y0, u0, line + wide, y1, u1) if vertical else (u0, y0, line - wide, u1, y1, line + wide)), look, size=1.3)
    for u0, u1 in ((a - 0.02, a + 0.16), (b - 0.16, b + 0.02)): bar(u0, 0, u1, DOOR, WALL + 0.05); bar(u0 - 0.02, 0, u1 + 0.02, 0.2, WALL + 0.075)
    bar(a - 0.04, DOOR, b + 0.04, DOOR + 0.2, WALL + 0.06); bar(a - 0.12, DOOR + 0.2, b + 0.12, DOOR + 0.27, WALL + 0.12)
    bar(a + 0.2, DOOR + 0.27, b - 0.2, DOOR + 0.36, WALL + 0.07); bar((a + b) / 2 - 0.16, DOOR + 0.02, (a + b) / 2 + 0.16, DOOR + 0.42, WALL + 0.09, 'c1')


def shell(s):
    doors = {(k, x + (i if k == 'h' else 0), y + (i if k == 'v' else 0)) for k, x, y, many in plan['doors'] for i in range(many)}
    for vertical in (True, False):
        for line in range(W + 1 if vertical else H + 1):
            for i in range(H if vertical else W):
                near, far = (room(line - 1, i), room(line, i)) if vertical else (room(i, line - 1), room(i, line))
                if near == far: continue
                for r, into in ((near, -1), (far, 1)):
                    if r: side(s, vertical, line * CELL, into, i * CELL, (i + 1) * CELL, r, low=DOOR if (('v', line, i) if vertical else ('h', i, line)) in doors else 0)
    for kind, x, y, many in plan['doors']: a = (y if kind == 'v' else x) * CELL; casing(s, kind == 'v', (x if kind == 'v' else y) * CELL, a, a + many * CELL)
    # De frie veggene: lave nok til at man ser taket over dem, og med stein rundt kantene
    for kind, x, y, many in plan['screens']:
        v = kind == 'v'
        line, a = (x if v else y) * CELL, (y if v else x) * CELL
        b, t = a + many * CELL, 2.5
        for into in (-1, 1):
            face, flip = line + into * WALL, (into > 0) == v
            for u0 in range(a, b, 2):
                q = [(face, 0.14, u0 + 2), (face, 0.14, u0), (face, t, u0), (face, t, u0 + 2)] if v else [(u0 + 2, 0.14, face), (u0, 0.14, face), (u0, t, face), (u0 + 2, t, face)]
                s.quad(*(q if flip else [q[1], q[0], q[3], q[2]]), 'rod' if v else 'bla', 1.5, (u0, 0.14))
        def bar(u0, y0, u1, y1, wide, look): s.box(*((line - wide, y0, u0, line + wide, y1, u1) if v else (u0, y0, line - wide, u1, y1, line + wide)), look, size=1.3)
        bar(a, 0, b, 0.14, WALL + 0.03, 'marmor'); bar(a - 0.03, t, b + 0.03, t + 0.09, WALL + 0.05, 'marmor'); bar(a, t - 0.05, b, t - 0.025, WALL + 0.012, 'c1')
        for u in (a, b): bar(u - 0.09, 0, u + 0.09, t + 0.16, WALL + 0.06, 'marmor')
    # Gulvet: parkett i salene, og marmor i hallen med en ring av mørk stein rundt midten
    for x0, z0 in ((0, 0), (16, 0), (0, 16), (16, 16)):
        q = [(x0, 0, z0 + 6), (x0 + 6, 0, z0 + 6), (x0 + 6, 0, z0), (x0, 0, z0)]
        s.face(q, 'parkett', [(a / 2.4, -c / 2.4) for a, _, c in q])
    for x0, z0, x1, z1 in ((6, 0, 16, 6), (0, 6, 22, 16), (6, 16, 16, 22), (8, 22, 14, 26)):
        q = [(x0, 0, z1), (x1, 0, z1), (x1, 0, z0), (x0, 0, z0)]
        s.face(q, 'gulv', [(a / 2.0, -c / 2.0) for a, _, c in q])
    n = 60
    p = lambda r, i, y: (MX + r * math.cos(i / n * math.tau), y, MZ + r * math.sin(i / n * math.tau))
    for r0, r1, c in ((4.36, 4.42, 'c1'), (4.42, 4.72, 'c7'), (4.72, 4.78, 'c1'), (2.36, 2.42, 'c1')):
        for i in range(n): s.quad(p(r0, i, 0.006), p(r0, i + 1, 0.006), p(r1, i + 1, 0.006), p(r1, i, 0.006), c)
    # Taket, med hull til takvinduene
    def flat(x0, z0, x1, z1):
        cuts = [(x, z) for x, z in plan['skylights'] if x0 < x < x1 and z0 < z < z1]
        xs = sorted({x0, x1, *[v for x, _ in cuts for v in (x - HOLE, x + HOLE)]}); zs = sorted({z0, z1, *[v for _, z in cuts for v in (z - HOLE, z + HOLE)]})
        for a, b in zip(xs, xs[1:]):
            for c, d in zip(zs, zs[1:]):
                if any(abs((a + b) / 2 - x) < HOLE and abs((c + d) / 2 - z) < HOLE for x, z in cuts): continue
                s.quad((a, TALL, c), (b, TALL, c), (b, TALL, d), (a, TALL, d), 'c10')
    for q in ((0, 0, 6, 6), (16, 0, 22, 6), (0, 16, 6, 22), (16, 16, 22, 22), (6, 0, 16, 5.8), (6, 16.2, 16, 22), (0, 6, 5.8, 16), (16.2, 6, 22, 16), (8, 22, 14, 26)): flat(*q)
    for x, z in plan['skylights']:
        h, t = HOLE, TALL + 0.4
        s.quad((x - h, TALL, z - h), (x - h, t, z - h), (x - h, t, z + h), (x - h, TALL, z + h), 'c0'); s.quad((x + h, TALL, z + h), (x + h, t, z + h), (x + h, t, z - h), (x + h, TALL, z - h), 'c0')
        s.quad((x + h, TALL, z - h), (x + h, t, z - h), (x - h, t, z - h), (x - h, TALL, z - h), 'c0'); s.quad((x - h, TALL, z + h), (x - h, t, z + h), (x + h, t, z + h), (x + h, TALL, z + h), 'c0')
        for m in (-1, 1):
            a, b = sorted((m * h, m * (h + 0.09)))
            s.box(x + a, TALL - 0.05, z - h - 0.09, x + b, TALL, z + h + 0.09, 'c0', 't'); s.box(x - h, TALL - 0.05, z + a, x + h, TALL, z + b, 'c0', 't')
        for m in (-0.02,): s.box(x + m, t - 0.06, z - h, x - m, t - 0.02, z + h, 'c3'); s.box(x - h, t - 0.06, z + m, x + h, t - 0.02, z - m, 'c3')
    # Mellom firkanten og sirkelen
    e = 5.2
    for i in range(n):
        q = []
        for k in (i, i + 1):
            a = k / n * math.tau; c, d = math.cos(a), math.sin(a); f = e / max(abs(c), abs(d))
            q.append((p(RING, k, TALL), (MX + c * f, TALL, MZ + d * f)))
        s.quad(q[0][0], q[0][1], q[1][1], q[1][0], 'c10') if math.dist(q[0][0], q[0][1]) > 0.02 or math.dist(q[1][0], q[1][1]) > 0.02 else None
    # Trommelen og kuppelen. Innsiden er den man ser
    inside = lambda profile, look, many=60: s.round(MX, MZ, [(r, y) for r, y in profile], look, many)
    def shellward(profile, look, many=60):
        f = len(s.f); inside(profile[::-1], look, many)
        for k in range(f, len(s.f)):
            if k in s.n: s.n[k] = [tuple(-c for c in v) for v in s.n[k]]
    shellward([(RING - 0.02, TALL - 0.16), (RING - 0.02, TALL + 0.05)], 'c1'); s.round(MX, MZ, [(RING + 0.3, TALL), (RING + 0.3, TALL - 0.16)][::-1], 'c0', 60)
    for i in range(n): s.quad(p(RING - 0.02, i, TALL - 0.16), p(RING + 0.3, i, TALL - 0.16), p(RING + 0.3, i + 1, TALL - 0.16), p(RING - 0.02, i + 1, TALL - 0.16), 'c0')
    shellward([(RING - 0.02, TALL + 0.05), (RING, TALL + 0.06), (RING, DRUM - 0.12)], 'marmor'); shellward([(RING, DRUM - 0.12), (RING - 0.1, DRUM - 0.08), (RING - 0.1, DRUM), (RING, DRUM)], 'c1')
    arc = [(OPEN + (RING - OPEN) * math.cos(t), DRUM + (TOP - DRUM) * math.sin(t)) for t in [k / 9 * math.pi / 2 for k in range(10)]]
    shellward(arc, 'c11'); shellward([(OPEN, TOP - 0.02), (OPEN - 0.0, TOP + 0.35)], 'c0')
    s.round(MX, MZ, [(OPEN + 0.14, TOP - 0.03), (OPEN, TOP - 0.05)], 'c1', 60)
    for k in range(12):
        a = (k + 0.5) / 12 * math.tau; c, d = math.cos(a), math.sin(a)
        for (r0, y0), (r1, y1) in zip(arc, arc[1:]):
            w = 0.05
            f = lambda r, y, m: (MX + c * (r - 0.03) - d * m * w, y - 0.03, MZ + d * (r - 0.03) + c * m * w)
            s.quad(f(r0, y0, 1), f(r0, y0, -1), f(r1, y1, -1), f(r1, y1, 1), 'c1')
        # stjerner av gull mellom ribbene
        for j in (2, 4, 6):
            b = (k + 1 + 0.16 * math.sin(j * 5 + k)) / 12 * math.tau; r, y = arc[j]; r, y = r - 0.05, y - 0.03
            slope = math.atan2(arc[j + 1][1] - arc[j - 1][1], arc[j - 1][0] - arc[j + 1][0]); size = 0.13 if j < 5 else 0.09
            u, v = (-math.sin(b), 0, math.cos(b)), (-math.cos(b) * math.cos(slope), math.sin(slope), -math.sin(b) * math.cos(slope))
            o = (MX + r * math.cos(b), y, MZ + r * math.sin(b)); at = lambda x, z: tuple(o[i] + (u[i] * x + v[i] * z) * size for i in range(3))
            for q in range(4):
                g = q * math.pi / 2; sp = lambda g, r: at(r * math.cos(g), r * math.sin(g))
                s.quad(o, sp(g + math.pi / 4, 0.3), sp(g, 1), sp(g - math.pi / 4, 0.3), 'c1')


def things(s):
    n = plan['columns']
    for k in range(n):
        a = (k + 0.5) / n * math.tau; x, z = MX + (RING + 0.14) * math.cos(a), MZ + (RING + 0.14) * math.sin(a)
        s.box(x - 0.3, 0, z - 0.3, x + 0.3, 0.12, z + 0.3, 'marmor', 'b', turn=(x, z, -a)); s.box(x - 0.29, TALL - 0.28, z - 0.29, x + 0.29, TALL - 0.16, z + 0.29, 'marmor', turn=(x, z, -a))
        s.round(x, z, [(0.28, 0.12), (0.29, 0.17), (0.27, 0.22), (0.235, 0.25), (0.25, 0.3), (0.215, 0.34)], 'marmor', 20)
        s.round(x, z, [(0.212, 0.34), (0.215, 1.1), (0.205, 2.0), (0.185, TALL - 0.62)], 'marmor', 20, size=1.4)
        s.round(x, z, [(0.185, TALL - 0.62), (0.215, TALL - 0.6), (0.215, TALL - 0.57), (0.19, TALL - 0.55), (0.2, TALL - 0.46), (0.265, TALL - 0.34), (0.28, TALL - 0.28)], 'c1', 20)
    # Sokkelen til den store apen, og tauet rundt den
    s.round(MX, MZ, [(1.4, 0), (1.4, 0.16), (1.3, 0.18), (1.22, 0.24), (1.16, 0.3), (1.14, 0.74), (1.2, 0.8), (1.28, 0.84), (1.28, 0.93), (0, 0.93)], 'marmor', 40, size=1.4)
    s.round(MX, MZ, [(1.17, 0.42), (1.18, 0.44), (1.18, 0.6), (1.16, 0.62)], 'c1', 40)
    posts = [(MX + 2.05 * math.cos((k + 0.5) / 8 * math.tau), MZ + 2.05 * math.sin((k + 0.5) / 8 * math.tau)) for k in range(8)]
    for x, z in posts: s.round(x, z, [(0.15, 0), (0.15, 0.03), (0.05, 0.06), (0.025, 0.1), (0.025, 0.78), (0.05, 0.8), (0.055, 0.84), (0.03, 0.88), (0, 0.89)], 'c1', 12)
    for (x0, z0), (x1, z1) in zip(posts, posts[1:] + posts[:1]):
        last = None
        for i in range(9):
            t = i / 8; x, y, z = x0 + (x1 - x0) * t, 0.76 - 0.9 * t * (1 - t), z0 + (z1 - z0) * t
            dx, dz = (x1 - x0), (z1 - z0); l = math.hypot(dx, dz); u = (-dz / l * 0.026, dx / l * 0.026)
            now = [(x + u[0] * math.cos(g), y + 0.026 * math.sin(g), z + u[1] * math.cos(g)) for g in [j / 6 * math.tau for j in range(6)]]
            if last:
                for j in range(6): s.quad(last[j], last[(j + 1) % 6], now[(j + 1) % 6], now[j], 'c4')
            last = now
    # Rund sofa i hver sal
    for x, z in ((3, 3), (19, 3), (3, 19), (19, 19)):
        s.round(x, z, [(0.72, 0), (0.72, 0.1), (0.7, 0.12)], 'c2', 28); s.round(x, z, [(0.74, 0.12), (0.8, 0.2), (0.8, 0.36), (0.74, 0.43), (0.6, 0.45), (0.34, 0.43)], 'c4', 28)
        s.round(x, z, [(0.34, 0.43), (0.3, 0.62), (0.26, 0.86), (0.28, 0.9)], 'c4', 28); s.round(x, z, [(0.3, 0.9), (0.3, 0.95), (0, 0.95)], 'c1', 28)
        leaves(s, x, z, 0.95, 0.85)
    for x, z in plan['palms']:
        s.round(x, z, [(0.2, 0), (0.28, 0.06), (0.34, 0.3), (0.36, 0.5), (0.33, 0.54), (0.3, 0.5), (0, 0.48)], 'c1', 20); leaves(s, x, z, 0.5, 1.35)
    for x, z in plan['pedestals']:
        s.box(x - 0.24, 0, z - 0.24, x + 0.24, 0.1, z + 0.24, 'marmor', 'b'); s.round(x, z, [(0.19, 0.1), (0.2, 0.14), (0.15, 0.18), (0.14, 0.8), (0.19, 0.86)], 'marmor', 18); s.box(x - 0.22, 0.86, z - 0.22, x + 0.22, 0.94, z + 0.22, 'marmor')
        s.round(x, z, [(0.143, 0.46), (0.15, 0.48), (0.15, 0.52), (0.142, 0.54)], 'c1', 18)
    # Maleriene. Rammen er tykk og av gull
    w, art = WALL, iter([3, 0, 5, 1, 7, 2, 4, 8, 6, 5, 0, 3, 1, 6, 7, 2, 4, 8, 0, 5, 3, 1])
    walls = [(True, 0 + w, 1, 3, 0.62, 0.55), (False, 0 + w, 1, 3, 0.62, 0.55), (True, 22 - w, -1, 3, 0.62, 0.55), (False, 0 + w, 1, 19, 0.62, 0.55), (True, 0 + w, 1, 19, 0.62, 0.55), (False, 22 - w, -1, 3, 0.62, 0.55), (True, 22 - w, -1, 19, 0.62, 0.55), (False, 22 - w, -1, 19, 0.62, 0.55)]
    for u in (9.2, 12.8):
        for z, m in ((4, 1), (4, -1), (18, 1), (18, -1)): walls.append((False, z + m * w, m, u, 0.6, 0.5))
    for u in (9.2, 12.8):
        for x, m in ((4, 1), (4, -1), (18, 1), (18, -1)): walls.append((True, x + m * w, m, u, 0.6, 0.5))
    for k, (v, face, into, u, a, b) in enumerate(walls): frame(s, v, face, into, u, 1.62, a, b, f'bilde{(k * 4 + k // 9) % 9}')
    # Lampene: en skål av glass i en ring av gull
    for x, z in plan['lamps']:
        for m in (-1, 1): s.box(x + m * 0.13 - 0.005, 2.72, z - 0.005, x + m * 0.13 + 0.005, TALL, z + 0.005, 'c1', 'tb')
        s.round(x, z, [(0.09, TALL - 0.04), (0.1, TALL)], 'c1', 16); s.round(x, z, [(0, 2.52), (0.1, 2.54), (0.18, 2.6), (0.22, 2.7)], 'c5', 20); s.round(x, z, [(0.225, 2.69), (0.24, 2.7), (0.24, 2.74), (0.22, 2.74), (0.0, 2.7)], 'c1', 20)

def leaves(s, x, z, y, long):
    """Bueformede blader, bredest på midten."""
    for k in range(11):
        a, lift = k * 2.4, 0.45 + 0.5 * ((k * 5) % 11) / 11; out = (math.cos(a), math.sin(a)); far = long * (0.8 + 0.2 * ((k * 7) % 4) / 3); last = None
        for i in range(7):
            t = i / 6; r, h = far * 0.62 * t * (1.2 - 0.5 * lift), y + far * (lift * 1.3 * t - 0.85 * t * t * (1.1 - 0.5 * lift))
            w = 0.075 * long * math.sin(math.pi * min(1, 0.1 + 0.9 * t)) + 0.003
            now = ((x + out[0] * r - out[1] * w, h, z + out[1] * r + out[0] * w), (x + out[0] * r + out[1] * w, h, z + out[1] * r - out[0] * w))
            if last: look = f'c{(8, 13)[k % 2]}'; s.quad(last[0], last[1], now[1], now[0], look); s.quad(last[1], last[0], now[0], now[1], look)
            last = now

def frame(s, vertical, face, into, u, y, w, h, name):
    def bar(u0, y0, u1, y1, o, look, faces={}):
        d0, d1 = sorted((face, face + into * o)); s.box(*((d0, y0, u0, d1, y1, u1) if vertical else (u0, y0, d0, u1, y1, d1)), look, faces=faces)
    front = ('e' if into > 0 else 'w') if vertical else ('s' if into > 0 else 'n')
    bar(u - w, y - h, u + w, y + h, 0.02, 'c3', {front: name})
    for e0, e1, o in ((0, 0.045, 0.04), (0.045, 0.1, 0.075)):
        for u0, y0, u1, y1 in ((u - w - e1, y - h - e1, u + w + e1, y - h - e0), (u - w - e1, y + h + e0, u + w + e1, y + h + e1), (u - w - e1, y - h - e0, u - w - e0, y + h + e0), (u + w + e0, y - h - e0, u + w + e1, y + h + e0)): bar(u0, y0, u1, y1, o, 'c1')
    bar(u - 0.11, y - h - 0.21, u + 0.11, y - h - 0.15, 0.015, 'c1')


# --- Lyset ---

def looks():
    out = {}
    def plain(name, colour=None, picture=None):
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = 1, 0
        if colour is not None: b.inputs['Base Color'].default_value = (*colour, 1)
        if picture:
            n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(picture); m.node_tree.links.new(n.outputs[0], b.inputs['Base Color'])
        out[name] = m
    mean = lambda f: (np.asarray(Image.open(f).convert('RGB').resize((1, 1), Image.BOX))[0, 0] / 255.0) ** 2.2
    for name in ('gulv', 'stein', 'marmor', 'rod', 'bla'): plain(name, mean(bild(name)))
    plain('parkett', mean(os.path.join(OUT, 'bilder/tinghus-parkett.webp')))
    plain('ting', picture=bild('ting'))
    return out


def main():
    PX = T.PX
    pictures()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device, sc.cycles.samples = 'CPU', T.SAMPLES if T.FAST else 40
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.sample_clamp_indirect = 6, 5, 1
    sc.render.bake.margin = 3
    sc.world = bpy.data.worlds.new('himmel'); sc.world.use_nodes = True
    sky = sc.world.node_tree.nodes['Background']; sc.world.light_settings.distance = 0.9
    s = Shape(); shell(s); things(s)
    o = s.object('hall', looks())
    print(sum(len(p.vertices) - 2 for p in o.data.polygons), 'trekanter', len(o.data.polygons), 'flater', flush=True)
    # Et lokk utenfor, så det bare kommer lys inn gjennom takvinduene
    lid = Shape(); far, t = 4, TALL + 0.42
    cuts = [(x - HOLE, z - HOLE, x + HOLE, z + HOLE) for x, z in plan['skylights']] + [(MX - RING - 0.3, MZ - RING - 0.3, MX + RING + 0.3, MZ + RING + 0.3)]
    xs, zs = sorted({-far, 22 + far, *[v for c in cuts for v in (c[0], c[2])]}), sorted({-far, 26 + far, *[v for c in cuts for v in (c[1], c[3])]})
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            if not any(q[0] < (a + b) / 2 < q[2] and q[1] < (c + d) / 2 < q[3] for q in cuts): lid.box(a, t, c, b, t + 0.04, d, 'c3')
    lid.round(MX, MZ, [(RING + 0.45, TALL), (RING + 0.45, TOP + 0.4), (OPEN + 0.03, TOP + 0.4)], 'c3', 40); lid.box(-far, -0.1, -far, 22 + far, -0.03, 26 + far, 'c3')
    for x0, z0, x1, z1 in ((-0.1, -0.1, 0, 22.1), (22, -0.1, 22.1, 22.1), (-0.1, -0.1, 22.1, 0), (-0.1, 22, 8, 22.1), (14, 22, 22.1, 22.1), (7.9, 22, 8, 26.1), (14, 22, 14.1, 26.1), (7.9, 26, 14.1, 26.1)): lid.box(x0, 0, z0, x1, t, z1, 'c3')
    lid.object('lokk', {'ting': bpy.data.materials.new('lokk')})
    lights = []
    def light(kind, energy, colour, at, group, **more):
        d = bpy.data.lights.new('lys', kind); d.energy, d.color = energy, colour
        for k, v in more.items(): setattr(d, k, v)
        l = bpy.data.objects.new('lys', d); l.location = (at[0], -at[2], at[1]); sc.collection.objects.link(l); lights.append((group, l)); return l
    for x, z in plan['lamps']: light('POINT', 42, (1, 0.76, 0.46), (x, 2.44, z), 0, shadow_soft_size=0.12)
    light('POINT', 230, (1, 0.84, 0.56), (MX, 4.35, MZ), 0, shadow_soft_size=0.3)
    moon = light('SUN', 5.5, (1, 1, 1), (0, 9, 0), 1, angle=0.015)
    moon.rotation_euler = Vector((0.34, 0.24, -1)).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.data.uv_layers.active = o.data.uv_layers.new(name='lys')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.lightmap_pack(PREF_CONTEXT='ALL_FACES', PREF_PACK_IN_ONE=True, PREF_NEW_UVLAYER=False, PREF_BOX_DIV=48, PREF_MARGIN_DIV=0.12)
    bpy.ops.object.mode_set(mode='OBJECT')
    image = bpy.data.images.new('lys', PX, PX, float_buffer=True, alpha=False); image.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        tree = m.node_tree; n, u = tree.nodes.new('ShaderNodeTexImage'), tree.nodes.new('ShaderNodeUVMap')
        for t in [t for t in tree.nodes if t.type == 'TEX_IMAGE' and t != n]: v = tree.nodes.new('ShaderNodeUVMap'); v.uv_map = 'bilde'; tree.links.new(v.outputs[0], t.inputs[0])
        n.image, u.uv_map = image, 'lys'; tree.links.new(u.outputs[0], n.inputs[0]); tree.nodes.active = n
    baked = {}
    for g in (0, 1):
        sky.inputs[0].default_value, sky.inputs[1].default_value = (1, 1, 1, 1), 0.55 * g
        for of, l in lights: l.hide_render = of != g
        baked[g] = T.calm(T.bake(o, image, f'gruppe {g}'))
    nooks = T.calm(T.bake(o, image, 'AO')).mean(2)
    code = lambda a: (np.clip(a / T.BRIGHT, 0, 1) ** (1 / T.CURVE) * 255 + 0.5).astype('uint8')
    Image.fromarray(code(baked[0])).save(bild('lys'), quality=92, method=6)
    Image.fromarray(np.dstack([code(baked[1].max(2)), np.zeros((PX, PX), 'uint8'), (np.clip(nooks, 0, 1) * 255 + 0.5).astype('uint8')])).save(bild('blink'), quality=90, method=6)
    for m in o.data.materials:
        for n in [n for n in m.node_tree.nodes if n.type in ('TEX_IMAGE', 'UVMAP')]: m.node_tree.nodes.remove(n)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'modeller/statuehall.glb'), use_selection=True, export_normals=False, export_yup=True, export_image_format='NONE')

if __name__ == '__main__': main()
