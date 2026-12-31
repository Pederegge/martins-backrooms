"""Lager lydene til motorsagene av to ekte opptak: tomgang og full gass som sløyfer uten skjøt, et rus og et bitt.
Kjør: python lag_motorsag.py <mappa med opptakene> <mappa lyd>
Opptakene er CC0 fra Freesound: 431741.mp3 (Stefan021) og 345994.mp3 (ivolipa)."""
import subprocess, sys
import numpy as np
from scipy.signal import butter, hilbert, sosfiltfilt
SR, PAD = 44100, 0.2
SOURCE, OUT = sys.argv[1:3]

def read(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SOURCE}/{name}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)

def part(x, a, b): return x[int(a * SR):int(b * SR)]

def cut(x, kind, hz, order=4): return sosfiltfilt(butter(order // 2, hz, kind, fs=SR, output='sos'), x)

def level(x): return np.sqrt((x ** 2).mean())

def ear(x): return level(cut(x, 'high', 250))  # brillene gjengir nesten ingenting under 250 Hz

def warp(x, rate):
    """Spiller x med farten rate, som har ett tall for hver prøve."""
    at = np.cumsum(1 / rate)
    return np.interp(np.interp(np.arange(at[0], at[-1]), at, np.arange(len(x))), np.arange(len(x)), x)

def steady(x, low, high, keep=0.12):
    """Jevner ut turtallet, så sløyfen kan møte seg selv. Litt av vandringen blir igjen."""
    hz = np.gradient(np.unwrap(np.angle(hilbert(cut(x, 'band', [low, high]))))) * SR / 2 / np.pi
    n = int(0.06 * SR) | 1
    hz = np.convolve(np.pad(np.clip(hz, low, high), n // 2, 'edge'), np.hanning(n) / np.hanning(n).sum(), 'valid')
    print(f'  turtall {hz.min():.0f} til {hz.max():.0f} Hz')
    return warp(x, (np.median(hz) / hz) ** (1 - keep)), np.median(hz)

def loop(x, longest, fade=0.18):
    """Finner to steder som er så like at det ene kan gli over i det andre."""
    f = int(fade * SR)
    best = (-1, 0, 0)
    for a in range(0, int(0.5 * SR), 441):
        head = x[a:a + f]
        tail = x[a + int(longest * 0.75 * SR):min(len(x), a + int(longest * SR) + f)]
        if len(tail) <= f: continue
        size = np.sqrt(np.convolve(tail ** 2, np.ones(f), 'valid') * (head ** 2).sum())
        n = len(tail) + f
        like = np.fft.irfft(np.fft.rfft(tail, n) * np.conj(np.fft.rfft(head, n)), n)[:len(size)] / size
        k = int(np.argmax(like))
        if like[k] > best[0]: best = (like[k], a, int(longest * 0.75 * SR) + k)
    like, a, n = best
    w = np.linspace(0, 1, f)
    y = x[a:a + n].copy()
    y[:f] = (w * y[:f] + (1 - w) * x[a + n:a + n + f]) / np.sqrt(w ** 2 + (1 - w) ** 2 + 2 * like * w * (1 - w))
    # Lengden må være et helt antall tideler, se loop() i stemme.js.
    m = int(round(n / SR * 10) / 10 * SR)
    print(f'  sløyfe {m / SR:.1f} s, likhet i skjøten {like:.2f}')
    return np.interp(np.arange(m) * n / m, np.arange(n + 1), np.append(y, y[0]))

def even(x, much=0.7):
    """Jevner ut styrken, rundt og rundt."""
    n = int(0.15 * SR)
    loud = np.sqrt(np.convolve(np.tile(x ** 2, 3), np.hanning(n) / np.hanning(n).sum(), 'same')[len(x):2 * len(x)])
    return x * (loud.mean() / loud) ** much

def save(x, name, loud, ends=False):
    x = np.tanh(x * loud / ear(x) * 0.9) / 0.9
    if ends: x = np.concatenate([x[-int(PAD * SR):], x, x[:int(PAD * SR)]])
    print(f'  {name}: {len(x) / SR:.2f} s, over 250 Hz {20 * np.log10(ear(x)):.1f} dB, topp {np.abs(x).max():.2f}')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '96k', f'{OUT}/{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True)

log, forest = read('431741'), read('345994')

print('tomgang')
idle = even(loop(cut(part(log, 28.95, 33.35), 'high', 60), 3.8), 0.5)
save(idle, 'kjedetomgang', 0.10, True)

print('full gass')
smooth, _ = steady(cut(part(forest, 15.45, 18.1), 'high', 80), 165, 235)
full = even(loop(smooth, 2.1))
# Den er ren og syngende alene. Sagen i stokken, spilt fortere, gir raspet, og sammen er de to sager, én på hver arm.
rasp, _ = steady(cut(part(log, 20.6, 24.6), 'high', 80), 110, 175)
rasp = loop(warp(rasp, np.full(len(rasp), 1.46)), 2.1)
rasp = even(np.interp(np.arange(len(full)) * len(rasp) / len(full), np.arange(len(rasp) + 1), np.append(rasp, rasp[0])))
full = full / ear(full) + 0.9 * rasp / ear(rasp)
deep = np.fft.rfft(full)  # litt mindre av det dype, som bare Macen gjengir
hz = np.fft.rfftfreq(len(full), 1 / SR)
full = np.fft.irfft(deep * (0.22 + 0.78 / (1 + np.exp(-(hz - 265) / 20))), len(full))
save(full, 'kjedegass', 0.19, True)

# Et rus fra tomgang til full gass, til skremmen der sagene lukker seg.
print('rus')
t = np.arange(int(2.6 * SR)) / SR
rev = warp(np.tile(full, 4)[:len(t)], 0.62 + 0.48 * np.minimum(1, t / 0.28) ** 0.7)
rev *= np.minimum(1, np.arange(len(rev)) / SR / 0.02) * np.minimum(1, (len(rev) - np.arange(len(rev))) / SR / 0.35)
save(rev, 'kjederus', 0.19)

# Sagen biter: den samme sagen i en stokk. Turtallet synker når kjedet får motstand, og henter seg inn igjen.
print('bitt')
bite = cut(part(log, 20.4, 21.5), 'high', 90)
t = np.arange(len(bite)) / SR
bite = warp(bite, 0.78 + 0.5 * np.exp(-t * 16) + 0.22 * np.clip((t - 0.35) / 0.4, 0, 1))
t = np.arange(len(bite)) / SR
bite = bite + 0.9 * cut(bite, 'high', 1800) * np.exp(-t * 5)  # flisene spruter mest i det den treffer
bite *= np.minimum(1, t / 0.004) * (0.75 + 0.6 * np.exp(-t * 9)) * np.clip((t[-1] - t) / 0.4, 0, 1)
save(bite, 'kjedebitt', 0.2)
