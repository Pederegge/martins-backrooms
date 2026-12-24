"""Lager teknologien i spillet: konsollen på tribunen, nøkkelstasjonen, strømkjernen, klokka og kontrollrommet bak speilet.
python3 teknikk.py <mappa verden> [maskin] [teknikk] [kontroll] [lobby] [--rask]"""
import math
import os
import random
import sys

import bpy  # må lastes før bmesh i metall.py

from metall import PAINT, Kit, Signs, bake, clear, export, metal, stick, unwrap
from skip import hazard, ring

OUT = sys.argv[1]
FAST = '--rask' in sys.argv
ONLY = [a for a in sys.argv[2:] if not a.startswith('--')]
PI = math.pi
FRONT = (PI / 2, 0, 0)     # en sylinder som peker mot z
CREAM, GREY, WARN = '#d8d6c8', '#a8a698', '#b8a583'
PAINT.update({'lys-g': ('#a98f64', 0, .5, 0), 'lys-r': ('#7a3022', 0, .5, 0), 'lys-a': ('#7a5c36', 0, .5, 0)})
rnd = random.Random(11)


class Pieces:
    """Flere ting på ett ark. Hver ting er en form og et eget nett med trykk."""

    def __init__(self, name, wide=1024, high=512):
        clear()
        self.name = name
        self.signs = Signs(wide, high)
        self.all = {}

    def new(self, name, density=1.0):
        thing = Thing(self, name, density)
        self.all[name] = thing
        return thing

    def finish(self, size, **paint):
        shapes = [t.kit.object() for t in self.all.values()]
        words = [t.text.object() for t in self.all.values() if len(t.text.bm.faces)]
        print('trekanter', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in shapes}, flush=True)
        unwrap(shapes, .002)
        # Formene bakes langt fra hverandre, så de ikke skygger for hverandre.
        for i, o in enumerate(shapes):
            o.location.x = i * 12
        bake(shapes, metal(nicks=.12, **paint), self.name, size // (2 if FAST else 1), f'{OUT}/bilder', samples=2 if FAST else 8, small=1 if size <= 1024 else 2)
        for o in shapes:
            o.location.x = 0
        self.signs.sheet.save(f'{OUT}/bilder/{self.name}-skilt.webp', quality=92, method=5, exact=True)
        export(shapes + words, f'{OUT}/modeller/{self.name}.glb')


class Thing:
    def __init__(self, pieces, name, density):
        self.signs = pieces.signs
        self.kit, self.text = Kit(name), Kit(f'{name}-skilt')
        self.kit.density = density

    def inside(self, at, turn=(0, 0, 0)):
        frames = [k.inside(at, turn) for k in (self.kit, self.text)]

        class Both:
            def __enter__(self):
                [f.__enter__() for f in frames]

            def __exit__(self, *a):
                [f.__exit__() for f in frames]
        return Both()

    def label(self, words, high, at, colour=CREAM, size=30, turn=(0, 0, 0)):
        stick(self.text, self.signs.text(words, colour, None, size), high * (words.count('\n') + 1) * 1.25, at, turn)

    def stripes(self, wide, high, at, turn=(0, 0, 0)):
        stick(self.text, self.signs.draw('fare', 300, 24, hazard, 4), high, at, turn, wide=wide)

    def vents(self, w, h, n, at, look='hole'):
        """Spalter med skrå lameller."""
        x, y, z = at
        for i in range(n):
            v = y + h * ((i + .5) / n - .5)
            self.kit.box(look, (w, h / n * .5, .002), (x, v, z), bevel=0)
            self.kit.box('iron', (w, h / n * .3, h / n * .35), (x, v + h / n * .32, z), (.5, 0, 0), bevel=0)

    def bolts(self, spots, r, look='steel', turn=FRONT):
        for at in spots:
            self.kit.rod(look, r, r * .9, at, turn, sides=6, smooth=False)


# --- Konsollen på tribunen ---

def maskin():
    p = Pieces('maskin', 512, 256)
    t = p.new('maskin')
    k = t.kit
    # Fundamentet er boltet fast i steinen.
    k.box('iron', (2.5, .12, 1.7), (0, .06, 0), bevel=.03)
    k.box('panel', (2.1, .5, 1.3), (0, .36, 0), bevel=.05, steps=2)
    for s in (-1, 1):
        for z in (-.7, .7):
            k.box('mid', (.34, .2, .26), (s * 1.1, .16, z), bevel=.03)
            k.rod('steel', .06, .1, (s * 1.12, .29, z), sides=6, smooth=False)
        with t.inside((s * .74, .36, .652)):
            k.plate('grey', .5, .36, deep=.03, inset=.05, r=.018, bevel=.01)
            t.vents(.34, .22, 6, (0, 0, .016))
        k.box('dark', (.1, .42, 1.0), (s * 1.06, .36, 0), bevel=.03)
        # Kjøleribber på siden.
        for i in range(6):
            k.box('iron', (.12, .34, .03), (s * 1.12, .37, -.4 + i * .16), bevel=.006)
    # Midtstykket med spolen, og en ring av plater rundt.
    k.lathe('dark', [(.74, .6), (.74, .68), (.6, .74), (.52, .8), (.52, 1.16), (.62, 1.22), (.62, 1.34), (.44, 1.42), (.3, 1.42), (.26, 1.3), (0, 1.3)], sides=32)
    for i in range(12):
        a = i * PI / 6
        with k.inside((0, 0, 0), (0, a, 0)):
            k.box('mid' if i % 2 else 'panel', (.2, .3, .05), (0, .98, .53), bevel=.014)
            k.box('lamp', (.1, .014, .012), (0, 1.09, .558), bevel=0, glow=1.0)
            k.rod('steel', .02, .03, (0, 1.36, .54), sides=6, smooth=False)
    # Pulten foran, med skjermer og fysiske brytere.
    with t.inside((0, .98, .82), (-.62, 0, 0)):
        k.box('panel', (1.5, .62, .12), bevel=.025, steps=2)
        k.plate('grey', .46, .5, (-.49, 0, .064), inset=.03, r=.011)
        k.plate('grey', .46, .5, (.49, 0, .064), inset=.03, r=.011)
        k.box('black', (.48, .44, .05), (0, .02, .066), bevel=.012, steps=2)
        k.box('glass', (.42, .36, .012), (0, .02, .09), bevel=.004)
        for i in range(9):   # en graf av lys på glasset
            h = .05 + .2 * rnd.random()
            k.box('lamp', (.022, h, .003), (-.16 + i * .04, -.13 + h / 2, .0975), bevel=0, glow=.7)
        for s in (-1, 1):
            k.box('black', (.36, .14, .03), (s * .49, .13, .072), bevel=.008)
            for i in range(6):
                for j in range(2):
                    look = rnd.choice(('lys-g', 'lys-a', 'black', 'black', 'black', 'black'))
                    k.box(look, (.034, .03, .008), (s * .49 - .125 + i * .05, .1 + j * .055, .088), bevel=.002, glow=.9 if look != 'black' else 0)
            for i in range(5):
                k.toggle((s * .49 - .14 + i * .07, -.03, .068), up=rnd.random() < .5, size=2.2)
            for i in range(3):
                k.knob((s * .49 - .11 + i * .11, -.15, .068), .032, rnd.uniform(-1, 1))
        k.tube('steel', [(-.68, -.33, .02), (-.66, -.36, .1), (0, -.36, .12), (.66, -.36, .1), (.68, -.33, .02)], .018, sides=8, steps=3)
        t.label('PROJECTION CORE', .034, (0, .262, .0625), CREAM)
    k.box('dark', (1.1, .5, .3), (0, .72, .6), (-.2, 0, 0), bevel=.03)
    # To tunge armer holder ringene rundt kula.
    for s in (-1, 1):
        for size, at, turn, look in (((.26, .78, .34), (.86, 1.02, 0), -.16, 'panel'), ((.2, .86, .28), (1.0, 1.78, 0), .06, 'dark'), ((.2, .62, .26), (.86, 2.52, 0), .5, 'panel')):
            k.box(look, size, (s * at[0], at[1], 0), (0, 0, s * turn), bevel=.03, steps=2)
        k.box('mid', (.05, .62, .2), (s * 1.12, 1.78, 0), (0, 0, s * .06), bevel=.014)
        for y in (1.42, 2.16):
            k.rod('iron', .15, .36, (s * (.98 if y < 2 else 1.0), y, 0), FRONT, sides=20, bevel=.012)
            for z in (-.19, .19):
                k.rod('steel', .07, .03, (s * (.98 if y < 2 else 1.0), y, z), FRONT, sides=6, smooth=False)
        # Stempel og stang på hver side av armen, og kabler inn til spolene.
        for z in (-.21, .21):
            k.rod('iron', .05, .5, (s * .8, 1.32, z), (0, 0, s * -.24), sides=12)
            k.rod('steel', .028, .7, (s * .9, 1.78, z), (0, 0, s * -.17), sides=10)
        for i, look in enumerate(('rubber', 'black', 'rubber')):
            z = -.07 + i * .07
            k.tube(look, [(s * .7, .6, z), (s * 1.18, .8, z), (s * 1.2, 1.4, z), (s * 1.17, 2.1, z), (s * 1.0, 2.62, z), (s * .5, 2.86, z)], .026, sides=8, steps=4)
        # Tre fingre med emittere peker mot kula.
        for y, turn in ((1.72, .55), (2.15, 0), (2.58, -.55)):
            with k.inside((0, 2.15, 0), (0, 0, 0)), k.inside((0, 0, 0), (0, 0, s * -turn if s > 0 else PI + turn)):
                k.rod('iron', .075, .3, (.8, 0, 0), (0, 0, PI / 2), sides=14)
                k.rod('brass', .05, .16, (.62, 0, 0), (0, 0, PI / 2), sides=12, top=.05)
                k.rod('lamp', .034, .012, (.538, 0, 0), (0, 0, PI / 2), sides=12, glow=1.0)
    # Ringene over og under kula, med spoler av messing.
    for y, d in ((1.52, 1), (2.8, -1)):
        k.lathe('iron', [(.42, -.05), (.52, -.05), (.55, 0), (.52, .05), (.42, .05), (.39, 0), (.42, -.05)], (0, y, 0), sides=36)
        for i in range(16):
            with k.inside((0, y, 0), (0, i * PI / 8, 0)):
                k.box('brass' if i % 2 else 'dark', (.09, .135, .2), (0, 0, .47), bevel=.012)
    # Toppen: et lokk med antenner som sender bildet ut.
    k.lathe('panel', [(.3, 2.86), (.62, 2.9), (.66, 2.98), (.5, 3.1), (.2, 3.16), (.2, 3.3), (.12, 3.34), (0, 3.34)], sides=28)
    for i in range(6):
        with k.inside((0, 0, 0), (0, i * PI / 3 + .3, 0)):
            k.box('hole', (.16, .012, .1), (0, 3.07, .5), (.52, 0, 0), bevel=0)
            k.rod('iron', .022, .5, (0, 3.26, .36), (.35, 0, 0), sides=8, top=.01)
            k.rod('lamp', .02, .04, (0, 3.5, .446), (.35, 0, 0), sides=8, glow=1.0)
    t.stripes(1.9, .06, (0, .145, .8515))
    t.label('HIGH VOLTAGE', .06, (0, .36, .6515), WARN)
    p.finish(1024, bevel=.014, dirt=.5, grain=.6, chips=.9)


# --- Nøkkelstasjonen, nøkkelen, kjernen, livet og klokka ---

def teknikk():
    p = Pieces('teknikk', 1024, 512)
    # Stasjonen er lav, for i lobbyen står den på det store bordet. Undersiden er på 0,425.
    t = p.new('stasjon', 1.0)
    k = t.kit
    with t.inside((0, .425, 0), (0, PI / 8, 0)):   # så en flate vender fram, ikke et hjørne
        k.lathe('iron', [(.33, 0), (.36, .004), (.36, .016), (.34, .02)], sides=8, smooth=False)
        k.lathe('panel', [(.34, .018), (.35, .024), (.345, .05), (.3, .072), (.225, .078), (.215, .07)], sides=8, smooth=False)
    with t.inside((0, .425, 0)):
        k.lathe('black', [(.216, .072), (.21, .05), (.13, .046), (.12, .05)], sides=40)
        # Linsa i midten, med ring av stål og lys under.
        k.lathe('steel', [(.125, .046), (.125, .062), (.115, .068), (.1, .066), (.098, .052)], sides=36)
        k.lathe('glass', [(.1, .054), (.06, .064), (0, .067)], sides=28)
        k.lathe('lamp', [(.2, .0515), (.194, .0535), (.188, .0515)], sides=48, glow=1.0)
        for i in range(8):
            with t.inside((0, 0, 0), (0, i * PI / 4, 0)):
                # Hver kant har en skrudd plate. Annenhver har en klo som holder biten på plass.
                with t.inside((0, .0612, .298), (-PI / 2 + .487, 0, 0)):
                    if i % 2:
                        k.plate('grey', .18, .042, (0, 0, .001), deep=.006, inset=.009, r=.004)
                        for j in range(5):
                            k.box('hole', (.012, .026, .002), (-.036 + j * .018, 0, .005), bevel=0)
                    else:
                        k.box('black', (.16, .04, .006), (0, 0, .001), bevel=.002)
                if i % 2 == 0:
                    k.box('mid', (.05, .03, .1), (0, .076, .245), bevel=.006, steps=2)
                    k.box('steel', (.032, .05, .03), (0, .098, .2), (.35, 0, 0), bevel=.005)
                    k.box('iron', (.034, .01, .026), (0, .1, .245), bevel=.003)
                    for s in (-1, 1):
                        k.screw((s * .017, .0915, .275), .005, (-PI / 2, 0, 0), spin=s + i)
    t.label('KEY ASSEMBLY', .013, (0, .462, .3245), CREAM)
    for turn in (PI / 2, PI, -PI / 2):
        with t.inside((0, 0, 0), (0, turn, 0)):
            t.stripes(.14, .012, (0, .462, .3245))
    # Foten brukes der stasjonen står på gulvet.
    t = p.new('fot', .5)
    k = t.kit
    k.lathe('iron', [(.4, 0), (.42, .02), (.4, .05), (.3, .07)], sides=8, smooth=False)
    k.lathe('panel', [(.24, .06), (.2, .12), (.18, .34), (.26, .425)], sides=8, smooth=False)
    for i in range(4):
        with k.inside((0, 0, 0), (0, i * PI / 2, 0)):
            k.box('mid', (.08, .3, .05), (0, .24, .2), (.0, 0, 0), bevel=.01)
            k.rod('steel', .016, .02, (0, .06, .34), sides=6, smooth=False)
        k.tube('rubber', [(.17 * math.cos(i * 1.57 + .8), .42, .17 * math.sin(i * 1.57 + .8)), (.22 * math.cos(i * 1.57 + .8), .24, .22 * math.sin(i * 1.57 + .8)), (.26 * math.cos(i * 1.57 + .8), .06, .26 * math.sin(i * 1.57 + .8))], .012, sides=6, steps=3)

    # Nøkkelen er frest stål med lys i sporene. De fire delene ligger rundt midten av den ferdige nøkkelen.
    def arc(k, look, r, w, deep, a0, a1, z=0, n=14, **more):
        """En bue med firkantet snitt rundt midten av ringen."""
        def build(b):
            rows = []
            for i in range(n + 1):
                a = a0 + (a1 - a0) * i / n
                rows.append([b.verts.new((q * math.cos(a), .16 + q * math.sin(a), h)) for q, h in ((r - w / 2, z - deep / 2 + .004), (r - w / 2 + .004, z - deep / 2), (r + w / 2 - .004, z - deep / 2), (r + w / 2, z - deep / 2 + .004), (r + w / 2, z + deep / 2 - .004), (r + w / 2 - .004, z + deep / 2), (r - w / 2 + .004, z + deep / 2), (r - w / 2, z + deep / 2 - .004))])
            for low, high in zip(rows, rows[1:]):
                for i in range(8):
                    j = (i + 1) % 8
                    b.faces.new([low[i], high[i], high[j], low[j]][::-1])
            b.faces.new(rows[0][::-1])
            b.faces.new(rows[-1])
        return k._add(build, (0, 0, 0), (0, 0, 0), look, **more)

    for side, name in ((1, 'bit-0'), (-1, 'bit-1')):
        t = p.new(name, 1.7)
        k = t.kit
        a0, a1 = (PI / 2 + .03, PI * 1.5 - .03) if side > 0 else (-PI / 2 + .03, PI / 2 - .03)
        arc(k, 'steel', .115, .046, .03, a0, a1)
        arc(k, 'black', .115, .024, .034, a0 + .18, a1 - .18)
        for z in (-1, 1):
            for i in range(5):
                a = a0 + .3 + (a1 - a0 - .6) * i / 4
                at = (.115 * math.cos(a), .16 + .115 * math.sin(a), z * .0172)
                k.box('lamp', (.042, .007, .002), at, (0, 0, a - PI / 2), bevel=0, glow=1.0)
        for a in (a0 + .07, a1 - .07):
            k.box('panel', (.018, .054, .042), (.115 * math.cos(a), .16 + .115 * math.sin(a), 0), (0, 0, a - PI / 2), bevel=.004, steps=2)
            for z in (-1, 1):
                k.screw((.115 * math.cos(a), .16 + .115 * math.sin(a), z * .021), .0055, (0, 0 if z > 0 else PI, 0), spin=a)
        if side > 0:
            # Brikken i midten av ringen.
            k.box('steel', (.07, .018, .018), (-.062, .16, 0), bevel=.003)
            k.box('black', (.062, .062, .026), (-.004, .16, 0), bevel=.005, steps=2)
            for z in (-1, 1):
                for w, h, look in ((.034, .034, 'lamp'), (.024, .024, 'black')):
                    k.box(look, (w, h, .002 if look == 'lamp' else .003), (-.004, .16, z * .0136), bevel=0, glow=1.0 if look == 'lamp' else 0)
                k.box('lamp', (.01, .01, .002), (-.004, .16, z * .0152), bevel=0, glow=1.0)
                for i in range(4):
                    for y in (.1955, .1245):
                        k.box('brass', (.004, .009, .003), (-.0205 + i * .011, y, z * .006), bevel=0)
        else:
            for a in (-.9, 0, .9):
                k.box('panel', (.044, .022, .022), (.15 * math.cos(a), .16 + .15 * math.sin(a), 0), (0, 0, a), bevel=.004, steps=2)
                k.box('steel', (.012, .016, .016), (.176 * math.cos(a), .16 + .176 * math.sin(a), 0), (0, 0, a), bevel=.003)
    t = p.new('bit-2', 1.7)
    k = t.kit
    k.box('steel', (.04, .17, .028), (0, -.055, 0), bevel=.005, steps=2)
    k.box('panel', (.06, .02, .042), (0, .03, 0), bevel=.004)
    k.rod('iron', .033, .022, (0, -.02, 0), sides=6, smooth=False)
    k.box('steel', (.048, .012, .036), (0, -.134, 0), bevel=.003)
    for z in (-1, 1):
        k.box('lamp', (.008, .075, .002), (0, -.082, z * .0156), bevel=0, glow=1.0)
        for y in (-.045, -.12):
            k.screw((0, y + (.0 if y < -.1 else .0), z * .0155), .005, (0, 0 if z > 0 else PI, 0))
    t = p.new('bit-3', 1.7)
    k = t.kit
    k.box('steel', (.036, .13, .026), (0, -.215, 0), bevel=.005, steps=2)
    for y, w in ((-.18, .09), (-.225, .06), (-.265, .1)):
        k.box('steel', (w, .024, .02), (w / 2, y, 0), bevel=.003)
        k.box('brass', (.012, .026, .022), (w - .006, y, 0), bevel=.002)
        k.box('lamp', (w * .45, .005, .0225), (w * .45, y, 0), bevel=0, glow=1.0)

    # Strømkjernen: et rør av glass i et bur av stål, med håndtak i hver ende.
    t = p.new('kjerne', 1.2)
    k = t.kit
    for s in (-1, 1):
        k.lathe('panel', [(.1, .13), (.118, .136), (.118, .2), (.105, .214), (.05, .218), (0, .218)] if s > 0 else [(0, -.218), (.05, -.218), (.105, -.214), (.118, -.2), (.118, -.136), (.1, -.13)], sides=28)
        k.lathe('steel', [(.06, s * .13 - .01), (.108, s * .13 - .01), (.108, s * .13 + .01), (.06, s * .13 + .01)], sides=28)
        k.lathe('lamp', [(.1185, s * .185 - .004), (.1195, s * .185), (.1185, s * .185 + .004)], sides=36, glow=1.0)
        k.tube('steel', [(-.075, s * .212, 0), (-.07, s * .262, 0), (0, s * .272, 0), (.07, s * .262, 0), (.075, s * .212, 0)], .0105, sides=8, steps=3)
        for i in range(8):
            a = i * PI / 4 + .39
            k.rod('steel', .009, .008, (.088 * math.cos(a), s * .216, .088 * math.sin(a)), sides=6, smooth=False)
    for i in range(4):
        a = i * PI / 2 + PI / 4
        with k.inside((0, 0, 0), (0, a, 0)):
            k.box('mid', (.022, .27, .016), (0, 0, .101), bevel=.004)
            for y in (-.09, .09):
                k.screw((0, y, .1095), .0055, spin=y * 30 + i)
    k.rod('iron', .016, .26, sides=10)
    for y in (-.075, 0, .075):
        k.lathe('brass', [(.016, y - .008), (.04, y - .005), (.04, y + .005), (.016, y + .008)], sides=20)
    t.label('POWER CORE', .024, (0, .167, .1192))
    t.stripes(.12, .014, (0, -.167, .1192))
    t.label('POWER CORE', .024, (0, .167, -.1192), turn=(0, PI, 0))

    # Et ekstra liv er en ampulle i en ramme.
    t = p.new('ampulle', 1.3)
    k = t.kit
    for s in (-1, 1):
        k.lathe('panel', [(.0, -.12), (.035, -.12), (.046, -.112), (.046, -.078), (.036, -.07)] if s < 0 else [(.036, .07), (.046, .078), (.046, .102), (.036, .112), (.018, .114), (.018, .14), (.0, .142)], sides=20)
        k.box('steel', (.012, .15, .012), (s * .043, 0, 0), bevel=.003)
        k.lathe('steel', [(.03, s * .07 - .004), (.0475, s * .07 - .004), (.0475, s * .07 + .004), (.03, s * .07 + .004)], sides=20)
    k.rod('iron', .024, .014, (0, .149, 0), sides=14, bevel=.003)
    t.label('1 LIFE', .014, (0, -.095, .0468))
    # Klokka på venstre hånd. Skjermen er 13 ganger 9 cm.
    t = p.new('klokke', 1.6)
    k = t.kit
    for s in (-1, 1):
        k.box('panel', (.15, .011, .013), (0, s * .0495, -.0005), bevel=.0025, steps=2)
        k.box('panel', (.0105, .11, .013), (s * .0697, 0, -.0005), bevel=.0025, steps=2)
        k.box('steel', (.05, .004, .016), (0, s * .0545, -.001), bevel=.001)
        k.box('rubber', (.006, .06, .016), (s * .0755, 0, -.001), bevel=.002, steps=2)
        for y in (-1, 1):
            k.box('mid', (.02, .02, .0145), (s * .066, y * .0465, -.0002), bevel=.003)
            k.screw((s * .0668, y * .047, .0072), .0034, spin=s + y * 2)
    k.box('black', (.146, .106, .008), (0, 0, -.006), bevel=.002)
    k.box('iron', (.06, .05, .012), (0, 0, -.015), bevel=.004)
    for i in range(3):
        k.box('lamp', (.006, .0024, .001), (.03 + i * .009, .0495, .0062), bevel=0, glow=1.0)
    t.label('CHIMPS-7', .0056, (-.036, .0495, .0062))
    p.finish(2048, bevel=.0028, dirt=.1, grain=2.2)


# --- Kontrollrommet bak speilet ---

def frame(t, w, h, at, deep=.05, edge=.05, turn=(0, 0, 0)):
    """Ramme rundt en skjerm: bart stål innerst, malt plate ytterst og skruer. at er midten av glasset."""
    k = t.kit
    with t.inside(at, turn):
        for s in (-1, 1):
            k.box('panel', (w + 2 * edge, edge, deep), (0, s * (h / 2 + edge / 2), 0), bevel=.008, steps=2)
            k.box('panel', (edge, h, deep), (s * (w / 2 + edge / 2), 0, 0), bevel=.008, steps=2)
            k.box('steel', (w + .008, .006, deep * .7), (0, s * h / 2, .008), bevel=.0015)
            k.box('steel', (.006, h, deep * .7), (s * w / 2, 0, .008), bevel=.0015)
            for y in (-1, 1):
                k.screw((s * (w / 2 + edge / 2), y * (h / 2 + edge / 2), deep / 2), edge * .15, spin=s + 2 * y)


def kontroll():
    p = Pieces('kontroll', 1024, 512)
    LEAN = .35
    t = p.new('pult', .9)
    k = t.kit
    k.density = .35
    k.box('panel', (1.98, 1.1, .06), (0, 1.55, .04), bevel=.01)
    k.density = .8
    frame(t, 1.86, .93, (0, 1.55, .1), .06, .045)
    t.label('SUBJECT CONTROL', .024, (-.72, 1.055, .1315), CREAM)
    for i in range(5):
        k.box(('lys-g', 'lys-g', 'lys-a', 'black', 'lys-r')[i], (.03, .012, .006), (.6 + i * .045, 1.055, .131), bevel=.001, glow=.9 if i != 3 else 0)
    # Skap med stengte luker under pulten.
    k.density = .5
    k.box('panel', (1.9, .4, .46), (0, .2, .3), bevel=.01)
    for i in range(3):
        with t.inside(((i - 1) * .63, .22, .532)):
            k.plate('grey', .6, .34, deep=.012, inset=.025, r=.008)
            if i == 1:
                t.vents(.4, .2, 7, (0, 0, .007))
            else:
                k.tube('steel', [(-.09, .1, .004), (-.088, .1, .034), (.088, .1, .034), (.09, .1, .004)], .007, sides=6, steps=2)
                t.label(('POWER', '', 'ARCHIVE 4,771')[i], .018, (0, .02, .0066), GREY)
    # Selve benken. Her er x til høyre, y oppover benken og z ut fra den.
    with t.inside((0, .52, .52), (LEAN - PI / 2, 0, 0)):
        k.density = 1.0
        k.box('panel', (1.96, .76, .05), (0, 0, -.002), bevel=.01, steps=2)
        k.box('rubber', (1.94, .03, .03), (0, -.375, .012), bevel=.01, steps=2)
        z = .026
        # Øverste rad: fire felt med brytere, dreieknapper og varsellys.
        for i in range(4):
            x = (i - 1.5) * .48
            k.plate('grey', .46, .24, (x, .235, z - .002), deep=.006, inset=.014, r=.005)
            if i in (0, 3):
                k.box('black', (.36, .085, .01), (x, .275, z + .003), bevel=.003)
                for a in range(8):
                    for b in range(2):
                        look = rnd.choice(('lys-g', 'lys-a', 'black', 'black', 'black', 'black'))
                        k.box(look, (.034, .024, .006), (x - .147 + a * .042, .256 + b * .036, z + .009), bevel=.0015, glow=.85 if look != 'black' else 0)
                for a in range(7):
                    k.toggle((x - .15 + a * .05, .175, z), up=rnd.random() < .6, size=1.3)
                    t.label(rnd.choice(('CAM', 'GAS', 'LTS', 'DOOR', 'MIC', 'ALM', 'LCK')), .0085, (x - .15 + a * .05, .205, z + .0016))
            elif i == 1:
                for a in range(4):
                    k.knob((x - .15 + a * .1, .27, z), .024, rnd.uniform(-1.2, 1.2))
                    t.label(('FEAR', 'FOG', 'COLD', 'DARK')[a], .0105, (x - .15 + a * .1, .312, z + .0016))
                for a in range(10):
                    k.box('black', (.03, .03, .012), (x - .165 + a * .0367, .175, z + .005), bevel=.003)
            else:
                k.box('black', (.36, .15, .012), (x, .235, z + .003), bevel=.004)
                k.box('glass', (.34, .13, .004), (x, .235, z + .009), bevel=.001)
                for a in range(24):
                    h = .012 + .08 * abs(math.sin(a * .7) * math.cos(a * .23))
                    k.box('lys-g', (.006, h, .001), (x - .15 + a * .013, .235, z + .0115), bevel=0, glow=.6)
        # Fire hovedknapper i hver sin brønn.
        for i in range(4):
            x = (i - 1.5) * .4
            last = i == 3
            k.plate('panel', .34, .29, (x, -.045, z - .002), deep=.008, inset=.016, r=.006)
            if last:
                stick(t.text, t.signs.draw('ring', 256, 256, ring, 3), .2, (x, -.02, z + .0025))
                k.lathe('steel', [(.082, 0), (.082, .012), (.076, .018), (.069, .018), (.067, 0)], (x, -.02, z), FRONT, sides=32)
            else:
                k.box('black', (.15, .15, .016), (x, -.02, z + .004), bevel=.005)
                for s in (-1, 1):
                    k.box('steel', (.007, .15, .026), (x + s * .081, -.02, z + .008), bevel=.0025)
            t.label(('MAP', 'THEM', 'YOU', 'DO NOT PRESS')[i], .022, (x, -.154, z + .0026), WARN if last else CREAM)
        k.box('mid', (1.9, .06, .008), (0, -.28, z), bevel=.003)
        t.label('OBSERVATION DECK 03      AUTHORISED STAFF ONLY', .014, (0, -.28, z + .0046), GREY)
    # Skjermene på sideveggene henger i skinner, med kabler ned.
    for s in (-1, 1):
        k.density = .5
        for z in (1.5, 2.75):
            for y in (.95, 1.65):
                k.box('dark', (.05, .62, 1.02), (s * .955, y, z), bevel=.008)
                k.density = .8
                frame(t, .98, .58, (s * .915, y, z), .05, .035, (0, -s * PI / 2, 0))
                k.density = .5
                t.label('CAM 0%d' % rnd.randint(1, 9), .015, (s * .8885, y - .3075, z), GREY, turn=(0, -s * PI / 2, 0))
            for d in (-.3, .3):
                k.box('iron', (.03, 1.7, .05), (s * .985, 1.25, z + d), bevel=.006)
        for i in range(4):
            k.tube(('rubber', 'black', 'rubber', 'black')[i], [(s * .95, 2.04, 1.2 + i * .06), (s * .93, 2.12, 1.6), (s * .94, 2.14 - i * .02, 2.1), (s * .93, 2.12, 2.7), (s * .95, 2.04, 3.0 + i * .06)], .014, sides=6, steps=3)
            k.tube('rubber', [(s * .96, .6, 1.5 + i * .4), (s * .93, .4, 1.5 + i * .4), (s * .95, .1, 1.45 + i * .42), (s * .97, .0, 1.4 + i * .42)], .012, sides=6, steps=2)
    # Knappene ligger for seg selv, med lys i flaten.
    t = p.new('knapp', 1.6)
    t.kit.box('black', (.116, .034, .116), (0, 0, 0), bevel=.006, steps=2)
    t.kit.box('dark', (.094, .012, .074), (0, .0195, .01), bevel=.004, steps=2)
    for i in range(5):
        t.kit.box('hole', (.066, .001, .004), (0, .0257, -.006 + i * .01), bevel=0)
    t.kit.box('lamp', (.074, .004, .01), (0, .0175, -.041), bevel=0, glow=1.0)
    t = p.new('sopp', 1.6)
    t.kit.lathe('dark', [(.036, -.03), (.036, .002), (.062, .006), (.066, .014), (.062, .026), (.053, .031), (.05, .031)], sides=36)
    t.kit.lathe('lamp', [(.0505, .0295), (.044, .0295)], sides=36, glow=1.0)
    t.kit.lathe('steel', [(.045, .029), (.043, .033), (.028, .037), (.014, .039), (0, .0395)], sides=36)

    # Skap fulle av utstyr. To like står ved siden av hverandre.
    t = p.new('skap', .55)
    k = t.kit
    k.box('panel', (.95, 2.2, .46), (0, 1.1, .23), bevel=.012)
    for s in (-1, 1):
        k.box('mid', (.05, 2.12, .05), (s * .435, 1.1, .475), bevel=.008)
        for i in range(12):
            k.screw((s * .435, .14 + i * .175, .5), .008, spin=i)
    y = .1
    i = 0
    while y < 2.05:
        h = (.16, .1, .23, .1, .16, .3)[i % 6]
        kind = ('skuff', 'vifte', 'skuff', 'plugg', 'vifte', 'skjerm')[i % 6]
        m = y + h / 2
        k.box('grey' if i % 2 else 'dark', (.8, h - .012, .04), (0, m, .47), bevel=.005)
        for s in (-1, 1):
            k.tube('steel', [(s * .37, m - h * .25, .49), (s * .37, m - h * .22, .52), (s * .37, m + h * .22, .52), (s * .37, m + h * .25, .49)], .006, sides=6, steps=2)
        if kind == 'vifte':
            t.vents(.4, h * .55, max(2, int(h / .03)), (-.11, m, .491))
        elif kind == 'plugg':
            for a in range(8):
                k.rod('steel', .013, .014, (-.28 + a * .05, m, .493), FRONT, sides=10)
            for a in range(4):
                x = -.28 + a * .1
                k.tube(('rubber', 'black', 'rubber', 'iron')[a], [(x, m, .495), (x + .01, m - .03, .55), (x + .06, m - .12 - a * .02, .56), (x + .1, m - .03, .55), (x + .05, m, .495)], .007, sides=6, steps=3)
        elif kind == 'skjerm':
            k.box('black', (.4, h * .7, .02), (-.11, m, .488), bevel=.005)
            k.box('glass', (.36, h * .58, .006), (-.11, m, .5), bevel=.002)
            for a in range(5):
                k.box('lys-g', (.08 + .2 * rnd.random(), .008, .001), (-.16, m + .06 - a * .028, .504), bevel=0, glow=.5)
        else:
            for a in range(3):
                k.box('panel', (.12, h * .62, .012), (-.25 + a * .14, m, .492), bevel=.003)
                k.box('lys-g' if rnd.random() < .7 else 'lys-a', (.02, .006, .003), (-.25 + a * .14, m + h * .18, .4995), bevel=0, glow=.9)
        # Til høyre er det plass til lampene som blinker.
        k.box('hole', (.17, h * .62, .004), (.23, m, .4905), bevel=0)
        y += h
        i += 1
    t.label('MEMORY BANK', .022, (0, 2.13, .4615), CREAM)

    t = p.new('stol', .6)
    k = t.kit
    for i in range(5):
        with k.inside((0, 0, 0), (0, i * math.tau / 5, 0)):
            k.box('iron', (.05, .035, .3), (0, .075, .15), (.1, 0, 0), bevel=.01)
            k.rod('rubber', .03, .03, (0, .03, .29), (0, 0, PI / 2), sides=12)
    k.rod('steel', .026, .3, (0, .23, 0), sides=14)
    k.rod('iron', .042, .16, (0, .16, 0), sides=14)
    k.box('iron', (.3, .04, .3), (0, .375, 0), bevel=.008)
    k.box('leather', (.52, .1, .5), (0, .44, .01), bevel=.035, steps=3)
    k.box('iron', (.09, .5, .03), (0, .62, -.27), (-.1, 0, 0), bevel=.008)
    k.box('leather', (.48, .6, .1), (0, .87, -.27), (-.1, 0, 0), bevel=.035, steps=3)
    k.box('leather', (.3, .16, .09), (0, 1.26, -.32), (-.1, 0, 0), bevel=.03, steps=3)
    for s in (-1, 1):
        k.box('steel', (.02, .12, .02), (s * .1, 1.16, -.31), (-.1, 0, 0), bevel=.004)
        k.box('iron', (.03, .22, .05), (s * .29, .52, .02), bevel=.006)
        k.box('leather', (.07, .035, .32), (s * .29, .645, .03), bevel=.013, steps=2)
        k.box('iron', (.012, .02, .05), (s * .325, .63, .12), bevel=.003)
        # Reimer til armene. Den er ikke laget for en som sitter der frivillig.
        k.box('rubber', (.085, .05, .035), (s * .29, .648, .1), bevel=.006)
        k.box('steel', (.03, .02, .04), (s * .29, .676, .1), bevel=.003)

    # Datamaskinen til eieren.
    t = p.new('datamaskin', 1.0)
    k = t.kit
    k.density = .6
    k.box('panel', (1.2, .045, .62), (0, .6, .34), bevel=.008, steps=2)
    k.box('steel', (1.2, .012, .012), (0, .612, .65), bevel=.003)
    k.box('dark', (.36, .56, .5), (-.4, .29, .31), bevel=.01)
    for y, h in ((.12, .17), (.3, .17), (.48, .17)):
        k.box('grey', (.31, h - .012, .02), (-.4, y, .565), bevel=.005)
        k.tube('steel', [(-.46, y + .03, .572), (-.458, y + .03, .6), (-.342, y + .03, .6), (-.34, y + .03, .572)], .005, sides=6, steps=2)
    for x in (.18, .56):
        k.box('iron', (.05, .57, .05), (x, .29, .54), bevel=.008)
        k.box('iron', (.05, .57, .05), (x, .29, .1), bevel=.008)
        k.box('iron', (.05, .05, .48), (x, .06, .32), bevel=.008)
    k.density = 1.0
    k.box('panel', (.7, .5, .12), (0, .98, .27), bevel=.016, steps=2)
    k.box('dark', (.46, .36, .16), (0, .98, .16), bevel=.03, steps=2)
    frame(t, .62, .434, (0, .98, .345), .045, .045)
    k.box('iron', (.12, .16, .08), (0, .71, .2), bevel=.012)
    k.box('panel', (.36, .025, .24), (0, .635, .22), bevel=.008, steps=2)
    t.label('STAFF TERMINAL', .013, (-.2, .7405, .3685), GREY)
    k.box('lys-g', (.016, .006, .003), (.26, .7405, .3685), bevel=0, glow=1.0)
    with t.inside((-.28, .636, .52), (-PI / 2 + .06, 0, 0)):
        k.box('panel', (.47, .165, .022), bevel=.005, steps=2)
        for a in range(5):
            n = 14 if a else 7
            for b in range(n):
                if a:
                    k.box('black', (.026, .024, .01), (-.202 + b * .0311, -.058 + a * .029, .014), bevel=.0025)
            if not a:
                k.box('black', (.18, .024, .01), (0, -.058, .014), bevel=.0025)
        k.box('iron', (.026, .024, .0105), (.2023, -.058, .014), bevel=.0025)
    with t.inside((.3, .628, .51), (-PI / 2, 0, 0)):
        k.box('panel', (.5, .22, .03), (0, 0, 0), bevel=.007, steps=2)
        for i in range(2):
            x = -.12 + i * .24
            k.box('black', (.13, .13, .014), (x, 0, .016), bevel=.004)
            for s in (-1, 1):
                k.box('steel', (.006, .13, .024), (x + s * .07, 0, .018), bevel=.002)
            t.label(('NAME TAG', 'FLY')[i], .015, (x, -.088, .0156))
        k.tube('rubber', [(-.1, .1, .0), (-.1, .16, .01), (-.2, .24, .01), (-.24, .3, .03)], .007, sides=6, steps=3)

    # Rammer til de to tavlene på veggen.
    t = p.new('ramme', .6)
    t.kit.box('dark', (1.56, 1.96, .03), (0, 0, .0), bevel=.006)
    frame(t, 1.5, 1.9, (0, 0, .035), .05, .045)
    p.finish(2048, bevel=.0045, dirt=.25, grain=1.3)


# --- Møblene i lobbyen ---

def lobby():
    p = Pieces('lobby', 512, 256)
    top, high = .46, 2.7   # som TOP i lobby.js og HEIGHT i bane.js
    # Bordet er en gammel benk fra et laboratorium. x er bredden og z er lengden.
    t = p.new('bord', 1.0)
    k = t.kit
    k.box('mid', (1.0, .035, 2.0), (0, top - .0175, 0), bevel=.006, steps=2)
    k.density = .7
    for s in (-1, 1):
        k.box('panel', (.03, .1, 1.9), (s * .455, top - .085, 0), bevel=.005)
        k.box('panel', (.9, .1, .03), (0, top - .085, s * .94), bevel=.005)
        for i in range(5):
            k.screw((s * .4705, top - .085, -.8 + i * .4), .01, (0, s * PI / 2, 0), spin=i)
        for d in (-1, 1):
            k.box('iron', (.07, top - .04, .07), (s * .42, (top - .04) / 2, d * .88), bevel=.008)
            k.box('dark', (.13, .02, .13), (s * .42, .01, d * .88), bevel=.005)
            k.rod('steel', .012, .012, (s * .42 + .042 * s, .025, d * .88), sides=6, smooth=False)
        k.box('iron', (.04, .04, 1.7), (s * .42, .12, 0), bevel=.006)
    k.box('iron', (.8, .04, .04), (0, .12, 0), bevel=.006)
    k.density = 1.0
    for s in (-1, 1):   # kanten på plata er slitt ned til stålet
        k.box('steel', (1.004, .008, .012), (0, top - .004, s * .996), bevel=.002)
        k.box('steel', (.012, .008, 2.0), (s * .496, top - .004, 0), bevel=.002)
    t.label('PROPERTY OF STATION 3', .018, (0, top - .085, .9555), GREY)
    t.label('SUBJECT 4,771', .02, (.4705, top - .085, .6), CREAM, turn=(0, PI / 2, 0))
    t = p.new('krakk', .8)
    k = t.kit
    k.box('leather', (.29, .05, 1.88), (0, .245, 0), bevel=.018, steps=3)
    k.box('panel', (.27, .03, 1.86), (0, .21, 0), bevel=.005)
    for d in (-1, 1):
        for s in (-1, 1):
            k.box('iron', (.04, .2, .04), (s * .1, .1, d * .75), (0, 0, s * .12), bevel=.006)
        k.box('iron', (.24, .025, .03), (0, .06, d * .75), bevel=.004)
    t = p.new('benk', .5)
    k = t.kit
    for i in range(3):
        k.box('mid', (3.8, .03, .135), (0, .37, .17 + i * .15), bevel=.006, steps=2)
    for x in (-1.6, 0, 1.6):
        k.box('iron', (.05, .05, .42), (x, .33, .31), bevel=.006)
        k.box('iron', (.05, .33, .05), (x, .165, .47), bevel=.006)
        k.box('iron', (.05, .05, .5), (x, .14, .25), (-.6, 0, 0), bevel=.006)
        k.box('dark', (.14, .2, .03), (x, .3, .1), bevel=.006)
    # Speilet sitter i en tung ramme, og døra har en karm til kraftfeltet.
    t = p.new('speil', .6)
    k = t.kit
    for s in (-1, 1):
        k.box('panel', (.15, high, .27), (s * 1.0, high / 2, 0), bevel=.012, steps=2)
        k.box('steel', (.012, high - .2, .02), (s * .922, high / 2, .125), bevel=.003)
        for i in range(3):
            with t.inside((s * 1.0, .5 + i * .85, .136)):
                k.plate('grey', .115, .7, deep=.008, inset=.018, r=.008)
        for i in range(12):
            k.rod('steel', .009, .01, (s * 1.055, .16 + i * .215, .137), FRONT, sides=6, smooth=False)
    k.box('panel', (1.86, .1, .27), (0, .05, 0), bevel=.012, steps=2)
    k.box('panel', (1.86, .16, .27), (0, high - .08, 0), bevel=.012, steps=2)
    t.label('OBSERVATION MIRROR', .045, (0, high - .08, .1365), GREY)
    t.label('THEY CAN SEE YOU', .02, (0, .05, .1365), GREY)
    t = p.new('port', .6)
    k = t.kit
    for s in (-1, 1):
        k.box('panel', (.13, high, .34), (s * .945, high / 2, 0), bevel=.014, steps=2)
        for i in range(7):   # utsenderne til kraftfeltet
            y = .2 + i * .24
            k.box('black', (.05, .15, .12), (s * .872, y, 0), bevel=.008)
            k.box('lamp', (.01, .1, .03), (s * .845, y, 0), bevel=0, glow=1.0)
            k.box('grey', (.1, .2, .012), (s * .945, y, .174), bevel=.004)
            for d in (-1, 1):
                k.screw((s * .945, y + d * .08, .181), .007, spin=i)
        k.tube('rubber', [(s * .9, .02, .19), (s * .895, .5, .2), (s * .9, 1.2, .2), (s * .9, 1.75, .19), (s * .9, 1.9, .16)], .016, sides=8, steps=2)
    k.box('panel', (2.02, .86, .3), (0, high - .43, 0), bevel=.014, steps=2)
    frame(t, 1.6, .4, (0, high - .25, .145), .05, .03)
    p.finish(1024, bevel=.006, dirt=.3, grain=1.1)


if __name__ == '__main__':
    os.makedirs(f'{OUT}/modeller', exist_ok=True)
    for name in ONLY or ['maskin', 'teknikk', 'kontroll', 'lobby']:
        globals()[name]()
