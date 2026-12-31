"""Lydene i Coconut throw: et mykt sus når du kaster, et tørt dunk i tre når du treffer, en hul stokk som teller ned, og et lite grep når du tar opp noe.
Alt er regnet ut her, uten opptak. Ingen av dem klinger: hver tone er død på under et kvart sekund.
Bruk: python3 kokoskast.py mappe"""
import sys, subprocess
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
R = 44100; UT = sys.argv[1]; rng = np.random.default_rng(27)
def filt(x, f, kind, n=2): return sosfilt(butter(n, f, kind, fs=R, output='sos'), x)
def hoyt(x):
    h = filt(x, 250, 'high'); k = R // 10
    return max(10 * np.log10((h[i:i + k] ** 2).mean() + 1e-9) for i in range(0, max(1, len(h) - k), k // 4))
def ut(navn, x, mot):  # mot er styrken over 250 Hz, i dB
    x = np.concatenate([x, np.zeros(R // 20)]); x[-300:] = 0
    x = x * 10 ** ((mot - hoyt(x)) / 20)
    x = np.tanh(x / .8) * .8
    sf.write('/tmp/t/lyd/_.wav', x, R)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/t/lyd/_.wav', '-ac', '1', '-b:a', '96k', f'{UT}/{navn}.mp3'], check=True)
    print(navn, 'lengde %.2f, over 250 Hz %.1f dB, topp %.2f' % (len(x) / R, hoyt(x), abs(x).max()))
def sus(sek, lav, topp, hvor):  # luft som går forbi: støy der midten glir opp og ned igjen
    n = int(sek * R); t = np.arange(n) / n; y = np.zeros(n); fas = rng.standard_normal(n + 4096)
    mid = lav + (topp - lav) * np.exp(-((t - hvor) / .28) ** 2)
    s1 = s2 = 0.; q = .75
    for i in range(n):  # filter som flytter seg for hver prøve
        g = np.tan(np.pi * mid[i] / R); k = 1 / q; a = 1 / (1 + g * (g + k)); v3 = fas[i] - s2
        v1 = a * s1 + a * g * v3; v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; y[i] = v1
    env = np.where(t < hvor, np.sin(np.pi / 2 * t / hvor) ** 2, np.cos(np.pi / 2 * (t - hvor) / (1 - hvor)) ** 2.4)
    return filt(filt(y * env, 3200, 'low'), 180, 'high')
def tre(toner, sek, knekk, kropp):  # toner: (hertz, styrke, hvor fort den dør). Skeve overtoner, som i en planke
    n = int(sek * R); t = np.arange(n) / R; y = np.zeros(n)
    for f, s, d in toner: y += s * np.sin(2 * np.pi * f * (t + .0012 * np.exp(-t / .012)) + rng.uniform(0, 1)) * np.exp(-t / d)
    k = filt(rng.standard_normal(n), [500, 2600], 'band') * np.exp(-t / .006)
    b = filt(rng.standard_normal(n), [180, 700], 'band') * np.exp(-t / .03)
    y = y / abs(y).max() + knekk * k / abs(k).max() + kropp * b / abs(b).max()
    return y * np.minimum(1, t / .0008)
for i, (sek, lav, topp, hvor) in enumerate([(.36, 420, 1250, .42), (.32, 480, 1450, .38), (.40, 380, 1100, .46)]):
    ut('nottsus' + (f'-{i + 1}' if i else ''), sus(sek, lav, topp, hvor), -23)
for i, f in enumerate([318, 286, 352]):
    ut('nottdunk' + (f'-{i + 1}' if i else ''), tre([(f, 1, .042), (f * 1.83, .5, .026), (f * 2.71, .28, .016), (f * .55, .6, .05)], .3, .55, .7), -17)
ut('nottstokk', tre([(262, 1, .06), (262 * 2.4, .22, .02), (140, .5, .06)], .34, .25, .35), -20)
ut('nottgrep', tre([(420, .5, .012), (260, 1, .02)], .14, .5, .9), -25)
