"""Lager musikken og lydene til rombyggeren. Alt er regnet ut her, så vi eier lydene selv.

Trenger numpy og ffmpeg. Kjør: python lyder.py ../lyd [navn ...]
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


def vifte(seconds=6):
    """En stor, treg vifte i veggen: luft som hakkes opp av fem blader, og et lager som er litt slitt."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    chop = (0.5 + 0.5 * np.cos(2 * np.pi * 3 * t)) ** 2          # bladene går forbi tre ganger i sekundet
    air = band(noise(n), 120, 900)
    out = air / air.std() * (0.35 + 0.9 * chop)
    out += 0.5 * sum(g * np.sin(2 * np.pi * f * t) for f, g in [(48, 1), (96, .6), (144, .25)])
    for k in range(4):                                            # lageret knirker én gang per runde
        s = times(0.2)
        add(out, k * 1.5 + 0.2, 0.35 * np.sin(2 * np.pi * (410 - 300 * s) * s) * np.sin(np.pi * s / 0.2) ** 2)
    save('vifte', room(out, 1.2, 0.25, 2500), True, 0.6, 80)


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


# --- Musikk som følger faren, og lydene til oppdraget ---

def string(freq, seconds, n, t, wobble=0.0):
    f = whole(freq, seconds)
    return sum(np.sin(2 * np.pi * f * h * t + wobble * np.sin(2 * np.pi * whole(5.3, seconds) * t) + rng.uniform(0, 6)) / h for h in range(1, 9))


def puls(seconds=32):
    """Hjerteslag og en bass som kryper oppover."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    beat = 0.8
    for i in range(int(seconds / beat)):
        k = times(0.45)
        thump = np.sin(2 * np.pi * (43 * k + 3.2 * (1 - np.exp(-k * 32)))) * np.exp(-k * 9)
        add(out, i * beat, 1.5 * thump)
        add(out, i * beat + 0.24, 0.95 * thump)
        if i % 4 == 3:
            s = times(0.5)
            add(out, i * beat + 0.4, 0.2 * band(noise(len(s)), 2500, 7000) * np.exp(-s * 16))
    for bar, root in enumerate([55, 58.27, 61.74, 65.41]):
        s = times(8)
        out_ = sum(np.sin(2 * np.pi * root * h * s) / h ** 1.4 for h in range(1, 8)) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.5 * s)) ** 2
        add(out, bar * 8, 0.42 * out_ * np.sin(np.pi * s / 8) ** 0.5)
    save('musikk-puls', room(out, 2.2, 0.3, 2500), True, 0.8, 96)


def uro(seconds=40):
    """Skjeve strykere som ligger for tett, og som gnisser mer og mer."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for freq, c in [(220, 1), (233.1, 2), (246.9, 3), (311.1, 2), (329.6, 1), (466.2, 3), (493.9, 2)]:
        out += 0.12 * string(freq, seconds, n, t, 0.6) * slow(n, c, 0, 1) ** 2
    for start in (4, 13, 22, 32):
        s = times(5.5)
        rise = np.cumsum(330 * 2 ** (s / 5.5 * 1.1)) / RATE
        cry = sum(np.sin(2 * np.pi * rise * h * d) / h for h in (1, 2, 3) for d in (1, 1.059))
        add(out, start, 0.17 * cry * (s / 5.5) ** 2 * np.clip((5.5 - s) * 12, 0, 1))
        k = times(1.4)
        hit = band(noise(len(k)), 30, 220) * np.exp(-k * 4)
        add(out, start + 5.5, 1.1 * hit / hit.std() * 0.5)
    save('musikk-uro', room(out, 4, 0.5, 4500), True, 0.75, 96)


def kor(seconds=36):
    """Et kor uten ord. Stemmene er regnet ut, ingen har sunget."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    chords = [(110, 130.8, 164.8), (103.8, 130.8, 155.6), (116.5, 138.6, 174.6), (98, 123.5, 146.8)]
    for i, chord in enumerate(chords):
        s = times(10.5)
        voice = np.zeros(len(s))
        for f in chord + tuple(2 * f for f in chord):
            for d in (-0.6, 0.1, 0.7):
                phase = 2 * np.pi * (f + d) * s + 0.5 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * s)
                voice += sum(np.sin(phase * h + rng.uniform(0, 6)) / h for h in range(1, 14))
        vowel = band(voice, 280, 480, .1) + .7 * band(voice, 750, 950, .08) + .2 * band(voice, 2300, 2900, .08)
        add(out, i * 9 - 0.7 if i else seconds - 0.7, vowel / vowel.std() * np.sin(np.pi * s / 10.5) ** 1.2)
    save('musikk-kor', room(out, 5, 0.6, 3500), True, 0.7, 96)


def romskip(seconds=44):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for freq, gain in [(36.7, 1), (55, .7), (73.4, .5), (77.8, .35)]:
        f = whole(freq, seconds)
        out += gain * sum(np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6)) / h ** 1.3 for h in range(1, 9)) * slow(n, int(rng.integers(2, 6)), .25, 1)
    for i in range(int(seconds / 2.75)):
        s = times(1.8)
        f = [880, 932.3, 1244.5, 1318.5][int(rng.integers(4))]
        ping = np.sin(2 * np.pi * f * s + 3 * np.exp(-s * 6) * np.sin(2 * np.pi * f * 1.41 * s)) * np.exp(-s * 4)
        add(out, i * 2.75, 0.3 * ping)
    scan = band(noise(n), 900, 2600) * np.clip(np.sin(2 * np.pi * whole(0.18, seconds) * t), 0, 1) ** 4
    out += 0.5 * scan / scan.std()
    for i in range(int(seconds / 0.55)):
        k = times(0.2)
        add(out, i * 0.55, 0.55 * np.sin(2 * np.pi * 58 * k) * np.exp(-k * 22) * (1 if i % 8 in (0, 3, 6) else .3))
    save('musikk-romskip', room(out, 4.5, 0.5, 4000), True, 0.75, 96)


def bum(seconds=38.4):
    """En barnesang som er stemt feil, over en bass som ikke hører hjemme der."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    tune = [72, 0, 76, 0, 79, 0, 76, 0, 77, 76, 74, 0, 71, 0, 0, 0, 72, 0, 76, 0, 80, 0, 76, 0, 77, 75, 74, 0, 67, 0, 0, 0]
    for i in range(int(seconds / 0.3)):
        note = tune[i % 32]
        if not note:
            continue
        s = times(1.5)
        f = 440 * 2 ** ((note - 69 + rng.normal(0, 0.16)) / 12)
        add(out, i * 0.3 + rng.normal(0, .015), 0.5 * (np.sin(2 * np.pi * f * s) + .3 * np.sin(2 * np.pi * 3.01 * f * s) * np.exp(-s * 6)) * np.exp(-s * 3.4))
    for freq in (49, 51.9):
        out += 0.4 * sum(np.sin(2 * np.pi * whole(freq, seconds) * h * t) / h ** 1.5 for h in range(1, 7)) * slow(n, 3, .2, 1)
    wind = band(noise(n), 200, 900) * slow(n, 4, .1, 1)
    out += 0.3 * wind / wind.std()
    save('musikk-bum', room(out, 4, 0.5, 3500), True, 0.7, 96)


def sol(seconds=38.4):
    """Den samme barnesangen som i bum, men riktig stemt, med ukulele og fugler. Den spilles til sola går ned."""
    n = int(seconds * RATE)
    out = np.zeros(n)
    hz = lambda note: 440 * 2 ** ((note - 69) / 12)
    tune = [72, 0, 76, 0, 79, 0, 76, 0, 77, 76, 74, 0, 71, 0, 0, 0, 72, 0, 76, 0, 79, 0, 84, 0, 83, 79, 77, 74, 72, 0, 0, 0]
    chords = [(60, 64, 67, 72), (57, 60, 64, 69), (65, 69, 72, 77), (55, 62, 65, 71), (60, 64, 67, 72), (57, 60, 64, 69), (55, 62, 65, 71), (60, 64, 67, 72)]
    for i in range(int(seconds / 0.3)):
        s = times(1.6)
        note = tune[i % 32]
        if note:
            f = hz(note + 12)
            add(out, i * .3, .42 * (np.sin(2 * np.pi * f * s) + .35 * np.sin(2 * np.pi * 2.76 * f * s) * np.exp(-s * 9)) * np.exp(-s * 4))
        chord = chords[(i // 4) % 8]
        if i % 4 in (0, 2, 3):
            for j, c in enumerate(chord if i % 4 != 2 else chord[::-1]):
                f = hz(c)
                add(out, i * .3 + j * .012, .17 * sum(np.sin(2 * np.pi * f * h * s) / h ** 1.6 * np.exp(-s * (4 + 2 * h)) for h in range(1, 7)))
        if i % 4 == 0:
            f = hz(chord[0] - 12)
            add(out, i * .3, .5 * np.sin(2 * np.pi * f * s) * np.exp(-s * 5))
    for _ in range(26):
        at, f, turns = rng.uniform(0, seconds), rng.uniform(2600, 4300), rng.integers(2, 6)
        for k in range(turns):
            s = times(.09)
            add(out, at + k * .13, .07 * np.sin(2 * np.pi * np.cumsum(f + 900 * np.sin(np.pi * s / .09) * (1 if k % 2 else -1)) / RATE) * np.sin(np.pi * s / .09))
    save('musikk-sol', room(out, 1.6, 0.2, 7000), True, 0.7, 96)


def jakt2(seconds=19.2):
    """Raskere og villere enn jakt."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    step = 0.15
    for i in range(int(seconds / step)):
        s = times(0.2)
        root = [36.7, 36.7, 38.9, 34.6][(i // 32) % 4] * (2 if i % 3 == 0 else 1)
        saw = 2 * ((root * s) % 1) - 1
        add(out, i * step, 0.55 * np.tanh(3 * saw) * np.exp(-s * 13))
        if i % 4 == 0 or i % 16 in (6, 14, 15):
            k = times(0.35)
            add(out, i * step, 1.8 * np.sin(2 * np.pi * (46 * k + 7 * (1 - np.exp(-k * 30)))) * np.exp(-k * 12))
        if i % 8 == 4:
            k = times(0.3)
            snare = band(noise(len(k)), 400, 6000)
            add(out, i * step, 0.75 * snare / snare.std() * np.exp(-k * 19) * .6)
    for bar in range(4):
        s = times(4.8)
        siren = np.cumsum(520 + 210 * np.sin(2 * np.pi * (0.4 + bar * 0.2) * s)) / RATE
        add(out, bar * 4.8, 0.16 * sum(np.sin(2 * np.pi * siren * h * d) / h for h in (1, 2, 3) for d in (1, 1.06)) * np.sin(np.pi * s / 4.8))
    save('musikk-jakt2', room(out, 1.3, 0.22), True, 0.85, 96)


def hjem(seconds=36):
    """Slutten. Den eneste musikken i spillet som er i dur."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for i, chord in enumerate([(130.8, 196, 329.6), (110, 220, 329.6), (87.3, 220, 349.2), (98, 246.9, 392), (130.8, 261.6, 392), (130.8, 329.6, 523.3)]):
        s = times(7.5)
        pad = sum(np.sin(2 * np.pi * f * h * (1 + d) * s) / h ** 1.6 for f in chord for h in range(1, 7) for d in (-.002, .0015))
        add(out, i * 6, 0.25 * pad * np.sin(np.pi * s / 7.5) ** .8)
        for k in range(8):
            r = times(2)
            f = chord[k % 3] * (2 if k % 2 else 4)
            add(out, i * 6 + k * .75, 0.16 * np.sin(2 * np.pi * f * r) * np.exp(-r * 2.4))
    save('musikk-hjem', room(out, 4, 0.5, 6000), True, 0.75, 96)


def bit():
    out = once(2.6)
    for i, f in enumerate([523.3, 698.5, 932.3, 1396.9]):
        s = times(1.8)
        add(out, i * .09, (np.sin(2 * np.pi * f * s + 2 * np.exp(-s * 5) * np.sin(2 * np.pi * f * 2.76 * s))) * np.exp(-s * 3.2))
    save('bit', room(out, 2.2, .5, 8000), False, .7)


def liv():
    out = once(2.8)
    for at, loud in [(0, 1), (.24, .7)]:  # to hjerteslag
        s = times(.5)
        add(out, at, 2.4 * loud * np.sin(2 * np.pi * np.cumsum(46 + 60 * np.exp(-s * 30)) / RATE) * np.exp(-s * 11))
    for i, f in enumerate([220, 277.2, 329.6, 440]):
        s = times(1.8)
        add(out, .5 + i * .12, .5 * np.sin(2 * np.pi * f * s) * np.exp(-s * 2) * (1 - np.exp(-s * 40)))
    save('liv', room(out, 2.4, .5, 5000), False, .75)


def nokkel():
    out = once(5)
    s = times(2.2)
    add(out, 0, sum(np.sin(2 * np.pi * np.cumsum(f * 2 ** (s / 2.2 * 2)) / RATE) for f in (110, 138.6, 164.8)) * (s / 2.2) ** 2)
    k = times(2.6)
    add(out, 2.2, 2.6 * sum(np.sin(2 * np.pi * f * k) * np.exp(-k * d) for f, d in [(65, 3), (440, 2), (554.4, 2), (659.3, 2), (1318.5, 3)]))
    save('nokkel', room(out, 3, .45, 6000), False, .85)


def felt(seconds=6):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = sum(g * np.sin(2 * np.pi * whole(f, seconds) * t) for f, g in [(120, 1), (121, .8), (240, .4), (361, .25), (720, .1)])
    spark = band(noise(n), 3000, 8000) * slow(n, 7, 0, 1) ** 3
    save('felt', out + .25 * spark / spark.std(), True, .5)


def feltav():
    s = times(2.6)
    f = 420 * np.exp(-s * 1.7) + 28
    out = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(f) / RATE)) * np.exp(-s * .9)
    crack = band(noise(len(s)), 1500, 8000) * np.exp(-s * 5) * (rng.random(len(s)) < .2)
    save('feltav', room(np.concatenate([out + 1.4 * crack, once(1)]), 2.5, .4, 4000), False, .85)


def alarm():
    out = once(4)
    for i in range(3):
        s = times(.9)
        f = 390 - 110 * s / .9
        add(out, i * 1.15, np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / RATE)) * np.sin(np.pi * s / .9) ** .3)
    save('alarm', room(out, 2.2, .45, 2600), False, .75)


def stot():
    out = once(4)
    s = times(2.6)
    brass = sum(np.sin(2 * np.pi * f * h * s * (1 + .004 * np.exp(-s * 8))) / h for f in (55, 58.3, 77.8, 116.5) for h in range(1, 12))
    add(out, .02, brass * np.exp(-s * 1.6) * (1 - np.exp(-s * 60)))
    boom = band(noise(len(s)), 25, 140) * np.exp(-s * 3)
    add(out, .02, 3.5 * boom / boom.std())
    save('stot', room(out, 3.2, .4, 3500), False, .9)


def pod(seconds=26):
    s = times(seconds)
    rumble = band(noise(len(s)), 28, 210)
    hiss = band(noise(len(s)), 500, 3800)
    power = np.clip(s / 4, 0, 1) ** 2 * np.clip((seconds - s) / 9, 0, 1)
    turbine = np.sin(2 * np.pi * np.cumsum(70 + 260 * np.clip(s / 7, 0, 1) ** 1.5) / RATE)
    out = power * (rumble / rumble.std() + .22 * hiss / hiss.std() + .35 * turbine)
    save('pod', out, False, .85)


def arena(seconds=32):
    """Krigstrommer, dype horn og et kor av noe som ikke er mennesker."""
    n = int(seconds * RATE)
    out = np.zeros(n)
    beat = .5
    for i in range(int(seconds / beat * 2)):
        step = i % 16
        hard = {0: 1, 3: .6, 6: .8, 8: 1, 10: .5, 11: .5, 14: .75}.get(step, 0)
        if (i // 16) % 4 == 3 and step >= 8:
            hard = .55 + .05 * (step - 8)
        if not hard:
            continue
        s = times(1.1)
        skin = np.sin(2 * np.pi * (52 * s + 5 * (1 - np.exp(-s * 28)))) * np.exp(-s * 5.5)
        slap = band(noise(len(s)), 150, 1500)
        add(out, i * beat / 2 + rng.normal(0, .004), hard * (1.9 * skin + .35 * slap / slap.std() * np.exp(-s * 38)))
    for bar, root in enumerate([36.7, 36.7, 34.6, 41.2, 36.7, 36.7, 43.7, 34.6]):
        s = times(4.4)
        shape = np.clip(s / 1.2, 0, 1) * np.clip((4.4 - s) / 1.4, 0, 1)
        horn = sum(np.sin(2 * np.pi * root * k * h * s + .5 * h) / h ** 1.2 for k in (1, 1.5, 2) for h in range(1, 8))
        add(out, bar * 4, .22 * horn * shape)
        voice = band(noise(len(s)), root * 5.6, root * 6.4, .04)
        add(out, bar * 4, .3 * voice / voice.std() * shape)
    save('musikk-arena', room(out, 3.4, .35, 3000), True, .85, 96)


def jubel(seconds=5):
    """Tilskuerne på tribunen. Hundrevis av strupelyder oppå hverandre."""
    s = times(seconds)
    out = np.zeros(len(s))
    for _ in range(70):
        start, long = rng.uniform(0, 1.6), rng.uniform(1, 3.2)
        k = times(long)
        f = rng.uniform(85, 260) * (1 + .18 * np.sin(np.pi * k / long) + .02 * np.sin(2 * np.pi * rng.uniform(5, 11) * k))
        phase = 2 * np.pi * np.cumsum(f) / RATE
        voice = sum(np.sin(phase * h) / h ** .8 for h in range(1, 9)) * (1 + .5 * np.sin(2 * np.pi * rng.uniform(18, 34) * k))
        i = int(start * RATE)
        piece = (voice * np.sin(np.pi * k / long) ** .7 * rng.uniform(.3, 1))[: len(out) - i]
        out[i: i + len(piece)] += piece
    air = band(noise(len(s)), 300, 2500) * np.sin(np.pi * s / seconds)
    save('jubel', room(band(out, 90, 2200) + 2.5 * air / air.std(), 2.2, .6, 2500), False, .7)


def throats(seconds, many, length, start, pitch, vowels, rough=(18, 34)):
    """Mange struper som ikke er helt menneskelige. pitch(u) er tonehøyden og vowels(u) hvilke toner munnen slipper gjennom, der u går fra 0 til 1."""
    n = int(seconds * RATE)
    out = np.zeros(n)
    for _ in range(many):
        long = rng.uniform(*length)
        k = times(long)
        u = k / long
        f = rng.choice([75, 95, 125, 170, 230]) * rng.uniform(.88, 1.13) * pitch(u) * (1 + .015 * np.sin(2 * np.pi * rng.uniform(4, 8) * k))
        phase = 2 * np.pi * np.cumsum(f) / RATE
        voice = np.zeros(len(k))
        for h in range(1, 22):
            loud = sum(g * np.exp(-((h * f - c) / w) ** 2) for c, w, g in vowels(u)) + .015
            voice += np.sin(phase * h + rng.uniform(0, 6.3)) * loud / h ** .35
        voice *= 1 + .55 * np.sin(2 * np.pi * rng.uniform(*rough) * k)
        voice += .25 * band(noise(len(k)), 500, 2600) * voice.std()
        shape = np.minimum(1, u / .12) * np.minimum(1, (1 - u) / .45) ** 1.3
        add(out, rng.uniform(*start), voice * shape * rng.uniform(.25, 1))
    return out


def gisp2():
    """Tilskuerne trekker pusten: «åååh»."""
    out = throats(3, 60, (.8, 1.6), (0, .22), lambda u: 1 + .28 * np.sin(np.pi * u) - .15 * u, lambda u: [(430, 130, 1), (760, 170, .7)])
    save('publikum-gisp', room(out, 2, .5, 2600), False, .7)


def buing():
    """De er misfornøyde, og trekker det ut."""
    out = throats(4.6, 75, (1.6, 3), (0, .8), lambda u: 1.05 - .22 * u, lambda u: [(300, 90, 1), (640, 120, .35)], (9, 20))
    save('publikum-buu', room(out, 2.2, .5, 1900), False, .7)


def bra():
    """Et kort brøl når noe faller."""
    out = throats(3.8, 80, (.9, 2.2), (0, .5), lambda u: 1 + .35 * np.sin(np.pi * np.sqrt(u)), lambda u: [(680, 170, 1), (1150, 220, .8), (2500, 400, .2)], (24, 48))
    s = times(3.8)
    claps = np.zeros(len(s))
    for _ in range(260):
        k = times(.03)
        add(claps, rng.uniform(.15, 3) ** 1.0, band(noise(len(k)), 700, 3200) * np.exp(-k * 160) * rng.uniform(.3, 1))
    claps *= np.clip((3.4 - s) / 2, 0, 1)
    save('publikum-bra', room(out / out.std() + .5 * claps / claps.std(), 2.2, .5, 3200), False, .75)


def sorl(seconds=14):
    """Hundrevis som mumler og venter, i sløyfe."""
    out = throats(seconds, 260, (.35, 1.3), (0, seconds), lambda u: 1 + .12 * np.sin(5 * u), lambda u: [(380 + 160 * np.sin(6 * u), 130, 1), (900, 260, .3)], (12, 30))
    save('publikum-sorl', room(out, 2.6, .6, 1500), True, .6)


def sandbrudd(seconds=2.4):
    """Noe graver seg opp av sanden."""
    s = times(seconds)
    deep = np.sin(2 * np.pi * np.cumsum(38 + 14 * np.sin(2 * np.pi * 3.1 * s)) / RATE) * np.exp(-((s - .5) / .6) ** 2)
    grit = band(noise(len(s)), 900, 6500) * (np.exp(-((s - .35) / .22) ** 2) + .5 * np.exp(-np.maximum(s - .5, 0) * 2.6) * (s > .4))
    grit *= .6 + .4 * np.abs(band(noise(len(s)), 3, 25)) / .02 * .02
    thud = band(noise(len(s)), 60, 320) * np.exp(-((s - .32) / .16) ** 2)
    save('sandbrudd', room(1.2 * deep + .9 * grit / grit.std() * .3 + .9 * thud / thud.std() * .4, 1.2, .25, 3000), False, .85)


def knapp():
    s = times(.35)
    out = np.sin(2 * np.pi * 190 * s) * np.exp(-s * 60) + .5 * np.sin(2 * np.pi * 880 * s) * np.exp(-s * 14) + .3 * np.sin(2 * np.pi * 1320 * s) * np.exp(-s * 18)
    save('knapp', out, False, .7)


def hyper(seconds=11):
    s = times(seconds)
    up = np.clip(s / 1.6, 0, 1)
    whine = np.sin(2 * np.pi * np.cumsum(120 + 900 * up ** 3) / RATE) * np.exp(-((s - 1.2) / .7) ** 2)
    boom = np.sin(2 * np.pi * (34 * s + 9 * (1 - np.exp(-np.maximum(s - 1.7, 0) * 5)))) * np.exp(-np.maximum(s - 1.7, 0) * 1.1) * (s > 1.7)
    rush = band(noise(len(s)), 120, 1400) * np.clip((s - 1.4) / .6, 0, 1) * np.clip((seconds - s) / 2, 0, 1)
    save('hyper', .5 * whine + 1.6 * boom + .5 * rush / rush.std(), False, .85)


def skog(seconds=24):
    """Natt i skogen: vind i grantoppene, gresshopper og en ugle langt borte."""
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    wind = band(noise(n), 160, 900)
    out = .9 * wind / wind.std() * slow(n, 3, .25, 1) * slow(n, 7, .6, 1)
    for f, rate, gain in [(4100, 22, .16), (4650, 27, .1), (3700, 18, .1)]:
        chirp = np.clip(np.sin(2 * np.pi * whole(rate, seconds) * s), 0, 1) ** 2 * (np.sin(2 * np.pi * whole(.9 + rate / 90, seconds) * s) > -.2)
        out += gain * np.sin(2 * np.pi * whole(f, seconds) * s) * chirp
    for at, f in [(5, 392), (6.1, 392), (6.55, 370), (17, 340), (18.1, 340), (18.55, 322)]:
        k = times(.42)
        add(out, at, 1.1 * np.sin(2 * np.pi * f * k + 1.2 * np.sin(2 * np.pi * 5 * k)) * np.sin(np.pi * k / .42) ** 1.5)
    save('musikk-skog', room(out, 3, .3, 3500), True, .6, 96)


def lobby(seconds=51.2):
    """Sakte og koselig, som i en hotellheis midt på natta. Et par steder er akkorden helt feil."""
    n = int(seconds * RATE)
    out = np.zeros(n)
    beat = .8
    pitch = lambda note: 440 * 2 ** ((note - 69) / 12)
    chords = [(38, 65, 69, 72, 76), (43, 65, 69, 71, 76), (36, 64, 67, 71, 74), (45, 61, 67, 70, 76),
              (38, 65, 69, 72, 76), (43, 65, 68, 71, 76), (36, 64, 67, 71, 74), (42, 60, 64, 66, 70)]
    tune = {0: [(0, 81), (1.5, 79), (2, 76)], 1: [(.5, 77), (2, 74)], 2: [(0, 76), (2.5, 71), (3, 74)], 3: [(1, 73)],
            4: [(0, 81), (1.5, 84), (2.5, 83)], 5: [(0, 80), (2, 76)], 6: [(0, 79), (1.5, 76), (2, 74)], 7: [(1, 78), (3, 72)]}

    def bell(note, length, bite):  # et mykt elektrisk piano
        s = times(length)
        f = pitch(note)
        return np.sin(2 * np.pi * f * s + bite * np.exp(-s * 5) * np.sin(2 * np.pi * f * s) + .12 * np.sin(2 * np.pi * f * 14 * s) * np.exp(-s * 22)) * np.exp(-s * 1.5) * np.clip(s / .008, 0, 1) * np.clip((length - s) / .1, 0, 1)

    for bar in range(16):
        chord = chords[bar % 8]
        for at in (0, 1.5, 2.5) if bar % 2 else (0, 2.5):
            for k, note in enumerate(chord[1:]):
                add(out, (bar * 4 + at) * beat + .014 * k, .2 * bell(note, 2.4, 1.1))
        for at, up in [(0, 0), (1.5, 7), (2, 0), (3, 12)]:
            s = times(.9)
            f = pitch(chord[0] + up)
            add(out, (bar * 4 + at) * beat, .5 * (np.sin(2 * np.pi * f * s) + .3 * np.sin(4 * np.pi * f * s)) * np.exp(-s * 3.4) * np.clip(s / .01, 0, 1))
        for k in range(8):
            s = times(.16)
            brush = band(noise(len(s)), 3500, 9000) * np.exp(-s * (18 if k % 4 == 2 else 40))
            add(out, (bar * 4 + k / 2 + (.08 if k % 2 else 0)) * beat, (.05 if k % 4 == 2 else .025) * brush / brush.std() * .5)
        for at, note in tune[bar % 8] if bar >= 4 else []:
            add(out, (bar * 4 + at) * beat, .34 * bell(note, 2.6, 1.8))
    # Båndet er slitt, så tonen siger litt.
    t = np.arange(n)
    position = t + 90 * np.sin(2 * np.pi * 34 * t / n) + 420 * np.sin(2 * np.pi * 3 * t / n)
    base = np.floor(position).astype(int)
    out = out[base % n] * (1 - position + base) + out[(base + 1) % n] * (position - base)
    hiss = band(noise(n), 1500, 6000)
    save('musikk-lobby', room(out + .012 * hiss / hiss.std(), 2.2, .28, 3800), True, .6, 112)


def steg():
    out = once(.6)
    for at, gain in [(.02, 1), (.13, .6)]:
        k = times(.22)
        crunch = band(noise(len(k)), 500, 5200) * np.abs(band(noise(len(k)), 20, 160)) ** .7
        thud = np.sin(2 * np.pi * 70 * k) * np.exp(-k * 40)
        add(out, at, gain * (crunch / crunch.std() * np.exp(-k * 17) * .5 + 1.1 * thud))
    save('steg', out, False, .5)


def ufo(seconds=31):
    """Den kommer nærmere, blir hengende over deg, og løfter."""
    s = times(seconds)
    near = np.clip(s / 11, 0, 1) ** 2 * np.clip((seconds - s) / 2.5, 0, 1)
    wobble = 1 + .035 * np.sin(2 * np.pi * np.cumsum(2.2 + 3 * np.clip((s - 11) / 14, 0, 1)) / RATE)
    phase = 2 * np.pi * np.cumsum((62 + 40 * np.clip((s - 14) / 15, 0, 1) ** 2) * wobble) / RATE
    hum = sum(np.sin(phase * h) / h ** 1.1 for h in (1, 2, 3, 4.02, 6.01))
    air = band(noise(len(s)), 60, 420)
    song = np.sin(phase * 8 + 3 * np.sin(2 * np.pi * .7 * s)) * np.clip((s - 8) / 6, 0, 1)
    save('ufo', room(near * (hum + .7 * air / air.std() + .16 * song), 3, .3, 3000), False, .85)


def straale():
    s = times(5)
    zap = np.sin(2 * np.pi * np.cumsum(180 + 1500 * np.exp(-s * 5)) / RATE) * np.exp(-s * 2.2)
    boom = np.sin(2 * np.pi * (38 * s + 7 * (1 - np.exp(-s * 9)))) * np.exp(-s * 1.2)
    glitter = sum(np.sin(2 * np.pi * f * s + 2 * np.sin(2 * np.pi * r * s)) for f, r in [(1244, 3.1), (1661, 2.3), (2217, 4.2)]) * np.clip(s / .5, 0, 1) * np.exp(-s * .9)
    save('straale', room(.6 * zap + 1.5 * boom + .14 * glitter, 3, .45, 6000), False, .85)


def ras(seconds=7):
    """Arenaen løser seg opp: et digitalt hyl, og så steinene."""
    s = times(seconds)
    glitch = np.sign(np.sin(2 * np.pi * np.cumsum(60 + 900 * (np.sin(2 * np.pi * 7 * s) > .4) * np.exp(-s)) / RATE)) * np.exp(-s * 1.7)
    low = band(noise(len(s)), 25, 130) * np.clip(s / .4, 0, 1) * np.exp(-s * .5)
    out = .25 * band(glitch, 60, 3500) + 1.6 * low / low.std() * .35
    for _ in range(60):
        k = times(rng.uniform(.15, .6))
        hit = band(noise(len(k)), 60, rng.uniform(400, 1800)) * np.exp(-k * rng.uniform(9, 22))
        i = int(rng.uniform(.5, 4.6) * RATE)
        piece = (hit / hit.std() * rng.uniform(.1, .5))[: len(s) - i]
        out[i: i + len(piece)] += piece
    save('ras', room(out, 3, .4, 3000), False, .9)


def gjennom(seconds=4):
    """Gjennom en portal: et sug innover, et dunk, og en stripe av klokker."""
    s = times(seconds)
    suck = band(noise(len(s)), 200, 5000) * np.clip(s / .85, 0, 1) ** 3 * (s < .85)
    boom = np.where(s > .8, np.sin(2 * np.pi * (34 * (s - .8) + 9 * (1 - np.exp(-(s - .8) * 10)))) * np.exp(-(s - .8) * 1.6), 0)
    wind = band(noise(len(s)), 300, 2600) * np.where(s > .8, np.exp(-(s - .8) * 1.5), 0)
    bells = sum(np.sin(2 * np.pi * f * s + 3 * np.sin(2 * np.pi * r * s)) for f, r in [(622, 5.1), (932, 3.7), (1397, 6.3)]) * np.where(s > .8, np.exp(-(s - .8) * 1.9), .3 * np.clip(s / .8, 0, 1) ** 2)
    save('gjennom', room(1.3 * suck / suck.std() * .3 + 1.7 * boom + .5 * wind / wind.std() * .3 + .16 * bells, 3, .45, 6000), False, .8)


def gisp():
    """Du kommer opp og trekker pusten."""
    s = times(1.4)
    env = np.interp(s, [0, .08, .5, .62, .8, 1.3], [0, .9, 1, .1, .35, 0])
    air = noise(len(s))
    breath = band(air, 700, 2600) + .6 * band(air, 1500, 5200)
    save('gisp', room(breath * env, 1, .2, 5000), False, .7)


def bobler(seconds=3):
    """Luften som slipper ut under vann."""
    s = times(seconds)
    out = np.zeros(len(s))
    for _ in range(46):
        k = times(rng.uniform(.03, .11))
        f0 = rng.uniform(260, 900)
        blob = np.sin(2 * np.pi * (f0 * k + f0 * 3.2 * k * k)) * np.sin(np.pi * k / k[-1])
        i = int(rng.beta(1.3, 2.4) * (seconds - .2) * RATE)
        out[i: i + len(blob)] += blob * rng.uniform(.2, 1)
    save('bobler', room(out, 1.2, .3, 1800), False, .6)


def hjerte():
    """Ett dobbelt hjerteslag, hørt innenfra."""
    s = times(.55)
    out = np.zeros(len(s))
    for at, f, v in ((0, 52, 1), (.19, 44, .7)):
        k = np.clip(s - at, 0, None)
        out += v * (s >= at) * np.sin(2 * np.pi * (f * k + 26 * (1 - np.exp(-k * 28)) / 28)) * np.exp(-k * 15) * np.minimum(1, k * 260)
    save('hjerte', room(out, .5, .08, 700), False, .8)


def jungel(seconds=28):
    """Dag i jungelen: fugler nær og langt borte, innsekter og litt vind i bladene."""
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    leaves = band(noise(n), 900, 4200)
    out = .22 * leaves / leaves.std() * slow(n, 5, .2, 1) * slow(n, 3, .5, 1)
    for f, rate, gain in [(5200, 31, .07), (6100, 24, .05), (4300, 13, .05)]:
        out += gain * np.sin(2 * np.pi * whole(f, seconds) * s) * np.clip(np.sin(2 * np.pi * whole(rate, seconds) * s), 0, 1) * slow(n, 4, 0, 1)
    def call(at, notes, length, gap, gain):
        for i, (a, b) in enumerate(notes):
            k = times(length)
            f = a + (b - a) * k / length + 40 * np.sin(2 * np.pi * 26 * k)
            add(out, at + i * gap, gain * np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.sin(np.pi * k / length) ** 1.2)
    for at in (1.2, 9.6, 20.1):
        call(at, [(2100, 2900), (2900, 2300), (2300, 3100)], .16, .2, .55)
    for at in (4.5, 5.6, 16.2, 17.3, 18.4):
        call(at, [(1250, 1650)], .42, .5, .4)
    for at in (7.4, 13.2, 24.6):
        call(at, [(3600, 3300)] * 7, .06, .09, .3)
    # Aper som roper langt borte: hu, hu, hu, og høyere mot slutten.
    for at in (11, 22):
        call(at, [(330 + 26 * i, 430 + 40 * i) for i in range(7)], .24, .34 - .0, .5)
    save('musikk-jungel', room(out, 1.8, .35, 5200), True, .55, 96)


def sag(seconds=4.6):
    """En motor som starter, får noe å gjøre, og stopper."""
    s = times(seconds)
    speed = np.interp(s, [0, .7, 1.1, 3.7, 4.1, seconds], [.25, 1, .8, .74, 1, .1])
    phase = 2 * np.pi * np.cumsum(410 * speed) / RATE
    whine = sum(np.sin(phase * h + .4 * np.sin(phase * .5)) / h for h in (1, 2, 3, 5, 7))
    load_ = np.interp(s, [0, .9, 1.15, 3.6, 3.9, seconds], [0, 0, 1, 1, 0, 0])
    grit = band(noise(len(s)), 1400, 6500)
    grit = grit / grit.std() * (.6 + .4 * np.sin(phase * .25))
    env = np.interp(s, [0, .3, 3.9, seconds], [0, 1, .9, 0])
    save('sag', room((.55 * whine + .5 * load_ * grit) * env, 1.6, .35, 5200), False, .62)


# --- Stemningen: et teppe av lyd for hvert sted, og ting som skjer langt borte. Spilles av atmos.js ---

def norm(x):
    return x / x.std()


def swell(n, count, low, high):
    """Ujevne vindkast: noen få bølger oppå hverandre."""
    out = sum(slow(n, int(rng.integers(1, count + 1))) for _ in range(3)) / 3
    out = (out - out.min()) / (out.max() - out.min())
    return low + (high - low) * out ** 1.6


def drone(n, seconds, freqs, bend=1.8):
    s = np.arange(n) / RATE
    out = np.zeros(n)
    for f, g in freqs:
        for d in (-.21, .16):
            out += g * sum(np.sin(2 * np.pi * whole(f + d, seconds) * k * s + rng.uniform(0, 6)) / k ** bend for k in range(1, 6)) * slow(n, int(rng.integers(1, 4)), .25, 1)
    return out


def groan(seconds, low, high, rough=.5):
    """Metall eller noe levende som gir etter: en tone som sklir, med ru kant."""
    s = times(seconds)
    f = low + (high - low) * np.sin(np.pi * s / seconds) ** 2 * (1 + .12 * np.sin(2 * np.pi * 1.7 * s)) + band(noise(len(s)), .5, 9) * low * .9
    p = 2 * np.pi * np.cumsum(f) / RATE
    out = sum(np.sin(p * h + rough * np.sin(p * .5)) / h ** .9 for h in range(1, 9))
    return out * np.sin(np.pi * s / seconds) ** 1.5


def wail(seconds, notes, breath=.15):
    """En stemme uten ord, langt borte."""
    s = times(seconds)
    f = np.interp(s, np.linspace(0, seconds, len(notes)), notes) * (1 + .018 * np.sin(2 * np.pi * 5.2 * s))
    p = 2 * np.pi * np.cumsum(f) / RATE
    v = sum(np.sin(p * h) * np.exp(-((h * f - 760) / 520) ** 2) for h in range(1, 12)) + .4 * np.sin(p)
    return (v + breath * norm(band(noise(len(s)), 500, 2600))) * np.sin(np.pi * s / seconds) ** 1.2


def atmos_bygg(seconds=26):
    n = int(seconds * RATE)
    out = .5 * norm(drone(n, seconds, [(32.7, 1), (49, .6), (69.3, .4), (73.4, .3)]))
    out += .35 * norm(band(noise(n), 40, 210)) * swell(n, 4, .3, 1)
    out += .10 * norm(band(noise(n), 500, 1500)) * swell(n, 5, 0, 1)
    for at, lo, hi, g in [(4, 58, 92, .22), (15.5, 44, 71, .28), (21, 95, 130, .1)]:
        add(out, at, g * groan(4.5, lo, hi))
    for at in (2.5, 9.7, 10.4, 18.8):
        k = times(.5)
        add(out, at, .5 * np.sin(2 * np.pi * 47 * k) * np.exp(-k * 14))
    save('atmos-bygg', room(out, 5, .5, 1700), True, .7, 80)


def atmos_skip(seconds=22):
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    beat = np.clip(np.sin(2 * np.pi * whole(.55, seconds) * s), 0, 1) ** 6
    out = .5 * norm(drone(n, seconds, [(41.2, 1), (43.6, .7), (82.4, .35), (123.5, .2)], 1.4)) * (.6 + .6 * beat)
    out += .3 * norm(band(noise(n), 90, 380)) * (.25 + beat)
    out += .05 * np.sin(2 * np.pi * whole(1318, seconds) * s + 4 * np.sin(2 * np.pi * whole(.3, seconds) * s)) * slow(n, 3, 0, 1) ** 3
    for at in (3, 8.2, 13.6, 19):
        k = times(.9)
        f = 210 + 160 * np.sin(2 * np.pi * 9 * k) * np.exp(-k * 3)
        add(out, at, .35 * np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.sin(np.pi * k / .9) ** 2 * (.5 + .5 * np.sin(2 * np.pi * 23 * k)))
    save('atmos-skip', room(out, 3.5, .45, 2600), True, .66, 80)


def atmos_ute(seconds=28):
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    gust = swell(n, 6, .12, 1)
    out = .5 * norm(band(noise(n), 110, 620)) * gust + .16 * norm(band(noise(n), 900, 3400)) * gust ** 2
    out += .3 * norm(drone(n, seconds, [(36.7, 1), (55, .5)]))
    for f, r, g in [(4100, 17, .022), (4650, 21, .015)]:
        out += g * np.sin(2 * np.pi * whole(f, seconds) * s) * np.clip(np.sin(2 * np.pi * whole(r, seconds) * s), 0, 1) * (slow(n, 3) > .55)
    # Vinden uler i noe hult.
    f = 310 + 120 * gust
    out += .16 * np.sin(2 * np.pi * np.cumsum(f) / RATE) * gust ** 3
    add(out, 12, .17 * wail(5, [230, 390, 410, 300, 210]))
    add(out, 23, .1 * wail(4, [260, 340, 280, 190]))
    save('atmos-ute', room(out, 4, .4, 3000), True, .66, 80)


def atmos_hav(seconds=32):
    """Dypt under vann: trykket i ørene, og noe stort langt der nede."""
    n = int(seconds * RATE)
    out = .6 * norm(band(noise(n), 18, 90)) * swell(n, 4, .4, 1)
    out += .45 * norm(drone(n, seconds, [(27.5, 1), (41.2, .6), (58.3, .3)]))
    out += .08 * norm(band(noise(n), 250, 800)) * swell(n, 7, 0, 1)
    for at, lo, hi, long, g in [(5, 62, 118, 6, .4), (17, 48, 88, 7, .45), (26, 130, 210, 3, .16)]:
        add(out, at, g * groan(long, lo, hi, .15))
    for at in np.arange(1, 31, 3.7):
        for i in range(5):
            k = times(.09)
            add(out, at + i * .11 + rng.uniform(0, .05), .08 * np.sin(2 * np.pi * (380 + 90 * i + 2600 * k) * k) * np.sin(np.pi * k / .09))
    save('atmos-hav', room(out, 7, .6, 1100), True, .8, 80)


def atmos_flate(seconds=18):
    """Over vannet: svart sjø og vind i et altfor stort rom."""
    n = int(seconds * RATE)
    waves = swell(n, 5, .15, 1)
    out = .45 * norm(band(noise(n), 160, 900)) * waves + .16 * norm(band(noise(n), 1200, 4200)) * waves ** 3
    out += .4 * norm(band(noise(n), 40, 170)) * swell(n, 3, .4, 1)
    out += .3 * norm(drone(n, seconds, [(32.7, 1), (46.2, .5)]))
    save('atmos-flate', room(out, 7, .55, 2600), True, .66, 80)


def atmos_arena(seconds=22):
    """Tusen stemmer som hvisker, og vind over sanden."""
    n = int(seconds * RATE)
    out = .3 * norm(band(noise(n), 120, 500)) * swell(n, 4, .3, 1)
    crowd = np.zeros(n)
    for _ in range(170):
        long = rng.uniform(.25, .8)
        k = times(long)
        f = rng.uniform(75, 150) * (1 + .1 * np.sin(2 * np.pi * rng.uniform(2, 5) * k))
        p = 2 * np.pi * np.cumsum(f) / RATE
        v = sum(np.sin(p * h) / h for h in range(1, 7)) * np.sin(np.pi * k / long)
        add(crowd, rng.uniform(0, seconds), v * rng.uniform(.3, 1))
    out += .34 * norm(band(crowd, 90, 900)) * swell(n, 5, .4, 1)
    for i in range(int(seconds / 2.75)):
        k = times(1.2)
        for d in (0, .34):
            add(out, i * 2.75 + d, .8 * np.sin(2 * np.pi * (44 * k + 5 * (1 - np.exp(-k * 22)))) * np.exp(-k * 7))
    save('atmos-arena', room(out, 5, .5, 1900), True, .66, 80)


def atmos_lobby(seconds=20):
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    out = .16 * sum(np.sin(2 * np.pi * whole(f, seconds) * s) / i for i, f in ((1, 100), (2, 200), (2.4, 300), (4, 700))) * (.7 + .3 * slow(n, 7))
    out += .25 * norm(band(noise(n), 60, 260)) * swell(n, 3, .4, 1)
    for at in (2.2, 7.9, 12.4, 17.3):
        k = times(.16)
        add(out, at, .3 * np.sin(2 * np.pi * (1150 * k + 900 * k ** 2)) * np.exp(-k * 38))
    for at in (5, 14):
        add(out, at, .13 * groan(3.2, 70, 96))
    save('atmos-lobby', room(out, 4, .5, 2600), True, .55, 80)


def atmos_natt(seconds=22):
    """Jungelen når alt levende har holdt opp."""
    n = int(seconds * RATE)
    gust = swell(n, 6, .1, 1)
    out = .4 * norm(band(noise(n), 700, 3600)) * gust + .35 * norm(band(noise(n), 60, 260)) * swell(n, 3, .4, 1)
    out += .5 * norm(drone(n, seconds, [(30.9, 1), (46.2, .7), (65.4, .3)]))
    for at in (4.3, 11.8, 18.1):
        k = times(.5)
        crack = norm(band(noise(len(k)), 700, 4200)) * np.exp(-k * 30)
        add(out, at, .4 * crack)
        add(out, at + .13, .25 * crack)
    save('atmos-natt', room(out, 3.5, .4, 3200), True, .7, 80)


def straalejakt(seconds=6):
    """Strålen som leter: en tung puls, strøm som freser, og en tone som sveiper fram og tilbake."""
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    throb = .35 + .65 * np.clip(np.sin(2 * np.pi * whole(2.5, seconds) * s), 0, 1) ** 1.5
    p = 2 * np.pi * whole(58, seconds) * s
    buzz = sum(np.sin(p * h + .6 * np.sin(p * .5)) / h ** .75 for h in range(1, 15))
    sweep = 2 * np.pi * np.cumsum(520 + 260 * np.sin(2 * np.pi * whole(.5, seconds) * s)) / RATE
    song = np.sin(sweep + 2.5 * np.sin(p * 2)) + .5 * np.sin(sweep * 1.503)
    grit = norm(band(noise(n), 1800, 6500)) * np.clip(np.sin(p * .5), 0, 1) ** 4
    save('straalejakt', room(.8 * norm(buzz) * throb + .28 * song * (.4 + .6 * throb) + .22 * grit * throb, 1.4, .25, 6000), True, .8, 96)


def sirene(seconds=9):
    """Alarmen på skipet: den stiger, holder seg oppe og faller, og ekkoet går gjennom hele skroget."""
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    k = (s % 4.5) / 4.5
    f = 205 + 330 * np.clip(np.sin(np.pi * np.clip(k / .8, 0, 1)), 0, 1) ** .6
    p = 2 * np.pi * np.cumsum(f) / RATE
    level = np.clip(k / .06, 0, 1) * np.clip((.86 - k) / .12, 0, 1)
    out = sum(np.sin(p * h) / h ** 1.15 for h in range(1, 9)) * level + .5 * sum(np.sin(p * 1.498 * h) / h ** 1.4 for h in range(1, 5)) * level
    for at in (3.95, 4.2, 8.45, 8.7):
        q = times(.13)
        add(out, at, 1.1 * np.sign(np.sin(2 * np.pi * 96 * q)) * np.sin(np.pi * q / .13) ** .5)
    save('sirene', room(np.tanh(.8 * out), 4.5, .5, 2600), True, .7, 80)


def ping():
    """Den har sett seg om: et rovdyr av metall som peiler."""
    s = times(1.7)
    f = 880 * np.exp(-s * .5) + 420 * np.exp(-s * 22)
    p = 2 * np.pi * np.cumsum(f) / RATE
    out = (np.sin(p) + .5 * np.sin(p * 1.06) + .3 * np.sin(p * 2.01)) * np.exp(-s * 4.5) + .9 * np.sin(2 * np.pi * 52 * s) * np.exp(-s * 7)
    save('ping', room(out, 1.8, .5, 5000), False, .7)


def loft(seconds=11):
    """Løftet opp: alt trekkes oppover, til det går i svart."""
    s = times(seconds)
    u = np.clip(s / (seconds - 1.2), 0, 1)
    out = np.zeros(len(s))
    for i in range(7):
        phase = (u * 1.6 + i / 7) % 1
        f = 55 * 2 ** (phase * 6)
        out += np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.sin(np.pi * phase) ** 2
    air = norm(band(noise(len(s)), 300, 3800)) * u ** 2
    sub = np.sin(2 * np.pi * np.cumsum(34 + 20 * u) / RATE) * (.6 + .4 * np.sin(2 * np.pi * np.cumsum(3 + 9 * u) / RATE))
    env = np.clip(s / 1.2, 0, 1) * np.where(s < seconds - 1.2, .4 + .6 * u, np.exp(-(s - seconds + 1.2) * 9))
    save('loft', room((.34 * out + .28 * air + .9 * sub) * env, 2.5, .3, 5000), False, .9)


def avgang(seconds=5):
    s = times(seconds)
    f = 70 + 1500 * np.clip((s - .5) / .7, 0, 1) ** 3 * np.exp(-np.clip(s - 1.2, 0, None) * 2)
    p = 2 * np.pi * np.cumsum(f) / RATE
    whine = sum(np.sin(p * h) / h for h in (1, 2, 3)) * np.clip(s / .3, 0, 1) * np.exp(-np.clip(s - 1.1, 0, None) * 3)
    k = np.clip(s - 1.15, 0, None)
    boom = (s > 1.15) * (np.sin(2 * np.pi * (36 * k + 9 * (1 - np.exp(-k * 12)))) * np.exp(-k * 1.3) * 1.8 + .5 * norm(band(noise(len(s)), 30, 400)) * np.exp(-k * 1.8))
    save('avgang', room(.5 * whine + boom, 3.5, .4, 3000), False, .92)


def pesing(seconds=6.4):
    """Apen som puster fort og redd, helt nær."""
    out = once(seconds)
    at = .1
    i = 0
    while at < seconds - .7:
        long = .34 - .02 * min(i, 6)
        for inn, start in ((True, 0), (False, long + .03)):
            k = times(long)
            tone = 190 if inn else 150
            p = 2 * np.pi * np.cumsum(tone + 40 * k) / RATE
            v = norm(band(noise(len(k)), 700 if inn else 350, 3800 if inn else 2100)) + (.5 if inn else .9) * norm(sum(np.sin(p * h) / h for h in range(1, 7))) * (.3 + .7 * (i % 3 == 0))
            add(out, at + start, v * np.sin(np.pi * k / long) ** 1.3 * (1 if inn else .7))
        at += 2 * long + .1
        i += 1
    save('pesing', room(out, .6, .15, 4200), False, .6)


def plaskstor(seconds=5):
    s = times(seconds)
    k = np.clip(s - .02, 0, None)
    slap = norm(band(noise(len(s)), 200, 7000)) * np.exp(-k * 9)
    body = norm(band(noise(len(s)), 35, 420)) * np.exp(-k * 2.2)
    boom = np.sin(2 * np.pi * (31 * s + 12 * (1 - np.exp(-s * 10)))) * np.exp(-s * 2)
    out = .8 * slap + .9 * body + 1.6 * boom
    for _ in range(90):
        at = rng.exponential(1.1) + .15
        if at > seconds - .3:
            continue
        q = times(.12)
        f = rng.uniform(180, 900)
        i = int(at * RATE)
        out[i: i + len(q)] += rng.uniform(.1, .45) * np.sin(2 * np.pi * (f * q + 1800 * q ** 2)) * np.sin(np.pi * q / .12)
    save('plaskstor', room(out, 2, .3, 5000), False, .95)


def fallvind(seconds=5):
    s = times(seconds)
    u = np.clip(s / 2.8, 0, 1)
    rush = norm(band(noise(len(s)), 120, 1400)) * u ** 1.4 + .7 * norm(band(noise(len(s)), 1200, 6500)) * u ** 3
    flap = 1 + .35 * np.sin(2 * np.pi * np.cumsum(6 + 14 * u) / RATE)
    tone = np.sin(2 * np.pi * np.cumsum(420 - 250 * u) / RATE) * u * .4
    save('fallvind', room((rush * flap + tone) * np.clip((seconds - s) / .5, 0, 1), 1.5, .2, 5000), False, .85)


def hval(seconds=9):
    """Noe enormt som synger langt nede."""
    s = times(seconds)
    f = np.interp(s, [0, 1.5, 3, 4.4, 6, 7.5, seconds], [52, 96, 74, 118, 62, 47, 40]) * (1 + .02 * np.sin(2 * np.pi * 3.3 * s))
    p = 2 * np.pi * np.cumsum(f) / RATE
    out = sum(np.sin(p * h + .4 * np.sin(p * .25)) / h ** 1.2 for h in range(1, 9)) * np.clip(s / 1, 0, 1) * np.clip((seconds - s) / 3, 0, 1) * (.7 + .3 * np.sin(2 * np.pi * .8 * s))
    save('hval', room(np.concatenate([out, once(3)]), 6, .65, 900), False, .9)


def port():
    """En tung port som slås opp."""
    s = times(4)
    out = .5 * np.concatenate([groan(2.2, 85, 150, 1.4), once(1.8)])[:len(s)]
    if len(out) < len(s):
        out = np.concatenate([out, np.zeros(len(s) - len(out))])
    for at, g in ((.05, .8), (2.2, 1.6)):
        k = times(1.4)
        hit = sum(np.sin(2 * np.pi * f * k) * np.exp(-k * d) for f, d in ((57, 6), (113, 9), (271, 14), (433, 18))) + norm(band(noise(len(k)), 80, 900)) * np.exp(-k * 16)
        add(out, at, g * hit)
    save('port', room(out, 3.5, .4, 2600), False, .9)


def horn(seconds=4.5):
    s = times(seconds)
    out = np.zeros(len(s))
    for f, d in ((58.3, 0), (58.9, .02), (87.4, .05), (116.6, .08)):
        g = f * (1 - .06 * np.exp(-s * 6)) * (1 + .004 * np.sin(2 * np.pi * 4.6 * s))
        p = 2 * np.pi * np.cumsum(g) / RATE
        bright = np.clip((s - d) / .7, 0, 1)
        out += sum(np.sin(p * h) / h ** (2.1 - 1.1 * bright) for h in range(1, 13))
    out *= np.clip(s / .18, 0, 1) * np.clip((seconds - s) / 1.4, 0, 1)
    save('horn', room(np.concatenate([out, once(2)]), 5, .5, 2800), False, .85)


def verktoy(seconds=3.4):
    """Instrumenter som legges fram på et stålbrett."""
    out = once(seconds)
    for at in (.1, .55, .72, 1.4, 1.9, 2.5):
        k = times(.9)
        base = rng.uniform(1500, 3300)
        ring = sum(np.sin(2 * np.pi * base * m * k + rng.uniform(0, 6)) * np.exp(-k * d) for m, d in ((1, 9), (1.52, 13), (2.31, 17), (3.7, 24)))
        add(out, at, rng.uniform(.4, 1) * (ring + .5 * norm(band(noise(len(k)), 2000, 9000)) * np.exp(-k * 60)))
    save('verktoy', room(out, 2, .35, 7000), False, .6)


def tungeskritt(seconds=5):
    """Noe stort går, et annet sted i bygget."""
    out = once(seconds)
    for i, at in enumerate((.2, 1.2, 2.2, 3.35)):
        k = times(1)
        add(out, at, (.6 + .15 * i) * (1.5 * np.sin(2 * np.pi * (39 * k + 5 * (1 - np.exp(-k * 25)))) * np.exp(-k * 8) + .35 * norm(band(noise(len(k)), 60, 500)) * np.exp(-k * 13)))
    save('tungeskritt', room(out, 3.5, .5, 900), False, .85)


def skriklangt(seconds=5):
    out = np.concatenate([wail(2.6, [420, 760, 820, 640, 380], .5), once(2.4)])
    save('skriklangt', room(np.tanh(1.6 * out), 5, .75, 1500), False, .6)


def kjetting(seconds=4):
    out = once(seconds)
    for _ in range(34):
        k = times(.25)
        f = rng.uniform(900, 2600)
        add(out, min(seconds - .4, abs(rng.normal(1.3, .8))), rng.uniform(.2, .8) * sum(np.sin(2 * np.pi * f * m * k) * np.exp(-k * d) for m, d in ((1, 26), (1.7, 33), (2.9, 44))))
    save('kjetting', room(out, 3.5, .55, 3000), False, .6)


def laser(seconds=3):
    """Laseren som brenner i stål: en ren, hard tone med strøm i, og fres der den treffer."""
    n = int(seconds * RATE)
    s = np.arange(n) / RATE
    p = 2 * np.pi * whole(100, seconds) * s
    tone = np.sin(2 * np.pi * whole(1180, seconds) * s + 1.4 * np.sin(p)) + .6 * np.sin(2 * np.pi * whole(1773, seconds) * s + .8 * np.sin(p * 2))
    buzz = sum(np.sin(p * h) / h ** .9 for h in range(1, 12))
    fizz = norm(band(noise(n), 2600, 9000)) * (.45 + .55 * np.clip(norm(band(noise(n), 2, 24)), -1, 1) ** 2)
    save('laser', room(.35 * tone + .5 * norm(buzz) + .5 * fizz, 1.3, .22, 7000), True, .6, 96)


def skann(seconds=3.6):
    """Lyset som måler deg: en tone som stiger jevnt, med små klikk for hver centimeter."""
    s = times(seconds)
    u = np.clip(s / 3.2, 0, 1)
    p = 2 * np.pi * np.cumsum(210 * 2 ** (1.2 * u)) / RATE
    level = np.clip(s / .25, 0, 1) * np.clip((3.2 - s) / .35, 0, 1)
    out = (np.sin(p) + .4 * np.sin(p * 2.005) + .25 * np.sin(p * 3.01)) * level * (.8 + .2 * np.sin(2 * np.pi * 9 * s))
    for i in range(30):
        k = times(.03)
        add(out, .15 + i * .1, .5 * np.sin(2 * np.pi * (2100 + 30 * i) * k) * np.exp(-k * 220))
    save('skann', room(out, 1.8, .4, 6000), False, .5)


def holo():
    """Hologrammet tennes: tre rene toner som legger seg oppå hverandre."""
    out = np.zeros(int(2.2 * RATE))
    for i, f in enumerate((392, 587, 880)):
        k = times(1.3)
        add(out, .09 * i, np.sin(2 * np.pi * f * k + 1.5 * np.exp(-k * 6) * np.sin(2 * np.pi * f * 2 * k)) * np.exp(-k * 3.2) * np.clip(k / .02, 0, 1))
    save('holo', room(out, 2, .5, 6000), False, .5)


def varsel():
    """Beina merkes: tre rolige, kalde pip, og så en tone som synker når de blir borte."""
    out = np.zeros(int(4.2 * RATE))
    for at in (0, .63, 1.26):
        k = times(.22)
        add(out, at, np.sin(2 * np.pi * 660 * k) * np.sin(np.pi * k / .22) ** .5)
    k = times(1.6)
    p = 2 * np.pi * np.cumsum(660 * 2 ** (-1.6 * k / 1.6)) / RATE
    add(out, 1.75, .8 * (np.sin(p) + .3 * np.sin(p * 2)) * np.sin(np.pi * k / 1.6) ** .6 * (.75 + .25 * np.sign(np.sin(2 * np.pi * 26 * k))))
    save('varsel', room(out, 1.8, .4, 5000), False, .5)


def servo():
    """Armen kommer ned fra taket: motorer som går i tre rykk og låser seg."""
    out = np.zeros(int(3 * RATE))
    for at, long, f in ((0, .85, 170), (.95, .4, 235), (1.4, .22, 300)):
        k = times(long)
        p = 2 * np.pi * np.cumsum(f * (1 + .5 * np.sin(np.pi * k / long))) / RATE
        add(out, at, (sum(np.sin(p * h) / h for h in range(1, 7)) + .4 * norm(band(noise(len(k)), 1500, 5000))) * np.sin(np.pi * k / long) ** .4 * .5)
        k = times(.2)
        add(out, at + long, .9 * (np.sin(2 * np.pi * 140 * k) + .5 * np.sin(2 * np.pi * 910 * k)) * np.exp(-k * 38))
    save('servo', room(out, 1.8, .35, 5000), False, .6)


def klikker():
    """Språket til romvesenet: tørre klikk dypt i halsen, tett inntil øret."""
    out = np.zeros(int(3.4 * RATE))
    at = .05
    for i in range(34):
        k = times(.05)
        f = rng.uniform(320, 900) * (1.5 if i % 9 == 0 else 1)
        add(out, at, rng.uniform(.4, 1) * (np.sin(2 * np.pi * f * k * (1 - 3 * k)) + .5 * norm(band(noise(len(k)), 900, 5000))) * np.exp(-k * 130))
        at += rng.uniform(.03, .07) if i % 9 else rng.uniform(.22, .5)
        if at > 3.1:
            break
    s = times(3.4)
    out += .22 * norm(band(noise(len(s)), 90, 420)) * np.sin(np.pi * s / 3.4) * (.5 + .5 * np.sin(2 * np.pi * 23 * s))
    save('klikker', room(out, 1.1, .2, 6000), False, .6)


def spenn(seconds=5.0):
    """Noe som trekkes stramt: skjeve strykere som stiger, og så er det brått stille."""
    s = times(seconds + .4)
    u = np.clip(s / seconds, 0, 1)
    out = np.zeros(len(s))
    for i, f in enumerate((92, 97.5, 138, 146.5, 277, 291, 415)):
        p = 2 * np.pi * np.cumsum(f * 2 ** (.75 * u ** 1.6) * (1 + .004 * np.sin(2 * np.pi * (4.5 + i * .3) * s))) / RATE
        out += sum(np.sin(p * h) / h for h in range(1, 7)) / (1 + .25 * i)
    out = norm(out) * (.05 + .95 * u ** 2) * (s < seconds) * (.85 + .15 * np.sin(2 * np.pi * np.cumsum(5 + 9 * u) / RATE))
    save('spenn', .75 * out + .25 * room(out, .5, .5, 4000) * (s < seconds), False, .55)


STEMNING = (vifte, atmos_bygg, atmos_skip, atmos_ute, atmos_hav, atmos_flate, atmos_arena, atmos_lobby, atmos_natt, straalejakt, laser, skann, holo, varsel, servo, klikker, spenn, sirene, ping, loft, avgang, pesing, plaskstor, fallvind, hval, port, horn, verktoy, tungeskritt, skriklangt, kjetting)

ALL = (jungel, sag, morke, spilledase, jakt, radio, summing, ild, vann, vind, pust, drypp, skritt, metall, piping, banking, hvisking, knirk,
       torden, portal, fall, puls, uro, kor, romskip, bum, sol, jakt2, hjem, bit, liv, nokkel, felt, feltav, alarm, stot, pod, knapp, hyper, arena, jubel, gisp2, buing, bra, sorl, sandbrudd, skog, lobby, steg, ufo, straale, ras, gjennom, gisp, bobler, hjerte) + STEMNING
# Skriv navn etter mappen for å lage bare noen av dem.
if __name__ == '__main__':
    for make in ALL:
        if len(sys.argv) > 2 and make.__name__ not in sys.argv[2:]:
            continue
        make()
        print(make.__name__)
