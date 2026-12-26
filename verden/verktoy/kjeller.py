"""Resten av Martins kart etter de gule gangene: flisrommene med bassengene, betonghallene og kjelegangen i sør.

Kjøres som gulerom.py, og bruker det meste derfra:
    python3 verden/verktoy/kjeller.py [--rask]
Endres gulv, vegger, vann eller lamper i rom/martins-kart.json, må begge kjøres på nytt.

Lager modeller/kjeller.glb, bilder/kjeller-{ting,lys,blink,ting-lys,ting-blink}.webp og rom/kjeller.json.
Tingene er fra Poly Haven (CC0). Rørene, søylene, bjelkene og lampene er laget her.
"""
import json, math, os, random, tempfile
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image
import gulerom as G
from gulerom import CELL, EDGES, SIZE, WALL, EDGE, floor, corner, edge, opens, chart, plain

G.NAME, G.PIECE = 'kjeller', 12
FAST = G.FAST
ROOM_PX, THING_PX = (1024, 1024) if FAST else (2048, 2048)
HIGH = 3.6                       # så høyt går veggene. Over der er det svart
TILE, CONCRETE, METAL = 2, 3, 4  # som i bane.js
DEPTH = {0: 0, 1: 0.38, 2: 1.9, 3: 7}
SIZES = {'vegg2': (2, 2), 'gulv2': (2, 2), 'vegg3': (2, 2), 'gulv3': (2, 2), 'vegg4': (2, 2), 'gulv4': (2, 2), 'vegg1': (2.4, 2.7)}
WRONG = {1: 'vegg3', 2: 'vegg1', 3: 'vegg1', 4: 'vegg2'}  # hemmelige vegger, som WRONG i verden.js
TURQUOISE, AMBER, RED, WHITE = (0.1, 0.8, 0.85), (1, 0.5, 0.16), (1, 0.08, 0.04), (0.9, 0.95, 1)
GLOWS = [TURQUOISE, AMBER, RED, WHITE]  # rekkefølgen er den samme i kjeller.js
rng = random.Random(26)

ours = lambda x, y: floor(x, y) in (TILE, CONCRETE, METAL)
depth = lambda x, y: DEPTH[G.read(chart['water'], y * SIZE + x)] if floor(x, y) else 0
cell = lambda x, z: (int(x // CELL), int(z // CELL))
CHAINS = [(10, 50), (49, 34), (38, 15.4), (43.6, 15.4), (49.2, 15.4)]  # som i skjult.js. Der de svinger, er det ingenting i taket
SPOTS = [(t['x'] * CELL + 1, t['y'] * CELL + 1) for t in chart['things'] if t['type'] not in ('lampe', 'oyne', 'lyd', 'take')] + [(13.6, 50), (52.2, 34), (25, 49)]
LAMPS = [(t['x'] * CELL + 1, t['y'] * CELL + 0.75) for t in chart['things'] if t['type'] == 'lampe']
near = lambda x, z, points, far: any(math.hypot(x - a, z - b) < far for a, b in points)


class Shape(G.Shape):
    def quad(self, points, look, out):
        """En flate med fire hjørner som vender mot out. Bildet legges på etter hvor i rommet den er."""
        a, b, c = (np.array(p, float) for p in points[:3])
        if np.dot(np.cross(b - a, c - a), out) < 0: points = points[::-1]
        w, h = SIZES.get(look, (1, 1))
        if abs(out[1]) > 0.7: uv = [(x / w, -z / h) for x, y, z in points]
        else:
            n = math.hypot(out[0], out[2])
            uv = [((x * out[2] - z * out[0]) / n / w, y / h) for x, y, z in points]
        self.face(points, look, uv)

    def upright(self, a, b, h0, h1, look, out, step=2.0):
        """En loddrett flate fra a til b, delt i biter på høyst step meter."""
        many = max(1, round(math.dist(a, b) / step))
        rows = [h0] + [h for h in (-5, -3, -1.9, 0, 1.9) if h0 + 0.1 < h < h1 - 0.1] + [h1]
        at = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        for i in range(many):
            p, q = at(i / many), at((i + 1) / many)
            for low, high in zip(rows, rows[1:]): self.quad([(p[0], low, p[1]), (q[0], low, q[1]), (q[0], high, q[1]), (p[0], high, p[1])], look, (out[0], 0, out[1]))

    def block(self, x0, x1, y0, y1, z0, z1, look, under=True, over=True):
        self.upright((x0, z0), (x1, z0), y0, y1, look, (0, -1)); self.upright((x0, z1), (x1, z1), y0, y1, look, (0, 1))
        self.upright((x0, z0), (x0, z1), y0, y1, look, (-1, 0)); self.upright((x1, z0), (x1, z1), y0, y1, look, (1, 0))
        flat = lambda y, up: self.quad([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], look, (0, up, 0))
        if under: flat(y0, -1)
        if over: flat(y1, 1)


COLUMNS = [(34, 42), (44, 42), (50, 44), (42, 48), (34, 48), (56, 48), (56, 54), (40, 36), (32, 38), (44, 32),
           (38, 12), (44, 10), (50, 12), (38, 18), (46, 18), (56, 12), (56, 18), (50, 6), (14, 48), (14, 52), (6, 48), (6, 54), (18, 48)]

def build_rooms(looks):
    room, others = Shape(), Shape()
    runs = []  # hver rette vegg vi ser: start, retning, lengde, ut fra veggen, slags gulv
    def seen(start, way, long, out, x, y):
        last = runs[-1] if runs else None
        if last and last[1] == way and last[3] == out and last[4] == floor(x, y) and depth(x, y) == last[5] and math.dist((last[0][0] + way[0] * last[2], last[0][1] + way[1] * last[2]), start) < 0.05: last[2] += long
        else: runs.append([start, way, long, out, floor(x, y), depth(x, y)])
    for vertical in (True, False):
        for line in range(EDGES):
            for along in range(EDGES):
                x, y = (line, along) if vertical else (along, line)
                kind = edge(vertical, x, y)
                if not kind: continue
                way = (0, 1) if vertical else (1, 0)
                a = (x * CELL, y * CELL)
                free = lambda step: not edge(vertical, x, y + step) if vertical else not edge(vertical, x + step, y)
                more = (WALL if free(-1) and kind != 3 else 0, WALL if free(1) and kind != 3 else 0)
                for cx, cy, side, sign in ((x, y, 'w' if vertical else 'n', 1), (*((x - 1, y) if vertical else (x, y - 1)), 'e' if vertical else 's', -1)):
                    if not opens(cx, cy, side): continue
                    if not ours(cx, cy):
                        if not G.yellow(cx, cy): others.box(a, way, CELL, -0.02, 0.02, 0, HIGH, 'annet')
                        else: others.box(a, way, CELL, -0.02, 0.02, 0, G.HEIGHT, 'annet')
                        continue
                    out = (sign, 0) if vertical else (0, sign)
                    off = 0.0 if kind == 3 else WALL
                    start = (a[0] + out[0] * off - way[0] * more[0], a[1] + out[1] * off - way[1] * more[0])
                    long = CELL + sum(more)
                    look = WRONG[floor(cx, cy)] if kind == 2 else f'vegg{floor(cx, cy)}'
                    end = (start[0] + way[0] * long, start[1] + way[1] * long)
                    room.upright(start, end, -depth(cx, cy), HIGH, look, out)
                    if kind != 2:
                        seen(start, way, long, out, cx, cy)
                        if floor(cx, cy) == TILE and not depth(cx, cy): room.upright(tuple(s + o * 0.004 for s, o in zip(start, out)), tuple(s + o * 0.004 for s, o in zip(end, out)), 1.2, 1.3, 'stripe', out)
                if kind != 3 and any(ours(*c) for c in ((x, y), (x - 1, y) if vertical else (x, y - 1))):
                    style = next(floor(*c) for c in ((x, y), (x - 1, y) if vertical else (x, y - 1)) if ours(*c))
                    for step, at in ((-1, -WALL), (1, CELL + WALL)):
                        if not free(step): continue
                        p = (a[0] + way[0] * at, a[1] + way[1] * at)
                        s = (abs(way[1]) * WALL, abs(way[0]) * WALL)
                        room.upright((p[0] - s[0], p[1] - s[1]), (p[0] + s[0], p[1] + s[1]), 0, HIGH, f'vegg{style}', (way[0] * step, way[1] * step))
    lights = []
    for y in range(SIZE):
        for x in range(SIZE):
            if not floor(x, y): continue
            mine, cut, low, style = ours(x, y), corner(x, y), -depth(x, y), floor(x, y)
            ps = [(x * CELL + a, y * CELL + b) for a, b in G.INSIDE[cut]]
            if not mine: others.face([(a, 0, b) for a, b in ps], 'annet', [(0, 0)] * len(ps))
            elif low > -6: room.face([(a, low, b) for a, b in ps], f'gulv{style}', [(a / 2, -b / 2) for a, b in ps])
            if cut:
                (ax, az), (bx, bz) = G.ENDS[cut]
                a, b = (x * CELL + ax, y * CELL + az), (x * CELL + bx, y * CELL + bz)
                r = math.sqrt(0.5)
                out = [(r, r), (-r, r), (-r, -r), (r, -r)][cut - 1]
                if mine:
                    room.upright(a, b, low, HIGH, f'vegg{style}', out, 1.5)
                    if style == TILE: room.upright(tuple(s + o * 0.004 for s, o in zip(a, out)), tuple(s + o * 0.004 for s, o in zip(b, out)), 1.2, 1.3, 'stripe', out)
                    seen(a, ((bx - ax) / CELL * r, (bz - az) / CELL * r), CELL * math.sqrt(2), out, x, y)
                else: others.box(a, ((bx - ax) / CELL * r, (bz - az) / CELL * r), CELL * math.sqrt(2), -0.02, 0.02, 0, HIGH, 'annet')
            if not mine or low == 0: continue
            # Kanten ned i bassenget, med en lys list rundt og lamper under vann.
            for i, (dx, dy, side) in enumerate(((-1, 0, 'w'), (1, 0, 'e'), (0, -1, 'n'), (0, 1, 's'))):
                above = -depth(x + dx, y + dy)
                if not opens(x, y, side) or not floor(x + dx, y + dy) or above <= low or edge(dx != 0, x + max(dx, 0), y + max(dy, 0)): continue
                a, b = {'w': ((0, 0), (0, 2)), 'e': ((2, 0), (2, 2)), 'n': ((0, 0), (2, 0)), 's': ((0, 2), (2, 2))}[side]
                a, b = ((x * CELL + p[0], y * CELL + p[1]) for p in (a, b))
                room.upright(a, b, low, above, f'vegg{style}', (-dx, -dy))
                if above == 0:
                    wide = 0.22
                    q = [(a[0], 0.006, a[1]), (b[0], 0.006, b[1]), (b[0] + dx * wide, 0.006, b[1] + dy * wide), (a[0] + dx * wide, 0.006, a[1] + dy * wide)]
                    room.quad(q, 'kant' if style == TILE else 'stripe', (0, 1, 0))
                if style == TILE and (x + 2 * y + i) % (2 if low < -1 else 3) == 0:
                    mx, mz, h = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -0.21 if low > -1 else -0.85
                    half = 0.16 if low > -1 else 0.2
                    tx, tz = abs(dy) * half, abs(dx) * half
                    room.quad([(mx - tx - dx * 0.012, h - half * 0.5, mz - tz - dy * 0.012), (mx + tx - dx * 0.012, h - half * 0.5, mz + tz - dy * 0.012), (mx + tx - dx * 0.012, h + half * 0.5, mz + tz - dy * 0.012), (mx - tx - dx * 0.012, h + half * 0.5, mz - tz - dy * 0.012)], 'glod0', (-dx, 0, -dy))
                    lights.append({'at': (mx - dx * 0.2, h, mz - dy * 0.2), 'glow': 0, 'way': (-dx, 0.1, -dy), 'power': 14 if low > -1 else 34})
    boxes = []
    for x, z in COLUMNS:
        around = [(x // 2 - a, z // 2 - b) for a in (0, 1) for b in (0, 1)]
        assert all(ours(*c) for c in around), (x, z)
        style, low = floor(*around[0]), -max(depth(*c) for c in around)
        half = 0.22 if style == TILE else 0.26
        room.block(x - half, x + half, low, HIGH, z - half, z + half, f'vegg{style}', False, False)
        if style == TILE: room.block(x - half - 0.004, x + half + 0.004, 1.2, 1.3, z - half - 0.004, z + half + 0.004, 'stripe', False, False)
        else: room.block(x - half - 0.03, x + half + 0.03, 0, 0.12, z - half - 0.03, z + half + 0.03, 'gulv3', False)
        boxes.append({'x': x, 'z': z, 'turn': 0, 'wide': half * 2, 'deep': half * 2, 'high': HIGH})
    # Bjelkene i taket. Mellom dem er det åpent og svart.
    for y in range(SIZE):
        for x in range(SIZE):
            if not ours(x, y) or corner(x, y): continue
            style = floor(x, y)
            X, Z = x * CELL, y * CELL
            wide, low = (0.16, 3.02) if style == TILE else (0.24, 2.96)
            clear = lambda px, pz: not any(abs(px - a) < 2.1 and abs(pz - b) < 1.3 for a, b in CHAINS)
            if x % 2 == 0 and ours(x - 1, y) and not corner(x - 1, y) and not edge(True, x, y) and clear(X, Z + 1): room.block(X - wide, X + wide, low, HIGH - 0.1, Z, Z + CELL, f'vegg{style}', True, False)
            if style == TILE and y % 2 == 0 and ours(x, y - 1) and not corner(x, y - 1) and not edge(False, x, y) and clear(X + 1, Z): room.block(X, X + CELL, low + 0.08, HIGH - 0.1, Z - wide, Z + wide, f'vegg{style}', True, False)
    return room, others, runs, lights, boxes


# --- Rør, kabler og lamper. De får plass i det samme bildet som tingene ---
class Tubes(Shape):
    """Alt bildet kommer fra én rute i fellesbildet, så hver flate får et tilfeldig utsnitt av den."""
    def __init__(self, tiles):
        super().__init__()
        self.tiles, self.marks = tiles, []
    def face(self, points, look, uv):
        left, top, wide, W, H = self.tiles[look]
        s, o = 0.22, (rng.random() * 0.7 + 0.04, rng.random() * 0.7 + 0.04)
        spots = [(0, 0), (s, 0), (s, s), (0, s)][:len(points)] if len(points) <= 4 else [(s / 2 + s / 2 * math.cos(i), s / 2 + s / 2 * math.sin(i)) for i in range(len(points))]
        super().face(points, 'ting', [((left + (o[0] + a) * wide) / W, 1 - (top + (o[1] + b) * wide) / H) for a, b in spots])
        mx, mz = np.mean([p[0] for p in points]), np.mean([p[2] for p in points])
        self.marks.append(int(max(0, min(63, mx)) // G.PIECE) * 100 + int(max(0, min(63, mz)) // G.PIECE))
    def tube(self, path, r, look, sides=8, caps=True):
        path = [np.array(p, float) for p in path]
        rings = []
        for i, p in enumerate(path):
            d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            side = np.cross(d, (0, 1, 0)) if abs(d[1]) < 0.95 else np.array((1.0, 0, 0))
            side /= np.linalg.norm(side)
            up = np.cross(side, d)
            rings.append([p + r * (math.cos(k * math.tau / sides) * side + math.sin(k * math.tau / sides) * up) for k in range(sides)])
        for i, (a, b) in enumerate(zip(rings, rings[1:])):
            for k in range(sides):
                q = [tuple(a[k]), tuple(b[k]), tuple(b[(k + 1) % sides]), tuple(a[(k + 1) % sides])]
                out = (a[k] + a[(k + 1) % sides]) / 2 - path[i]
                if np.dot(np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0])), out) < 0: q = q[::-1]
                self.face(q, look, None)
        if caps:
            for ring, d in ((rings[0], path[0] - path[1]), (rings[-1], path[-1] - path[-2])):
                q = [tuple(p) for p in ring]
                if np.dot(np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0])), d) < 0: q = q[::-1]
                self.face(q, look, None)


def bend(path, r):
    """Runder av hjørnene i et rør."""
    out = [np.array(path[0], float)]
    for a, b, c in zip(path, path[1:], path[2:]):
        a, b, c = (np.array(p, float) for p in (a, b, c))
        p, q = b + (a - b) / np.linalg.norm(a - b) * r, b + (c - b) / np.linalg.norm(c - b) * r
        out += [(1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q for t in (0, 0.33, 0.67, 1)]
    return out + [np.array(path[-1], float)]


def fittings(t, room, runs, lights):
    """Rørene langs veggene, nødlysene, ventilasjonen og kablene."""
    for start, way, long, out, style, low in runs:
        at = lambda a, b, h: (start[0] + way[0] * a + out[0] * b, h, start[1] + way[1] * a + out[1] * b)
        if style != TILE and long > 3.5:
            for r, h, look in ((0.095, 2.62, 'rust'), (0.05, 2.4, 'metall'), (0.035, 2.27, 'maling')):
                if rng.random() < 0.16: continue
                a, b = 0.25 + rng.random() * 0.5, long - 0.25 - rng.random() * 0.5
                off = r + 0.07
                down = h > 2.3 and long > 5 and rng.random() < 0.55
                path = [at(a, -0.02, h), at(a, off, h)]
                if down: path += [at(b, off, h), at(b, off, 0)] if low == 0 else [at(b, off, h), at(b, -0.02, h)]
                else: path += [at(b, off, h), at(b, -0.02, h)]
                t.tube(bend(path, r * 1.6), r, look)
                for k in range(1, int(long // 1.5)):  # muffer og fester
                    c = a + (b - a) * k / (long // 1.5)
                    t.tube([at(c - 0.04, off, h), at(c + 0.04, off, h)], r * 1.28, look)
                if down and r > 0.04:  # et ratt på røret som går ned
                    ring = [np.array(at(b, off + r + 0.09, 1.25)) + 0.11 * (math.cos(i * math.tau / 10) * np.array((way[0], 0, way[1])) + math.sin(i * math.tau / 10) * np.array((0, 1, 0))) for i in range(11)]
                    t.tube(ring, 0.014, 'rod', 5, False)
                    t.tube([at(b, off, 1.25), at(b, off + r + 0.1, 1.25)], 0.02, 'metall', 6)
                    for i in (0, 5): t.tube([ring[i], ring[(i + 5) % 10]], 0.01, 'rod', 4, False)
        elif style == TILE and long > 3.5 and low == 0:
            t.tube(bend([at(0.3, -0.02, 2.78), at(0.3, 0.1, 2.78), at(long - 0.3, 0.1, 2.78), at(long - 0.3, -0.02, 2.78)], 0.09), 0.05, 'hvit')
        # Nødlysene: et mørkt hus med en lysende rute.
        if style == TILE or long < 2.5: continue
        many = max(1, round(long / 7))
        for i in range(many):
            c = long * (i + 0.5) / many + 0.35
            x, _, z = at(c, 0.2, 0)
            if near(x, z, [(l['at'][0], l['at'][2]) for l in lights if l['glow']], 5.5): continue
            glow = 2 if style == METAL or rng.random() < 0.3 else 1
            h = 2.02
            p, q = at(c - 0.17, 0, 0), at(c + 0.17, 0, 0)
            for b0, look, w, h0, h1 in ((0.09, 'maling', 0.17, h - 0.09, h + 0.09),):
                corners = [at(c - w, b0, h0), at(c + w, b0, h0), at(c + w, b0, h1), at(c - w, b0, h1)]
                back = [at(c - w, 0, h0), at(c + w, 0, h0), at(c + w, 0, h1), at(c - w, 0, h1)]
                t.quad(corners, look, (out[0], 0, out[1]))
                for k, o in enumerate(((0, -1, 0), (way[0], 0, way[1]), (0, 1, 0), (-way[0], 0, -way[1]))): t.quad([corners[k], corners[(k + 1) % 4], back[(k + 1) % 4], back[k]], look, o)
            room.quad([at(c - 0.13, 0.094, h - 0.055), at(c + 0.13, 0.094, h - 0.055), at(c + 0.13, 0.094, h + 0.055), at(c - 0.13, 0.094, h + 0.055)], f'glod{glow}', (out[0], 0, out[1]))
            t.tube([at(c, 0.02, h + 0.09), at(c, 0.02, HIGH - 0.2)], 0.012, 'maling', 5, False)
            lights.append({'at': at(c, 0.22, h), 'glow': glow, 'way': (out[0], -0.5, out[1]), 'power': 46 if glow == 1 else 34})
    # Ventilasjonskanaler under bjelkene.
    def duct(x0, x1, z0, z1, h=2.56, tall=0.36):
        alongx = x1 - x0 > z1 - z0
        many = round(max(x1 - x0, z1 - z0) / 1.5)
        for i in range(many):
            a, b = i / many, (i + 1) / many
            c = (x0 + (x1 - x0) * a, x0 + (x1 - x0) * b, z0, z1) if alongx else (x0, x1, z0 + (z1 - z0) * a, z0 + (z1 - z0) * b)
            t.block(c[0], c[1], h, h + tall, c[2], c[3], 'blikk')
            e = 0.025
            if alongx: t.block(c[0] - 0.02, c[0] + 0.02, h - e, h + tall + e, c[2] - e, c[3] + e, 'metall')
            else: t.block(c[0] - e, c[1] + e, h - e, h + tall + e, c[2] - 0.02, c[2] + 0.02, 'metall')
            for s in (0.06, 0.94):
                hx, hz = ((c[0] + 0.3, c[2] + (c[3] - c[2]) * s) if alongx else (c[0] + (c[1] - c[0]) * s, c[2] + 0.3))
                if i % 2 == 0: t.tube([(hx, h + tall, hz), (hx, HIGH, hz)], 0.008, 'metall', 4, False)
    duct(35, 62, 12.1, 12.65)
    duct(53.0, 53.55, 14, 24)
    duct(4.5, 21, 46.3, 46.8)
    duct(47, 49.5, 43.0, 43.5, 2.5)
    duct(31, 45.5, 42.8, 43.3, 2.5)
    # Løse kabler mellom søylene.
    for (ax, az), (bx, bz) in (((38, 12), (44, 10)), ((44, 10), (50, 12)), ((50, 12), (56, 12)), ((46, 18), (50, 12)), ((38, 18), (38, 12)), ((14, 48), (18, 48)), ((14, 52), (14, 48)), ((56, 12), (56, 18))):
        for k in range(2):
            deep, h, off = 0.35 + rng.random() * 0.45, 2.9 + rng.random() * 0.15, 0.27 * (1 if k else -1) * 0.4
            t.tube([(ax + (bx - ax) * s + off, h - deep * 4 * s * (1 - s), az + (bz - az) * s + off) for s in np.linspace(0, 1, 11)], 0.013, 'svart', 5, False)
    # Stiger ned i det dype bassenget.
    for x, z, dx, dz in ((46, 37, -1, 0), (43, 40, 0, -1), (36, 35, 1, 0), (57.4, 35.2, -1, 0)):
        for s in (-0.24, 0.24):
            px, pz = x + abs(dz) * s, z + abs(dx) * s
            t.tube(bend([(px - dx * 0.42, 0, pz - dz * 0.42), (px - dx * 0.42, 0.82, pz - dz * 0.42), (px + dx * 0.1, 0.82, pz + dz * 0.1), (px + dx * 0.1, -1.6, pz + dz * 0.1)], 0.16), 0.02, 'krom', 6)
        for h in (-0.25, -0.55, -0.85, -1.15, -1.45): t.tube([(x + dx * 0.1 - abs(dz) * 0.24, h, z + dz * 0.1 - abs(dx) * 0.24), (x + dx * 0.1 + abs(dz) * 0.24, h, z + dz * 0.1 + abs(dx) * 0.24)], 0.018, 'krom', 5, False)


# --- Tingene ---
G.MODELS = {
    'plaststol': ('plastic_monobloc_chair_01', None, 900, 1), 'ring': ('lifebuoy', None, 700, 1), 'and': ('rubber_duck_toy', None, 900, 1), 'benk': ('painted_wooden_bench', None, 630, 1),
    'skilt': ('WetFloorSign_01', None, 228, 1), 'kost': ('plastic_broom', None, 700, 1), 'bøtte': ('wooden_bucket_01', None, 500, 1), 'kasse': ('plastic_crate_02', None, 700, 1),
    'tønne': ('Barrel_01', None, 700, 1), 'tønne2': ('barrel_03', None, 700, 1), 'trekasse': ('wooden_crate_02', None, 700, 1), 'kiste': ('old_military_crate', None, 1000, 1),
    'skap': ('utility_box_01', None, 900, 1), 'sikring': ('power_box_01', None, 1200, 1), 'dekk': ('old_tyre', None, 600, 1), 'tralle': ('hand_truck', None, 1200, 1),
    'verktøy': ('metal_tool_chest', None, 1500, 1), 'stativ': ('worn_metal_rack', None, 1300, 1), 'aggregat': ('portable_generator', None, 2000, 1), 'sement': ('cement_bag', None, 400, 1),
    'gass': ('propane_tank', None, 800, 1), 'kanne': ('metal_jerrycan_green', None, 700, 1), 'stige': ('wooden_ladder', None, 700, 1), 'lyskaster': ('portable_searchlight', None, 1600, 1),
    'kompressor': ('old_military_compressor', None, 2600, 1), 'ovn': ('barrel_stove', None, 1400, 1), 'sperring': ('concrete_road_barrier', None, 900, 1),
}
G.LARGE = ['kompressor', 'aggregat']
PATTERNS = {'rust': (0.62, (1.1, 0.75, 0.55)), 'metall': (0.8, (1, 1, 1)), 'maling': (0.42, (1, 1.05, 1)), 'rod': (1, (1.8, 0.3, 0.22)), 'blikk': (1.25, (1, 1, 1)), 'svart': (0.14, (1, 1, 1)), 'krom': (1.9, (1, 1.02, 1.05)), 'hvit': (1.7, (1, 1, 0.95))}


def scenes(kinds, runs, taken):
    """Små oppsett langs veggene. Hvert av dem er det noen som har satt fra seg."""
    deep = {n: (np.ptp([v.co.y for v in o.data.vertices]), np.ptp([v.co.x for v in o.data.vertices]), np.ptp([v.co.z for v in o.data.vertices])) for n, o in kinds.items()}
    SETS = {
        CONCRETE: [[('stativ', 0), ('trekasse', 1.3), ('kanne', 2.0)], [('tønne', 0), ('tønne2', 0.75), ('dekk', 1.5)], [('verktøy', 0), ('kanne', 0.85)], [('aggregat', 0), ('kanne', 1.0), ('tønne', 1.6)],
                   [('kiste', 0), ('trekasse', 1.2)], [('sement', 0), ('sement', 0.6), ('tralle', 1.4)], [('skap', 0), ('stige', 1.0)], [('sperring', 0)], [('gass', 0), ('gass', 0.55), ('trekasse', 1.3)], [('tønne2', 0), ('trekasse', 0.9), ('dekk', 1.8)]],
        METAL: [[('gass', 0), ('gass', 0.5), ('tønne', 1.1)], [('ovn', 0), ('kanne', 1.0)], [('kompressor', 0)], [('verktøy', 0), ('tønne2', 1.0)], [('skap', 0), ('dekk', 0.9)]],
        TILE: [[('plaststol', 0), ('plaststol', 0.85)], [('benk', 0)], [('kasse', 0), ('kost', 0.6)], [('plaststol', 0), ('bøtte', 0.7)], [('skilt', 0)], [('stativ', 0), ('kasse', 1.2)], [('benk', 0), ('bøtte', 1.3)]],
    }
    turned = {CONCRETE: 0, METAL: 0, TILE: 0}
    out = []
    for start, way, long, wall, style, low in runs:
        if low or long < 1.9: continue
        a = 0.6 + rng.random() * 0.8
        while a < long - 0.5:
            options = SETS[style]
            group = options[turned[style] % len(options)]
            wide = group[-1][1] + 0.5
            spots = []
            for name, by in group:
                d, w, _ = deep[name]
                b = d / 2 + 0.05
                x, z = start[0] + way[0] * (a + by + w / 2 * 0) + wall[0] * b, start[1] + way[1] * (a + by) + wall[1] * b
                spots.append((name, x, z))
            good = a + group[-1][1] < long - 0.35 and all(ours(*cell(x, z)) and not depth(*cell(x, z)) and not near(x, z, SPOTS, 1.25) and not near(x, z, taken, 1.0) and not near(x, z, [(31, 17)], 4) for _, x, z in spots)
            if good and rng.random() < (0.7 if style != TILE else 0.55):
                turned[style] += 1
                facing = math.degrees(math.atan2(wall[0], wall[1]))
                for name, x, z in spots: out.append((name, x, z, facing + (rng.uniform(-9, 9) if deep[name][1] < 0.9 else 0)))
                a += wide + 1.2 + rng.random() * 2.5
            else: a += 1.1
    # Skap og ringer på veggen.
    wall_things = []
    for k, (start, way, long, wall, style, low) in enumerate(runs):
        if long < 3.5 or low: continue
        name, h = ('ring', 1.35) if style == TILE else ('sikring', 1.1)
        c = long * (0.3 if k % 2 else 0.7)
        x, z = start[0] + way[0] * c + wall[0] * (deep[name][0] / 2 + 0.01), start[1] + way[1] * c + wall[1] * (deep[name][0] / 2 + 0.01)
        if near(x, z, [(o[1], o[2]) for o in out if deep[o[0]][2] > 0.95], 0.9): continue
        wall_things.append((name, x, z, math.degrees(math.atan2(wall[0], wall[1])), h))
    return out + wall_things + LOOSE


# Fritt på gulvet og i vannet: navn, x, z, retning, høyde, veltet framover, veltet sidelengs.
LOOSE = [
    ('and', 33.2, 47.1, 40, -0.13), ('and', 33.5, 47.5, 160, -0.13), ('and', 54.6, 46.2, -70, -0.13), ('and', 38.9, 33.3, 20, -0.13), ('and', 53.6, 33.4, 200, -0.13),
    ('plaststol', 36.2, 49.6, 30, -0.38), ('plaststol', 53.4, 51.5, 200, -0.38), ('plaststol', 48.6, 47.2, 100, 0, 0, 90), ('ring', 30.8, 35.1, 10, -0.36, 90), ('kasse', 28.6, 34.6, 35, -0.38),
    ('skilt', 45.8, 43.9, 60), ('kost', 38.2, 53.2, 20, 0, 0, 90), ('bøtte', 37.7, 52.8, 0),
    ('lyskaster', 41.6, 12.6, -40), ('lyskaster', 55.0, 20.2, 150), ('lyskaster', 12.9, 45.4, 200),
    ('dekk', 47.3, 8.3, 0, 0, 90), ('dekk', 47.3, 8.4, 40, 0.2, 90), ('tønne', 45.4, 20.7, 30, 0, 0, 90), ('trekasse', 57.7, 9.2, 20), ('trekasse', 42.2, 21.2, 12), ('sement', 16.2, 49.6, 60), ('sement', 16.4, 50.1, 80),
    ('sperring', 13.2, 50.2, 90), ('sperring', 9.8, 46.9, 4), ('tønne2', 6.9, 46.6, 0), ('trekasse', 16.7, 46.0, 25), ('kanne', 16.1, 46.4, 70),
]
FLOODS = [((41.6, 12.6), (38.5, 8.6)), ((55.0, 20.2), (58.6, 23.6)), ((12.9, 45.4), (10.0, 50.5))]  # hvor lyskasterne står, og hva de peker på


def furnish(room, runs, lights):
    W, H, small = 3584, 2560, 512
    # gulerom.furnish henter modellene og setter dem ut. Vi gir den plass til rørene, og lista over hva som står hvor.
    spare = {}
    load = G.load
    names = list(PATTERNS)
    def paint(atlas):
        base = Image.open(os.path.join(G.OUT, 'bilder/metall-vegg.webp')).convert('RGB').resize((small, small), Image.LANCZOS)
        a = np.asarray(base).astype('f') / 255
        a /= a.mean()
        for i, name in enumerate(names):
            level, tint = PATTERNS[name]
            worn = a if name in ('rust', 'rod') else 0.25 * a + 0.75 * (0.7 + 0.3 * a.mean(2, keepdims=True))  # bare det rustne har rustfarge
            tile = np.clip(worn ** 1.3 * 0.36 * level * np.array(tint), 0, 1)
            part = Image.fromarray((tile * 255).astype('uint8')).resize((small // 2, small // 2), Image.LANCZOS)
            atlas.paste(part, spare[name][:2])
    free = [(x, y) for y in range(0, H, small) for x in range(0, W, small)]
    atlas = Image.new('RGB', (W, H))
    kinds = {}
    for i, name in enumerate(names):
        cx, cy = free[-1 - i // 4]
        spare[name] = (cx + (i % 2) * small // 2, cy + (i // 2 % 2) * small // 2, small // 2, W, H)
    free = free[:-2]
    for name in G.LARGE + [n for n in G.MODELS if n not in G.LARGE]:
        wide = small * (2 if name in G.LARGE else 1)
        x, y = next((x, y) for x, y in free if all((x + a, y + b) in free for a in range(0, wide, small) for b in range(0, wide, small)))
        for a in range(0, wide, small):
            for b in range(0, wide, small): free.remove((x + a, y + b))
        kinds[name], image = load(name, (x, y, wide, W, H))
        atlas.paste(image, (x, y))
    paint(atlas)
    atlas.save(os.path.join(G.OUT, 'bilder/kjeller-ting.webp'), quality=84, method=6)
    placed, boxes = [], []
    colour = plain('ting', (0.3, 0.29, 0.27))
    for item in scenes(kinds, runs, COLUMNS):
        name, x, z, turn, high, tilt, roll = (*item, 0, 0, 0)[:7]
        o = kinds[name].copy()
        o.data = kinds[name].data.copy()
        bpy.context.scene.collection.objects.link(o)
        o.data.transform(Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Y'))
        p = np.array([v.co for v in o.data.vertices])
        o.data.transform(Matrix.Translation((x, -z, high - p[:, 2].min())) @ Matrix.Rotation(math.radians(turn), 4, 'Z'))
        mark = o.data.attributes.new('bit', 'INT', 'FACE')
        mark.data.foreach_set('value', [int(x // G.PIECE) * 100 + int(z // G.PIECE)] * len(o.data.polygons))
        placed.append(o)
        if high or np.ptp(p[:, 2]) < 0.16: continue
        a, mid = math.radians(turn), (p.min(0) + p.max(0)) / 2
        cx, cy = mid[0] * math.cos(a) - mid[1] * math.sin(a), mid[0] * math.sin(a) + mid[1] * math.cos(a)
        wide, long_, tall = np.ptp(p, axis=0)
        boxes.append({'x': round(float(x + cx), 3), 'z': round(float(z - cy), 3), 'turn': round(a, 4), 'wide': round(float(wide), 3), 'deep': round(float(long_), 3), 'high': round(float(tall), 3)})
    for o in kinds.values(): bpy.data.objects.remove(o)
    tubes = Tubes(spare)
    fittings(tubes, room, runs, lights)
    t = tubes.object('ror', {'ting': colour})
    t.data.uv_layers[0].name = 'bilde'
    t.data.attributes.new('bit', 'INT', 'FACE').data.foreach_set('value', tubes.marks)
    placed.append(t)
    bpy.ops.object.select_all(action='DESELECT')
    for o in placed: o.select_set(True)
    bpy.context.view_layer.objects.active = placed[0]
    bpy.ops.object.join()
    things = bpy.context.view_layer.objects.active
    things.name = 'ting'
    print('ting i alt:', sum(len(p.vertices) - 2 for p in things.data.polygons), 'trekanter,', len(boxes), 'bokser', flush=True)
    return things, boxes


def lamps(lights):
    """Lampene på kartet i sine tre grupper, og alle de nye lysene, som står på hele tiden."""
    out = []
    def add(kind, at, colour, energy, size=None, way=None, which=0):
        data = bpy.data.lights.new('lampe', kind)
        data.color, data.energy = colour, energy
        if kind == 'AREA': data.shape, data.size, data.size_y = 'RECTANGLE', *size
        elif kind == 'SPOT': data.spot_size, data.spot_blend, data.shadow_soft_size = 1.15, 0.5, 0.08
        else: data.shadow_soft_size = 0.5
        o = bpy.data.objects.new('lampe', data)
        o.location = (at[0], -at[2], at[1])
        if way: o.rotation_euler = Vector((way[0], -way[2], way[1])).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.scene.collection.objects.link(o)
        out.append((which, o))
    for t in chart['things']:
        if t.get('mode') == 'odelagt' or not floor(t['x'], t['y']): continue
        x, z = t['x'] * CELL + 1, t['y'] * CELL + 1
        if t['type'] == 'lampe': add('AREA', (x, G.HEIGHT - 0.03, z - 0.25), G.COLOURS[t['colour']], 60, (1, 0.5), (0, -1, 0), G.group(t))
        if t['type'] == 'portal': add('POINT', (x, 1.3, z), G.COLOURS[t['colour']], 30)
    for l in lights: add('AREA', l['at'], GLOWS[l['glow']], l['power'], (0.3, 0.2), l['way'])
    for (x, z), (tx, tz) in FLOODS: add('SPOT', (x, 0.95, z), WHITE, 900, None, (tx - x, 0.25, tz - z))
    return out


RANGE = ((0, -8, 0), (64, 5, 64))  # det området plassene pakkes inn i. Står også i gulerom.js

def pack(path):
    """Gjør fila mindre: plass og bilde som hele tall på 16 bit, og like punkter slått sammen. Nøyaktig på en millimeter."""
    import struct
    raw = open(path, 'rb').read()
    n = struct.unpack('<I', raw[12:16])[0]
    j, blob = json.loads(raw[20:20 + n]), raw[28 + n:]
    TYPES = {5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    def read(i):
        a, v = j['accessors'][i], j['bufferViews'][j['accessors'][i]['bufferView']]
        wide = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(blob, TYPES[a['componentType']], a['count'] * wide, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, wide)
    out, views, accessors = bytearray(), [], []
    def write(a, kind, component, target, **more):
        while len(out) % 4: out.append(0)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': a.nbytes, 'target': target, **({'byteStride': a.strides[0]} if target == 34962 else {})})
        out.extend(a.tobytes())
        accessors.append({'bufferView': len(views) - 1, 'componentType': component, 'count': len(a), 'type': kind, **more})
        return len(accessors) - 1
    low, high = (np.array(r, float) for r in RANGE)
    for mesh in j['meshes']:
        for part in mesh['primitives']:
            at = part['attributes']
            place, uv, spot = (read(at[k]) for k in ('POSITION', 'TEXCOORD_0', 'TEXCOORD_1'))
            small = uv.min() >= 0 and uv.max() <= 1
            q = np.zeros((len(place), 4), np.uint16)
            q[:, :3] = np.round(np.clip((place - low) / (high - low), 0, 1) * 65535)
            spots = np.round(np.clip(spot, 0, 1) * 65535).astype(np.uint16)
            pics = np.round(uv * 65535).astype(np.uint16) if small else uv.astype(np.float32)
            rows = np.hstack([q.view(np.uint8).reshape(len(q), -1), spots.view(np.uint8).reshape(len(q), -1), np.ascontiguousarray(pics).view(np.uint8).reshape(len(q), -1)])
            _, first, back = np.unique(rows, axis=0, return_index=True, return_inverse=True)
            index = back.reshape(-1)[read(part['indices']).reshape(-1)]
            index = index.astype(np.uint16 if len(first) < 65535 else np.uint32)
            q = q[first]
            part['attributes'] = {'POSITION': write(q, 'VEC3', 5123, 34962, normalized=True, min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist()),
                                  'TEXCOORD_0': write(pics[first], 'VEC2', 5123 if small else 5126, 34962, **({'normalized': True} if small else {})), 'TEXCOORD_1': write(spots[first], 'VEC2', 5123, 34962, normalized=True)}
            part['indices'] = write(index, 'SCALAR', 5123 if index.dtype == np.uint16 else 5125, 34963)
    while len(out) % 4: out.append(0)
    j.update(bufferViews=views, accessors=accessors, buffers=[{'byteLength': len(out)}], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'])
    text = json.dumps(j, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(out)) + struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(out), 0x004E4942) + bytes(out))
    print('pakket:', len(raw) // 1000, 'til', os.path.getsize(path) // 1000, 'kB')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.device = 'CYCLES', 'CPU'
    sc.cycles.samples = G.SAMPLES
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.sample_clamp_indirect = 6, 5, 4
    sc.render.bake.margin = 3
    sc.world = bpy.data.worlds.new('mørke')
    sc.world.light_settings.distance = 1.1
    colours = {'vegg1': (.55, .42, .13), 'vegg2': (.55, .62, .6), 'gulv2': (.42, .5, .49), 'vegg3': (.34, .33, .31), 'gulv3': (.26, .25, .24), 'vegg4': (.3, .22, .18), 'gulv4': (.26, .25, .24),
               'stripe': (.05, .2, .22), 'kant': (.6, .64, .6), 'annet': (.35, .33, .28), **{f'glod{i}': g for i, g in enumerate(GLOWS)}}
    looks = {n: plain(n, c) for n, c in colours.items()}
    room, others, runs, lights, boxes = build_rooms(looks)
    things, more = furnish(room, runs, lights)
    room, _ = room.object('rom', looks), others.object('annet', looks)
    boxes += more
    lit = lamps(lights)
    images = {o.name: G.unfold(o, px) for o, px in ((room, ROOM_PX), (things, THING_PX))}
    baked = {}
    for o in (room, things):
        for g in range(3):
            for which, lamp in lit: lamp.hide_render = which != g
            baked[o.name, g] = G.calm(G.bake(o, images[o.name], f'gruppe {g}'))
        baked[o.name, 'krok'] = G.bake(o, images[o.name], 'AO')
    code = lambda a: (np.clip(a / G.BRIGHT, 0, 1) ** (1 / G.CURVE) * 255 + 0.5).astype('uint8')
    np.savez_compressed(os.path.join(tempfile.gettempdir(), 'kjeller-lys.npz'), **{f'{n}-{g}': a.astype('f2') for (n, g), a in baked.items()})
    for name, file in (('rom', ''), ('ting', 'ting-')):
        Image.fromarray(code(baked[name, 0])).save(os.path.join(G.OUT, f'bilder/kjeller-{file}lys.webp'), quality=93, method=6)
        soft = G.cv2.bilateralFilter(baked[name, 'krok'].mean(2).astype('f'), 5, 0.2, 2)
        blink = np.dstack([code(baked[name, 1].max(2)), code(baked[name, 2].max(2)), (np.clip(soft, 0, 1) * 255 + 0.5).astype('uint8')])
        Image.fromarray(blink).save(os.path.join(G.OUT, f'bilder/kjeller-{file}blink.webp'), quality=94, method=6)
    for o in (room, things):
        for m in o.data.materials:
            for n in [n for n in m.node_tree.nodes if n.type in ('TEX_IMAGE', 'UVMAP')]: m.node_tree.nodes.remove(n)
    bpy.ops.object.select_all(action='DESELECT')
    pieces = G.split(things)
    for o in [room] + pieces: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(G.OUT, 'modeller/kjeller.glb'), use_selection=True, export_normals=False, export_yup=True, export_image_format='NONE')
    pack(os.path.join(G.OUT, 'modeller/kjeller.glb'))
    # Figurene, vannet og røyken i spillet får de samme lysene.
    told = [{'at': [round(float(c), 2) for c in l['at']], 'glow': l['glow'], 'power': l['power']} for l in lights] + [{'at': [x + (tx - x) * 0.6, 1.4, z + (tz - z) * 0.6], 'glow': 3, 'power': 60} for (x, z), (tx, tz) in FLOODS]
    json.dump({'map': G.fingerprint(), 'boxes': boxes, 'lights': told}, open(os.path.join(G.OUT, 'rom/kjeller.json'), 'w'), separators=(',', ':'))
    for o in [room] + pieces: print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'trekanter')


if __name__ == '__main__': main()
