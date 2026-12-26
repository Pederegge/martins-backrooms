"""Lager de to lydene til ladingen av sverdet: python3.13 monstre/verktoy/lag_sverdlyder.py
sverdlad stiger mens kraften samler seg i bladet, og sverdkling er klangen når det er klart."""
import os
import subprocess
import numpy as np
from scipy.signal import butter, lfilter

RATE = 44100
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lyd')
rng = np.random.default_rng(7)


def save(name, x, peak):
    x = x / np.abs(x).max() * peak
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '96k', os.path.join(HERE, name + '.mp3')],
                   input=x.astype('<f4').tobytes(), check=True)


def kling():
    t = np.arange(int(1.3 * RATE)) / RATE
    x = np.zeros_like(t)
    # Skjeve deltoner som i et stykke stål. De lyse dør først.
    for f, a, d in [(1320, 1, 0.42), (1326, 0.5, 0.40), (2790, 0.7, 0.26), (3965, 0.4, 0.17), (5480, 0.3, 0.10), (7350, 0.18, 0.06), (660, 0.25, 0.30)]:
        x += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / d)
    b, a = butter(2, [3000, 9000], 'band', fs=RATE)
    x += 1.4 * lfilter(b, a, rng.normal(size=t.size)) * np.exp(-t / 0.012)
    return x * np.minimum(1, t / 0.002) * np.minimum(1, (t[-1] - t) / 0.1)


def lad():
    t = np.arange(int(2.6 * RATE)) / RATE
    k = np.minimum(1, t / 2.4)
    f = 110 * 2 ** (1.6 * k)
    w = 2 * np.pi * np.cumsum(f) / RATE
    beat = 0.65 + 0.35 * np.sin(2 * np.pi * np.cumsum(6 + 14 * k) / RATE)
    x = (np.sin(w) + 0.5 * np.sin(2.005 * w) + 0.28 * np.sin(3.01 * w) + 0.16 * np.sin(5.02 * w)) * beat
    b, a = butter(2, [900, 4200], 'band', fs=RATE)
    x += 0.9 * lfilter(b, a, rng.normal(size=t.size)) * k * beat
    return x * (0.25 + 0.75 * k) * np.minimum(1, t / 0.08) * np.minimum(1, (t[-1] - t) / 0.15)


save('sverdkling', kling(), 0.7)
save('sverdlad', lad(), 0.6)
