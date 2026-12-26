"""Lager lydene til ruinbyen, stormen og øya. Alt er regnet ut her, så vi eier lydene selv.

Trenger numpy og ffmpeg. Kjør: python ruinlyder.py ../lyd [navn ...]
"""
import subprocess
import sys

import numpy as np

import lyder
from lyder import PAD, RATE, add, band, noise, room, slow, times

OUT = sys.argv[1]
rng = np.random.default_rng(31)
MADE = {}


def sound(loop=False, level=0.85, kbps=80):
    def keep(make):
        MADE[make.__name__.replace('_', '-')] = (make, loop, level, kbps)
        return make
    return keep


def hit(seconds, fall):
    """Et kort slag som dør ut."""
    t = times(seconds)
    return t, np.exp(-t * fall)


def boom(seconds, start, end, fall, drop=9):
    """En dyp tone som synker, slik det høres når noe veldig tungt lander."""
    t = times(seconds)
    freq = end + (start - end) * np.exp(-t * drop)
    return np.sin(2 * np.pi * np.cumsum(freq) / RATE) * np.exp(-t * fall) * np.minimum(1, t * 400)


def crumbs(n, count, first, last, low=900, high=6000):
    """Småstein og biter som faller."""
    out = np.zeros(n)
    for _ in range(count):
        at = first + (last - first) * rng.random() ** 1.7
        t, env = hit(0.05 + 0.08 * rng.random(), 60 + 60 * rng.random())
        piece = band(noise(len(t)), low * (0.6 + rng.random()), high * (0.5 + 0.6 * rng.random())) * env
        end = min(n, int(at * RATE) + len(piece))
        out[int(at * RATE):end] += piece[: end - int(at * RATE)] * (0.2 + rng.random())
    return out


def throat(seconds, freq, bend, rough, formants, wobble=6.0):
    """En stor strupe: mange toner i en grov stemme, formet av et svelg."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    x = t / seconds
    f = freq * bend(x) * (1 + 0.03 * np.sin(2 * np.pi * wobble * t) + rough * band(noise(n), 0.5, 40) * 6)
    phase = np.cumsum(f) / RATE
    voice = 2 * (phase % 1) - 1 + 0.6 * np.sign(np.sin(np.pi * phase)) + 0.5 * band(noise(n), 60, 2500)
    out = sum(g * band(voice, c / w, c * w, 0.12) for c, w, g in formants)
    return out * np.sin(np.pi * np.minimum(1, x * 1.0) ** 0.6) ** 0.8


@sound(level=0.92)
def titansteg():
    s = 2.4
    n = int(s * RATE)
    out = 1.0 * boom(s, 85, 27, 3.2) + 0.5 * boom(s, 160, 48, 7)
    out += 0.7 * band(noise(n), 30, 260) * np.exp(-times(s) * 5) + 0.35 * crumbs(n, 26, 0.08, 1.5)
    return room(out, 2.2, 0.35, 900)


@sound(level=0.97)
def titantramp():
    s = 3.2
    n = int(s * RATE)
    t = times(s)
    out = 1.4 * boom(s, 120, 24, 2.1) + 0.9 * boom(s, 240, 55, 6)
    out += 1.3 * band(noise(n), 40, 2600) * np.exp(-t * 14) + 0.8 * band(noise(n), 30, 300) * np.exp(-t * 3)
    out += 0.7 * crumbs(n, 80, 0.05, 2.4)
    return room(out, 2.8, 0.35, 1300)


@sound(level=0.92)
def titanbrol():
    out = throat(3.8, 46, lambda x: 0.8 + 0.6 * np.sin(np.pi * x) ** 0.7, 0.05, [(130, 1.5, 1.0), (330, 1.4, 0.8), (780, 1.35, 0.45), (1700, 1.4, 0.16)], 5)
    return room(out, 3.2, 0.5, 1800)


@sound(level=0.7)
def titanloft():
    s = 1.9
    t = times(s)
    x = t / s
    air_ = band(noise(len(t)), 60, 420) * np.sin(np.pi * x) ** 1.4
    creak = np.sin(2 * np.pi * np.cumsum(58 + 22 * x + 3 * np.sin(2 * np.pi * 7 * t)) / RATE) * np.sin(np.pi * x) * 0.4
    return room(air_ + creak + 0.25 * crumbs(len(t), 14, 0, 1.4), 1.6, 0.3, 1200)


@sound(level=0.5)
def kast():
    t = times(0.32)
    return band(noise(len(t)), 500, 2600) * np.sin(np.pi * t / 0.32) ** 2


@sound(level=0.8)
def steinklakk():
    s = 0.6
    n = int(s * RATE)
    t = times(s)
    out = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * g for f, d, g in [(1450, 70, 0.7), (2380, 95, 0.5), (620, 45, 0.6)])
    return out + 0.9 * band(noise(n), 700, 7000) * np.exp(-t * 90) + 0.3 * crumbs(n, 8, 0.04, 0.4)


@sound(level=0.9)
def rorslag():
    # Et jernrør mot noe mykt og hardt på en gang: dunk først, og så klang i røret.
    t = times(0.9)
    ring = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * g for f, d, g in [(742, 9, 0.35), (1986, 13, 0.3), (3790, 20, 0.16)])
    thump = np.sin(2 * np.pi * np.cumsum(55 + 110 * np.exp(-t * 40)) / RATE) * np.exp(-t * 17)
    return 1.3 * thump + ring + 0.9 * band(noise(len(t)), 250, 3500) * np.exp(-t * 55)


@sound(level=0.95)
def bazooka():
    # Et hult dunk idet den går av, og så freser raketten av gårde.
    t = times(1.5)
    thump = np.sin(2 * np.pi * np.cumsum(60 + 160 * np.exp(-t * 22)) / RATE) * np.exp(-t * 11)
    hiss = band(noise(len(t)), 500, 6500) * np.minimum(1, t * 14) * np.exp(-t * 3.2)
    return room(1.4 * thump + 0.9 * band(noise(len(t)), 120, 2400) * np.exp(-t * 20) + 0.55 * hiss, 1.2, 0.2)


@sound(level=0.97)
def eksplosjon():
    t = times(2.6)
    low = np.sin(2 * np.pi * np.cumsum(28 + 75 * np.exp(-t * 7)) / RATE) * np.exp(-t * 2.6)
    blast = band(noise(len(t)), 40, 1500) * np.exp(-t * 4.2) + 0.7 * band(noise(len(t)), 900, 9000) * np.exp(-t * 17)
    return room(np.tanh(1.8 * (1.2 * low + 1.1 * blast)) + 0.2 * crumbs(len(t), 34, 0.2, 2.0, 400, 3000), 2.2, 0.3)


@sound(level=0.8)
def piggtraad():
    # Stram ståltråd som blir rykket i, med små pigger som skrangler.
    t = times(0.9)
    wire = sum(np.sin(2 * np.pi * f * t * (1 + 0.004 * np.sin(2 * np.pi * 9 * t))) * np.exp(-t * d) * g for f, d, g in [(311, 5, 0.5), (787, 7, 0.45), (1433, 10, 0.3), (2719, 14, 0.2)])
    return wire + 0.8 * crumbs(len(t), 26, 0.0, 0.55, 2000, 8000)


@sound(level=0.85)
def kroppsfall():
    t = times(0.9)
    out = np.zeros(len(t))
    for at, g in [(0, 1), (0.11, 0.55), (0.24, 0.3)]:
        u = times(0.5)
        add(out, at, g * (np.sin(2 * np.pi * np.cumsum(48 + 70 * np.exp(-u * 30)) / RATE) * np.exp(-u * 15) + 0.6 * band(noise(len(u)), 80, 900) * np.exp(-u * 28)))
    return out + 0.25 * crumbs(len(t), 16, 0.05, 0.7, 500, 3500)


@sound(level=0.85)
def kokos():
    t = times(0.5)
    out = sum(np.sin(2 * np.pi * f * t * (1 - 0.08 * t)) * np.exp(-t * d) * g for f, d, g in [(410, 24, 1), (890, 38, 0.5), (1530, 60, 0.25)])
    return room(out + 0.5 * band(noise(len(t)), 300, 3000) * np.exp(-t * 110), 0.6, 0.15)


@sound(level=0.9)
def spak():
    s = 1.5
    n = int(s * RATE)
    t = times(s)
    out = np.zeros(n)
    for k, at in enumerate([0.0, 0.11, 0.2, 0.28, 0.5]):
        u, env = hit(0.6, 9 if k == 4 else 45)
        ring = sum(np.sin(2 * np.pi * f * u) * g for f, g in [(190, 1), (437, 0.7), (1130, 0.4), (2210, 0.2)])
        add(out, at, (ring + 0.8 * band(noise(len(u)), 200, 5000) * np.exp(-u * 60)) * env * (1.6 if k == 4 else 0.45))
    return room(out, 1.4, 0.3, 2600)


@sound(level=0.9)
def porttung():
    s = 5.6
    n = int(s * RATE)
    t = times(s)
    shape = np.minimum(1, t * 2) * np.minimum(1, np.maximum(0, (5 - t) * 3))
    grind = band(noise(n), 35, 420) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * 1.2
    squeal = np.sin(2 * np.pi * np.cumsum(310 + 60 * band(noise(n), 0.2, 3) * 40) / RATE) * 0.12 * np.sin(np.pi * t / s) ** 2
    out = (grind + squeal) * shape
    add(out, 0.0, 1.2 * boom(1, 110, 40, 7))
    late = 1.6 * boom(0.6, 130, 36, 5)
    out[int(4.95 * RATE):int(4.95 * RATE) + len(late)] += late[: n - int(4.95 * RATE)]
    return room(out, 2.4, 0.35, 1800)


def pops(n, times_, deep=70):
    """Slagene i en gammel totaktsmotor."""
    out = np.zeros(n)
    for at in times_:
        t, env = hit(0.09, 42 + 10 * rng.random())
        add(out, at, (np.sin(2 * np.pi * (deep + 8 * rng.random()) * t) + 0.55 * band(noise(len(t)), 120, 2400)) * env * (0.8 + 0.4 * rng.random()))
    return out


@sound(level=0.8)
def motorhost():
    n = int(1.5 * RATE)
    at = np.cumsum([0.02, 0.09, 0.08, 0.09, 0.11, 0.14, 0.19, 0.27])
    return room(pops(n, at), 0.5, 0.15)


@sound(loop=True, level=0.75)
def motor():
    n = int(3.0 * RATE)
    return room(pops(n, np.arange(66) / 22.0), 0.35, 0.12, 2600) + 0.06 * band(noise(n), 200, 1800)


@sound(level=0.75)
def startsnor():
    s = 0.75
    t = times(s)
    click = (np.sin(2 * np.pi * np.cumsum(28 + 40 * np.sin(np.pi * t / s)) / RATE) > 0.86).astype(float)
    return band(click + 0.0, 300, 6000) * 1.4 * np.sin(np.pi * t / s) + 0.5 * band(noise(len(t)), 500, 3500) * np.sin(np.pi * t / s) ** 2


@sound(level=0.7)
def bensin():
    s = 2.8
    n = int(s * RATE)
    t = times(s)
    out = 0.12 * band(noise(n), 300, 2600) * np.sin(np.pi * t / s) ** 0.5
    for _ in range(38):
        u, env = hit(0.12, 30)
        f = 260 + 420 * rng.random()
        at = 0.1 + 2.4 * rng.random()
        add(out, at, np.sin(2 * np.pi * np.cumsum(f * (1 + 4 * u)) / RATE) * env * 0.5)
    return room(out, 0.5, 0.2)


@sound(level=0.75)
def syre():
    s = 1.1
    t = times(s)
    x = t / s
    wet = band(noise(len(t)), 250, 1800) * (0.6 + 0.4 * np.sin(2 * np.pi * (26 - 14 * x) * t))
    return wet * np.minimum(1, t * 30) * (1 - x) ** 1.3 + 0.8 * boom(s, 300, 90, 8, 14)


@sound(level=0.6)
def syretreff():
    s = 1.8
    t = times(s)
    hiss = band(noise(len(t)), 2200, 9000) * (0.5 + 0.5 * band(noise(len(t)), 4, 30) * 12) * np.exp(-t * 2.2)
    return 0.6 * hiss + 1.1 * band(noise(len(t)), 200, 1500) * np.exp(-t * 16)


@sound(level=0.85)
def bolge():
    s = 2.8
    t = times(s)
    x = t / s
    return (band(noise(len(t)), 40, 700) * np.minimum(1, t * 9) * (1 - x) ** 1.6 * 1.5 + 0.5 * band(noise(len(t)), 700, 5000) * np.minimum(1, t * 5) * (1 - x) ** 2.4)


@sound(level=0.95)
def armslag():
    s = 2.8
    t = times(s)
    x = t / s
    splash = band(noise(len(t)), 60, 4200) * np.minimum(1, t * 60) * (1 - x) ** 2.6
    return room(1.2 * boom(s, 130, 30, 3.4) + 1.3 * splash, 1.6, 0.25, 2600)


@sound(level=0.9)
def skrogslag():
    s = 1.2
    t = times(s)
    wood = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * g for f, d, g in [(92, 9, 1), (171, 14, 0.8), (333, 24, 0.5)])
    return room(wood + 1.1 * band(noise(len(t)), 150, 4500) * np.exp(-t * 26) + 0.4 * crumbs(len(t), 14, 0.03, 0.5, 500, 3000), 0.7, 0.2)


@sound(level=0.95)
def blekkbrol():
    low = throat(4.0, 38, lambda x: 1.25 - 0.5 * x, 0.07, [(95, 1.6, 1.0), (260, 1.4, 0.8), (610, 1.35, 0.4)], 8)
    high = throat(4.0, 410, lambda x: 0.7 + 0.9 * np.sin(np.pi * x) ** 2, 0.06, [(900, 1.6, 0.6), (2100, 1.4, 0.4)], 11)
    t = times(4.0)[: len(low)]
    bubbles = band(noise(len(low)), 90, 600) * (0.5 + 0.5 * np.sin(2 * np.pi * 13 * t)) * 0.35 * np.sin(np.pi * t / 4.0)
    return room(low + 0.22 * high + bubbles, 3.0, 0.45, 2400)


@sound(loop=True, level=0.6)
def atmos_by():
    n = int(24 * RATE)
    out = band(noise(n), 40, 380) * slow(n, 3, 0.3, 1.0) + 0.35 * band(noise(n), 500, 900, 0.05) * slow(n, 5, 0, 1) ** 2
    for f, k in [(43.0, 2), (64.5, 3), (91.0, 1)]:
        out += 0.16 * np.sin(2 * np.pi * lyder.whole(f, 24) * np.arange(n) / RATE) * slow(n, k)
    for at in (4.5, 11.0, 19.3):
        t = times(1.6)
        add(out, at, 0.18 * np.sin(2 * np.pi * np.cumsum(210 + 40 * np.sin(2 * np.pi * 1.7 * t)) / RATE) * np.sin(np.pi * t / 1.6) ** 2)
        add(out, at + 2, 0.12 * crumbs(int(1.5 * RATE), 9, 0, 1.2))
    return room(out, 3.5, 0.4, 1600)


@sound(loop=True, level=0.75)
def atmos_storm():
    n = int(24 * RATE)
    out = band(noise(n), 35, 300) * slow(n, 5, 0.45, 1.0) * 1.3
    out += 0.42 * band(noise(n), 1400, 8000) * slow(n, 3, 0.6, 1.0)
    out += 0.5 * band(noise(n), 430, 720, 0.05) * slow(n, 7, 0, 1) ** 2 + 0.35 * band(noise(n), 760, 1050, 0.04) * slow(n, 4, 0, 1) ** 3
    return out


@sound(loop=True, level=0.5)
def atmos_oy():
    n = int(24 * RATE)
    out = np.zeros(n)
    for k in range(4):
        t = times(6.0)
        x = t / 6.0
        add(out, k * 6.0, band(noise(len(t)), 120, 2600) * (np.sin(np.pi * x) ** 3) * 0.8)
    out += 0.2 * band(noise(n), 60, 260) * slow(n, 2, 0.4, 1)
    for _ in range(26):
        at, f = 24 * rng.random(), 2300 + 900 * rng.random()
        for i in range(rng.integers(2, 6)):
            t = times(0.07)
            add(out, at + i * 0.13, 0.05 * np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / 0.07))
    return out


def beak(shapes, gap, rough, formants, rasp=0.6, bend=lambda x: 1.12 - 0.3 * x, wobble=31.0):
    """Skrik fra en fugl: noen korte rop etter hverandre. shapes er lengde og grunntone for hvert rop."""
    out = np.zeros(int((sum(s for s, _ in shapes) + gap * len(shapes) + 0.5) * RATE))
    at = 0.0
    for long, freq in shapes:
        add(out, at, throat(long, freq, bend, rough, formants, wobble) * (1 + rasp * np.sign(np.sin(2 * np.pi * 74 * times(long)))) * np.minimum(1, times(long) * 60))
        at += long + gap
    return room(out, 0.9, 0.25)


@sound(level=0.7)
def kraake():
    return beak([(0.26, 330), (0.24, 318), (0.3, 300)], 0.16, 0.5, [(1150, 1.35, 1.0), (1850, 1.25, 0.8), (3100, 1.3, 0.35)])


@sound(level=0.6)
def maake():
    return beak([(0.42, 820), (0.26, 900), (0.24, 880), (0.22, 850)], 0.07, 0.01, [(1750, 1.3, 1.0), (2650, 1.2, 0.8), (3900, 1.2, 0.3)], 0.12, lambda x: 0.82 + 0.34 * np.sin(np.pi * np.minimum(1, x * 1.15) ** 0.6), 9.0)


if __name__ == '__main__':
    for name in sys.argv[2:] or MADE:
        make, loop, level, kbps = MADE[name]
        lyder.save(name, make(), loop, level, kbps)
        print(name)
