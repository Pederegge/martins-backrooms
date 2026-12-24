"""Lager lydene til monsteret: hylene til jumpscarene, skrittene og lydene til evnene. Ingen opptak er brukt.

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


def times(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def roar(seconds=2.0):
    """Et dypt brøl med mange struper i."""
    t = times(seconds)
    n = len(t)
    wobble = band(np.cumsum(rng.standard_normal(n)), 4, 40)
    wobble /= np.abs(wobble).max()
    out = np.zeros(n)
    for pitch, weight in ((41, 1), (63, 1), (88, 0.9), (131, 0.7), (207, 0.5)):
        glide = pitch * (1.5 - 0.7 * t / seconds + 0.2 * wobble)
        out += weight * (2 * ((np.cumsum(glide) / RATE) % 1) - 1)
    rattle = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * np.cumsum(27 + 12 * wobble) / RATE))
    out = np.tanh(2.6 * band(out * rattle, 45, 2600)) + 0.45 * band(rng.standard_normal(n), 300, 3800) * rattle
    return out * np.minimum(1, t / 0.05) * np.minimum(1, (seconds - t) / 0.8)


def shriek(seconds=1.7):
    """Et skjærende hvin som sprekker opp."""
    t = times(seconds)
    n = len(t)
    wobble = band(np.cumsum(rng.standard_normal(n)), 6, 60)
    wobble /= np.abs(wobble).max()
    out = np.zeros(n)
    for pitch, weight in ((520, 1), (553, 0.9), (781, 0.7), (1170, 0.45), (118, 0.8)):
        glide = pitch * (0.7 + 0.6 * np.minimum(1, t / 0.25) + 0.16 * wobble + 0.03 * np.sin(2 * np.pi * 31 * t))
        out += weight * np.sin(2 * np.pi * np.cumsum(glide) / RATE + 1.6 * np.sin(2 * np.pi * np.cumsum(glide * 0.503) / RATE))
    out = np.tanh(2.2 * out) + 0.6 * band(rng.standard_normal(n), 1200, 6500)
    return band(out, 90, 6000) * np.minimum(1, t / 0.05) * np.minimum(1, (seconds - t) / 0.6)


def boom(seconds=1.4):
    t = times(seconds)
    low = np.sin(2 * np.pi * (34 * t + 60 * (1 - np.exp(-t * 14)) / 14)) * np.exp(-t * 3.2)
    return (low + 0.25 * band(rng.standard_normal(len(t)), 60, 500) * np.exp(-t * 9)) * np.minimum(1, t / 0.01) * np.minimum(1, (seconds - t) / 0.2)


def growl(seconds=1.6):
    t = times(seconds)
    clicks = np.sin(2 * np.pi * np.cumsum(24 + 8 * np.sin(2 * np.pi * 0.9 * t)) / RATE) > 0.75
    throat = band(clicks * rng.standard_normal(len(t)) + 0.8 * clicks, 60, 900)
    return throat * np.sin(np.pi * t / seconds) ** 0.7


def breath(seconds=0.75):
    """Et pust helt inntil øret."""
    t = times(seconds)
    air = band(rng.standard_normal(len(t)), 350, 3000) + 0.5 * band(rng.standard_normal(len(t)), 90, 260)
    return air * np.sin(np.pi * t / seconds) ** 1.5


def heart(seconds=0.42):
    t = times(seconds)
    beat = lambda at, pitch: np.where(t > at, np.sin(2 * np.pi * pitch * (t - at)) * np.exp(-(t - at) * 26), 0)
    return beat(0, 52) + 0.7 * beat(0.16, 44)


def thump(seconds=0.45):
    t = times(seconds)
    return np.sin(2 * np.pi * (60 * t + 120 * (1 - np.exp(-t * 40)) / 40)) * np.exp(-t * 12) + 0.8 * band(rng.standard_normal(len(t)), 300, 3000) * np.exp(-t * 35)


def zap(seconds=1.1):
    t = times(seconds)
    spark = (rng.random(len(t)) < 0.004) * rng.standard_normal(len(t)) * 14
    hum = np.sign(np.sin(2 * np.pi * 100 * t)) * (0.5 + 0.5 * np.sin(2 * np.pi * 17 * t))
    return (band(spark, 900, 7000) + 0.3 * band(hum, 80, 2500)) * np.exp(-t * 2.2) * np.minimum(1, (seconds - t) / 0.2)


def chime(seconds=1.4):
    """Fremmed teknologi som våkner."""
    t = times(seconds)
    out = np.zeros(len(t))
    for i, pitch in enumerate((311, 466, 698, 1109)):
        s = np.maximum(0, t - i * 0.09)
        out += np.sin(2 * np.pi * pitch * s + 1.5 * np.sin(2 * np.pi * pitch * 1.41 * s) * np.exp(-s * 5)) * np.exp(-s * 3.5) * (s > 0)
    return out * np.minimum(1, (seconds - t) / 0.3)


def slap(seconds=0.16):
    t = times(seconds)
    return (band(rng.standard_normal(len(t)), 250, 2200) * np.exp(-t * 45) + 0.6 * np.sin(2 * np.pi * 95 * t) * np.exp(-t * 40)) * np.minimum(1, t / 0.002)


save('hyl', scream(), 0.7)
save('tramp', step(), 0.8)
save('plask', splash(), 0.6)
save('hyl2', roar(), 0.75)
save('hyl3', shriek(), 0.62)
save('dunk', boom(), 0.8)
save('knurr', growl(), 0.7)
save('pustnaer', breath(), 0.7)
save('hjerte', heart(), 0.8)
save('slag', thump(), 0.75)
save('sjokk', zap(), 0.6)
save('evne', chime(), 0.5)
save('klask', slap(), 0.6)


def swing(seconds=0.4):
    """Bladet gjennom lufta, med litt strøm i."""
    t = times(seconds)
    shape = np.sin(np.pi * t / seconds) ** 2
    hum = np.sin(2 * np.pi * (110 * t + 60 * np.sin(np.pi * t / seconds) / 6)) + 0.5 * np.sin(2 * np.pi * 223 * t)
    return shape * (band(rng.standard_normal(len(t)), 500, 2600) + 0.6 * hum)


def titan(seconds=4.2):
    """Et kjempestort romvesen langt borte: dypt, vått og sakte."""
    t = times(seconds)
    wobble = band(rng.standard_normal(len(t)), 1, 7)
    wobble /= np.abs(wobble).max()
    out = np.zeros(len(t))
    for pitch, weight in ((31, 1), (46.5, 0.9), (63, 0.6), (97, 0.45), (151, 0.25)):
        phase = np.cumsum(pitch * (1 + 0.30 * np.sin(np.pi * t / seconds) + 0.10 * wobble)) / RATE
        out += weight * np.sin(2 * np.pi * phase + 2.2 * np.sin(2 * np.pi * phase * 0.5))
    wet = band(rng.standard_normal(len(t)), 150, 900) * np.maximum(0, wobble) ** 1.5
    return (np.tanh(1.6 * out) + 0.9 * wet) * np.minimum(1, t / 0.7) * np.minimum(1, (seconds - t) / 1.4)


def sweep(seconds=1.6):
    """En arm så lang som et hus feier forbi."""
    t = times(seconds)
    shape = np.exp(-((t - 0.8) / 0.32) ** 2)
    return shape * (band(rng.standard_normal(len(t)), 60, 700) + 0.7 * np.sin(2 * np.pi * (38 + 10 * shape) * t)) * np.minimum(1, (seconds - t) / 0.2)


save('sving', swing(), 0.45)
save('uhyre', titan(), 0.8)
save('sveip', sweep(), 0.8)


def saw(seconds=1.7):
    """En sirkelsag som får opp farten: motor, takker og blad som ringer."""
    t = times(seconds)
    speed = 1 - np.exp(-t * 5)
    speed *= 1 - 0.55 * np.clip((t - seconds + 0.6) / 0.6, 0, 1) ** 2
    turns = np.cumsum(speed) / RATE
    out = np.zeros(len(t))
    for pitch, weight in ((118, 1), (236, 0.6), (357, 0.5), (1180, 0.35), (1771, 0.22), (2630, 0.12)):
        out += weight * (2 * ((pitch * turns) % 1) - 1)
    grit = band(rng.standard_normal(len(t)), 1800, 7000) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 47 * turns)))
    out = np.tanh(1.4 * band(out, 90, 6000)) + 0.5 * grit * speed
    return out * np.minimum(1, t / 0.08) * np.minimum(1, (seconds - t) / 0.35)


save('sag', saw(), 0.75)
