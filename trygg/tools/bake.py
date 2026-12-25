"""Bygger rommet og regner ut hvordan lyset faller, med Blender.

Lyset lagres som et bilde (lightmap.webp), så brillene slipper å regne på det.
Kjør: python bake.py ../room [prøver per punkt]
Trenger: pip install bpy numpy scipy opencv-python-headless
"""
import json
import sys

import bpy
import cv2
import numpy as np
from scipy.ndimage import map_coordinates

OUT = sys.argv[1]
SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 256
SIZE = 2048       # lysbildets bredde og høyde
BAKE = SIZE // 2  # lyset er mykt, så det regnes ut i halv størrelse
PAD = 4           # luft mellom flatene i lysbildet
H = 2.7           # takhøyde
R = 7.2           # halve rommets bredde

# Vegger som [x fra, x til, y fra, y til] i meter. Spilleren står i (0, 0) og ser mot +y.
WALLS = [
    [-2.4, 2.24, 3.0, 3.24],    # foran, her henger skiltet
    [2.0, 2.24, 3.24, 5.4],
    [3.36, 3.6, -1.2, 2.0],     # til høyre
    [3.6, 5.6, 1.76, 2.0],
    [-3.6, 0.0, -3.84, -3.6],   # bak
    [-0.24, 0.0, -5.6, -3.84],
    [1.8, 5.0, -4.2, -3.96],
    [-5.4, -5.16, -2.4, 1.2],   # langt til venstre
    [-5.16, -4.0, 4.2, 4.44],
]
PILLARS = [[-3.3, 0.9], [-3.3, -1.7], [4.9, -1.9], [-4.6, -5.4]]
for px, py in PILLARS:
    WALLS.append([px - 0.24, px + 0.24, py - 0.24, py + 0.24])

# Lamper som [x, y, styrke]. Hjørnene uten lampe blir mørke.
LAMPS = [[0, 0, 1.0], [-4.2, -0.6, 0.55], [-3.6, 5.4, 0.35], [4.8, 4.8, 0.5], [1.2, -5.4, 0.45], [5.4, -1.2, 0.3]]

quads = []  # hver flate: materiale, hjørne, to kanter, og hvor mye av teksturen som dekkes


def quad(material, corner, u, v, uv0, uv1):
    quads.append(dict(m=material, c=np.array(corner, float), u=np.array(u, float), v=np.array(v, float), a=uv0, b=uv1))


def wall_face(x0, y0, x1, y1):
    """Veggflate fra (x0, y0) til (x1, y1). Fremsiden er til venstre for retningen."""
    d = np.array([x1 - x0, y1 - y0], float)
    length = np.hypot(*d)
    d /= length
    n = np.array([-d[1], d[0]])
    # Tapetet starter et nytt sted på hver vegg, så mønsteret ikke gjentar seg synlig.
    start = (len(quads) * 0.375) % 1
    quad('wallpaper', [x1, y1, 0], [x0 - x1, y0 - y1, 0], [0, 0, H], (start, 0), (start + length / 2.4, 1))
    t, h = 0.014, 0.11
    a = np.array([x1, y1]) + (n + d) * t
    b = np.array([x0, y0]) + (n - d) * t
    quad('trim', [*a, 0], [*(b - a), 0], [0, 0, h], (0, 0), (1, 1))
    quad('trim', [*a, h], [*(b - a), 0], [*(-n * t), 0], (0, 0), (1, 1))


for x0, x1, y0, y1 in WALLS:
    wall_face(x1, y0, x0, y0)
    wall_face(x1, y1, x1, y0)
    wall_face(x0, y1, x1, y1)
    wall_face(x0, y0, x0, y1)
wall_face(-R, -R, R, -R)
wall_face(R, -R, R, R)
wall_face(R, R, -R, R)
wall_face(-R, R, -R, -R)
quad('carpet', [-R, -R, 0], [2 * R, 0, 0], [0, 2 * R, 0], (0, 0), (2 * R / 1.2, 2 * R / 1.2))
quad('ceiling', [-R, R, H], [2 * R, 0, 0], [0, -2 * R, 0], (0, 0), (2 * R / 2.4, 2 * R / 2.4))
for x, y, power in LAMPS:
    quad('lamp', [x - 0.6, y + 0.3, H - 0.004], [1.2, 0, 0], [0, -0.6, 0], (0, 0), (1, 1))
    quads[-1]['power'] = power


# --- Plass til hver flate i lysbildet ---

def pack(density):
    x = y = row = 0
    for q in sorted(quads, key=lambda q: -np.linalg.norm(q['v'])):
        w = max(4, int(np.linalg.norm(q['u']) * density) // 2 * 2)
        h = max(4, int(np.linalg.norm(q['v']) * density) // 2 * 2)
        if x + w + 2 * PAD > SIZE:
            x, y, row = 0, y + row, 0
        q['rect'] = (x + PAD, y + PAD, w, h)
        x += w + 2 * PAD
        row = max(row, h + 2 * PAD)
        if x > SIZE or y + row > SIZE:
            return False
    return True


density = 120
while not pack(density):
    density -= 1
print('punkter per meter i lysbildet:', density)


# --- Blender ---

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 8
scene.cycles.sample_clamp_indirect = 3
target = bpy.data.images.new('lys', BAKE, BAKE, float_buffer=True, alpha=False)
target.colorspace_settings.name = 'Non-Color'

names = ['wallpaper', 'trim', 'carpet', 'ceiling']
colours = dict(wallpaper=(0.60, 0.46, 0.13), trim=(0.45, 0.36, 0.14), carpet=(0.27, 0.19, 0.07), ceiling=(0.66, 0.61, 0.45))


def material(name, colour, power=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    shader = nodes.new('ShaderNodeBsdfDiffuse' if power is None else 'ShaderNodeEmission')
    shader.inputs['Color'].default_value = (*colour, 1)
    if power is not None:
        shader.inputs['Strength'].default_value = power
    links.new(shader.outputs[0], output.inputs['Surface'])
    image = nodes.new('ShaderNodeTexImage')
    image.image = target
    nodes.active = image
    return m


def mesh(name, items, mats):
    vertices, faces, slots, uvs = [], [], [], []
    for q in items:
        c, u, v = q['c'], q['u'], q['v']
        n = len(vertices)
        vertices += [c, c + u, c + u + v, c + v]
        faces.append((n, n + 1, n + 2, n + 3))
        slots.append(names.index(q['m']) if q['m'] in names else 0)
        x, y, w, h = q['rect']
        uvs += [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(p) for p in vertices], [], faces)
    layer = data.uv_layers.new(name='lys')
    for i, (a, b) in enumerate(uvs):
        layer.data[i].uv = (a / SIZE, b / SIZE)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    for m in mats:
        data.materials.append(m)
    for polygon, slot in zip(data.polygons, slots):
        polygon.material_index = slot
    return obj


solid = [q for q in quads if q['m'] != 'lamp']
room = mesh('rom', solid, [material(n, colours[n]) for n in names])
for i, q in enumerate(q for q in quads if q['m'] == 'lamp'):
    mesh(f'lampe{i}', [q], [material(f'lampe{i}', (1.0, 0.90, 0.66), 30 * q['power'])])

bpy.context.view_layer.objects.active = room
room.select_set(True)
scene.render.bake.margin = PAD // 2
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=PAD // 2, use_clear=True)
pixels = np.empty(BAKE * BAKE * 4, np.float32)
target.pixels.foreach_get(pixels)
light = pixels.reshape(BAKE, BAKE, 4)[..., :3].copy()

# Fjern korn, en flate om gangen, så lys ikke lekker mellom flater.
for q in solid:
    x, y, w, h = (k // 2 for k in q['rect'])
    part = light[y:y + h, x:x + w]
    if min(w, h) > 8:
        part = cv2.GaussianBlur(cv2.medianBlur(part.copy(), 3), (0, 0), 0.9)
    m = PAD // 2
    light[y - m:y + h + m, x - m:x + w + m] = np.pad(part, ((m, m), (m, m), (0, 0)), 'edge')
light = cv2.resize(light, (SIZE, SIZE), interpolation=cv2.INTER_LINEAR)


# --- Fukt og skitt som ikke gjentar seg ---

lattice = np.random.default_rng(3).random((64, 64, 64))


def cloud(p, scale):
    """Mykt støymønster i rommet, mellom 0 og 1."""
    total = 0
    for octave, weight in enumerate((0.55, 0.3, 0.15)):
        total = total + weight * map_coordinates(lattice, p * scale * 2 ** octave + 31, order=1, mode='grid-wrap')
    return total


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


for q in solid:
    x, y, w, h = q['rect']
    s = (np.arange(-PAD, w + PAD) + 0.5) / w
    t = (np.arange(-PAD, h + PAD) + 0.5) / h
    p = (q['c'][:, None, None] + q['u'][:, None, None] * s[None, None, :] + q['v'][:, None, None] * t[None, :, None])
    if q['m'] == 'wallpaper':
        height = p[2]
        streaks = cloud(p * np.array([1, 1, 0.06])[:, None, None], 5.0)
        dirt = 1 - 0.30 * smooth(0.50, 0.72, cloud(p, 0.9))
        dirt *= 1 - 0.32 * smooth(0.52, 0.75, streaks) * smooth(0.6, 2.7, height)
        dirt *= 1 - 0.30 * smooth(0.55, 0.0, height + 0.5 * (cloud(p, 2.5) - 0.5))
    elif q['m'] == 'carpet':
        dirt = (1 - 0.50 * smooth(0.52, 0.66, cloud(p, 0.55))) * (1 - 0.15 * smooth(0.4, 0.7, cloud(p, 2.2)))
    elif q['m'] == 'ceiling':
        c = cloud(p, 0.8)
        dirt = 1 - 0.28 * smooth(0.60, 0.66, c) * (1 - 0.45 * smooth(0.67, 0.74, c))
    else:
        dirt = np.ones(p.shape[1:])
    # Fukt er brunere enn tapetet, så blått dempes mest.
    stain = np.stack([dirt ** 0.8, dirt, dirt ** 1.35], -1)
    light[y - PAD:y + h + PAD, x - PAD:x + w + PAD] *= stain

# Lyse områder flates mykt ut i stedet for å brenne ut.
light = 1 - np.exp(-light * 1.0)
srgb = np.where(light < 0.0031308, light * 12.92, 1.055 * np.maximum(light, 1e-6) ** (1 / 2.4) - 0.055)
srgb = srgb * 255 + np.random.default_rng(1).uniform(-0.5, 0.5, srgb.shape)
cv2.imwrite(f'{OUT}/lightmap.webp', np.clip(srgb[::-1, :, ::-1], 0, 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 94])


# --- Geometrien til spillet. Blender har z opp, Three.js har y opp. ---

parts = {}
for q in quads:
    part = parts.setdefault(q['m'], dict(position=[], uv=[], uv1=[], index=[]))
    n = len(part['position']) // 3
    c, u, v = q['c'], q['u'], q['v']
    for p in (c, c + u, c + u + v, c + v):
        part['position'] += [round(float(p[0]), 4), round(float(p[2]), 4), round(float(-p[1]), 4)]
    (a0, b0), (a1, b1) = q['a'], q['b']
    part['uv'] += [round(float(k), 4) for k in (a0, b0, a1, b0, a1, b1, a0, b1)]
    x, y, w, h = q['rect']
    part['uv1'] += [round(k / SIZE, 6) for k in (x, y, x + w, y, x + w, y + h, x, y + h)]
    part['index'] += [n, n + 1, n + 2, n, n + 2, n + 3]
    if q['m'] == 'lamp':
        part.setdefault('power', []).append(q['power'])
with open(f'{OUT}/room.json', 'w') as f:
    json.dump(parts, f, separators=(',', ':'))
