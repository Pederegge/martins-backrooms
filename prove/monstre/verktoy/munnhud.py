"""Måler huden rundt det malte smilet på apene, så liv.js kan dekke smilet når de er redde eller triste.
python munnhud.py : skriver SKINS til liv.js, tre farger over og tre under (venstre, midten, høyre) og streken, i lineære tall, og hvor mye målingen bommer. Kjør på nytt når et hode er bygget om."""
import io, json, re, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent.parent
LIV = (HERE / 'liv.js').read_text()
table = lambda name: {k: [float(x) for x in v.split(',')] for k, v in re.findall(r'(\w+): \[([^\]]+)\]', re.search(rf'const {name} = \{{(.*?)\}};', LIV, re.S)[1])}
MOUTHS, LEANS = table('MOUTHS'), table('LEANS')
EDITION = dict(re.findall(r'(\w+): (\d+)', re.search(r'const EDITION = \{(.*?)\}', (HERE / 'valgt.js').read_text())[1]))


def head(path):
    b = path.read_bytes(); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]
    view = lambda i: (j['bufferViews'][i].get('byteOffset', 0), j['bufferViews'][i]['byteLength'])
    def read(i):
        a = j['accessors'][i]; at = view(a['bufferView'])[0] + a.get('byteOffset', 0); wide = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(data, {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']], a['count'] * wide, at).reshape(-1, wide)
    p = next(p for m in j['meshes'] for p in m['primitives'] if j['materials'][p['material']]['name'] == 'Pels Hodet')
    tex = j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]
    at, size = view(j['images'][tex.get('source', tex.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))]['bufferView'])
    c = np.asarray(Image.open(io.BytesIO(data[at:at + size])).convert('RGB')) / 255
    return read(p['attributes']['POSITION']), read(p['attributes']['TEXCOORD_0']), read(p['indices']).reshape(-1, 3), np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


r = np.random.default_rng(1).dirichlet((1, 1, 1), 60)
for name, (y0, wide, up, opens) in MOUTHS.items():
    if opens < 0: continue
    v, uv, tri, pic = head(HERE / 'figurer' / f"spiller{'' if name == 'blaa' else '-' + name}{'-' + EDITION[name] if name in EDITION else ''}.glb")
    p = np.einsum('rk,tkc->trc', r, v[tri]).reshape(-1, 3); t = np.einsum('rk,tkc->trc', r, uv[tri]).reshape(-1, 2)
    a, b = LEANS.get(name, [0, 0])[:2]; side = p[:, 0] / wide; off = p[:, 1] - (y0 + up * side ** 2 + a * side + b * np.maximum(side, 0) * side)
    c = pic[(t[:, 1] % 1 * len(pic)).astype(int), (t[:, 0] % 1 * pic.shape[1]).astype(int)]
    near = (p[:, 2] > 0.08) & (abs(side) < 1.1)
    out, bad = [], []
    for low, high in ((0.008, 0.015), (-0.015, -0.008)):
        k = near & (off > low) & (off < high); x = side[k]
        base = np.stack([np.clip(-x, 0, 1), 1 - np.clip(abs(x), 0, 1), np.clip(x, 0, 1)], 1); col = c[k]; keep = np.ones(len(x), bool)
        for _ in range(6):   # det som ikke er hud (arr, nese, strå), faller ut
            fit = np.linalg.lstsq(base[keep], col[keep], rcond=None)[0]; miss = abs(col - base @ fit).max(1); keep = miss <= max(0.02, np.percentile(miss[keep], 88))
        out += [*fit]; bad.append(np.median(miss))
    dark = c[near & (abs(off) < 0.0012)]; stroke = np.median(dark, 0)
    say = lambda x: '[' + ', '.join(f'{n:.3f}' for n in x) + ']'
    print(f"{name}: [{', '.join(map(say, [*np.clip(out, 0, 1), stroke]))}],", f'// bom {bad[0]:.3f} {bad[1]:.3f}')
