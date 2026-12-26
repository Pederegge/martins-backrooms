"""Pakker de fotograferte betongflatene. Hent dem fra polyhaven.com (CC0): dirty_concrete, concrete_wall_008, corrugated_iron_02,
rusty_metal_sheet og rusty_corrugated_iron, diff 2k.
    python3 verden/verktoy/betong_bilder.py <mappe med jpg>"""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
for name, file, mean, hue, contrast in (('betong-gulv-foto', 'dirty_concrete-2k', (116, 113, 107), 0.6, 1.0), ('betong-vegg-foto', 'concrete_wall_008-2k', (112, 111, 106), 0.35, 1.5)):
    a = np.asarray(Image.open(os.path.join(sys.argv[1], file + '.jpg')).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype('f')
    grey = a.mean(2, keepdims=True)
    a = grey + (a - a.mean((0, 1)) - (grey - grey.mean())) * hue
    a = (a - grey.mean()) * contrast + np.array(mean, 'f')
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(os.path.join(HERE, f'../bilder/{name}.webp'), quality=86, method=6)

# Bølgeblikk i kjelerommet: bølgene fra det ene bildet, og rust fra to andre som har spist seg inn og rent nedover.
read = lambda f: np.asarray(Image.open(os.path.join(sys.argv[1], f + '-2k.jpg')).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype('f')
waves, spots, rust = read('corrugated_iron_02'), read('rusty_metal_sheet'), read('rusty_corrugated_iron')
form = waves.mean(2)
form = np.clip(1 + (form - form.mean()) / form.mean() * 2.4, 0.25, 1.7)[..., None]
much = spots[..., 0] - spots[..., 2]
much = (much - much.min()) / np.ptp(much)
# Rennestripene: hver rad arver litt av raden over. To runder, så bildet går rundt.
run = much.copy()
for y in list(range(1024)) * 2: run[y] = np.maximum(run[y], run[y - 1] * 0.993)
mask = np.clip((0.55 * much + 0.6 * run - 0.52) / 0.3, 0, 1)[..., None]
paint = np.array((84, 98, 92), 'f') * (0.75 + 0.25 * spots.mean(2, keepdims=True) / spots.mean())
eaten = (0.55 * rust + 0.45 * np.array((104, 58, 34), 'f')) * (0.7 + 0.5 * much[..., None])
Image.fromarray(np.clip((paint * (1 - mask) + eaten * mask) * form, 0, 255).astype('uint8')).save(os.path.join(HERE, '../bilder/metall-vegg-foto.webp'), quality=86, method=6)
