"""Lager lyden til minnene: stemmen din, som i en gammel detektivfilm, regnet og klappingen.

Ordene leses av talemodellen Kokoro (Apache 2.0) med en ferdig, kunstig stemme. Ingen ekte person er tatt opp.
Installering og modell: se mimic.py. Kjør: python minner.py ../lyd mappe-med-modellen
Navnene på filene står også i minne.js og klapp.js.
"""
import sys

import numpy as np
from kokoro_onnx import Kokoro
import subprocess

import lyder
from lyder import RATE, add, band, noise, save, slow, times

WHO = 'am_onyx'
SAID = {'skjerf': ['It was raining.', 'Bo gave me half his scarf.', 'The bigger half.', 'Nobody gets left, he said.']}


def read(text, speed=0.86):
    x, rate = Kokoro_.create(text, voice=WHO, speed=speed, lang='en-us')
    out = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', 'rubberband=pitch=0.94:formant=shifted', '-ar', str(RATE), '-f', 'f32le', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True)
    x = np.frombuffer(out.stdout, '<f4').astype(float)
    loud = np.flatnonzero(np.abs(x) > 0.02 * np.abs(x).max())
    x = x[max(0, loud[0] - 900):loud[-1] + 4000]
    # Smal og varm, som fra en gammel film.
    return band(np.tanh(1.5 * x / np.abs(x).max()), 170, 5200)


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


if __name__ == '__main__':
    Kokoro_ = Kokoro(f'{sys.argv[2]}/kokoro-v1.0.onnx', f'{sys.argv[2]}/voices-v1.0.bin')
    for name, lines in SAID.items():
        for i, text in enumerate(lines):
            x = read(text)
            print(name, i + 1, round(len(x) / RATE, 2), text)
            save(f'minne-{name}{i + 1}', x, False, 0.85, 64)
    save('regn', regn(), True, 0.5, 80)
    save('klapp', klapp(720, 62, 1), False, 0.85, 80)
    save('klapp-2', klapp(620, 56, 2), False, 0.85, 80)
