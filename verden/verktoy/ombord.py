"""Lager det som står og henger om bord på romskipet, og litt av det i lobbyen: taket med rør og bjelker, vinduer, konsoller, skap og kasser.
python3 ombord.py <mappa verden> [--rask]"""
import math
import random
import sys

import bpy  # må lastes før bmesh i metall.py

from metall import PAINT
from teknikk import CREAM, FRONT, GREY, WARN, Pieces

PI = math.pi
PAINT.update({
    'skjerm': ('#2f8f6a', 0, .3, 0), 'rav': ('#e0a24a', 0, .4, 0), 'varsel': ('#b8402a', 0, .4, 0), 'kald': ('#cfe6ea', 0, .4, 0),
    'hvit': ('#b9beb9', 0, .45, 1), 'boks': ('#4d5450', 0, .6, 1), 'boks2': ('#6a4a2c', 0, .6, 1), 'flaske': ('#7b8a86', 0, .4, 1),
})
rnd = random.Random(4)
ALONG = (PI / 2, 0, 0)     # langs z
ACROSS = (0, 0, PI / 2)    # langs x


# --- Taket. y er null der bjelkene henger, og hvert stykke er to meter langt begge veier, så de passer sammen ---

def girder(k):
    """En gitterbjelke på tvers."""
    for y in (0, .34):
        k.box('dark', (2.0, .035, .16), (0, y, 0), bevel=.004)
        k.box('iron', (2.0, .05, .02), (0, y + (.03 if not y else -.03), 0), bevel=0)
    for i in range(4):
        k.box('dark', (.03, .4, .03), (-.75 + i * .5, .17, 0), (0, 0, .62 if i % 2 else -.62), bevel=0)


def pipe(k, look, x, y, r, sides=10, clamps=True):
    k.rod(look, r, 2.0, (x, y, 0), ALONG, sides=sides)
    if clamps:
        k.rod('iron', r * 1.22, .05, (x, y, .5), ALONG, sides=sides)
        k.rod('steel', r * 1.35, .03, (x, y, -.62), ALONG, sides=sides)
        k.rod('steel', r * 1.35, .03, (x, y, -.58), ALONG, sides=sides)


def taka(p):
    t = p.new('tak-a', .5)
    k = t.kit
    girder(k)
    # Luftkanalen, med skjøter og en rist på undersiden.
    k.box('mid', (.62, .4, 1.94), (-.45, .28, 0), bevel=.012)
    for z in (-.985, 0, .985):
        k.box('grey', (.68, .46, .03), (-.45, .28, z), bevel=.004)
    with t.inside((-.45, .078, .5), (PI / 2, 0, 0)):
        k.box('black', (.42, .52, .02), bevel=.004)
        t.vents(.36, .44, 6, (0, 0, .012))
    pipe(k, 'steel', .2, .22, .07)
    pipe(k, 'brass', .36, .2, .035, 8)
    pipe(k, 'red', .62, .26, .1, 12)
    k.box('grey', (.16, .16, .2), (.2, .2, .1), bevel=.012)
    k.rod('varsel', .07, .02, (.2, .09, .1), sides=12)
    t.label('AIR 4', .06, (-.45, .28, .975), GREY)


def takb(p):
    t = p.new('tak-b', .5)
    k = t.kit
    girder(k)
    # En kabelbro med løse kabler i.
    for s in (-1, 1):
        k.box('mid', (.02, .09, 2.0), (.42 + s * .2, .12, 0), bevel=0)
    for i in range(6):
        k.box('mid', (.4, .015, .05), (.42, .085, -.83 + i * .333), bevel=0)
    for i, x in enumerate((.29, .36, .43, .5, .56)):
        r = (.024, .018, .028, .02, .022)[i]
        k.tube(('rubber', 'blue', 'rubber', 'orange', 'rubber')[i], [(x, .12 + r, -1), (x + .02 * (-1) ** i, .11 + r, -.4), (x - .015, .125 + r, .3), (x, .12 + r, 1)], r, sides=5, steps=2)
    pipe(k, 'grey', -.12, .2, .055)
    pipe(k, 'mid', -.62, .24, .13, 12)
    pipe(k, 'steel', -.36, .16, .03, 7)
    # En kabel som har løsnet og henger ned i en bue.
    k.tube('rubber', [(.33, .1, -.7), (.2, -.12, -.35), (.12, -.2, .05), (.22, -.1, .45), (.4, .1, .75)], .016, sides=5, steps=3)


# --- På veggene. z er ut fra veggen ---

def vindu(p):
    t = p.new('vindu', .8)
    k = t.kit
    w, h, y = 1.5, 1.3, 1.5
    # Ei tung ramme med skrå hjørner, i to trinn.
    for s in (-1, 1):
        k.box('panel', (.16, h - .3, .16), (s * (w / 2 + .05), y, .08), bevel=.012, steps=2)
        k.box('panel', (w - .3, .16, .16), (0, y + s * (h / 2 + .05), .08), bevel=.012, steps=2)
        k.box('hvit', (.05, h - .34, .05), (s * (w / 2 - .035), y, .14), bevel=.006)
        k.box('hvit', (w - .34, .05, .05), (0, y + s * (h / 2 - .035), .14), bevel=.006)
        for d in (-1, 1):
            k.box('panel', (.16, .36, .16), (s * (w / 2 - .07), y + d * (h / 2 - .07), .08), (0, 0, s * d * PI / 4), bevel=.012, steps=2)
            k.box('hvit', (.05, .3, .05), (s * (w / 2 - .13), y + d * (h / 2 - .13), .14), (0, 0, s * d * PI / 4), bevel=.006)
        for i in range(6):
            k.rod('steel', .016, .02, (s * (w / 2 + .055), y - .45 + i * .18, .165), FRONT, sides=6, smooth=False)
            k.rod('steel', .016, .02, (-.5 + i * .2, y + s * (h / 2 + .055), .165), FRONT, sides=6, smooth=False)
    # Hylla under, med en rad brytere og to lamper.
    k.box('mid', (w - .2, .06, .22), (0, y - h / 2 - .16, .11), bevel=.01)
    k.box('panel', (w - .3, .16, .08), (0, y - h / 2 - .27, .05), bevel=.01)
    for i in range(5):
        t.kit.toggle((-.3 + i * .15, y - h / 2 - .27, .09), i % 2, size=2.2)
    for s in (-1, 1):
        k.rod('rav' if s < 0 else 'kald', .018, .02, (s * .5, y - h / 2 - .27, .095), FRONT, sides=10, glow=1.0)
    t.label('DO NOT TOUCH THE GLASS', .035, (0, y + h / 2 + .055, .162), GREY)


def vifte(p):
    t = p.new('vifte', .7)
    k = t.kit
    y = 2.05
    with t.inside((0, y, 0), (PI / 2, 0, 0)):
        k.lathe('panel', [(.62, 0), (.62, .16), (.56, .2), (.5, .2), (.47, .16), (.47, .03)], sides=28)
        k.lathe('hole', [(.47, .03), (0, .03)], sides=28)
    for i in range(8):
        a = i * PI / 4 + .2
        k.rod('steel', .02, .03, (math.cos(a) * .575, y + math.sin(a) * .575, .2), FRONT, sides=6, smooth=False)
    for i in range(3):     # stag foran bladene
        a = i * PI * 2 / 3 + .5
        with t.inside((0, y, .19), (0, 0, a)):
            k.box('mid', (.045, .5, .02), (0, .25, 0), bevel=.005)
    k.rod('dark', .1, .06, (0, y, .2), FRONT, sides=16)
    t.stripes(.5, .05, (0, y - .72, .012))
    k.box('grey', (.56, .09, .02), (0, y - .72, 0), bevel=.004)
    # Bladene snurrer rundt sitt eget midtpunkt.
    t = p.new('blad', .6)
    k = t.kit
    for i in range(5):
        with t.inside((0, 0, 0), (0, 0, i * PI * 2 / 5)):
            k.box('dark', (.2, .36, .012), (0, .26, 0), (0, .5, 0), bevel=.003)
    k.rod('iron', .09, .06, (0, 0, 0), FRONT, sides=14)


def konsoll(p):
    t = p.new('konsoll', 1.0)
    k = t.kit
    k.box('panel', (1.5, .1, .5), (0, .05, .3), bevel=.012)
    for s in (-1, 1):
        k.box('hvit', (.5, .62, .46), (s * .46, .4, .27), bevel=.016, steps=2)
        with t.inside((s * .46, .4, .502)):
            k.plate('grey', .4, .5, deep=.012, inset=.03, r=.01)
            t.vents(.26, .16, 5, (0, -.1, .008))
            t.label(('POWER', 'WATER')[s > 0], .03, (0, .16, .008), GREY)
    k.box('dark', (.4, .5, .3), (0, .36, .18), bevel=.01)
    for i in range(4):     # ledninger mellom føttene
        k.tube('rubber', [(-.14 + i * .09, .62, .34), (-.16 + i * .1, .4, .4 + .02 * i), (-.1 + i * .07, .12, .36)], .014, sides=6, steps=3)
    # Den skrå plata.
    with t.inside((0, .8, .32), (-.95, 0, 0)):
        k.box('panel', (1.54, .52, .09), bevel=.02, steps=2)
        for s in (-1, 1):
            k.box('black', (.5, .32, .02), (s * .46, .04, .05), bevel=.008)
            k.box('glass', (.46, .28, .008), (s * .46, .04, .062), bevel=.002)
            for i in range(5):
                w = .1 + .28 * rnd.random()
                k.box('skjerm' if s < 0 else 'rav', (w, .014, .002), (s * .46 - .2 + w / 2, .14 - i * .045, .067), bevel=0, glow=.8)
        k.plate('grey', .36, .4, (0, 0, .05), inset=.025, r=.008)
        for i in range(4):
            for j in range(3):
                look = rnd.choice(('rav', 'kald', 'varsel', 'black', 'black', 'black'))
                k.box(look, (.05, .035, .018), (-.11 + i * .073, .1 - j * .055, .062), bevel=.004, glow=0 if look == 'black' else .9)
        for i in range(3):
            k.knob((-.1 + i * .1, -.11, .056), .024, rnd.uniform(-2, 2))
        for s in (-1, 1):
            for i in range(6):
                k.toggle((s * .46 - .19 + i * .076, -.18, .046), rnd.random() > .4, size=1.7)
    # To skjermer på armer over.
    for s in (-1, 1):
        k.tube('iron', [(s * .3, .9, .12), (s * .3, 1.15, .1), (s * .38, 1.32, .14)], .022, sides=7, steps=2)
        with t.inside((s * .4, 1.42, .2), (-.08, -s * .28, 0)):
            k.box('black', (.66, .44, .06), bevel=.014, steps=2)
            k.box('glass', (.6, .37, .01), (0, .01, .03), bevel=.003)
            for i in range(12):
                hi = .03 + .2 * rnd.random() ** 1.5
                k.box('skjerm', (.026, hi, .002), (-.24 + i * .043, -.13 + hi / 2, .036), bevel=0, glow=.8)
            k.box('skjerm', (.5, .004, .002), (0, .15, .036), bevel=0, glow=.8)


def skap(p):
    t = p.new('skap', .9)
    k = t.kit
    k.box('panel', (.74, 2.1, .5), (0, 1.05, .27), bevel=.012, steps=2)
    k.box('black', (.6, 1.9, .02), (0, 1.07, .515), bevel=.004)
    y = .2
    n = 0
    while y < 1.92:
        h = (.16, .1, .23, .1, .3)[n % 5]
        with t.inside((0, y + h / 2, .53)):
            k.box('mid' if n % 2 else 'grey', (.57, h - .012, .02), bevel=.004)
            for s in (-1, 1):
                k.screw((s * .265, 0, .011), .008, spin=n)
                k.tube('steel', [(s * .22, -h * .22, .012), (s * .22, -h * .2, .04), (s * .22, h * .2, .04), (s * .22, h * .22, .012)], .006, sides=5, steps=1)
            if n % 5 in (1, 3):
                for i in range(10):
                    look = rnd.choice(('skjerm', 'skjerm', 'rav', 'varsel', 'black', 'black'))
                    k.box(look, (.018, .012, .006), (-.16 + i * .035, 0, .013), bevel=0, glow=0 if look == 'black' else 1.0)
            else:
                t.vents(.3, h * .55, 3 if h < .2 else 5, (0, 0, .012))
        y += h
        n += 1
    for i in range(5):     # kablene går opp i taket
        k.tube(('rubber', 'rubber', 'blue', 'rubber', 'orange')[i], [(-.2 + i * .1, 2.08, .25), (-.22 + i * .11, 2.5, .22 - .02 * i), (-.12 + i * .07, 3.1, .2), (-.1 + i * .06, 3.75, .3)], .018, sides=6, steps=3)
    k.box('iron', (.66, .06, .4), (0, 2.12, .27), bevel=.008)


def kasser(p):
    t = p.new('kasser', .7)
    k = t.kit

    def crate(at, size, look, turn, words):
        w, h, d = size
        with t.inside((at[0], at[1] + h / 2, at[2]), (0, turn, 0)):
            k.box(look, (w - .05, h - .05, d - .05), bevel=.006)
            for sx in (-1, 1):
                for sz in (-1, 1):
                    k.box('dark', (.07, h, .07), (sx * (w / 2 - .035), 0, sz * (d / 2 - .035)), bevel=.012)
                for sy in (-1, 1):
                    k.box('dark', (w - .12, .05, .05), (0, sy * (h / 2 - .025), sx * (d / 2 - .025)), bevel=.006)
                    k.box('dark', (.05, .05, d - .12), (sx * (w / 2 - .025), sy * (h / 2 - .025), 0), bevel=.006)
                k.box('steel', (.09, .12, .03), (sx * w * .22, h * .22, d / 2 - .005), bevel=.008)
            t.label(words, h * .13, (0, -h * .12, d / 2 - .02), CREAM)
            t.stripes(w * .5, .04, (0, -h * .32, d / 2 - .02))
    crate((-.3, 0, .36), (.62, .56, .58), 'boks', .06, 'LIVE\nCARGO')
    crate((.36, 0, .34), (.56, .46, .54), 'boks2', -.12, 'BANANAS')
    crate((-.22, .56, .33), (.5, .42, .48), 'hvit', -.22, 'PARTS 07')
    k.box('iron', (.3, .2, .3), (.4, .56, .3), (0, .5, 0), bevel=.02)
    k.tube('steel', [(.3, .66, .3), (.33, .74, .3), (.47, .74, .3), (.5, .66, .3)], .01, sides=6, steps=2)


def seng(p):
    t = p.new('seng', .9)
    k = t.kit
    k.box('dark', (.9, .06, .5), (0, .03, .42), bevel=.012)
    k.rod('steel', .09, .5, (0, .3, .42), sides=16)
    k.rod('iron', .14, .2, (0, .2, .42), sides=16)
    k.box('mid', (1.5, .08, .5), (0, .58, .42), bevel=.012)
    for i, (x, w, a) in enumerate(((-.68, .5, .22), (-.08, .66, 0), (.6, .66, 0))):
        k.box('leather', (w, .08, .56), (x, .68 + (.05 if a else 0), .42), (0, 0, -a), bevel=.025, steps=3)
    for x in (-.2, .3, .78):     # remmene
        k.box('boks2', (.07, .012, .6), (x, .73, .42), bevel=.003)
        k.box('steel', (.09, .02, .05), (x, .735, .62), bevel=.004)
        for s in (-1, 1):
            k.box('boks2', (.07, .14, .01), (x, .665, .42 + s * .3), bevel=0)
    for s in (-1, 1):
        k.tube('steel', [(-.9, .6, .42 + s * .31), (-.4, .62, .42 + s * .33), (.6, .62, .42 + s * .33), (.95, .6, .42 + s * .31)], .012, sides=6, steps=2)
    # Brettet med instrumenter.
    k.rod('steel', .015, .9, (-1.0, .5, .2), sides=8)
    k.box('steel', (.34, .015, .3), (-.98, .95, .3), bevel=.003)
    for i in range(5):
        k.rod('steel', .005, .16 + .02 * i, (-1.09 + i * .05, .965, .3), ALONG, sides=5)
    k.box('kald', (.05, .03, .05), (-.86, .975, .22), bevel=.006, glow=.6)
    t.label('SUBJECT 4,772', .03, (.1, .58, .672), CREAM)


def arm(p):
    """Henger fra taket. y er null der den er festet, og hele armen svinger rundt festet."""
    t = p.new('arm', .9)
    k = t.kit
    k.lathe('dark', [(.24, .1), (.24, 0), (.2, -.04), (.12, -.08), (.12, -.3), (0, -.3)], sides=20)
    k.rod('hvit', .075, .8, (0, -.6, 0), sides=14)
    k.rod('panel', .12, .2, (0, -1.0, 0), ACROSS, sides=16)
    with t.inside((0, -1.0, 0), (.8, 0, 0)):
        k.box('hvit', (.12, .62, .1), (0, -.36, 0), bevel=.02, steps=2)
        k.rod('steel', .02, .6, (.08, -.34, .03), sides=8)
        k.tube('rubber', [(-.08, .02, .04), (-.13, -.2, .08), (-.11, -.5, .06), (-.05, -.68, .02)], .014, sides=6, steps=3)
        k.rod('panel', .09, .18, (0, -.7, 0), ACROSS, sides=16)
        with t.inside((0, -.7, 0), (-1.5, 0, 0)):
            k.box('mid', (.09, .4, .08), (0, -.22, 0), bevel=.014, steps=2)
            k.rod('dark', .07, .1, (0, -.45, 0), sides=14)
            k.rod('kald', .045, .012, (0, -.503, 0), sides=14, glow=1.0)
            for i in range(3):     # klypa
                with t.inside((0, -.48, 0), (0, i * PI * 2 / 3, 0)):
                    k.box('steel', (.02, .16, .012), (0, -.06, .07), (.3, 0, 0), bevel=.003)
                    k.box('steel', (.016, .12, .01), (0, -.18, .075), (-.35, 0, 0), bevel=.003)


def flasker(p):
    t = p.new('flasker', .7)
    k = t.kit
    k.box('dark', (.98, .05, .42), (0, .025, .26), bevel=.008)
    for i, look in enumerate(('flaske', 'boks', 'flaske')):
        x = -.31 + i * .31
        k.lathe(look, [(.13, .05), (.135, .08), (.135, 1.16), (.12, 1.24), (.07, 1.31), (.05, 1.33), (.05, 1.38)], (x, 0, .26), sides=16)
        k.rod('brass', .028, .1, (x, 1.42, .26), sides=8)
        k.rod('varsel', .05, .02, (x, 1.48, .26), sides=10)
        k.rod('steel', .1375, .05, (x, .95, .26), sides=16)
        t.label(('O2', 'N2', 'O2')[i], .09, (x, .72, .3965), CREAM)
    for y in (.45, 1.05):
        k.box('mid', (.98, .05, .03), (0, y, .42), bevel=.005)
    for s in (-1, 1):
        k.box('mid', (.04, 1.2, .04), (s * .47, .62, .1), bevel=.005)
        for y in (.45, 1.05):
            k.box('mid', (.03, .05, .32), (s * .47, y, .26), bevel=.004)
    k.tube('rubber', [(-.31, 1.42, .3), (-.2, 1.2, .46), (0, 1.12, .48), (.2, 1.3, .44), (.31, 1.42, .3)], .013, sides=6, steps=3)


def rist(p):
    """En rist i gulvet med lys under."""
    t = p.new('rist', .6)
    k = t.kit
    for s in (-1, 1):
        k.box('mid', (1.2, .022, .05), (0, .011, .34 + s * .26), bevel=.004)
        k.box('mid', (.05, .022, .57), (s * .575, .011, .34), bevel=.004)
    k.box('kald', (1.1, .002, .47), (0, .004, .34), bevel=0, glow=.35)
    for i in range(16):
        k.box('iron', (.022, .016, .48), (-.51 + i * .068, .014, .34), bevel=0)


if __name__ == '__main__':
    p = Pieces('ombord', 1024, 512)
    for make in (taka, takb, vindu, vifte, konsoll, skap, kasser, seng, arm, flasker, rist):
        make(p)
    p.finish(2048, bevel=.004, dirt=.3)
