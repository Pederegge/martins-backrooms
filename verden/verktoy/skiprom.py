"""Lager rommene i introen: det store, runde vinduet, veggene og dørken.
python3 skiprom.py <mappa verden> [--rask]"""
import math

import bpy  # må lastes før bmesh i metall.py

import ombord  # fargene
from metall import PAINT
from teknikk import CREAM, FRONT, Pieces

PI = math.pi
ALONG = (PI / 2, 0, 0)     # langs z
ACROSS = (0, 0, PI / 2)    # langs x
PAINT.update({'spalte': ('#8fd8d0', 0, .4, 0)})
DARK = '#23302f'
HOLE = 1.55                # radien i vinduet


def port(p):
    """Veggen med vinduet. Midten av hullet er null, og z er inn i rommet."""
    t = p.new('port', .8)
    k = t.kit
    with t.inside((0, 0, 0), (PI / 2, 0, 0)):
        k.lathe('mid', [(3.6, 0), (2.2, 0)], sides=48)
        k.lathe('panel', [(2.2, 0), (2.2, .1), (2.12, .17), (1.82, .17), (1.74, .27), (HOLE + .05, .27), (HOLE, .22), (HOLE, -.3)], sides=56)
        k.lathe('hvit', [(1.73, .27), (1.72, .3), (1.64, .3), (1.63, .27)], sides=56)
        k.lathe('spalte', [(HOLE + .006, -.02), (HOLE - .004, -.02), (HOLE - .004, -.05), (HOLE + .006, -.05)], sides=56, glow=.8)
    for i in range(24):
        a = (i + .5) / 24 * 2 * PI
        k.rod('steel', .032, .035, (math.cos(a) * 1.97, math.sin(a) * 1.97, .18), FRONT, sides=6, smooth=False)
    for i in range(8):     # klemmene som holder glasset, med stempel
        with t.inside((0, 0, 0), (0, 0, i * PI / 4 + PI / 8)):
            k.box('hvit', (.3, .34, .16), (0, 1.98, .22), bevel=.025, steps=2)
            k.box('dark', (.2, .3, .1), (0, 1.76, .3), bevel=.02)
            k.box('iron', (.36, .3, .12), (0, 2.42, .06), bevel=.02)
            for s in (-1, 1):
                k.rod('steel', .022, .42, (s * .07, 2.2, .2), sides=8)
                k.rod('brass', .034, .16, (s * .07, 2.34, .2), sides=8)
    # Platene rundt, med søm og luft.
    for s in (-1, 1):
        for y in (-1.05, 0, 1.05):
            k.plate('grey', .62, .92, (s * 2.6, y, .012), deep=.02, inset=.05, r=.014)
        with t.inside((s * 2.6, 0, .03)):
            t.vents(.4, .5, 6, (0, 0, .004))
        k.tube('red', [(s * 2.98, -2, .1), (s * 2.98, 0, .1), (s * 2.98, 2, .1)], .055, sides=9, steps=1)
        k.tube('rubber', [(s * 2.25, -2, .08), (s * 2.36, -1, .1), (s * 2.32, .2, .08), (s * 2.27, 1.1, .1), (s * 2.05, 2.1, .08)], .028, sides=7, steps=4)
    with t.inside((0, 1.98, .31)):
        k.box('black', (.86, .13, .03), bevel=.006)
        t.label('WAVE GOODBYE', .06, (0, 0, .017), CREAM)
    # Rekkverket foran glasset.
    k.tube('steel', [(-2.2, -.95, .75), (-1, -.95, .8), (1, -.95, .8), (2.2, -.95, .75)], .03, sides=9, steps=2)
    for s in (-1.6, -.55, .55, 1.6):
        k.rod('iron', .024, .72, (s, -1.3, .79), sides=8)
        k.box('dark', (.14, .03, .14), (s, -1.64, .79), bevel=.006)


def rib(k, x):
    """En spant fra gulvet og over i taket, bøyd innover øverst."""
    for y, h, z, a in ((1.1, 2.2, .14, 0), (2.62, .95, .27, .3), (3.35, .7, .6, .75)):
        k.box('dark', (.2, h, .26), (x, y, z), (a, 0, 0), bevel=.02)
        k.box('iron', (.26, h - .04, .05), (x, y, z + .13), (a, 0, 0), bevel=.01)
    for y in (.3, .75, 1.2, 1.65, 2.1):
        k.rod('steel', .02, .02, (x, y, .3), FRONT, sides=6, smooth=False)


def skotta(p):
    """Vegg, 1,5 m bred. Hvite plater, håndtak og rør nederst."""
    t = p.new('skott-a', .7)
    k = t.kit
    k.box('mid', (1.5, 3.7, .06), (0, 1.85, -.03), bevel=0)
    rib(k, -.75)
    with t.inside((0, 1.28, .03)):
        k.box('hvit', (1.16, .86, .08), bevel=.03, steps=2)
        k.box('grey', (.5, .5, .02), (-.24, 0, .045), bevel=.01)
        t.vents(.38, .4, 5, (-.24, 0, .056))
        k.tube('steel', [(.2, .26, .05), (.2, .24, .11), (.2, -.24, .11), (.2, -.26, .05)], .014, sides=7, steps=2)
        for x in (-.52, .52):
            for y in (-.37, .37):
                k.screw((x, y, .042), .014, spin=x * 9)
        t.label('CARGO', .06, (.38, .3, .042), DARK)
    with t.inside((0, 2.18, .08), (.18, 0, 0)):
        k.box('panel', (1.16, .72, .08), bevel=.03, steps=2)
        k.box('spalte', (.9, .05, .02), (0, -.2, .045), bevel=.004, glow=1.0)
        k.box('iron', (1.0, .03, .06), (0, -.155, .05), bevel=.005)
    k.box('dark', (1.3, .1, .2), (0, .72, .1), bevel=.012)
    for y, r, look in ((.14, .075, 'mid'), (.34, .05, 'brass'), (.48, .035, 'steel'), (.6, .03, 'red')):
        k.rod(look, r, 1.5, (0, y, .06 + r), ACROSS, sides=10)
        k.box('iron', (.05, r * 2.5, r * 2.5), (.25, y, .06 + r), bevel=.006)


def skottb(p):
    """Vegg med en åpen luke: ledninger, sikringer og små lys."""
    t = p.new('skott-b', .7)
    k = t.kit
    k.box('mid', (1.5, 3.7, .06), (0, 1.85, -.03), bevel=0)
    rib(k, -.75)
    k.box('hvit', (.36, 1.5, .1), (-.4, 1.55, .03), bevel=.03, steps=2)
    k.box('hvit', (.8, .4, .1), (.2, 2.12, .03), bevel=.03, steps=2)
    k.box('hvit', (.8, .3, .1), (.2, .95, .03), bevel=.03, steps=2)
    k.box('hole', (.8, .8, .02), (.2, 1.51, .005), bevel=0)
    for i in range(3):
        y = 1.26 + i * .24
        k.box('grey', (.36, .17, .06), (.36, y, .04), bevel=.008)
        for j in range(5):
            look = ('skjerm', 'rav', 'black', 'skjerm', 'varsel')[(i * 2 + j) % 5]
            k.box(look, (.03, .03, .012), (.24 + j * .06, y + .03, .073), bevel=.003, glow=0 if look == 'black' else 1.0)
            k.box('black', (.03, .05, .02), (.24 + j * .06, y - .035, .073), bevel=.004)
    for i, look in enumerate(('rubber', 'red', 'rubber', 'blue', 'orange', 'rubber')):
        x = -.14 + i * .045
        k.tube(look, [(x, 1.9, .02), (x + .03, 1.62, .06 + .012 * i), (x - .02, 1.4, .05), (x + .02, 1.12, .02)], .015, sides=6, steps=3)
    k.tube('rubber', [(.0, 1.84, .06), (.14, 1.3, .16), (.34, .98, .2), (.5, .7, .14)], .02, sides=7, steps=4)
    with t.inside((-.4, 1.55, .08)):
        t.label('4,771\nBEFORE\nYOU', .05, (0, .4, .002), DARK)
        k.box('black', (.2, .28, .03), (0, -.05, .01), bevel=.006)
        k.box('skjerm', (.15, .012, .004), (0, .03, .028), bevel=0, glow=.9)
        k.box('skjerm', (.1, .012, .004), (-.025, 0, .028), bevel=0, glow=.9)
        k.box('rav', (.15, .012, .004), (0, -.06, .028), bevel=0, glow=.9)
        k.knob((0, -.33, .004), .05)
    with t.inside((0, 2.62, .16), (.3, 0, 0)):
        k.box('panel', (1.16, .5, .08), bevel=.03, steps=2)
        t.vents(.8, .24, 4, (0, 0, .042))
    k.box('dark', (1.3, .1, .2), (0, .72, .1), bevel=.012)
    for y, r, look in ((.2, .13, 'grey'), (.46, .04, 'red'), (.58, .04, 'steel')):
        k.rod(look, r, 1.5, (0, y, .06 + r), ACROSS, sides=12)
        k.box('iron', (.05, r * 2.4, r * 2.4), (-.3, y, .06 + r), bevel=.006)


def dekk(p):
    """Dørken, 1,5 m langs z og 5,4 m på tvers. Rist i midten med lys under."""
    t = p.new('dekk', .55)
    k = t.kit
    k.box('hole', (1.7, .02, 1.5), (0, -.14, 0), bevel=0)
    for i in range(15):
        k.box('iron', (1.62, .05, .026), (0, -.025, -.7 + i * .1), bevel=0)
    for x in (-.4, 0, .4):
        k.box('iron', (.03, .06, 1.5), (x, -.03, 0), bevel=0)
    for s in (-1, 1):
        k.box('steel', (.07, .07, 1.5), (s * .84, -.03, 0), bevel=.01)
        k.box('spalte', (.03, .01, 1.36), (s * .93, -.002, 0), bevel=0, glow=.9)
        with t.inside((s * 1.82, 0, 0), (-PI / 2, 0, 0)):
            k.plate('mid', 1.68, 1.44, (0, 0, -.02), deep=.03, inset=.07, r=.02)
            for i in range(4):
                for j in range(4):
                    k.box('grey', (.16, .025, .006), (-.55 + i * .37, -.5 + j * .33, .003), (0, 0, .7 if (i + j) % 2 else -.7), bevel=0)


if __name__ == '__main__':
    p = Pieces('skiprom', 512, 256)
    for make in (port, skotta, skottb, dekk):
        make(p)
    p.finish(2048, bevel=.004, dirt=.3)
