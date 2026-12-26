"""Lager bakken, murveggen og kortene (tørt gress og armeringsjern) til ruinbyen. Kjøres med Python som har bpy, numpy og Pillow:
python3 ruiner.py ../bilder [bunn] [vegg] [kort]"""
import math
import random
import sys

import numpy as np
from PIL import Image

OUT = sys.argv[1]
ONLY = sys.argv[2:]
TMP = '/tmp/ruin'
rnd = random.Random(4)


def noise(n, cells, seed, stretch=(1, 1)):
    """Myk støy fra 0 til 1 som går i ring."""
    g = np.random.default_rng(seed).standard_normal((n, n))
    fy = np.fft.fftfreq(n)[:, None] * n * stretch[0]
    fx = np.fft.fftfreq(n)[None, :] * n * stretch[1]
    g = np.fft.ifft2(np.fft.fft2(g) * np.exp(-(fx ** 2 + fy ** 2) / (2 * (cells / 2) ** 2))).real
    g -= g.min()
    return g / g.max()


def clouds(n, cells, seed):
    out = sum(noise(n, cells * 2 ** i, seed + i) * .55 ** i for i in range(5))
    return (out - out.min()) / (out.max() - out.min())


def scene(size, width, samples, sun=(0.7, 0.35, 0.5), front=False):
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
    cam.data.ortho_scale = width
    if front:
        cam.location, cam.rotation_euler = (0, -20, 0), (math.pi / 2, 0, 0)
    else:
        cam.location = (0, 0, 20)
    s.collection.objects.link(cam)
    s.camera = cam
    light = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    light.data.energy, light.data.angle = 2.2, .5
    light.rotation_euler = sun
    s.collection.objects.link(light)
    s.world = bpy.data.worlds.new('himmel')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (1, .95, .92, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .75
    return bpy, s


def paint(bpy, name, colour, rough=.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    return m


def render(bpy, s, name):
    s.render.filepath = f'{TMP}/{name}.png'
    bpy.ops.render.render(write_still=True)
    return np.asarray(Image.open(f'{TMP}/{name}.png').convert('RGBA')).astype(float) / 255


def lump(bpy, flat, seed):
    """En brukket betongbit: en boks som er dyttet skjev og kappet i kantene."""
    import bmesh
    r = random.Random(seed)
    bm = bmesh.new()
    pts = [bm.verts.new((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1) * flat)) for _ in range(16)]
    bmesh.ops.convex_hull(bm, input=pts)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.05, segments=1, affect='EDGES')
    me = bpy.data.meshes.new('bit')
    bm.to_mesh(me)
    bm.free()
    return me


def ground():
    """Ovenfra: sprukken jord, grus, betongbiter og litt tørt gress. Bildet går i ring, seks meter på hver side."""
    n, wide = 1024, 6
    bpy, s = scene((n, n), wide, 48)
    greys = [paint(bpy, f'b{i}', c) for i, c in enumerate([(.30, .26, .23), (.42, .38, .34), (.2, .17, .155), (.36, .25, .19), (.5, .46, .42)])]
    shapes = []
    for i in range(14):
        me = lump(bpy, [.35, .6, .2][i % 3], i)
        shapes.append(me)
    def put(me, x, y, z, size, mat):
        for ox in (-wide, 0, wide):
            for oy in (-wide, 0, wide):
                if abs(x + ox) > wide / 2 + size * 1.5 or abs(y + oy) > wide / 2 + size * 1.5:
                    continue
                o = bpy.data.objects.new('b', me)
                o.location = (x + ox, y + oy, z)
                o.scale = (size, size, size)
                o.rotation_euler = turn
                s.collection.objects.link(o)
                if not o.material_slots:
                    me.materials.append(mat)
                o.material_slots[0].link = 'OBJECT'
                o.material_slots[0].material = mat
    for i in range(3400):
        big = i < 60
        size = rnd.uniform(.12, .34) if big else .014 + .085 * rnd.random() ** 3
        turn = (rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.uniform(0, 6.28))
        # Grusen ligger i flak, så det blir bar jord imellom.
        x, y = rnd.uniform(-3, 3), rnd.uniform(-3, 3)
        if not big and math.sin(x * 2.094 + 1) + math.sin(y * 2.094 * 2 + 2 + math.sin(x * 2.094)) < rnd.uniform(-1.6, 1.2):
            continue
        put(rnd.choice(shapes), x, y, size * .1, size, rnd.choice(greys))
    me = bpy.data.meshes.new('jord')
    me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(paint(bpy, 'jord', (.5, .5, .5)))
    s.collection.objects.link(bpy.data.objects.new('jord', me))
    img = render(bpy, s, 'bunn')[..., :3]
    # Jorda er grå i Blender. Her får den farge, flekker og sprekker.
    flat = np.abs(img - img.mean(-1, keepdims=True)).max(-1) < .018
    soft = noise(n, 200, 3)[..., None]
    big = clouds(n, 4, 10)[..., None]
    earth = np.array([.50, .41, .35]) * (1 - big) + np.array([.33, .27, .23]) * big
    crack = np.abs(clouds(n, 7, 30) - .5)
    earth = earth * (.75 + .5 * soft) * (1 - .45 * np.clip(1 - crack * 45, 0, 1))[..., None] * (.8 + .4 * clouds(n, 60, 50)[..., None])
    img = np.where(flat[..., None], earth * img / .72 * 1.15, img * (.82 + .36 * soft))
    Image.fromarray((np.clip(img, 0, 1) * 255).astype('uint8')).save(f'{OUT}/ruin-bunn.webp', quality=80, method=6)


def wall():
    """Skitten betong med avskalling, renn nedover og murstein bak. Fire meter på hver side. Alfa er hvor mye som er skallet av."""
    n = 1024
    y, x = np.mgrid[0:n, 0:n] / n
    big, mid, fine = clouds(n, 4, 100), clouds(n, 14, 110), noise(n, 420, 120)
    tone = .46 + .16 * (mid - .5) + .12 * (fine - .5)
    colour = tone[..., None] * np.array([1.0, .93, .87])
    # Forskalingsbord: fine, vannrette streker.
    line = np.abs(((y * 16) % 1) - .5) * 2
    colour *= (1 - .22 * np.clip((line - .94) / .06, 0, 1))[..., None]
    # Rust og sot som har rent nedover.
    runs = noise(n, 90, 130, (9, 1)) * clouds(n, 5, 140)
    k = np.clip((runs - .27) * 6, 0, 1)[..., None]
    colour = colour * (1 - .6 * k) + np.array([.17, .115, .085]) * .6 * k
    colour *= (.72 + .5 * big)[..., None]
    # Der pussen er borte, er det murstein.
    gone = np.clip((clouds(n, 5, 160) - .64) * 22, 0, 1)
    row = np.floor(y * 40)
    bx = (x * 16 + .5 * (row % 2)) % 1
    by = (y * 40) % 1
    joint = np.clip(np.minimum(np.minimum(bx, 1 - bx) * 14, np.minimum(by, 1 - by) * 5.5), 0, 1)
    which = np.sin((np.floor(x * 16 + .5 * (row % 2)) % 16) * 12.9 + row * 78.2) * 43758.5
    which -= np.floor(which)
    brick = (np.array([.40, .22, .16]) * (.6 + .6 * which[..., None])) * (.7 + .6 * mid[..., None])
    brick = brick * joint[..., None] + np.array([.24, .21, .19]) * (1 - joint[..., None])
    rim = np.clip(1 - np.abs(gone - .5) * 2, 0, 1)[..., None]
    colour = colour * (1 - gone[..., None]) + brick * gone[..., None]
    colour *= 1 - .5 * rim
    crack = np.clip(1 - np.abs(clouds(n, 5, 190) - .52) * 130, 0, 1)
    colour *= (1 - .6 * crack)[..., None]
    Image.fromarray((np.clip(colour, 0, 1) * 255).astype('uint8')).save(f'{OUT}/ruin-vegg.webp', quality=80, method=6)


def cards():
    """Fire kort på rad med gjennomsiktig bakgrunn: gress, høyt gress, armeringsjern og en vase av jern og planker."""
    n = 512
    row = []
    for kind in range(4):
        bpy, s = scene((n, n), 2, 40, (.9, .2, .3), front=True)
        straw = [paint(bpy, 's1', (.42, .34, .2)), paint(bpy, 's2', (.25, .2, .12)), paint(bpy, 's3', (.52, .44, .29))]
        iron = [paint(bpy, 'j1', (.16, .085, .05), .7), paint(bpy, 'j2', (.075, .055, .045), .6), paint(bpy, 'p', (.17, .125, .09))]
        def tube(points, thick, mat, thin=1.0):
            c = bpy.data.curves.new('r', 'CURVE')
            c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', thick, 1
            sp = c.splines.new('POLY')
            sp.points.add(len(points) - 1)
            for i, p in enumerate(points):
                sp.points[i].co = (*p, 1)
                sp.points[i].radius = 1 + (thin - 1) * i / (len(points) - 1)
            c.materials.append(mat)
            s.collection.objects.link(bpy.data.objects.new('r', c))
        if kind < 2:
            for _ in range(190 if kind == 0 else 90):
                x, lean, high = rnd.gauss(0, .38), rnd.gauss(0, .5), rnd.uniform(.4, 1.2) if kind == 0 else rnd.uniform(.9, 1.8)
                x = max(-.75, min(.75, x))
                tube([(x + lean * high * (t / 7) ** 2 * .45, rnd.uniform(-.2, .2) * 0, -1 + high * (t / 7) * (1 - .12 * abs(lean) * t / 7)) for t in range(8)], .011, rnd.choice(straw), .15)
        elif kind == 2:
            for _ in range(15):
                x, bend, way = rnd.uniform(-.6, .6), rnd.uniform(.2, .8), rnd.choice([-1, 1])
                top = rnd.uniform(1.0, 1.9)
                tube([(x + way * bend * max(0, t / 11 - .45) ** 2, 0, -1 + top * t / 11 - bend * .5 * max(0, t / 11 - .6) ** 2) for t in range(12)], .014, rnd.choice(iron[:2]))
            for h in (.35, .7):
                tube([(-.62, 0, -1 + h), (-.1, 0, -1 + h + .05), (.6, 0, -1 + h - .03)], .011, iron[1])
        else:
            for _ in range(70):
                x, z, a, long = rnd.gauss(0, .4), -1 + abs(rnd.gauss(0, .38)), rnd.uniform(0, 3.14), rnd.uniform(.2, .7)
                p = [(x + math.cos(a) * long * t, 0, max(-1, z + math.sin(a) * long * t)) for t in (-.5, 0, .5)]
                p = [(max(-.95, min(.95, q[0])), 0, min(.9, q[2])) for q in p]
                tube(p, rnd.choice([.012, .02, .035]), rnd.choice(iron))
        img = render(bpy, s, f'kort{kind}')
        # Fargen dras ut over kanten, så det ikke blir en lys strek rundt.
        a = img[..., 3:]
        rgb = img[..., :3] * a
        for step in (1, 2, 4, 8, 16):
            w = a.copy()
            c = rgb.copy()
            for d in (-step, step):
                for axis in (0, 1):
                    w += np.roll(a, d, axis) * .01
                    c += np.roll(rgb, d, axis) * .01
            rgb, a = np.where(w > 0, c / np.maximum(w, 1e-6), 0) * np.minimum(1, w), np.minimum(1, w)
        full = np.where(a > 0, rgb / np.maximum(a, 1e-6), 0)
        row.append(np.dstack([full, img[..., 3]]))
    sheet = np.concatenate(row, 1)
    Image.fromarray((np.clip(sheet, 0, 1) * 255).astype('uint8')).resize((1024, 256), Image.LANCZOS).save(f'{OUT}/ruin-kort.webp', quality=82, method=6, exact=True)


for name, make in [('bunn', ground), ('vegg', wall), ('kort', cards)]:
    if not ONLY or name in ONLY:
        make()
