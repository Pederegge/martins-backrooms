"""Bygger plasmablasteren: kort, tykk og kantete, med slitt panser, ribbet foregrep og et buet magasin fullt av plasma.

Løpet peker langs Y, og hånden er i origo. Alt som gløder, ligger i delen Plasma og males av spillet.
Kjør: python lag_blaster.py <blaster.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f

OUT = os.path.abspath(sys.argv[1])
SIZE = 1024
PARTS = ['Kropp', 'Lop', 'LukeL', 'LukeR', 'Avtrekker']  # delene som kan bevege seg hver for seg
PAINT, STEEL, BLACK, BRONZE, RUBBER = (0.050, 0.085, 0.135), (0.150, 0.155, 0.170), (0.045, 0.047, 0.054), (0.42, 0.22, 0.09), (0.030, 0.031, 0.034)
AXIS = 0.088  # så høyt over hånden løpet ligger

made = {name: [] for name in PARTS}
glowing = []


def keep(o, colour, part='Kropp', bevel=0.003, segments=1):
    """Avfaser kantene og husker fargen og hvilken del formen hører til."""
    if bevel:
        m = o.modifiers.new('Kant', 'BEVEL')
        m.width, m.segments, m.limit_method, m.angle_limit = bevel, segments, 'ANGLE', 0.6
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=m.name)
    if colour is None:
        glowing.append(o)
        return o
    layer = o.data.attributes.new('farge', 'FLOAT_COLOR', 'CORNER')
    layer.data.foreach_set('color', np.tile([*colour, 1], len(o.data.loops)).astype(np.float32))
    made[part].append(o)
    return o


def solid(points, faces):
    mesh = bpy.data.meshes.new('Form')
    mesh.from_pydata([tuple(p) for p in points], [], faces)
    mesh.update()
    o = bpy.data.objects.new('Form', mesh)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for other in bpy.context.selected_objects:
        other.select_set(False)
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def side(points, wide, x=0, taper=1):
    """En form i sideriss, punkter (fram, opp), trukket ut til siden."""
    n = len(points)
    v = [(x - wide / 2, *p) for p in points] + [(x + wide / 2, *p) for p in points]
    return solid(v, [list(range(n)), list(range(2 * n - 1, n - 1, -1)), *[[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]])


def box(at, size, turn=(0, 0, 0)):
    x, y, z = (s / 2 for s in size)
    o = side([(-y, -z), (y, -z), (y, z), (-y, z)], 2 * x)
    o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(turn[2], 4, 'Z') @ Matrix.Rotation(turn[1], 4, 'Y') @ Matrix.Rotation(turn[0], 4, 'X'))
    return o


def ring(rows, parts=24, at=(0, 0, 0), along='Y', closed=True):
    """Dreid form. rows er (radius, fram). Er den lukket, går siste rad tilbake til den første."""
    v = [(r * cos(2 * pi * (i + 0.5) / parts), y, r * sin(2 * pi * (i + 0.5) / parts)) for r, y in rows for i in range(parts)]
    n = len(rows)
    faces = [[k * parts + i, k * parts + (i + 1) % parts, ((k + 1) % n) * parts + (i + 1) % parts, ((k + 1) % n) * parts + i] for k in range(n if closed else n - 1) for i in range(parts)]
    if not closed:
        faces += [list(range(parts)), list(range((n - 1) * parts, n * parts))]
    o = solid(v, faces)
    if along == 'X':
        o.data.transform(Matrix.Rotation(-pi / 2, 4, 'Z'))
    o.data.transform(Matrix.Translation(at))
    return o


def rod(radius, start, end, parts=16, at=(0, 0, 0), along='Y'):
    return ring([(radius, start), (radius, end)], parts, at, along, closed=False)


def pipe(points, radius):
    curve = bpy.data.curves.new('Slange', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = '3D', radius, 2, 6
    line = curve.splines.new('BEZIER')
    line.bezier_points.add(len(points) - 1)
    for b, p in zip(line.bezier_points, points):
        b.co, b.handle_left_type, b.handle_right_type = p, 'AUTO', 'AUTO'
    o = bpy.data.objects.new('Slange', curve)
    bpy.context.scene.collection.objects.link(o)
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    out = bpy.data.objects.new('Slange', mesh)
    bpy.context.scene.collection.objects.link(out)
    return out


def body():
    keep(side([(-0.13, 0.045), (-0.145, 0.07), (-0.145, 0.118), (-0.12, 0.146), (0.185, 0.146), (0.212, 0.128), (0.212, 0.052), (0.13, 0.036), (-0.05, 0.030)], 0.060), BLACK, bevel=0.005)
    # Bakstykket: en tung blokk av bart stål med en stor bolt på hver side.
    keep(side([(-0.125, 0.052), (-0.185, 0.060), (-0.205, 0.078), (-0.205, 0.120), (-0.172, 0.152), (-0.098, 0.152), (-0.098, 0.118), (-0.125, 0.098)], 0.076), STEEL, bevel=0.006)
    keep(box((0, -0.208, 0.098), (0.050, 0.012, 0.040)), RUBBER, bevel=0.003)
    for m in (-1, 1):
        keep(ring([(0.017, 0), (0.017, 0.006), (0.011, 0.006), (0.011, 0.003), (0.0001, 0.003), (0.0001, 0)], 20, (m * 0.038 - (0.006 if m < 0 else 0), -0.160, 0.106), 'X'), STEEL, bevel=0.001)
        keep(box((m * 0.0415, -0.160, 0.106), (0.004, 0.019, 0.004), (0.6, 0, 0)), BLACK, bevel=0.0008)
        # Sideplaten i malt panser, med et trappetrinn nedover foran.
        keep(side([(-0.088, 0.070), (-0.088, 0.128), (-0.074, 0.140), (0.176, 0.140), (0.196, 0.124), (0.196, 0.097), (0.052, 0.097), (0.030, 0.064), (-0.076, 0.062)], 0.010, m * 0.033), PAINT, bevel=0.0025)
        keep(side([(0.070, 0.106), (0.075, 0.130), (0.150, 0.130), (0.160, 0.122), (0.160, 0.106)], 0.006, m * 0.0385), STEEL, bevel=0.0018)
        for y, z in ((0.184, 0.128), (0.184, 0.104), (0.060, 0.104), (0.060, 0.132), (0.022, 0.072), (-0.078, 0.071), (-0.078, 0.128)):
            keep(rod(0.0048, 0, 0.004, 6, (m * 0.0375 - (0.004 if m < 0 else 0), y, z), 'X'), STEEL, bevel=0.0008)
        # Plasmaet koker bak skrå stålribber.
        keep(box((m * 0.0302, 0.126, 0.075), (0.004, 0.142, 0.026)), None, bevel=0)
        for z in (0.0595, 0.0915):
            keep(box((m * 0.034, 0.126, z), (0.009, 0.150, 0.0065)), STEEL, bevel=0.0018)
        for i in range(6):
            keep(box((m * 0.0335, 0.062 + i * 0.0265, 0.0755), (0.009, 0.0085, 0.036), (-0.42, 0, 0)), BLACK if i % 2 else STEEL, bevel=0.0018)
        # Glødende sprekker under lukene.
        for i in range(4):
            keep(box((m * 0.0375, -0.052 + i * 0.019, 0.102), (0.0025, 0.0075, 0.030), (-0.3, 0, 0)), None, bevel=0)
        # Slangene fra bakstykket til kammeret.
        keep(pipe([(m * 0.036, -0.128, 0.066), (m * 0.050, -0.092, 0.045), (m * 0.047, -0.02, 0.040), (m * 0.034, 0.048, 0.058)], 0.0062), RUBBER, bevel=0)
        for p, r in (((m * 0.041, -0.114, 0.056), 0.0088), ((m * 0.040, 0.030, 0.049), 0.0088)):
            keep(rod(r, -0.006, 0.006, 10, p), BRONZE, bevel=0.0015)
    # Skinna på toppen, med siktekornet foran.
    keep(box((0, 0.030, 0.1495), (0.030, 0.260, 0.009)), BLACK, bevel=0.002)
    for i in range(11):
        keep(box((0, -0.085 + i * 0.0205, 0.1565), (0.026, 0.0110, 0.008)), BLACK, bevel=0.0018)
    keep(side([(0.155, 0.150), (0.160, 0.172), (0.178, 0.192), (0.190, 0.192), (0.190, 0.150)], 0.012), STEEL, bevel=0.002)
    keep(side([(-0.125, 0.150), (-0.118, 0.170), (-0.095, 0.170), (-0.085, 0.152)], 0.044), STEEL, bevel=0.003)
    keep(box((0, -0.106, 0.171), (0.012, 0.040, 0.012)), BLACK, bevel=0.001)
    # Foregrepet: fem tykke ribber.
    keep(side([(0.140, 0.052), (0.140, 0.002), (0.152, -0.012), (0.246, -0.012), (0.262, 0.002), (0.262, 0.052)], 0.056), RUBBER, bevel=0.008, segments=3)
    for i in range(5):
        keep(side([(0.150 + i * 0.0225, 0.046), (0.150 + i * 0.0225, -0.012), (0.155 + i * 0.0225, -0.019), (0.160 + i * 0.0225, -0.019), (0.164 + i * 0.0225, -0.012), (0.164 + i * 0.0225, 0.046)], 0.072), BLACK, bevel=0.004)
    keep(side([(0.136, 0.058), (0.136, 0.042), (0.268, 0.042), (0.268, 0.058)], 0.079), STEEL, bevel=0.003)
    # Kassen magasinet står i.
    keep(side([(0.050, 0.060), (0.046, 0.004), (0.054, -0.008), (0.130, -0.008), (0.136, 0.004), (0.136, 0.060)], 0.070), STEEL, bevel=0.004)
    for m in (-1, 1):
        keep(box((m * 0.036, 0.091, 0.026), (0.006, 0.050, 0.030)), BLACK, bevel=0.002)
        keep(rod(0.0085, 0, 0.007, 14, (m * 0.038 - (0.007 if m < 0 else 0), 0.070, 0.026), 'X'), BRONZE, bevel=0.0015)
    # Magasinet buer framover. Vinduene viser plasmaet som er igjen.
    curve = [(0.092 + 0.075 * (1 - cos(a)), 0.000 - 0.175 * sin(a)) for a in np.linspace(0, 1.0, 9)]
    ways = [Vector((b[0] - a[0], b[1] - a[1])).normalized() for a, b in zip([curve[0], *curve[:-2]], curve[1:])]
    ways = [ways[0], *ways][:9]
    def strip(back, front, wide, x, first=0, last=8, **more):
        lines = [[(p[0] - w.y * k, p[1] + w.x * k) for p, w in list(zip(curve, ways))[first:last + 1]] for k in (back, front)]
        return keep(side(lines[0] + lines[1][::-1], wide, x), **more)
    strip(-0.031, 0.031, 0.044, 0, colour=STEEL, bevel=0.004)
    for m in (-1, 1):
        for back, front in ((-0.019, -0.007), (0.007, 0.019)):
            strip(back, front, 0.003, m * 0.0222, 1, 6, colour=None, bevel=0)
        strip(-0.0045, 0.0045, 0.008, m * 0.021, 0, 7, colour=BLACK, bevel=0.0015)
        for k in (-0.026, 0.026):
            strip(k - 0.0035, k + 0.0035, 0.007, m * 0.021, 0, 7, colour=BLACK, bevel=0.0015)
        for i in (2, 4, 6):
            p, w = curve[i], ways[i]
            o = box((0, 0, 0), (0.0045, 0.052, 0.0055))
            o.data.transform(Matrix.Translation((m * 0.0238, *p)) @ Matrix.Rotation(np.arctan2(w.y, w.x) + pi / 2, 4, 'X'))
            keep(o, BLACK, bevel=0.0012)
    p, w = curve[-1], ways[-1]
    tilt = Matrix.Translation((0, *p)) @ Matrix.Rotation(np.arctan2(w.y, w.x) + pi / 2, 4, 'X')
    foot = box((0, 0, 0), (0.054, 0.076, 0.016)); foot.data.transform(tilt); keep(foot, BLACK, bevel=0.003)
    for i in range(5):
        tooth = box((0, -0.028 + i * 0.014, -0.010), (0.050, 0.008, 0.010)); tooth.data.transform(tilt); keep(tooth, STEEL, bevel=0.0018)
    # Grepet hånden holder i, og bøylen foran avtrekkeren.
    keep(side([(0.022, 0.036), (0.016, 0.010), (0.021, -0.008), (0.006, -0.026), (0.010, -0.040), (-0.006, -0.056), (-0.004, -0.070), (-0.018, -0.084), (-0.016, -0.100), (-0.062, -0.100), (-0.066, -0.088), (-0.034, 0.000), (-0.040, 0.036)], 0.036), RUBBER, bevel=0.006, segments=3)
    keep(side([(-0.012, -0.098), (-0.012, -0.110), (-0.072, -0.110), (-0.074, -0.094)], 0.042), STEEL, bevel=0.003)
    keep(side([(0.014, 0.004), (0.014, -0.004), (0.022, -0.012), (0.050, -0.012), (0.050, -0.004), (0.026, -0.004), (0.022, 0.004)], 0.014), STEEL, bevel=0.0015)
    # De små rørene over og under løpet.
    keep(ring([(0.006, 0.200), (0.0125, 0.200), (0.0125, 0.258), (0.0105, 0.262), (0.006, 0.262)], 14, (0, 0, 0.134)), STEEL, bevel=0.0012)
    keep(box((0, 0.285, 0.026), (0.022, 0.050, 0.016)), BLACK, bevel=0.003)
    keep(rod(0.007, 0.262, 0.322, 12, (0, 0, 0.026)), STEEL, bevel=0.0015)


def barrel():
    """Løpet og den tunge munningen. De slår bakover for hvert skudd."""
    at = (0, 0, AXIS)
    keep(ring([(0.026, 0.190), (0.034, 0.190), (0.034, 0.262), (0.026, 0.262)], 24, at), BLACK, 'Lop', bevel=0.001)
    for y in (0.222, 0.238):
        keep(ring([(0.030, y), (0.0385, y), (0.0385, y + 0.007), (0.030, y + 0.007)], 24, at), BRONZE, 'Lop', bevel=0.0015)
    keep(ring([(0.0285, 0.255), (0.045, 0.255), (0.050, 0.264), (0.050, 0.336), (0.044, 0.346), (0.0345, 0.346), (0.0285, 0.336)], 8, at), STEEL, 'Lop', bevel=0.003)
    keep(ring([(0.047, 0.270), (0.0535, 0.270), (0.0535, 0.279), (0.047, 0.279)], 8, at), BLACK, 'Lop', bevel=0.002)
    # Åpningene på siden av munningen, der det gløder ut.
    for m in (-1, 1):
        for y in (0.299, 0.322):
            keep(ring([(0.0065, 0), (0.0115, 0), (0.0115, 0.005), (0.0065, 0.005)], 14, (m * 0.0455 - (0.005 if m < 0 else 0), y, AXIS), 'X'), BLACK, 'Lop', bevel=0.0012)
            keep(rod(0.0070, 0, 0.003, 12, (m * 0.0462 - (0.003 if m < 0 else 0), y, AXIS), 'X'), None, bevel=0)
    keep(rod(0.0288, 0.250, 0.300, 20, at), None, bevel=0)


def small():
    for m, name in ((-1, 'LukeL'), (1, 'LukeR')):
        for i in range(4):
            keep(box((m * 0.0405, -0.052 + i * 0.019, 0.102), (0.005, 0.0150, 0.036), (-0.3, m * 0.12, 0)), BLACK, name, bevel=0.0018)
    keep(side([(0.030, 0.034), (0.026, 0.012), (0.034, -0.001), (0.039, 0.000), (0.034, 0.014), (0.040, 0.034)], 0.010), STEEL, 'Avtrekker', bevel=0.002)


def join(objects, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    return o


def bake(o, image, wire, samples=16):
    """Baker en verdi til et bilde og svarer med tallene."""
    for m in o.data.materials:
        tree = m.node_tree
        tree.links.new(wire(tree), tree.nodes['Lys'].inputs['Color'])
    bpy.context.scene.cycles.samples = samples
    bpy.ops.object.bake(type='EMIT', margin=6)
    out = np.empty(SIZE * SIZE * 4, np.float32)
    image.pixels.foreach_get(out)
    return out.reshape(-1, 4)[:, :3].copy()


def wear(o):
    """Farge, slitte kanter, skitt i krokene og riper, malt i et bilde."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    image = bpy.data.images.new('Blaster', SIZE, SIZE, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        nodes.clear()
        light, out, target = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeTexImage')
        light.name = 'Lys'
        links.new(light.outputs[0], out.inputs[0])
        target.image = image
        nodes.active = target

    def colour(tree):
        n = tree.nodes.new('ShaderNodeVertexColor')
        n.layer_name = 'farge'
        return n.outputs['Color']

    def place(tree):
        n = tree.nodes.new('ShaderNodeNewGeometry')
        return n.outputs['Position']

    def edge(tree):
        bevel, geometry, dot = tree.nodes.new('ShaderNodeBevel'), tree.nodes.new('ShaderNodeNewGeometry'), tree.nodes.new('ShaderNodeVectorMath')
        bevel.samples, dot.operation = 12, 'DOT_PRODUCT'
        bevel.inputs['Radius'].default_value = 0.0045
        tree.links.new(bevel.outputs[0], dot.inputs[0])
        tree.links.new(geometry.outputs['True Normal'], dot.inputs[1])
        return dot.outputs['Value']

    def shadow(tree):
        n = tree.nodes.new('ShaderNodeAmbientOcclusion')
        n.samples = 16
        n.inputs['Distance'].default_value = 0.035
        return n.outputs['AO']

    base = bake(o, image, colour, 1)
    p = bake(o, image, place, 1)
    worn = 1 - np.clip(bake(o, image, edge)[:, 0], 0, 1)
    ao = bake(o, image, shadow)[:, 0]
    q = p.copy()
    q[:, 0] *= 1.0
    coarse, fine, dust = f.noise(q * 1.0, 42, 3), f.noise(q + 3.1, 230, 2), f.noise(q + 9.7, 16, 2)
    norm = lambda a: (a - np.percentile(a, 2)) / (np.percentile(a, 98) - np.percentile(a, 2))
    coarse, fine, dust = (np.clip(norm(a), 0, 1) for a in (coarse, fine, dust))
    # Kantene er slitt ned til blankt stål, ujevnt.
    bright = f.smooth(0.03, 0.16, worn * (0.55 + 1.3 * coarse)) * (0.55 + 0.45 * fine)
    # Avskalling ute på flatene i det malte panseret.
    painted = np.clip((base[:, 2] - base[:, 0]) / 0.06, 0, 1)
    chips = f.smooth(0.80, 0.86, 0.75 * coarse + 0.25 * fine) * painted
    # Riper i lengden og på skrå.
    x, y, z = p.T
    lines = np.zeros(len(p))
    rng = np.random.default_rng(4)
    for _ in range(46):
        a, c = rng.uniform(-0.5, 0.5), rng.uniform(-0.05, 0.2)
        start = rng.uniform(-0.2, 0.3)
        d = np.abs((z - c) * cos(a) - (y - start) * sin(a))
        t = (y - start) * cos(a) + (z - c) * sin(a)
        lines = np.maximum(lines, f.smooth(0.0007, 0.0002, d) * f.smooth(0, 0.004, t) * f.smooth(rng.uniform(0.015, 0.06), 0.012, t) * (np.sign(x) == rng.choice([-1, 1])))
    # Tre dype klomerker i panseret på begge sider. Våpenet har vært i kamp før.
    claws = np.zeros(len(p))
    for i in range(3):
        mid = -0.040 + 0.016 * i + 0.55 * (z - 0.10) + 0.0010 * np.sin(z * 420 + 2 * i)
        w = 0.0024 * np.clip(1 - np.abs((z - 0.103 + 0.004 * i) / 0.034) ** 3, 0, 1)
        claws = np.maximum(claws, f.smooth(w + 0.0006, w - 0.0004, np.abs(y - 0.063 - mid)) * (w > 0.0002) * painted)
    metal = np.array([0.50, 0.51, 0.54])
    stain = f.smooth(0.35, 0.75, dust)
    colour_ = base * ((0.62 + 0.6 * coarse) * (1 - 0.45 * stain))[:, None]
    much = np.clip(bright + 0.85 * chips + 0.5 * lines, 0, 1)[:, None]
    colour_ = colour_ * (1 - much) + metal * (0.6 + 0.6 * fine)[:, None] * much
    colour_ = colour_ * (1 - claws[:, None]) + np.array([0.62, 0.60, 0.58]) * (0.35 + 0.8 * fine)[:, None] * claws[:, None]
    # Olje og sot i krokene, og litt rust der det har samlet seg vann.
    dark = np.clip(ao, 0, 1) ** 1.5
    rust = f.smooth(0.62, 0.9, dust) * f.smooth(0.9, 0.5, ao) * 0.55
    colour_ = colour_ * (1 - rust[:, None]) + np.array([0.16, 0.075, 0.035]) * rust[:, None]
    soot = f.smooth(0.30, 0.345, y) * 0.65  # svidd ytterst på munningen
    colour_ *= (0.10 + 0.90 * dark)[:, None] * (1 - soot * (0.5 + 0.5 * coarse))[:, None]
    out = bpy.data.images.new('Blasterfarge', SIZE, SIZE)
    srgb = np.where(colour_ < 0.0031308, colour_ * 12.92, 1.055 * np.clip(colour_, 1e-6, 1) ** (1 / 2.4) - 0.055)
    out.pixels.foreach_set(np.concatenate([np.clip(srgb, 0, 1), np.ones((len(srgb), 1))], 1).astype(np.float32).ravel())
    out.pack()
    return out


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    body()
    barrel()
    small()
    objects = []
    for name in PARTS:
        o = join(made[name], name)
        o.data.materials.clear()
        o.data.materials.append(bpy.data.materials.new(name))
        o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
        objects.append(o)
    plasma = join(glowing, 'Plasma')
    plasma.data.materials.append(bpy.data.materials.new('Plasma'))
    whole = join(objects, 'Blaster')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    whole.data.shade_smooth()
    bpy.ops.object.shade_smooth_by_angle(angle=0.45)
    plasma.hide_render = True
    image = wear(whole)
    plasma.hide_render = False
    for m in whole.data.materials:
        tree = m.node_tree
        tree.nodes.clear()
        shader, out, picture = tree.nodes.new('ShaderNodeBsdfPrincipled'), tree.nodes.new('ShaderNodeOutputMaterial'), tree.nodes.new('ShaderNodeTexImage')
        picture.image = image
        shader.inputs['Roughness'].default_value, shader.inputs['Metallic'].default_value = 0.42, 0.6
        tree.links.new(picture.outputs[0], shader.inputs['Base Color'])
        tree.links.new(shader.outputs[0], out.inputs[0])
    glow = plasma.data.materials[0]
    glow.use_nodes = True
    glow.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (0.2, 0.75, 1, 1)
    glow.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3
    whole.data.attributes.remove(whole.data.attributes['farge'])
    bpy.ops.object.select_all(action='DESELECT')
    whole.select_set(True)
    bpy.context.view_layer.objects.active = whole
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.separate(type='MATERIAL')
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o != plasma:
            used = o.data.materials[o.data.polygons[0].material_index].name if len(o.data.materials) > 1 else o.data.materials[0].name
            o.name = o.data.name = used
    print({o.name: len(o.data.polygons) for o in bpy.data.objects})
    for spare in [i for i in bpy.data.images if i.name == 'Blaster']:
        bpy.data.images.remove(spare)
    bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)


if __name__ == '__main__':
    main()
