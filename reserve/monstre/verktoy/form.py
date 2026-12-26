"""Former figurer av myke, matematiske former, og maler dem med mønstre i stedet for bilder.

Hver form er en funksjon som sier hvor langt et punkt er fra overflaten (minus er inni).
Figuren står i (0, 0, 0), ser mot -Y, og har sin egen venstre side mot +X.
"""
import bpy
import cv2
import numpy as np
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes

GRID = np.random.default_rng(5).random((64, 64, 64)).astype(np.float32)


def vec(*v):
    return np.array(v, np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def noise(p, scale, octaves=1):
    """Jevn støy mellom 0 og 1. scale er antall bølger per meter, gjerne ulikt i hver retning."""
    out = np.zeros(len(p), np.float32)
    total = 0
    for i in range(octaves):
        q = (p * np.asarray(scale, np.float32) * 2 ** i + 7.3 * i) % 64
        out += map_coordinates(GRID, q.T, order=1, mode='grid-wrap') * 0.5 ** i
        total += 0.5 ** i
    return out / total


# --- Former ---

def ball(p, centre, radii):
    q = p - vec(*centre)
    r = vec(*radii)
    a = np.linalg.norm(q / r, axis=1)
    b = np.linalg.norm(q / (r * r), axis=1)
    return a * (a - 1) / np.maximum(b, 1e-6)


def tube(p, points, radii):
    """Et rør gjennom flere punkter, med ulik tykkelse underveis."""
    best = np.full(len(p), 9, np.float32)
    for a, b, ra, rb in zip(points, points[1:], radii, radii[1:]):
        a, b = vec(*a), vec(*b)
        t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        best = np.minimum(best, np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) - (ra + (rb - ra) * t))
    return best


def along(p, points):
    """Hvor langt ut på røret punktet er. 0 er starten, 1 er første ledd, 2 er neste."""
    best = np.full(len(p), 9e9, np.float32)
    out = np.zeros(len(p), np.float32)
    for i, (a, b) in enumerate(zip(points, points[1:])):
        a, b = vec(*a), vec(*b)
        t = (p - a) @ (b - a) / ((b - a) @ (b - a))
        d = np.linalg.norm(p - a - np.clip(t, 0, 1)[:, None] * (b - a), axis=1)
        near = d < best
        out[near] = i + np.clip(t, 0, 1)[near]
        best = np.minimum(best, d)
    return out


def join(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


def cut(a, b, k):
    return -join(-a, b, k)


# --- Fra form til flate ---

def surface(shape, low, high, step):
    axes = [np.arange(a, b, step, np.float32) for a, b in zip(low, high)]
    grid = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    values = np.concatenate([shape(part) for part in np.array_split(grid, max(1, len(grid) // 400000))])
    points, faces, _, _ = marching_cubes(values.reshape([len(a) for a in axes]), 0, spacing=(step,) * 3)
    a, b, c = (points[faces[:, i]] for i in range(3))
    if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() < 0:
        faces = faces[:, ::-1]  # forsiden av flatene skal vende ut
    return points + vec(*low), faces


def normals_of(shape, p, e=0.004):
    n = np.stack([shape(p + e * axis) - shape(p - e * axis) for axis in np.eye(3, dtype=np.float32)], 1)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)


def shade(shape, p, n):
    """Hvor åpent det er rundt hvert punkt. Sprekker og folder blir mørke."""
    open_ = np.ones(len(p), np.float32)
    for h, w in ((0.015, 0.25), (0.04, 0.3), (0.09, 0.35), (0.18, 0.3)):
        open_ -= w * np.clip(1 - shape(p + n * h) / h, 0, 1)
    return np.clip(open_, 0.12, 1)


def make_mesh(name, points, faces, triangles=None, spread=66):
    """Lager en Blender-flate, forenkler den og bretter den ut så den kan males."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    mesh.validate()
    body = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(body)
    bpy.context.view_layer.objects.active = body
    for o in bpy.context.selected_objects:
        o.select_set(False)
    body.select_set(True)
    if triangles and len(mesh.polygons) > triangles:
        m = body.modifiers.new('Forenkle', 'DECIMATE')
        m.ratio = triangles / len(mesh.polygons)
        bpy.ops.object.modifier_apply(modifier=m.name)
    mesh.shade_smooth()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(spread), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    return body


def points_of(mesh):
    p = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', p)
    return p.reshape(-1, 3)


def paint(body, size, shape, colour):
    """Regner ut fargen i hvert punkt av bildet. colour(p, n, åpenhet) gir rød, grønn og blå fra 0 til 1."""
    mesh = body.data
    mesh.calc_loop_triangles()
    tris = np.array([t.loops[:] for t in mesh.loop_triangles])
    corners = np.array([l.vertex_index for l in mesh.loops])
    uv = np.empty(len(mesh.loops) * 2, np.float32)
    mesh.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2) * size
    p = points_of(mesh)
    n = normals_of(shape, p)
    data = np.concatenate([p, n, shade(shape, p, n)[:, None]], 1)
    where, what = [], []
    for t in tris:
        a, b, c = uv[t]
        x0, y0 = np.floor(np.min((a, b, c), 0)).astype(int)
        x1, y1 = np.ceil(np.max((a, b, c), 0)).astype(int) + 1
        gx, gy = np.meshgrid(np.arange(max(x0, 0), min(x1, size)), np.arange(max(y0, 0), min(y1, size)))
        area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(area) < 1e-9 or not gx.size:
            continue
        px, py = gx.ravel() + 0.5, gy.ravel() + 0.5
        w1 = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / area
        w2 = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / area
        w0 = 1 - w1 - w2
        inside = (w0 > -0.02) & (w1 > -0.02) & (w2 > -0.02)
        if inside.any():
            weights = np.stack([w0, w1, w2], 1)[inside]
            where.append(gy.ravel()[inside] * size + gx.ravel()[inside])
            what.append(weights @ data[corners[t]])
    where, first = np.unique(np.concatenate(where), return_index=True)
    what = np.concatenate(what)[first].astype(np.float32)
    n = what[:, 3:6] / np.maximum(np.linalg.norm(what[:, 3:6], axis=1, keepdims=True), 1e-6)
    image = np.zeros((size * size, 3), np.float32)
    done = np.zeros(size * size, np.uint8)
    image[where] = np.clip(colour(what[:, :3], n, what[:, 6]), 0, 1)
    done[where] = 1
    image = image.reshape(size, size, 3)
    done = done.reshape(size, size)
    # Fargen fortsetter litt utenfor kantene, så skjøtene ikke synes.
    for _ in range(8):
        grown = cv2.dilate(done, np.ones((3, 3), np.uint8))
        total = cv2.blur(image * done[..., None], (3, 3))
        count = cv2.blur(done.astype(np.float32), (3, 3))
        new = (grown > done)
        image[new] = total[new] / np.maximum(count[new], 1e-6)[:, None]
        done = grown
    return image


def picture(name, image):
    size = image.shape[0]
    img = bpy.data.images.new(name, size, size)
    full = np.ones((size, size, 4), np.float32)
    full[..., :3] = image
    img.pixels.foreach_set(full.ravel())
    img.file_format = 'PNG'
    img.pack()
    return img


def material(name, colour=(1, 1, 1), image=None, glow=0, rough=0.7, two_sided=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not two_sided
    shader = m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*colour, 1)
    shader.inputs['Roughness'].default_value = rough
    if image:
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        m.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    if glow:
        shader.inputs['Emission Color'].default_value = (*colour, 1)
        shader.inputs['Emission Strength'].default_value = glow
    return m


def bind(body, rig, weights):
    """weights er {knokkel: vekt per punkt}."""
    for bone, w in weights.items():
        group = body.vertex_groups.new(name=bone)
        for i in np.nonzero(w > 0.01)[0]:
            group.add([int(i)], float(w[i]), 'REPLACE')
    body.parent = rig
    body.modifiers.new('Skjelett', 'ARMATURE').object = rig
