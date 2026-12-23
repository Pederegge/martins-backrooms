"""Lager musikken og lydene til rombyggeren. Alt er regnet ut her, så vi eier lydene selv.

Trenger numpy og ffmpeg. Kjør: python lyder.py ../lyd
"""
import subprocess
import sys
import wave

import numpy as np

OUT = sys.argv[1]
RATE = 44100
PAD = 0.2  # Sløyfer får litt ekstra lyd i hver ende, så skjøten ikke høres. Samme tall står i lyd.js.
rng = np.random.default_rng(12)


def times(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def band(signal, low, high, soft=0.15):
    """Slipper gjennom tonene mellom low og high. Signalet behandles som en sløyfe."""
    f = np.fft.rfftfreq(len(signal), 1 / RATE)
    gain = 1 / (1 + (low / np.maximum(f, 1e-3)) ** (1 / soft)) / (1 + (f / high) ** (1 / soft))
    return np.fft.irfft(np.fft.rfft(signal) * gain, len(signal))


def noise(n):
    return rng.standard_normal(n)


def room(signal, seconds=2.5, wet=0.4, dark=3500):
    """Etterklang, som i en tom hall. Går rundt i sløyfe."""
    n = len(signal)
    t = np.arange(min(n, int(seconds * RATE))) / RATE
    tail = np.zeros(n)
    tail[: len(t)] = noise(len(t)) * np.exp(-t * 6.9 / seconds)
    tail = band(tail, 90, dark)
    tail /= np.sqrt((tail ** 2).sum())
    wet_signal = np.fft.irfft(np.fft.rfft(signal) * np.fft.rfft(tail), n)
    return (1 - wet) * signal + wet * wet_signal


def add(target, start, piece):
    """Legger en lyd inn i sløyfa. Det som stikker ut bak, fortsetter fra starten."""
    index = (int(start * RATE) + np.arange(len(piece))) % len(target)
    np.add.at(target, index, piece)


def slow(n, cycles, low=0.0, high=1.0):
    """Langsom bevegelse opp og ned som går et helt antall ganger rundt i sløyfa."""
    phase = rng.uniform(0, 2 * np.pi)
    wave_ = 0.5 + 0.5 * np.sin(2 * np.pi * cycles * np.arange(n) / n + phase)
    return low + (high - low) * wave_


def whole(freq, seconds):
    """Nærmeste tone som går opp i sløyfa, så den ikke klikker i skjøten."""
    return round(freq * seconds) / seconds


def save(name, signal, loop, level=0.8, kbps=96):
    signal = signal - signal.mean()
    if loop:
        pad = int(PAD * RATE)
        signal = np.concatenate([signal[-pad:], signal, signal[:pad]])
    else:
        fade = int(0.02 * RATE)
        signal[-fade:] *= np.linspace(1, 0, fade)
    signal = np.tanh(signal / np.percentile(np.abs(signal), 99.8) * 1.1) * level
    path = f'{OUT}/{name}.wav'
    with wave.open(path, 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes((np.clip(signal, -1, 1) * 32000).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-b:a', f'{kbps}k', f'{OUT}/{name}.mp3'], check=True)
    subprocess.run(['rm', path], check=True)


# --- Musikk ---

def morke(seconds=48):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for freq, gain in [(41.2, 1), (61.7, .7), (82.4, .5), (98, .3), (116.5, .22), (164.8, .12)]:
        for detune in (-0.13, 0, 0.17):
            f = whole(freq + detune, seconds)
            tone = sum(np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) / k ** 1.7 for k in range(1, 7))
            out += gain * tone * slow(n, int(rng.integers(1, 5)), 0.15, 1)
    wind = band(noise(n), 180, 700) * slow(n, 3) * slow(n, 5, 0.3, 1)
    out += 1.2 * wind / wind.std() * 0.35
    for start, freq in [(7, 311), (19, 293.7), (31, 329.6), (40, 233)]:
        s = times(7)
        cry = np.sin(2 * np.pi * freq * s + 2.5 * np.sin(2 * np.pi * 0.7 * s) * s / 7) * np.sin(np.pi * s / 7) ** 2
        add(out, start, 0.5 * cry)
    save('musikk-morke', room(out, 6, 0.6, 2200), True, 0.75, 112)


def spilledase(seconds=38.4):
    n = int(seconds * RATE)
    out = np.zeros(n)
    beat = 0.6
    a = [69, 76, 72, 76, 68, 76, 71, 76, 69, 77, 74, 77, 68, 74, 71, 64]
    b = [69, 72, 76, 81, 80, 76, 71, 68, 65, 69, 74, 77, 76, 71, 68, 63]
    for i, note in enumerate(a + b + a + b[:12] + [69, 0, 0, 0]):
        if not note:
            continue
        # Stemt litt skjevt, og tempoet haltar som om fjæra er sliten.
        freq = 440 * 2 ** ((note - 69 + rng.normal(0, 0.11)) / 12)
        s = times(2.6)
        ping = sum(g * np.sin(2 * np.pi * freq * k * s) * np.exp(-s * d)
                   for k, g, d in [(1, 1, 2.2), (2.76, .35, 5), (5.4, .16, 11), (8.9, .06, 20)])
        ping[: 90] *= np.linspace(0, 1, 90)
        add(out, i * beat + rng.normal(0, 0.022) + 0.05 * np.sin(i / 3), ping * rng.uniform(0.6, 1))
    hum = band(noise(n), 60, 240)
    out += 0.05 * hum / hum.std()
    save('musikk-spilledase', room(out, 3.5, 0.5, 5000), True, 0.7, 112)


def jakt(seconds=24):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    step = 0.375
    for i in range(int(seconds / step)):
        s = times(0.34)
        root = [41.2, 41.2, 43.65, 38.9][(i // 16) % 4]
        bass = np.sign(np.sin(2 * np.pi * root * s)) * 0.4 + np.sin(2 * np.pi * root * s)
        add(out, i * step, 0.7 * bass * np.exp(-s * 9))
        if i % 4 in (0, 1):
            k = times(0.4)
            add(out, i * step, 1.7 * np.sin(2 * np.pi * (45 * k + 6 * (1 - np.exp(-k * 28)))) * np.exp(-k * 11))
        if i % 8 in (3, 6):
            k = times(0.5)
            hit = sum(np.sin(2 * np.pi * f * k) for f in (417, 733, 1161, 1913)) * np.exp(-k * 13)
            add(out, i * step, 0.16 * hit)
        k = times(0.06)
        add(out, i * step, 0.12 * np.diff(noise(len(k) + 1)) * np.exp(-k * 90))
    for freq in (622.3, 659.3, 698.5):
        f = whole(freq, seconds)
        saw = sum(np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6)) / h for h in range(1, 9))
        tremolo = 0.6 + 0.4 * np.sin(2 * np.pi * whole(8, seconds) * t)
        out += 0.085 * saw * tremolo * slow(n, 2, 0, 1) ** 2
    save('musikk-jakt', room(out, 1.6, 0.25), True, 0.8, 112)


def radio(seconds=38.4):
    """En gammel, glad melodi som spilles et annet sted i bygget."""
    n = int(seconds * RATE)
    out = np.zeros(n)
    beat = 0.4
    chords = [(48, 64, 67, 71), (45, 60, 64, 67), (50, 65, 69, 72), (43, 59, 65, 69)] * 6
    tune = [79, 0, 76, 0, 74, 76, 72, 0, 0, 71, 69, 0, 77, 0, 76, 74, 71, 0, 74, 0, 67, 0, 0, 0]
    for bar, chord in enumerate(chords):
        for k in range(4):
            s = times(0.5)
            notes = chord[:1] if k % 2 == 0 else chord[1:]
            for note in notes:
                f = 440 * 2 ** ((note - 69) / 12)
                pluck = sum(np.sin(2 * np.pi * f * h * s) / h ** 1.5 for h in range(1, 5)) * np.exp(-s * 6)
                add(out, (bar * 4 + k) * beat, 0.35 * pluck)
        for k in range(4):
            note = tune[(bar * 4 + k) % len(tune)]
            if note:
                s = times(0.75)
                f = 440 * 2 ** ((note - 69) / 12)
                horn = sum(np.sin(2 * np.pi * f * h * s + 0.25 * np.sin(2 * np.pi * 5.5 * s)) / h for h in range(1, 6))
                add(out, (bar * 4 + k) * beat, 0.4 * horn * np.sin(np.pi * np.minimum(s / 0.75, 1)) ** 0.6)
    # Ujevn plate: farten svinger.
    position = np.arange(n) + 260 * np.sin(2 * np.pi * 21 * np.arange(n) / n) + 700 * np.sin(2 * np.pi * 4 * np.arange(n) / n)
    base = np.floor(position).astype(int)
    out = out[base % n] * (1 - position + base) + out[(base + 1) % n] * (position - base)
    crackle = np.where(rng.random(n) < 0.0004, noise(n) * 6, 0) + 0.12 * noise(n)
    out = band(out + 0.25 * crackle, 380, 2300)
    save('musikk-radio', room(out, 2.8, 0.55, 2600), True, 0.7, 112)


# --- Lyder som går hele tiden ---

def summing(seconds=6):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = sum(g * np.sin(2 * np.pi * f * t + rng.uniform(0, 6))
              for f, g in [(100, 1), (200, .55), (300, .4), (400, .16), (500, .22), (700, .12), (1100, .05), (2300, .03)])
    buzz = band(noise(n), 2500, 7000)
    out += 0.12 * buzz / buzz.std() * (0.5 + 0.5 * np.sin(2 * np.pi * 100 * t)) ** 3
    save('summing', out * slow(n, 3, 0.85, 1), True, 0.5)


def ild(seconds=10):
    n = int(seconds * RATE)
    rumble = band(noise(n), 45, 260)
    hiss = band(noise(n), 700, 5000)
    out = rumble / rumble.std() * slow(n, 7, .6, 1) * slow(n, 13, .7, 1) + 0.22 * hiss / hiss.std() * slow(n, 9, .4, 1)
    for _ in range(170):
        s = times(rng.uniform(0.004, 0.03))
        add(out, rng.uniform(0, seconds), noise(len(s)) * np.exp(-s * 250) * rng.exponential(2.2))
    save('ild', out, True, 0.7)


def vann(seconds=12):
    n = int(seconds * RATE)
    base = band(noise(n), 250, 1100)
    out = 0.5 * base / base.std() * slow(n, 4, .3, 1) * slow(n, 7, .4, 1)
    for _ in range(150):
        s = times(rng.uniform(0.04, 0.16))
        f = rng.uniform(280, 1100)
        blob = np.sin(2 * np.pi * (f * s + f * rng.uniform(1, 4) * s ** 2)) * np.sin(np.pi * s / s[-1]) ** 2
        add(out, rng.uniform(0, seconds), blob * rng.exponential(0.9))
    save('vann', room(out, 1.8, 0.4, 5000), True, 0.6)


def vind(seconds=16):
    n = int(seconds * RATE)
    out = np.zeros(n)
    for low, high, c in [(120, 380, 2), (350, 560, 3), (700, 860, 5)]:
        part = band(noise(n), low, high, 0.08)
        out += part / part.std() * slow(n, c, 0, 1) ** 1.6
    save('vind', room(out, 3, 0.4), True, 0.6)


def pust(seconds=9):
    n = int(seconds * RATE)
    out = np.zeros(n)
    for start, length, f, gain in [(0.2, 1.4, 1500, .7), (1.9, 1.9, 800, 1), (4.7, 1.5, 1600, .8), (6.5, 2.1, 760, 1)]:
        s = times(length)
        air = band(noise(len(s)), f * 0.5, f * 1.7, 0.2)
        rattle = 1 + 0.5 * np.sin(2 * np.pi * 27 * s + 3 * np.sin(2 * np.pi * 3 * s))
        add(out, start, gain * air / air.std() * rattle * np.sin(np.pi * s / length) ** 1.5)
    save('pust', room(out, 0.8, 0.2), True, 0.7)


# --- Lyder som kommer av og til ---

def once(seconds):
    return np.zeros(int(seconds * RATE))


def drypp():
    out = once(2.2)
    for start, f in [(0.02, 1150), (0.55, 980)]:
        s = times(0.09)
        add(out, start, np.sin(2 * np.pi * (f * s + 4200 * s ** 2)) * np.exp(-s * 45))
    save('drypp', room(out, 1.6, 0.6, 7000), False, 0.7)


def skritt():
    out = once(4.2)
    for i in range(6):
        s = times(0.22)
        thud = np.sin(2 * np.pi * (62 * s + 2 * (1 - np.exp(-s * 50)))) * np.exp(-s * 24)
        scrape = band(noise(len(s)), 300, 2400) * np.exp(-s * 32)
        add(out, 0.1 + i * 0.58 + rng.normal(0, 0.03), (thud + 0.5 * scrape / scrape.std() * 0.35) * rng.uniform(.8, 1.1))
    save('skritt', room(out, 0.9, 0.3, 2500), False, 0.8)


def metall():
    out = once(4)
    s = times(3)
    hit = sum(g * np.sin(2 * np.pi * f * s) * np.exp(-s * d) for f, g, d in
              [(187, 1, 2), (412, .8, 2.6), (683, .6, 3), (1109, .5, 4), (1733, .3, 6), (2791, .2, 9), (4120, .1, 14)])
    hit[: 2000] += noise(2000) * np.exp(-np.arange(2000) / 250) * 1.5
    add(out, 0.02, hit)
    save('metall', room(out, 3, 0.45, 5000), False, 0.85)


def piping():
    s = times(2.8)
    freq = 1250 + 380 * np.sin(2 * np.pi * 0.42 * s) + 90 * np.sin(2 * np.pi * 7 * s) + 260 * s
    phase = 2 * np.pi * np.cumsum(freq) / RATE
    rough = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * np.cumsum(34 + 16 * np.sin(2 * np.pi * 0.6 * s)) / RATE))
    out = (np.sin(phase) + .5 * np.sin(2 * phase) + .3 * np.sin(3.02 * phase)) * rough * np.sin(np.pi * s / 2.8) ** 0.7
    save('piping', room(np.concatenate([out, once(1)]), 2, 0.45, 6000), False, 0.6)


def banking():
    out = once(2.6)
    for start, gain in [(0.05, .8), (0.42, .9), (0.79, 1.15)]:
        s = times(0.3)
        add(out, start, gain * (np.sin(2 * np.pi * 88 * s) * np.exp(-s * 22) + .6 * np.sin(2 * np.pi * 171 * s) * np.exp(-s * 34)
                                + .15 * noise(len(s)) * np.exp(-s * 120)))
    save('banking', room(out, 1.1, 0.35, 1800), False, 0.9)


def hvisking():
    """Hvisking uten ord. Ingen ekte stemme er brukt."""
    out = once(4.4)
    start = 0.1
    vowels = [(700, 1200), (350, 2100), (450, 900), (320, 800), (560, 1700)]
    while start < 3.3:
        s = times(rng.uniform(0.1, 0.26))
        a, b = vowels[rng.integers(len(vowels))]
        air = noise(len(s))
        vowel = band(air, a * .85, a * 1.2, .06) + .8 * band(air, b * .9, b * 1.12, .05) + .25 * band(air, 3000, 6500)
        add(out, start, vowel / vowel.std() * np.clip(np.sin(np.pi * s / s[-1]), 0, 1) ** .8 * rng.uniform(.5, 1))
        if rng.random() < .5:
            k = times(rng.uniform(.06, .15))
            hiss = band(noise(len(k)), 4500, 9000)
            add(out, start + s[-1] * .9, .8 * hiss / hiss.std() * np.sin(np.pi * k / k[-1]))
        start += s[-1] + (rng.uniform(.25, .5) if rng.random() < .25 else rng.uniform(0, .06))
    save('hvisking', room(out, 1.5, 0.35, 7000), False, 0.6)


def knirk():
    s = times(2.6)
    rate = 24 + 46 * np.sin(np.pi * s / 2.6) ** 2 + 9 * np.sin(2 * np.pi * 1.7 * s)
    ticks = (np.diff(np.floor(np.cumsum(rate) / RATE), prepend=0) > 0).astype(float)
    k = times(0.05)
    body = sum(g * np.sin(2 * np.pi * f * k) * np.exp(-k * d) for f, g, d in [(430, 1, 90), (910, .8, 110), (1620, .5, 150)])
    out = np.convolve(ticks, body)[: len(s)] * np.sin(np.pi * s / 2.6) ** .5
    save('knirk', room(np.concatenate([out, once(.8)]), 1.6, 0.4, 4500), False, 0.7)


def torden():
    s = times(6)
    out = band(noise(len(s)), 25, 130, .3)
    out = out / out.std() * (np.exp(-s * .75) * (1 - np.exp(-s * 9))) * (0.65 + 0.35 * np.sin(2 * np.pi * 1.3 * s + 1))
    save('torden', room(out, 5, 0.4, 500), False, 0.9)


def portal(seconds=8):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for freq in (110, 164.8, 220.6, 331, 441.5):
        for detune in (-0.5, 0.5):
            tone = np.sin(2 * np.pi * whole(freq + detune, seconds) * t + 1.5 * np.sin(2 * np.pi * whole(0.5, seconds) * t))
            out += tone * slow(n, int(rng.integers(2, 6)), 0.1, 1)
    air = band(noise(n), 600, 2600) * slow(n, 4, 0.2, 1)
    save('portal', room(out + 0.9 * air / air.std(), 2.5, 0.5, 5000), True, 0.6)


def fall():
    s = times(1.6)
    air = band(noise(len(s)), 150, 1500)
    drop = np.sin(2 * np.pi * (240 * s - 65 * s ** 2))
    out = (air / air.std() + 0.5 * drop) * np.sin(np.pi * np.minimum(s / 1.6, 1)) ** 1.5
    save('fall', room(np.concatenate([out, once(0.8)]), 1.8, 0.4, 2500), False, 0.7)


for make in (morke, spilledase, jakt, radio, summing, ild, vann, vind, pust, drypp, skritt, metall, piping,
             banking, hvisking, knirk, torden, portal, fall):
    make()
    print(make.__name__)
