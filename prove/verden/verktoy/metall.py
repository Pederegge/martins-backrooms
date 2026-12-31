"""Verktøy for slitt metall: former med plate, skruer og rør, en maling som slites av på kantene, og baking til bilder.
Brukes av skip.py. Alt bygges i samme retninger som i spillet: x til høyre, y opp og z mot deg."""
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'


def rgb(code):
    """Fargekode til lineære tall."""
    c = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]


# Navn: farge, metall, ruhet, slitasje
PAINT = {
    'panel': ('#34383a', 0, .55, .8), 'grey': ('#6b6f6b', 0, .55, 1), 'warm': ('#85837a', 0, .5, 1), 'hull': ('#a3a49c', 0, .5, 1),
    'black': ('#17181a', 0, .6, .7), 'rubber': ('#121213', 0, .9, 0), 'leather': ('#1f1d1b', 0, .8, .15), 'seat': ('#4a4334', 0, .95, .1),
    'steel': ('#8d8f8e', 1, .35, .2), 'iron': ('#4a4b4b', 1, .5, .3), 'brass': ('#9a7a3c', 1, .38, .2),
    'red': ('#7c2417', 0, .5, 1), 'orange': ('#a8551c', 0, .5, 1), 'yellow': ('#b98a1e', 0, .5, 1), 'blue': ('#28465e', 0, .5, .8), 'green': ('#3c5a3f', 0, .5, .8),
    'banana': ('#d9a21f', 0, .42, .8), 'leaf': ('#2c5f3a', 0, .45, .8),
    'glass': ('#07090a', 0, .06, 0), 'hole': ('#050505', 0, 1, 0), 'foil': ('#8a6a35', 1, .3, .1),
    'stealth': ('#2a3038', .3, .46, .55), 'stealth2': ('#373f49', .3, .42, .55), 'stealth3': ('#1b2026', .25, .5, .45), 'seam': ('#08090b', .2, .6, .1), 'gold': ('#d9a21f', 0, .42, .7), 'visor': ('#6a3f0c', 1, .1, 0),
    'alien': ('#333a40', .7, .4, .6), 'alien2': ('#475058', .7, .36, .6), 'alien3': ('#23292d', .65, .46, .5), 'bone': ('#6b6654', .1, .5, .5),
    'dark': ('#3c4145', 1, .5, .55), 'mid': ('#575d61', 1, .45, .6), 'tile': ('#c3c6c1', 0, .4, .6), 'tile2': ('#a9adaa', 0, .45, .7), 'lamp': ('#dff6ee', 0, .5, 0),
}


def plates(kit, look, shapes, cuts=(), gap=.022, deep=.018, mirror=True, seam='seam', out=(0, 1, 0), looks=None, seed=1, dice=None):
    """Flate plater med mørke fuger rundt. shapes er lister med hjørner, cuts er plan (punkt, retning) som deler dem opp, og out er omtrent den veien platene vender.
    Med mirror lages de også på venstre side."""
    dice = dice or random.Random(seed)
    for side in (1, -1) if mirror else (1,):
        flip = lambda p: (p[0] * side, p[1], p[2])
        part = bmesh.new()
        for shape in shapes:
            part.faces.new([part.verts.new(flip(p)) for p in shape])
        for at, way in cuts:
            bmesh.ops.bisect_plane(part, geom=part.verts[:] + part.edges[:] + part.faces[:], plane_co=flip(at), plane_no=flip(way), dist=1e-4)
        part.normal_update()
        bent = [f for f in part.faces if len(f.verts) > 3 and max(abs((v.co - f.verts[0].co).dot(f.normal)) for v in f.verts) > .06 * f.calc_area() ** .5]
        bmesh.ops.triangulate(part, faces=bent)
        part.normal_update()
        turn = kit.stack[-1]
        for f in part.faces:
            if f.calc_area() < 1e-4:
                continue
            ring = [turn @ v.co for v in f.verts]
            n = (turn.to_3x3() @ f.normal).normalized()
            if n.dot(turn.to_3x3() @ Vector(flip(out))) < 0:
                ring.reverse()
                n = -n
            middle = sum(ring, Vector()) / len(ring)

            def inset(far, lift=0.0):
                points = []
                for i, p in enumerate(ring):
                    a, b = (p - ring[i - 1]).normalized(), (ring[(i + 1) % len(ring)] - p).normalized()
                    na, nb = n.cross(a), n.cross(b)
                    points.append(p + (na + nb) * (far / max((na + nb).dot(na), .35)) + n * lift)
                return [kit.bm.verts.new(p) for p in points]
            g = min(gap, min((p - middle).length for p in ring) * .18)
            rows = [inset(0), inset(g * .5), inset(g, deep)]
            band = lambda low, high: [kit.bm.faces.new([low[i], low[(i + 1) % len(low)], high[(i + 1) % len(low)], high[i]]) for i in range(len(low))]
            kit._finish(band(rows[0], rows[1]), seam)
            kit._finish([*band(rows[1], rows[2]), kit.bm.faces.new(rows[2])], dice.choice(looks) if looks else look)
        part.free()


def matrix(at=(0, 0, 0), turn=(0, 0, 0)):
    x, y, z = (Matrix.Rotation(a, 4, k) for a, k in zip(turn, 'XYZ'))
    return Matrix.Translation(at) @ x @ y @ z


class Kit:
    """Samler former i ett nett. Bruk inside() for å bygge videre på en flate som står på skrå."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.paint = self.bm.faces.layers.float_vector.new('paint')
        self.kind = self.bm.faces.layers.float_vector.new('kind')
        self.glow = self.bm.faces.layers.float.new('glow')
        self.fine = self.bm.faces.layers.float.new('fine')
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.stack = [Matrix()]
        self.density = 1.0
        self.shade = np.random.default_rng(5)

    def inside(self, at=(0, 0, 0), turn=(0, 0, 0)):
        kit = self

        class Frame:
            def __enter__(self):
                kit.stack.append(kit.stack[-1] @ matrix(at, turn))

            def __exit__(self, *_):
                kit.stack.pop()
        return Frame()

    def _finish(self, faces, look, smooth=False, glow=0.0):
        code, metal, rough, wear = PAINT[look]
        vary = 1 + self.shade.uniform(-.07, .07)
        colour = Vector([c * vary for c in rgb(code)])
        for f in faces:
            f[self.paint] = colour
            f[self.kind] = Vector((metal, rough, wear))
            f[self.glow] = glow
            f[self.fine] = self.density
            f.smooth = smooth

    def _add(self, build, at, turn, look, bevel=0.0, steps=1, smooth=False, glow=0.0):
        part = bmesh.new()
        build(part)
        if bevel:
            bmesh.ops.bevel(part, geom=part.edges[:], offset=bevel, segments=steps, affect='EDGES', profile=.5)
        part.transform(self.stack[-1] @ matrix(at, turn))
        if (self.stack[-1]).determinant() < 0:
            bmesh.ops.reverse_faces(part, faces=part.faces[:])
        kept = {v: self.bm.verts.new(v.co) for v in part.verts}
        faces = [self.bm.faces.new([kept[v] for v in f.verts]) for f in part.faces]
        part.free()
        self._finish(faces, look, smooth, glow)
        return faces

    def box(self, look, size, at=(0, 0, 0), turn=(0, 0, 0), bevel=None, steps=1, **more):
        bevel = min(.004, min(size) * .25) if bevel is None else bevel

        def build(b):
            bmesh.ops.create_cube(b, size=1, matrix=Matrix.Diagonal((*size, 1)))
        return self._add(build, at, turn, look, bevel, steps, **more)

    def rod(self, look, r, length, at=(0, 0, 0), turn=(0, 0, 0), sides=12, top=None, bevel=0.0, **more):
        """Sylinder langs y."""
        def build(b):
            bmesh.ops.create_cone(b, cap_ends=True, segments=sides, radius1=r, radius2=r if top is None else top, depth=length, matrix=Matrix.Rotation(-math.pi / 2, 4, 'X'))
            if bevel:
                caps = [e for e in b.edges if all(abs(v.co.y) > length / 2 - 1e-5 for v in e.verts) and abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-5]
                bmesh.ops.bevel(b, geom=caps, offset=bevel, segments=2, affect='EDGES', profile=.5)
        more.setdefault('smooth', True)
        return self._add(build, at, turn, look, **more)

    def lathe(self, look, profile, at=(0, 0, 0), turn=(0, 0, 0), sides=24, **more):
        """Dreid form rundt y. profile er (radius, høyde) fra bunn til topp."""
        def build(b):
            rings = [[b.verts.new((r * math.cos(a * math.tau / sides), y, -r * math.sin(a * math.tau / sides))) for a in range(sides)] if r > 1e-6 else [b.verts.new((0, y, 0))] for r, y in profile]
            for low, high in zip(rings, rings[1:]):
                for i in range(sides):
                    j = (i + 1) % sides
                    face = [low[i % len(low)], low[j % len(low)], high[j % len(high)], high[i % len(high)]]
                    b.faces.new(list(dict.fromkeys(face)))
        more.setdefault('smooth', True)
        return self._add(build, at, turn, look, **more)

    def tube(self, look, points, r, sides=8, steps=4, **more):
        """Rør eller kabel gjennom punktene."""
        p = [Vector(v) for v in points]
        path = []
        for i in range(len(p) - 1):
            a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]
            for s in range(steps):
                t = s / steps
                path.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        path.append(p[-1])

        def build(b):
            side = None
            rings = []
            for i, at in enumerate(path):
                way = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
                side = (way.orthogonal() if side is None else side - way * side.dot(way)).normalized()
                up = way.cross(side)
                rings.append([b.verts.new(at + r * (math.cos(k * math.tau / sides) * side + math.sin(k * math.tau / sides) * up)) for k in range(sides)])
            for low, high in zip(rings, rings[1:]):
                for i in range(sides):
                    j = (i + 1) % sides
                    b.faces.new([low[i], low[j], high[j], high[i]])
        return self._add(build, (0, 0, 0), (0, 0, 0), look, smooth=True, **more)

    def screw(self, at, r=.0045, turn=(0, 0, 0), look='steel', spin=0.0):
        """Skrue med spor, med hodet mot z."""
        with self.inside(at, turn):
            self.rod(look, r, r * .7, turn=(math.pi / 2, 0, 0), sides=8, top=r * .8)
            self.box('hole', (r * 1.5, r * .35, r * .1), (0, 0, r * .37), (0, 0, spin), bevel=0)

    def plate(self, look, w, h, at=(0, 0, 0), deep=.008, inset=.014, r=.0045, bevel=.0025):
        """Panelplate med en skrue i hvert hjørne. Ligger i xy og vender mot z."""
        self.box(look, (w - .004, h - .004, deep), at, bevel=bevel)
        for sx in (-1, 1):
            for sy in (-1, 1):
                self.screw((at[0] + sx * (w / 2 - inset), at[1] + sy * (h / 2 - inset), at[2] + deep / 2), r, spin=self.shade.uniform(0, 3))

    def toggle(self, at, up=True, look='steel', size=1.0):
        """Vippebryter: mutter, og en arm som peker opp eller ned."""
        with self.inside(at):
            self.rod('steel', .0105 * size, .006 * size, (0, 0, .003 * size), (math.pi / 2, 0, 0), sides=6, smooth=False)
            self.rod('iron', .006 * size, .01 * size, (0, 0, .008 * size), (math.pi / 2, 0, 0), sides=8)
            with self.inside((0, 0, .01 * size), (-.5 if up else .5, 0, 0)):
                self.rod(look, .0026 * size, .026 * size, (0, 0, .012 * size), (math.pi / 2, 0, 0), sides=8, top=.0045 * size)

    def knob(self, at, r=.016, turn=0.0, look='black'):
        with self.inside(at, (0, 0, turn)):
            self.rod(look, r, .006, (0, 0, .003), (math.pi / 2, 0, 0), sides=20, top=r * .92)
            self.rod(look, r * .74, .02, (0, 0, .014), (math.pi / 2, 0, 0), sides=10, top=r * .66, smooth=False)
            self.box('tile', (r * .12, r * .66, .001), (0, r * .32, .0242), bevel=0)

    def object(self):
        mesh = bpy.data.meshes.new(self.name)
        bmesh.ops.recalc_face_normals(self.bm, faces=[])
        self.bm.to_mesh(mesh)
        o = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(o)
        mesh.set_sharp_from_angle(angle=math.radians(42))
        return o


# --- Skilt og urskiver ---

class Signs:
    """Et ark med tekst, urskiver og fareskilt. add() svarer med hvor på arket noe ligger."""

    def __init__(self, wide=1024, high=1024):
        self.size = wide
        self.high = high
        self.sheet = Image.new('RGBA', (wide, high), (0, 0, 0, 0))
        self.shelves = []   # hyller med (y, høyde, neste x)
        self.top = 2
        self.known = {}

    def place(self, picture):
        w, h = picture.size
        fits = [s for s in self.shelves if h <= s[1] <= h * 1.35 and s[2] + w + 3 <= self.size]
        if not fits:
            if self.top + h > self.high:
                raise ValueError('arket er fullt')
            fits = [[self.top, h, 2]]
            self.shelves += fits
            self.top += h + 3
        shelf = min(fits, key=lambda s: s[1])
        x, y = shelf[2], shelf[0]
        shelf[2] += w + 3
        self.sheet.paste(picture, (x, y))
        return (x / self.size, 1 - (y + h) / self.high, (x + w) / self.size, 1 - y / self.high), w / h

    def text(self, words, colour='#d8d6c8', back=None, high=30, pad=3):
        key = (words, colour, back, high)
        if key in self.known:
            return self.known[key]
        font = ImageFont.truetype(FONT, high)
        lines = words.split('\n')
        w = max(int(font.getlength(s)) for s in lines) + 2 * pad
        step = int(high * 1.05)
        im = Image.new('RGBA', (w + 2, step * len(lines) + 2 * pad), back or colour[:7] + '00')
        pen = ImageDraw.Draw(im)
        for i, s in enumerate(lines):
            pen.text((im.width / 2, pad + step * (i + .5)), s, colour, font, 'mm')
        im = im.resize((int(im.width * .86), im.height), Image.LANCZOS)
        self.known[key] = self.place(im)
        return self.known[key]

    def draw(self, key, w, h, paint, scale=3):
        if key not in self.known:
            im = Image.new('RGBA', (w * scale, h * scale), (0, 0, 0, 0))
            paint(ImageDraw.Draw(im), w * scale, h * scale)
            self.known[key] = self.place(im.resize((w, h), Image.LANCZOS))
        return self.known[key]


def stick(kit, sign, high, at, turn=(0, 0, 0), wide=None):
    """Limer et skilt på en flate. high er høyden i meter."""
    (u0, v0, u1, v1), ratio = sign
    w = (wide or high * ratio) / 2
    m = kit.stack[-1] @ matrix(at, turn)
    v = [kit.bm.verts.new(m @ Vector(p)) for p in ((-w, -high / 2, 0), (w, -high / 2, 0), (w, high / 2, 0), (-w, high / 2, 0))]
    f = kit.bm.faces.new(v)
    for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
        loop[kit.uv].uv = uv


# --- Malingen ---

def metal(chips=1.0, bevel=.003, dirt=.25, grain=1.0, nicks=1.0):
    """Én blanding for alt: farge fra flatene, bart metall på kantene, riper, og skitt i krokene."""
    m = bpy.data.materials.new('metall')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()

    def node(kind, inputs=None, **props):
        n = t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            if isinstance(v, bpy.types.NodeSocket):
                t.links.new(v, n.inputs[k])
            else:
                n.inputs[k].default_value = v
        return n

    def math_(op, a, b=0.0, clamp=False):
        return node('ShaderNodeMath', {0: a, 1: b}, operation=op, use_clamp=clamp).outputs[0]

    def ramp(v, a, b):
        return node('ShaderNodeMapRange', {'Value': v, 'From Min': a, 'From Max': b}, interpolation_type='SMOOTHSTEP').outputs[0]

    def noise(scale, stretch=(1, 1, 1), detail=4):
        at = node('ShaderNodeMapping', {'Vector': node('ShaderNodeTexCoord').outputs['Object'], 'Scale': stretch}).outputs[0]
        return node('ShaderNodeTexNoise', {'Vector': at, 'Scale': scale * grain, 'Detail': detail, 'Roughness': .6}).outputs[0]

    def mix(f, a, b, how='MIX'):
        return node('ShaderNodeMix', {0: f, 6: a, 7: b}, data_type='RGBA', blend_type=how).outputs[2]

    paint = node('ShaderNodeAttribute', attribute_name='paint').outputs['Color']
    kind = node('ShaderNodeSeparateXYZ', {0: node('ShaderNodeAttribute', attribute_name='kind').outputs['Vector']}).outputs
    glow = node('ShaderNodeAttribute', attribute_name='glow').outputs['Fac']
    soft = node('ShaderNodeBevel', {'Radius': bevel}, samples=6).outputs[0]
    wide = node('ShaderNodeBevel', {'Radius': bevel * 2.2}, samples=6).outputs[0]
    true = node('ShaderNodeNewGeometry').outputs['True Normal']
    bend = math_('SUBTRACT', 1.0, node('ShaderNodeVectorMath', {0: wide, 1: true}, operation='DOT_PRODUCT').outputs['Value'])
    ao = node('ShaderNodeAmbientOcclusion', {'Distance': dirt}, samples=8).outputs['AO']
    near = node('ShaderNodeAmbientOcclusion', {'Distance': dirt * .12}, samples=6).outputs['AO']
    big, small, patch = noise(6), noise(55), noise(2.2)
    # Kanter som har mistet malingen, hakk her og der, og lange riper.
    edge = math_('MULTIPLY', ramp(math_('ADD', bend, math_('MULTIPLY', math_('SUBTRACT', small, .5), .55)), .06, .16), near)
    nick = math_('MULTIPLY', ramp(small, .63, .66), math_('MULTIPLY', ramp(big, .52, .6), nicks))
    line = math_('MAXIMUM', ramp(noise(9, (1, 22, 22), 2), .69, .72), ramp(noise(9, (24, 1.5, 24), 2), .70, .73))
    line = math_('MULTIPLY', line, ramp(patch, .45, .6))
    bare = math_('MINIMUM', math_('MULTIPLY', math_('ADD', math_('ADD', edge, nick), math_('MULTIPLY', line, .5)), math_('MULTIPLY', kind[2], chips)), 1.0)
    colour = mix(math_('MULTIPLY', ramp(patch, .3, .75), .35), paint, mix(1.0, paint, (.62, .6, .55, 1), 'MULTIPLY'))
    colour = mix(bare, colour, mix(ramp(big, .45, .6), (.33, .33, .32, 1), (.17, .115, .08, 1)))
    # Skitten samler seg der støvkluten ikke kommer til.
    corner = math_('MULTIPLY', math_('SUBTRACT', 1.0, near), math_('ADD', .45, big))
    streak = math_('MULTIPLY', ramp(noise(5, (7, .5, 7)), .55, .75), .28)
    grime = math_('MINIMUM', math_('ADD', math_('MULTIPLY', corner, 1.5), streak), .85)
    colour = mix(grime, colour, mix(1.0, colour, (.2, .165, .125, 1), 'MULTIPLY'))
    shade = math_('ADD', .28, math_('MULTIPLY', ao, .72))
    colour = mix(1.0, colour, node('ShaderNodeCombineColor', {0: shade, 1: shade, 2: shade}).outputs[0], 'MULTIPLY')
    rough = math_('ADD', math_('ADD', math_('MULTIPLY', math_('SUBTRACT', 1.0, bare), kind[1]), math_('MULTIPLY', bare, .36)), math_('ADD', math_('MULTIPLY', math_('SUBTRACT', small, .5), .3), math_('MULTIPLY', grime, .4)), True)
    solid = math_('MAXIMUM', math_('MULTIPLY', kind[0], math_('SUBTRACT', 1.0, math_('MULTIPLY', grime, .6))), bare)
    data = node('ShaderNodeCombineColor', {0: glow, 1: rough, 2: solid}).outputs[0]
    bump = node('ShaderNodeBump', {'Height': math_('SUBTRACT', math_('MULTIPLY', small, .25), bare), 'Distance': .0006 / grain ** .5, 'Strength': .5, 'Normal': soft}).outputs[0]
    shiny = node('ShaderNodeBsdfDiffuse', {'Normal': bump})
    emit = node('ShaderNodeEmission')
    out = node('ShaderNodeOutputMaterial')
    image = node('ShaderNodeTexImage')

    def use(which):
        """Velger hva som bakes."""
        for link in list(out.inputs[0].links):
            t.links.remove(link)
        t.links.new(shiny.outputs[0] if which == 'form' else emit.outputs[0], out.inputs[0])
        if which != 'form':
            t.links.new({'farge': colour, 'data': data}[which], emit.inputs[0])
    return m, use, image


def cycles(samples):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.view_settings.view_transform = 'Standard'
    s.render.bake.margin = 6
    return s


def unwrap(objects, margin=.0015, angle=60):
    """Bretter ut alt på ett ark. Flater med høy fine får flere punkter."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, area_weight=0)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objects:
        mesh = o.data
        fine = np.empty(len(mesh.polygons), np.float32)
        mesh.attributes['fine'].data.foreach_get('value', fine)
        uv = np.empty(len(mesh.loops) * 2, np.float32)
        layer = mesh.uv_layers['UVMap'].data
        layer.foreach_get('uv', uv)
        each = np.empty(len(mesh.polygons), np.int32)
        mesh.polygons.foreach_get('loop_total', each)
        layer.foreach_set('uv', uv * np.repeat(np.repeat(fine, each), 2))
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margin, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')


def picture(image):
    a = np.empty(image.size[0] * image.size[1] * 4, np.float32)
    image.pixels.foreach_get(a)
    return Image.fromarray(np.uint8(np.clip(a.reshape(image.size[1], image.size[0], 4)[::-1, :, :3], 0, 1) * 255 + .5))


def bake(objects, paint, name, size, out, small=2, samples=8, high=None, reach=.3):
    """Baker farge, form og data. Med high bakes detaljene fra de formene over på objects."""
    m, use, target = paint
    s = cycles(samples)
    for o in (*objects, *(high or [])):
        o.data.materials.clear()
        o.data.materials.append(m)
    blank = None
    if high:
        blank = bpy.data.materials.new('ark')
        blank.use_nodes = True
        slot = blank.node_tree.nodes.new('ShaderNodeTexImage')
        blank.node_tree.nodes.active = slot
        for o in objects:
            o.data.materials.clear()
            o.data.materials.append(blank)
    else:
        slot = target
        m.node_tree.nodes.active = target
    bpy.ops.object.select_all(action='DESELECT')
    for o in (*objects, *(high or [])):
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    more = dict(use_selected_to_active=True, cage_extrusion=reach, max_ray_distance=reach * 2) if high else {}
    for which in ('farge', 'data', 'form'):
        image = bpy.data.images.new(which, size, size, float_buffer=False)
        image.colorspace_settings.name = 'sRGB' if which == 'farge' else 'Non-Color'
        slot.image = image
        use(which)
        s.cycles.samples = {'farge': samples, 'data': max(4, samples // 2), 'form': 2}[which]  # formen bakes på én kjerne og er treg
        if which == 'form':
            bpy.ops.object.bake(type='NORMAL', normal_space='OBJECT', normal_r='POS_X', normal_g='POS_Y', normal_b='POS_Z', **more)
        else:
            bpy.ops.object.bake(type='EMIT', **more)
        im = picture(image)
        if which != 'farge' and small > 1:
            im = im.resize((size // small, size // small), Image.BOX)
        im.save(os.path.join(out, f'{name}-{which}.webp'), quality=88 if which == 'farge' else 92, method=5)
        print('bakt', name, which, flush=True)


def export(objects, path):
    for o in objects:
        if not o.data:
            continue
        for layer in ('paint', 'kind', 'glow', 'fine'):
            if layer in o.data.attributes:
                o.data.attributes.remove(o.data.attributes[layer])
        o.data.materials.clear()
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=False, export_normals=False, export_materials='NONE', export_animations=False, export_vertex_color='NONE')


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.world = bpy.data.worlds.new('mørke')
