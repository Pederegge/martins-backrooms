"""Sammenligner bildene fra maal.cjs i to utgaver og lager ett ark med stedene som er endret.
python3 bilder.py <mappe før> <mappe nå> <ark.jpg>. Skriver én linje per bilde: navn, snittforskjell (0 til 255), andel endret i prosent, og «tomt» hvis bildet er blitt ensfarget.
Bildene gjøres små før de sammenlignes, så gnister, støv og regn ikke teller som en endring."""
import os, sys
from PIL import Image, ImageChops, ImageDraw, ImageStat

before, now, sheet = sys.argv[1:4]
CHANGED = 12.0  # prosent av bildet
rows = []
for name in sorted(os.listdir(now)):
    if not name.endswith('.png') or not os.path.exists(f'{before}/{name}'):
        continue
    pair = [Image.open(f'{folder}/{name}').convert('RGB') for folder in (before, now)]
    small = [p.resize((96, 60), Image.BOX) for p in pair]
    d = ImageChops.difference(*small).convert('L').tobytes()
    share = 100 * sum(x > 24 for x in d) / len(d)
    # Et bilde med nesten bare én farge er som regel en vegg helt oppi ansiktet, eller noe som ikke ble tegnet.
    flat = [ImageStat.Stat(p.convert('L')).stddev[0] < 2 for p in small]
    print(f'{name[:-4]} {sum(d) / len(d):.1f} {share:.0f} %', 'tomt' if flat[1] and not flat[0] else 'ok')
    if share >= CHANGED:
        rows.append((share, name, pair))
rows.sort(key=lambda r: -r[0])
if rows:
    w, h = 480, 300
    out = Image.new('RGB', (2 * w, len(rows) * (h + 24)), 'white')
    draw = ImageDraw.Draw(out)
    for i, (share, name, pair) in enumerate(rows):
        draw.text((6, i * (h + 24) + 6), f'{name[:-4]}: {share:.0f} % changed. Before to the left, now to the right.', fill='black')
        for k, p in enumerate(pair):
            out.paste(p.resize((w, h)), (k * w, i * (h + 24) + 24))
    out.save(sheet, quality=85)
