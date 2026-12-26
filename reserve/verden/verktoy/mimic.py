"""Lager stemmene til Mimicen: den den har kopiert, som er forvrengt og hakker, og dens egen, som er dyp og fremmed.

Ordene leses av talemodellen Kokoro (Apache 2.0) med ferdige, kunstige stemmer. Ingen ekte person er tatt opp.
pip install kokoro-onnx numpy, og ffmpeg med rubberband. Modellen, kokoro-v1.0.onnx og voices-v1.0.bin, ligger på
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Kjør: python mimic.py ../lyd mappe-med-modellen
Navnene på filene står også i mimic.js.
"""
import subprocess
import sys

import numpy as np
from kokoro_onnx import Kokoro

import lyder
from lyder import RATE, band, noise, save, times

CAST = {'a': 'af_heart', 'b': 'am_puck'}  # to stemmer den kan ha stjålet
OWN = 'am_onyx'
# Det den sier bak glasset, og når den er ute og går mot deg. Tallet er hvor ødelagt stemmen er.
GLASS = [('I am normal chimp.', 0.35), ('Let out me. Please. Me.', 0.5), ('Friend. Friend. Friend.', 0.6), ('I have two arms. Yes.', 0.45), ('Hello, same as me.', 0.4)]
LOOSE = [('Wait. Wait for me!', 0.4), ("It's me. Your friend.", 0.55), ("Don't run. I am the real one.", 0.75), ('Why are you running?', 0.9)]
SWITCH = ("I'm your friend. Your friend.", 'Not. Your. Friend.')
TRUE = ['You let me out.', 'I can see you.', 'I have your voice now.', 'Come back here.']
TRAPPED = ['Let me out.', 'I know your face.']

voice = Kokoro(f'{sys.argv[2]}/kokoro-v1.0.onnx', f'{sys.argv[2]}/voices-v1.0.bin')
rng = np.random.default_rng(4)


def ffmpeg(x, chain, rate=RATE):
    out = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', chain, '-ar', str(RATE), '-f', 'f32le', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True)
    return np.frombuffer(out.stdout, '<f4').astype(float)


def read(text, who, speed=1.0):
    x, rate = voice.create(text, voice=who, speed=speed, lang='en-us')
    x = ffmpeg(x, 'anull', rate)
    loud = np.flatnonzero(np.abs(x) > 0.02 * np.abs(x).max())
    x = x[max(0, loud[0] - 900):loud[-1] + 2500]
    return x / np.abs(x).max()


def pitch(x, by, formant='shifted', tempo=1.0):
    return ffmpeg(x, f'rubberband=pitch={by}:tempo={tempo}:formant={formant}')


def mix(*layers):
    out = np.zeros(max(len(x) for x, _ in layers))
    for x, level in layers:
        out[:len(x)] += level * x
    return out


def late(x, seconds):
    return np.concatenate([np.zeros(int(seconds * RATE)), x])


def stutter(x, times_, length):
    """Hakker: en liten bit gjentas midt i et ord."""
    power = np.convolve(np.abs(x), np.ones(2000) / 2000, 'same')
    n = int(length * RATE)
    spots = np.flatnonzero(power > 0.45 * power.max())
    spots = spots[(spots > n) & (spots < len(x) - 2 * n)]
    edge = np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / 130)
    for at in sorted(rng.choice(spots, times_), reverse=True):
        x = np.concatenate([x[:at], *[x[at:at + n] * edge * (0.95 - 0.12 * i) for i in range(int(rng.integers(2, 4)))], x[at:]])
    return x


def copied(text, who, broken):
    """Stemmen den har kopiert. Du hører hva den sier, men den vakler, hakker og går i stykker innimellom."""
    x = stutter(read(text, CAST[who], 0.92), 1 + int(broken > 0.5), 0.075)
    n = len(x)
    s = np.arange(n) / RATE
    # Tonen vakler, som på et bånd som drar.
    wow = 1 + 0.035 * broken * (np.sin(2 * np.pi * 1.7 * s + 1) + np.sin(2 * np.pi * 4.3 * s))
    x = np.interp(np.cumsum(wow), np.arange(n), x)
    double = late(pitch(x, 0.89), 0.017)
    metal = x * np.sin(2 * np.pi * 63 * s)
    y = mix((x, 1), (double, 0.55 * broken), (metal, 0.6 * broken))
    # Korte biter blir til grove trapper, som en ødelagt høyttaler.
    for at in rng.uniform(0.1, 0.85, 1 + int(3 * broken)):
        a, b = int(at * n), int(at * n) + int(rng.uniform(0.07, 0.16) * RATE)
        step = int(rng.integers(12, 22))
        part = np.repeat(y[a:b:step], step)[:b - a]
        y[a:a + len(part)] = np.round(part * 9) / 9
    return band(np.tanh(1.7 * y), 170, 8500)


def true(text, speed=0.8):
    """Dens egen stemme: flere dype stemmer som ikke er helt samtidige, med pust og knurring under."""
    x = pitch(read(text, OWN, speed), 1, tempo=0.8)
    deep = pitch(x, 0.7, 'preserved')  # denne bærer ordene
    big = late(pitch(x, 0.72), 0.012)
    under = late(pitch(x, 0.5), 0.02)
    y = mix((deep, 1), (big, 0.35), (under, 0.3))
    s = np.arange(len(y)) / RATE
    follow = np.convolve(np.abs(y), np.ones(900) / 900, 'same')
    growl = 1 + 0.2 * np.sign(np.sin(2 * np.pi * (31 * s + 0.8 * np.sin(2 * np.pi * 3 * s)))) * np.sin(2 * np.pi * 31 * s) ** 2
    air = band(noise(len(y)), 700, 5000)
    y = y * growl + 0.12 * follow * air / air.std()
    return band(np.tanh(1.6 * y), 55, 7500)


def switch(who):
    """Den kopierte stemmen synker og ryker midt i ordet, og så kommer den egne fram."""
    x = copied(SWITCH[0], who, 0.8)
    n = len(x)
    s = np.arange(n) / n
    speed = 1 - 0.62 * np.clip((s - 0.35) / 0.65, 0, 1) ** 0.8
    at = np.cumsum(speed)
    at = np.interp(np.arange(0, n * 1.7), np.arange(n), at, right=np.inf)
    fallen = np.interp(at[at < n - 1], np.arange(n), x)
    fallen[-9000:] *= np.linspace(1, 0, min(9000, len(fallen)))
    own = true(SWITCH[1], 0.72)
    return mix((fallen / np.abs(fallen).max(), 0.85), (late(own / np.abs(own).max(), len(fallen) / RATE - 0.22), 1))


def write(name, x, level=0.8):
    save(f'mimic-{name}', np.concatenate([x, np.zeros(int(0.08 * RATE))]), False, level, 64)


for who in CAST:
    for kind, lines in (('glass', GLASS), ('ute', LOOSE)):
        for i, (text, broken) in enumerate(lines):
            write(f'{kind}{i + 1}-{who}', copied(text, who, broken))
    write(f'skifte-{who}', switch(who), 0.9)
for kind, lines in (('egen', TRUE), ('fanget', TRAPPED)):
    for i, text in enumerate(lines):
        write(f'{kind}{i + 1}', true(text), 0.9)
