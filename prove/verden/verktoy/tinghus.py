"""Huset i Be a thing: rom med tapet, brystpanel, vinduer, peis og fast innredning, og lyset i det regnet ut på forhånd.

Kjøres med Python og bpy (pip install bpy numpy pillow opencv-python-headless), etter tinghus_bilder.py:
    python3 verden/verktoy/tinghus.py [--rask]
Leser rom/tinghus.json. Endres rom, dører, vinduer, lamper eller fast innredning der, må dette kjøres på nytt.

Lager modeller/tinghus.glb og bilder/tinghus-{lys,blink}.webp. Tingene man kan gjøre seg til, er ikke med her. De settes ut i ting.js.
"""
import ctypes, glob, json, math, os, sys, time
import bpy, cv2
import numpy as np
from mathutils import Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tinghus_bilder import COLOURS, PLACES, WIDE, HIGH

OUT = os.path.join(HERE, '..')
FAST = '--rask' in sys.argv
SAMPLES, PX = (16, 1024) if FAST else (64, 2048)
CELL, TALL, WALL = 2, 2.7, 0.1
BRIGHT, CURVE = 4, 2.6      # som i flater.js: det sterkeste lyset bildet kan vise, og hvor mye av det som brukes på det mørke
SILL, HEAD, HALF = 0.98, 2.12, 0.6   # vinduene: underkant, overkant og halve bredden
DOOR = 2.18                 # så høye er åpningene
plan = json.load(open(os.path.join(OUT, 'rom/tinghus.json')))
rows = plan['rows']
W, H = len(rows[0]), len(rows)
room = lambda x, y: rows[y][x] if 0 <= x < W and 0 <= y < H and rows[y][x] != '.' else None
PAPER = {'L': 'stue', 'K': 'kjokken', 'B': 'soverom', 'P': 'lekerom', 'D': 'spisestue', 'R': 'verksted', 'H': 'gang', 'E': 'gang'}
PANEL = {'L': 3, 'K': 17, 'B': 0, 'P': 9, 'D': 3, 'R': 0, 'H': 1, 'E': 1}     # fargen på panelet nederst, fra COLOURS
opened = set()
for kind, x, y, many in plan['doors']:
    for i in range(many): opened.add((kind, x, y + i) if kind == 'v' else (kind, x + i, y))
glass = {tuple(w) for w in plan['windows']}


class Shape:
    """Flater i spillets retninger (y er opp, x mot øst og z mot sør), som snus når de blir til en form i Blender."""
    def __init__(self): self.v, self.f, self.m, self.uv = [], [], [], []

    def face(self, points, look, uv):
        n = len(self.v)
        self.v += [(x, -z, y) for x, y, z in points]
        self.f.append(tuple(range(n, n + len(points))))
        self.m.append(look)
        self.uv += uv

    def quad(self, a, b, c, d, look, size=1.0, shift=(0, 0)):
        """Fire hjørner mot klokka sett forfra. look er et materiale, 'c5' for en ren farge, eller navnet på en plass i bildet med alt det andre."""
        if look[0] == 'c' and look[1:].isdigit(): look = 'farge' + look[1:]
        if look in PLACES:
            x, y, w, h = PLACES[look]
            e = 14 if look.startswith('farge') else 1
            u0, u1, v0, v1 = (x + e) / WIDE, (x + w - e) / WIDE, 1 - (y + h - e) / HIGH, 1 - (y + e) / HIGH
            self.face([a, b, c, d], 'ting', [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            return
        long, high = math.dist(a, b), math.dist(b, c)
        s, t = shift
        self.face([a, b, c, d], look, [(s / size, t / size), ((s + long) / size, t / size), ((s + long) / size, (t + high) / size), (s / size, (t + high) / size)])

    def box(self, x0, y0, z0, x1, y1, z1, look, skip='', size=1.0, turn=None, faces={}, grain=False):
        """En kloss. skip er sidene ingen ser (nsewtb), turn er (x, z, vinkel) den er dreid om, og faces andre bilder på noen av sidene."""
        sides = {'s': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], 'n': [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)],
                 'e': [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], 'w': [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)],
                 't': [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], 'b': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)]}
        for name, q in sides.items():
            if name in skip: continue
            if turn:
                cx, cz, a = turn
                q = [(cx + (x - cx) * math.cos(a) + (z - cz) * math.sin(a), y, cz - (x - cx) * math.sin(a) + (z - cz) * math.cos(a)) for x, y, z in q]
            # Årene i treet går den lange veien.
            if grain and math.dist(q[0], q[1]) > math.dist(q[1], q[2]): q = q[1:] + q[:1]
            self.quad(*q, faces.get(name, look), size, (x0 + z0 * 0.7, y0))

    def round(self, x, z, profile, look, many=16, lean=(0, 0)):
        """Dreid form: profile er (radius, høyde) nedenfra og opp."""
        at = lambda i, r, y: (x + r * math.cos(i / many * math.tau) + lean[0] * y, y, z + r * math.sin(i / many * math.tau) + lean[1] * y)
        for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
            for i in range(many): self.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), look)

    def object(self, name, looks):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.v, [], self.f)
        layer = mesh.uv_layers.new(name='bilde')
        layer.data.foreach_set('uv', [c for uv in self.uv for c in uv])
        used = list(dict.fromkeys(self.m))
        for look in used: mesh.materials.append(looks[look])
        mesh.polygons.foreach_set('material_index', [used.index(m) for m in self.m])
        o = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(o)
        return o


# --- Vegger, gulv og tak ---

def side(s, vertical, line, into, a, b, r, window=False, low=0.0):
    """Én side av en vegg fra a til b, i rommet r. into er veien inn i rommet."""
    face = line + into * WALL
    def put(u0, y0, u1, y1, out, look, size=1.0, shift=0.0):
        d = face + into * out
        p = (lambda u, y: (d, y, u)) if vertical else (lambda u, y: (u, y, d))
        flip = (into > 0) == vertical
        if flip: s.quad(p(u1, y0), p(u0, y0), p(u0, y1), p(u1, y1), look, size, (-u1, y0))
        else: s.quad(p(u0, y0), p(u1, y0), p(u1, y1), p(u0, y1), look, size, (u0, y0))
    def bar(u0, y0, u1, y1, o0, o1, look, **more):
        d0, d1 = sorted((face + into * o0, face + into * o1))
        back = ('w' if into > 0 else 'e') if vertical else ('n' if into > 0 else 's')
        q = (d0, y0, u0, d1, y1, u1) if vertical else (u0, y0, d0, u1, y1, d1)
        s.box(*q, look, skip=back, **more)
    paper, panel = PAPER[r], f'c{PANEL[r]}'
    if low:   # over en åpning
        put(a, low, b, TALL, 0, paper, 1.35)
        bar(a, TALL - 0.09, b, TALL, 0, 0.05, 'c0')
        return
    mid = (a + b) / 2
    TOP = 0.84
    holes = [(mid - HALF, mid + HALF)] if window else []
    # Tapet
    if window:
        put(a, TOP, mid - HALF, TALL, 0, paper, 1.35); put(mid + HALF, TOP, b, TALL, 0, paper, 1.35)
        put(mid - HALF, HEAD, mid + HALF, TALL, 0, paper, 1.35); put(mid - HALF, TOP, mid + HALF, SILL, 0, paper, 1.35)
    else: put(a, TOP, b, TALL, 0, paper, 1.35)
    # Brystpanel med fyllinger
    put(a, 0, b, TOP, 0.006, panel)
    many = max(1, round((b - a) / 0.66))
    for i in range(many):
        u0, u1 = a + (b - a) * i / many + 0.07, a + (b - a) * (i + 1) / many - 0.07
        for x0, y0, x1, y1 in ((u0, 0.2, u1, 0.22), (u0, 0.7, u1, 0.72), (u0, 0.22, u0 + 0.02, 0.7), (u1 - 0.02, 0.22, u1, 0.7)): bar(x0, y0, x1, y1, 0, 0.018, panel)
    bar(a, 0, b, 0.12, 0, 0.024, panel)
    bar(a, TOP - 0.02, b, TOP + 0.03, 0, 0.034, panel)
    bar(a, TALL - 0.09, b, TALL, 0, 0.05, 'c0')
    if window: frame(s, vertical, line, into, mid, r)


CURTAIN = {'L': 14, 'K': 5, 'B': 6, 'P': 4, 'D': 14, 'R': 24, 'H': 16, 'E': 16}
def frame(s, vertical, line, into, mid, r):
    face = line + into * WALL
    def bar(u0, y0, u1, y1, o0, o1, look, skip='', **more):
        d0, d1 = sorted((face + into * o0, face + into * o1))
        s.box(*((d0, y0, mid + u0, d1, y1, mid + u1) if vertical else (mid + u0, y0, d0, mid + u1, y1, d1)), look, skip=skip, **more)
    w = 'c0'
    deep = -0.17
    for m in (-1, 1):
        a, b = sorted((m * HALF, m * (HALF + 0.085)))
        bar(a, SILL - 0.02, b, HEAD + 0.085, 0, 0.03, w)
        a, b = sorted((m * HALF, m * (HALF - 0.012)))
        bar(a, SILL, b, HEAD, deep, 0, w)
    bar(-HALF - 0.12, HEAD, HALF + 0.12, HEAD + 0.1, 0, 0.045, w)
    bar(-HALF, HEAD - 0.012, HALF, HEAD, deep, 0, w)
    bar(-HALF - 0.12, SILL - 0.045, HALF + 0.12, SILL, deep, 0.09, w)
    for u in (-0.02,): bar(u, SILL, u + 0.04, HEAD, -0.12, -0.08, w)
    for y in (SILL, (SILL + HEAD) / 2 + 0.12, HEAD - 0.045): bar(-HALF, y, HALF, y + 0.045, -0.12, -0.08, w)
    for m in (-1, 1):
        a, b = sorted((m * HALF, m * (HALF - 0.045)))
        bar(a, SILL, b, HEAD, -0.12, -0.08, w)
    # Gardiner: stang, og bølger i stoffet på hver side
    cloth = f'c{CURTAIN[r]}'
    bar(-HALF - 0.24, HEAD + 0.13, HALF + 0.24, HEAD + 0.15, 0.075, 0.095, 'c14')
    p = (lambda u, y, o: (face + into * o, y, mid + u)) if vertical else (lambda u, y, o: (mid + u, y, face + into * o))
    n, low = 12, 0.9 if r in 'KH' else 0.42
    for m in (-1, 1):
        for i in range(n):
            q = []
            for k in (i, i + 1):
                t = k / n
                for y in (low, 1.35, HEAD + 0.13):
                    tie = 1 - 0.34 * math.exp(-((y - 1.35) / 0.25) ** 2)
                    q.append(p(m * (HALF + 0.2 - 0.36 * t * tie), y, 0.085 + 0.032 * math.sin(t * 19)))
            for j in (0, 1):
                f = [q[j], q[3 + j], q[4 + j], q[1 + j]]
                if (m < 0) != ((into > 0) == vertical): pass
                else: f = [f[1], f[0], f[3], f[2]]
                s.quad(*f, cloth)


def casing(s, vertical, line, a, b):
    """Karmen rundt en åpning, fra a til b."""
    def bar(u0, y0, u1, y1, wide):
        s.box(*((line - wide, y0, u0, line + wide, y1, u1) if vertical else (u0, y0, line - wide, u1, y1, line + wide)), 'c0')
    for u0, u1 in ((a - 0.02, a + 0.05), (b - 0.05, b + 0.02)): bar(u0, 0, u1, DOOR, WALL + 0.012)
    bar(a, DOOR - 0.05, b, DOOR, WALL + 0.012)
    for u0, u1 in ((a - 0.09, a + 0.03), (b - 0.03, b + 0.09)): bar(u0, 0, u1, DOOR + 0.05, WALL + 0.035)
    bar(a - 0.13, DOOR, b + 0.13, DOOR + 0.12, WALL + 0.045)


def shell(s):
    for vertical in (True, False):
        for line in range(W + 1 if vertical else H + 1):
            n = H if vertical else W
            for i in range(n):
                near, far = (room(line - 1, i), room(line, i)) if vertical else (room(i, line - 1), room(i, line))
                key = ('v', line, i) if vertical else ('h', i, line)
                if near == far or not (near or far): continue
                a, b = i * CELL, (i + 1) * CELL
                for r, into in ((near, -1), (far, 1)):
                    if not r: continue
                    # Naborom deler hjørnet, så ingen av dem tegner det dobbelt. Rommets egne vegger på tvers kutter bort det som ikke ses.
                    side(s, vertical, line * CELL, into, a, b, r, window=key in glass, low=DOOR if key in opened else 0)
    # Karmene går over hele åpningen
    for kind, x, y, many in plan['doors']:
        a = (y if kind == 'v' else x) * CELL
        casing(s, kind == 'v', (x if kind == 'v' else y) * CELL, a, a + many * CELL)
    # Endene av vegger som slutter i en åpning dekkes av karmen. Gulv og tak
    # Gulv og tak er i ett stykke så langt rommet er rett, for da får ikke lyset skjøter.
    taken = set()
    for y in range(H):
        for x in range(W):
            r = room(x, y)
            if not r or (x, y) in taken: continue
            x1 = x
            while room(x1, y) == r and (x1, y) not in taken: x1 += 1
            y1 = y + 1
            while all(room(k, y1) == r for k in range(x, x1)) and room(x - 1, y1) != r and room(x1, y1) != r: y1 += 1
            taken |= {(i, j) for i in range(x, x1) for j in range(y, y1)}
            x0, z0, xx, zz = x * CELL, y * CELL, x1 * CELL, y1 * CELL
            q = [(x0, 0, zz), (xx, 0, zz), (xx, 0, z0), (x0, 0, z0)]
            size, look = (2.0, 'fliser') if r in 'KE' else (2.4, 'parkett')
            s.face(q, look, [(a / size, -c / size) for a, _, c in q])
            s.quad((x0, TALL, z0), (xx, TALL, z0), (xx, TALL, zz), (x0, TALL, zz), 'c26')


# --- Den faste innredningen ---

def fixed(s):
    at = {}
    for f in plan['fixed']: at.setdefault(f['name'], []).append(f)
    f = at['peis'][0]; x, back = f['x'], WALL
    brick = dict(size=1.1)
    s.box(x - 0.95, 0, back, x - 0.42, 1.12, 0.62, 'murstein', 'nb', **brick); s.box(x + 0.42, 0, back, x + 0.95, 1.12, 0.62, 'murstein', 'nb', **brick)
    s.box(x - 0.42, 0.78, back, x + 0.42, 1.12, 0.62, 'murstein', 'new', **brick)
    s.box(x - 0.7, 1.2, back, x + 0.7, TALL, 0.5, 'murstein', 'nbt', **brick)
    s.quad((x - 0.42, 0, 0.16), (x + 0.42, 0, 0.16), (x + 0.42, 0.78, 0.16), (x - 0.42, 0.78, 0.16), 'c27')
    s.quad((x - 0.42, 0, 0.62), (x + 0.42, 0, 0.62), (x + 0.42, 0.012, 0.16), (x - 0.42, 0.012, 0.16), 'c27')
    s.box(x - 1.1, 1.12, back, x + 1.1, 1.21, 0.72, 'tre', 'n', grain=True)
    s.box(x - 1.05, 0, 0.62, x + 1.05, 0.06, 1.05, 'murstein', 'nb', **brick)
    for k, (dx, a) in enumerate(((-0.12, 0.15), (0.14, -0.2), (0.0, 0.05))): s.box(x + dx - 0.24, 0.06 + 0.085 * (k // 2), 0.36 - 0.05 + 0.1 * (k % 2), x + dx + 0.24, 0.15 + 0.085 * (k // 2), 0.44 + 0.1 * (k % 2), 'c3', turn=(x + dx, 0.42, a))
    picture(s, False, 0.5, 1, x, 1.82, 0.34, 0.34, 'bilde0', out=0)
    for dx, c in ((-0.85, 9), (0.82, 5)): s.round(x + dx, 0.45, [(0.05, 1.21), (0.09, 1.27), (0.1, 1.34), (0.045, 1.43), (0.06, 1.47)], f'c{c}', 12)
    for f in at['reol']:
        x, w, d, t = f['x'], 0.65, 0.42, 2.1
        for m in (-1, 1): a, b = sorted((x + m * w, x + m * (w - 0.04))); s.box(a, 0, back, b, t, d, 'tre', 'nb', grain=True)
        s.box(x - w - 0.03, t, back, x + w + 0.03, t + 0.07, d + 0.03, 'tre', 'n', grain=True)
        s.quad((x - w, 0, back + 0.02), (x + w, 0, back + 0.02), (x + w, t, back + 0.02), (x - w, t, back + 0.02), 'c3')
        for k in range(5):
            y = 0.06 + k * 0.42
            s.box(x - w + 0.04, y - 0.04, back, x + w - 0.04, y, d - 0.01, 'tre', 'new', grain=True)
            if k == 4: continue
            px, py, pw, ph = PLACES['boker']
            off, wide = [(0, 0.55), (0.42, 0.55), (0.2, 0.55), (0.45, 0.55)][(k + int(x)) % 4]
            row = (k + int(x)) % 2
            u0, u1, v0, v1 = (px + off * pw) / WIDE, (px + min(1, off + wide) * pw - 2) / WIDE, 1 - (py + (row + 1) * 128 - 1) / HIGH, 1 - (py + row * 128 + 2) / HIGH
            z = d - 0.07
            s.face([(x - w + 0.04, y, z), (x + w - 0.04, y, z), (x + w - 0.04, y + 0.36, z), (x - w + 0.04, y + 0.36, z)], 'ting', [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    # Kjøkkenbenken med skuffer, vask og hylle
    f = at['benk'][0]; x0, x1, d, t = f['x'] - 2.6, f['x'] + 2.6, 0.68, 0.8
    s.box(x0, 0.08, back, x1, t - 0.05, d - 0.04, 'c25', 'nb')
    s.box(x0 + 0.02, 0, back, x1 - 0.02, 0.08, d - 0.1, 'c27', 'nbt')
    s.box(x0 - 0.03, t - 0.05, back, x1 + 0.03, t, d, 'tre', 'n', grain=True)
    for i in range(8):
        a, b = x0 + 0.65 * i + 0.03, x0 + 0.65 * (i + 1) - 0.03
        for y0, y1 in (((0.11, 0.52), (0.56, 0.72)) if i % 3 else ((0.11, 0.3), (0.33, 0.52), (0.56, 0.72))):
            s.box(a, y0, d - 0.04, b, y1, d - 0.02, 'c25', 'n'); m = (a + b) / 2
            s.box(m - 0.05, y1 - 0.06, d - 0.02, m + 0.05, y1 - 0.045, d + 0.005, 'c14', 'n')
    s.box(f['x'] - 0.35, t, 0.22, f['x'] + 0.35, t + 0.03, 0.6, 'c26', 'b'); s.quad((f['x'] - 0.31, t + 0.031, 0.56), (f['x'] + 0.31, t + 0.031, 0.56), (f['x'] + 0.31, t + 0.031, 0.26), (f['x'] - 0.31, t + 0.031, 0.26), 'c13')
    s.box(f['x'] - 0.015, t + 0.03, 0.2, f['x'] + 0.015, t + 0.27, 0.23, 'c14'); s.box(f['x'] - 0.015, t + 0.25, 0.2, f['x'] + 0.015, t + 0.27, 0.4, 'c14')
    for i, c in enumerate((5, 18, 9, 4, 6)): r = 0.045 + 0.012 * (i % 3); s.round(x0 + 0.35 + i * 0.16, 0.3 + 0.05 * (i % 2), [(r, t), (r * 1.1, t + 0.1), (r * 0.8, t + 0.16), (0, t + 0.17)], f'c{c}', 10)
    s.box(x1 - 0.8, t, 0.2, x1 - 0.45, t + 0.035, 0.5, 'c21')
    # Øya midt på kjøkkenet, med en skål frukt
    f = at['oy'][0]; x, z = f['x'], f['z']
    s.box(x - 0.88, 0.06, z - 0.33, x + 0.88, 0.75, z + 0.33, 'c0', 'b'); s.box(x - 0.84, 0, z - 0.29, x + 0.84, 0.06, z + 0.29, 'c27', 'bt')
    s.box(x - 0.95, 0.75, z - 0.4, x + 0.95, 0.8, z + 0.4, 'tre', grain=True)
    for k in range(4):
        for zz, m in ((z + 0.33, 1), (z - 0.33, -1)): a = x - 0.84 + k * 0.43; s.box(a, 0.12, min(zz, zz + m * 0.015), a + 0.39, 0.7, max(zz, zz + m * 0.015), 'c25')
    s.round(x + 0.3, z, [(0.07, 0.8), (0.17, 0.86), (0.2, 0.91)], 'c10', 16); s.round(x + 0.3, z, [(0.19, 0.905), (0, 0.87)], 'c10', 16)
    for k, c in enumerate((4, 24, 7, 24, 4)): a = k * 1.26; ball(s, x + 0.3 + 0.1 * math.cos(a), 0.925, z + 0.1 * math.sin(a), 0.055, f'c{c}')
    # Senga
    f = at['seng'][0]; x = f['x']
    s.box(x - 0.86, 0, back, x + 0.86, 1.02, 0.2, 'tre', 'nb', grain=True); s.box(x - 0.92, 1.02, back, x + 0.92, 1.09, 0.23, 'tre', 'n', grain=True)
    s.box(x - 0.82, 0.12, 0.2, x + 0.82, 0.32, 2.42, 'tre', 'nb', grain=True); s.box(x - 0.86, 0, 2.38, x + 0.86, 0.55, 2.47, 'tre', 'b', grain=True)
    s.box(x - 0.78, 0.32, 0.2, x + 0.78, 0.46, 2.38, 'c0', 'nb')
    pillow(s, x - 0.38, 0.5, 0.42, 0.32, 0.2, 0.09, 'c26'); pillow(s, x + 0.38, 0.5, 0.42, 0.32, 0.2, 0.09, 'c26'); pillow(s, x, 0.55, 0.62, 0.22, 0.14, 0.08, 'c6')
    quilt(s, x, 0.8, 2.37)
    # Teltet på lekerommet: et indianertelt av stoff over stenger, med åpning mot rommet
    f = at['telt'][0]; x, z = f['x'], f['z']; many, r = 6, 0.84
    for k in range(many):
        a0, a1 = (k + 0.5) / many * math.tau - 0.55, (k + 1.5) / many * math.tau - 0.55
        p = lambda a, q, y: (x + q * math.cos(a), y, z + q * math.sin(a))
        if k == many - 1:  # åpningen
            for a, b in ((a0, a0 + 0.24), (a1 - 0.24, a1)): s.quad(p(b, r, 0), p(a, r, 0), p(a, 0.12, 1.55), p(b, 0.12, 1.55), 'c5')
        else:
            for j in range(4):
                y0, y1 = 1.55 * j / 4, 1.55 * (j + 1) / 4; q = lambda y: r + (0.12 - r) * y / 1.55
                s.quad(p(a1, q(y0), y0), p(a0, q(y0), y0), p(a0, q(y1), y1), p(a1, q(y1), y1), f'c{(18, 5)[(j + k) % 2]}'); s.quad(p(a0, q(y0) - 0.01, y0), p(a1, q(y0) - 0.01, y0), p(a1, q(y1) - 0.01, y1), p(a0, q(y1) - 0.01, y1), 'c18')
        a = a0
        b, c = p(a, r, 0), p(a + math.pi, 0.2, 1.95)
        for e in ((0.018, 0), (0, 0.018), (-0.018, 0), (0, -0.018)):
            g = (-e[1], e[0])
            s.quad((b[0] + e[0], 0, b[2] + e[1]), (b[0] + g[0], 0, b[2] + g[1]), (c[0] + g[0], c[1], c[2] + g[1]), (c[0] + e[0], c[1], c[2] + e[1]), 'c21')
    # Store klosser i en stabel
    f = at['klosser'][0]; x, z, turn = f['x'], f['z'], f['turn']
    for dx, dz, y, w, c, a in ((-0.24, 0, 0, 0.42, 4, 0.0), (0.24, 0.05, 0, 0.4, 9, 0.25), (0, 0, 0.42, 0.4, 6, 0.6)):
        cx, cz = x + dx * math.cos(turn), z - dx * math.sin(turn) + dz
        s.box(cx - w / 2, y, cz - w / 2, cx + w / 2, y + w, cz + w / 2, f'c{c}', 'b', turn=(cx, cz, turn + a))
        q = w / 2 + 0.004
        for m in (-1, 1): s.box(cx - w * 0.34, y + w * 0.16, cz + m * q - 0.004, cx + w * 0.34, y + w * 0.84, cz + m * q + 0.004, 'c18', turn=(cx, cz, turn + a)); s.box(cx + m * q - 0.004, y + w * 0.16, cz - w * 0.34, cx + m * q + 0.004, y + w * 0.84, cz + w * 0.34, 'c18', turn=(cx, cz, turn + a))
    # Spisebordet
    f = at['spisebord'][0]; x, z = f['x'], f['z']; t = 0.64
    s.box(x - 1.35, t - 0.05, z - 0.57, x + 1.35, t, z + 0.57, 'tre', grain=True); s.box(x - 1.2, t - 0.13, z - 0.45, x + 1.2, t - 0.05, z + 0.45, 'tre', 'tb', grain=True)
    for mx in (-1.12, 1.12):
        for mz in (-0.4, 0.4): s.round(x + mx, z + mz, [(0.035, 0), (0.05, 0.08), (0.035, 0.14), (0.06, 0.34), (0.045, 0.5), (0.06, 0.52)], 'tre', 10)
    s.box(x - 0.55, t, z - 0.578, x + 0.55, t + 0.006, z + 0.578, 'c18'); s.box(x - 0.45, t + 0.006, z - 0.578, x + 0.45, t + 0.008, z + 0.578, 'c4')
    for m in (-1, 1):
        s.round(x + m * 0.3, z, [(0.07, t), (0.02, t + 0.03), (0.018, t + 0.12), (0.035, t + 0.15)], 'c14', 12); s.round(x + m * 0.3, z, [(0.016, t + 0.14), (0.016, t + 0.3), (0, t + 0.3)], 'c0', 8)
        for k in (-1, 1):
            s.round(x + m * 0.95, z + k * 0.36, [(0.06, t), (0.12, t + 0.015), (0.125, t + 0.02), (0.07, t + 0.012), (0, t + 0.012)], 'c0', 18)
            s.round(x + m * 0.7, z + k * 0.32, [(0.025, t), (0.035, t + 0.09)], 'c9', 10)
    # Arbeidsbenken med verktøytavla
    f = at['arbeidsbenk'][0]; z, x1, d, t = f['z'], 26 - WALL, 0.66, 0.78
    s.box(x1 - d, t - 0.07, z - 1.5, x1, t, z + 1.5, 'tre', 'e', grain=True)
    for zz in (-1.42, -0.05, 1.32): s.box(x1 - d + 0.04, 0, z + zz, x1 - d + 0.14, t - 0.07, z + zz + 0.1, 'tre', 'bt'); s.box(x1 - 0.12, 0, z + zz, x1, t - 0.07, z + zz + 0.1, 'tre', 'bte')
    s.box(x1 - d + 0.06, 0.2, z - 1.4, x1, 0.24, z + 1.4, 'tre', 'e', grain=True)
    for k, (zz, w, h, c) in enumerate(((-1.05, 0.4, 0.26, 21), (-0.55, 0.32, 0.2, 25), (0.4, 0.5, 0.3, 4), (1.0, 0.34, 0.22, 24))): s.box(x1 - 0.5, 0.24, z + zz - w / 2, x1 - 0.12, 0.24 + h, z + zz + w / 2, f'c{c}', 'b')
    s.quad((x1 - 0.03, 0.98, z - 0.5), (x1 - 0.03, 0.98, z + 0.5), (x1 - 0.03, 1.5, z + 0.5), (x1 - 0.03, 1.5, z - 0.5), 'verktoy')
    for k, c in enumerate((4, 6, 9, 7, 11)): s.round(x1 - 0.32 + 0.07 * (k % 2), z - 1.2 + k * 0.17, [(0.055, t), (0.055, t + 0.11), (0.05, t + 0.11), (0, t + 0.1)], f'c{c}', 12)
    s.box(x1 - 0.42, t, z + 0.7, x1 - 0.1, t + 0.18, z + 1.2, 'c13')
    # Staffeliet med et maleri av en stol
    f = at['staffeli'][0]; x, z, a = f['x'], f['z'], f['turn'] + math.pi
    turn = (x, z, a)
    for m in (-1, 1): s.box(x + m * 0.27 - 0.02, 0, z + 0.05, x + m * 0.27 + 0.02, 1.35, z + 0.09, 'c21', turn=turn)
    s.box(x - 0.02, 0, z - 0.3, x + 0.02, 1.3, z - 0.26, 'c21', turn=turn); s.box(x - 0.38, 0.48, z + 0.05, x + 0.38, 0.52, z + 0.17, 'c21', turn=turn)
    s.box(x - 0.36, 0.52, z + 0.09, x + 0.36, 1.24, z + 0.115, 'c0', turn=turn, faces={'s': 'bilde4'})

def ball(s, x, y, z, r, look, many=10):
    s.round(x, z, [(r * math.sin(i / 6 * math.pi), y - r * math.cos(i / 6 * math.pi)) for i in range(7)], look, many)

def pillow(s, x, y, z, a, b, h, look):
    n = 6
    p = lambda i, j, m: (x + a * (2 * i / n - 1), y + m * h * ((1 - (2 * i / n - 1) ** 4) * (1 - (2 * j / n - 1) ** 4)) ** 0.5, z + b * (2 * j / n - 1))
    for i in range(n):
        for j in range(n): s.quad(p(i, j + 1, 1), p(i + 1, j + 1, 1), p(i + 1, j, 1), p(i, j, 1), look)

def quilt(s, x, z0, z1):
    """Sengeteppet: over madrassen og ned langs sidene."""
    px, py, pw, ph = PLACES['seng']
    line = [(-0.83, 0.2), (-0.82, 0.44), (-0.72, 0.5), (-0.36, 0.52), (0, 0.515), (0.36, 0.52), (0.72, 0.5), (0.82, 0.44), (0.83, 0.2)]
    n = 6
    for i in range(len(line) - 1):
        for j in range(n):
            (a, ya), (b, yb) = line[i], line[i + 1]
            za, zb = z0 + (z1 - z0) * j / n, z0 + (z1 - z0) * (j + 1) / n
            u = lambda k: (px + 2 + (pw - 4) * k / (len(line) - 1)) / WIDE
            v = lambda k: 1 - (py + 2 + (ph - 4) * k / n) / HIGH
            s.face([(x + a, ya, zb), (x + b, yb, zb), (x + b, yb, za), (x + a, ya, za)], 'ting', [(u(i), v(j + 1)), (u(i + 1), v(j + 1)), (u(i + 1), v(j)), (u(i), v(j))])

def picture(s, vertical, face, into, u, y, w, h, name, out=0.0, rim='c14'):
    """Et bilde i ramme på en vegg. face er der veggen er."""
    def bar(u0, y0, u1, y1, o0, o1, look, faces={}):
        d0, d1 = sorted((face + into * o0, face + into * o1))
        s.box(*((d0, y0, u0, d1, y1, u1) if vertical else (u0, y0, d0, u1, y1, d1)), look, faces=faces)
    front = ('e' if into > 0 else 'w') if vertical else ('s' if into > 0 else 'n')
    e = 0.045
    bar(u - w, y - h, u + w, y + h, 0, 0.02, rim, {front: name})
    for u0, y0, u1, y1 in ((u - w - e, y - h - e, u + w + e, y - h), (u - w - e, y + h, u + w + e, y + h + e), (u - w - e, y - h, u - w, y + h), (u + w, y - h, u + w + e, y + h)): bar(u0, y0, u1, y1, 0, 0.045, rim)

def soft(s):
    """Tepper, bilder på veggene, planter og lampene."""
    def rug(name, x, z, w, d, turn=0):
        q = [(x - w / 2, 0.014, z + d / 2), (x + w / 2, 0.014, z + d / 2), (x + w / 2, 0.014, z - d / 2), (x - w / 2, 0.014, z - d / 2)]
        if turn: q = [(x - w / 2, 0.014, z - d / 2), (x - w / 2, 0.014, z + d / 2), (x + w / 2, 0.014, z + d / 2), (x + w / 2, 0.014, z - d / 2)]
        s.quad(*q, name)
    rug('teppe0', 4.9, 4.4, 3.8, 3.4); rug('teppe2', 21.9, 4.6, 3.2, 2.8); rug('teppe1', 4.2, 14.6, 3, 3); rug('teppe0', 13, 13.7, 4.4, 3)
    for x in (5.2, 12.9, 20.6): rug('loper', x, 9, 7.2, 1.15, 0)
    rug('loper', 13, 19.7, 1.6, 1.1)
    w = WALL
    for args in ((True, 10 - w, -1, 5, 1.62, 0.24, 0.24, 'bilde2'), (False, 8 - w, -1, 7, 1.62, 0.26, 0.26, 'bilde1'), (True, 18 + w, 1, 5, 1.6, 0.24, 0.24, 'bilde3'), (False, 8 - w, -1, 23.3, 1.6, 0.22, 0.22, 'bilde7'),
                 (False, 10 + w, 1, 5.2, 1.6, 0.26, 0.26, 'bilde6'), (False, 10 + w, 1, 19.4, 1.6, 0.24, 0.24, 'bilde2'), (False, 10 - w, -1, 6.4, 1.6, 0.24, 0.24, 'bilde5'), (False, 10 - w, -1, 19.8, 1.6, 0.26, 0.26, 'bilde4'), (False, 8 + w, 1, 17.2, 1.6, 0.24, 0.24, 'bilde6'), (False, 8 + w, 1, 8, 1.6, 0.24, 0.24, 'bilde3'),
                 (True, 8 + w, 1, 12.6, 1.66, 0.28, 0.28, 'bilde0'), (True, 18 - w, -1, 15.6, 1.66, 0.28, 0.28, 'bilde1'), (True, 8 - w, -1, 12, 1.55, 0.24, 0.24, 'bilde5'), (True, 18 + w, 1, 16.4, 1.6, 0.26, 0.26, 'bilde2')): picture(s, *args)
    for x, z, h, c in ((9.45, 0.55, 1.2, 9), (0.5, 7.5, 1.1, 5), (25.5, 7.5, 1.3, 10), (8.55, 17.5, 1.1, 14), (17.5, 10.5, 1.25, 9), (18.5, 17.5, 0.95, 4), (10.45, 19.5, 1.05, 5)): plant(s, x, z, h, c)
    for x, z in plan['lamps']:
        s.box(x - 0.006, 2.18, z - 0.006, x + 0.006, TALL, z + 0.006, 'c27', 'tb'); s.round(x, z, [(0.06, TALL), (0.06, TALL - 0.03), (0, TALL - 0.031)][::-1], 'c14', 12)
        s.round(x, z, [(0.27, 1.98), (0.1, 2.18), (0.02, 2.2)], 'c25', 18); s.round(x, z, [(0.095, 2.175), (0.262, 1.98)][::-1][::-1], 'c28', 18)

def plant(s, x, z, h, c):
    s.round(x, z, [(0.12, 0), (0.18, 0.26), (0.2, 0.27), (0.2, 0.31), (0.17, 0.31), (0.16, 0.27), (0, 0.27)], f'c{c}', 14)
    for k in range(13):
        a, lift, long = k * 2.4, 0.35 + 0.65 * ((k * 5) % 13) / 13, h * (0.55 + 0.25 * ((k * 7) % 5) / 5)
        out = (math.cos(a), math.sin(a)); wide = 0.05 + 0.025 * (k % 3)
        last = None
        for i in range(6):
            t = i / 5
            r, y = long * (0.62 * t * (1.15 - 0.55 * lift)), 0.27 + long * (lift * 1.15 * t - 0.75 * (1 - 0.5 * lift) * t * t * 0.7)
            w = wide * math.sin(math.pi * min(1, 0.12 + 0.88 * t)) + 0.004
            now = ((x + out[0] * r - out[1] * w, y, z + out[1] * r + out[0] * w), (x + out[0] * r + out[1] * w, y, z + out[1] * r - out[0] * w))
            if last:
                look = f'c{(20, 7, 8)[k % 3]}'
                s.quad(last[0], last[1], now[1], now[0], look); s.quad(last[1], last[0], now[0], now[1], look)
            last = now


# --- Lyset ---

def looks():
    def plain(name, colour, picture=None):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = 1, 0
        b.inputs['Base Color'].default_value = (*colour, 1)
        if picture:
            n = m.node_tree.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(picture)
            m.node_tree.links.new(n.outputs[0], b.inputs['Base Color'])
        return m
    mean = lambda f: (np.asarray(Image.open(f).convert('RGB').resize((1, 1), Image.BOX))[0, 0] / 255.0) ** 2.2
    out = {}
    for name in ('stue', 'kjokken', 'soverom', 'lekerom', 'spisestue', 'verksted', 'gang', 'fliser', 'parkett', 'tre', 'murstein'):
        out[name] = plain(name, mean(os.path.join(OUT, f'bilder/tinghus-{name}.webp')))
    out['ting'] = plain('ting', (0.4, 0.4, 0.4), os.path.join(OUT, 'bilder/tinghus-ting.webp'))
    return out

def bake(o, image, kind):
    began = time.time()
    if kind == 'AO': bpy.ops.object.bake(type='AO')
    else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    a = np.empty(PX * PX * 4, 'f')
    image.pixels.foreach_get(a)
    a = a.reshape(PX, PX, 4)[::-1, :, :3].copy()
    print(f'{kind}: {time.time() - began:.0f} s, midten {np.median(a[a.sum(2) > 0]):.3f}', flush=True)
    return a

def calm(a):
    """Fjerner korn med Open Image Denoise, som følger med Blender."""
    a = np.minimum(a, 2 * np.dstack([cv2.medianBlur(a[..., i].astype('f').copy(), 5) for i in range(3)]) + 0.002) # enkeltpunkter som lyser alt for sterkt
    # De tomme feltene mellom flatene fylles først med fargen ved siden av, så det svarte ikke smitter inn.
    a = a.astype('f', order='C').copy()
    for _ in range(6):
        empty = a.sum(2) <= 0
        a[empty] = cv2.dilate(a, np.ones((3, 3), 'uint8'))[empty]
    lib = ctypes.CDLL(next(f for p in sys.path for f in glob.glob(os.path.join(p, 'bpy/lib/libOpenImageDenoise.so.*'))))
    for name in ('oidnNewDevice', 'oidnNewFilter'): getattr(lib, name).restype = ctypes.c_void_p
    device = ctypes.c_void_p(lib.oidnNewDevice(ctypes.c_int(0)))
    lib.oidnCommitDevice(device)
    work = ctypes.c_void_p(lib.oidnNewFilter(device, b'RT'))
    out = np.zeros_like(a)
    size = [ctypes.c_size_t(v) for v in (PX, PX, 0, 0, 0)]
    for name, image in ((b'color', a), (b'output', out)): lib.oidnSetSharedFilterImage(work, name, image.ctypes.data_as(ctypes.c_void_p), ctypes.c_int(3), *size)
    lib.oidnSetFilterBool(work, b'hdr', ctypes.c_bool(True))
    lib.oidnCommitFilter(work); lib.oidnExecuteFilter(work)
    said = ctypes.c_char_p()
    if lib.oidnGetDeviceError(device, ctypes.byref(said)): raise RuntimeError(said.value)
    lib.oidnReleaseFilter(work); lib.oidnReleaseDevice(device)
    return np.maximum(out, 0)

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device, sc.cycles.samples = 'CPU', SAMPLES
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.sample_clamp_indirect = 6, 5, 1
    sc.render.bake.margin = 3
    sc.world = bpy.data.worlds.new('himmel')
    sc.world.use_nodes = True
    sky = sc.world.node_tree.nodes['Background']
    sc.world.light_settings.distance = 0.9
    s = Shape()
    shell(s); fixed(s); soft(s)
    o = s.object('hus', looks())
    print(sum(len(p.vertices) - 2 for p in o.data.polygons), 'trekanter', flush=True)
    # Et lokk utenfor, så det ikke kommer lys inn langs kantene av veggene.
    lid = Shape()
    lid.box(-3, TALL + 0.02, -3, W * 2 + 3, TALL + 0.1, H * 2 + 3, 'c13')
    lid.box(-3, -0.1, -3, W * 2 + 3, -0.02, H * 2 + 3, 'c13')
    for kind, x, y in [('v', x, y) for x in range(W + 1) for y in range(H)] + [('h', x, y) for x in range(W) for y in range(H + 1)]:
        a, b = (room(x - 1, y), room(x, y)) if kind == 'v' else (room(x, y - 1), room(x, y))
        if bool(a) == bool(b): continue
        for u0, u1, y0, y1 in ((0, 2, 0, TALL),) if (kind, x, y) not in glass else ((0, 1 - HALF, 0, TALL), (1 + HALF, 2, 0, TALL), (1 - HALF, 1 + HALF, 0, SILL), (1 - HALF, 1 + HALF, HEAD, TALL)):
            lid.box(*((x * 2 - 0.03, y0, y * 2 + u0, x * 2 + 0.03, y1, y * 2 + u1) if kind == 'v' else (x * 2 + u0, y0, y * 2 - 0.03, x * 2 + u1, y1, y * 2 + 0.03)), 'c13')
    lid.object('lokk', {'ting': bpy.data.materials.new('lokk')})
    # Lavt ettermiddagslys fra sørvest, himmelen, lampene, og ilden i peisen i en egen gruppe.
    def light(kind, energy, colour, at, group, **more):
        d = bpy.data.lights.new('lys', kind); d.energy, d.color = energy, colour
        for k, v in more.items(): setattr(d, k, v)
        l = bpy.data.objects.new('lys', d); l.location = (at[0], -at[2], at[1]); sc.collection.objects.link(l)
        lights.append((group, l)); return l
    lights = []
    sun = light('SUN', 17, (1, 0.68, 0.38), (0, 9, 0), 0, angle=0.02)
    way = Vector((0.80, 0.62, -0.50))  # dit lyset går, i Blenders retninger
    sun.rotation_euler = way.to_track_quat('-Z', 'Y').to_euler()
    for x, z in plan['lamps']: light('POINT', 50, (1, 0.74, 0.44), (x, 2.0, z), 0, shadow_soft_size=0.09)
    x, z = plan['fire']; light('POINT', 62, (1, 0.45, 0.14), (x, 0.36, z + 0.1), 1, shadow_soft_size=0.14)
    # Bildet lyset havner i.
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.data.uv_layers.active = o.data.uv_layers.new(name='lys')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.lightmap_pack(PREF_CONTEXT='ALL_FACES', PREF_PACK_IN_ONE=True, PREF_NEW_UVLAYER=False, PREF_BOX_DIV=48, PREF_MARGIN_DIV=0.12)
    bpy.ops.object.mode_set(mode='OBJECT')
    image = bpy.data.images.new('lys', PX, PX, float_buffer=True, alpha=False)
    image.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        tree = m.node_tree
        n, u = tree.nodes.new('ShaderNodeTexImage'), tree.nodes.new('ShaderNodeUVMap')
        for t in [t for t in tree.nodes if t.type == 'TEX_IMAGE' and t != n]:
            v = tree.nodes.new('ShaderNodeUVMap'); v.uv_map = 'bilde'; tree.links.new(v.outputs[0], t.inputs[0])
        n.image, u.uv_map = image, 'lys'
        tree.links.new(u.outputs[0], n.inputs[0]); tree.nodes.active = n
    baked = {}
    for g in (0, 1):
        sky.inputs[0].default_value, sky.inputs[1].default_value = (0.62, 0.72, 1, 1), 5.5 if g == 0 else 0
        for of, l in lights: l.hide_render = of != g
        baked[g] = calm(bake(o, image, f'gruppe {g}'))
    nooks = calm(bake(o, image, 'AO')).mean(2)
    code = lambda a: (np.clip(a / BRIGHT, 0, 1) ** (1 / CURVE) * 255 + 0.5).astype('uint8')
    Image.fromarray(code(baked[0])).save(os.path.join(OUT, 'bilder/tinghus-lys.webp'), quality=92, method=6)
    Image.fromarray(np.dstack([code(baked[1].max(2)), np.zeros((PX, PX), 'uint8'), (np.clip(nooks, 0, 1) * 255 + 0.5).astype('uint8')])).save(os.path.join(OUT, 'bilder/tinghus-blink.webp'), quality=90, method=6)
    for m in o.data.materials:
        for n in [n for n in m.node_tree.nodes if n.type in ('TEX_IMAGE', 'UVMAP')]: m.node_tree.nodes.remove(n)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'modeller/tinghus.glb'), use_selection=True, export_normals=False, export_yup=True, export_image_format='NONE')

if __name__ == '__main__': main()
