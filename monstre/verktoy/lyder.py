"""Lager lydene til monsteret: et hyl til jumpscaren, ett tungt skritt og ett svømmetak. Ingen opptak er brukt.

Trenger numpy og ffmpeg. Kjør: python lyder.py ../lyd
"""
import subprocess
import sys

import numpy as np

OUT = sys.argv[1]
RATE = 44100
rng = np.random.default_rng(7)


def band(x, low, high):
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    gain = 1 / (1 + (low / np.maximum(f, 1e-3)) ** 6) / (1 + (f / high) ** 6)
    return np.fft.irfft(np.fft.rfft(x) * gain, len(x))


def save(name, x, peak):
    x = x / np.abs(x).max() * peak
    data = (x * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-b:a', '96k', f'{OUT}/{name}.mp3'], input=data, check=True)


def scream(seconds=1.9):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    wobble = np.cumsum(rng.standard_normal(n))
    wobble = band(wobble, 3, 30)
    wobble /= np.abs(wobble).max()
    out = np.zeros(n)
    # Flere stemmer som ikke er helt enige om tonen, gir en ru og umenneskelig klang.
    for pitch, weight in ((95, 1), (142, 0.8), (310, 0.7), (467, 0.5), (640, 0.35)):
        glide = pitch * (1 + 0.5 * np.exp(-((t - 0.3) / 0.25) ** 2) - 0.25 * t / seconds + 0.12 * wobble)
        phase = np.cumsum(glide) / RATE
        out += weight * (2 * (phase % 1) - 1)
    out = np.tanh(1.8 * band(out, 80, 5200)) + 0.5 * band(rng.standard_normal(n), 700, 5000)
    # 60 ms opp, så det ikke smeller rett i ørene.
    shape = np.minimum(1, t / 0.06) * np.minimum(1, (seconds - t) / 0.7)
    return out * shape


def step(seconds=0.35):
    t = np.arange(int(seconds * RATE)) / RATE
    thud = np.sin(2 * np.pi * (48 * t + 26 * (1 - np.exp(-t * 30)) / 30)) * np.exp(-t * 16)
    scrape = band(rng.standard_normal(len(t)), 200, 1400) * np.exp(-t * 28)
    return (thud + 0.35 * scrape) * np.minimum(1, t / 0.004)


def splash(seconds=0.7):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    rush = band(rng.standard_normal(n), 250, 2600) * np.minimum(1, t / 0.03) * np.exp(-t * 7)
    # Små bobler etterpå: korte toner som stiger.
    for _ in range(14):
        at = int(rng.uniform(0.05, 0.45) * RATE)
        s = np.arange(int(0.05 * RATE)) / RATE
        low = rng.uniform(260, 800)
        rush[at:at + len(s)] += 0.12 * np.sin(2 * np.pi * (low * s + low * 5 * s * s)) * np.sin(np.pi * s / 0.05)
    return rush * np.minimum(1, (seconds - t) / 0.1)


save('hyl', scream(), 0.7)
save('tramp', step(), 0.8)
save('plask', splash(), 0.6)
