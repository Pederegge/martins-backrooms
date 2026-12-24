"""Lager stemmen til apen av ekte opptak av ville sjimpanser.

Opptakene er Audio S2 (alarm hoo) og Audio S3 (waa bark) fra Schel, Townsend, Machanda, Zuberbühler og Slocombe (2013),
«Chimpanzee Alarm Call Production Meets Key Criteria for Intentionality», PLoS ONE 8(10): e76674, CC BY 4.0.
https://doi.org/10.1371/journal.pone.0076674
Vi har klippet, strukket, endret tonehøyde og satt dem sammen til nye rop. Kilden må stå i README og i rulleteksten.

Trenger numpy og ffmpeg med rubberband. Kjør: python sjimpanse.py ../lyd
"""
import subprocess
import sys

import numpy as np

import lyder
from lyder import RATE, add, band, noise, once, room, save, times

SOURCE = 'https://pmc-oa-opendata.s3.amazonaws.com/PMC3797826.1/pone.0076674.s00{}.wav'


def ffmpeg(args, data=None):
    out = subprocess.run(['ffmpeg', '-v', 'error', *args, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], input=data, capture_output=True, check=True)
    return np.frombuffer(out.stdout, '<f4').astype(float)


def record(number, start, end, low):
    """Ett rop fra opptaket, uten det mørke suset."""
    path = f'/tmp/sjimpanse-{number}.wav'
    subprocess.run(['curl', '-sf', '-o', path, SOURCE.format(number)], check=True)
    x = band(ffmpeg(['-i', path]), low, 14000, 0.08)[int(start * RATE):int(end * RATE)]
    return soften(x / np.abs(x).max(), 0.006, 0.05)


def soften(x, rise, fall):
    x = x.copy()
    a, b = int(rise * RATE), int(fall * RATE)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b) ** 1.5
    return x


def bent(x, pitch, longer=1.0):
    """Samme rop i en annen tonehøyde og lengde."""
    y = ffmpeg(['-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', f'rubberband=pitch={pitch}:tempo={1 / longer}:formant=preserved'], x.astype('<f4').tobytes())
    return y / np.abs(y).max()


def slide(x, notes):
    """Tonen glir gjennom notes mens ropet varer."""
    speed = np.interp(np.linspace(0, 1, len(x)), np.linspace(0, 1, len(notes)), notes)
    at = np.cumsum(speed)
    return np.interp(np.arange(0, at[-1], 1), at, x)


hoo = record(5, 0.335, 0.70, 450)
waa = record(6, 0.31, 0.60, 350)


def hoot(pitch, longer=1.0, notes=(1, 1)):
    return soften(slide(bent(hoo, pitch, longer), notes), 0.02, 0.07)


def scream(pitch, longer, rough=0.6):
    """Et skrik er de samme tonene presset så hardt at stemmen sprekker."""
    x = slide(bent(hoo, pitch, longer), (1.18, 0.95, 0.92, 1.0, 1.22))
    bark = bent(waa, pitch * 0.8, len(x) / len(waa))
    n = min(len(x), len(bark))
    s = times(n / RATE + 1)[:n]
    crack = 1 + rough * np.sin(2 * np.pi * (74 * s + 1.3 * np.sin(2 * np.pi * 7 * s)))
    air = band(noise(n), 1800, 7000)
    y = np.tanh(2.6 * (x[:n] * crack + 0.55 * bark[:n])) + 0.07 * air / air.std() * np.abs(x[:n])
    return soften(band(y, 500, 13000), 0.025, 0.09)


def gasp(seconds, level):
    s = times(seconds)
    return level * band(noise(len(s)), 700, 4200) * np.sin(np.pi * s / seconds) ** 1.5


def call(name, seconds, parts, level, wet=0.22, tail=1.1):
    out = once(seconds)
    for start, piece, loud in parts:
        assert start + len(piece) / RATE < seconds, (name, start)
        add(out, start, piece * loud)
    save(name, room(out, tail, wet, 6000), False, level)


if __name__ == '__main__':
    # Den oppdager lyset: korte rop som blir høyere.
    call('sjimp-rop', 2.8, [(0.02, hoot(0.95), 0.55), (0.42, hoot(1.05), 0.7), (0.8, waa, 0.9), (1.22, bent(waa, 1.12), 1), (1.6, bent(waa, 1.2), 0.95)], 0.75)
    # Løftes opp: skrikene kommer tett, med gisp imellom.
    call('sjimp-skrik', 4.6, [(0.02, bent(waa, 1.25), 0.9), (0.36, scream(1.75, 1.5), 1), (1.0, gasp(0.22, 0.25), 1), (1.2, scream(1.95, 2.1), 1), (2.12, gasp(0.2, 0.25), 1), (2.32, scream(1.85, 1.2), 0.9), (2.86, scream(2.05, 1.9), 1)], 0.7)
    call('sjimp-skrik2', 4.4, [(0.02, scream(1.9, 1.7), 1), (0.78, scream(1.7, 1.1), 0.85), (1.26, scream(2.0, 1.4), 0.95), (1.9, gasp(0.24, 0.25), 1), (2.12, scream(1.8, 2.3), 1), (3.1, bent(waa, 1.3), 0.8)], 0.7)
    # Klynking: små hu som stiger og kommer fortere, slik sjimpanser gjør før de begynner å skrike.
    whine, at = [], 0.03
    for i in range(8):
        p = 0.8 + 0.07 * i
        whine.append((at, hoot(p, 0.8, (0.92, 1.05, 0.98)), 0.4 + 0.07 * i))
        at += 0.56 - 0.035 * i
    call('sjimp-klynk', 4.6, whine, 0.6)
    call('sjimp-klynk2', 3.0, [(0.03, hoot(0.86, 1.2, (1, 1.1, 0.85)), 0.6), (0.62, gasp(0.25, 0.2), 1), (0.92, hoot(0.92, 1.0, (0.95, 1.1, 0.9)), 0.7), (1.45, hoot(0.8, 1.7, (1.08, 0.95, 0.8)), 0.6)], 0.5)
    # Fornøyd etter bananen.
    call('sjimp-glad', 1.6, [(0.03, hoot(0.72, 0.9, (0.95, 1.08, 1)), 0.5), (0.34, hoot(0.84, 0.9, (0.95, 1.1, 1.02)), 0.6), (0.62, hoot(0.96, 1.0, (0.95, 1.12, 0.98)), 0.6)], 0.45)
    # Søvnig, og så litt forvirret.
    call('sjimp-vaakne', 2.6, [(0.05, gasp(0.7, 0.18), 1), (0.8, hoot(0.62, 1.3, (0.9, 1.05, 0.9)), 0.5), (1.6, hoot(0.75, 1.0, (0.9, 1.0, 1.15)), 0.55)], 0.45)
