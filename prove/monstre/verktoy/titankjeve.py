"""Gir hele underkjeven til titanen til kjeveleddet. Fremste del av haka fulgte halsen, så tennene gikk gjennom den når den brølte.
python titankjeve.py inn.glb ut.glb. Bygges titanen på nytt med lag_titan.py, trengs den ikke, for vektene er rettet der også."""
import json, struct, sys
import numpy as np

b = bytearray(open(sys.argv[1], 'rb').read()); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n]); start = 28 + n
names = [j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; jaw, skull = names.index('Kjeve'), names.index('Hode')
smooth = lambda a, c, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (c - a), 0, 1))


def view(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; wide = {'VEC3': 3, 'VEC4': 4}[a['type']]
    assert not v.get('byteStride')
    return np.frombuffer(b, {5126: '<f4', 5123: '<u2', 5121: 'u1'}[a['componentType']], a['count'] * wide, start + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, wide)


p = j['meshes'][next(k for k in j['nodes'] if k.get('name') == 'Kropp')['mesh']]['primitives'][0]['attributes']
at, joints, weights = view(p['POSITION']), view(p['JOINTS_0']), view(p['WEIGHTS_0'])
own = (at[:, 2] > 0.26) & (at[:, 1] < 2.30) & (at[:, 1] > 2.04) & (abs(at[:, 0]) < 0.14)   # her er det bare underkjeve, halsen er lenger bak
much = smooth(2.30, 2.22, at[own, 1]); full = 1 if weights.dtype.kind == 'f' else np.iinfo(weights.dtype).max
joints[own] = [jaw, skull, 0, 0]
one = np.round(much * full) if full > 1 else much
weights[own] = np.stack([one, full - one, 0 * one, 0 * one], 1)
open(sys.argv[2], 'wb').write(b); print(own.sum(), 'punkter rettet')
