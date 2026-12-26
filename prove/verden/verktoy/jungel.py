"""Lager bladene, barken og skogbunnen i jungelen. Kjøres med Python som har bpy, numpy, scipy og Pillow:
python3 jungel.py ../bilder [blader] [bunn] [bark]"""
import math
import random
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT = sys.argv[1]
ONLY = sys.argv[2:]
TMP = '/tmp/jungel'
rnd = random.Random(7)


# --- Støy som går i ring ---

def noise(size, cells, seed, stretch=1.0):
    """Myk støy fra 0 til 1. cells er hvor mange klumper det er på tvers, og stretch gjør dem lange oppover."""
    g = np.random.default_rng(seed).standard_normal((size, size))
    s = size / cells / 2.4
    g = gaussian_filter(g, (s * stretch, s), mode='wrap')
    g -= g.min()
    return g / g.max()


def warp(img, dx, dy):
    n = img.shape[0]
    y, x = np.mgrid[0:n, 0:n]
    return img[(y + dy).astype(int) % n, (x + dx).astype(int) % n]


def save_height(name, colour, height, quality=82):
    rgba = np.dstack([np.clip(colour, 0, 1), np.clip(height, 0, 1)])
    # Høyden ligger i alfa. exact gjør at fargen under ikke forsvinner der den er lav.
    rgba[..., 3] = 0.12 + 0.88 * rgba[..., 3]
    Image.fromarray((rgba * 255).astype('uint8')).save(f'{OUT}/{name}.webp', quality=quality, method=6, exact=True, alpha_quality=80)


def bark():
    n = 1024
    push = (noise(n, 5, 1, 3) - .5) * 120 + (noise(n, 16, 2, 2) - .5) * 40
    ridges = np.zeros((n, n))
    for cells, stretch, weight, seed in [(9, 7, 1, 3), (20, 6, .55, 4), (46, 4, .28, 5)]:
        layer = warp(noise(n, cells, seed, stretch), push, 0)
        layer = (layer - layer.mean()) / layer.std()
        ridges += weight * (1 - np.minimum(1, np.abs(layer) * 1.15))  # smale rygger med brede furer
    ridges = 1 - ridges / ridges.max()
    height = np.clip((ridges - .15) / .75, 0, 1) ** 1.2
    fine = noise(n, 170, 7, 1.6)
    height = .86 * height + .14 * fine
    hollow = np.clip(.5 + 2.6 * (height - gaussian_filter(height, 9, mode='wrap')), 0, 1)
    tone = noise(n, 6, 8, 2)[..., None]
    base = np.array([.33, .24, .165]) * (1 - tone) + np.array([.47, .39, .30]) * tone
    colour = base * (.26 + .95 * hollow[..., None] * (.55 + .6 * height[..., None])) * (.8 + .4 * fine[..., None])
    # Grå lav i flekker.
    spots = np.clip((noise(n, 11, 9) - .6) * 9, 0, 1) * np.clip((noise(n, 60, 10) - .42) * 6, 0, 1) * (height > .35)
    colour = colour * (1 - .75 * spots[..., None]) + np.array([.5, .55, .42]) * (.5 + .6 * fine[..., None]) * .75 * spots[..., None]
    save_height('bark', colour, height)


# --- Det som bygges i Blender ---

def scene(size, high, samples):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = size
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.color_mode = 'RGBA'
    cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = high * max(1, size[0] / size[1])
    cam.location = (0, 0, 20)
    s.collection.objects.link(cam)
    s.camera = cam
    w = bpy.data.worlds.new('himmel')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .85
    sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sun.data.energy = 1.0
    sun.data.angle = .5
    sun.rotation_euler = (.5, -.45, 0)
    s.collection.objects.link(sun)
    return bpy, s


def paint(bpy, name, colours, shine=.45, bumps=0):
    """Et materiale der fargen kommer fra hjørnene, med litt flekker."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = shine
    b.inputs['Specular IOR Level'].default_value = .25
    c = t.nodes.new('ShaderNodeVertexColor')
    c.layer_name = 'farge'
    n = t.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 9
    n.inputs['Detail'].default_value = 5
    mix = t.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = .55
    ramp = t.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .3, .7
    ramp.color_ramp.elements[0].color = (.5, .45, .3, 1)
    t.links.new(n.outputs[0], ramp.inputs[0])
    t.links.new(c.outputs[0], mix.inputs[6])
    t.links.new(ramp.outputs[0], mix.inputs[7])
    t.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m


class Shape:
    """Samler flater med farge i hvert hjørne til ett objekt."""
    def __init__(self):
        self.v, self.f, self.c = [], [], []

    def sheet(self, rows, colours):
        first = len(self.v)
        wide = len(rows[0])
        for r, cr in zip(rows, colours):
            self.v += r
            self.c += cr
        for j in range(len(rows) - 1):
            for i in range(wide - 1):
                a = first + j * wide + i
                self.f.append((a, a + 1, a + wide + 1, a + wide))

    def tube(self, points, radii, colour, sides=7):
        rows = []
        for k, p in enumerate(points):
            p = np.array(p, float)
            d = np.array(points[min(k + 1, len(points) - 1)], float) - np.array(points[max(k - 1, 0)], float)
            d /= np.linalg.norm(d) + 1e-9
            side = np.cross(d, (.3, .2, 1))
            side /= np.linalg.norm(side)
            up = np.cross(side, d)
            rows.append([tuple(p + radii[k] * (math.cos(a) * side + math.sin(a) * up)) for a in np.linspace(0, 2 * math.pi, sides + 1)])
        self.sheet(rows, [[colour] * (sides + 1)] * len(rows))

    def leaf(self, at, turn, long, wide, colour, tilt=0.0, roll=0.0, droop=.25, fold=.25, vein=.55, point=1.0, veins=7):
        """Et blad fra at i retningen turn. Fargen er lysere langs midten og i årene."""
        rows, cols = [], []
        cx, sx = math.cos(turn), math.sin(turn)
        for j in range(15):
            u = j / 14
            w = wide * (math.sin(math.pi * min(1, u ** .72)) ** .85) * (1 - .25 * point * u) + .002
            row, cr = [], []
            for i in range(9):
                s = (i - 4) / 4
                x = u * long
                y = s * w
                z = fold * abs(y) - droop * long * u * u + .018 * wide * math.sin(u * veins * 6.28 - abs(s) * 5) * (1 - abs(s))
                y2, z2 = y * math.cos(roll) - z * math.sin(roll), y * math.sin(roll) + z * math.cos(roll)
                x3, z3 = x * math.cos(tilt) - z2 * math.sin(tilt), x * math.sin(tilt) + z2 * math.cos(tilt)
                row.append((at[0] + cx * x3 - sx * y2, at[1] + sx * x3 + cx * y2, at[2] + z3))
                line = max(math.exp(-(s * 7) ** 2), .55 * max(0, math.cos(u * veins * 6.28 - abs(s) * 5)) ** 8)
                k = 1 + vein * line - .22 * abs(s) ** 3
                cr.append((colour[0] * k + .02 * line, colour[1] * k, colour[2] * k, 1))
            rows.append(row)
            cols.append(cr)
        self.sheet(rows, cols)

    def build(self, bpy, material):
        m = bpy.data.meshes.new('form')
        m.from_pydata(self.v, [], self.f)
        layer = m.color_attributes.new('farge', 'FLOAT_COLOR', 'POINT')
        layer.data.foreach_set('color', np.array(self.c, 'f').ravel())
        m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
        m.materials.append(material)
        o = bpy.data.objects.new('form', m)
        bpy.context.scene.collection.objects.link(o)
        return o


def render(bpy, s, name):
    s.render.filepath = f'{TMP}/{name}.png'
    bpy.ops.render.render(write_still=True)
    return Image.open(f'{TMP}/{name}.png').convert('RGBA')


def green(dark=(.055, .13, .02), light=(.21, .36, .06)):
    k = rnd.random() ** 1.3
    return tuple(a + (b - a) * k for a, b in zip(dark, light))


def spray():
    """En gren fra løvtaket, sett fra siden, med tett løv."""
    bpy, s = scene((1024, 1024), 2.3, 48)
    form, wood = Shape(), Shape()
    brown = (.16, .1, .06, 1)

    def branch(at, turn, long, depth, z):
        pts = [at]
        a = turn
        for k in range(8):
            a += rnd.uniform(-.13, .13)
            pts.append((pts[-1][0] + math.cos(a) * long / 8, pts[-1][1] + math.sin(a) * long / 8, z + rnd.uniform(-.02, .02)))
        r = .017 if depth == 0 else .008
        wood.tube(pts, [r * (1 - .8 * k / 8) for k in range(9)], brown)
        for k in range(1, 9):
            if depth < 2 and k < 8 and (depth == 0 or k % 2):
                branch(pts[k], a + (1 if k % 2 else -1) * rnd.uniform(.5, .95), long * rnd.uniform(.4, .56) * (1 - .3 * k / 8), depth + 1, z + rnd.uniform(-.14, .14))
            for side in (-1, 1):
                if rnd.random() < (.25 if depth == 0 else .95):
                    form.leaf(pts[k], a + side * rnd.uniform(.45, 1.2), rnd.uniform(.13, .215), rnd.uniform(.032, .05), green(), tilt=rnd.uniform(-.5, .6), roll=rnd.uniform(-.8, .8))
        form.leaf(pts[-1], a, .2, .045, green(), tilt=rnd.uniform(-.3, .3))

    branch((-1.1, -.22, 0), .28, 1.62, 0, 0)
    branch((-1.05, -.26, 0), -.18, 1.35, 1, -.1)
    branch((-.92, -.12, 0), .85, 1.05, 1, -.1)
    form.build(bpy, paint(bpy, 'blad', None))
    wood.build(bpy, paint(bpy, 'kvist', None, .9))
    return render(bpy, s, 'gren')


def fern():
    """Et bregneblad med småblader på småbladene. Stilken går fra bunn til topp."""
    bpy, s = scene((512, 1024), 2.0, 48)
    form, stem = Shape(), Shape()
    pts = [(.02 * math.sin(k * .4), -.98 + 1.94 * k / 30, 0) for k in range(31)]
    stem.tube(pts, [.011 * (1 - .85 * k / 30) for k in range(31)], (.24, .22, .07, 1))
    for k in range(3, 62):
        u = k / 62
        y = -.98 + 1.94 * u
        x0 = .02 * math.sin(u * 12)
        long = .46 * math.sin(math.pi * min(1, .12 + u * .9)) ** .75 * (1 - .28 * u)
        for side in (-1, 1):
            a = math.pi / 2 - side * (1.22 - .35 * u) + rnd.uniform(-.05, .05)
            col = green((.06, .17, .02), (.19, .38, .06))
            z = rnd.uniform(-.02, .02)
            count = max(3, int(long / .021))
            for i in range(count):
                v = (i + .6) / count
                at = (x0 + math.cos(a) * long * v, y + math.sin(a) * long * v, z - .12 * v * v)
                for s2 in (-1, 1):
                    form.leaf(at, a + s2 * 1.05, .056 * (1 - v) ** .6 + .007, .0095, col, tilt=rnd.uniform(-.25, .1), droop=.2, veins=2)
    form.build(bpy, paint(bpy, 'blad', None, .6))
    stem.build(bpy, paint(bpy, 'stilk', None))
    return render(bpy, s, 'bregne')


def big_leaf():
    """Ett stort blad med dype flenger, sett rett ovenfra."""
    bpy, s = scene((512, 1024), 2.0, 48)
    form, stem = Shape(), Shape()
    stem.tube([(0, -1, .0), (0, -.6, .03), (0, .2, .035), (0, .93, .01)], [.02, .018, .012, .002], (.32, .42, .14, 1))
    n = 11
    for side in (-1, 1):
        for k in range(n):
            u0 = .04 + .94 * k / n
            wide = .47 * math.sin(math.pi * min(1, (.1 + u0 * .86) ** .8)) ** .7
            y0 = -.86 + 1.74 * u0
            up = .16 + .62 * u0
            half = 1.74 * .94 / n / 2 * 1.06
            rows, cols = [], []
            col = green((.04, .13, .03), (.085, .23, .045))
            for i in range(17):
                v = i / 16
                # Flengene smalner av mot spissen, og ligger tett inne ved midten.
                w = half * (1 if v < .45 else max(.03, 1 - ((v - .45) / .55) ** 2.4 * .97))
                x = side * wide * v
                y = y0 + half + up * wide * v * v * .9
                row, cr = [], []
                for q in range(7):
                    t = (q - 3) / 3
                    row.append((x, y + t * w, .05 * (1 - abs(t)) * (1 - v * .3) - .12 * v * v + .012 * math.sin(v * 30 + t * 3)))
                    line = max(math.exp(-(t * 6) ** 2), .5 * math.exp(-(v * 22) ** 2))
                    lum = 1 + 1.5 * line - .2 * abs(t) ** 3 + .1 * math.sin(v * 40 + t * 9)
                    cr.append((col[0] * lum + .05 * line, col[1] * lum + .03 * line, col[2] * lum, 1))
                rows.append(row)
                cols.append(cr)
            form.sheet(rows, cols)
    form.build(bpy, paint(bpy, 'blad', None, .35))
    stem.build(bpy, paint(bpy, 'stilk', None))
    return render(bpy, s, 'storblad')


def vine():
    """En liane med blader hele veien. Den går i ring oppover."""
    bpy, s = scene((512, 1024), 2.0, 48)
    form, stem = Shape(), Shape()
    for x0, r, ph in ((0, .021, 0), (.03, .012, 2)):
        pts = [(x0 + .045 * math.sin(k / 48 * 4 * math.pi + ph), -1.2 + 2.4 * k / 57.6 * 1.2, .02 * math.cos(k / 48 * 4 * math.pi + ph)) for k in range(58)]
        stem.tube(pts, [r] * 58, (.19, .12, .07, 1))
    for _ in range(62):
        y, side = rnd.uniform(-1, 1), rnd.choice((-1, 1))
        a = -math.pi / 2 + side * rnd.uniform(.35, 1.45)
        long, wide, col = rnd.uniform(.17, .33), rnd.uniform(.045, .08), green()
        tilt, roll, z = rnd.uniform(-.4, .3), rnd.uniform(-.6, .6), rnd.uniform(-.05, .08)
        for off in (-2, 0, 2):
            form.leaf((.02 * side, y + off, z), a, long, wide, col, tilt=tilt, roll=roll)
    form.build(bpy, paint(bpy, 'blad', None))
    stem.build(bpy, paint(bpy, 'stilk', None, .9))
    return render(bpy, s, 'liane')


def flower():
    """En rød og oransje jungelblomst på stilk."""
    bpy, s = scene((512, 1024), 2.0, 48)
    form, stem = Shape(), Shape()
    pts = [(.05 * math.sin(k * .3), -1 + 1.85 * k / 20, 0) for k in range(21)]
    stem.tube(pts, [.016 - .0004 * k for k in range(21)], (.17, .27, .06, 1))
    for k in range(9):
        side = 1 if k % 2 else -1
        y = -.12 + .115 * k
        long = .44 * (1 - .062 * k)
        x = .05 * math.sin((y + 1) / 1.85 * 6)
        red = (.62 + .1 * rnd.random(), .035 + .05 * k / 9, .02)
        form.leaf((x, y, .02), math.pi / 2 - side * (1.05 - .05 * k), long, .055, red, tilt=.1, droop=-.12, fold=.7, vein=.25)
        form.leaf((x, y + .015, .06), math.pi / 2 - side * (.88 - .05 * k), long * .62, .026, (.95, .5, .04), tilt=.12, droop=-.05, vein=.2)
    for side, y, long in ((-1, -.85, .5), (1, -.72, .55), (-1, -.5, .42)):
        form.leaf((0, y, -.05), math.pi / 2 - side * .62, long, .085, green((.05, .15, .03), (.1, .24, .05)), tilt=.1, veins=11)
    form.build(bpy, paint(bpy, 'blad', None, .35))
    stem.build(bpy, paint(bpy, 'stilk', None))
    return render(bpy, s, 'blomst')


def bleed(img):
    """Fyller fargen ut over kanten, så det ikke blir mørke render rundt bladene på avstand."""
    a = np.asarray(img).astype(float) / 255
    alpha = a[..., 3:]
    out, weight = a[..., :3] * alpha, alpha.copy()
    total, seen = out.copy(), weight.copy()
    for r in (2, 6, 18, 50, 120):
        blur = np.dstack([gaussian_filter(out[..., i], r) for i in range(3)])
        w = gaussian_filter(weight[..., 0], r)[..., None]
        fill = np.clip(1 - seen, 0, 1)
        total += fill * blur / np.maximum(w, 1e-4) * (w > 1e-3)
        seen += fill * (w > 1e-3)
    return Image.fromarray((np.clip(np.dstack([total, alpha[..., 0]]), 0, 1) * 255).astype('uint8'), 'RGBA')


def leaves():
    """Ett ark: grenen øverst til venstre, så bregne og storblad, og under dem liane og blomst."""
    sheet = Image.new('RGBA', (2048, 2048))
    for img, at in ((spray(), (0, 0)), (fern(), (1024, 0)), (big_leaf(), (1536, 0)), (vine(), (0, 1024)), (flower(), (512, 1024))):
        sheet.paste(bleed(img), at)
    sheet.save(f'{TMP}/blader.png')
    sheet.save(f'{OUT}/jungel-blader.webp', quality=80, method=6, exact=True, alpha_quality=85)


def ground():
    """Skogbunnen, rett ovenfra: mose og jord med visne blader, kvister og småstein. Går i ring."""
    n = 1024
    bpy, s = scene((n, n), 2.0, 40)
    lumps = noise(256, 7, 21) * .1 + noise(256, 22, 22) * .05 + noise(256, 70, 23) * .025
    mossy = np.clip((noise(256, 5, 24) - .42) * 5, 0, 1)
    fine = noise(256, 90, 25)
    form = Shape()
    rows, cols = [], []
    for j in range(-32, 289):
        y = j / 128 - 1
        rows.append([(i / 128 - 1, y, float(lumps[j % 256, i % 256] * 1.0 + .02 * mossy[j % 256, i % 256])) for i in range(-32, 289)])
        cr = []
        for i in range(-32, 289):
            k, f = mossy[j % 256, i % 256], .55 + .9 * fine[j % 256, i % 256]
            c = np.array((.13, .085, .05)) * (1 - k) + np.array((.1, .16, .03)) * k
            cr.append((*map(float, c * f), 1))
        cols.append(cr)
    form.sheet(rows, cols)
    form.build(bpy, paint(bpy, 'jord', None, .9))

    def top(x, y):
        return float(lumps[int((y + 1) * 128) % 256, int((x + 1) * 128) % 256])

    litter, sticks, stones = Shape(), Shape(), Shape()
    old = [((.26, .12, .035), (.44, .22, .06)), ((.2, .1, .045), (.33, .19, .09)), ((.4, .3, .07), (.52, .4, .1)), ((.12, .16, .03), (.24, .28, .06))]
    for _ in range(430):
        x, y, a = rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, 6.28)
        long, wide, col = rnd.uniform(.09, .24), rnd.uniform(.022, .05), green(*rnd.choice(old))
        tilt, roll, droop, z = rnd.uniform(-.1, .25), rnd.uniform(-.5, .5), rnd.uniform(-.25, .35), top(x, y) + rnd.uniform(.015, .06)
        for ox in (-2, 0, 2):
            for oy in (-2, 0, 2):
                if abs(x + ox) < 1.3 and abs(y + oy) < 1.3:
                    litter.leaf((x + ox, y + oy, z), a, long, wide, col, tilt=tilt, roll=roll, droop=droop, vein=.35)
    for _ in range(34):
        x, y, a, long, r = rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, 6.28), rnd.uniform(.2, .7), rnd.uniform(.005, .012)
        bend = rnd.uniform(-.6, .6)
        z = top(x, y) + .07
        for ox in (-2, 0, 2):
            for oy in (-2, 0, 2):
                sticks.tube([(x + ox + math.cos(a + bend * k / 6) * long * k / 6, y + oy + math.sin(a + bend * k / 6) * long * k / 6, z + .012 * math.sin(k)) for k in range(7)], [r * (1 - .07 * k) for k in range(7)], (.17, .11, .07, 1))
    litter.build(bpy, paint(bpy, 'løv', None, .6))
    sticks.build(bpy, paint(bpy, 'kvist', None, .9))
    img = render(bpy, s, 'bunn')
    # Høyden kommer fra det samme bildet av dybden.
    m = bpy.data.materials.new('dybde')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    geo, sep, mul, em, end = (t.nodes.new(k) for k in ('ShaderNodeNewGeometry', 'ShaderNodeSeparateXYZ', 'ShaderNodeMath', 'ShaderNodeEmission', 'ShaderNodeOutputMaterial'))
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = 4
    t.links.new(geo.outputs['Position'], sep.inputs[0])
    t.links.new(sep.outputs[2], mul.inputs[0])
    t.links.new(mul.outputs[0], em.inputs[0])
    t.links.new(em.outputs[0], end.inputs[0])
    s.view_layers[0].material_override = m
    s.view_settings.view_transform = 'Raw'
    s.cycles.samples = 8
    depth = np.asarray(render(bpy, s, 'dybde')).astype(float)[..., 0] / 255
    depth = np.clip((depth - np.percentile(depth, .5)) / (np.percentile(depth, 99.5) - np.percentile(depth, .5)), 0, 1)
    save_height('jungel-bunn', np.asarray(img)[..., :3] / 255, depth, 80)


if __name__ == '__main__':
    import os
    os.makedirs(TMP, exist_ok=True)
    for name, make in (('bark', bark), ('bunn', ground), ('blader', leaves)):
        if not ONLY or name in ONLY:
            make()
            print(name)
