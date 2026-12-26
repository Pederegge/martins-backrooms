"""Bygger jaktbuen: svart, tung hjulbue med kamuflasje i rust og jord, tape rundt grepet og et lite kogger på siden. Og pila med sprengspiss.

Hånden er i origo, pila går langs Y, og buen står langs Z. Lemmene og hjulene er egne deler som spillet bøyer og ruller.
Bruker de samme byggeklossene og den samme slitasjen som blasteren.
Kjør: python lag_bue.py <bue.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lag_blaster as v

PARTS = ['Bue', 'LemO', 'LemU', 'HjulO', 'HjulU', 'Pil']
v.PARTS[:] = PARTS
v.made.clear()
v.made.update({name: [] for name in PARTS})
keep, side, box, ring, rod, pipe = v.keep, v.side, v.box, v.ring, v.rod, v.pipe
BLACK, STEEL, RUBBER, BRONZE = v.BLACK, v.STEEL, v.RUBBER, v.BRONZE
OLIVE, EARTH, TAPE, RED = (0.075, 0.085, 0.045), (0.13, 0.085, 0.045), (0.19, 0.165, 0.12), (0.40, 0.035, 0.02)
ROOT = (0.052, 0.205)    # der lemmen er festet: fram og opp
TIP = (-0.085, 0.520)    # og hjulet ytterst
WHEEL = 0.036


def riser():
    """Midtstykket: ett kraftig, utfrest stykke med grepet i midten."""
    for m in (1, -1):
        outer = [(0.030, 0.050), (0.052, 0.085), (0.066, 0.140), (0.074, 0.205), (0.060, 0.245)]
        inner = [(0.018, 0.232), (0.026, 0.170), (0.020, 0.115), (-0.004, 0.078), (-0.022, 0.050)]
        points = [(y, m * z) for y, z in outer + inner]
        keep(side(points, 0.030), OLIVE if m > 0 else EARTH, 'Bue', bevel=0.004)
        # Utfresingene.
        for y, z, h in ((0.036, 0.128, 0.034), (0.046, 0.182, 0.036)):
            keep(box((0, y, m * z), (0.0325, 0.017, h), (m * -0.22, 0, 0)), BLACK, 'Bue', bevel=0.003)
        # Lommen lemmen sitter i, med to grove bolter.
        keep(side([(0.030, m * 0.196), (0.080, m * 0.190), (0.084, m * 0.250), (0.034, m * 0.262)], 0.052), BLACK, 'Bue', bevel=0.004)
        keep(rod(0.011, 0.078, 0.092, 6, (0, 0, m * 0.222)), STEEL, 'Bue', bevel=0.0015)
        for x in (-1, 1):
            keep(rod(0.0055, 0, 0.004, 6, (x * 0.026 - (0.004 if x < 0 else 0), 0.052, m * 0.232), 'X'), STEEL, 'Bue', bevel=0.0008)
    # Grepet, surret med tape.
    keep(side([(0.026, -0.060), (0.034, -0.030), (0.026, 0.0), (0.032, 0.030), (0.028, 0.060), (-0.020, 0.060), (-0.030, 0.030), (-0.026, 0.0), (-0.030, -0.035), (-0.018, -0.060)], 0.036), RUBBER, 'Bue', bevel=0.007, segments=3)
    for i in range(7):
        z = -0.048 + i * 0.016
        keep(box((0, 0.002, z), (0.0395, 0.062, 0.0125), (0.16, 0, 0)), TAPE if i not in (2, 5) else EARTH, 'Bue', bevel=0.004)
    # Pilhylla og siktet med tre små pinner.
    keep(box((-0.010, 0.030, 0.0635), (0.022, 0.030, 0.005)), STEEL, 'Bue', bevel=0.0015)
    keep(box((0.028, 0.058, 0.118), (0.030, 0.012, 0.010)), BLACK, 'Bue', bevel=0.002)
    keep(ring([(0.022, 0), (0.027, 0), (0.027, 0.008), (0.022, 0.008)], 20, (0.055, 0.060, 0.118)), BLACK, 'Bue', bevel=0.001)
    for i in range(3):
        keep(box((0.046, 0.064, 0.110 + i * 0.008), (0.018, 0.0018, 0.0018)), RED, 'Bue', bevel=0)
    # Stabilisatoren foran.
    keep(rod(0.0075, 0.066, 0.150, 12, (0, 0, -0.105)), BLACK, 'Bue', bevel=0.0012)
    keep(rod(0.0130, 0.146, 0.182, 14, (0, 0, -0.105)), RUBBER, 'Bue', bevel=0.003)
    # Koggeret: to bøyler på høyre side av buen.
    for z in (0.150, -0.150):
        keep(box((0.043, 0.050, z), (0.060, 0.012, 0.012)), BLACK, 'Bue', bevel=0.002)
        keep(box((0.074, 0.038, z), (0.012, 0.086, 0.016)), RUBBER, 'Bue', bevel=0.004)
    # Litt surring og et rødt tøystykke som er knyttet på.
    for i in range(4):
        keep(box((0, 0.045 - i * 0.002, -0.080 - i * 0.007), (0.0345, 0.040, 0.0055), (0.3, 0, 0)), RED, 'Bue', bevel=0.002)


def limb(m, name, wheel):
    """Lemmen er to flate blad som bøyer seg bakover, og hjulet sitter mellom dem."""
    a, b = Vector((*ROOT,)), Vector((*TIP,))
    line = [a + (b - a) * t + Vector((0.030, 0.012)) * sin(pi * t) for t in np.linspace(0, 1, 9)]
    way = [(line[min(i + 1, 8)] - line[max(i - 1, 0)]).normalized() for i in range(9)]
    for x in (-1, 1):
        thick = [0.0075 - 0.0030 * abs(i / 8 - 0.1) for i in range(9)]
        front = [(p.x + w.y * k, m * (p.y - w.x * k)) for p, w, k in zip(line, way, thick)]
        back = [(p.x - w.y * k, m * (p.y + w.x * k)) for p, w, k in zip(line, way, thick)]
        keep(side(front + back[::-1], 0.016, x * 0.0165), OLIVE if x > 0 else EARTH, name, bevel=0.002)
        for i in (2, 5):  # kamuflasjestripene er surret tape
            p, w = line[i], way[i]
            o = box((0, 0, 0), (0.0185, 0.018, 0.017))
            o.data.transform(Matrix.Translation((x * 0.0165, p.x, m * p.y)) @ Matrix.Rotation(m * np.arctan2(w.y, w.x), 4, 'X'))
            keep(o, BLACK if i == 2 else TAPE, name, bevel=0.0015)
        keep(box((x * 0.0165, TIP[0], m * TIP[1]), (0.018, 0.022, 0.026)), BLACK, name, bevel=0.003)
    keep(rod(0.0050, -0.031, 0.031, 10, (0, TIP[0], m * TIP[1]), 'X'), STEEL, name, bevel=0.001)
    # Hjulet er litt skjevt, som på en ekte hjulbue.
    at = (-0.005, TIP[0], m * TIP[1])
    keep(ring([(WHEEL - 0.009, 0), (WHEEL, 0), (WHEEL - 0.003, 0.005), (WHEEL, 0.010), (WHEEL - 0.009, 0.010)], 28, at, 'X'), STEEL, wheel, bevel=0.0008)
    keep(rod(0.011, -0.001, 0.011, 16, at, 'X'), BRONZE, wheel, bevel=0.0012)
    for i in range(3):
        o = box((0, 0, 0), (0.0065, 0.007, WHEEL * 1.7))
        o.data.transform(Matrix.Translation((0, TIP[0], m * TIP[1])) @ Matrix.Rotation(i * pi / 3, 4, 'X'))
        keep(o, BLACK, wheel, bevel=0.001)


def arrow():
    """Pila ligger langs Y med nokken i origo. Hodet er en sprengladning med en spiss foran.

    Den bygges en halv meter til siden, så buen ikke kaster skygge på den. Spillet flytter den tilbake.
    """
    before = set(bpy.data.objects)
    keep(rod(0.0042, 0.0, 0.640, 10), BLACK, 'Pil', bevel=0)
    keep(rod(0.0062, -0.006, 0.016, 10), RED, 'Pil', bevel=0.001)
    for i in range(3):
        fin = side([(0.026, 0.004), (0.034, 0.021), (0.088, 0.019), (0.108, 0.004)], 0.0016)
        fin.data.transform(Matrix.Rotation(i * 2 * pi / 3, 4, 'Y'))
        keep(fin, RED if i == 0 else TAPE, 'Pil', bevel=0)
    keep(ring([(0.0001, 0.560), (0.0085, 0.560), (0.0125, 0.572), (0.0125, 0.588), (0.0095, 0.590), (0.0095, 0.640), (0.0125, 0.642), (0.0125, 0.656), (0.0060, 0.668), (0.0001, 0.668)], 12, closed=False), STEEL, 'Pil', bevel=0)
    keep(ring([(0.0082, 0.590), (0.0112, 0.592), (0.0112, 0.638), (0.0082, 0.640)], 12), None, 'Pil', bevel=0)
    for i in range(4):
        blade = side([(0.652, 0.004), (0.664, 0.017), (0.730, 0.0)], 0.0018)
        blade.data.transform(Matrix.Rotation(i * pi / 2, 4, 'Y'))
        keep(blade, STEEL, 'Pil', bevel=0)
    for o in set(bpy.data.objects) - before:
        o.data.transform(Matrix.Translation((0.5, 0, 0)))


v.body = riser
v.barrel = lambda: (limb(1, 'LemO', 'HjulO'), limb(-1, 'LemU', 'HjulU'))
v.small = arrow

if __name__ == '__main__':
    v.main()
