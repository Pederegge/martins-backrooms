"""Lager hånden som kommer ned fra taket i den siste flukten: monstre/romhand.bin.
Fem lange fingre rundt en håndflate, smeltet sammen til én form, med vekt til leddene, mørke kroker, og hvor neglene og putene er.
Kjør: python3 verden/verktoy/romhand.py (krever numpy og scikit-image)."""
import json, struct, sys
from pathlib import Path
import numpy as np
from skimage.measure import marching_cubes

STEP = 0.032
AZ = np.radians([8, 74, 140, 212, 290])
LONG = [1.0, 1.08, 0.96, 0.84, 1.03]
BASE = (0.25, -0.4)
PART = [0.5, 0.44, 0.36]
REST = np.radians([28, 52, 72])   # så mye peker hvert ledd ned fra vannrett når hånden er i ro
RAD = [(0.105, 0.088), (0.083, 0.07), (0.066, 0.046)]

def capsule(p, a, b, ra, rb):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1) - (ra + (rb - ra) * t)

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

fingers = []
for az, long in zip(AZ, LONG):
    out = np.array([np.cos(az), 0, np.sin(az)])
    at = out * BASE[0] + np.array([0, BASE[1], 0])
    pts = [at]
    for n, a in zip(PART, REST):
        at = at + long * n * (out * np.cos(a) - np.array([0, np.sin(a), 0]))
        pts.append(at)
    a = REST[2] + 0.25
    d = out * np.cos(a) - np.array([0, np.sin(a), 0]); e = out * np.cos(a + 0.5) - np.array([0, np.sin(a + 0.5), 0])
    fingers.append((out, pts, (pts[-1] - 0.03 * d, pts[-1] + 0.11 * d, pts[-1] + 0.11 * d + 0.12 * e)))

def field(p):
    """Avstanden til formen, og til neglene alene."""
    e = p - np.array([0, -0.34, 0])
    r = np.array([0.33, 0.17, 0.31])
    k0 = np.linalg.norm(e / r, axis=1); k1 = np.linalg.norm(e / r ** 2, axis=1)
    d = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    d = smin(d, capsule(p, np.array([0, 0.5, 0.]), np.array([0, -0.22, 0.]), 0.2, 0.17), 0.14)
    for s in (-1, 1): d = smin(d, capsule(p, np.array([0.17 * s, 0.03, 0.02]), np.array([0.15 * s, -0.06, 0.02]), 0.055, 0.045), 0.07)  # knoken i håndleddet
    nail = np.full(len(p), 9.)
    for (out, pts, claw), long in zip(fingers, LONG):
        f = np.full(len(p), 9.)
        for i in range(3):
            f = smin(f, capsule(p, pts[i], pts[i + 1], *RAD[i]), 0.035)
            up = np.array([0, 1, 0]) * 0.6 + out * 0.5
            f = smin(f, np.linalg.norm(p - (pts[i] + 0.02 * up), axis=1) - RAD[i][0] * 1.16, 0.045)   # knokene
            mid = 0.52 * pts[i] + 0.48 * pts[i + 1] - 0.045 * up                                     # puten på innsiden
            f = smin(f, np.linalg.norm(p - mid, axis=1) - RAD[i][1] * 0.92, 0.05)
        f = smin(f, np.linalg.norm(p - pts[3], axis=1) - 0.062, 0.03)
        # Senen fra håndleddet og ut til knoken.
        f = smin(f, capsule(p, np.array([out[0] * 0.13, -0.02, out[2] * 0.13]), pts[0] + np.array([0, 0.085, 0]), 0.03, 0.045), 0.06)
        d = smin(d, f, 0.075)
        nail = np.minimum(nail, np.minimum(capsule(p, claw[0], claw[1], 0.042, 0.03), capsule(p, claw[1], claw[2], 0.03, 0.004)))
    # Huden mellom fingrene, som en svømmehud innerst.
    for i in range(5):
        a, b = fingers[i][1], fingers[(i + 1) % 5][1]
        m0, m1 = 0.45 * a[0] + 0.55 * a[1], 0.45 * b[0] + 0.55 * b[1]
        c = (m0 + m1) / 2 * np.array([0.72, 1, 0.72]) + np.array([0, 0.03, 0])
        d = smin(d, capsule(p, m0, c, 0.022, 0.018), 0.1); d = smin(d, capsule(p, c, m1, 0.018, 0.022), 0.1)
    return np.minimum(d, nail), nail

lo, hi = np.array([-1.45, -1.62, -1.45]), np.array([1.45, 0.42, 1.45])
n = np.ceil((hi - lo) / STEP).astype(int)
axes = [lo[i] + STEP * np.arange(n[i]) for i in range(3)]
G = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
D = np.concatenate([field(c)[0] for c in np.array_split(G, 40)]).reshape(n)
v, tri, _, _ = marching_cubes(D, 0, spacing=(STEP,) * 3)
v += lo
def normals(v, h=0.006):
    g = np.stack([field(v + h * e)[0] - field(v - h * e)[0] for e in np.eye(3)], 1)
    return g / np.linalg.norm(g, axis=1, keepdims=True)
N = normals(v)
a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
if np.mean(np.sum(np.cross(b - a, c - a) * N[tri[:, 0]], 1)) < 0: tri = tri[:, ::-1]
# Mørkt i krokene: hvor fort formen slipper taket når man går ut fra flaten.
ao = np.ones(len(v))
for s in (0.03, 0.07, 0.14, 0.24): ao -= 0.3 * np.clip((s - field(v + s * N)[0]) / s, 0, 1)
ao = np.clip(ao, 0.12, 1)
nail = field(v)[1]
# Vekten: 0 er hånden, 1 til 15 er leddene, tre på hver finger.
dist = [np.minimum(capsule(v, np.array([0, 0.5, 0.]), np.array([0, -0.3, 0.]), 0.2, 0.3), np.linalg.norm(v - np.array([0, -0.33, 0]), axis=1) - 0.3)]
for out, pts, claw in fingers:
    for i in range(3): dist.append(capsule(v, pts[i], pts[i + 1] if i < 2 else claw[2], *RAD[i]))
W = np.exp(-np.clip(np.stack(dist, 1), 0, None) / 0.022)
top = np.argsort(-W, 1)[:, :2]
w = np.take_along_axis(W, top, 1); w = w[:, 0] / w.sum(1)
under = np.zeros(len(v))
for out, pts, _ in fingers:
    for i in range(3):
        mid = 0.52 * pts[i] + 0.48 * pts[i + 1] - 0.05 * (np.array([0, 1, 0]) * 0.6 + out * 0.5)
        under = np.maximum(under, np.clip(1 - np.linalg.norm(v - mid, axis=1) / 0.12, 0, 1))
print(len(v), 'punkter', len(tri), 'trekanter')
out_ = Path(__file__).resolve().parents[2] / 'monstre' / 'romhand.bin'
head = json.dumps({'points': len(v), 'faces': len(tri), 'fingers': [{'out': o.round(4).tolist(), 'at': [p.round(4).tolist() for p in pts[:3]]} for o, pts, _ in fingers]}).encode()
head += b' ' * (-len(head) % 4)
with open(out_, 'wb') as f:
    f.write(struct.pack('<I', len(head)) + head)
    f.write((v * 16000).round().astype('<i2').tobytes() + (b'\0\0' if len(v) % 2 else b''))
    f.write(np.concatenate([(N * 127).round(), np.zeros((len(v), 1))], 1).astype('i1').tobytes())
    f.write(np.stack([top[:, 0], top[:, 1], (w * 255).round(), np.zeros(len(v))], 1).astype('u1').tobytes())
    f.write(np.stack([ao * 255, np.clip(1 - nail / 0.012, 0, 1) * 255, under * 255, np.zeros(len(v))], 1).round().astype('u1').tobytes())
    f.write(tri.astype('<u2').tobytes())
print(out_, out_.stat().st_size)
