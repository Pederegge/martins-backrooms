"""Lager lyden til minnene: stemmen din, regnet, klappingen, radioen og ropene til vennene.

Ordene leses av talemodellen Kokoro (Apache 2.0) med en ferdig, kunstig stemme. Ingen ekte person er tatt opp.
Installering og modell: se mimic.py. Kjør: python minner.py ../lyd mappe-med-modellen [navn ...]
Uten navn lages alt på nytt. Navnene på filene står også i minne.js, klapp.js og aperop.js.
"""
import sys

import numpy as np
from kokoro_onnx import Kokoro
import subprocess

import lyder
from lyder import RATE, add, band, noise, save, slow, times

WHO = 'am_puck'  # ung og vennlig, og litt lysere enn den er lest inn
PIP = 'Pip: '    # disse sier Pip over radioen, med en annen og lysere stemme
SAID = {'skjerf': ["That's Bo. My big friend.", 'I was cold. He shared his scarf.', 'Bo takes care of everyone.', 'Who takes care of Bo now?'],
        'blomst': ["That's Kiki. She gave me a flower.", 'I wanted to tell her something nice.', 'Then Pip fell out of a tree!', 'I never told her.'],
        'briller': ["That's Pip. My best friend.", 'He can fix anything.', 'But he sees nothing without his glasses.', 'Hold on, Pip. I have them.'],
        'dor': ['She told me to run.', 'So I ran.', 'Not this time.'],
        'strand': ['That is the island!', 'Hold on, Pip!', 'Someone is coming!', 'Pip!', 'They locked him up.', 'I need a key.'],
        'by': [PIP + 'Is anyone there? It\'s me, Pip!', PIP + 'I\'m on an island. I\'m scared.', 'Pip! I\'m coming!', 'I need a boat.'],
        'havet': ['Where am I?', 'Kiki!', "I'm coming!", 'The way to Kiki! It needs three pearls.'],
        'bum': ['Sun! Am I home?', 'Pip? Is that you?', 'My Pip would answer me.'],
        'kopi': ['Bo?', 'And Bo? And Bo?', 'Which one is my friend?'],
        'arena': ['I will get you down!', 'A sword!'],
        'skip': ['All of us!', 'I am alone.', 'We are not all here.', 'That ship can take us home.']}


def read(text, speed=0.78):
    pip = text.startswith(PIP)
    x, rate = Kokoro_.create(text.removeprefix(PIP), voice='bm_fable' if pip else WHO, speed=speed, lang='en-us')
    out = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', f'rubberband=pitch={1.5 if pip else 1.16}:formant=shifted', '-ar', str(RATE), '-f', 'f32le', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True)
    x = np.frombuffer(out.stdout, '<f4').astype(float)
    loud = np.flatnonzero(np.abs(x) > 0.02 * np.abs(x).max())
    x = x[max(0, loud[0] - 900):loud[-1] + 4000]
    if pip:  # gjennom en liten høyttaler, med sus
        x = np.tanh(2.6 * band(x, 480, 3300) / np.abs(x).max())
        return 0.9 * x + 0.05 * band(noise(len(x)), 700, 4000)
    return band(np.tanh(1.2 * x / np.abs(x).max()), 110, 9000)


def regn(seconds=8):
    """Regn på blader. En sløyfe."""
    n = int(seconds * RATE)
    out = 0.5 * band(noise(n), 900, 7000) * slow(n, 3, 0.8, 1.0) + 0.25 * band(noise(n), 250, 900)
    for _ in range(int(seconds * 34)):
        t = times(0.03)
        drop = np.sin(2 * np.pi * lyder.rng.uniform(900, 3200) * t) * np.exp(-t * 190) * lyder.rng.uniform(0.3, 1.6)
        add(out, lyder.rng.uniform(0, seconds), drop)
    return out


def klapp(low, long, seed):
    """To håndflater som treffes: et smell, og et lite hulrom mellom dem."""
    rng = np.random.default_rng(seed)
    t = times(0.24)
    out = np.zeros(len(t))
    for start, level in ((0, 1), (0.006, 0.6), (0.013, 0.35)): # fingrene treffer ikke helt samtidig
        s = np.maximum(0, t - start)
        out += level * (t >= start) * band(rng.standard_normal(len(t)), low, 5200) * np.exp(-s * long)
    out += 0.8 * np.sin(2 * np.pi * low * 1.15 * t) * np.exp(-t * 75)
    return out


def skurr(seconds=6):
    """Radio uten stasjon: sus som går opp og ned, knitring og noe som kunne vært en stemme. En sløyfe."""
    n = int(seconds * RATE)
    out = 0.35 * band(noise(n), 700, 4200) * slow(n, 4, 0.35, 1.0) * slow(n, 11, 0.7, 1.0)
    out += 0.5 * band(noise(n), 260, 900) * np.maximum(0, slow(n, 17) * slow(n, 5) - 0.25)
    for _ in range(int(seconds * 13)):
        t = times(0.012)
        add(out, lyder.rng.uniform(0, seconds), lyder.rng.normal(0, 1.1) * band(noise(len(t)), 500, 6000) * np.exp(-t * 420))
    return out


def svar(seconds=2.6):
    """Noen svarer på radioen: tre dype støt med sus i."""
    t = times(seconds)
    out = np.zeros(len(t))
    for i, start in enumerate((0.05, 0.75, 1.45)):
        s = np.maximum(0, t - start)
        shape = (t >= start) * np.minimum(1, s * 30) * np.exp(-s * 5)
        out += shape * (np.sin(2 * np.pi * (96 - 9 * i) * t) + 0.5 * np.sin(2 * np.pi * (193 - 18 * i) * t) + 0.5 * band(noise(len(t)), 300, 2400))
    return np.tanh(1.6 * out)


def rop(notes, formants, breath, dark, seconds):
    """En ape som roper langt borte. notes er [start, lengde, fra Hz, til Hz, styrke]."""
    t = times(seconds)
    out = np.zeros(len(t))
    for start, long, low, high, level in notes:
        u = np.clip((t - start) / long, 0, 1)
        on = (t >= start) & (t < start + long)
        pitch = low + (high - low) * np.sin(np.pi / 2 * u) + 0.012 * low * np.sin(2 * np.pi * 6.5 * t) * u
        phase = 2 * np.pi * np.cumsum(pitch * on) / RATE
        voice = np.zeros(len(t))
        for k in range(1, 9):
            f = pitch * k
            loud = sum(np.exp(-((f - c) / w) ** 2) for c, w in formants) + 0.05
            voice += loud * np.sin(k * phase + 0.3 * k) / k ** 0.6
        shape = np.sin(np.pi * u) ** 0.6 * on
        out += level * shape * (voice + breath * band(noise(len(t)), low * 1.5, high * 5))
    return lyder.room(out / np.abs(out).max(), 1.9, 0.5, dark)


ROP = {
    # Pip piper, fort og oppover.
    'rop-pip': lambda: rop([[0.05, 0.13, 900, 1350, 0.8], [0.27, 0.12, 980, 1500, 0.9], [0.47, 0.24, 1050, 1750, 1]], [(1400, 700), (2900, 900)], 0.25, 4200, 2.4),
    # Bo brummer lavt, to toner.
    'rop-bo': lambda: rop([[0.05, 0.75, 98, 116, 0.9], [0.95, 1.25, 112, 86, 1]], [(180, 130), (430, 180)], 0.12, 1300, 3.4),
    # Kiki synger halvparten av en melodi, og så blir det stille.
    'rop-kiki': lambda: rop([[0.05, 0.42, 440, 523, 0.7], [0.52, 0.36, 523, 659, 0.8], [0.94, 0.62, 659, 784, 1], [1.62, 0.3, 784, 698, 0.8], [1.96, 0.95, 587, 659, 0.8]], [(700, 380), (1500, 500)], 0.1, 3400, 4.4),
}


if __name__ == '__main__':
    only = sys.argv[3:]
    wanted = lambda name: not only or name in only
    for name, make in ROP.items():
        if wanted(name):
            save(name, make(), False, 0.8, 80)
    if wanted('skurr'):
        save('skurr', skurr(), True, 0.5, 80)
    if wanted('svar'):
        save('svar', svar(), False, 0.8, 80)
    Kokoro_ = Kokoro(f'{sys.argv[2]}/kokoro-v1.0.onnx', f'{sys.argv[2]}/voices-v1.0.bin')
    for name, lines in SAID.items():
        if not wanted(name):
            continue
        for i, text in enumerate(lines):
            x = read(text)
            print(name, i + 1, round(len(x) / RATE, 2), text)
            save(f'husk-{name}{i + 1}', x, False, 0.85, 64)
    if only:
        sys.exit()
    save('regn', regn(), True, 0.5, 80)
    save('klapp', klapp(720, 62, 1), False, 0.85, 80)
    save('klapp-2', klapp(620, 56, 2), False, 0.85, 80)
