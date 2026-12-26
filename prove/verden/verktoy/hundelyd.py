"""Lager lydene til Max: bjeff, knurr, klynk, pesing og bitt. Alt er regnet ut her, så vi eier lydene selv.

Trenger numpy og ffmpeg. Kjør: python hundelyd.py ../lyd
"""
import subprocess
import sys

import numpy as np

OUT = sys.argv[1]
RATE = 44100
rng = np.random.default_rng(12)


def times(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def filtered(x, gain):
    """gain er hvor mye som slipper gjennom på hver tone."""
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    return np.fft.irfft(np.fft.rfft(x) * gain(f), len(x))


def band(x, low, high):
    return filtered(x, lambda f: 1 / (1 + (low / np.maximum(f, 1e-3)) ** 6) / (1 + (f / high) ** 6))


def mouth(x, *tones):
    """Kjeften former lyden: noen toner blir sterkere. tones er (tone, bredde, styrke)."""
    return filtered(x, lambda f: 0.06 + sum(g * np.exp(-((f - at) / wide) ** 2) for at, wide, g in tones))


def throat(pitch, rough):
    """Stemmebåndene: en tone med mange overtoner, litt ujevn fra slag til slag."""
    n = len(pitch)
    shake = band(rng.standard_normal(n), 20, 110)
    phase = np.cumsum(pitch * (1 + rough * shake / np.abs(shake).max())) / RATE
    saw = 2 * (phase % 1) - 1
    return saw - 0.5 * (2 * ((phase * 0.5) % 1) - 1) * rough * 3


def save(name, x, peak):
    x = band(x, 60, 12000)
    x = x / np.abs(x).max() * peak
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '80k', f'{OUT}/{name}.mp3'],
                   input=(x * 32767).astype('<i2').tobytes(), check=True)


def bark(seconds, low, high, force=2.2):
    """Tonen spretter opp og faller, og kjeften åpner og lukker seg."""
    t = times(seconds)
    long = seconds - 0.10
    pitch = low + (high - low) * np.exp(-((t - 0.045) / 0.045) ** 2) - 0.2 * low * t / seconds
    voice = throat(pitch, 0.10) + 0.7 * band(rng.standard_normal(len(t)), 500, 3500) * np.exp(-((t - 0.05) / 0.05) ** 2)
    voice = mouth(np.tanh(force * voice), (520, 230, 1.0), (1150, 330, 0.8), (2500, 600, 0.35))
    shape = np.minimum(1, t / 0.010) * np.exp(-np.maximum(0, t - 0.07) / (0.23 * long)) * np.minimum(1, (seconds - t) / 0.04)
    # Litt av rommet i brystet, så han høres kraftig ut.
    chest = np.sin(2 * np.pi * np.cumsum(pitch * 0.5) / RATE) * np.exp(-((t - 0.06) / 0.06) ** 2)
    return np.tanh(1.5 * voice / np.abs(voice).max()) * shape + 0.45 * chest


def growl(seconds=1.3):
    t = times(seconds)
    pitch = 74 + 9 * np.sin(2 * np.pi * 1.3 * t) + 10 * t / seconds
    flutter = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(23 + 3 * np.sin(2 * np.pi * 2.1 * t)) / RATE)
    x = mouth(np.tanh(2.5 * throat(pitch, 0.16)) + 0.35 * band(rng.standard_normal(len(t)), 300, 2200), (260, 150, 1), (640, 220, 0.7), (1500, 400, 0.2))
    return x * flutter * np.sin(np.pi * np.minimum(1, t / seconds)) ** 0.6


def whine(seconds=0.75):
    t = times(seconds)
    pitch = 780 + 330 * np.sin(np.pi * np.minimum(1, t / 0.5)) - 200 * t / seconds + 14 * np.sin(2 * np.pi * 7 * t)
    phase = 2 * np.pi * np.cumsum(pitch) / RATE
    x = np.sin(phase) + 0.35 * np.sin(2 * phase) + 0.12 * np.sin(3 * phase) + 0.05 * band(rng.standard_normal(len(t)), 900, 4000)
    return x * np.sin(np.pi * t / seconds) ** 0.8


def pant(seconds=2.4, every=0.185):
    """Raske pust, annethvert inn og ut."""
    t = times(seconds)
    out = np.zeros(len(t))
    for i in range(int((seconds - 0.25) / every)):
        at = 0.04 + i * every + 0.008 * rng.standard_normal()
        long = 0.13
        n = int(long * RATE)
        s = np.arange(n) / RATE
        air = rng.standard_normal(n)
        air = mouth(air, (700, 300, 0.9), (1700, 500, 0.6), (3400, 900, 0.35)) if i % 2 else mouth(air, (1100, 350, 0.6), (2600, 700, 0.6), (4800, 1200, 0.4))
        out[int(at * RATE):int(at * RATE) + n] += air / np.abs(air).max() * np.sin(np.pi * s / long) ** 1.4 * (0.9 if i % 2 else 0.55)
    return out * np.minimum(1, t / 0.15) * np.minimum(1, (seconds - t) / 0.4)


def bite(seconds=0.3):
    """Tennene slår sammen, med et lite knurr i."""
    t = times(seconds)
    clack = sum(np.sin(2 * np.pi * f * t + p) * np.exp(-t * d) for f, p, d in ((1850, 0, 90), (2900, 1, 130), (820, 2, 60)))
    return 0.8 * clack * np.minimum(1, t / 0.001) + 0.8 * growl(seconds) + 0.4 * band(rng.standard_normal(len(t)), 300, 2500) * np.exp(-t * 40)


save('max-bjeff', bark(0.34, 235, 470), 0.8)
save('max-bjeff2', np.concatenate([bark(0.25, 250, 500), np.zeros(int(0.05 * RATE)), 0.9 * bark(0.32, 240, 455)]), 0.8)
save('max-knurr', growl(), 0.6)
save('max-klynk', whine(), 0.45)
save('max-pes', pant(), 0.4)
save('max-bitt', bite(), 0.75)
