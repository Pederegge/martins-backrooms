"""Lager skipet dere flyr hjem i, og moderskipet som jager dere. Kjøres med Python som har bpy, numpy og Pillow:
python3 fluktskip.py <mappa verden> [jet] [moderskip] [--rask]
Alt er bygget av flate plater med fuger rundt, se plates() i metall.py."""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image

from metall import Kit, Signs, bake, clear, export, matrix, metal, plates, stick, unwrap

OUT = sys.argv[1]
FAST = '--rask' in sys.argv
ONLY = [a for a in sys.argv[2:] if not a.startswith('--')]
PI = math.pi
HINGE = (2.45, -.7, 1.2)   # hengslet til vingene, det samme som WING i jager.js


def across(*heights, lean=0.0):
    """Plan på tvers av skipet, ett for hver z."""
    return [((0, 0, z), (lean, 0, 1)) for z in heights]


def nozzle(b, lamp, at, w, h, deep=.5):
    """Flat dyse med lameller og lepper over og under."""
    x, y, z = at
    b.box('stealth3', (w + .16, h + .14, deep), (x, y, z - deep / 2 + .05), bevel=.03)
    b.box('hole', (w, h, .05), (x, y, z + .06), bevel=0)
    lamp.box('lamp', (w * .94, h * .7, .02), (x, y, z + .09), bevel=0)
    n = max(3, int(w / .17))
    for i in range(n + 1):
        b.box('iron', (.022, h + .06, .26), (x - w / 2 + i * w / n, y, z + .1), bevel=.005)
    for s in (-1, 1):
        b.box('steel', (w + .2, .04, .3), (x, y + s * (h / 2 + .06), z + .08), (s * .12, 0, 0), bevel=.01)


def jet():
    """Stealth jet, i samme mål som cockpiten: øynene dine er i null, nesa peker mot -z og bakken er 1,75 meter under.
    Vingene brettes opp i hangaren. Halen må ikke gå lenger bak enn 5 meter, for der er veggen."""
    clear()
    signs = Signs(512, 512)
    b, text, lamp, gear, glass = Kit('skrog'), Kit('skilt'), Kit('lampe'), Kit('understell'), Kit('glass')
    hx, hy, hz = HINGE
    nose, c1, c2, root = (0, -.72, -7.4), (1.55, -.66, -2.7), (hx, -.62, -.2), (hx, -.6, 4.5)
    front, r1, r2 = (0, -.26, -3.0), (1.16, -.22, -1.0), (1.16, -.2, 1.2)
    h1, h2, h3, q1, q2 = (1.0, .5, 1.75), (2.0, .34, 1.35), (2.3, -.3, .9), (.95, .36, 3.9), (1.95, .22, 3.9)
    spine, end, e0, e1, em = (0, .52, 1.8), (0, .24, 4.3), (0, -.45, 5.0), (1.95, -.45, 4.55), (.95, -.3, 4.55)
    # Oversiden: nesa, skuldrene ved cockpiten, motorhusene og ryggen.
    plates(b, 'stealth', [[nose, front, c1]], across(-6.0, -4.7, -3.6, lean=.35), looks=['stealth', 'stealth', 'stealth2'], out=(.1, 1, 0))
    plates(b, 'stealth', [[front, r1, c1]], across(-2.0, lean=.4), out=(.3, 1, 0))
    plates(b, 'stealth2', [[r1, r2, h3, c2, c1]], across(-1.3, .2, lean=-.5), out=(.3, 1, 0))
    plates(b, 'stealth', [[c2, h3, (2.3, -.3, 4.0), root]], across(1.6, 3.0, lean=.3), looks=['stealth', 'stealth3'], out=(.2, 1, 0))
    plates(b, 'stealth2', [[h1, h2, q2, q1]], across(2.5, 3.3, lean=.3), out=(0, 1, 0))
    plates(b, 'stealth', [[h2, h3, (2.3, -.3, 4.0), q2]], across(2.6, lean=.4), out=(1, .5, 0))
    plates(b, 'stealth', [[spine, h1, q1, end]], across(3.0, lean=.3), out=(-.1, 1, 0))
    plates(b, 'stealth3', [[r2, spine, h1]], out=(0, 1, -.2))
    plates(b, 'stealth', [[q1, q2, e1, em]], out=(0, 1, .6))
    plates(b, 'stealth', [[q2, (2.3, -.3, 4.0), root, e1]], out=(.3, 1, .2))
    plates(b, 'stealth', [[end, q1, em, e0]], out=(0, 1, .3))
    plates(b, 'seam', [[(1.12, -.35, 1.3), (1.0, .46, 1.85), (1.98, .3, 1.5), (2.28, -.35, 1.05)]], out=(0, 0, -1), deep=0)   # mørkt bak luftinntakene
    # Buken.
    k, k1, k2, k0 = (0, -1.1, -2.3), (1.2, -1.24, -1.0), (1.5, -1.22, 3.6), (0, -1.24, 4.0)
    for shape in ([nose, k, k1, c1], [c1, k1, k2, root, c2], [k, k1, k2, k0], [k2, k0, e0, e1, root]):
        plates(b, 'stealth3', [shape], across(-5, -3.4, -.6, 1.4, 2.8), out=(0, -1, 0))
    # Lysstriper langs ryggen og nesa.
    for s in (-1, 1):
        side = lambda p: (s * p[0], p[1], p[2])
        lamp.tube('lamp', [side(Vector(h1).lerp(Vector(q1), t) + Vector((.0, .03, 0))) for t in (.04, .5, .95)], .016, sides=5, steps=1)
        lamp.tube('lamp', [side(Vector(nose).lerp(Vector(c1), t) + Vector((.012, 0, 0))) for t in (.3, .6, .97)], .016, sides=5, steps=1)
        # Luftinntak med gitter.
        b.box('hole', (.95, .42, .1), (s * 1.55, .12, 1.55), (0, s * -.4, 0), bevel=0)
        for i in range(7):
            b.box('iron', (.028, .46, .12), (s * (1.12 + i * .145), .12, 1.7 - i * .061), (0, s * -.4, 0), bevel=.006)
        # Halefinnene heller utover, med gul topp.
        with b.inside((s * 1.45, .2, 3.2), (0, 0, s * -.42)):
            fin = [(0, 0, -.85), (0, 0, 1.45), (0, 1.55, 2.0), (0, 1.78, 1.3)]
            for o in (1, -1):
                plates(b, 'stealth', [[(o * .06 * (1 if y < 1 else .35), y, z) for _, y, z in fin]], [((0, .72, 0), (0, 1, -.25))], mirror=False, out=(o, 0, 0))
            b.box('gold', (.08, .1, .78), (0, 1.69, 1.64), (-.31, 0, 0), bevel=.01)
        with text.inside((s * 1.45, .2, 3.2), (0, 0, s * -.42)):
            stick(text, EMBLEM(signs), .7, (s * .085, .78, .72), (0, s * PI / 2, 0))
        nozzle(b, lamp, (s * 1.12, -.1, 4.62), 1.3, .34)
        # Kanonene under snuta: to løp på hver side i en flat kasse.
        b.box('stealth3', (.42, .22, 1.7), (s * .62, -1.1, -2.9), (.07, 0, 0), bevel=.05)
        for x in (.53, .71):
            b.lathe('iron', [(0, -.5), (.06, -.5), (.06, .3), (.08, .32), (.08, .62), (.05, .62), (.045, .4), (0, .4)], (s * x, -1.05, -3.9), (-PI / 2, 0, 0), sides=12)
        # Missilene henger i hver sin luke under vingeroten.
        with b.inside((s * 2.0, -1.12, -.2)):
            b.lathe('bone', [(0, -.95), (.09, -.93), (.11, -.8), (.11, .7), (.05, .98), (0, 1.04)], (0, 0, 0), (-PI / 2, 0, 0), sides=12)
            b.lathe('gold', [(.113, .42), (.116, .44), (.116, .54), (.113, .56)], (0, 0, 0), (-PI / 2, 0, 0), sides=12)
            b.box('stealth3', (.05, .24, .6), (0, .16, 0))
        # Hengslet til vingen.
        for z in (.4, 1.6, 2.8, 3.9):
            b.rod('steel', .07, .5, (s * (hx + .0), hy + .0, z), (PI / 2, 0, 0), sides=10)
    # Tegnene på nesa.
    for s in (-1, 1):
        roll = s * -.27
        with text.inside((s * .62, -.427, -3.55), (0, 0, 0)), text.inside((0, 0, 0), (-PI / 2 + .09, 0, 0)), text.inside((0, 0, 0), (0, roll, 0)):
            stick(text, signs.text('APE-03', '#e8b02c', None, 60), .2, (0, 0, .05), (0, 0, PI / 2))
    # Kalesjen: mørkt, gyllent glass i stål. Den tegnes bare utenfra.
    low, top, back, rim, shoulder = -.2, 1.07, 2.1, 1.17, .72
    f, a, p1, p2 = (0, low - .02, -3.0), (.62, low, -2.25), (rim, low, -.9), (rim, low, 1.1)
    bb, s1, s2, t1, t2, b0 = (.5, .42, back), (shoulder, .86, -.75), (shoulder, .88, .75), (0, top, -.85), (0, top, .8), (0, .52, back)
    for shape, cut, out in (([f, a, s1, t1], (), (.2, .6, -.6)), ([a, p1, s1], (), (.7, .5, -.3)), ([p1, p2, s2, s1], across(.1), (1, .3, 0)), ([s1, s2, t2, t1], across(.1), (.3, 1, 0))):
        plates(glass, 'visor', [shape], cut, gap=.055, deep=0, seam='stealth3', out=out)
    plates(glass, 'stealth3', [[p2, bb, s2]], out=(.8, .5, .3))
    plates(glass, 'stealth3', [[s2, bb, b0, t2]], out=(.2, 1, .3))
    # Beina den står på i hangaren.
    for x, z in ((0, -3.2), (-1.1, 2.2), (1.1, 2.2)):
        gear.tube('steel', [(x, -1.0, z), (x * 1.05, -1.4, z + .05), (x * 1.1, -1.68, z)], .065, sides=8, steps=2)
        gear.tube('iron', [(x, -1.0, z + .4), (x * 1.1, -1.42, z + .06)], .038, sides=8, steps=1)
        for d in (-.1, .1):
            gear.rod('rubber', .17, .1, (x * 1.1 + d, -1.58, z), (0, 0, PI / 2), sides=18, bevel=.02)
            gear.rod('steel', .08, .11, (x * 1.1 + d, -1.58, z), (0, 0, PI / 2), sides=10)
    # Vingene, målt fra hengslet.
    wings = []
    for s in (-1, 1):
        w, light = Kit('vinge-v' if s < 0 else 'vinge-h'), Kit('vingelys-v' if s < 0 else 'vingelys-h')
        rows = {'root0': (0, 0, -1.4), 'tip0': (4.35, -.12, 2.45), 'tip1': (4.5, -.12, 3.3), 'saw': (2.3, -.02, 2.7), 'root1': (0, 0, 3.3)}
        edge = [rows[n] for n in ('root0', 'tip0', 'tip1', 'saw', 'root1')]
        thick = {'root0': .02, 'tip0': .01, 'tip1': .01, 'saw': .02, 'root1': .02}
        ridge = [(0, .12, .6), (2.9, .0, 2.05)]
        cuts = [((x, 0, 0), (1, 0, .35)) for x in (1.3, 2.6, 3.7)]
        flip = lambda p: (s * p[0], p[1], p[2])
        for up in (1, -1):
            lift = lambda p: flip((p[0], p[1] if up > 0 else 2 * -.02 + p[1] - 2 * max(0, p[1]), p[2]))
            shapes = ([edge[0], ridge[0], ridge[1], edge[1]], [ridge[0], edge[4], edge[3], ridge[1]], [ridge[1], edge[3], edge[2], edge[1]])
            for j, shape in enumerate(shapes):
                plates(w, 'stealth' if up > 0 else 'stealth3', [[lift(p) for p in shape]], [(flip(p), flip(n)) for p, n in cuts], mirror=False, out=(0, up, 0), looks=['stealth', 'stealth2', 'stealth', 'stealth3'] if up > 0 else None, seed=3 + j)
        lead = lambda t: Vector(edge[0]).lerp(Vector(edge[1]), t)
        for t0, t1 in ((.0, .1), (.76, 1.0)):
            w.tube('gold', [flip(lead(t0)), flip(lead((t0 + t1) / 2)), flip(lead(t1))], .045, sides=6, steps=1)
        w.tube('stealth3', [flip(lead(.1)), flip(lead(.4)), flip(lead(.76))], .035, sides=6, steps=1)
        light.tube('lamp', [flip(lead(t) + Vector((.01, .0, -.035))) for t in (.13, .4, .74)], .018, sides=5, steps=1)
        light.rod('lamp', .045, .22, flip((4.5, -.11, 3.0)), (PI / 2, 0, 0), sides=8)
        for kit in (w, light):
            o = kit.object()
            o.matrix_world = matrix((s * hx, hy, hz))
            wings.append(o)
    solid = [b.object(), gear.object(), glass.object(), wings[0], wings[2]]
    print('trekanter', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in solid}, flush=True)
    unwrap(solid, .0015)
    bake(solid, metal(bevel=.012, dirt=.4, grain=.7, chips=.5), 'stealthjet', 1024 if FAST else 2048, f'{OUT}/bilder', samples=2 if FAST else 8)
    signs.sheet.save(f'{OUT}/bilder/stealthjet-skilt.webp', quality=92, method=5, exact=True)
    export([*solid, wings[1], wings[3], text.object(), lamp.object()], f'{OUT}/modeller/stealthjet.glb')


def EMBLEM(signs):
    if 'ape' not in signs.known:
        im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'apemerke.png')).convert('RGBA')
        signs.known['ape'] = signs.place(im.resize((300, round(300 * im.height / im.width)), Image.LANCZOS))
    return signs.known['ape']


# --- Moderskipet ---

PART = math.tau / 8
TOP = [(41, -.5), (38, 2.2), (31, 4.6), (24, 6.4), (18.5, 7.6)]       # (radius, høyde) fra kanten og inn
UNDER = [(41, -1.8), (35, -5.5), (26, -9), (15, -11.5), (6, -12.5), (1.2, -12.6)]


def on(r, y, a):
    """Et sted på skipet. a går rundt på samme måte som delene settes sammen i spillet."""
    return (r * math.cos(a), y, -r * math.sin(a))


def height(rows, r):
    order = sorted(rows)
    return float(np.interp(r, [p[0] for p in order], [p[1] for p in order]))


def moderskip():
    """En åttedel av skroget, én kanon hel og én i stykker, ett skjold og kommandosenteret. Spillet setter det sammen, se moderskip.js. Ett mål her er en meter på et skip som er 82 meter bredt."""
    clear()
    r = random.Random(5)
    b = Kit('del')
    b.density = 1.0
    # Pansret, med ulikt mange plater i hver ring.
    for rows, counts, looks in ((TOP, (6, 5, 4, 3), ['alien', 'alien', 'alien2', 'alien3']), (UNDER, (5, 4, 3, 2, 1), ['alien3', 'alien', 'alien3'])):
        for (ra, ya), (rb, yb), n in zip(rows, rows[1:], counts):
            for i in range(n):
                a, c = i * PART / n, (i + 1) * PART / n
                m = (a + c) / 2
                out = on(yb - ya if rows is TOP else ya - yb, (ra - rb) * (1 if rows is TOP else -1), m)
                plates(b, 'alien', [[on(ra, ya, a), on(ra, ya, c), on(rb, yb, c), on(rb, yb, a)]], mirror=False, out=out, gap=.35, deep=.22 + .3 * r.random(), looks=looks, dice=r)
    n = 6
    for i in range(n):
        a, c = i * PART / n, (i + 1) * PART / n
        for (r0, y0), (r1, y1) in (((41, -.5), (40.2, -.8)), ((40.2, -.8), (40.2, -1.5)), ((40.2, -1.5), (41, -1.8))):
            b._finish([b.bm.faces.new([b.bm.verts.new(on(*p)) for p in ((r0, y0, a), (r1, y1, a), (r1, y1, c), (r0, y0, c))])], 'seam')
    for i in range(10):
        a = (i + .5) * PART / 10
        if i % 5 != 2:
            b.box('lamp', (.5, .55, 2.2), on(40.35, -1.15, a), (0, a, 0), bevel=0, glow=1.0)
    # Tunge ribber som griper rundt kanten.
    for a in (PART * .25, PART * .75):
        b.tube('alien3', [on(26, -9.6, a), on(35, -6.2, a), on(41.6, -1.9, a), on(41.4, -.3, a), on(38, 3.0, a), on(30, 5.6, a), on(23, 7.3, a), on(18.6, 8.4, a)], .62, sides=6, steps=1)
    b.tube('bone', [on(38.4, 2.9, .0), on(31, 5.2, .0), on(24, 7.0, .0), on(19, 8.2, .0)], .4, sides=5, steps=1)
    # Hus, tårn og rør oppå platene, og færre under. Uten skrå kanter, for lyset i kantene er bakt inn og det er hundrevis av dem.
    for i in range(46):
        a, R, s = r.random() * PART, r.uniform(20, 38.5), r.uniform(.5, 1.5)
        y = height(TOP, R)
        size = (s * r.uniform(.6, 2.0), r.uniform(.5, 1.7), s * r.uniform(.7, 1.6))
        b.box(r.choice(['alien2', 'alien3', 'alien', 'alien']), size, on(R, y + size[1] * .35, a), (0, a, -.2), bevel=0)
        if i % 5 == 0:
            b.box('lamp', (.16, .22, .5), on(R + size[0] * .5 + .05, y + size[1] * .5, a), (0, a, 0), bevel=0, glow=.8)
    for i in range(7):
        a, R = r.uniform(.05, .95) * PART, r.uniform(21, 35)
        b.rod('iron', .1, r.uniform(2.5, 5.5), on(R, height(TOP, R) + 2, a), sides=5)
    for R, h in ((34.6, .32), (27.6, .3)):
        y = height(TOP, R)
        b.tube('iron', [on(R, y + h, PART * k / 6) for k in range(7)], .22, sides=5, steps=1)
    for i in range(22):
        a, R, s = r.random() * PART, r.uniform(9, 37), r.uniform(.6, 1.7)
        b.box(r.choice(['alien2', 'alien3', 'alien']), (s * 1.6, .9, s), on(R, height(UNDER, R) - .2, a), (0, a, .25), bevel=0)
    # Undersiden dere ser når det flyr over: en ring av lys, og store luker.
    for R, w in ((30.5, 1.5), (20.5, 1.2), (10.5, 1.0)):
        for k in range(max(2, round(R * PART / 5))):
            n = max(2, round(R * PART / 5))
            a = (k + .5) * PART / n
            b.rod('alien3', w, .8, on(R, height(UNDER, R) - .15, a), (0, 0, .3), sides=12, smooth=False)
            b.rod('lamp', w * .62, .3, on(R, height(UNDER, R) - .5, a), (0, 0, .3), sides=12, glow=1.0)

    # Kanonen, hel og i stykker. Den står i null og peker mot +z.
    def cannon(kit, dead):
        kit.lathe('alien3', [(4.6, -1.4), (4.6, .4), (3.9, 1.2)], sides=14, smooth=False)
        if dead:
            kit.lathe('seam', [(3.9, 1.2), (3.1, .7), (1.6, .2), (0, .1)], sides=14, smooth=False)
            for i in range(9):
                a = r.random() * math.tau
                kit.box(r.choice(['alien3', 'iron', 'alien']), (r.uniform(.4, 1.6), r.uniform(.8, 2.8), r.uniform(.2, .7)), (3.0 * math.cos(a), 1.2, 3.0 * math.sin(a)), (r.uniform(-.9, .9), a, r.uniform(-.9, .9)), bevel=0)
            with kit.inside((-1.3, 1.6, 1.0), (.5, -.35, .2)):
                kit.lathe('alien', [(0, 0), (1.0, 0), (1.0, 1.9), (.7, 2.2), (.65, 3.2), (.45, 3.4), (.4, 2.6), (0, 2.6)], (0, 0, 0), (PI / 2, 0, 0), sides=9)
            return
        kit.lathe('lamp', [(3.95, 1.15), (4.12, 1.32), (3.85, 1.5)], sides=20, glow=1.0)
        kit.lathe('alien2', [(3.75, 1.0), (3.6, 2.3), (2.8, 3.6), (1.3, 4.3), (0, 4.4)], sides=9, smooth=False)
        for s in (-1, 1):
            with kit.inside((s * 1.45, 2.2, 1.7), (-.12, 0, 0)):
                kit.lathe('alien', [(0, 0), (1.05, 0), (1.05, 2.0), (.75, 2.4), (.62, 7.0), (.9, 7.1), (.9, 8.1), (.55, 8.2), (.5, 7.2), (0, 7.2)], (0, 0, 0), (PI / 2, 0, 0), sides=9)
                for j in range(3):
                    kit.lathe('bone', [(.7, 0), (1.0, .12), (1.0, .38), (.7, .5)], (0, 0, 2.9 + j * 1.1), (PI / 2, 0, 0), sides=9)
                kit.rod('lamp', .5, .1, (0, 0, 7.9), (PI / 2, 0, 0), sides=11, glow=1.0)
        kit.box('alien3', (1.2, 1.3, 2.4), (0, 2.6, 2.4), bevel=.2)
    whole, wreck = Kit('kanon'), Kit('kanon-vrak')
    cannon(whole, False)
    cannon(wreck, True)

    # Ett av de tolv skjoldene, med hengslet i null. Det lener seg innover over kuppelen.
    leaf = Kit('skjold')
    shape = [(0, 0, 4.45), (6.5, .3, 4.36), (12.5, -2.2, 3.7), (17.8, -6.2, 2.35), (21.6, -12.6, .75)]
    for (y0, z0, w0), (y1, z1, w1) in zip(shape, shape[1:]):
        plates(leaf, 'alien2', [[(-w0, y0, z0 + .4), (w0, y0, z0 + .4), (w1, y1, z1 + .4), (-w1, y1, z1 + .4)]], [((0, 0, 0), (1, 0, 0))] if y0 else (), mirror=False, out=(0, .4, 1), gap=.3, deep=.35, looks=['alien', 'alien2'], dice=r)
        plates(leaf, 'alien3', [[(-w0, y0, z0 - .1), (w0, y0, z0 - .1), (w1, y1, z1 - .1), (-w1, y1, z1 - .1)]], mirror=False, out=(0, -.4, -1), gap=.3, deep=.1)
    leaf.tube('bone', [(0, y, z + .8) for y, z, _ in shape[:4]], .4, sides=5, steps=1)
    leaf.rod('iron', .7, 7.5, (0, 0, .2), (0, 0, PI / 2), sides=8)
    leaf.box('lamp', (3.2, .3, .15), (0, 1.5, .95), bevel=0, glow=1.0)

    # Kommandosenteret: kragen, gulvet, ribbene i glasset og pulten.
    d = Kit('kuppel')
    d.lathe('alien3', [(19, 7.2), (18.6, 9.6), (17.2, 10.4), (16.2, 10.4), (16.0, 9.0), (0, 9.0)], sides=36)
    d.lathe('lamp', [(17.5, 10.35), (17.05, 10.72), (16.6, 10.45)], sides=36, glow=1.0)
    dome = [(16.4 * math.cos(t), 10.2 + 22 * math.sin(t)) for t in np.linspace(0, 1.27, 8)]
    for i in range(12):
        a = (i + .5) * math.tau / 12   # ingen ribbe rett foran ansiktet
        d.tube('alien3', [on(R + .12, y, a) for R, y in dome], .34, sides=5, steps=1)
    d.lathe('alien3', [(dome[-1][0] + .5, dome[-1][1] - .2), (3.4, 32.1), (0, 33.2)], sides=16)
    for i in range(9):
        a = -PI / 2 + (i - 4) * .2
        with d.inside(on(12.6, 10.6, a), (0, a + PI / 2, 0)):
            d.box('alien3', (2.3, 2.6, 1.4), (0, 0, 0), (-.5, 0, 0), bevel=.15)
            d.box('lamp', (1.8, .1, .9), (0, 1.35, -.2), (.35, 0, 0), bevel=0, glow=[1.0, .6, .8][i % 3])
    for i in range(10):
        a = PI * .12 + i * PI * .76 / 9
        d.box('alien3', (1.6, 7 + 3 * (i % 2), 3.2), on(14.2, 12.5, a), (0, a, 0), bevel=.2)
        d.box('lamp', (.1, 2.4, 1.6), on(13.3, 13.5, a), (0, a, 0), bevel=0, glow=.7)

    b.density, whole.density = 1.0, 1.0
    solid = [k.object() for k in (b, whole, wreck, leaf, d)]
    print('trekanter', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in solid}, flush=True)
    unwrap(solid, .0012)
    bake(solid, metal(bevel=.1, dirt=3.5, grain=.05, chips=.5), 'moderskip', 1024 if FAST else 2048, f'{OUT}/bilder', samples=2 if FAST else 8)
    export(solid, f'{OUT}/modeller/moderskip.glb')


if __name__ == '__main__':
    os.makedirs(f'{OUT}/modeller', exist_ok=True)
    for name in ONLY or ['jet', 'moderskip']:
        globals()[name]()
