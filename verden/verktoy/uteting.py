"""Tingene i leiren på øya, i ruinbyen og ute i stormen: kasser, tønner, steiner, bål, vrak og planter. Alt er fra Poly Haven (CC0).

Kjøres med Python og bpy (pip install bpy numpy pillow):
    python3 verden/verktoy/uteting.py [--planter | --palme]
Lager modeller/uteting.glb, bilder/uteting.webp og, med --planter, bilder/planter.webp, eller med --palme, bilder/palme.webp.
Hver ting er i to utgaver, nær-<navn> og fjern-<navn>, og står med foten i origo. Alle deler ett bilde, så en hel leir kan tegnes i ett.
"""
import json, math, os, re, subprocess, sys, tempfile
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CACHE = os.path.join(tempfile.gettempdir(), 'polyhaven')
W, H = 4096, 2048
NAME = 'uteting'
FAR = 0.22  # så mange av trekantene er igjen på avstand

# navn: (modell, delene som er med, trekanter, bredden i bildet)
THINGS = {
    'kasse': ('wooden_crate_02', '', 800, 512), 'vaapenkasse': ('wooden_military_crate', '', 1300, 512), 'duk': ('old_military_crate', '_a$', 1300, 512),
    'ovn': ('barrel_stove', '', 1000, 512), 'aggregat': ('portable_generator', '', 1900, 512), 'baal': ('stone_fire_pit', '', 1000, 512),
    'stein': ('rock_moss_set_01', 'rock05$', 900, 512), 'blokk': ('namaqualand_boulder_04', '', 1100, 512), 'flis': ('namaqualand_boulder_02', '', 800, 512),
    'mose': ('rock_moss_set_01', 'rock01$', 1100, 512), 'mose2': ('rock_moss_set_01', 'rock04$', 1000, 512), 'stokk': ('dead_tree_trunk_02', '', 1300, 512),
    'sperre': ('concrete_road_barrier', '', 500, 512), 'bil': ('covered_car', '', 2600, 512), 'brygge': ('modular_wooden_pier', 'section_01$', 2600, 512),
    'rot': ('root_cluster_01', '', 1800, 512), 'tretonne': ('wooden_barrels_01', 'barrel01$', 700, 512), 'benk': ('wooden_picnic_table', '', 900, 512),
    'strandstein': ('coast_rocks_05', '', 2200, 512), 'smaastein': ('sand_rocks_small_01', '', 1400, 512),
    'tonne': ('Barrel_02', '', 700, 256), 'rusttonne': ('barrel_03', '', 600, 256), 'sokelys': ('portable_searchlight', '', 900, 256),
    'kanne': ('metal_jerrycan_green', '', 700, 256), 'ammo': ('ammo_box', '', 500, 256), 'lykt': ('wooden_lantern_01', '', 900, 256),
    'gren': ('dead_tree_trunk', '', 500, 256), 'radio': ('vintage_radio_transceiver', '', 1300, 256), 'bord': ('wooden_table_02', '', 196, 256),
    'krakk': ('folding_wooden_stool', '', 700, 256), 'dekk': ('old_tyre', '', 500, 256), 'skjell': ('lambis_shell', '', 300, 256),
    'sperre2': ('concrete_road_barrier_02', '', 500, 256), 'livboye': ('lifebuoy', '', 500, 256), 'seng': ('old_bed_frame', '', 1300, 256),
    'soppel': ('trashbag', '', 450, 256), 'felg': ('rusted_wheel_rim_01', '', 400, 256), 'gatelys': ('street_lamp_01', '', 1000, 256),
    'skap': ('utility_box_02', '', 500, 256), 'sement': ('cement_bag', '', 300, 256), 'botte': ('wooden_bucket_01', '', 400, 256),
    'stige': ('ladder_sectioned_01', 'section_01$', 500, 256), 'tralle': ('hand_truck', '', 700, 256),
    'skute': ('ship_pinnace', 'hull|aft|deck', 6500, 256),
}
# Plantene er fotografert fra siden: (modell, delen, hvor mange som står tett sammen, og hvor bredt de står)
PLANTS = [('fern_02', '_b$', 5, 0.5), ('shrub_02', '_a$', 4, 0.5), ('grass_medium_02', '_e$', 16, 0.42), ('shrub_02', '_c$', 5, 0.6)]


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


def pictures(material, folder):
    """Bildet med fargen og bildet med krokene (arm)."""
    seen, found = [n for n in material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image], None
    names = [bpy.path.abspath(n.image.filepath) for n in seen]
    found = next((n for n in names if '_diff' in n), None)
    if not found:
        all_ = sorted(os.listdir(os.path.join(folder, 'textures')))
        found = os.path.join(folder, 'textures', next(n for n in all_ if '_diff' in n))
    arm = re.sub(r'_diff(use)?', '_arm', found)
    return found, arm if os.path.exists(arm) else None


def bring(model, parts):
    """Henter delene av en modell som én form."""
    before = set(bpy.data.objects)
    file = fetch(model)
    bpy.ops.import_scene.gltf(filepath=file)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH' and re.search(parts, o.name)]
    if model == 'old_military_crate': meshes = [o for o in new if o.type == 'MESH' and '_b' not in o.name]
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.make_single_user(object=False, obdata=True)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    if len(meshes) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for e in new:
        try:
            if e != o: bpy.data.objects.remove(e)
        except ReferenceError: pass
    return o, os.path.dirname(file)


count = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)

def fewer(o, most):
    if o.data.shape_keys: o.shape_key_clear()
    # I flere omganger, for i svært tette former blir det ellers hull.
    while count(o) > most * 1.02:
        bpy.context.view_layer.objects.active = o
        o.modifiers.new('d', 'DECIMATE').ratio = max(most / count(o), 0.08)
        was = count(o)
        bpy.ops.object.modifier_apply(modifier='d')
        if count(o) > was * 0.97:
            # Trekantene henger ikke sammen. Sy dem sammen, og prøv igjen.
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            points = len(o.data.vertices)
            bpy.ops.mesh.remove_doubles(threshold=0.0005)
            bpy.ops.object.mode_set(mode='OBJECT')
            if len(o.data.vertices) == points: break


class Sheet:
    def __init__(self):
        self.image = Image.new('RGB', (W, H), (90, 85, 78))
        self.free = [(x, y) for y in range(0, H, 512) for x in range(0, W, 512)]
        self.small, self.have = [], {}

    def put(self, path, arm, wide):
        if path in self.have: return self.have[path]
        if wide == 256:
            if not self.small:
                x, y = self.free.pop(0)
                self.small = [(x + a, y + b) for b in (0, 256) for a in (0, 256)]
            x, y = self.small.pop(0)
        else: x, y = self.free.pop(0)
        a = np.asarray(Image.open(path).convert('RGB').resize((wide, wide), Image.LANCZOS), 'f4')
        if arm: a = a * (np.asarray(Image.open(arm).convert('RGB').resize((wide, wide), Image.LANCZOS), 'f4')[..., :1] / 255) ** 0.8
        # Sterke farger dempes, og de svarteste bildene løftes, så alt hører sammen i mørket.
        grey = a.mean(2, keepdims=True)
        vivid = (a.max(2) - a.min(2)).mean() / 255
        if vivid > 0.2: a = grey + (a - grey) * 0.2 / vivid * 0.8
        a = a * max(1, 34 / max(a.mean(), 1))
        self.image.paste(Image.fromarray(a.clip(0, 255).astype('uint8')), (x, y))
        self.have[path] = (x, y, wide)
        return self.have[path]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sheet, out = Sheet(), []
    look = bpy.data.materials.new('uteting')
    for name, (model, parts, most, wide) in sorted(THINGS.items(), key=lambda t: -t[1][3]):
        o, folder = bring(model, parts)
        had = count(o)
        tiles = []
        for m in o.data.materials: tiles.append(None if m.name.split('.')[0].endswith(('_glass', '_bulb')) else sheet.put(*pictures(m, folder), wide))
        solid = next(t for t in tiles if t)
        layer = o.data.uv_layers[0]
        layer.name = 'bilde'
        for other in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(other)
        air = 3
        for p in o.data.polygons:
            x, y, w = tiles[p.material_index] or solid
            uv = [layer.data[i].uv.copy() for i in p.loop_indices]
            shift = [math.floor(sum(c[k] for c in uv) / len(uv)) for k in (0, 1)]
            for i, c in zip(p.loop_indices, uv):
                u, v = (min(1, max(0, c[k] - shift[k])) for k in (0, 1))
                layer.data[i].uv = ((x + air + u * (w - 2 * air)) / W, 1 - (y + air + (1 - v) * (w - 2 * air)) / H)
        fewer(o, most)
        points = np.array([v.co for v in o.data.vertices])
        low, high = points.min(0), points.max(0)
        o.data.transform(Matrix.Translation((-(low[0] + high[0]) / 2, -(low[1] + high[1]) / 2, -low[2])))
        o.data.materials.clear()
        o.data.materials.append(look)
        for p in o.data.polygons: p.material_index = 0
        o.name = o.data.name = f'nær-{name}'
        far = o.copy()
        far.data = o.data.copy()
        bpy.context.scene.collection.objects.link(far)
        fewer(far, max(60, count(o) * (0.7 if name == 'skute' else FAR)))  # skipet ses bare langt unna
        far.name = far.data.name = f'fjern-{name}'
        out += [o, far]
        print(f'{name}: {had} -> {count(o)} og {count(far)} trekanter, {[round(float(c), 2) for c in high - low]} m', flush=True)
    print(f'{len(sheet.free)} store plasser igjen i bildet')
    sheet.image.save(os.path.join(OUT, f'bilder/{NAME}.webp'), quality=84, method=6)
    bpy.ops.object.select_all(action='DESELECT')
    for o in out: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'modeller/{NAME}.glb'), use_selection=True, export_materials='PLACEHOLDER', export_yup=True)


def plants():
    """Hver plante tegnet rett fra siden, uten lys, med gjennomsiktig bakgrunn."""
    px, cards = 512, []
    for model, part, many, spread in PLANTS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        o, folder = bring(model, part)
        for m in o.data.materials:
            tree = m.node_tree
            b, end = tree.nodes['Principled BSDF'], next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
            glow, clear, mix = tree.nodes.new('ShaderNodeEmission'), tree.nodes.new('ShaderNodeBsdfTransparent'), tree.nodes.new('ShaderNodeMixShader')
            colour, alpha = b.inputs['Base Color'].links, b.inputs['Alpha'].links
            if colour: tree.links.new(colour[0].from_socket, glow.inputs[0])
            if alpha: tree.links.new(alpha[0].from_socket, mix.inputs[0])
            else: mix.inputs[0].default_value = 1
            tree.links.new(clear.outputs[0], mix.inputs[1])
            tree.links.new(glow.outputs[0], mix.inputs[2])
            tree.links.new(mix.outputs[0], end.inputs[0])
        p = np.array([v.co for v in o.data.vertices])
        o.data.transform(Matrix.Translation((-p[:, 0].mean(), -p[:, 1].mean(), -p[:, 2].min())))
        first = o.data.copy()
        for k in range(1, many):
            c = bpy.data.objects.new('kopi', first.copy())
            c.data.transform(Matrix.Translation(((k / (many - 1) - 0.5) * 2 * spread, 0.3 * math.sin(k * 7.3), 0)) @ Matrix.Rotation(k * 2.4, 4, 'Z') @ Matrix.Scale(0.7 + 0.3 * abs(math.sin(k * 3.7)), 4))
            bpy.context.scene.collection.objects.link(c)
        p = np.concatenate([np.array([v.co for v in c.data.vertices]) for c in bpy.data.objects if c.type == 'MESH'])
        low, high = p.min(0), p.max(0)
        wide = max(high[0] - low[0], high[2] - low[2])
        cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera'))
        cam.data.type, cam.data.ortho_scale = 'ORTHO', wide * 1.03
        cam.location = ((low[0] + high[0]) / 2, low[1] - 5, low[2] + wide / 2)
        cam.rotation_euler = (math.pi / 2, 0, 0)
        sc = bpy.context.scene
        sc.collection.objects.link(cam)
        sc.camera, sc.render.film_transparent = cam, True
        sc.render.engine, sc.cycles.samples, sc.cycles.transparent_max_bounces = 'CYCLES', 24, 32
        sc.cycles.use_denoising = False
        sc.view_settings.view_transform = 'Standard'
        sc.render.resolution_x = sc.render.resolution_y = px
        sc.render.filepath = os.path.join(tempfile.gettempdir(), 'plante.png')
        bpy.ops.render.render(write_still=True)
        a = np.asarray(Image.open(sc.render.filepath).convert('RGBA'), 'f4') / 255
        a[..., 3] *= np.clip((a[..., :3].max(2) - 0.03) / 0.05, 0, 1)  # svarte tupper der bildet av strået tar slutt
        # Fargen fylles utover der det er tomt, ellers blir kantene mørke når bildet krympes.
        rgb, mask = a[..., :3] * a[..., 3:], a[..., 3:].copy()
        for step in (1, 2, 4, 8, 16, 32, 64):
            far = sum(np.roll(rgb, s, k) for k in (0, 1) for s in (-step, step))
            weight = sum(np.roll(mask, s, k) for k in (0, 1) for s in (-step, step))
            empty = mask < 0.02
            rgb, mask = np.where(empty, far, rgb), np.where(empty, weight, mask)
        card = np.concatenate([rgb / np.maximum(mask, 1e-3), a[..., 3:]], 2)
        # Bildet strekkes til hele høyden, så ingenting er tomt. Tallet er høyden delt på bredden, og står i uteting.js.
        top = max(0, int(np.argmax((a[..., 3] > 0.3).any(1))) - 4)
        cards.append(np.asarray(Image.fromarray((card[top:].clip(0, 1) * 255).astype('uint8')).resize((px, px), Image.LANCZOS), 'f4') / 255)
        print(model, part, round((px - top) / px, 2), flush=True)
    Image.fromarray((np.concatenate(cards, 1).clip(0, 1) * 255).astype('uint8')).save(os.path.join(OUT, 'bilder/planter.webp'), quality=88, method=6)


def frond():
    """Et palmeblad med smale fliker, tegnet her. Festet er nederst og tuppen øverst."""
    from PIL import ImageDraw
    w, h, big = 256, 1024, 3
    image = Image.new('RGBA', (w * big, h * big), (74, 92, 40, 0))
    pen, rng = ImageDraw.Draw(image), np.random.default_rng(4)
    for k in range(74):
        t = 0.05 + 0.93 * k / 73
        for s in (-1, 1):
            long = 0.47 * math.sin(math.pi * min(1, t * 0.86 + 0.13)) ** 0.6 * rng.uniform(0.86, 1.02)
            if rng.random() < 0.05: long *= 0.45  # noen er revet av
            up = rng.uniform(0.075, 0.105) * (1.15 - 0.5 * t)
            base, tip = (0.5, t), (0.5 + s * long, min(0.998, t + up))
            mid = (0.5 + s * long * 0.5, t + up * 0.32)
            thick = 0.0062
            tone = rng.uniform(0.72, 1.12)
            dry = rng.random() < 0.12
            for shift, light in ((0, 0.82), (thick * 0.5, 1.18)):
                c = tuple(int(min(255, v * tone * light)) for v in ((132, 112, 62) if dry else (78, 104, 44)))
                line = [(base[0], base[1] - thick + shift), (mid[0], mid[1] - thick * 1.1 + shift), tip, (mid[0], mid[1] + thick * 0.2 + shift * 0.6), (base[0], base[1] + shift * 0.4)]
                pen.polygon([(x * w * big, (1 - y) * h * big) for x, y in line], fill=(*c, 255))
    for i in range(200):
        a, b = i / 200, (i + 1) / 200
        r = (5.5 * (1 - a) + 1.3) * big / 2
        pen.rectangle([w * big / 2 - r, (1 - b) * h * big, w * big / 2 + r, (1 - a) * h * big], fill=(142, 128, 74, 255))
    image = image.resize((w, h), Image.LANCZOS)
    a = np.asarray(image, 'f4').copy()
    empty = a[..., 3] < 8
    a[empty, :3] = (78, 100, 44)
    Image.fromarray(a.astype('uint8')).save(os.path.join(OUT, 'bilder/palme.webp'), quality=88, method=6)


if __name__ == '__main__':
    if '--palme' in sys.argv: frond()
    elif '--planter' in sys.argv: plants()
    else: main()
