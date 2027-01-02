"""Lyden av flammekasteren, regnet ut av støy. Den går i sløyfe, med 0,2 sekunder ekstra i hver ende (PAD i lyd.js).

Kjør: python flammekaster.py <ut.wav>, og så ffmpeg -i ut.wav -b:a 96k ../lyd/flammekaster.mp3
"""
import sys
import wave

import numpy as np
import scipy.signal as S

RATE, PAD = 44100, 0.2
n, f = RATE * 3, int(RATE * 0.4)
dice = np.random.default_rng(3)


def band(x, low, high):
    return S.sosfiltfilt(S.butter(2, [low, high], 'band', fs=RATE, output='sos'), x)


def slow(hz):
    y = S.sosfiltfilt(S.butter(2, hz, 'low', fs=RATE, output='sos'), dice.normal(size=n + f))
    return y / np.std(y)


w = dice.normal(size=n + f)
x = 2.2 * band(w, 45, 190) * (1 + 0.35 * slow(9)) + band(w, 250, 900) * (1 + 0.3 * slow(14)) + 0.35 * band(w, 1200, 5200) * (1 + 0.45 * slow(20))
pops = np.zeros(n + f)
for i in dice.integers(0, n + f - 2000, 60):        # små smell i ilden
    pops[i:i + 700] += dice.normal(size=700) * np.exp(-np.arange(700) / 90) * dice.uniform(0.05, 0.3)
x = x / np.std(x) * 0.2 + band(pops, 300, 4000) * 0.5
k = np.linspace(0, 1, f)
y = x[:n].copy()
y[:f] = x[:f] * np.sqrt(k) + x[n:] * np.sqrt(1 - k)
y = np.tanh(y * 1.3) * 0.8
p = int(PAD * RATE)
with wave.open(sys.argv[1], 'wb') as out:
    out.setparams((1, 2, RATE, 0, 'NONE', ''))
    out.writeframes((np.r_[y[-p:], y, y[:p]] * 32000).astype('<i2').tobytes())
