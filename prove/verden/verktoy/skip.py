"""Lager cockpiten, romjageren, UFO-en og veggene i romskipet. Kjøres med Python som har bpy, numpy og Pillow:
python3 skip.py <mappa verden> [cockpit] [jager] [ufo] [vegger] [--rask]"""
import math
import random
import sys


import bpy
import bmesh  # finnes først når bpy er lastet
import numpy as np
from PIL import Image

from metall import Kit, Signs, bake, clear, cycles, export, matrix, metal, picture, stick, unwrap

OUT = sys.argv[1]
FAST = '--rask' in sys.argv
ONLY = [a for a in sys.argv[2:] if not a.startswith('--')]
PI = math.pi
FLAT = (-PI / 2, 0, 0)   # ligger på en benk og vender opp
rnd = random.Random(3)


def hazard(pen, w, h):
    pen.rectangle((0, 0, w, h), '#7d7663')
    s = h
    for x in range(-h, w + h, 2 * s):
        pen.polygon([(x, h), (x + s, 0), (x + 2 * s, 0), (x + s, h)], '#171717')


def ring(pen, w, h):
    """Fareringen rundt den røde knappen."""
    for i in range(16):
        pen.pieslice((0, 0, w, h), i * 22.5, i * 22.5 + 11.25, '#7d7663')
        pen.pieslice((0, 0, w, h), i * 22.5 + 11.25, i * 22.5 + 22.5, '#171717')
    pen.ellipse((w * .19, h * .19, w * .81, h * .81), (0, 0, 0, 0))


def dial(words, numbers, red=None, small=''):
    from PIL import ImageFont
    from metall import FONT

    def paint(pen, w, h):
        c = w / 2
        pen.ellipse((0, 0, w - 1, h - 1), '#0c0d0d')
        first, sweep, n = 135, 270, len(numbers) - 1

        def at(a, r):
            return c + math.cos(math.radians(a)) * r * c, c + math.sin(math.radians(a)) * r * c
        if red:
            pen.arc((w * .06, h * .06, w * .94, h * .94), first + sweep * red, first + sweep, '#a3301c', int(w * .035))
        for i in range(n * 5 + 1):
            a = first + sweep * i / (n * 5)
            pen.line([at(a, .92), at(a, .76 if i % 5 == 0 else .84)], '#d9d6c6', int(w * (.018 if i % 5 == 0 else .009)))
        font = ImageFont.truetype(FONT, int(w * .115))
        for i, s in enumerate(numbers):
            pen.text(at(first + sweep * i / n, .6), str(s), '#d9d6c6', font, 'mm')
        font = ImageFont.truetype(FONT, int(w * .075))
        pen.text((c, h * .7), words, '#b9b6a6', font, 'mm')
        pen.text((c, h * .79), small, '#8f8c7e', font, 'mm')
    return paint


def scale(pen, w, h):
    from PIL import ImageFont
    from metall import FONT
    font = ImageFont.truetype(FONT, int(w * .22))
    for i in range(11):
        y = h * (.06 + .088 * i)
        pen.line([(0, y), (w * (.42 if i % 5 == 0 else .24), y)], '#d8d6c8', 6)
    for i, s in ((0, 'MAX'), (5, '50'), (10, 'IDLE')):
        pen.text((w * .5, h * (.06 + .088 * i)), s, '#d8d6c8', font, 'lm')


HINGE = (0, .3, .95)     # der kalesjen på jageren svinger


def arch(a, out=0.0):
    """Buen i kalesjen. a går fra 0 på høyre side til pi på venstre."""
    c, n = math.cos(a), math.sin(a)
    return math.copysign(abs(c) ** .8, c) * (.96 + out), -.13 + abs(n) ** .8 * (.95 + out)


def hoop(k, look, z, thick, deep, inner=0.0):
    """Et spant som følger buen, med tverrsnitt thick x deep."""
    n = 28

    def build(m):
        rings = []
        for i in range(n + 1):
            a = PI * i / n
            rings.append([m.verts.new((*arch(a, o - inner), z + d)) for o, d in ((-thick / 2, -deep / 2), (thick / 2, -deep / 2), (thick / 2, deep / 2), (-thick / 2, deep / 2))])
        for p, q in zip(rings, rings[1:]):
            for i in range(4):
                j = (i + 1) % 4
                m.faces.new([p[i], p[j], q[j], q[i]])
        m.faces.new(rings[0])
        m.faces.new(rings[-1][::-1])
        bmesh.ops.recalc_face_normals(m, faces=m.faces[:])
    k._add(build, (0, 0, 0), (0, 0, 0), look, smooth=True)


def cockpit():
    clear()
    signs = Signs(1280, 1024)
    shell, text, lamps = Kit('skall'), Kit('skilt'), Kit('lamper')
    dials = []
    b = shell

    class Both:
        """Bygger skall, skilt og lamper på samme skrå flate."""
        def __init__(self, at, turn=(0, 0, 0)):
            self.frames = [k.inside(at, turn) for k in (shell, text, lamps)]

        def __enter__(self):
            [f.__enter__() for f in self.frames]

        def __exit__(self, *a):
            [f.__exit__() for f in self.frames]

    def label(words, high, at, colour='#d8d6c8', back=None, size=30, turn=(0, 0, 0)):
        stick(text, signs.text(words, colour, back, size), high * (words.count('\n') + 1) * 1.25, at, turn)

    def lamp(tint, at, w=.022, h=.012):
        """Små varsellys. u velger fargen, og v sier når den blinker."""
        f = lamps.box('lamp', (w, h, .006), at, bevel=.0012)
        phase = rnd.random()
        for face in f:
            for loop in face.loops:
                loop[lamps.uv].uv = ((tint + .5) / 8, phase)

    def gauge(at, r, sign):
        x, y, z = at
        b.lathe('black', [(r * 1.16, 0), (r * 1.16, .006), (r * 1.08, .016), (r * .97, .017), (r * .94, .004)], at, (PI / 2, 0, 0), sides=32)
        for i in range(4):
            a = PI / 4 + i * PI / 2
            b.screw((x + math.cos(a) * r * 1.3, y + math.sin(a) * r * 1.3, z + .001), .004, spin=i)
        stick(text, sign, 2 * r * .97, (x, y, z + .006))
        m = text.stack[-1] @ matrix((x, y, z + .009))
        dials.append((m, r))

    faces = [signs.draw(n, 220, 220, dial(*a)) for n, a in {
        'o2': ('OXYGEN', (0, 20, 40, 60, 80, 100), None, '%'), 'fuel': ('FUEL PRESS', (0, 5, 10, 15, 20), .8, 'BAR'),
        'temp': ('CORE TEMP', (0, 2, 4, 6, 8, 10), .7, 'x100 C'), 'hull': ('HULL', (0, 1, 2, 3), .72, 'STRESS'),
        'volt': ('DC BUS', (0, 8, 16, 24, 32), .85, 'VOLT')}.items()]
    stripes = signs.draw('fare', 300, 24, hazard, 4)

    # Dashbordet. Platene sitter side om side, med instrumentene i.
    b.density = 1.0
    with Both((0, -.41, -.93), (-.38, 0, 0)):
        b.box('black', (1.9, .5, .04), (0, 0, -.004))
        z = .02
        for s in (-1, 1):
            b.plate('panel', .325, .24, (s * .765, .07, z))
        b.plate('grey', .28, .4, (-.452, 0, z))
        b.plate('grey', .28, .4, (.452, 0, z))
        z += .004
        gauge((-.845, .075, z), .056, faces[0])
        gauge((-.69, .075, z), .056, faces[4])
        gauge((-.52, .095, z), .056, faces[1])
        gauge((-.383, .095, z), .056, faces[2])
        gauge((.69, .075, z), .056, faces[3])
        gauge((.845, .075, z), .056, faces[2])
        # Venstre plate: bryterrekke under urene.
        for i, name in enumerate(('PUMP 1', 'PUMP 2', 'IGN', 'HEAT', 'LTS')):
            x = -.55 + i * .049
            b.toggle((x, -.035, z), up=rnd.random() < .6, size=1.15)
            label(name, .0075, (x, -.006, z + .0006))
            label('OFF', .006, (x, -.062, z + .0006), '#a8a698')
        b.box('black', (.236, .056, .008), (-.452, -.115, z), bevel=.002)
        for i in range(8):
            for j in range(2):
                lamp([1, 0, 3, 3, 1, 3, 0, 2][(i * 3 + j * 5) % 8], (-.552 + i * .0286, -.103 - j * .024, z + .005), .024, .018)
        # Høyre plate: låsen til hovednøkkelen.
        b.plate('panel', .15, .17, (.4, .02, z), deep=.006, inset=.012)
        stick(text, stripes, .011, (.4, .094, z + .0036), wide=.12)
        stick(text, stripes, .011, (.4, -.056, z + .0036), wide=.12)
        label('MASTER KEY', .01, (.4, .076, z + .004))
        label('OFF', .009, (.342, .03, z + .004))
        label('ON', .009, (.458, .03, z + .004), '#e2a23c')
        b.lathe('steel', [(.05, 0), (.05, .008), (.04, .014), (.034, .03), (.034, .082), (.03, .088), (.02, .088), (.018, .08), (.0, .08)], (.4, -.011, z + .002), (PI / 2, 0, 0), sides=28)
        for i, name in enumerate(('VENT', 'SEAL', 'SCAN')):
            y = .12 - i * .062
            b.toggle((.54, y - .012, z), up=i != 1, size=1.2)
            label(name, .0085, (.54, y + .017, z + .0006))
        for i in range(3):
            b.knob((.36 + i * .075, -.128, z), .019, 1.2 - i)
            label(('GAIN', 'TRIM', 'MIX')[i], .0085, (.36 + i * .075, -.096, z + .0006))
        label('DO NOT OPEN HATCH IN FLIGHT', .009, (.44, .172, z + .0006), '#d98b2b')
        # Skjermen sitter dypt i en kasse med håndtak på sidene.
        b.box('panel', (.62, .055, .05), (0, .194, .03), bevel=.006, steps=2)
        b.box('panel', (.62, .055, .05), (0, -.121, .03), bevel=.006, steps=2)
        for s in (-1, 1):
            b.box('panel', (.055, .27, .05), (s * .2825, .0365, .03), bevel=.006, steps=2)
            b.tube('steel', [(s * .285, -.045, .05), (s * .285, -.04, .078), (s * .285, .037, .082), (s * .285, .115, .078), (s * .285, .12, .05)], .0055, steps=3)
            for y in (.194, -.121):
                b.screw((s * .29, y, .056), .006, spin=y * 9)
        for i in range(6):
            b.box('black', (.03, .014, .012), (-.12 + i * .048, -.121, .057), bevel=.003)
        label('NAV / START COMPUTER', .0085, (0, .194, .0556), '#a8a698')
        lamp(0, (.23, -.121, .055), .012, .012)
    # Skyggelua over instrumentene, trukket med skinn, og ruteviskeren av luft foran ruta.
    b.density = .6
    b.box('leather', (1.92, .05, .3), (0, -.225, -1.0), (.08, 0, 0), bevel=.02, steps=3)
    b.box('leather', (1.9, .035, .03), (0, -.238, -.853), (.3, 0, 0), bevel=.012, steps=2)
    b.box('iron', (1.3, .012, .03), (0, -.196, -1.08), bevel=.003)
    for i in range(26):
        b.box('hole', (.036, .003, .012), (-.6 + i * .048, -.1895, -1.08), bevel=0)
    for s in (-1, 1):
        b.density = .8
        b.box('panel', (.16, .07, .1), (s * .7, -.17, -1.0), bevel=.01, steps=2)

    # Pulten med knappene.
    b.density = 1.1
    with Both((0, -.58, -.7), (.32, 0, 0)):
        b.box('panel', (1.22, .05, .32), bevel=.008, steps=2)
        b.box('rubber', (1.2, .02, .02), (0, .02, .165), bevel=.006, steps=2)
    with Both((0, -.553, -.692), (.32 - PI / 2, 0, 0)):
        # Her er x til høyre, y bortover fra deg og z opp fra pulten.
        b.plate('grey', .44, .285, (-.375, 0, 0))
        b.plate('grey', .44, .285, (.375, 0, 0))
        b.plate('panel', .3, .285, (0, 0, .001))
        for x, letter, name in ((-.42, 'A', 'COOLANT'), (-.24, 'B', 'FUEL'), (.26, 'C', 'OXYGEN')):
            b.box('black', (.1, .1, .02), (x, 0, .008), bevel=.004)
            for s in (-1, 1):
                b.box('steel', (.006, .1, .034), (x + s * .057, 0, .018), bevel=.0025)
            label(name, .0115, (x, .066, .0046))
            label('PRESS', .008, (x, -.064, .0046), '#a8a698')
            label(letter, .036, (x, .105, .0046), size=80)
        stick(text, signs.draw('ring', 256, 256, ring, 3), .212, (0, -.033, .0056))
        b.lathe('steel', [(.098, 0), (.098, .012), (.09, .022), (.08, .022), (.078, .004)], (0, -.033, .004), (PI / 2, 0, 0), sides=36)
        label('LAUNCH', .024, (0, .108, .0056))
        for i in range(3):
            b.toggle((-.555 + (i % 2) * .0, -.07 + i * .06, .004), up=i == 1, size=1.1)
            label(('1', '2', '3')[i], .009, (-.578, -.07 + i * .06, .0046))
        for i in range(2):
            b.toggle((-.33, -.05 + i * .085, .004), up=bool(i), size=1.1)
        for i in range(2):
            for j in range(2):
                b.knob((.42 + i * .085, -.055 + j * .1, .004), .02, 2.4 * rnd.random() - 1.2)
                label((('FLOW', 'CABIN'), ('FAN', 'RATE'))[i][j], .0085, (.42 + i * .085, -.02 + j * .1, .0046))
        for i in range(5):
            lamp([3, 1, 3, 0, 3][i], (.545, -.09 + i * .04, .006), .02, .014)
    b.density = .55
    b.box('panel', (1.16, .5, .05), (0, -.84, -.8))
    for i in range(9):
        b.box('hole', (.4, .012, .01), (0, -.72 - i * .028, -.772), bevel=0)
        b.box('iron', (.42, .006, .02), (0, -.708 - i * .028, -.768), (.5, 0, 0), bevel=.001)
    for x in (-.42, .42):
        b.plate('grey', .24, .3, (x, -.84, -.772), r=.007)
        label('SERVICE\nACCESS', .016, (x, -.8, -.7675), '#b8b5a4')
    for i, x in enumerate((-.52, -.27, .26, .3, .53)):
        b.tube('rubber' if i % 2 else 'black', [(x, -.6, -.8), (x + .02, -.68, -.745), (x - .015, -.84, -.735), (x + .01, -1.0, -.75), (x, -1.07, -.78)], .009 + .003 * (i % 3))

    # Sidekonsollene.
    for s in (-1, 1):
        b.density = .9
        b.box('panel', (.36, .05, 1.24), (s * .79, -.468, -.28), bevel=.007, steps=2)
        b.tube('rubber', [(s * .612, -.462, .34), (s * .612, -.462, -.28), (s * .612, -.462, -.9)], .017, steps=2)
        b.density = .6
        b.box('grey', (.3, .54, 1.16), (s * .8, -.76, -.28))
        for i in range(3):
            with b.inside((s * .648, -.74, -.66 + i * .38), (0, -s * PI / 2, 0)):
                b.plate('panel', .34, .36, r=.007)
                b.box('iron', (.1, .016, .02), (0, .12, .014))
        b.density = 1.0
        with Both((s * .775, -.4425, -.28), FLAT):
            # x til høyre, y framover og z opp.
            b.plate('grey', .28, .24, (0, .46, 0))
            b.plate('grey', .28, .2, (0, -.18, 0))
            b.plate('panel', .28, .32, (0, -.45, 0))
            for i in range(2):
                b.knob((-.07 + i * .14, .49, .004), .024, .7 - i * 1.6)
                label((('BRAKE', 'SPIN') if s < 0 else ('BEACON', 'RADIO'))[i], .01, (-.07 + i * .14, .533, .0046))
                b.toggle((-.07 + i * .14, .4, .004), up=bool(i), size=1.4)
            for i in range(5):
                for j in range(2):
                    x, y = -.1 + i * .05, -.145 - j * .08
                    b.toggle((x, y, .004), up=rnd.random() < .55, size=1.15)
                    label(rnd.choice(('GEN', 'INV', 'BUS', 'AUX', 'BLD', 'CMP', 'TNK', 'XFR')), .0075, (x, y + .027, .0046))
            # Varsellysene ligger i en svart ramme, med tekst under hver rad.
            for j in range(4):
                y = -.34 - j * .066
                b.box('black', (.236, .036, .008), (0, y, .006), bevel=.002)
                for i in range(6):
                    tint = 3 if rnd.random() < .5 else rnd.choice((0, 1, 1, 2, 3))
                    lamp(tint, (-.096 + i * .0384, y, .011), .031, .024)
                label(('LIFE SUPPORT', 'POWER', 'ENGINE', 'HATCH / SEALS')[j], .0085, (0, y - .028, .0046), '#a8a698')
            # Kulissen til spaken, med to spor og en skala.
            b.box('panel', (.17, .36, .034), (0, .14, .012), bevel=.008, steps=2)
            b.box('hole', (.03, .27, .004), (0, .14, .0285), bevel=0)
            for i in range(9):
                b.box('iron', (.03, .003, .004), (0, .02 + i * .03, .0285), bevel=0)
            for k in (-1, 1):
                b.box('steel', (.008, .3, .006), (k * .021, .14, .031), bevel=.002)
                b.screw((k * .07, -.025, .029), .006)
                b.screw((k * .07, .305, .029), .006)
            stick(text, signs.draw('skala', 60, 230, scale), .25, (.058, .14, .0296))
            label('THRUST\nLEFT' if s < 0 else 'THRUST\nRIGHT', .0105, (-.053, .14, .0296))

    # Frontruta sitter i en slank bue, og ruta over deg er en del av kalesjen som svinger opp.
    b.density = .7
    for s in (-1, 1):
        b.box('panel', (.5, .3, .06), (s * .78, -.34, -1.19), (0, s * -.35, 0))
        b.box('dark', (.09, .09, 2.2), (s * .985, -.16, -.15), bevel=.02, steps=2)
        b.box('steel', (.012, .02, 1.9), (s * .938, -.13, -.15), bevel=.003)
    b.box('dark', (1.96, .07, .12), (0, -.235, -1.2), bevel=.02, steps=2)
    hoop(b, 'dark', -1.2, .035, .075)
    hoop(b, 'rubber', -1.165, .022, .02, inner=.03)
    for i in range(9):
        a = PI * (i + 1) / 10
        x, y = arch(a, .012)
        b.rod('steel', .009, .01, (x, y, -1.155), (PI / 2, 0, 0), sides=6, smooth=False)

    # Sidene og taket: spanter med hull, kledning, rør og ledninger.
    for s in (-1, 1):
        b.density = .55
        b.box('panel', (.07, .95, 2.1), (s * 1.0, -.62, -.2))
        for i in range(4):
            with b.inside((s * .96, -.31, -.86 + i * .46), (0, -s * PI / 2, 0)):
                b.box('leather', (.42, .24, .035), bevel=.014, steps=2)
                for x in (-.1, .1):
                    b.rod('black', .008, .006, (x, 0, .018), (PI / 2, 0, 0), sides=8)
        # Seteramme og belter.
        b.box('iron', (.05, .3, .06), (s * .31, -.62, .3))
        b.box('leather', (.08, .05, .34), (s * .33, -.42, .28), bevel=.016, steps=2)
        b.box('leather', (.05, .5, .008), (s * .13, -.32, .372), (-.15, 0, 0), bevel=.002)
        b.box('steel', (.06, .035, .014), (s * .13, -.42, .36), (-.15, 0, 0))
    # Oksygen til venstre og brannslukker til høyre.
    for s, look, words in ((-1, 'grey', 'O2'), (1, 'dark', 'FIRE')):
        b.density = .8
        b.lathe(look, [(0, -.23), (.05, -.22), (.06, -.19), (.06, .17), (.045, .21), (.018, .225), (.018, .25)], (s * .87, -.24, .56), sides=20)
        b.rod('steel', .022, .03, (s * .87, .02, .56), sides=8, smooth=False)
        for y in (-.36, -.14):
            b.box('iron', (.14, .022, .135), (s * .885, y, .56))
        label(words, .05, (s * .8085, -.25, .56), turn=(0, -s * PI / 2, 0), size=60)
    b.density = .5
    b.box('iron', (2.1, .06, 2.2), (0, -1.08, -.15))
    for i in range(22):
        b.box('panel', (1.2, .012, .03), (0, -1.045, -.7 + i * .07), bevel=.002)
    b.box('seat', (.54, .82, .13), (0, -.48, .46), (-.15, 0, 0), bevel=.04, steps=3)
    b.box('seat', (.54, .12, .5), (0, -.71, .2), bevel=.04, steps=3)
    b.box('iron', (.4, .3, .4), (0, -.92, .24))
    # Bak setet er det en tett vegg som følger buen i kalesjen, med hodestøtte, slanger og en lysende stripe.
    rear = [(-1.03, -1.1), (1.03, -1.1), (1.03, -.16)] + [arch(PI * i / 16, -.03) for i in range(17)] + [(-1.03, -.16)]
    for look, z, grow in (('panel', .92, 1), ('dark', .885, .9)):
        def wall(m, z=z, grow=grow):
            front, back = ([m.verts.new((x * grow, (y + .15) * grow - .15, d)) for x, y in rear] for d in (z, z + .06))
            m.faces.new(front)
            m.faces.new(back[::-1])
            for i in range(len(rear)):
                j = (i + 1) % len(rear)
                m.faces.new([front[j], front[i], back[i], back[j]])
            bmesh.ops.recalc_face_normals(m, faces=m.faces[:])
        b._add(wall, (0, 0, 0), (0, 0, 0), look)
    b.box('seat', (.36, .26, .12), (0, .08, .56), (-.12, 0, 0), bevel=.04, steps=3)
    b.box('dark', (.44, .5, .1), (0, -.04, .64), (-.12, 0, 0), bevel=.03, steps=2)
    for s in (-1, 1):
        b.box('grey', (.46, .52, .04), (s * .5, .1, .875), bevel=.02, steps=2)
        for i in range(5):
            b.box('hole', (.3, .018, .01), (s * .5, .0 + i * .05, .852), bevel=0)
        b.tube('rubber', [(s * .3, .5, .87), (s * .36, .42, .78), (s * .3, .2, .74), (s * .2, .0, .7)], .02)
        b.tube('black', [(s * .12, .62, .87), (s * .16, .5, .8), (s * .12, .36, .76), (s * .1, .22, .7)], .011)
    # Vifta i nesa under ruta og rammen kalesjen legger seg ned på.
    b.box('dark', (1.96, .08, .1), (0, -.16, .86), bevel=.02, steps=2)

    # Delene som beveger seg. Hver av dem ligger med sitt eget nullpunkt.
    loose = []

    def part(name, place, turn=(0, 0, 0)):
        kit = Kit(name)
        loose.append((kit, matrix(place, turn)))
        return kit
    key = part('nokkel', (.4, -.37, -.8), (-.38, 0, 0))
    key.density = 1.3
    key.box('brass', (.012, .03, .1), (0, 0, .015), bevel=.002)
    key.box('black', (.02, .078, .05), (0, 0, .085), bevel=.006, steps=2)
    for d in (-1, 1):
        key.box('steel', (.024, .008, .042), (0, d * .028, .085), bevel=.002)
    key.box('lamp', (.008, .03, .003), (0, -.002, .111), bevel=0, glow=1.0)
    key.box('hole', (.0145, .02, .012), (0, .018, .095), bevel=0)
    key.rod('steel', .014, .03, (0, 0, -.03), (PI / 2, 0, 0))
    for s in (-1, 1):
        k = part('spak-v' if s < 0 else 'spak-h', (s * .72 + s * .055, -.44, -.42), (.65, 0, 0))
        k.density = 1.2
        for d in (-1, 1):
            k.box('steel', (.007, .25, .026), (d * .014, .12, 0), bevel=.002)
        k.rod('iron', .012, .04, (0, .2, 0), (0, 0, PI / 2))
        k.box('black', (.13, .05, .055), (0, .27, 0), bevel=.018, steps=3)
        for d in (-1, 1):
            k.box('steel', (.01, .053, .058), (d * .054, .27, 0), bevel=.01, steps=2)
        for d in range(5):  # riller i gummien
            k.box('rubber', (.006, .054, .06), (-.036 + d * .018, .27, 0), bevel=.014, steps=2)
        k.box('lamp', (.034, .005, .004), (0, .284, .0275), bevel=0, glow=1.0)
    # Knappene har hver sin form: firkantet, rund og sekskantet. Bare den smale lampa i bakkant lyser.
    caps = {'a': (-.42, -.69), 'b': (-.24, -.69), 'c': (.26, -.69)}
    for name, (x, z) in caps.items():
        k = part(f'knapp-{name}', (x, -.545 + (z + .7) * -.33, z), (.32, 0, 0))
        k.density = 1.5
        k.box('black', (.082, .03, .082), (0, 0, 0), bevel=.005, steps=2)
        if name == 'a':
            k.box('dark', (.066, .014, .05), (0, .018, .008), bevel=.003, steps=2)
            for i in range(4):
                k.box('hole', (.046, .001, .003), (0, .0252, -.002 + i * .008), bevel=0)
        else:
            k.rod('dark', .027, .014, (0, .018, .008), sides=6 if name == 'c' else 28, bevel=.003, smooth=name == 'b')
            k.rod('steel', .015, .003, (0, .0255, .008), sides=6 if name == 'c' else 24, bevel=.001, smooth=name == 'b')
        k.box('lamp', (.05, .004, .008), (0, .0155, -.029), bevel=0, glow=1.0)
    k = part('knapp-start', (0, -.545 + .04 * -.33, -.66), (.32, 0, 0))
    k.density = 1.4
    k.lathe('dark', [(.045, -.03), (.045, .0), (.074, .006), (.078, .014), (.074, .024), (.064, .029), (.06, .029)], sides=36)
    k.lathe('lamp', [(.0605, .0275), (.053, .0275)], sides=36, glow=1.0)
    k.lathe('steel', [(.054, .027), (.052, .031), (.036, .035), (.018, .037), (0, .0375)], sides=36)
    for i in range(18):  # hakk rundt kanten, så hånda får tak
        with k.inside((0, 0, 0), (0, i * PI / 9, 0)):
            k.box('iron', (.006, .012, .006), (0, .015, .0765), bevel=.0015)
    # Kalesjen henger i bakkant. To buer, en smal rygg på hver side og låser. Glasset lages i spillet.
    k = part('kalesje', HINGE)
    with k.inside([-v for v in HINGE]):
        k.density = .7
        for z, wide in ((-1.1, .05), (-.12, .045), (.8, .08)):
            hoop(k, 'dark', z, .03, wide)
        for s in (-1, 1):
            for a in (.0, .72):
                x, y = arch(a, .0)
                k.box('dark', (.05, .05, 1.95), (s * x, y + (.0 if a else .02), -.15), (0, 0, s * a), bevel=.012, steps=2)
            k.box('iron', (.02, .05, .1), (s * .93, -.05, -.62), bevel=.005)
            k.box('steel', (.03, .03, .14), (s * .93, -.05, .2), bevel=.006)

    if '--skilt' in sys.argv:  # bare teksten er endret
        signs.sheet.save(f'{OUT}/bilder/cockpit-skilt.webp', quality=92, method=5, exact=True)
        return
    objects = [shell.object()]
    moving = []
    for kit, m in loose:
        o = kit.object()
        o.matrix_world = m
        objects.append(o)
        moving.append(o)
    paint = metal(bevel=.0035, dirt=.22, grain=1.6)
    print('trekanter', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects}, flush=True)
    unwrap(objects)
    size = 1024 if FAST else 2048
    bake(objects, paint, 'cockpit', size, f'{OUT}/bilder', samples=2 if FAST else 8)
    signs.sheet.save(f'{OUT}/bilder/cockpit-skilt.webp', quality=92, method=5, exact=True)
    extra = [text.object(), lamps.object()]
    for i, (m, r) in enumerate(dials):
        o = bpy.data.objects.new(f'viser-{i}', None)
        o.matrix_world = m @ matrix() * 1
        o.scale = (r, r, r)
        bpy.context.collection.objects.link(o)
        extra.append(o)
    export(objects + extra, f'{OUT}/modeller/cockpit.glb')


def hull(k, sections, tilt=0, look='hull', sides=20, power=3.2):
    """Skrog gjennom tverrsnitt langs z: (z, halv bredde, bunn, topp)."""
    def build(b):
        rings = []
        for z, w, low, high in sections:
            ring_ = []
            for i in range(sides):
                a = i * math.tau / sides
                c, s = math.cos(a), math.sin(a)
                ring_.append(b.verts.new((math.copysign(abs(c) ** (2 / power), c) * w, (low + high) / 2 + math.copysign(abs(s) ** (2 / power), s) * (high - low) / 2, z)))
            rings.append(ring_)
        way = 1 if sections[0][0] > sections[-1][0] else -1
        for a, b_ in zip(rings, rings[1:]):
            for i in range(sides):
                j = (i + 1) % sides
                f = [a[i], a[j], b_[j], b_[i]]
                b.faces.new(f[::-1] if way > 0 else f)
        b.faces.new(rings[-1][::way * -1])
        b.faces.new(rings[0][::way])
    return k._add(build, (0, 0, 0), (0, 0, 0), look, smooth=True)


def engine(k, at, size=1.0):
    """En motor som ligger langs z, med dysa bakover mot +z."""
    with k.inside(at):
        k.lathe('dark', [(.0, -.75), (.12, -.74), (.17, -.66), (.17, -.5), (.215, -.42), (.215, .28), (.18, .36), (.15, .4), (.2, .62), (.185, .62), (.13, .4), (0, .38)], (0, 0, 0), (PI / 2, 0, 0), sides=20)
        for z in (-.4, -.1, .2):
            k.lathe('steel', [(.216, -.018), (.228, -.012), (.228, .012), (.216, .018)], (0, 0, z), (PI / 2, 0, 0), sides=20)
        for i in range(5):
            a = i * math.tau / 5 + .4
            k.tube('iron', [(math.cos(a) * .22, math.sin(a) * .22, -.35), (math.cos(a) * .25, math.sin(a) * .25, -.1), (math.cos(a + .2) * .24, math.sin(a + .2) * .24, .2), (math.cos(a) * .17, math.sin(a) * .17, .42)], .013, sides=6, steps=3)
        k.box('foil', (.16, .1, .3), (0, .22, -.1), bevel=.02, steps=2)


def blade(k, look, root, tip, at=(0, 0, 0), turn=(0, 0, 0), lift=0.0, **more):
    """En vinge eller finne. root og tip er (x, y, z foran, z bak, tykkelse). Spiss foran og bak, tykkest en tredel inn."""
    def build(m):
        rings = []
        for x, y, fore, aft, thick in (root, tip):
            long = aft - fore
            rings.append([m.verts.new((x, y + h * thick / 2 + math.copysign(lift, h) * (h != 0), fore + t * long)) for t, h in ((0, 0), (.12, .7), (.38, 1), (.8, .55), (1, .08), (1, -.08), (.8, -.55), (.38, -1), (.12, -.7))])
        n = len(rings[0])
        for i in range(n):
            j = (i + 1) % n
            m.faces.new([rings[0][i], rings[0][j], rings[1][j], rings[1][i]])
        m.faces.new(rings[0])
        m.faces.new(rings[1][::-1])
        bmesh.ops.recalc_face_normals(m, faces=m.faces[:])
    return k._add(build, at, turn, look, **more)


def wing(k, look, rows, at=(0, 0, 0), turn=(0, 0, 0), lift=0.0, **more):
    """En buet vinge gjennom flere tverrsnitt: (x, y, z foran, z bak, tykkelse). Rund foran og tynn bak."""
    def build(m):
        rings = []
        for x, y, fore, aft, thick in rows:
            rings.append([m.verts.new((x, y + h * thick / 2 + math.copysign(lift, h) * (h != 0), fore + t * (aft - fore))) for t, h in ((0, 0), (.04, .6), (.16, .95), (.4, 1), (.75, .6), (1, .1), (1, -.1), (.75, -.6), (.4, -1), (.16, -.95), (.04, -.6))])
        n = len(rings[0])
        for p, q in zip(rings, rings[1:]):
            for i in range(n):
                j = (i + 1) % n
                m.faces.new([p[i], p[j], q[j], q[i]])
        m.faces.new(rings[0])
        m.faces.new(rings[-1][::-1])
        bmesh.ops.recalc_face_normals(m, faces=m.faces[:])
    more.setdefault('smooth', True)
    return k._add(build, at, turn, look, **more)


def thruster(k, lamp, s):
    """Den runde motoren bak på siden: en tykk pære med gitter foran og en kort dyse bak."""
    at = (s * 1.62, -.74, 0)
    ahead, lying = (-PI / 2, 0, 0), (PI / 2, 0, 0)
    # y i profilen er -z her, så forsiden ligger øverst i lista.
    k.lathe('leaf', [(.5, -3.2), (.62, -2.95), (.73, -2.4), (.76, -1.9), (.7, -1.4), (.56, -1.08), (.47, -1.0), (.44, -1.1), (.42, -1.4), (0, -1.4)], at, ahead, sides=28)
    k.lathe('banana', [(.755, -2.16), (.772, -2.13), (.774, -1.97), (.762, -1.94)], at, ahead, sides=28)
    with k.inside((at[0], at[1], 1.32)):
        k.lathe('steel', [(0, .3), (.07, .26), (.14, .1), (.16, 0)], (0, 0, 0), ahead, sides=16)
        for i in range(10):
            k.box('iron', (.3, .012, .1), (.27 * math.cos(i * PI / 5), .27 * math.sin(i * PI / 5), .02), (0, 0, i * PI / 5), bevel=.003)
    lamp.lathe('lamp', [(.452, .0), (.462, .02), (.452, .04)], (at[0], at[1], 1.05), lying, sides=24)
    k.lathe('dark', [(.5, 0), (.56, .1), (.52, .42), (.45, .44), (.4, .1), (0, .1)], (at[0], at[1], 3.05), lying, sides=24)
    lamp.rod('lamp', .37, .02, (at[0], at[1], 3.22), lying, sides=24)
    # Luker og nagler oppå.
    for i in range(3):
        with k.inside((at[0], at[1], 1.65 + i * .45), (0, 0, -s * .4)):
            k.box('dark', (.34, .04, .3), (0, .735 - .05 * (i == 2), 0), bevel=.015)
            for j in range(3):
                k.box('hole', (.24, .012, .03), (0, .758 - .05 * (i == 2), -.08 + j * .08), bevel=0)


# Der vingene er hengslet. De står brettet opp til jageren er ute av hangaren.
WING = (2.1, -.32, 1.3)
RING = (.62, 3.55, 1.28)  # ringen bak: hvor høyt midten er, hvor langt bak, og hvor stor


def jager():
    """Romjageren, i samme mål som cockpiten: øynene dine er i null, nesa peker mot -z og bakken er 1,75 meter under.
    Den skal være vår egen: rund og butt som en bille, gul og grønn, med vinger som blader og en ring bak. Ingen spiss nese og ingen kanoner på vingene."""
    clear()
    signs = Signs(512, 256)
    b, text, lamp = Kit('skrog'), Kit('skilt'), Kit('lampe')
    # Kroppen: en bred, rund snute, et kar rundt cockpiten og en rygg bakover.
    hull(b, [(-1.24, 1.06, -1.1, -.235), (-1.9, 1.16, -1.16, -.262), (-2.6, 1.2, -1.18, -.31), (-3.3, 1.14, -1.16, -.385), (-3.9, .98, -1.1, -.48), (-4.35, .74, -1.02, -.58), (-4.62, .44, -.93, -.68), (-4.72, .16, -.86, -.76)], sides=32, power=2.5, look='banana')
    for s in (-1, 1):
        # Karet er to vegger og en bunn, så det ikke ligger noe inne i cockpiten.
        blade(b, 'banana', (s * 1.045, -1.0, -1.32, 1.1, .02), (s * 1.045, -.2, -1.32, 1.1, .02))
        b.box('banana', (.1, .82, 2.3), (s * 1.09, -.62, -.12), bevel=.03, steps=2)
        b.box('dark', (.05, .16, 2.1), (s * 1.15, -.5, -.12), bevel=.02)
        b.box('leaf', (.03, .06, 2.1), (s * 1.16, -.28, -.12), bevel=.012)
    b.box('dark', (2.1, .12, 2.4), (0, -1.12, -.12), bevel=.04)
    hull(b, [(4.1, .24, -.5, -.05), (3.5, .5, -.75, .16), (2.5, .84, -1.0, .5), (1.6, 1.0, -1.1, .68), (1.0, 1.06, -1.12, .74)], sides=28, power=2.4, look='banana')
    # Snuta: mørkt felt mot blending foran ruta, en luke og grønne kinn.
    for i, (z, w, y, tilt) in enumerate(((-1.75, .95, -.252, .045), (-2.5, .86, -.298, .07), (-3.2, .7, -.366, .12))):
        b.box('black', (w * .72, .024, .68), (0, y, z), (-tilt, 0, 0), bevel=.01)
        if i == 1:
            b.box('dark', (.44, .02, .4), (0, y + .014, z), (-tilt, 0, 0), bevel=.006)
            for j in range(4):
                b.box('hole', (.34, .008, .03), (0, y + .026, z - .12 + j * .08), (-tilt, 0, 0), bevel=0)
    for s in (-1, 1):
        # To runde lykter som øyne, i hver sin grønne krage.
        with b.inside((s * .74, -.66, -3.98), (.12, -s * .5, 0)):
            b.lathe('leaf', [(.36, -.3), (.37, .06), (.33, .15), (.26, .16), (.24, .06), (0, .05)], (0, 0, 0), (-PI / 2, 0, 0), sides=26)
        with lamp.inside((s * .74, -.66, -3.98), (.12, -s * .5, 0)):
            lamp.lathe('lamp', [(.235, .062), (.17, .13), (.08, .165), (0, .175)], (0, 0, 0), (-PI / 2, 0, 0), sides=24)
        # Grønne plater bakover fra lyktene.
        for z, x, w in ((-3.0, 1.165, .62), (-2.25, 1.19, .7), (-1.55, 1.12, .6)):
            with b.inside((s * x, -.7, z), (0, s * (.09 if z == -3.0 else -.07 if z == -1.55 else 0), 0)):
                b.box('leaf', (.06, .42, w), bevel=.03, steps=2)
                b.box('iron', (.075, .05, w * .6), (0, 0, 0), bevel=.012)
        # Kanonene: to korte, tykke løp under snuta.
        with b.inside((s * .5, -1.2, -3.1)):
            b.lathe('dark', [(0, -.9), (.13, -.85), (.19, -.5), (.19, .35), (.13, .6), (.13, 1.1), (.16, 1.12), (.16, 1.3), (.09, 1.3), (.07, 1.0), (0, 1.0)], (0, 0, 0), (-PI / 2, 0, 0), sides=18)
            b.box('leaf', (.16, .22, .7), (0, .12, .1), bevel=.03)
            for z in (-.2, 0, .2):
                b.lathe('steel', [(.19, -.02), (.205, -.012), (.205, .012), (.19, .02)], (0, 0, z), (PI / 2, 0, 0), sides=18)
        # Små luftehull som gjeller.
        for i in range(3):
            b.box('hole', (.02, .3, .05), (s * (1.12 - i * .035), -.35, 1.2 + i * .16), (0, 0, s * .28), bevel=0)
    # Ryggen: luftinntak bak kalesjen og kjøleribber.
    b.box('dark', (.8, .16, .5), (0, .72, 1.25), (.1, 0, 0), bevel=.06, steps=2)
    b.box('hole', (.64, .09, .02), (0, .74, 1.0), bevel=0)
    for i in range(6):
        b.box('iron', (.62 - i * .05, .05, .06), (0, .66 - i * .055, 1.7 + i * .2), (.26, 0, 0), bevel=.008)
    # Ringen bak, som hele halen går gjennom, og lys på innsiden.
    high, back, big = RING
    b.lathe('leaf', [(big, -.42), (big + .06, -.36), (big + .1, .1), (big + .07, .34), (big, .42), (big - .06, .3), (big - .05, -.3), (big, -.42)], (0, high, back), (-PI / 2, 0, 0), sides=44)
    b.lathe('banana', [(big + .075, .2), (big + .1, .215), (big + .087, .34), (big + .06, .36)], (0, high, back), (-PI / 2, 0, 0), sides=44)
    lamp.lathe('lamp', [(big + .005, .0), (big + .022, .02), (big + .005, .04)], (0, high, back + .425), (PI / 2, 0, 0), sides=44)
    wing(b, 'dark', [(0, 0, 2.7, 3.7, .1), (big * .98, 0, 3.25, 3.85, .07)], (0, high - .15, 0), (0, 0, PI / 2))
    for s in (-1, 1):
        wing(b, 'dark', [(0, 0, 2.75, 3.75, .1), (big * .96, 0, 3.25, 3.85, .07)], (0, high - .3, 0), (0, 0, -.12 if s > 0 else PI + .12))
        # Fra kroppen ut til motoren.
        blade(b, 'dark', (s * .85, -.55, .7, 3.0, .4), (s * 1.3, -.66, 1.2, 2.9, .34))
        thruster(b, lamp, s)
        # Hengslet til vingen.
        b.rod('steel', .1, 1.9, (s * WING[0], WING[1], WING[2] + .35), (PI / 2, 0, 0), sides=12)
        for z in (.8, 1.6, 2.4):
            b.box('dark', (.3, .24, .22), (s * (WING[0] - .08), WING[1] - .04, z), bevel=.04)
        with text.inside((s * 1.148, -.74, -.1), (0, s * PI / 2, 0)):
            stick(text, signs.text('APE-03', '#22301f', None, 60), .17, (0, 0, .002))
            stick(text, signs.text('RESCUE', '#2f5a3c', None, 40), .06, (0, -.14, .002))
        for z in (-.7, 0, .7):
            lamp.box('lamp', (.02, .025, .16), (s * 1.18, -.42, z), bevel=.004)
    # Understell og mørkt glass når den står i hangaren. Det er borte når du sitter i den.
    gear, glass = Kit('understell'), Kit('glass')
    for x, z in ((0, -2.5), (-.9, 1.7), (.9, 1.7)):
        gear.tube('steel', [(x, -.95, z), (x * 1.1, -1.35, z + .05), (x * 1.15, -1.68, z)], .06, sides=8, steps=2)
        gear.tube('iron', [(x, -.95, z + .35), (x * 1.12, -1.4, z + .06)], .036, sides=8, steps=1)
        gear.box('iron', (.36, .07, .5), (x * 1.15, -1.715, z), bevel=.025, steps=2)

    def dome(m):
        rows = [[m.verts.new((*arch(PI * i / 16, -.012), z)) for i in range(17)] for z in (.8, -1.2)]
        for i in range(16):
            m.faces.new([rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]])
        m.faces.new(rows[1])
    glass._add(dome, (0, 0, 0), (0, 0, 0), 'glass', smooth=True)
    # Vingene: brede blader som buer opp, ut og ned igjen, og spisser seg bakover. Ingen våpen ytterst.
    wings = []
    for s in (-1, 1):
        k, light = Kit('vinge-v' if s < 0 else 'vinge-h'), Kit('vingelys-v' if s < 0 else 'vingelys-h')
        shape = [(0, 0, -.75, 1.35, .22), (.6, .1, -.95, 1.6, .2), (1.3, .16, -.85, 1.85, .16), (2.0, .12, -.4, 2.05, .12), (2.65, -.04, .35, 2.25, .09), (3.15, -.26, 1.15, 2.45, .06), (3.45, -.46, 1.95, 2.6, .04)]
        wing(k, 'leaf', [(s * x, *more) for x, *more in shape])
        wing(k, 'banana', [(s * x, *more) for x, *more in shape[4:]], lift=.006)
        # Ribbene i bladet: én langs midten og fem ut til hver side.
        spine = [(x, y + t / 2 + .008, a + (c - a) * .42) for x, y, a, c, t in shape]
        for up in (1, -1):
            k.tube('banana', [(s * x, y if up > 0 else y - 2 * (.008 + t / 2), z) for (x, y, z), (*_, t) in zip(spine, shape)], .03, sides=6, steps=2)
        for i in range(5):
            (x, y, a, c, t), (_, y2, a2, c2, t2) = shape[i], shape[i + 1]
            mid = a + (c - a) * .42
            for d, end in ((-1, a2 + (c2 - a2) * .12), (1, a2 + (c2 - a2) * .8)):
                high_ = y2 + t2 * (.42 if d < 0 else .27) + .012
                k.tube('dark', [(s * (x + .05), y + t / 2 + .006, mid), (s * (x + .4), (y + t / 2 + high_) / 2 + .008, (mid + end) / 2), (s * (x + .62), high_, end)], .017, sides=5, steps=2)
        light.tube('lamp', [(s * x, y, a - .012) for x, y, a, *_ in shape], .02, sides=5, steps=2)
        light.rod('lamp', .05, .05, (s * 3.45, -.46, 2.62), (PI / 2, 0, 0), sides=10)
        place = matrix((s * WING[0], WING[1], WING[2]))
        for kit in (k, light):
            o = kit.object()
            o.matrix_world = place
            wings.append(o)
    solid = [b.object(), gear.object(), glass.object(), wings[0], wings[2]]
    print('trekanter', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in solid}, flush=True)
    unwrap(solid, .0015)
    bake(solid, metal(bevel=.012, dirt=.4, grain=.7, chips=.55), 'apeskip', 1024 if FAST else 2048, f'{OUT}/bilder', samples=2 if FAST else 8)
    signs.sheet.save(f'{OUT}/bilder/apeskip-skilt.webp', quality=92, method=5, exact=True)
    export([*solid, wings[1], wings[3], text.object(), lamp.object()], f'{OUT}/modeller/apeskip.glb')


# UFO-en fra midten under, ut til kanten og opp til toppen: (radius, høyde).
SAUCER = [(1.7, -.72), (1.95, -1.0), (4.6, -.86), (7.0, -.5), (7.9, -.08), (7.9, .22), (7.2, .46), (4.3, .95), (3.7, 1.55), (2.3, 2.2), (.9, 2.45), (0, 2.5)]


def ufo():
    """En åttedel av UFO-en. Spillet setter åtte av dem rundt. Detaljene bakes fra en tett modell til en enkel."""
    clear()
    part = math.tau / 8
    low = Kit('del')

    def build(m):
        steps = 4
        rows = [[m.verts.new((r * math.cos(part * i / steps), y, -r * math.sin(part * i / steps))) for i in range(steps + 1)] if r else [m.verts.new((0, y, 0))] for r, y in SAUCER]
        for a, c in zip(rows, rows[1:]):
            for i in range(steps):
                m.faces.new(list(dict.fromkeys([a[i], a[i + 1], c[min(i + 1, len(c) - 1)], c[min(i, len(c) - 1)]])))
    low._add(build, (0, 0, 0), (0, 0, 0), 'dark', smooth=True)
    high = Kit('tett')
    high.lathe('dark', [(r, y) for r, y in SAUCER], sides=96)
    r2 = random.Random(8)
    pieces = []
    for band in range(1, len(SAUCER) - 2):
        (ra, ya), (rb, yb) = SAUCER[band], SAUCER[band + 1]
        long = math.hypot(rb - ra, yb - ya)
        lean = math.atan2(yb - ya, rb - ra)
        rows = max(1, round(long / .75))
        for i in range(rows):
            t = (i + .5) / rows
            r, y = ra + (rb - ra) * t, ya + (yb - ya) * t
            n = max(1, round(r * part / 1.15))
            if band == 4:
                n = 3
            for k in range(n):
                pieces.append((band, r, y, lean, (k + .5) / n * part, long / rows, r * part / n, r2.random(), r2.random(), r2.random()))
    for turn in range(8):
        for band, r, y, lean, a, deep, wide, p, q, t in pieces:
            with high.inside((0, 0, 0), (0, a + turn * part, 0)), high.inside((r, y, 0), (0, 0, lean)):
                # Her er x utover langs skroget, -y ut fra skroget og z rundt.
                if band == 4:
                    for d in (-.36, .36):
                        high.box('mid', (.34, .16, .14), (0, -.03, d * wide * 1.25), bevel=.02)
                    high.box('lamp', (.12, .05, wide * .5), (0, -.0, 0), glow=1.0)
                    continue
                look = 'mid' if p < .4 else 'dark' if p < .8 else 'iron'
                lift = .04 + .1 * q
                high.box(look, (deep * .93, lift, wide * .94), (0, 0, 0), bevel=.025)
                if t < .28:
                    for i in range(6):
                        high.box('hole', (deep * .62, .02, .035), (0, -lift / 2, (i - 2.5) * wide * .11), bevel=0)
                        high.box('iron', (deep * .62, .05, .02), (0, -lift / 2, (i - 2) * wide * .11), bevel=.004)
                elif t < .5:
                    high.box('dark', (deep * .4, .09, wide * .3), (deep * .15 * (p - .5), -lift / 2 - .03, wide * .2 * (q - .5)), bevel=.02)
                    high.tube('iron', [(-deep * .4, -lift / 2 - .03, wide * .3), (0, -lift / 2 - .04, wide * .34), (deep * .4, -lift / 2 - .03, wide * .3)], .03, sides=6, steps=2)
                elif t < .62 and band in (1, 2):
                    high.lathe('steel', [(.24, .06), (.24, -.05), (.17, -.05), (.15, .02)], (0, -lift / 2, 0), sides=16)
                    high.rod('lamp', .15, .02, (0, -lift / 2 - .012, 0), sides=16, glow=.8)
                else:
                    for i in (-1, 1):
                        for j in (-1, 1):
                            high.rod('steel', .035, .03, (i * deep * .38, -lift / 2, j * wide * .38), sides=6)
        with high.inside((0, 0, 0), (0, turn * part, 0)):
            # Tunge ribber der delene møtes, på undersiden og oppå.
            high.tube('iron', [(1.9, -1.06, 0), (3.2, -1.04, 0), (4.6, -.96, 0), (6.0, -.76, 0), (7.4, -.38, 0)], .13, sides=8)
            high.tube('mid', [(7.3, .5, 0), (5.8, .78, 0), (4.4, 1.0, 0), (3.8, 1.55, 0), (2.4, 2.24, 0)], .11, sides=8)
    for r, y in ((2.2, -1.03), (4.6, -.93), (7.0, -.56)):
        high.lathe('mid', [(r - .07, y + .05), (r - .05, y - .06), (r + .05, y - .06), (r + .07, y + .05)], sides=96)
    lows, highs = [low.object()], [high.object()]
    for k in lows:
        k.data.shade_smooth()
    unwrap(lows, .004, 40)
    bake(lows, metal(bevel=.03, dirt=1.2, grain=.16, chips=.55), 'ufo', 512 if FAST else 1024, f'{OUT}/bilder', small=1, samples=2 if FAST else 16, high=highs, reach=.35)
    export(lows, f'{OUT}/modeller/ufo.glb')


def tile_sheet(name, build, wide, size, grain=1.0, dirt=.35, chips=.7):
    """Baker veggen eller gulvet til ett bilde som går i ring. Lyset kommer litt ovenfra, så dybden synes."""
    clear()
    kit = Kit(name)
    build(kit)
    one = kit.object()
    others = [one]
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx or dy:
                o = one.copy()
                o.location = (dx * wide, dy * wide, 0)
                bpy.context.collection.objects.link(o)
                others.append(o)
    sheet = Kit('ark')
    sheet._add(lambda m: m.faces.new([m.verts.new(p) for p in ((0, 0, 0), (wide, 0, 0), (wide, wide, 0), (0, wide, 0))]), (0, 0, 0), (0, 0, 0), 'tile')
    flat = sheet.object()
    for loop, uv in zip(flat.data.uv_layers['UVMap'].data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = uv
    bake([flat], metal(bevel=.006, dirt=dirt, grain=grain, chips=chips), name, size, '/tmp', small=1, samples=2 if FAST else 8, high=others, reach=.4)
    colour, form, data = (np.asarray(Image.open(f'/tmp/{name}-{k}.webp').convert('RGB'), np.float32) / 255 for k in ('farge', 'form', 'data'))
    n = form * 2 - 1
    n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-6
    shade = .42 + .62 * np.clip(n @ np.array([.2, .55, .81], np.float32), 0, 1)
    shine = np.clip(n @ np.array([.12, .5, .86], np.float32), 0, 1) ** 40 * (1 - data[..., 1]) * .12
    rgb = colour * shade[..., None] + shine[..., None]
    rgb = rgb * (1 - data[..., :1]) + np.array([.8, .95, .9], np.float32) * data[..., :1]
    Image.fromarray(np.uint8(np.clip(rgb, 0, 1) * 255 + .5)).save(f'{OUT}/bilder/{name}.webp', quality=86, method=5)


def vegger():
    r2 = random.Random(12)

    def wall(b):
        # Fire meter bort og fire meter opp. Nederst går rørene, så store hvite plater, og kabler øverst.
        b.box('dark', (4, 4, .04), (2, 2, -.06), bevel=0)
        for i, (y, r, look) in enumerate(((.09, .05, 'iron'), (.2, .042, 'mid'), (.295, .036, 'foil'), (.37, .022, 'rubber'))):
            b.rod(look, r, 4, (2, y, .01), (0, 0, PI / 2), sides=16)
            for x in range(8):
                b.box('mid', (.05, r * 2.5, r * 1.3), (.25 + x * .5, y, .01 + r * .4), bevel=.006)
        for x, w, kind in ((0, 1.25, 0), (1.25, .75, 1), (2.0, 1.25, 0), (3.25, .75, 2)):
            c = x + w / 2
            if kind == 0:
                b.box('tile', (w - .03, 1.3, .05), (c, 1.1, .0), bevel=.014, steps=2)
                b.box('tile2', (w - .03, .6, .05), (c, 2.085, .0), bevel=.014, steps=2)
                b.box('tile2', (w - .3, .86, .03), (c, 1.16, .018), bevel=.012, steps=2)
                for sx in (-1, 1):
                    for y in (.53, 1.1, 1.67, 1.86, 2.3):
                        b.screw((c + sx * (w / 2 - .07), y, .027), .014, spin=r2.uniform(0, 3))
                b.tube('steel', [(c - .4, 1.62, .03), (c - .39, 1.62, .1), (c, 1.62, .1), (c + .39, 1.62, .1), (c + .4, 1.62, .03)], .018)
                b.box('hole', (.3, .012, .01), (c, 2.2, .026), bevel=0)
            elif kind == 1:
                # En nisje med rør og måleutstyr.
                for sx in (-1, 1):
                    b.box('mid', (.06, 1.94, .09), (c + sx * (w / 2 - .035), 1.42, .01), bevel=.012)
                for y in (.48, 2.36):
                    b.box('mid', (w, .06, .09), (c, y, .01), bevel=.012)
                for i in range(5):
                    b.rod(('iron', 'steel', 'rubber', 'iron', 'red')[i], .034 - .004 * (i % 3), 1.86, (c - .24 + i * .085, 1.42, -.02), sides=14)
                for y in (.8, 1.35, 1.95):
                    b.box('dark', (.5, .05, .06), (c - .06, y, .01), bevel=.01)
                b.box('grey', (.18, .3, .08), (c + .2, 1.55, .0), bevel=.012, steps=2)
                b.lathe('steel', [(.06, 0), (.06, .02), (.05, .024), (.048, .01), (0, .01)], (c + .2, 1.62, .04), (PI / 2, 0, 0), sides=20)
                b.rod('lamp', .012, .01, (c + .2, 1.47, .045), (PI / 2, 0, 0), sides=10, glow=1.0)
            else:
                b.box('tile2', (w - .03, .8, .05), (c, .86, .0), bevel=.014, steps=2)
                b.box('mid', (w - .1, .62, .04), (c, .86, .012), bevel=.01)
                for i in range(11):
                    b.box('hole', (w - .2, .022, .01), (c, .61 + i * .05, .03), bevel=0)
                    b.box('iron', (w - .2, .02, .03), (c, .632 + i * .05, .03), (.7, 0, 0), bevel=.003)
                b.box('tile', (w - .03, 1.1, .05), (c, 1.835, .0), bevel=.014, steps=2)
                b.box('black', (.34, .22, .04), (c, 1.7, .02), bevel=.012, steps=2)
                b.box('glass', (.28, .16, .01), (c, 1.7, .042), bevel=.003)
                for i in range(4):
                    b.box('lamp', (.03 + .05 * r2.random(), .006, .002), (c - .06, 1.75 - i * .03, .048), bevel=0, glow=.55)
                for sx in (-1, 1):
                    for y in (1.36, 2.3):
                        b.screw((c + sx * (w / 2 - .07), y, .027), .014, spin=r2.uniform(0, 3))
        # Et smalt lysbelte, og tegn ingen av oss kan lese, preget i metallet.
        b.box('mid', (4, .2, .05), (2, 2.52, .0), bevel=.01)
        b.box('lamp', (3.98, .018, .01), (2, 2.44, .024), bevel=0, glow=.75)
        for i in range(16):
            x = .125 + i * .25
            for k in range(r2.choice((2, 3))):
                a = r2.uniform(0, PI)
                b.box('black', (.075, .012, .006), (x + r2.uniform(-.02, .02), 2.545 + r2.uniform(-.02, .02), .0255), (0, 0, a), bevel=0)
            b.lathe('black', [(.034, 0), (.034, .004), (.024, .004), (.024, 0)], (x, 2.545, .025), (PI / 2, 0, 0), sides=12)
        for x in (.5, 1.5, 2.5, 3.5):
            b.box('mid' if x in (.5, 2.5) else 'dark', (.97, 1.3, .05), (x, 3.32, .0), bevel=.016, steps=2)
            b.box('dark', (.6, .8, .04), (x, 3.32, .02), bevel=.014)
            for sx in (-1, 1):
                for y in (2.75, 3.32, 3.89):
                    b.screw((x + sx * .42, y, .027), .016, spin=y * 7)
        for i, look in enumerate(('rubber', 'iron', 'rubber')):
            b.rod(look, .03, 4, (2, 2.98 + i * .09, .06), (0, 0, PI / 2), sides=12)
        for x in range(4):
            b.box('iron', (.05, .3, .1), (.25 + x, 3.07, .05), bevel=.008)

    def floor(b):
        b.box('dark', (2, 2, .04), (1, 1, -.08), bevel=0)
        for i in range(2):
            for j in range(2):
                x, y = i + .5, j + .5
                if (i + j) % 2 == 0:
                    b.box('mid', (.985, .985, .04), (x, y, -.02), bevel=.01, steps=2)
                    b.box('mid', (.8, .8, .012), (x, y, .002), bevel=.004)
                    for k in range(8):
                        for m in range(8):
                            b.box('steel', (.06, .012, .006), (x - .35 + k * .1, y - .35 + m * .1, .01), (0, 0, PI / 4 if (k + m) % 2 else -PI / 4), bevel=.002)
                else:
                    for sx in (-1, 1):
                        b.box('mid', (.1, .985, .05), (x + sx * .44, y, -.02), bevel=.01)
                        b.box('mid', (.985, .1, .05), (x, y + sx * .44, -.02), bevel=.01)
                    for k in range(12):
                        b.box('iron', (.018, .8, .03), (x - .36 + k * .0655, y, -.025), bevel=.003)
                    for k in range(4):
                        b.box('iron', (.8, .014, .02), (x, y - .3 + k * .2, -.034), bevel=.003)
                for sx in (-1, 1):
                    for sy in (-1, 1):
                        b.screw((x + sx * .455, y + sy * .455, .004), .018, spin=r2.uniform(0, 3))
    tile_sheet('romskip-vegg', wall, 4, 1024 if FAST else 2048, grain=.55, dirt=.4)
    tile_sheet('romskip-gulv', floor, 2, 512 if FAST else 1024, grain=.7, dirt=.3)


if __name__ == '__main__':
    import os
    os.makedirs(f'{OUT}/modeller', exist_ok=True)
    for name in ONLY or ['cockpit', 'jager', 'ufo', 'vegger']:
        globals()[name]()
