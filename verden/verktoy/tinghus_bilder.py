"""Bildene til huset i Be a thing: tapetene, kjøkkengulvet, teppene og maleriene er tegnet her. Parketten, treet og mursteinen er fra Poly Haven (CC0).

Kjøres med Python (pip install numpy pillow). Lager bilder/tinghus-*.webp. Fargene og plassene brukes også av tinghus.py.
"""
import json, math, os, random, subprocess, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'bilder')
CACHE = os.path.join(tempfile.gettempdir(), 'polyhaven')
S = 3  # alt tegnes tre ganger så stort og krympes, så kantene blir myke

PHOTOS = {'parkett': ('herringbone_parquet', 1024), 'tre': ('walnut_veneer_02', 512), 'murstein': ('red_brick_03', 512)}

def photo(name):
    os.makedirs(CACHE, exist_ok=True)
    file = os.path.join(CACHE, name + '.jpg')
    if not os.path.exists(file):
        get = lambda url: subprocess.check_output(['curl', '-sf', '--retry', '3', url])
        about = json.loads(get(f'https://api.polyhaven.com/files/{name}'))
        key = next(k for k in about if k.lower().startswith('diff'))
        open(file, 'wb').write(get(about[key]['1k']['jpg']['url']))
    return Image.open(file).convert('RGB')

def noise(w, h, cells, seed):
    """Myk støy uten skjøter."""
    g = np.random.default_rng(seed).random((cells, cells), 'f')
    g = np.pad(g, 2, mode='wrap')
    big = Image.fromarray(g).resize(((cells + 4) * 8, (cells + 4) * 8), Image.BICUBIC).crop((16, 16, 16 + cells * 8, 16 + cells * 8))
    return np.asarray(big.resize((w, h), Image.BICUBIC)) - 0.5

def aged(image, seed, much=0.10, grain=0.05):
    a = np.asarray(image, 'f') / 255
    h, w = a.shape[:2]
    n = 1 + much * 2 * noise(w, h, 4, seed) + much * noise(w, h, 13, seed + 1) + grain * 2 * noise(w, h, 128, seed + 2)
    return Image.fromarray((np.clip(a * n[..., None], 0, 1) * 255).astype('uint8'))

class Paper:
    """Et tapet på 512 punkter. Det som stikker ut på den ene siden, kommer inn igjen på den andre."""
    def __init__(self, base): self.im = Image.new('RGB', (512 * S, 512 * S), base); self.pen = ImageDraw.Draw(self.im)
    def poly(self, points, colour):
        for dx in (-512, 0, 512):
            for dy in (-512, 0, 512): self.pen.polygon([((x + dx) * S, (y + dy) * S) for x, y in points], fill=colour)
    def dot(self, x, y, r, colour): self.poly([(x + r * math.cos(i / 24 * math.tau), y + r * math.sin(i / 24 * math.tau)) for i in range(24)], colour)
    def leaf(self, x, y, turn, long, wide, colour, vein=None):
        c, s = math.cos(turn), math.sin(turn)
        at = lambda u, v: (x + u * c - v * s, y + u * s + v * c)
        side = [(long * t, wide * math.sin(math.pi * t ** 0.8)) for t in [i / 12 for i in range(13)]]
        self.poly([at(u, v) for u, v in side] + [at(u, -v) for u, v in side[::-1]], colour)
        if vein: self.poly([at(0, 0.8), at(long * 0.92, 0), at(0, -0.8)], vein)
    def frond(self, x, y, turn, long, colour, vein, pairs=6):
        for i in range(pairs):
            t = 0.12 + 0.8 * i / pairs
            px, py = x + math.cos(turn) * long * t, y + math.sin(turn) * long * t
            for m in (-1, 1): self.leaf(px, py, turn + m * 0.85, long * 0.34 * (1 - 0.55 * t), long * 0.062, colour, vein)
        self.leaf(x + math.cos(turn) * long * 0.88, y + math.sin(turn) * long * 0.88, turn, long * 0.2, long * 0.05, colour, vein)
        self.poly([(x - math.sin(turn) * 1.6, y + math.cos(turn) * 1.6), (x + math.cos(turn) * long, y + math.sin(turn) * long), (x + math.sin(turn) * 1.6, y - math.cos(turn) * 1.6)], vein)
    def star(self, x, y, r, colour, points=5, turn=-math.pi / 2): self.poly([(x + (r if i % 2 == 0 else r * 0.45) * math.cos(turn + i * math.pi / points), y + (r if i % 2 == 0 else r * 0.45) * math.sin(turn + i * math.pi / points)) for i in range(points * 2)], colour)
    def save(self, name, seed): aged(self.im.resize((512, 512), Image.LANCZOS), seed).save(os.path.join(OUT, f'tinghus-{name}.webp'), quality=84, method=6)

def papers():
    p = Paper('#2f5a48')  # stua: bregner og nøtter
    for i, (x, y) in enumerate([(40, 250), (296, 122), (168, 506), (424, 378)]):
        for k, a in enumerate((-2.1, -1.57, -1.04)): p.frond(x + 64, y, a, 118 if k != 1 else 146, '#417560', '#5b8f76')
        for dx, dy in ((52, 8), (76, 10), (64, 20)): p.dot(x + dx, y + dy, 8, '#b98d4a'); p.dot(x + dx - 2, y + dy - 2, 3, '#d9b06b')
    p.save('stue', 1)
    p = Paper('#e9d9b4')  # kjøkkenet: ruter og appelsinskiver
    for i in range(4):
        for j in range(4):
            x, y = i * 128 + 64 + (64 if j % 2 else 0), j * 128 + 64
            p.dot(x, y, 27, '#dd8a3d'); p.dot(x, y, 23, '#f2dcae'); p.dot(x, y, 21, '#e9a24f')
            for k in range(8): p.leaf(x, y, k * math.pi / 4 + 0.2, 21, 1.3, '#f2dcae')
            for m in (-1, 1): p.leaf(x + 64, y + 14, -math.pi / 2 + m * 0.6, 34, 7, '#93a565', '#b3c185')
    p.save('kjokken', 2)
    p = Paper('#33466f')  # soverommet: måner og stjerner
    for i, (x, y) in enumerate([(90, 100), (346, 100), (218, 356), (474, 356)]):
        p.dot(x, y, 36, '#d8c88e'); p.dot(x + 15, y - 9, 31, '#33466f')
        for k in range(7): p.star(x + 128 + 78 * math.cos(k * 2.4 + i), y + 78 * math.sin(k * 2.4 + i) * 0.9, 4 + (k * 5 % 7), '#8d9cc4' if k % 3 else '#d8c88e')
    p.save('soverom', 3)
    p = Paper('#edbd55')  # lekerommet: vimpler og prikker
    for j in range(4):
        y = j * 128 + 30
        for i in range(8):
            x = i * 64 + (32 if j % 2 else 0)
            p.poly([(x, y), (x + 50, y), (x + 25, y + 46)], ['#d9693f', '#3f8d8a', '#f6e3b4', '#8b5a94'][(i + j) % 4])
            p.dot(x + 57, y + 86, 6, '#f6dc9a')
        p.poly([(0, y - 3), (512, y - 3), (512, y), (0, y)], '#8a6a3a')
    p.save('lekerom', 4)
    p = Paper('#6d2a30')  # spisestua: store blader i ring
    for x, y in [(128, 128), (384, 384)]:
        for k in range(8): p.leaf(x, y, k * math.pi / 4, 104, 19, '#8a3d3f', '#a65a50')
        for k in range(8): p.leaf(x, y, k * math.pi / 4 + math.pi / 8, 66, 11, '#a4614a', '#c48a5d')
        p.dot(x, y, 15, '#c9995f'); p.dot(x, y, 8, '#6d2a30')
    for x, y in [(384, 128), (128, 384)]:
        for k in range(4): p.leaf(x, y, k * math.pi / 2 + math.pi / 4, 62, 13, '#8a3d3f', '#a65a50')
        p.dot(x, y, 9, '#c9995f')
    p.save('spisestue', 5)
    p = Paper('#7fa3a0')  # verkstedet: brede striper
    for i in range(4): p.poly([(i * 128, 0), (i * 128 + 64, 0), (i * 128 + 64, 512), (i * 128, 512)], '#8fb2ae'); p.poly([(i * 128 + 60, 0), (i * 128 + 64, 0), (i * 128 + 64, 512), (i * 128 + 60, 512)], '#e4dcc0')
    p.save('verksted', 6)
    p = Paper('#c9b48c')  # gangen: smale striper med kvister
    for i in range(8): p.poly([(i * 64, 0), (i * 64 + 20, 0), (i * 64 + 20, 512), (i * 64, 512)], '#d3c09b')
    for i in range(4):
        for j in range(4):
            x, y = i * 128 + 42, j * 128 + (64 if i % 2 else 0) + 40
            for m in (-1, 1): p.leaf(x, y, -math.pi / 2 + m * 0.7, 30, 6.5, '#a4824f', '#c39f68')
            p.leaf(x, y, -math.pi / 2, 40, 6.5, '#a4824f', '#c39f68')
    p.save('gang', 7)
    # Kjøkkengulvet: fliser i to farger med fuger, litt slitt.
    p = Paper('#5d5648')
    for i in range(4):
        for j in range(4): p.poly([(i * 128 + 2, j * 128 + 2), (i * 128 + 126, j * 128 + 2), (i * 128 + 126, j * 128 + 126), (i * 128 + 2, j * 128 + 126)], '#d8ceb2' if (i + j) % 2 else '#4f7a72')
    p.save('fliser', 8)

# --- Bildet med alt annet: tepper, sengeteppe, bøker, malerier og rene farger ---
WIDE, HIGH = 2048, 1152
COLOURS = ['#efe6d2', '#d8cbb0', '#7a4a2c', '#4c2c1b', '#b5392e', '#d9693f', '#e6b04a', '#5f8a4a', '#2f5a48', '#3f8d8a', '#33466f', '#8b5a94', '#26221f', '#8d8a84', '#c9995f', '#f4c96b',
           '#6d2a30', '#a9c0b8', '#f6e3b4', '#93a565', '#3b6d3a', '#a86a3c', '#56493c', '#c3413a', '#e9a24f', '#4f7a72', '#dcd7cb', '#1b1a1c', '#ffd98a', '#8f7a5a', '#b8b2a6', '#74502f']
PLACES = {'teppe0': (0, 0, 512, 512), 'teppe1': (512, 0, 512, 512), 'teppe2': (1024, 0, 512, 512), 'loper': (1536, 0, 512, 512), 'seng': (0, 512, 512, 512), 'boker': (512, 512, 512, 256), 'verktoy': (512, 768, 512, 256),
          **{f'bilde{i}': (1024 + 256 * (i % 4), 512 + 256 * (i // 4), 256, 256) for i in range(8)}, **{f'farge{i}': (64 * i, 1056, 64, 64) for i in range(32)}}

def draw(w, h, base, paint):
    im = Image.new('RGB', (w * S, h * S), base)
    pen = ImageDraw.Draw(im)
    class P:
        def rect(self, x0, y0, x1, y1, c): pen.rectangle((x0 * S, y0 * S, x1 * S - 1, y1 * S - 1), fill=c)
        def dot(self, x, y, r, c, ry=None): pen.ellipse(((x - r) * S, (y - (ry or r)) * S, (x + r) * S, (y + (ry or r)) * S), fill=c)
        def poly(self, ps, c): pen.polygon([(x * S, y * S) for x, y in ps], fill=c)
        def line(self, ps, w_, c): pen.line([(x * S, y * S) for x, y in ps], fill=c, width=int(w_ * S), joint='curve')
        def arc(self, x, y, r, a, b, w_, c): pen.arc(((x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S), a, b, fill=c, width=int(w_ * S))
    paint(P())
    return im.resize((w, h), Image.LANCZOS)

def rug(base, rim, inner, motif):
    def paint(p):
        p.rect(14, 14, 498, 498, rim); p.rect(34, 34, 478, 478, inner); p.rect(44, 44, 468, 468, base)
        for i in range(24):
            for x, y in ((54 + i * 17.6, 24), (54 + i * 17.6, 488), (24, 54 + i * 17.6), (488, 54 + i * 17.6)): p.dot(x, y, 4.5, inner)
        for i in range(64): p.rect(i * 8, 0, i * 8 + 3, 10, inner); p.rect(i * 8, 502, i * 8 + 3, 512, inner)
        motif(p)
    return draw(512, 512, rim, paint)

def ape(p, x, y, r, fur, face, back):
    """Et eget lite apehode sett forfra."""
    for m in (-1, 1): p.dot(x + m * r * 0.95, y - r * 0.05, r * 0.36, fur); p.dot(x + m * r * 0.95, y - r * 0.05, r * 0.22, face)
    p.dot(x, y, r, fur); p.dot(x - r * 0.33, y - r * 0.08, r * 0.42, face); p.dot(x + r * 0.33, y - r * 0.08, r * 0.42, face); p.dot(x, y + r * 0.42, r * 0.56, face, r * 0.42)
    for m in (-1, 1): p.dot(x + m * r * 0.3, y - r * 0.05, r * 0.19, '#f7f1e0'); p.dot(x + m * r * 0.28, y - r * 0.03, r * 0.1, '#1b1512')
    p.arc(x, y + r * 0.35, r * 0.3, 20, 160, r * 0.06, '#5b3022')
    for m in (-1, 1): p.dot(x + m * r * 0.09, y + r * 0.27, r * 0.035, '#5b3022')

def paintings():
    def king(p):
        p.rect(0, 0, 256, 256, '#7d5a3a'); p.dot(128, 120, 116, '#94703f'); p.poly([(40, 256), (70, 196), (186, 196), (216, 256)], '#7a2430'); p.poly([(98, 196), (128, 226), (158, 196)], '#efe6d2'); ape(p, 128, 126, 62, '#6e3f22', '#d9a676', None)
        p.poly([(84, 76), (88, 42), (108, 62), (128, 34), (148, 62), (168, 42), (172, 76)], '#e2b23f')
    def fruit(p):
        p.rect(0, 0, 256, 256, '#3b5550'); p.rect(0, 176, 256, 256, '#8a5a33'); p.dot(128, 184, 84, '#d8cbb0', 26)
        for i, c in enumerate(('#c9523a', '#dd8a3d', '#a8b04c')): p.dot(88 + i * 38, 150 - (12 if i == 1 else 0), 28, c)
        for i in range(3): p.arc(140 + i * 9, 88 + i * 7, 52, 25, 130, 13, ('#f0cd58', '#e6bc45', '#d8a93a')[i])
    def hills(p):
        p.rect(0, 0, 256, 256, '#e8b270'); p.dot(180, 104, 32, '#fbe6b0')
        for k, c in enumerate(('#b98463', '#7d6a62', '#4c5b52', '#2f4238')): p.poly([(0, 256)] + [(x, 128 + k * 30 + 16 * math.sin(x * 0.022 + k * 1.9) + 7 * math.sin(x * 0.06 + k)) for x in range(0, 260, 6)] + [(256, 256)], c)
    def night(p):
        p.rect(0, 0, 256, 256, '#1f2f4d'); p.dot(96, 82, 44, '#e9e0ba'); random.seed(3)
        for _ in range(40): p.dot(random.random() * 256, random.random() * 150, 1.5, '#cfd6e6')
        for i in range(9):
            x = i * 32 - 4; p.line([(x, 256), (x + 8, 160 + (i * 37) % 40)], 6, '#101a26')
            for k in range(7): a = k * 0.55 - 3.3; y0 = 160 + (i * 37) % 40; p.poly([(x + 8, y0), (x + 8 + 34 * math.cos(a), y0 + 26 * math.sin(a)), (x + 14 + 24 * math.cos(a), y0 + 9 + 14 * math.sin(a))], '#16283a')
    def chair(p):
        p.rect(0, 0, 256, 256, '#e8dcc0'); p.rect(0, 196, 256, 256, '#b7a27a'); c = '#a8433a'
        p.rect(88, 56, 168, 140, c); p.rect(80, 132, 176, 164, '#8f342e')
        for x in (86, 160): p.rect(x, 160, x + 10, 216, '#5a3a24')
        for m in (0, 34): p.dot(112 + m, 92, 9, '#f7f1e0'); p.dot(113 + m, 94, 4.5, '#1b1512')
    def coco(p):
        p.rect(0, 0, 256, 256, '#d9693f'); p.dot(128, 136, 78, '#5a3622'); p.dot(128, 136, 62, '#f4ecd8'); p.dot(128, 142, 44, '#dcd7cb')
        p.line([(140, 130), (182, 34)], 9, '#3f8d8a'); p.line([(182, 34), (212, 34)], 9, '#3f8d8a')
    def two(p):
        p.rect(0, 0, 256, 256, '#6f9a94'); ape(p, 84, 140, 46, '#8a4b26', '#e0b088', None); ape(p, 176, 124, 52, '#3b3431', '#b98f73', None); p.rect(0, 214, 256, 256, '#e6b04a')
    def lamp(p):
        p.rect(0, 0, 256, 256, '#2b2440'); p.dot(128, 118, 96, '#4b3b57'); p.dot(128, 118, 66, '#8a6350'); p.poly([(88, 132), (104, 72), (152, 72), (168, 132)], '#f4c96b'); p.rect(124, 132, 132, 208, '#c9995f'); p.dot(128, 212, 34, '#c9995f', 8)
    return [draw(256, 256, '#000000', f) for f in (king, fruit, hills, night, chair, coco, two, lamp)]

def things():
    sheet = Image.new('RGB', (WIDE, HIGH), '#777777')
    put = lambda name, im: sheet.paste(im, PLACES[name][:2])
    def diamonds(p):
        for i in range(3):
            for j in range(3):
                x, y = 116 + i * 140, 116 + j * 140
                for r, c in ((62, '#e6b04a'), (48, '#6d2a30'), (32, '#efe6d2'), (16, '#2f5a48')): p.poly([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], c)
    def rings(p):
        for r, c in ((200, '#efe6d2'), (170, '#d9693f'), (138, '#f6e3b4'), (104, '#3f8d8a'), (70, '#f4c96b'), (34, '#d9693f')): p.dot(256, 256, r, c)
    def leaves(p):
        for k in range(12):
            a = k * math.tau / 12; q = lambda u, v: (256 + u * math.cos(a) - v * math.sin(a), 256 + u * math.sin(a) + v * math.cos(a))
            p.poly([q(48, 0), q(110, 25), q(188, 0), q(110, -25)], '#5f8a4a' if k % 2 else '#c9995f')
        p.dot(256, 256, 40, '#efe6d2'); p.dot(256, 256, 24, '#b5392e')
    def runner(p):
        for i in range(5):
            y = 72 + i * 92
            p.poly([(60, y), (256, y - 36), (452, y), (256, y + 36)], '#c9995f'); p.poly([(110, y), (256, y - 24), (402, y), (256, y + 24)], '#33466f'); p.poly([(170, y), (256, y - 12), (342, y), (256, y + 12)], '#efe6d2')
    for name, im, seed in (('teppe0', rug('#8b3a32', '#4a2026', '#d8b679', diamonds), 11), ('teppe1', rug('#d5e0cf', '#3f8d8a', '#f6e3b4', rings), 12), ('teppe2', rug('#354a63', '#22303f', '#c9995f', leaves), 13), ('loper', rug('#7c2f33', '#33232b', '#c9995f', runner), 14)):
        put(name, aged(im, seed, 0.10, 0.12))
    def quilt(p):
        c = ['#b5392e', '#efe6d2', '#33466f', '#e6b04a', '#3f8d8a', '#d8cbb0']
        for i in range(8):
            for j in range(8):
                x, y = i * 64, j * 64; a, b = c[(i * 5 + j * 3) % 6], c[(i + j * 2 + 2) % 6]
                p.rect(x, y, x + 64, y + 64, a); p.poly([(x, y), (x + 64, y), (x, y + 64)], b); p.line([(x, y), (x + 64, y)], 1.5, '#6b5a48'); p.line([(x, y), (x, y + 64)], 1.5, '#6b5a48')
    put('seng', aged(draw(512, 512, '#ffffff', quilt), 15, 0.12, 0.08))
    def books(p):
        random.seed(8)
        for row in range(2):
            x = 0
            while x < 512:
                w = random.randint(11, 27); h = random.randint(84, 118); y = 128 * row + 128 - h; c = random.choice(['#6d2a30', '#2f5a48', '#33466f', '#c9995f', '#d8cbb0', '#7a4a2c', '#8b5a94', '#3f8d8a', '#b5392e'])
                p.rect(x, y, x + w, 128 * row + 128, c); p.rect(x, y, x + 1.6, 128 * row + 128, '#1b1512')
                for k in (0.16, 0.24, 0.82): p.rect(x + 2, y + h * k, x + w - 1, y + h * k + 2, '#e2c27a' if c != '#d8cbb0' else '#7a4a2c')
                x += w + (random.randint(8, 30) if random.random() < 0.08 else 0)
    put('boker', aged(draw(512, 256, '#1a120d', books), 16, 0.12, 0.12))
    def tools(p):
        for i in range(32):
            for j in range(16): p.dot(8 + i * 16, 8 + j * 16, 2, '#6e5638')
        for i, x in enumerate((50, 116, 180)): p.rect(x - 6, 70, x + 6, 210, '#a86a3c'); p.rect(x - 26 + i * 4, 44, x + 26 - i * 4, 78, '#5b5d5f')
        p.poly([(230, 60), (360, 92), (360, 120), (230, 74)], '#a3a7a8'); p.dot(376, 108, 24, '#b5392e'); p.dot(376, 108, 10, '#b18f5e')
        for i in range(4): p.arc(430, 60 + i * 44, 18, 40, 320, 7, '#5b5d5f'); p.rect(446, 56 + i * 44, 496, 65 + i * 44, '#5b5d5f')
    put('verktoy', aged(draw(512, 256, '#b18f5e', tools), 17))
    for i, im in enumerate(paintings()): put(f'bilde{i}', aged(im, 30 + i, 0.12, 0.05))
    for i, c in enumerate(COLOURS): sheet.paste(aged(Image.new('RGB', (64, 64), c), 60 + i, 0.05, 0.05), PLACES[f'farge{i}'][:2])
    sheet.save(os.path.join(OUT, 'tinghus-ting.webp'), quality=86, method=6)

if __name__ == '__main__':
    for name, (model, px) in PHOTOS.items(): photo(model).resize((px, px), Image.LANCZOS).save(os.path.join(OUT, f'tinghus-{name}.webp'), quality=82, method=6)
    papers()
    things()
