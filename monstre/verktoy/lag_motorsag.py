"""Lager lyden av motorsagene fra bunnen av: tomgang og full gass, som sløyfer uten skjøt. Kjør: python lag_motorsag.py <mappa lyd>"""
import subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
SR, PAD = 44100, 0.2
rng = np.random.default_rng(4)

def circ(x, sos):
    return sosfilt(sos, np.tile(x, 3))[len(x):2 * len(x)]

def band(x, lo, hi, order=2):
    return circ(x, butter(order, [lo, hi], 'band', fs=SR, output='sos'))

def engine(seconds, hz, jitter, miss, tones, body):
    n = int(seconds * SR)
    count = round(seconds * hz)
    gaps = 1 + jitter * rng.normal(size=count)
    # Turtallet vandrer litt, som når noen holder gassen.
    gaps *= 1 + 0.035 * np.sin(2 * np.pi * np.arange(count) / count * 2) + 0.018 * np.sin(2 * np.pi * np.arange(count) / count * 7 + 1)
    at = np.cumsum(gaps)
    at = (at / at[-1] * n).astype(int) % n
    x = np.zeros(n)
    long = int(0.05 * SR)
    t = np.arange(long) / SR
    for i, a in enumerate(at):
        hard = (0.35 if rng.random() < miss else 1) * (1 + 0.16 * rng.normal())
        p = np.zeros(long)
        for f, d, g in tones:
            p += g * np.exp(-t * d) * np.sin(2 * np.pi * f * (1 + 0.02 * rng.normal()) * t)
        p += 0.55 * np.exp(-t * 260) * rng.normal(size=long)
        np.add.at(x, (a + np.arange(long)) % n, hard * p)
    noise = rng.normal(size=n)
    gate = np.zeros(n)
    for a in at:
        gate[(a + np.arange(int(0.004 * SR))) % n] = 1
    gate = np.convolve(np.tile(gate, 3), np.hanning(180) / 90, 'same')[n:2 * n]
    chain = band(noise, 2200, 6800) * (0.35 + 0.9 * gate)
    air = band(rng.normal(size=n), 300, 1600) * 0.35
    x = x / np.abs(x).max() * 1.6 + body * chain + 0.3 * air * body
    return x

def drive(x, k):
    x = np.tanh(k * x) / np.tanh(k)
    x = circ(x, butter(2, 70, 'high', fs=SR, output='sos'))
    return circ(x, butter(2, 9000, 'low', fs=SR, output='sos'))

full = drive(engine(2.4, 138, 0.022, 0.03, [(150, 60, 1.0), (276, 70, 0.9), (560, 95, 0.8), (980, 140, 0.9), (1750, 170, 0.95), (2900, 220, 0.9), (4300, 320, 0.6)], 0.55), 2.6)
idle = drive(engine(2.4, 38, 0.075, 0.16, [(92, 55, 1.0), (190, 65, 0.8), (430, 110, 0.6), (900, 170, 0.35), (2100, 260, 0.18)], 0.10), 1.5)

def save(x, name, level):
    rms = np.sqrt((x ** 2).mean())
    x = np.clip(x * level / rms, -0.95, 0.95)
    n = int(PAD * SR)
    y = np.concatenate([x[-n:], x, x[:n]])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', f'{sys.argv[1]}/{name}.mp3'], input=y.astype(np.float32).tobytes(), check=True)
save(full, 'motorsag', 0.20)
save(idle, 'sagtomgang', 0.16)
