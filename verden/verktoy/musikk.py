"""Lager soulmusikken til Chimps. Melodien, riffene, strykerne og rytmen er skrevet her og er våre egne.

Alle stykkene bygger på det samme motivet: to korte rop oppover, som en apekatt, og et svar nedover (CALL og ANSWER).
Instrumentene kommer fra lydbanken MuseScore General (MIT, deler er CC0), så ingen plater er samplet.

Trenger numpy, ffmpeg og fluidsynth (apt install fluidsynth musescore-general-soundfont-lossless).
Kjør: python musikk.py ../lyd [navn ...]
"""
import os
import struct
import subprocess
import sys
import tempfile
import wave
import zlib
from concurrent.futures import ThreadPoolExecutor

import numpy as np

BANK = os.environ.get('LYDBANK', '/usr/share/sounds/sf2/MuseScore_General_Full.sf2')
RATE = 44100
PAD = 0.2      # samme tall som i lyd.js
TAIL = 5.0     # så lenge kan den siste tonen klinge inn i starten av sløyfa
TICKS = 480

# --- Instrumentene: nummer i lydbanken, styrke, plass fra venstre (-1) til høyre (1), romklang, laveste og høyeste frekvens ---
STEMS = {
    'drums': (None, 1.0, 0.0, 0.10, 35, 14000),
    'perc': (None, 0.55, 0.35, 0.16, 180, 13000),
    'bass': (33, 0.95, 0.0, 0.03, 35, 4200),
    'keys': (4, 0.50, -0.35, 0.14, 120, 7000),
    'guitar': (28, 0.42, 0.5, 0.10, 250, 7500),
    'wah': (7, 0.40, 0.45, 0.10, 200, 5200),
    'trumpet': (56, 0.62, 0.22, 0.22, 200, 9500),
    'section': (61, 0.60, 0.05, 0.22, 140, 9500),
    'sax': (66, 0.50, 0.38, 0.20, 120, 7500),
    'trombone': (57, 0.60, -0.22, 0.22, 80, 7000),
    'horn': (60, 0.70, -0.30, 0.34, 80, 6000),
    'mute': (59, 0.50, 0.30, 0.45, 300, 6500),
    'violins': (48, 0.80, -0.42, 0.34, 200, 11000),
    'violas': (49, 0.62, 0.15, 0.34, 130, 8000),
    'cellos': (48, 0.70, 0.42, 0.30, 60, 5000),
    'tremolo': (44, 0.75, -0.15, 0.45, 150, 9000),
    'pizz': (45, 0.75, -0.30, 0.28, 90, 9000),
    'timpani': (47, 0.85, -0.10, 0.34, 35, 4000),
    'vibes': (11, 0.55, 0.25, 0.42, 200, 8000),
    'celesta': (8, 0.50, -0.25, 0.50, 250, 8000),
    'harp': (46, 0.62, 0.35, 0.42, 100, 8000),
    'flute': (73, 0.55, 0.20, 0.38, 250, 9000),
    'choir': (52, 0.55, 0.0, 0.50, 150, 5000),
}
KIT = {'k': 36, 's': 38, 'r': 37, 'h': 42, 'o': 46, 'c': 49, 'd': 51, 'l': 45, 'm': 47, 't': 50, 'f': 41}
PERC = {'b': 54, 'q': 63, 'g': 64, 'n': 62, 'a': 70, 'w': 76, 'y': 77, 'z': 69}  # tamburin, congas, maracas, treblokker, cabasa

# --- Harmonien ---
KINDS = {
    'maj9': [0, 4, 7, 11, 2], '69': [0, 4, 7, 9, 2], 'm9': [0, 3, 7, 10, 2], '13': [0, 4, 7, 10, 2, 9],
    'sus': [0, 5, 7, 10, 2], '7#9': [0, 4, 7, 10, 3], 'm6': [0, 3, 7, 9, 2],
}
C, DB, EB, F, G, AB, BB = 0, 1, 3, 5, 7, 8, 10
SUN = [(EB, '69'), (C, 'm9'), (AB, 'maj9'), (BB, '13')]
LIFT = [(AB, 'maj9'), (G, 'm9'), (F, 'm9'), (BB, 'sus')]
DUSK = [(C, 'm9'), (F, '13'), (AB, 'maj9'), (G, '7#9')]
# Snikingen, natta, havet, romskipet og jakten har de samme akkordene og den samme takten. Derfor kan spillet gli mellom dem midt i en frase.
DARK = [(C, 'm9'), (C, 'm9'), (AB, 'maj9'), (G, '7#9'), (C, 'm9'), (C, 'm9'), (F, 'm6'), (G, '7#9'),
        (AB, 'maj9'), (DB, 'maj9'), (F, 'm6'), (G, '7#9')]

# --- Motivet: (slag, tone, lengde) over fire takter ---
CALL = [(0, 72, .22), (.25, 77, .6), (1, 72, .22), (1.25, 77, .6), (2, 79, .7), (2.75, 77, .22), (3, 75, .45), (3.5, 72, .9)]
ANSWER = [(4.5, 75, .45), (5, 77, .45), (5.5, 75, .45), (6, 72, 1.4)]
CALL2 = [(8, 72, .22), (8.25, 77, .6), (9, 72, .22), (9.25, 77, .6), (10, 80, .7), (10.75, 79, .22), (11, 77, .45), (11.5, 75, .45)]
CLOSE = [(12, 77, .7), (12.75, 75, .22), (13, 74, .45), (13.5, 70, 1.8)]
THEME = CALL + ANSWER + CALL2 + CLOSE
# Strykerne svarer der blåserne puster.
REPLY = [(0, 79, 2.9), (3, 82, .5), (3.5, 84, .5), (4, 82, 2.4), (6.5, 79, .25), (6.75, 82, .25), (7, 84, .25), (7.25, 86, .25), (7.5, 87, .5),
         (8, 87, 2.9), (11, 86, .5), (11.5, 84, .5), (12, 86, 1.9), (14, 86, .25), (14.25, 84, .25), (14.5, 82, .25), (14.75, 80, .25),
         (15, 79, .25), (15.25, 77, .25), (15.5, 75, .25), (15.75, 74, .25)]
# Den syngende delen, der strykerne har melodien.
SONG = [(0, 72, 1.5), (1.5, 75, .5), (2, 79, 2), (4, 77, 1), (5, 74, 1), (6, 70, 1.5), (7.5, 72, .5),
        (8, 80, 1.5), (9.5, 79, .5), (10, 75, 1), (11, 72, 1), (12, 75, 1.5), (13.5, 77, .5), (14, 80, 1), (15, 82, 1)]


class Song:
    """Et stykke. Toner legges inn med slag fra starten, og alt over siste takt fortsetter fra begynnelsen."""

    def __init__(self, name, bar, chords, key=0, swing=.03, warm=1.4, bright=15000, space=1.0, loud=-16.5):
        self.name, self.bar, self.chords, self.key = name, bar, chords, key
        self.bars = len(chords)
        self.swing, self.warm, self.bright, self.space, self.loud = swing, warm, bright, space, loud
        self.notes = {}
        self.bends = {}
        self.levels = {}
        self.rng = np.random.default_rng(zlib.crc32(name.encode()))

    def chord(self, beat):
        return self.chords[int(beat // 4) % self.bars]

    def tones(self, beat):
        root, kind = self.chord(beat)
        return [(root + i) % 12 for i in KINDS[kind]]

    def under(self, beat, pitch, count, gap=3):
        """Akkordtonene rett under en tone, til stemmene som følger melodien."""
        found, p = [], pitch - gap
        while len(found) < count:
            if p % 12 in self.tones(beat):
                found.append(p)
                p -= gap - 1
            p -= 1
        return found

    def note(self, stem, beat, pitch, length, vel, loose=.012):
        step = round(beat * 4)
        if abs(beat * 4 - step) < 1e-6 and step % 2:
            beat += self.swing
        beat += self.rng.normal(0, loose)
        vel = int(np.clip(vel + self.rng.normal(0, 4), 8, 126))
        shift = 0 if stem in ('drums', 'perc') else self.key
        self.notes.setdefault(stem, []).append((max(0, beat), int(pitch) + shift, max(.05, length), vel))

    def fall(self, stem, beat, length, depth=-5):
        """Blåserne slipper tonen nedover."""
        for i in range(9):
            self.bends.setdefault(stem, []).append((beat + length * i / 8, depth * (i / 8) ** 2))
        self.bends[stem].append((beat + length + .12, 0))

    # --- Rytmen ---
    def hits(self, stem, bar, patterns, level=1.0):
        table = PERC if stem == 'perc' else KIT
        for key, pattern in patterns.items():
            for i, mark in enumerate(pattern):
                if mark != '.':
                    self.note(stem, bar * 4 + i * 4 / len(pattern), table[key], .2, (18 + int(mark) * 12) * level, .008)

    def groove(self, bars, kind='soul', level=1.0, fills=4, crash=True):
        grooves = {
            'soul': [{'k': '9..6..8...7..5..', 's': '....9..2.2..9..3', 'h': '7.5.7.5.7.5.7...', 'o': '..............6.'},
                     {'k': '9.7....8..9.....', 's': '....9..2..3.9.2.', 'h': '7.5.7.5.7.5.7.5.'}],
            'easy': [{'k': '8......5..7.....', 'r': '....7.......7..3', 'h': '6.4.6.4.6.4.6.4.'},
                     {'k': '8......5..7..4..', 'r': '....7..3....7...', 'h': '6.4.6.4.6.4.5...', 'o': '..............4.'}],
            'sneak': [{'k': '8......4..6.....', 'r': '........7.......', 'h': '4.2.3.2.4.2.3.2.'},
                      {'k': '8......4......5.', 'r': '........7....3..', 'h': '4.2.3.2.4.2.32..'}],
            'chase': [{'k': '9...8.8...9...7.', 's': '....9..3.3..9.3.', 'h': '8.6.8.6.8.6.8.6.', 'd': '7...7...7...7...'},
                      {'k': '9.8...8..79.....', 's': '....9..3..3.9..4', 'h': '8.6.8.6.8.6.8...', 'o': '..............7.'}],
            'march': [{'k': '9.....8.9...6...', 'f': '9..7..8.9..7..8.', 'l': '..5..5....5..5..', 's': '....8.......8.44'},
                      {'k': '9.....8.9...6...', 'f': '9..7..8.9.8.8...', 'm': '............8.8.', 's': '....8.......8...'}],
        }[kind]
        for n, bar in enumerate(bars):
            if fills and (n + 1) % fills == 0 and kind != 'sneak':
                self.hits('drums', bar, {'k': '9..6..8.........', 's': '....9..2.7.7....', 't': '...........78...', 'm': '.............8..',
                                         'f': '..............89', 'h': '7.5.7.5.........'}, level)
            else:
                self.hits('drums', bar, grooves[n % 2], level)
            if crash and n % 8 == 0 and kind != 'sneak':
                self.hits('drums', bar, {'c': '7'}, level)

    def shake(self, bars, kind='congas', level=1.0):
        sets = {
            'congas': {'q': '6...4..5....4...', 'g': '..4...6...6..56.', 'n': '....7.......7...', 'b': '3.2.7.2.3.2.7.2.'},
            'tamb': {'b': '3.2.8.2.3.2.8.2.'},
            'jungle': {'q': '7..5..6.7..5.6..', 'g': '..5..5..5.6..5.7', 'n': '....5......5....', 'a': '6363636363636363', 'w': '7.....5...6.....', 'y': '...6....5....6..'},
            'tick': {'a': '4.2.3.2.4.2.3.2.', 'y': '......3......3..'},
        }[kind]
        for bar in bars:
            self.hits('perc', bar, sets, level)

    def bassline(self, bars, kind='soul', vel=92):
        for n, bar in enumerate(bars):
            root, quality = self.chord(bar * 4)
            after = self.chord((bar + 1) * 4)[0]
            low = 24 + root + (12 if root < 4 else 0)
            low = low + 12 if low + self.key < 28 else low
            step = 24 + after + (12 if after < 4 else 0)
            lead = step + (1 if n % 2 else -1)       # et halvt trinn over eller under neste grunntone
            seventh = 10 if 3 in KINDS[quality][:2] or 10 in KINDS[quality] else 9
            lines = {
                'soul': [[(0, 0, .7), (.75, 12, .2), (1.5, 7, .4), (2, 0, .45), (2.5, seventh, .22), (2.75, 12, .5), (3.5, None, .45)],
                         [(0, 0, 1), (1.25, 7, .2), (1.5, seventh, .4), (2, 12, .4), (2.75, 7, .2), (3, 5, .4), (3.5, None, .45)]],
                'easy': [[(0, 0, 1.3), (1.75, 7, .2), (2, 0, .9), (3, 7, .4), (3.5, None, .4)],
                         [(0, 0, 1.3), (1.5, 12, .4), (2.5, 7, .4), (3.5, None, .4)]],
                'sneak': [[(0, 0, 1.6), (1.75, 0, .2), (2, 3 if quality[0] == 'm' and quality != 'maj9' else 7, .8), (3.5, None, .4)],
                          [(0, 0, 2.2), (2.5, 7, .4), (3, 0, .3), (3.5, None, .4)]],
                'drive': [[(0, 0, .4), (.5, 0, .4), (1, 12, .3), (1.5, 0, .4), (2, 0, .4), (2.5, seventh, .3), (3, 12, .3), (3.5, None, .4)]] * 2,
                'long': [[(0, 0, 3.6)]] * 2,
            }[kind]
            for at, up, length in lines[n % 2]:
                self.note('bass', bar * 4 + at, lead if up is None else low + up, length, vel - (8 if at % 1 else 0), .008)

    def comp(self, bars, stem='keys', pattern=((0, .5), (1.5, .4), (2.75, .9)), vel=66, low=58):
        for bar in bars:
            tones = self.tones(bar * 4)
            voicing = sorted(low + (t - low) % 12 for t in tones[1:5])
            for at, length in pattern:
                for p in voicing:
                    self.note(stem, bar * 4 + at, p, length, vel - (6 if at % 1 else 0), .006)

    def scratch(self, bars, vel=62):
        self.comp(bars, 'guitar', ((.5, .12), (1, .18), (1.75, .08), (2.5, .12), (3, .18), (3.25, .08), (3.75, .08)), vel, 63)

    # --- Blåserne ---
    def brass(self, start, line=THEME, vel=100, voices=('trumpet', 'section', 'sax', 'trombone'), move=0, fall=()):
        for at, pitch, length in line:
            beat, p = start + at, pitch + move
            a, b = self.under(beat, p, 2)
            accent = vel + (8 if length > .5 else 0)
            for stem, tone in zip(('trumpet', 'section', 'sax', 'trombone', 'horn', 'mute'), (p, p, a, p - 12, p - 12, p)):
                if stem in voices:
                    self.note(stem, beat, tone, length, accent)
            if 'section' in voices:
                self.note('section', beat, b, length, accent - 16)
            if at in fall:
                for stem in voices:
                    self.fall(stem, beat + length * .55, length * .45)

    def stabs(self, bar, places, vel=104, top=79, voices=('trumpet', 'section', 'sax', 'trombone')):
        """Korte akkorder fra hele blåserrekka."""
        for at, length in places:
            beat = bar * 4 + at
            p = top
            while p % 12 not in self.tones(beat):
                p -= 1
            stack = [p, *self.under(beat, p, 3)]
            for stem, tone in zip(('trumpet', 'section', 'sax', 'trombone'), (stack[0], stack[1], stack[2], stack[3] - 12)):
                if stem in voices:
                    self.note(stem, beat, tone, length, vel)
            if 'section' in voices:
                for tone in (stack[0], stack[2]):
                    self.note('section', beat, tone, length, vel - 8)

    # --- Strykerne ---
    def strings(self, start, line=REPLY, vel=86, octave=True, move=0, stem='violins'):
        for at, pitch, length in line:
            if length >= .9:
                pitch = min((pitch + d for d in (0, -1, 1, -2, 2, -3)), key=lambda p: ((p + move) % 12 not in self.tones(start + at), abs(p - pitch)))
            self.note(stem, start + at, pitch + move, length * 1.04, vel)
            if octave:
                self.note('violas', start + at, pitch + move - 12, length * 1.04, vel - 6)

    def pad(self, bars, vel=62, stem='violas', low=60, deep=True):
        for bar in bars:
            tones = self.tones(bar * 4)
            middle = tones[2] if tones[1] - tones[0] in (3, -9) else tones[4]   # nien skurrer mot tersen i moll
            for p in sorted(low + (t - low) % 12 for t in (tones[1], tones[3], middle)):
                self.note(stem, bar * 4, p, 3.95, vel)
            if deep:
                self.note('cellos', bar * 4, 36 + tones[0] + (12 if tones[0] < 4 else 0), 3.95, vel + 4)

    def saw(self, bars, vel=80, stem='violins', per=4, low=67):
        """Korte buestrøk opp og ned i akkorden."""
        for bar in bars:
            tones = self.tones(bar * 4)
            v = sorted(low + (t - low) % 12 for t in tones[:4])
            order = [v[0], v[1], v[2], v[1], v[3], v[2], v[1], v[2]]
            for i in range(4 * per):
                self.note(stem, bar * 4 + i / per, order[i % 8], .7 / per, vel + (12 if i % per == 0 else 0), .006)

    def run(self, end, low=67, high=91, vel=88):
        """Et løp oppover som lander på slaget end."""
        scale = [p for p in range(low, high) if p % 12 in (0, 2, 3, 5, 7, 8, 10)][-12:]
        for i, p in enumerate(scale):
            at = end - (len(scale) - i) / 6
            self.note('violins', at % (self.bars * 4), p, .18, vel - 20 + 2 * i, .003)
            self.note('violas', at % (self.bars * 4), p - 12, .18, vel - 26 + 2 * i, .003)

    def line(self, stem, start, line, vel=70, move=0, stretch=1.0):
        for at, pitch, length in line:
            self.note(stem, start + at * stretch, pitch + move, length * stretch, vel)


# --- Fra noter til lyd ---

def number(n):
    out = [n & 127]
    while n := n >> 7:
        out.insert(0, n & 127 | 128)
    return bytes(out)


def midi(song, stem, path):
    program = STEMS[stem][0]
    channel = 9 if program is None else 0
    events = [(0, 0, bytes([0xC0 | channel, program or 0]))]
    if channel == 0:  # bøyningen går opp til et helt oktavtrinn hver vei
        events += [(0, 1, bytes([0xB0, *pair])) for pair in ((101, 0), (100, 0), (6, 12), (38, 0))]
    for beat, pitch, length, vel in song.notes[stem]:
        events.append((round(beat * TICKS), 3, bytes([0x90 | channel, pitch, vel])))
        events.append((round((beat + length) * TICKS), 2, bytes([0x80 | channel, pitch, 0])))
    for beat, depth in song.bends.get(stem, []):
        value = int(np.clip(8192 + depth / 12 * 8191, 0, 16383))
        events.append((round(beat * TICKS), 1, bytes([0xE0, value & 127, value >> 7])))
    events.sort(key=lambda e: e[:2])
    track, now = b'\x00\xff\x51\x03' + round(song.bar / 4 * 1e6).to_bytes(3, 'big'), 0
    for at, _, data in events:
        track += number(at - now) + data
        now = at
    end = round((song.bars * song.bar + TAIL) / song.bar * 4 * TICKS)
    track += number(max(0, end - now)) + b'\xff\x2f\x00'
    with open(path, 'wb') as f:
        f.write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, TICKS) + b'MTrk' + struct.pack('>I', len(track)) + track)


def render(song, stem, folder):
    """Spiller ett instrument og legger det som klinger etter siste takt, inn i starten av sløyfa."""
    base = f'{folder}/{song.name}-{stem}'
    midi(song, stem, base + '.mid')
    subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.5', '-r', str(RATE), '-F', base + '.wav', BANK, base + '.mid'],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with wave.open(base + '.wav') as f:
        sound = np.frombuffer(f.readframes(f.getnframes()), '<i2').reshape(-1, 2).T / 32768
    os.remove(base + '.wav')
    n = round(song.bars * song.bar * RATE)
    loop = np.zeros((2, n))
    for start in range(0, sound.shape[1], n):
        piece = sound[:, start:start + n]
        loop[:, :piece.shape[1]] += piece
    return loop


def band(signal, low, high, soft=0.2):
    f = np.fft.rfftfreq(signal.shape[-1], 1 / RATE)
    gain = 1 / (1 + (low / np.maximum(f, 1e-3)) ** (1 / soft)) / (1 + (f / high) ** (1 / soft))
    return np.fft.irfft(np.fft.rfft(signal) * gain, signal.shape[-1])


def plate(send, seconds, rng):
    """Platerom med litt ulik klang i hvert øre. Går rundt i sløyfe."""
    n = send.shape[-1]
    t = np.arange(min(n, int(seconds * RATE))) / RATE
    out = np.zeros_like(send)
    for side in range(2):
        tail = np.zeros(n)
        tail[:len(t)] = rng.standard_normal(len(t)) * np.exp(-t * 6.9 / seconds) * np.minimum(1, t / .012)
        tail = band(tail, 180, 6000)
        tail /= np.sqrt((tail ** 2).sum())
        out[side] = np.fft.irfft(np.fft.rfft(send[side]) * np.fft.rfft(tail), n)
    return out


def squeeze(signal, ratio=2.5, seconds=.08):
    """Demper toppene litt, som et mikserbord."""
    n = signal.shape[-1]
    window = np.zeros(n)
    window[:int(seconds * RATE)] = 1 / int(seconds * RATE)
    power = np.fft.irfft(np.fft.rfft((signal ** 2).mean(0)) * np.fft.rfft(window), n)
    level = np.sqrt(np.maximum(power, 1e-10))
    over = np.maximum(1, level / (np.sqrt((signal ** 2).mean()) * 1.1))
    return signal * over ** (1 / ratio - 1)


def mix(song, stems):
    n = next(iter(stems.values())).shape[-1]
    dry, send = np.zeros((2, n)), np.zeros((2, n))
    for stem, sound in stems.items():
        _, level, pan, wet, low, high = STEMS[stem]
        sound = band(sound, low, high)
        # Alle instrumenter bringes til samme styrke der de spiller, så er det tallene i STEMS som bestemmer.
        power = (sound ** 2).mean(0)[:n // 2048 * 2048].reshape(-1, 2048).mean(1)
        usual = np.sqrt(np.percentile(power[power > power.max() * 1e-3], 80))
        sound = sound / usual * level * song.levels.get(stem, 1)
        if stem == 'drums':
            sound = np.tanh(sound * .5) * 2
        mono = sound.mean(0)
        angle = (pan + 1) * np.pi / 4
        placed = .35 * sound + .65 * mono * np.array([[np.cos(angle)], [np.sin(angle)]]) * 1.41
        dry += placed
        send += placed * wet * song.space
    out = dry + plate(send, 1.7 * song.space, song.rng) * 1.5
    out = squeeze(out)
    out /= np.sqrt((out ** 2).mean())
    out = np.tanh(out * .24 * song.warm) / song.warm      # varm som bånd
    return band(out, 32, song.bright)


def save(song, signal, out):
    pad = int(PAD * RATE)
    signal = np.concatenate([signal[:, -pad:], signal, signal[:, :pad]], 1)
    path = f'{out}/{song.name}.wav'

    def write(gain):
        with wave.open(path, 'wb') as f:
            f.setnchannels(2)
            f.setsampwidth(2)
            f.setframerate(RATE)
            loud = signal * gain
            loud = np.where(np.abs(loud) > .7, np.sign(loud) * (.7 + .25 * np.tanh((np.abs(loud) - .7) / .25)), loud)
            f.writeframes((loud.T * 32767).astype('<i2').tobytes())

    write(1)
    report = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
    write(10 ** ((song.loud - float(report.rsplit('I:', 1)[1].split()[0])) / 20))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-b:a', '112k', f'{out}/{song.name}.mp3'], check=True)
    os.remove(path)


# --- Stykkene ---

def lobby():
    """Tilbakelent. Elpiano, bass og myke strykere, og blåserne langt bak i rommet."""
    s = Song('soul-lobby', 2.5, DUSK * 2 + LIFT + DUSK, key=-2, swing=.05, bright=9000)
    s.groove(range(16), 'easy', .85, 8, False)
    s.bassline(range(16), 'easy')
    s.comp(range(16), 'keys', ((0, 1.2), (1.5, .4), (2.5, 1.2)))
    s.line('vibes', 0, THEME, 72)
    s.brass(16, vel=74, voices=('mute', 'trombone'))
    s.strings(32, SONG, 78)
    s.pad(range(8, 16), 58)
    s.brass(48, CALL + CALL2, 80, ('section', 'sax', 'trombone'))
    s.strings(48, [n for n in REPLY if 6 <= n[0] < 8 or n[0] >= 12], 76)
    s.scratch(range(4, 16), 46)
    return s


def jungel():
    """Eventyr. Congas, treblokker og fløyte, og så hele rekka."""
    s = Song('soul-jungel', 2.2, SUN * 2 + LIFT + SUN, key=2, swing=.03)
    s.shake(range(16), 'jungle', .95)
    s.groove(range(4, 16), 'soul', .9, 4)
    s.bassline(range(16))
    s.scratch(range(16), 58)
    s.line('flute', 0, THEME, 84, 12)
    s.comp(range(4, 16))
    s.brass(16, vel=98, fall=(13.5,))
    s.strings(16, REPLY, 80)
    s.strings(32, SONG, 90)
    s.pad(range(8, 12), 60)
    for bar in (8, 9, 10):
        s.stabs(bar, ((2.5, .2), (3, .4)), 88)
    s.stabs(11, ((2, .2), (2.75, .2), (3.5, .4)), 100)
    s.brass(48, vel=104, fall=(6, 13.5))
    s.line('flute', 48, [n for n in REPLY if n[0] >= 12 or 6 <= n[0] < 8], 80, 0)
    s.strings(48, REPLY, 86)
    return s


def ufo():
    """UFO-en jager deg gjennom jungelen. Trommer, skjelvende strykere og blåsere som siger nedover."""
    s = Song('soul-ufo', 1.8, [(C, 'm9')] * 4 + [(DB, 'maj9')] * 2 + [(C, 'm9')] * 2 + [(AB, 'maj9')] * 2 + [(F, 'm6')] * 2 + [(G, '7#9')] * 4, key=2, swing=.02)
    s.shake(range(16), 'jungle', 1.0)
    s.groove(range(16), 'chase', .9, 8)
    s.bassline(range(16), 'drive')
    for bar in range(16):
        for p in sorted(72 + t for t in s.tones(bar * 4)[1:4]):
            s.note('tremolo', bar * 4, p, 3.95, 84)
        if bar % 2 == 0:
            root = 48 + s.chord(bar * 4)[0]
            for stem, p in (('trombone', root), ('horn', root + 7), ('section', root + 12)):
                s.note(stem, bar * 4, p, 3.6, 104)
                s.fall(stem, bar * 4 + 2.2, 1.4, -7)
        else:
            s.stabs(bar, ((1.5, .2), (2.25, .2), (3, .4)), 98)
    s.saw(range(8, 16), 82, low=72)
    for end in (32, 48, 64):
        s.run(end)
    return s


def galakse():
    """Ut i verdensrommet. Bare luft, elpiano, harpe og lange strykere."""
    s = Song('soul-galakse', 3.0, LIFT + [(EB, 'maj9'), (C, 'm9'), (AB, 'maj9'), (BB, 'sus')] + LIFT, swing=.02, bright=11000, space=1.7, loud=-18)
    s.pad(range(12), 66)
    s.bassline(range(12), 'long', 72)
    s.comp(range(12), 'keys', ((0, 3.5),), 60)
    s.strings(0, SONG, 80)
    s.line('flute', 16, THEME, 70)
    s.line('horn', 32, SONG, 84, -12)
    s.strings(32, REPLY, 74, False)
    for bar in range(12):
        tones = sorted(60 + t for t in s.tones(bar * 4))
        for i, p in enumerate((tones + [t + 12 for t in tones])[:8]):
            s.note('harp', bar * 4 + i / 2, p, 1.5, 62 + 3 * i)
    s.hits('drums', 0, {'d': '4.......3.......'})
    return s


def snike():
    """Du går alene i gangene. Bass, kantslag og en dempet trompet langt borte."""
    s = Song('soul-snike', 3.2, DARK, swing=.05, bright=7500, space=1.5, loud=-18)
    s.groove(range(12), 'sneak', .85, 0, False)
    s.shake(range(12), 'tick', .8)
    s.bassline(range(12), 'sneak', 96)
    s.line('mute', 0, CALL, 74, -12)
    s.line('mute', 16, CALL + ANSWER, 78, -12)
    s.line('vibes', 28, [(0, 79, .5), (.5, 80, .5), (1, 74, 2.5)], 66)
    s.line('vibes', 12, [(0, 74, .5), (.5, 71, .5), (1, 70, 2.5)], 62)
    s.line('mute', 44, [(0, 77, .7), (.75, 75, .22), (1, 74, .45), (1.5, 71, 2)], 74, -12)
    for bar, p in ((2, 80), (3, 79), (6, 80), (7, 83), (8, 84), (9, 85), (10, 84), (11, 83)):
        s.note('tremolo', bar * 4, p, 3.95, 58)
        s.note('cellos', bar * 4, 36 + s.chord(bar * 4)[0], 3.95, 64)
    s.comp(range(12), 'keys', ((1.5, .25), (3.75, .2)), 48, 55)
    s.levels = {'drums': .7, 'tremolo': .6, 'keys': .7}
    return s


def spenning():
    """Legges oppå snikingen når noe er i nærheten. Bare strykere og puls, i samme takt."""
    s = Song('soul-spenning', 3.2, DARK, swing=0, bright=9000, loud=-17.5)
    s.saw(range(12), 84, 'violas', 4, 60)
    for bar in range(12):
        s.note('timpani', bar * 4, 36 + (s.chord(bar * 4)[0] if s.chord(bar * 4)[0] < 9 else 0), 1, 96)
        s.note('timpani', bar * 4 + .5, 36 + s.chord(bar * 4)[0], 1, 62)
        s.note('tremolo', bar * 4, 72 + s.tones(bar * 4)[0], 3.95, 72)
        s.stabs(bar, ((3.5, .2),) if bar % 2 else (), 70, 67, ('section', 'trombone'))
    s.shake(range(12), 'tamb', .7)
    s.levels = {'perc': .5}
    return s


def jakt():
    """Monsteret har sett deg. Dobbelt så fort som snikingen, men over de samme akkordene."""
    s = Song('soul-jakt', 1.6, [c for c in DARK for _ in range(2)], swing=.015, warm=1.8, loud=-15.5)
    s.groove(range(24), 'chase', 1, 8)
    s.shake(range(24), 'congas', .8)
    s.bassline(range(24), 'drive', 104)
    s.scratch(range(24), 66)
    for bar in range(0, 8):
        s.stabs(bar, ((0, .2), (.75, .2), (1.5, .4)) if bar % 2 == 0 else ((2.5, .2), (3.25, .2)), 108, 76 + bar // 2)
    s.saw(range(0, 8), 84, low=72)
    s.brass(32, CALL + ANSWER, 110, fall=(6,))
    s.strings(40, [(0, 84, .5), (.5, 82, .5), (1, 80, .5), (1.5, 79, .5), (2, 77, .5), (2.5, 75, .5), (3, 74, .5), (3.5, 72, .5)], 94)
    s.brass(48, CALL, 112, move=0)
    s.stabs(14, ((0, .4), (1.5, .2), (2.25, .2), (3, .4)), 112, 83)
    s.stabs(15, ((0, .4), (1.5, .2), (2.25, .2), (3, .8)), 114, 83)
    s.saw(range(16, 24), 92, low=74)
    for i, bar in enumerate(range(16, 24)):
        s.stabs(bar, ((0, .3), (1.5, .25), (3, .25)), 106 + i, 76 + i)
        s.note('timpani', bar * 4, 36 + s.chord(bar * 4)[0], 1, 108)
    for end in (32, 48, 64, 96):
        s.run(end, vel=96)
    return s


def hav():
    """Under vann. Alt er dempet, og harpa og vibrafonen flyter."""
    s = Song('soul-hav', 3.2, DARK, swing=0, bright=3600, space=2.0, loud=-18)
    s.pad(range(12), 66)
    s.bassline(range(12), 'long', 84)
    for bar in range(12):
        tones = sorted(60 + t for t in s.tones(bar * 4))
        for i, p in enumerate((tones[0], tones[2], tones[3], tones[1] + 12, tones[3], tones[2])):
            s.note('harp', bar * 4 + i * 2 / 3, p, 1.5, 66 + 6 * (i == 0), .02)
        s.hits('drums', bar, {'k': '6.4.............'})
    s.line('vibes', 0, CALL + ANSWER, 74, 0, 2)
    s.line('flute', 32, [(0, 84, 3), (3, 80, 1), (4, 80, 3), (7, 77, 1), (8, 80, 2), (10, 77, 2), (12, 79, 3.5)], 66)
    s.line('choir', 16, [(0, 67, 4), (4, 67, 4), (8, 68, 4), (12, 71, 4)], 70)
    return s


def dag():
    """Den glade dagen på gressbanen. Spillet lar den gå saktere og surere når sola synker."""
    s = Song('soul-dag', 2.1, SUN + LIFT + SUN * 2, swing=.03)
    s.groove(range(16), 'soul', .95, 4)
    s.shake(range(16), 'congas', .9)
    s.bassline(range(16))
    s.scratch(range(16))
    s.comp(range(16))
    s.brass(0, vel=102, fall=(6, 13.5))
    s.strings(0, REPLY, 86)
    s.strings(16, SONG, 94)
    s.pad(range(4, 8), 62)
    for bar in range(4, 7):
        s.stabs(bar, ((1.5, .2), (2.5, .2), (3.5, .35)), 90)
    s.stabs(7, ((0, .2), (.75, .2), (1.5, .2), (2.25, .2), (3, .8)), 106)
    s.line('flute', 32, CALL + ANSWER, 86, 12)
    s.strings(40, [(0, 80, 1.9), (2, 79, .9), (3, 77, .9), (4, 74, 1), (5, 77, 1), (6, 82, 2)], 86)
    s.brass(48, vel=108, fall=(6, 13.5))
    s.strings(48, REPLY, 92)
    s.run(48)
    s.run(64)
    return s


def natt():
    """Den samme sangen når gressbanen er blitt farlig. Celesta, en ustø fløyte og sure strykere."""
    s = Song('soul-natt', 3.2, DARK, swing=.02, bright=8000, space=1.8, loud=-18)
    s.line('celesta', 0, CALL + ANSWER, 78)
    s.line('celesta', 16, CALL, 74, -12)
    s.line('celesta', 32, [(0, 84, 1), (1, 79, 1), (2, 80, 2), (4, 84, 1), (5, 80, 1), (6, 77, 2), (8, 80, 1), (9, 77, 1), (10, 74, 2), (12, 77, 1), (13, 74, 1), (14, 71, 2)], 72)
    for bar, p in enumerate((84, 86, 84, 83, 84, 87, 86, 83, 84, 84, 80, 83)):
        s.note('tremolo', bar * 4, p, 3.95, 60)
    s.pad(range(12), 54, low=55)
    s.bassline(range(12), 'long', 82)
    s.line('flute', 24, [(0, 84, 3), (4, 83, 3)], 66)
    for beat in (24, 28):
        for i in range(24):
            s.bends.setdefault('flute', []).append((beat + i / 8, .5 * np.sin(i * 1.3)))
        s.bends['flute'].append((beat + 3.3, 0))
    s.hits('drums', 0, {'k': '6.4.............'})
    for bar in range(1, 12):
        s.hits('drums', bar, {'k': '6.4.............', 'r': '............4...' if bar % 2 else '................'})
    return s


def romskip():
    """Romskipet. Clavinet og korte strøk i lave rop, som om skipet lister seg etter deg."""
    s = Song('soul-romskip', 3.2, DARK, swing=.04, bright=8500, space=1.3, loud=-17.5)
    s.groove(range(12), 'sneak', 1, 0, False)
    s.bassline(range(12), 'sneak', 100)
    s.comp(range(12), 'wah', ((0, .12), (.75, .12), (1.25, .12), (2, .12), (2.75, .2), (3.25, .1)), 74, 55)
    for bar in range(12):
        tones = sorted(60 + t for t in s.tones(bar * 4))
        for at, i in ((0, 0), (.75, 2), (1.5, 1), (2.25, 3), (3, 2), (3.5, 1)):
            s.note('pizz', bar * 4 + at, tones[i], .3, 82)
    s.brass(0, CALL, 84, ('trombone', 'horn'), -12)
    s.brass(16, CALL + ANSWER, 90, ('trombone', 'horn'), -12)
    for bar, p in ((8, 84), (9, 85), (10, 84), (11, 83)):
        s.note('tremolo', bar * 4, p, 3.95, 66)
        s.stabs(bar, ((2.5, .2), (3.25, .3)), 84, 72, ('section', 'trombone'))
    s.levels = {'tremolo': .7}
    return s


ROME = [(C, 'm9'), (AB, '69'), (F, 'm9'), (G, '7#9')] * 2 + [(AB, '69'), (BB, '13'), (C, 'm9'), (C, 'm9'), (AB, '69'), (BB, '13'), (G, '7#9'), (G, '7#9')]


def fanfare(s, start, vel):
    line = [(0, 72, .7), (.75, 72, .2), (1, 77, 1.6), (3, 75, .45), (3.5, 77, .45), (4, 79, 2.6), (7, 77, .45), (7.5, 75, .45),
            (8, 80, 1.6), (10, 79, .9), (11, 77, .9), (12, 79, 1.4), (13.5, 77, .4), (14, 74, 1.8)]
    s.brass(start, line, vel, ('trumpet', 'section', 'horn', 'trombone'))


def arena():
    """Inn på sanden. Pauker og fanfare før kampen."""
    s = Song('soul-arena', 2.0, ROME, key=2, swing=.01, space=1.5)
    s.groove(range(16), 'march', .95, 0)
    for bar in range(16):
        root = 36 + s.chord(bar * 4)[0]
        for at, vel in ((0, 110), (1.5, 84), (2, 96), (3, 80), (3.5, 90)):
            s.note('timpani', bar * 4 + at, root, .6, vel)
    s.bassline(range(16), 'easy', 96)
    s.pad(range(16), 74)
    fanfare(s, 0, 100)
    s.saw(range(4, 16), 78, per=2, low=67)
    s.brass(32, [(0, 72, 3.8), (4, 74, 3.8), (8, 75, 3.8), (12, 79, 3.8)], 92, ('horn', 'trombone'), 0)
    fanfare(s, 48, 108)
    s.line('choir', 32, [(0, 72, 4), (4, 74, 4), (8, 75, 4), (12, 79, 4), (16, 80, 4), (20, 82, 4), (24, 83, 8)], 84)
    return s


def kamp():
    """Kampen. Samme akkorder og takt som fanfaren, med hele bandet."""
    s = Song('soul-kamp', 2.0, ROME, key=2, swing=.02, warm=1.8, loud=-15.5)
    s.groove(range(16), 'chase', 1, 4)
    s.shake(range(16), 'congas')
    s.bassline(range(16), 'drive', 108)
    s.scratch(range(16), 68)
    s.brass(0, vel=110, fall=(6, 13.5))
    s.strings(0, [(n[0], n[1], n[2]) for n in REPLY if n[0] < 12], 88)
    s.saw(range(4, 8), 90, low=72)
    for bar in range(4, 8):
        s.stabs(bar, ((0, .3), (.75, .2), (1.5, .3), (2.75, .2), (3.5, .35)), 110, 76 + bar - 4)
    s.strings(32, [(0, 84, 1.5), (1.5, 82, .5), (2, 80, 2), (4, 82, 1.5), (5.5, 80, .5), (6, 77, 2), (8, 79, 1), (9, 82, 1), (10, 84, 2), (12, 87, 1.5), (13.5, 86, .5), (14, 84, 2)], 96)
    for bar in range(8, 12):
        s.stabs(bar, ((1.5, .2), (2.25, .2), (3, .4)), 104)
    fanfare(s, 48, 114)
    s.saw(range(12, 16), 88, low=74)
    for bar in range(16):
        s.note('timpani', bar * 4, 36 + s.chord(bar * 4)[0], 1, 106)
    for end in (16, 32, 48, 64):
        s.run(end, vel=96)
    return s


def flukt():
    """I nødpoden. Fort, men med håp i strykerne."""
    s = Song('soul-flukt', 1.9, DUSK * 2 + LIFT + DUSK, key=0, swing=.02, warm=1.6, loud=-16)
    s.groove(range(16), 'chase', .95, 4)
    s.shake(range(16), 'tamb')
    s.bassline(range(16), 'drive', 102)
    s.levels = {'perc': .4}
    s.scratch(range(16))
    s.comp(range(16), 'keys')
    s.saw(range(0, 8), 84, low=72)
    for bar in range(4):
        s.stabs(bar, ((0, .2), (1.5, .25), (2.75, .2)), 100, 76 + bar)
    s.brass(16, vel=106, fall=(13.5,))
    s.strings(32, SONG, 98)
    s.pad(range(8, 12), 66)
    s.line('horn', 32, [(0, 72, 4), (4, 70, 4), (8, 68, 4), (12, 70, 4)], 86, -12)
    s.brass(48, vel=110, fall=(6,))
    s.strings(48, REPLY, 90)
    s.run(32)
    s.run(64)
    return s


def hjem():
    """Du klarte det. Hele sangen, med alle."""
    s = Song('soul-hjem', 2.1, SUN + LIFT + SUN + LIFT + SUN * 2, key=0, swing=.03, space=1.2)
    s.pad(range(0, 4), 66)
    s.comp(range(24), 'keys', ((0, 1.2), (1.5, .4), (2.5, 1.2)))
    s.line('horn', 0, THEME, 80, -12)
    s.bassline(range(2, 24))
    s.shake(range(2, 24), 'congas', .85)
    s.strings(16, SONG, 88)
    s.groove(range(4, 24), 'soul', .95, 4)
    s.scratch(range(4, 24), 56)
    s.brass(32, vel=104, fall=(6, 13.5))
    s.strings(32, REPLY, 88)
    s.strings(48, SONG, 98)
    s.pad(range(12, 16), 68)
    s.line('flute', 48, SONG, 80, 12)
    for bar in (12, 13, 14):
        s.stabs(bar, ((1.5, .2), (2.5, .2), (3.5, .35)), 94)
    s.stabs(15, ((0, .2), (.75, .2), (1.5, .2), (2.25, .2), (3, .8)), 108)
    s.brass(64, vel=108, fall=(6,))
    s.strings(64, REPLY, 92)
    s.brass(80, vel=112, fall=(6, 13.5))
    s.strings(80, REPLY, 96)
    s.pad(range(16, 24), 64)
    for end in (32, 64, 80):
        s.run(end, vel=96)
    return s


ALL = [lobby, jungel, ufo, galakse, snike, spenning, jakt, hav, dag, natt, romskip, arena, kamp, flukt, hjem]


def main():
    out, wanted = sys.argv[1], sys.argv[2:]
    songs = [make() for make in ALL if not wanted or make.__name__ in wanted]
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(4) as pool:
        jobs = {(s.name, stem): pool.submit(render, s, stem, folder) for s in songs for stem in s.notes}
        for s in songs:
            stems = {stem: jobs.pop((s.name, stem)).result() for stem in s.notes}
            save(s, mix(s, stems), out)
            print(s.name, f'{s.bars * s.bar:.1f} s', len(stems), 'instrumenter', flush=True)


if __name__ == '__main__':
    main()
