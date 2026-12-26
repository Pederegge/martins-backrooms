"""De gule gangene på Martins kart: vegger med tykkelse, lister, rester av himlingen, møbler og ferdig utregnet lys.

Kjøres med Python og bpy (pip install bpy numpy pillow opencv-python-headless):
    python3 verden/verktoy/gulerom.py [--rask]
Endres gulv, vegger eller lamper i rom/martins-kart.json, må dette kjøres på nytt. Til det er gjort, viser spillet de gamle gangene.

Lager modeller/gulerom.glb, bilder/gulerom-{ting,lys,blink,ting-lys,ting-blink}.webp og rom/gulerom.json.
Møblene er fra Poly Haven (CC0) og hentes ned til en midlertidig mappe første gang.
"""
import json, math, os, subprocess, sys, tempfile, time
import bpy, bmesh, cv2
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..')
CACHE = os.path.join(tempfile.gettempdir(), 'polyhaven')
FAST = '--rask' in sys.argv
SAMPLES, ROOM_PX, THING_PX = (12, 1024, 512) if FAST else (64, 2048, 1024)

SIZE, EDGES, CELL, HEIGHT = 32, 33, 2, 2.7
YELLOW = 1
WALL = 0.1      # halve tykkelsen på veggene inne, som THICK i verden.js
EDGE = 0.05     # så langt inn i rommet står veggen ytterst
BRIGHT = 4      # det sterkeste lyset bildene kan vise
NAME = 'gulerom' # hva filene heter
PIECE = 8       # møblene deles i biter på så mange meter
FAR = 0.2       # så mange av trekantene er igjen på avstand
CURVE = 2.6     # og hvor mye av bildet som brukes på det mørke. Begge står også i gulerom.js

chart = json.load(open(os.path.join(OUT, 'rom/martins-kart.json')))
read = lambda text, i: int(text[i]) if 0 <= i < len(text) else 0
def floor(x, y): return read(chart['floor'], y * SIZE + x) if 0 <= x < SIZE and 0 <= y < SIZE else 0
def corner(x, y): return read(chart['corner'], y * SIZE + x) if floor(x, y) else 0
yellow = lambda x, y: floor(x, y) == YELLOW

CLOSED = {1: 'wn', 2: 'en', 3: 'es', 4: 'ws'}
def opens(x, y, side): return floor(x, y) > 0 and side not in CLOSED.get(corner(x, y), '')
def edge(vertical, x, y):
    a, b = opens(x, y, 'w' if vertical else 'n'), (opens(x - 1, y, 'e') if vertical else opens(x, y - 1, 's'))
    if not a and not b: return 0
    if not a or not b: return 3
    return read(chart['wallV' if vertical else 'wallH'], y * EDGES + x)

def fingerprint():
    """Sier om kartet er det samme som lyset er regnet ut for. Den samme regnes ut i gulerom.js."""
    lamps = ';'.join(f"{t['x']},{t['y']},{t['colour']},{t['mode']}" for t in chart['things'] if t['type'] == 'lampe')
    text = '|'.join([chart[k].rstrip('0') for k in ('floor', 'corner', 'wallV', 'wallH')] + [lamps])
    h = 2166136261
    for c in text.encode(): h = ((h ^ c) * 16777619) & 0xffffffff
    return h

# --- Møblene ---
# navn: (modell, materialene som er med, trekanter, størrelse)
MODELS = {
    'pult': ('metal_office_desk', None, 1900, 1), 'stol': ('SchoolChair_01', None, 700, 1), 'eske': ('cardboard_box_01', None, 260, 1),
    'skap': ('painted_wooden_cabinet', None, 1200, 1), 'tv': ('Television_01', None, 900, 1), 'slukker': ('korean_fire_extinguisher_01', ['korean_fire_extinguisher_01_body'], 900, 1),
    'dunk': ('metal_trash_can', ['metal_trash_can'], 600, 1), 'rustdunk': ('metal_trash_can', ['metal_trash_can_rust', 'metal_trash_can_rust.001'], 650, 1),
    'reol': ('wooden_bookshelf_worn', None, 1600, 1), 'klokke': ('wall_clock', ['wall_clock'], 500, 1), 'koffert': ('vintage_suitcase', ['vintage_suitcase_01'], 900, 1),
    'koffert2': ('vintage_suitcase', ['vintage_suitcase_02'], 900, 1), 'sofa': ('sofa_02', None, 1500, 1), 'hylle': ('steel_frame_shelves_01', None, 1500, 0.1),
    'rullestol': ('wheelchair_01', None, 2000, 1), 'skilt': ('WetFloorSign_01', None, 228, 1),
}
LARGE = ['pult', 'skap']  # får fire ganger så mye plass i bildet

# Inntil en vegg: hvilken side av rommet veggen er på, hvor langt bortover, og hvor streken på kartet går. Alt i meter, x mot øst og z mot sør.
TURN = {'nord': 0, 'vest': 90, 'sør': 180, 'øst': 270}
AGAINST = [
    ('skap', 'nord', 20.6, 16), ('pult', 'nord', 18.1, 16), ('dunk', 'nord', 19.55, 16), ('reol', 'nord', 14.3, 16), ('slukker', 'nord', 21.55, 16),
    ('eske', 'nord', 13.15, 16), ('sofa', 'øst', 19.2, 26), ('koffert', 'øst', 17.7, 26), ('hylle', 'sør', 6.3, 24), ('eske', 'sør', 7.4, 24),
    ('pult', 'sør', 20.9, 24),
    ('reol', 'nord', 7.4, 24), ('hylle', 'vest', 26.4, 4), ('skap', 'nord', 24.4, 24), ('koffert2', 'nord', 22.9, 24), ('koffert', 'nord', 22.0, 24),
    ('sofa', 'øst', 28.2, 16), ('pult', 'vest', 28.1, 16), ('rustdunk', 'sør', 5.2, 32), ('eske', 'sør', 6.3, 32), ('eske', 'sør', 6.9, 32),
    ('pult', 'sør', 26.2, 32), ('hylle', 'sør', 28.6, 32), ('reol', 'nord', 28.4, 24), ('skap', 'øst', 25.2, 32),
    ('eske', 'sør', 11.6, 36), ('koffert2', 'sør', 12.8, 36), ('rustdunk', 'øst', 33.0, 20), ('eske', 'øst', 43.0, 28), ('koffert', 'vest', 8.9, 22),
]
# Fritt på gulvet, eller oppå noe: x, z, retning, høyde, veltet framover og veltet sidelengs.
LOOSE = [
    ('tv', 17.75, 16.5, 8, 0.79), ('stol', 18.3, 17.65, 165), ('eske', 13.2, 16.45, -20, 0.34), ('eske', 12.95, 17.05, 50), ('stol', 15.9, 17.5, 40, 0.24, -90),
    ('rullestol', 5.1, 19.2, 60), ('stol', 20.8, 22.5, 10), ('eske', 21.5, 23.55, 30, 0.79), ('eske', 7.35, 23.6, 25, 0.34),
    ('stol', 18.7, 23.4, 200), ('stol', 18.7, 23.42, 203, 0.13), ('stol', 18.7, 23.44, 199, 0.26), ('stol', 18.7, 23.46, 204, 0.39),
    ('tv', 16.55, 28.5, 95, 0.79), ('stol', 17.7, 27.7, -80), ('skilt', 13.2, 28.6, 25), ('stol', 25.4, 30.4, 130, 0.24, -90), ('eske', 26.7, 31.5, 12, 0.79),
    ('rullestol', 30.7, 24.95, -35), ('stol', 17.2, 33.4, 75, 0.24, -90), ('eske', 6.6, 31.5, 8, 0.34), ('stol', 4.9, 25.0, 20), ('klokke', 16.4, 16.135, 0, 1.72), ('klokke', 27.0, 31.865, 180, 1.72),
]
ON_TOP = {'tv', 'klokke'}  # står aldri på gulvet, så de er ikke i veien

# --- Lampene, som i bane.js og lys.js ---
COLOURS = {}
source = open(os.path.join(OUT, 'bane.js')).read()
import re
for name, rgb in re.findall(r"(\w+): \{[^}]*rgb: \[([^\]]+)\]", source[source.index('LAMP_COLOURS'):source.index('FOG_COLOURS')]): COLOURS[name] = [float(c) for c in rgb.split(',')]
def group(t): return 0 if t['mode'] != 'flimrer' else 1 if (t['x'] * 7 + t['y'] * 13) % 2 else 2


class Shape:
    """Flater i spillets retninger (y er opp), som snus når de blir til en form i Blender."""
    def __init__(self): self.v, self.f, self.m, self.uv = [], [], [], []

    def face(self, points, look, uv):
        n = len(self.v)
        self.v += [(x, -z, y) for x, y, z in points]
        self.f.append(tuple(range(n, n + len(points))))
        self.m.append(look)
        self.uv += uv

    def box(self, start, way, long, low, high, h0, h1, look, back=True, ends=True):
        """En bjelke fra start langs way. low og high er hvor langt den går til hver side. back=False: bare siden mot high synes."""
        side = (-way[1], way[0])
        at = lambda a, b, h: (start[0] + way[0] * a + side[0] * b, h, start[1] + way[1] * a + side[1] * b)
        shift = start[0] * abs(way[0]) + start[1] * abs(way[1])
        many = max(1, round(long)) if look in ('vegg', 'feil') else max(1, round(long / 2))
        wide, tall = {'vegg': (2.4, 2.7), 'feil': (2, 2)}.get(look, (1, 1))
        for b in ([high, low] if back else [high]):
            for i in range(many):
                a, c = long * i / many, long * (i + 1) / many
                q = [at(a, b, h0), at(c, b, h0), at(c, b, h1), at(a, b, h1)]
                uv = [((shift + a) / wide, h0 / tall), ((shift + c) / wide, h0 / tall), ((shift + c) / wide, h1 / tall), ((shift + a) / wide, h1 / tall)]
                if (b == high) != (high > low): q, uv = q[::-1], uv[::-1]
                self.face(q, look, uv)
        turned = (lambda q: q) if high > low else (lambda q: q[::-1])
        self.face(turned([at(0, low, h1), at(0, high, h1), at(long, high, h1), at(long, low, h1)]), look, [(0, 0), (0.1, 0), (0.1, 1), (0, 1)])
        if h0 > 0.2: self.face(turned([at(0, high, h0), at(0, low, h0), at(long, low, h0), at(long, high, h0)]), look, [(0, 0), (0.1, 0), (0.1, 1), (0, 1)])
        if ends:
            for a, first in ((0, True), (long, False)):
                q = [at(a, low, h0), at(a, high, h0), at(a, high, h1), at(a, low, h1)]
                w = abs(high - low) / wide
                uv = [(0, h0 / tall), (w, h0 / tall), (w, h1 / tall), (0, h1 / tall)]
                if not first: q, uv = q[::-1], uv[::-1]
                q = turned(q)
                self.face(q, look, uv if high > low else uv[::-1])

    def object(self, name, looks):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.v, [], self.f)
        layer = mesh.uv_layers.new(name='bilde')
        for i, uv in enumerate(self.uv): layer.data[i].uv = uv
        used = list(dict.fromkeys(self.m))
        for look in used: mesh.materials.append(looks[look])
        for p, look in zip(mesh.polygons, self.m): p.material_index = used.index(look)
        o = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(o)
        return o


def plain(name, colour):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = 1
    b.inputs['Specular IOR Level'].default_value = 0
    return m


ENDS = {1: ((0, 2), (2, 0)), 2: ((0, 0), (2, 2)), 3: ((2, 0), (0, 2)), 4: ((2, 2), (0, 0))}
INSIDE = {0: ((0, 2), (2, 2), (2, 0), (0, 0)), 1: ((0, 2), (2, 2), (2, 0)), 2: ((0, 2), (2, 2), (0, 0)), 3: ((0, 2), (2, 0), (0, 0)), 4: ((2, 2), (2, 0), (0, 0))}

def build_rooms(looks):
    """Svarer med de gule gangene, og alt det andre på kartet. Det andre er bare med for å stenge for lyset."""
    ours, others = Shape(), Shape()
    def wall(start, way, long, low, high, look, **more):
        ours.box(start, way, long, low, high, 0, HEIGHT, look, **more)
        out = lambda b, by: b + math.copysign(by, high - low) if more.get('back', True) is False or b == high else b - math.copysign(by, high - low)
        for by, h0, h1 in ((0.018, 0, 0.11), (0.026, HEIGHT - 0.06, HEIGHT + 0.01)):
            ours.box(start, way, long, low if not more.get('back', True) else out(low, by), out(high, by), h0, h1, 'list', **more)
    runs = []
    for vertical in (True, False):
        for line in range(EDGES):
            for along in range(EDGES):
                x, y = (line, along) if vertical else (along, line)
                kind = edge(vertical, x, y)
                if not kind: continue
                # Sidene i den rekkefølgen box teller dem: først den som ligger mot minus.
                near, far = ((x - 1, y), (x, y)) if vertical else ((x, y - 1), (x, y))
                here = (kind, opens(*near, 'e' if vertical else 's') and yellow(*near), opens(*far, 'w' if vertical else 'n') and yellow(*far))
                last = runs[-1] if runs else None
                if last and last[0] == vertical and last[1] == line and last[2] + last[3] == along and last[4] == here: last[3] += 1
                else: runs.append([vertical, line, along, 1, here])
    for vertical, line, along, many, (kind, near, far) in runs:
        look = 'feil' if kind == 2 else 'vegg'
        way = (0, 1) if vertical else (1, 0)
        start = (line * CELL, along * CELL) if vertical else (along * CELL, line * CELL)
        # Den positive siden i box er mot minus for loddrette vegger og mot pluss for vannrette.
        plus, minus = (near, far) if vertical else (far, near)
        extra = WALL if kind != 2 else 0
        long = many * CELL
        if plus and minus:
            wall((start[0] - way[0] * extra, start[1] - way[1] * extra), way, long + 2 * extra, -WALL, WALL, look)
        elif plus or minus:
            sign = 1 if plus else -1
            # Litt lengre enn streken, så det ikke blir sprekker i hjørnene.
            more = EDGE if kind == 3 else extra
            wall((start[0] - way[0] * more, start[1] - way[1] * more), way, long + 2 * more, 0.01 * sign, sign * (EDGE if kind == 3 else WALL), look, back=False, ends=False)
        else: others.box(start, way, long, -0.02, 0.02, 0, HEIGHT, 'annet')
    for y in range(SIZE):
        for x in range(SIZE):
            if not floor(x, y): continue
            shape, look = (ours, 'gulv') if yellow(x, y) else (others, 'annet')
            cut = corner(x, y)
            ps = [(x * CELL + a, y * CELL + b) for a, b in INSIDE[cut]]
            shape.face([(a, 0, b) for a, b in ps], look, [(a / 1.2, -b / 1.2) for a, b in ps])
            if not cut: continue
            (ax, az), (bx, bz) = ENDS[cut]
            dx, dy = (bx - ax) // CELL, (bz - az) // CELL
            same = lambda n: corner(x + dx * n, y + dy * n) == cut and yellow(x + dx * n, y + dy * n) == yellow(x, y)
            if same(-1): continue  # skrå ruter på rad blir én lang vegg
            many = 1
            while same(many): many += 1
            long = many * CELL * math.sqrt(2)
            start, way = (x * CELL + ax, y * CELL + az), (dx * math.sqrt(0.5), dy * math.sqrt(0.5))
            if yellow(x, y): wall((start[0] - way[0] * 0.03, start[1] - way[1] * 0.03), way, long + 0.06, 0.01, EDGE, 'vegg', back=False, ends=False)
            else: others.box(start, way, long, -0.02, 0.02, 0, HEIGHT, 'annet')
    ceiling(ours)
    return ours.object('rom', looks), others.object('annet', looks)


def ceiling(shape):
    """Rester av himlingen. Det meste mangler, så romvesenene kan se ned. Rundt lampene er det fritt."""
    lamps = [(t['x'] * CELL + 1, t['y'] * CELL + 0.75) for t in chart['things'] if t['type'] == 'lampe']
    worn = lambda i, j: math.sin(i * 1.7 + j * 0.9) + math.sin(i * 0.6 - j * 1.9) + 0.5 * math.sin(j * 3.1)
    step = 0.6
    bars = set()
    for j in range(int(SIZE * CELL / step)):
        for i in range(int(SIZE * CELL / step)):
            x, z = i * step, j * step
            cells = {(int((x + a) // CELL), int((z + b) // CELL)) for a in (0.02, 0.58) for b in (0.02, 0.58)}
            if not all(yellow(*c) and not corner(*c) for c in cells) or worn(i, j) < 0.95: continue
            # Ingen plater tvers gjennom en vegg.
            if any(edge(True, *c) and x < c[0] * CELL - 0.02 for c in cells) or any(edge(False, *c) and z < c[1] * CELL - 0.02 for c in cells): continue
            if any(abs(x + 0.3 - a) < 0.95 and abs(z + 0.3 - b) < 0.7 for a, b in lamps): continue
            bars |= {(i, j, 0), (i, j, 1), (i + 1, j, 1), (i, j + 1, 0)}
            if worn(i, j) < 1.15: continue
            q = [(x, 2.7, z), (x + step, 2.7, z), (x + step, 2.7, z + step), (x, 2.7, z + step)]
            if worn(i, j) < 1.35: q[2], q[3] = (x + step, 2.49, z + step), (x, 2.52, z + step)  # henger i den ene kanten
            uv = [(i / 4, j / 4), ((i + 1) / 4, j / 4), ((i + 1) / 4, (j + 1) / 4), (i / 4, (j + 1) / 4)]
            shape.face(q, 'tak', uv)
            shape.face([(a, h + 0.02, b) for a, h, b in q[::-1]], 'tak', uv[::-1])
    # Stålet som platene lå i, sett nedenfra og fra sidene.
    for i, j, down in sorted(bars):
        a, b, c, d = (i * step - 0.012, i * step + 0.012, j * step, j * step + step) if down else (i * step, i * step + step, j * step - 0.012, j * step + 0.012)
        lo, hi, uv = 2.68, 2.71, [(0, 0), (1, 0), (1, 1), (0, 1)]
        shape.face([(a, lo, c), (b, lo, c), (b, lo, d), (a, lo, d)], 'stal', uv)
        if down: shape.face([(a, lo, c), (a, lo, d), (a, hi, d), (a, hi, c)], 'stal', uv); shape.face([(b, lo, d), (b, lo, c), (b, hi, c), (b, hi, d)], 'stal', uv)
        else: shape.face([(a, lo, d), (b, lo, d), (b, hi, d), (a, hi, d)], 'stal', uv); shape.face([(b, lo, c), (a, lo, c), (a, hi, c), (b, hi, c)], 'stal', uv)


# --- Møblene hentes, forenkles og får ett felles bilde ---
def fetch(model):
    folder = os.path.join(CACHE, model)
    file = os.path.join(folder, f'{model}.gltf')
    if os.path.exists(file): return file
    get = lambda url: subprocess.check_output(['curl', '-sf', '--retry', '3', url])
    about = json.loads(get(f'https://api.polyhaven.com/files/{model}'))['gltf']['1k']['gltf']
    for path, part in about['include'].items():
        os.makedirs(os.path.dirname(os.path.join(folder, path)), exist_ok=True)
        open(os.path.join(folder, path), 'wb').write(get(part['url']))
    open(file, 'wb').write(get(about['url']))
    return file


def picture_of(material, folder):
    """Bildet med fargen. Noen materialer har det gjemt bak andre noder, så da letes det etter navnet."""
    socket = material.node_tree.nodes['Principled BSDF'].inputs['Base Color']
    seen = [link.from_node for link in socket.links]
    while seen:
        node = seen.pop()
        if node.type == 'TEX_IMAGE': return bpy.path.abspath(node.image.filepath)
        seen += [link.from_node for i in node.inputs for link in i.links]
    names = [n for n in os.listdir(os.path.join(folder, 'textures')) if '_diff' in n]
    return os.path.join(folder, 'textures', names[0])


def load(name, tile):
    model, only, most, size = MODELS[name]
    before = set(bpy.data.objects)
    file = fetch(model)
    bpy.ops.import_scene.gltf(filepath=file)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    if len(meshes) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    base = lambda m: m.name if not only or m.name in only else m.name.rsplit('.', 1)[0]
    keep = [i for i, m in enumerate(o.data.materials) if not only or base(m) in only]
    path = picture_of(o.data.materials[keep[0]], os.path.dirname(file))
    if only:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='DESELECT')
        bpy.ops.object.mode_set(mode='OBJECT')
        for p in o.data.polygons: p.select = p.material_index not in keep
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.delete(type='FACE')
        bpy.ops.object.mode_set(mode='OBJECT')
    count = lambda: sum(len(p.vertices) - 2 for p in o.data.polygons)
    if count() > most:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = most / count()
        bpy.ops.object.modifier_apply(modifier='d')
    points = np.array([v.co for v in o.data.vertices])
    low, high = points.min(0), points.max(0)
    o.data.transform(Matrix.Scale(size, 4) @ Matrix.Translation((-(low[0] + high[0]) / 2, -(low[1] + high[1]) / 2, -low[2])))
    # Flytt bildet til sin plass i det felles bildet. Litt luft i kanten, så nabobildene ikke smitter over.
    layer = o.data.uv_layers[0]
    layer.name = 'bilde'
    left, top, wide, W, H = tile
    air = 3
    for d in layer.data:
        u, v = min(1, max(0, d.uv.x)), min(1, max(0, d.uv.y))
        d.uv = ((left + air + u * (wide - 2 * air)) / W, 1 - (top + air + (1 - v) * (wide - 2 * air)) / H)
    for other in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(other)
    image = Image.open(path).convert('RGB').resize((wide, wide), Image.LANCZOS)
    colour = (np.asarray(image.resize((1, 1), Image.BOX))[0, 0] / 255.0) ** 2.2
    o.data.materials.clear()
    o.data.materials.append(plain(name, colour))
    for e in new:
        try:
            if e.type != 'MESH': bpy.data.objects.remove(e)
        except ReferenceError: pass
    print(f'{name}: {count()} trekanter, {[round(float(c) * size, 2) for c in high - low]} m', flush=True)
    return o, image


def furnish():
    """Svarer med alle møblene som én form, og boksene som er i veien."""
    W, H, small = 3072, 2048, 512
    free = [(x, y) for y in range(0, H, small) for x in range(0, W, small)]
    atlas = Image.new('RGB', (W, H))
    kinds = {}
    for name in LARGE + [n for n in MODELS if n not in LARGE]:
        wide = small * (2 if name in LARGE else 1)
        x, y = next((x, y) for x, y in free if all((x + a, y + b) in free for a in range(0, wide, small) for b in range(0, wide, small)))
        for a in range(0, wide, small):
            for b in range(0, wide, small): free.remove((x + a, y + b))
        kinds[name], image = load(name, (x, y, wide, W, H))
        atlas.paste(image, (x, y))
    atlas.save(os.path.join(OUT, f'bilder/{NAME}-ting.webp'), quality=86, method=6)
    placed, boxes = [], []
    def put(name, x, z, turn, high=0, tilt=0, roll=0):
        o = kinds[name].copy()
        o.data = kinds[name].data.copy()
        bpy.context.scene.collection.objects.link(o)
        lean = Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Y')
        o.data.transform(lean)
        p = np.array([v.co for v in o.data.vertices])
        low, top = p.min(0), p.max(0)
        if tilt or roll: o.data.transform(Matrix.Translation((0, 0, -low[2]))); high = 0
        o.data.transform(Matrix.Translation((x, -z, high)) @ Matrix.Rotation(math.radians(turn), 4, 'Z'))
        # Hvilken bit møbelet hører til. Bitene langt unna tegnes grovere, og de bak deg tegnes ikke.
        mark = o.data.attributes.new('bit', 'INT', 'FACE')
        mark.data.foreach_set('value', [int(x // PIECE) * 100 + int(z // PIECE)] * len(o.data.polygons))
        placed.append(o)
        if name in ON_TOP or high: return
        # Midten av boksen, sett fra der møbelet står.
        mx, my, a = (low[0] + top[0]) / 2, (low[1] + top[1]) / 2, math.radians(turn)
        cx, cy = mx * math.cos(a) - my * math.sin(a), mx * math.sin(a) + my * math.cos(a)
        boxes.append({'x': round(float(x + cx), 3), 'z': round(float(z - cy), 3), 'turn': round(math.radians(turn), 4), 'wide': round(float(top[0] - low[0]), 3), 'deep': round(float(top[1] - low[1]), 3), 'high': round(float(top[2] - low[2]), 3)})
    for name, side, along, line in AGAINST:
        p = np.array([v.co for v in kinds[name].data.vertices])
        out = WALL + 0.03 + (p[:, 1].max() - p[:, 1].min()) / 2
        turn = TURN[side]
        if name == 'eske': turn += [7, -9, 14, -4][round(along * 7) % 4]; out += 0.05
        x, z = {'nord': (along, line + out), 'sør': (along, line - out), 'vest': (line + out, along), 'øst': (line - out, along)}[side]
        put(name, x, z, turn)
    for item in LOOSE: put(*item)
    for o in kinds.values(): bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in placed: o.select_set(True)
    bpy.context.view_layer.objects.active = placed[0]
    bpy.ops.object.join()
    things = bpy.context.view_layer.objects.active
    things.name = 'ting'
    boxes.append({'x': 15.3, 'z': 16.45, 'turn': 0.0, 'wide': 0.8, 'deep': 0.9, 'high': 0.68})  # usynlig: tetter lomma mellom reolen og stolen utenfor lobbyen, der man satte seg fast
    return things, boxes


# --- Lyset ---
def unfold(o, px):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    o.data.uv_layers.active = o.data.uv_layers.new(name='lys')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    if o.name == 'rom': bpy.ops.uv.lightmap_pack(PREF_CONTEXT='ALL_FACES', PREF_PACK_IN_ONE=True, PREF_NEW_UVLAYER=False, PREF_BOX_DIV=48, PREF_MARGIN_DIV=0.12)
    else: bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=1.6 / px)
    bpy.ops.object.mode_set(mode='OBJECT')
    image = bpy.data.images.new(o.name, px, px, float_buffer=True, alpha=False)
    image.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        tree = m.node_tree
        n, u = tree.nodes.new('ShaderNodeTexImage'), tree.nodes.new('ShaderNodeUVMap')
        n.image, u.uv_map = image, 'lys'
        tree.links.new(u.outputs[0], n.inputs[0])
        tree.nodes.active = n
    return image


def bake(o, image, kind):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    began = time.time()
    if kind == 'AO': bpy.ops.object.bake(type='AO')
    else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    px = image.size[0]
    a = np.empty(px * px * 4, 'f')
    image.pixels.foreach_get(a)
    a = a.reshape(px, px, 4)[::-1, :, :3].copy()
    print(f'{o.name} {kind}: {time.time() - began:.0f} s, midten {np.median(a[a.sum(2) > 0]):.3f}', flush=True)
    return a


def calm(a):
    """Fjerner korn uten å viske ut skyggene."""
    a = np.minimum(a, 1.6 * np.dstack([cv2.medianBlur(a[..., i].copy(), 5) for i in range(3)]) + 0.002)
    return np.expm1(cv2.bilateralFilter(np.log1p(a * 20), 7, 0.35, 2.2)) / 20


def split(things):
    """Deler møblene i biter, hver i en fin og en grov utgave: nær-<bit> og fjern-<bit>."""
    marks = np.empty(len(things.data.polygons), 'i')
    things.data.attributes['bit'].data.foreach_get('value', marks)
    out = []
    for mark in sorted(set(marks.tolist())):
        for name, ratio in (('nær', 1), ('fjern', FAR)):
            o = things.copy()
            o.data = things.data.copy()
            o.name = f'{name}-{mark}'
            bpy.context.scene.collection.objects.link(o)
            b = bmesh.new()
            b.from_mesh(o.data)
            layer = b.faces.layers.int['bit']
            bmesh.ops.delete(b, geom=[f for f in b.faces if f[layer] != mark], context='FACES')
            b.to_mesh(o.data)
            b.free()
            o.data.materials.clear()
            o.data.materials.append(bpy.data.materials.get('møbler') or plain('møbler', (1, 1, 1)))
            o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
            if ratio < 1:
                bpy.context.view_layer.objects.active = o
                o.modifiers.new('d', 'DECIMATE').ratio = ratio
                bpy.ops.object.modifier_apply(modifier='d')
            o.data.attributes.remove(o.data.attributes['bit'])
            out.append(o)
    bpy.data.objects.remove(things)
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.sample_clamp_indirect = 6, 5, 4
    sc.render.bake.margin = 3
    sc.world = bpy.data.worlds.new('mørke')
    sc.world.light_settings.distance = 1.1
    looks = {'vegg': plain('vegg', (.55, .42, .13)), 'feil': plain('feil', (.3, .29, .27)), 'gulv': plain('gulv', (.27, .19, .07)), 'list': plain('list', (.3, .24, .12)),
             'tak': plain('tak', (.6, .55, .42)), 'stal': plain('stal', (.3, .3, .28)), 'annet': plain('annet', (.35, .35, .34))}
    room, _ = build_rooms(looks)
    things, boxes = furnish()
    lights = []
    for t in chart['things']:
        if t['type'] not in ('lampe', 'portal') or t.get('mode') == 'odelagt' or not floor(t['x'], t['y']): continue
        lamp = t['type'] == 'lampe'
        data = bpy.data.lights.new('lampe', 'AREA' if lamp else 'POINT')
        data.color = COLOURS[t['colour']]
        if lamp: data.shape, data.size, data.size_y, data.energy = 'RECTANGLE', 1, 0.5, 60
        else: data.shadow_soft_size, data.energy = 0.5, 30
        o = bpy.data.objects.new('lampe', data)
        o.location = (t['x'] * CELL + 1, -(t['y'] * CELL + (0.75 if lamp else 1)), HEIGHT - 0.03 if lamp else 1.3)
        sc.collection.objects.link(o)
        lights.append((group(t) if lamp else 0, o))
    images = {o.name: unfold(o, px) for o, px in ((room, ROOM_PX), (things, THING_PX))}
    baked = {}
    for o in (room, things):
        for g in range(3):
            for of, lamp in lights: lamp.hide_render = of != g
            baked[o.name, g] = calm(bake(o, images[o.name], f'gruppe {g}'))
        baked[o.name, 'krok'] = bake(o, images[o.name], 'AO')
    # Lampene som flimrer, lagres bare som styrke. Fargen deres er den samme nesten overalt.
    code = lambda a: (np.clip(a / BRIGHT, 0, 1) ** (1 / CURVE) * 255 + 0.5).astype('uint8')
    np.savez_compressed(os.path.join(tempfile.gettempdir(), 'gulerom-lys.npz'), **{f'{n}-{g}': a.astype('f2') for (n, g), a in baked.items()})
    for name, file in (('rom', ''), ('ting', 'ting-')):
        Image.fromarray(code(baked[name, 0])).save(os.path.join(OUT, f'bilder/{NAME}-{file}lys.webp'), quality=93, method=6)
        soft = cv2.bilateralFilter(baked[name, 'krok'].mean(2).astype('f'), 5, 0.2, 2)
        blink = np.dstack([code(baked[name, 1].max(2)), code(baked[name, 2].max(2)), (np.clip(soft, 0, 1) * 255 + 0.5).astype('uint8')])
        Image.fromarray(blink).save(os.path.join(OUT, f'bilder/{NAME}-{file}blink.webp'), lossless=True, method=6)
    for o in (room, things):
        for m in o.data.materials:
            for n in [n for n in m.node_tree.nodes if n.type in ('TEX_IMAGE', 'UVMAP')]: m.node_tree.nodes.remove(n)
    bpy.ops.object.select_all(action='DESELECT')
    pieces = split(things)
    for o in [room] + pieces: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'modeller/{NAME}.glb'), use_selection=True, export_normals=False, export_yup=True, export_image_format='NONE')
    json.dump({'map': fingerprint(), 'boxes': boxes}, open(os.path.join(OUT, f'rom/{NAME}.json'), 'w'), separators=(',', ':'))
    for o in [room] + pieces: print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'trekanter')


if __name__ == '__main__': main()
