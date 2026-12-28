"""Lydene til nøttesprøyta: et skudd med trykk i, i fire utgaver, en nøtt som knekker mot rustningen, i tre, og treverket som går rundt når du sveiver.
Alt er regnet ut her, uten opptak. Trenger bare numpy og ffmpeg.
Bruk: python3 nottesproyte.py mappe"""
import subprocess, sys, tempfile, wave
import numpy as np
R = 44100; UT = sys.argv[1]; rng = np.random.default_rng(54)
def band(n, lav, topp):  # støy mellom to frekvenser, med myke kanter
    s = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / R)
    y = np.fft.irfft(s / np.sqrt(1 + (lav / np.maximum(f, 1)) ** 6) / np.sqrt(1 + (f / topp) ** 6), n)
    return y / abs(y).max()
def ut(navn, y, topp, bit='112k'):
    y = np.tanh(1.6 * y / abs(y).max()) ; y = y / abs(y).max() * topp
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        with wave.open(f.name, 'wb') as w: w.setparams((1, 2, R, 0, 'NONE', '')); w.writeframes((y * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-ac', '1', '-b:a', bit, f'{UT}/{navn}.mp3'], check=True)
    print(navn, 'lengde %.2f, styrke %.1f dB' % (len(y) / R, 20 * np.log10(np.sqrt((y ** 2).mean()))))
def fall(t, d): return np.exp(-t / d)
def glid(t, fra, til, d): return np.sin(2 * np.pi * (til * t + (fra - til) * d * (1 - np.exp(-t / d))))  # en tone som stuper
for i, (f, luft) in enumerate([(1, 1), (.93, 1.12), (1.07, .92), (.98, 1.05)]):
    n = int(.34 * R); t = np.arange(n) / R
    y = 1.0 * glid(t, 210 * f, 62 * f, .022) * fall(t, .055)            # trykket i brystet
    y += .75 * glid(t, 900 * f, 330 * f, .006) * fall(t, .024)          # hult tonk fra bambusen
    y += .32 * np.sin(2 * np.pi * 655 * f * t) * fall(t, .018)
    y += .8 * luft * band(n, 500, 5200) * fall(t, .011)                 # smellet
    y += .3 * luft * band(n, 250, 1500) * fall(np.maximum(0, t - .012), .06) * (t > .012)  # lufta som blåser ut etterpå
    k = int(.062 * R); klikk = band(n, 1800, 6500) * fall(t, .004); y[k:] += .16 * klikk[:n - k]  # neste løp på plass
    ut('nottskudd' + (f'-{i + 1}' if i else ''), y * np.minimum(1, t / .0006) * np.minimum(1, (t[-1] - t) / .02), .92)
for i, f in enumerate([1, .88, 1.14]):
    n = int(.36 * R); t = np.arange(n) / R
    y = .9 * glid(t, 260 * f, 120 * f, .02) * fall(t, .045)             # støtet i kroppen
    for h, s, d in [(1240, .3, .05), (1985, .2, .035), (2910, .13, .024)]: y += s * np.sin(2 * np.pi * h * f * t) * fall(t, d)  # plata den treffer
    y += .85 * band(n, 900, 6000) * fall(t, .007)                       # skallet som sprekker
    for j in range(7):                                                  # biter som spretter
        a = int((.03 + .19 * rng.random()) * R); y[a:] += (.05 + .13 * rng.random()) * (band(n, 1500, 5000) * fall(t, .003 + .003 * rng.random()))[:n - a]
    ut('nottreff' + (f'-{i + 1}' if i else ''), y * np.minimum(1, t / .0006) * np.minimum(1, (t[-1] - t) / .02), .85)
# Sveiven i en sløyfe på ett sekund: ni tenner i sekundet, tre som gnir mot tre, og PAD på hver side (samme tall som i lyd.js).
n = R; t = np.arange(n) / R; y = np.zeros(n)
for j in range(9):
    s = band(n, 300, 2600) * fall(t, .012) * (.8 + .4 * rng.random()) + .7 * np.sin(2 * np.pi * (188 + 14 * (j % 3)) * t) * fall(t, .025)
    y += np.roll(s, int(j * n / 9))
s = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / R); gni = np.fft.irfft(s * np.exp(-((f - 420) / 260) ** 2), n)
y += .35 * gni / abs(gni).max() * (.7 + .3 * np.sin(2 * np.pi * 3 * t))
p = int(.2 * R); ut('nottsveiv', np.concatenate([y[-p:], y, y[:p]]), .6, '96k')
