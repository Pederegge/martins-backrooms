"""Lager lyden til minnene: regnet, klappingen, radioen og ropene til vennene.

Ingen snakker med datastemme. Det du tenker, står bare som tekst, og vennene roper med ekte apelyder.
Kjør: python minner.py ../lyd [navn ...]
Uten navn lages alt på nytt. Navnene på filene står også i minne.js, klapp.js og aperop.js.
"""
import sys

import numpy as np
import subprocess

import lyder
from lyder import RATE, add, band, noise, save, slow, times

def regn(seconds=8):
    """Regn på blader. En sløyfe."""
    n = int(seconds * RATE)
    out = 0.5 * band(noise(n), 900, 7000) * slow(n, 3, 0.8, 1.0) + 0.25 * band(noise(n), 250, 900)
    for _ in range(int(seconds * 34)):
        t = times(0.03)
        drop = np.sin(2 * np.pi * lyder.rng.uniform(900, 3200) * t) * np.exp(-t * 190) * lyder.rng.uniform(0.3, 1.6)
        add(out, lyder.rng.uniform(0, seconds), drop)
    return out


def klapp(low, long, seed):
    """To håndflater som treffes: et smell, og et lite hulrom mellom dem."""
    rng = np.random.default_rng(seed)
    t = times(0.24)
    out = np.zeros(len(t))
    for start, level in ((0, 1), (0.006, 0.6), (0.013, 0.35)): # fingrene treffer ikke helt samtidig
        s = np.maximum(0, t - start)
        out += level * (t >= start) * band(rng.standard_normal(len(t)), low, 5200) * np.exp(-s * long)
    out += 0.8 * np.sin(2 * np.pi * low * 1.15 * t) * np.exp(-t * 75)
    return out


def skurr(seconds=6):
    """Radio uten stasjon: sus som går opp og ned, knitring og noe som kunne vært en stemme. En sløyfe."""
    n = int(seconds * RATE)
    out = 0.35 * band(noise(n), 700, 4200) * slow(n, 4, 0.35, 1.0) * slow(n, 11, 0.7, 1.0)
    out += 0.5 * band(noise(n), 260, 900) * np.maximum(0, slow(n, 17) * slow(n, 5) - 0.25)
    for _ in range(int(seconds * 13)):
        t = times(0.012)
        add(out, lyder.rng.uniform(0, seconds), lyder.rng.normal(0, 1.1) * band(noise(len(t)), 500, 6000) * np.exp(-t * 420))
    return out


def svar(seconds=2.6):
    """Noen svarer på radioen: tre dype støt med sus i."""
    t = times(seconds)
    out = np.zeros(len(t))
    for i, start in enumerate((0.05, 0.75, 1.45)):
        s = np.maximum(0, t - start)
        shape = (t >= start) * np.minimum(1, s * 30) * np.exp(-s * 5)
        out += shape * (np.sin(2 * np.pi * (96 - 9 * i) * t) + 0.5 * np.sin(2 * np.pi * (193 - 18 * i) * t) + 0.5 * band(noise(len(t)), 300, 2400))
    return np.tanh(1.6 * out)


def apeop(name, pitch):
    """Vennen som roper langt borte: det ekte sjimpanseropet fra sjimpanse.py, dypere for Bo og lysere for Kiki og Pip."""
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{sys.argv[1]}/sjimp-rop.mp3', '-af', f'aresample=44100,asetrate={44100 * pitch:.0f},aresample=44100', '-b:a', '96k', f'{sys.argv[1]}/{name}.mp3'], check=True)


APEOP = {'apeop-bo': 0.8, 'apeop-kiki': 1.14, 'apeop-pip': 1.3}


if __name__ == '__main__':
    only = sys.argv[2:]
    wanted = lambda name: not only or name in only
    for name, pitch in APEOP.items():
        if wanted(name):
            apeop(name, pitch)
    if wanted('skurr'):
        save('skurr', skurr(), True, 0.5, 80)
    if wanted('svar'):
        save('svar', svar(), False, 0.8, 80)
    if only:
        sys.exit()
    save('regn', regn(), True, 0.5, 80)
    save('klapp', klapp(720, 62, 1), False, 0.85, 80)
    save('klapp-2', klapp(620, 56, 2), False, 0.85, 80)
