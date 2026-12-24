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
    """x er én rad med tall, eller to rader for venstre og høyre øre."""
    x = x / np.abs(x).max() * peak
    data = (x.T * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', str(x.ndim), '-i', '-',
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


# --- Lydene i jumpscarene ---
# Det skremmende ligger i klangen og i stillheten før, ikke i styrken: ru lyd som skjelver 40 til 120 ganger i sekundet,
# stemmer som sprekker, og strykere som skjærer. Styrken er holdt nede, og spillet har i tillegg et tak på den.

def shaky(n, low, high):
    x = band(np.cumsum(rng.standard_normal(n)), low, high)
    return x / np.abs(x).max()


def throat(pitch, vowels, rough):
    """En strupe: en skarp puls gjennom formanter, revet i stykker av en ru skjelving."""
    n = len(pitch)
    phase = np.cumsum(pitch) / RATE
    raw = 2 * (phase % 1) - 1 + 0.6 * (2 * ((phase * 0.5) % 1) - 1) + 0.5 * rng.standard_normal(n)
    out = sum(weight * band(raw, middle * 0.82, middle * 1.22) for middle, weight in vowels)
    out = out / np.abs(out).max() * 3
    tear = 1 - rough * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(72 + 30 * shaky(n, 2, 12)) / RATE))
    return np.tanh(2.5 * out * tear)


def strings(t, seconds, tones=(1244, 1318, 1397, 1864, 1975)):
    """Mange fioliner som skjærer mot hverandre."""
    out = np.zeros(len(t))
    for tone in tones:
        pitch = tone * (1 + 0.10 * np.exp(-t * 7) + 0.012 * np.sin(2 * np.pi * rng.uniform(6, 9) * t + rng.uniform(0, 6)))
        out += 2 * ((np.cumsum(pitch) / RATE) % 1) - 1
    return band(out, 700, 6500) * (0.6 + 0.4 * np.sin(2 * np.pi * 46 * t))


def hit(t):
    """Slaget i magen idet det kommer."""
    return np.sin(2 * np.pi * (38 * t + 90 * (1 - np.exp(-t * 18)) / 18)) * np.exp(-t * 4) + 0.5 * band(rng.standard_normal(len(t)), 90, 1500) * np.exp(-t * 22)


def ends(t, seconds, up=0.012, down=0.5):
    return np.minimum(1, t / up) * np.minimum(1, (seconds - t) / down)


def wide(left, right):
    return np.stack([left, right])


def torn(seconds=2.3):
    """Et menneskelig skrik som blir til noe annet."""
    t = times(seconds)
    n = len(t)
    sides = []
    for k in range(2):
        pitch = (430 + 520 * np.minimum(1, t / 0.18) - 330 * np.clip((t - 1.1) / 1.2, 0, 1)) * (1 + 0.10 * shaky(n, 8, 70))
        voice = throat(pitch, ((850, 1), (1450, 0.9), (2900, 0.7), (4300, 0.3)), 0.75)
        beast = throat(pitch * 0.21, ((320, 1), (900, 0.7), (2100, 0.35)), 0.6)
        sides.append(voice + 0.8 * beast * np.minimum(1, t / 0.5) + 0.45 * strings(t, seconds) * np.exp(-t * 1.3) + 1.5 * hit(t))
    return wide(*sides) * ends(t, seconds)


def beast(seconds=2.4):
    """Et brøl så nært at du hører slimet i halsen."""
    t = times(seconds)
    n = len(t)
    sides = []
    for k in range(2):
        pitch = (74 + 60 * np.exp(-((t - 0.35) / 0.3) ** 2)) * (1 + 0.16 * shaky(n, 6, 50))
        out = throat(pitch, ((240, 1), (620, 1), (1500, 0.8), (3100, 0.45)), 0.85)
        gurgle = band(rng.standard_normal(n), 300, 2400) * np.maximum(0, np.sin(2 * np.pi * np.cumsum(19 + 9 * shaky(n, 2, 9)) / RATE)) ** 3
        above = throat(pitch * 7.3, ((1100, 1), (2500, 0.8)), 0.9) * np.exp(-t * 0.9)
        sides.append(out + 0.7 * gurgle + 0.55 * above + 1.8 * hit(t))
    return wide(*sides) * ends(t, seconds)


def stutter(seconds=2.0):
    """Skriket henger seg opp, som et opptak som er ødelagt."""
    t = times(seconds)
    n = len(t)
    pitch = (690 + 500 * np.abs(shaky(n, 1, 6))) * (1 + 0.14 * shaky(n, 10, 90))
    out = throat(pitch, ((950, 1), (1750, 1), (3300, 0.8)), 0.8)
    piece = int(0.075 * RATE)
    for i in range(3, n // piece):
        if rng.random() < 0.55:
            back = rng.integers(1, 4)
            out[i * piece:(i + 1) * piece] = out[(i - back) * piece:(i - back + 1) * piece][::rng.choice([1, -1])]
    delay = int(0.013 * RATE)
    base = out + 0.6 * strings(t, seconds, (1661, 1760, 1865, 2489)) * np.exp(-t * 0.8) + 1.6 * hit(t)
    return wide(base, np.roll(base, delay)) * ends(t, seconds, down=0.12)


def indraft(seconds=1.6):
    """Alt suges inn, og så blir det helt stille."""
    t = times(seconds)
    swell = (t / seconds) ** 3.2
    air = band(rng.standard_normal(len(t)), 200, 3800)
    tone = np.sin(2 * np.pi * np.cumsum(60 + 240 * (t / seconds) ** 2) / RATE)
    out = (air + 0.8 * tone + 0.35 * strings(t, seconds, (415, 440, 466, 622))) * swell * np.minimum(1, (seconds - t) / 0.006)
    return wide(out, np.roll(out, 331))


def crunch(seconds=0.6):
    """Kjever som lukker seg."""
    t = times(seconds)
    out = np.zeros(len(t))
    for _ in range(26):
        at = rng.uniform(0, 0.32) ** 1.3
        s = np.maximum(0, t - at)
        out += (t > at) * rng.uniform(0.3, 1) * (band(rng.standard_normal(len(t)), 500, 4200) * np.exp(-s * 190) + 0.6 * np.sin(2 * np.pi * rng.uniform(140, 420) * s) * np.exp(-s * 90))
    wet = band(rng.standard_normal(len(t)), 180, 1300) * np.exp(-((t - 0.16) / 0.11) ** 2)
    return (out + 0.8 * wet + 1.2 * np.sin(2 * np.pi * 55 * t) * np.exp(-t * 13)) * ends(t, seconds, 0.003, 0.1)


def nails(seconds=1.5):
    """Klør mot metall."""
    t = times(seconds)
    n = len(t)
    out = np.zeros(n)
    for _ in range(4):
        pitch = rng.uniform(1500, 3300) * (1 + 0.10 * shaky(n, 3, 30))
        out += np.sin(2 * np.pi * np.cumsum(pitch) / RATE + 2.5 * np.sin(2 * np.pi * np.cumsum(pitch * 1.31) / RATE))
    grip = np.maximum(0, np.sin(2 * np.pi * np.cumsum(13 + 6 * shaky(n, 1, 5)) / RATE)) ** 0.6
    return band(out, 1100, 6500) * grip * np.sin(np.pi * t / seconds) ** 0.6 + 0.3 * band(rng.standard_normal(n), 2000, 6000) * grip


def mutter(seconds=1.9):
    """Noen som hvisker altfor fort, helt inntil øret."""
    t = times(seconds)
    n = len(t)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    at = 0.0
    while at < seconds - 0.16:
        long = rng.uniform(0.05, 0.15)
        middle = rng.choice([700, 1100, 1700, 2500, 3900])
        out += band(noise, middle * 0.7, middle * 1.5) * np.exp(-((t - at - long / 2) / (long / 2.4)) ** 2) * rng.uniform(0.5, 1)
        at += long * rng.uniform(0.8, 1.2)
    return out * ends(t, seconds, 0.1, 0.2)


save('skrik', torn(), 0.7)
save('skrik2', beast(), 0.7)
save('skrik3', stutter(), 0.62)
save('sug', indraft(), 0.6)
save('knas', crunch(), 0.7)
save('negler', nails(), 0.4)
save('mumle', mutter(), 0.6)


def shot(seconds=0.5):
    """Et skudd av energi: en tone som stuper, og en liten rest av strøm."""
    t = times(seconds)
    fall = 1500 * np.exp(-t * 16) + 95
    tone = np.sin(2 * np.pi * np.cumsum(fall) / RATE + 2.2 * np.sin(2 * np.pi * np.cumsum(fall * 0.51) / RATE))
    return (np.tanh(1.8 * tone) * np.exp(-t * 9) + 0.5 * band(rng.standard_normal(len(t)), 900, 6000) * np.exp(-t * 26)) * ends(t, seconds, 0.003, 0.1)


save('skudd', shot(), 0.55)


def giggle(seconds=1.3):
    """En liten, lys latter."""
    t = times(seconds)
    out = np.zeros(len(t))
    for i, (at, tone) in enumerate(((0.02, 620), (0.19, 700), (0.35, 660), (0.52, 740), (0.70, 690), (0.90, 590))):
        s = t - at
        on = (s > 0) * np.minimum(1, np.maximum(s, 0) / 0.02) * np.exp(-np.maximum(s, 0) * (17 if i < 5 else 9))
        pitch = tone * (1 + 0.12 * np.exp(-np.maximum(s, 0) * 18))
        phase = 2 * np.pi * np.cumsum(pitch) / RATE
        voice = np.sin(phase) + 0.5 * np.sin(2 * phase) + 0.28 * np.sin(3 * phase) + 0.10 * np.sin(5 * phase)
        out += voice * on + 0.12 * band(rng.standard_normal(len(t)), 1800, 5000) * on
    return out * ends(t, seconds, 0.005, 0.2)


def spring(seconds=0.6):
    """Boing."""
    t = times(seconds)
    pitch = 210 + 260 * t + 60 * np.sin(2 * np.pi * 17 * t) * np.exp(-t * 5)
    return np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t * 6) * ends(t, seconds, 0.004, 0.1)


def musicbox(seconds=2.6):
    """Noen toner fra en spilledåse, mens bamsen klemmer."""
    t = times(seconds)
    out = np.zeros(len(t))
    for i, tone in enumerate((1047, 1319, 1568, 2093, 1568, 1760, 2093)):
        s = np.maximum(t - 0.2 * i, 0)
        out += (t > 0.2 * i) * (np.sin(2 * np.pi * tone * s) + 0.3 * np.sin(2 * np.pi * tone * 2.76 * s) * np.exp(-s * 9)) * np.exp(-s * 4)
    return out * ends(t, seconds, 0.004, 0.4)


def abyss(seconds=3.2):
    """Ålen brøler under vann: et dypt stønn som bøyer seg, og bobler."""
    t = times(seconds)
    n = len(t)
    pitch = 58 + 34 * np.exp(-((t - 0.9) / 0.55) ** 2) + 5 * shaky(n, 2, 14)
    out = throat(pitch, ((130, 1), (330, 0.7), (720, 0.4), (1500, 0.12)), 0.6)
    out = band(out, 40, 1700) / 2 + 0.5 * np.sin(2 * np.pi * np.cumsum(pitch * 0.5) / RATE)
    for _ in range(26):
        at = int(rng.uniform(0.2, seconds - 0.3) * RATE)
        s = np.arange(int(0.07 * RATE)) / RATE
        low = rng.uniform(160, 520)
        out[at:at + len(s)] += 0.18 * np.sin(2 * np.pi * (low * s + low * 5 * s * s)) * np.sin(np.pi * s / 0.07)
    return out * ends(t, seconds, 0.12, 0.9)


save('fnis', giggle(), 0.4)
save('boing', spring(), 0.45)
save('spilledaase', musicbox(), 0.3)
save('dyp', abyss(), 0.7)


def slam(seconds=1.5):
    """Smellet i et jumpscare: alt på én gang, uten opptakt. Et brak, et dypt fall og mange skjeve strykere."""
    t = times(seconds)
    n = len(t)
    crash = band(rng.standard_normal(n), 60, 7000) * (np.exp(-t * 26) + 0.25 * np.exp(-t * 5))
    fall = np.sin(2 * np.pi * np.cumsum(34 + 80 * np.exp(-t * 9)) / RATE) * np.exp(-t * 3.2)
    metal = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((311, 443, 587, 831, 1109, 1571))) / 6 * np.exp(-t * 4)
    return np.tanh(1.5 * (0.9 * crash + 1.1 * fall + 0.7 * metal + 0.6 * strings(t, seconds))) * ends(t, seconds, 0.001, 0.6)


def bow(low, seconds=0.62):
    """En dyp stryker som drar til. Ålens egen puls er laget av to slike med ulik høyde."""
    t = times(seconds)
    phase = 2 * np.pi * np.cumsum(low * (1 + 0.012 * np.exp(-t * 14))) / RATE
    tone = sum(np.sin(k * phase + 0.3 * k * k) / k ** 1.15 for k in range(1, 15))
    rasp = band(rng.standard_normal(len(t)), 180, 1500) * (0.5 + 0.5 * np.sin(phase))
    env = np.minimum(1, t / 0.035) * np.exp(-t * 3.6)
    return np.tanh(0.9 * tone + 0.35 * rasp) * env * ends(t, seconds, 0.004, 0.15)


def snap(seconds=0.55):
    """Kjeven som smeller igjen: et hardt klakk, tenner mot tenner, og vannet som slår sammen."""
    t = times(seconds)
    n = len(t)
    clack = band(rng.standard_normal(n), 500, 4200) * np.exp(-t * 60)
    thud = np.sin(2 * np.pi * np.cumsum(60 + 150 * np.exp(-t * 30)) / RATE) * np.exp(-t * 11)
    later = np.maximum(t - 0.05, 0)
    teeth = band(rng.standard_normal(n), 1500, 6000) * np.exp(-later * 45) * (t > 0.05)
    wash = band(rng.standard_normal(n), 80, 900) * np.exp(-t * 7)
    return np.tanh(2.2 * clack + 1.3 * thud + 0.8 * teeth + 0.5 * wash) * ends(t, seconds, 0.001, 0.15)


def spit(seconds=0.7):
    """Noe vått som harkes opp og kastes."""
    t = times(seconds)
    n = len(t)
    gurgle = throat(95 + 50 * shaky(n, 4, 25), ((300, 1), (900, 0.7), (2100, 0.3)), 0.9) * (0.5 + 0.5 * np.sin(2 * np.pi * 24 * t)) * np.exp(-((t - 0.2) / 0.13) ** 2)
    throw = band(rng.standard_normal(n), 700, 5000) * np.exp(-np.maximum(t - 0.33, 0) * 16) * (t > 0.33)
    return (gurgle + 0.9 * throw) * ends(t, seconds, 0.02, 0.15)


def rush(seconds=1.3):
    """En stor kropp som skyter fart gjennom vannet."""
    t = times(seconds)
    n = len(t)
    swell = np.minimum(1, t / 0.55) ** 2 * np.exp(-np.maximum(t - 0.6, 0) * 4)
    return (band(rng.standard_normal(n), 45, 420) + 0.5 * band(rng.standard_normal(n), 400, 1600) * swell + 0.6 * np.sin(2 * np.pi * np.cumsum(38 + 30 * swell) / RATE)) * swell * ends(t, seconds, 0.02, 0.3)


save('smell', slam(), 0.75)
save('jakt1', bow(41.2), 0.75)
save('jakt2', bow(49.0), 0.75)
save('glefs', snap(), 0.75)
save('spytt', spit(), 0.55)
save('brus', rush(), 0.6)


# --- Plasmablasteren ---

def sizzle(n, low, high, grains):
    """Plasma som freser: støy hakket opp i tilfeldige små utbrudd."""
    t = np.arange(n) / RATE
    gate = np.clip(shaky(n, grains, grains * 6) * 1.6, 0, None) ** 1.5
    return band(rng.standard_normal(n), low, high) * gate * (0.7 + 0.3 * np.sin(2 * np.pi * 63 * t))


def swept(t, top, bottom, fall, bend=0.0, rate=37):
    """En tone som stuper, med litt vibrering, og fasen til den."""
    pitch = bottom + (top - bottom) * np.exp(-t * fall)
    return 2 * np.pi * np.cumsum(pitch * (1 + bend * np.sin(2 * np.pi * rate * t))) / RATE


def slide(t, at):
    """Løpet slår bakover og smekker fram igjen: tungt stål mot stål."""
    out = np.zeros(len(t))
    for when, loud in ((at, 1), (at + 0.085, 0.7)):
        late = np.maximum(t - when, 0)
        ring = sum(np.sin(2 * np.pi * f * late + i) * np.exp(-late * (26 + 9 * i)) for i, f in enumerate((214, 487, 1130, 2270))) / 4
        out += loud * (t > when) * (ring + 0.8 * band(rng.standard_normal(len(t)), 500, 3800) * np.exp(-late * 95))
    return out


def goo(t, at, low=240, high=900):
    """Noe tykt og smeltet som klasker og bobler."""
    late = np.maximum(t - at, 0)
    out = np.zeros(len(t))
    for _ in range(16):
        when = at + rng.exponential(0.11)
        s_ = np.maximum(t - when, 0)
        f_ = rng.uniform(low, high)
        out += (t > when) * np.sin(2 * np.pi * (f_ * s_ + f_ * 3.2 * s_ ** 2)) * np.exp(-s_ * rng.uniform(28, 60)) * rng.uniform(0.3, 1)
    return (0.5 * out + 0.8 * band(rng.standard_normal(len(t)), 120, 1100) * np.exp(-late * 16)) * (t > at)


def plasma_shot(seconds=1.0, deep=1.0):
    """Et dunk i brystet, plasma som rives løs, en metallisk tone som stuper, og løpet som slår bakover."""
    t = times(seconds)
    n = len(t)
    thump = np.sin(swept(t, 190 * deep, 36 * deep, 20)) * np.exp(-t * 7.5)
    pop = np.sin(swept(t, 420 * deep, 48 * deep, 30)) * np.exp(-t * 12)
    carrier = swept(t, 1500 * deep, 150 * deep, 13, 0.06)
    ring = np.sin(carrier + 3.6 * np.exp(-t * 6) * np.sin(carrier * 1.414)) * np.exp(-t * 8)
    snap = band(rng.standard_normal(n), 900, 7500) * np.exp(-t * 60)
    tail = sizzle(n, 600, 5200, 45) * np.exp(-t * 5) * np.minimum(1, t / 0.03)
    mono = np.tanh(2.1 * (1.5 * thump + 0.9 * pop + 0.6 * ring + 0.7 * snap + 0.55 * goo(t, 0.02))) + 0.45 * tail + 0.40 * slide(t, 0.07)
    return mono * ends(t, seconds, 0.0015, 0.25)


def plasma_heavy(seconds=1.7):
    """Det store skuddet: et sug på et øyeblikk, så hele den dype versjonen med et rom rundt."""
    t = times(seconds)
    n = len(t)
    shot = np.zeros(n)
    low = plasma_shot(seconds, 0.52)
    shot[:] = low
    sub = np.sin(swept(t, 120, 31, 7)) * np.exp(-t * 3.6)
    howl = np.sin(swept(t, 760, 88, 4.2, 0.12, 21)) * np.exp(-t * 3.4)
    tail = sizzle(n, 500, 5000, 30) * np.exp(-t * 2.8)
    x = np.tanh(1.5 * (shot + 1.1 * sub + 0.45 * howl)) + 0.5 * tail
    for gap, much in ((0.083, 0.28), (0.171, 0.18), (0.293, 0.11)):  # ekko i hallen
        k = int(gap * RATE)
        x[k:] += much * band(x, 60, 2400)[:-k]
    return x * ends(t, seconds, 0.0015, 0.5)


def plasma_hit(seconds=1.2):
    """Kulen treffer: et tungt, vått klask, så renner det og brenner seg inn."""
    t = times(seconds)
    n = len(t)
    slap_ = band(rng.standard_normal(n), 160, 3600) * np.exp(-t * 30)
    drop = np.sin(swept(t, 230, 44, 22)) * np.exp(-t * 10)
    burn = sizzle(n, 1300, 7500, 60) * np.exp(-t * 3.4) * np.minimum(1, t / 0.02)
    return (np.tanh(2.0 * (slap_ + 1.2 * drop + 0.9 * goo(t, 0.015, 160, 700))) + 0.7 * burn) * ends(t, seconds, 0.001, 0.4)


def plasma_burst(seconds=2.0):
    """Den store kulen sprenges: et dypt brak, et skrikende etterslep og glør som freser."""
    t = times(seconds)
    n = len(t)
    crack = band(rng.standard_normal(n), 90, 5000) * (np.exp(-t * 20) + 0.22 * np.exp(-t * 3.5))
    sub = np.sin(swept(t, 150, 29, 9)) * np.exp(-t * 3)
    warp = np.sin(swept(t, 1300, 70, 6, 0.2, 17)) * np.exp(-t * 5)
    embers = sizzle(n, 1200, 7500, 55) * np.exp(-t * 2.4)
    return (np.tanh(1.8 * (crack + 1.3 * sub + 0.4 * warp + 0.8 * goo(t, 0.05, 110, 600))) + 0.45 * embers) * ends(t, seconds, 0.001, 0.6)


def charge(seconds=6.0):
    """Ladingen: en tone som stiger i ett sekund, og så synger og skjelver til du slipper."""
    t = times(seconds)
    n = len(t)
    up = np.clip((t - 0.0) / 1.0, 0, 1)
    pitch = 70 * 2 ** (2.6 * up ** 1.4) * (1 + (0.012 + 0.02 * up) * np.sin(2 * np.pi * (7 + 16 * up) * t))
    phase = 2 * np.pi * np.cumsum(pitch) / RATE
    hum = np.sin(phase) + 0.6 * np.sin(2.01 * phase + 1.4 * np.sin(phase * 0.5)) + 0.35 * np.sin(3.98 * phase)
    crackle = sizzle(n, 1800, 8000, 40) * (0.15 + 0.85 * up)
    return (np.tanh(1.2 * hum) * (0.25 + 0.75 * up) + 0.5 * crackle) * ends(t, seconds, 0.03, 0.8)


def steam(seconds=1.6):
    """Lukene spretter opp, og varm damp går ut."""
    t = times(seconds)
    n = len(t)
    clunk = sum(np.sin(2 * np.pi * f * t) for f in (180, 437, 911)) / 3 * np.exp(-t * 32)
    hiss = band(rng.standard_normal(n), 1500, 9000) * np.exp(-np.maximum(t - 0.12, 0) * 2.6) * np.minimum(1, np.maximum(t - 0.05, 0) / 0.05)
    down = np.sin(swept(t, 420, 55, 2.2, 0.03)) * np.exp(-t * 2.5) * 0.4
    return (1.1 * clunk + 0.6 * hiss + down) * ends(t, seconds, 0.002, 0.4)


def click(seconds=0.4):
    """Lukene smekker igjen, og en liten tone sier at den er klar."""
    t = times(seconds)
    late = np.maximum(t - 0.07, 0)
    snap_ = band(rng.standard_normal(len(t)), 700, 5000) * (np.exp(-t * 130) + 0.8 * (t > 0.07) * np.exp(-late * 120))
    tone = np.sin(2 * np.pi * 620 * t + 1.5 * np.sin(2 * np.pi * 930 * t)) * (t > 0.07) * np.exp(-late * 16)
    return (snap_ + 0.45 * tone) * ends(t, seconds, 0.002, 0.1)


save('plasma', plasma_shot(), 0.75)
save('plasmastor', plasma_heavy(), 0.85)
save('plasmatreff', plasma_hit(), 0.65)
save('plasmasmell', plasma_burst(), 0.85)
save('lad', charge(), 0.5)
save('damp', steam(), 0.6)
save('klikk', click(), 0.5)


def crash_down(seconds=2.4):
    """En hånd på størrelse med en bil slår i gulvet: et dypt drønn, metall som gir etter, og biter som regner ned."""
    t = times(seconds)
    n = len(t)
    boom_ = np.sin(swept(t, 110, 27, 8)) * np.exp(-t * 2.6)
    knock = band(rng.standard_normal(n), 60, 1800) * np.exp(-t * 17)
    metal_ = sum(np.sin(2 * np.pi * f * t * (1 - 0.02 * t) + i) * np.exp(-t * (2.2 + 0.8 * i)) for i, f in enumerate((83, 127, 211, 347, 521, 797))) / 4
    bits = np.zeros(n)
    for _ in range(38):
        at = int(rng.uniform(0.08, seconds - 0.4) ** 1.2 * RATE) % (n - 4000)
        s_ = np.arange(3000) / RATE
        bits[at:at + 3000] += rng.uniform(0.05, 0.3) * np.sin(2 * np.pi * rng.uniform(500, 3200) * s_) * np.exp(-s_ * rng.uniform(40, 120))
    return np.tanh(1.6 * (1.2 * boom_ + 1.1 * knock + 0.5 * metal_) + 0.5 * bits * np.exp(-t * 0.8)) * ends(t, seconds, 0.001, 0.8)


save('nedslag', crash_down(), 0.85)
