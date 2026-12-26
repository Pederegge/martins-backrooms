"""Papegøya som følger med deg og sier beskjedene. Den er en annen enn papegøyene i tretoppene.

Kjøres med Python (pip install numpy scipy scikit-image fast-simplification):
    python3 verden/verktoy/papegoye.py
Lager modeller/papegoye-venn.glb med den som sitter og den som flyr. Den ser mot +z, og føttene står på y = -0,2 når den sitter.
Fargen i hjørnene er som på dyrene i hemmelig.py: stoff, lys, kroppsdel og hvor langt ut det er.
"""
import os
import numpy as np
import dypet
from dypet import HERE, save
from hemmelig import BODY, HEAD, LEFT, RIGHT, TAIL, Beast

CREST, JAW = 5, 6  # toppen den reiser når den blir redd, og underkjeven


# Stoffene: 0 kroppen, 1 vingene og halen, 2 buken og ansiktet, 3 nebb og klør, 4 øyet, 6 toppen og båndet på vingen
def bird(flying):
    b = Beast((-0.6, -0.42, -0.5), (0.6, 0.46, 0.36), 0.007)
    k = dict(soft=0.04)
    c = b.piece(0, BODY, 300)
    if flying: c.rod([(0, 0.0, 0.1), (0, -0.02, 0.0), (0, 0.0, -0.15)], [0.07, 0.092, 0.035], **k)
    else: c.rod([(0, 0.08, 0.02), (0, -0.03, 0.02), (0, -0.12, -0.03), (0, -0.16, -0.08)], [0.075, 0.098, 0.075, 0.035], **k)
    c = b.piece(2, BODY, 120)
    c.ball((0, -0.05, 0.035) if flying else (0, -0.045, 0.055), (0.07, 0.07, 0.09) if flying else (0.074, 0.095, 0.072), **k)
    t = b.piece(1, TAIL, 110, ((0, 0 if flying else -0.13, -0.1), 0.3))
    for s in (-1, 0, 1):
        if flying: t.rod([(s * 0.014, 0.0, -0.12), (s * 0.055, 0.0, -0.36 + 0.05 * abs(s))], [0.022, 0.026], flat=((0, 1, 0), 0.35), soft=0.01)
        else: t.rod([(s * 0.012, -0.14, -0.08), (s * 0.045, -0.3 + 0.04 * abs(s), -0.19)], [0.022, 0.025], flat=((0, 0.45, -0.9), 0.35), soft=0.01)
    # Stort, rundt hode og store øyne, så man ser hva den føler fra halvannen meter.
    y, z = (0.075, 0.18) if flying else (0.2, 0.045)
    h = b.piece(0, HEAD, 320)
    h.rod([(0, y - 0.07, z - 0.03), (0, y, z)], [0.066, 0.09], **k)
    h.ball((0, y + 0.012, z + 0.006), (0.098, 0.092, 0.09), **k)
    m = b.piece(2, HEAD, 130)
    for s in (-1, 1): m.ball((s * 0.045, y - 0.008, z + 0.042), (0.052, 0.06, 0.052), soft=0.02)
    w = b.piece(4, HEAD, 260)  # iris, pupil og blink males i skyggeleggeren, se EYE i folge.js
    for s in (-1, 1): w.ball((s * 0.047, y + 0.018, z + 0.062), (0.041, 0.046, 0.038), soft=0.0)
    n = b.piece(3, HEAD, 130)
    n.rod([(0, y - 0.002, z + 0.08), (0, y - 0.008, z + 0.125), (0, y - 0.042, z + 0.142)], [0.031, 0.026, 0.007], soft=0.012)
    j = b.piece(3, JAW, 60)
    j.rod([(0, y - 0.034, z + 0.072), (0, y - 0.044, z + 0.108)], [0.02, 0.011], soft=0.01)
    r = b.piece(6, CREST, 170, ((0, y + 0.075, z - 0.01), 0.15))
    for i, (tilt, long) in enumerate(((0.15, 0.125), (0.65, 0.115), (1.15, 0.09))):
        a = np.array((0, y + 0.082 - 0.012 * i, z + 0.012 - 0.03 * i))
        way = np.array((0, np.cos(tilt), -np.sin(tilt)))
        r.rod([a - way * 0.02, a + way * long * 0.6, a + way * long + (0, 0, 0.018)], [0.011, 0.021, 0.011], flat=((1, 0, 0), 0.45), soft=0.006)
    for s, part in ((-1, LEFT), (1, RIGHT)):
        if flying:
            root = ((s * 0.06, 0.01, 0.03), 0.42)
            a = b.piece(0, part, 60, root)
            a.rod([(s * 0.05, 0.01, 0.045), (s * 0.2, 0.015, 0.07), (s * 0.31, 0.015, 0.035)], [0.05, 0.04, 0.024], flat=((0, 1, 0), 0.35), soft=0.02)
            m = b.piece(6, part, 60, root)
            m.rod([(s * 0.06, 0.008, 0.0), (s * 0.2, 0.01, 0.02), (s * 0.31, 0.01, 0.0)], [0.05, 0.05, 0.032], flat=((0, 1, 0), 0.24), soft=0.02)
            o = b.piece(1, part, 190, root)
            for i in range(7):
                x = 0.08 + i * 0.045
                o.rod([(s * x, 0.006, 0.0), (s * (x + 0.02 + 0.014 * i), 0.004, -0.14 - 0.02 * np.sin(i * 0.6) + 0.014 * max(0, i - 3) ** 1.6)], [0.028, 0.022], flat=((0, 1, 0), 0.28), soft=0.006)
        else:
            root = ((s * 0.08, 0.07, 0.02), 0.3)
            a = b.piece(0, part, 70, root)
            a.ball((s * 0.088, 0.035, 0.01), (0.03, 0.075, 0.066), soft=0.02)
            m = b.piece(6, part, 60, root)
            m.ball((s * 0.095, -0.02, -0.012), (0.026, 0.06, 0.06), soft=0.02)
            o = b.piece(1, part, 110, root)
            for i in range(4): o.rod([(s * 0.095, -0.02, 0.0 - 0.02 * i), (s * (0.07 - 0.008 * i), -0.15 - 0.012 * i, -0.07 - 0.024 * i)], [0.027, 0.014], flat=((1, 0, 0), 0.5), soft=0.006)
    f = b.piece(3, BODY, 90)
    for s in (-1, 1):
        if flying: f.rod([(s * 0.035, -0.08, -0.03), (s * 0.036, -0.1, -0.09)], [0.015, 0.012], soft=0.01)
        else:
            f.rod([(s * 0.042, -0.13, 0.01), (s * 0.046, -0.188, 0.025)], [0.018, 0.014], soft=0.01)
            for x in (-0.018, 0, 0.018): f.rod([(s * 0.046, -0.19, 0.02), (s * 0.046 + x, -0.193, 0.064)], [0.013, 0.008], soft=0.006)
    return b.build()


if __name__ == '__main__':
    parts = {}
    for i, name in enumerate(('sitter', 'flyr')):
        dypet.rng = np.random.default_rng(80 + i)
        parts[name] = bird(name == 'flyr')
    save(os.path.join(HERE, '../modeller/papegoye-venn.glb'), parts)
