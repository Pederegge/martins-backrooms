"""Treverket på skiltene i landsbyen.css. Regnet ut, og går opp i kantene: python3 verden/verktoy/lag_sidetre.py"""
import os
import numpy as np
from PIL import Image

N = 512
rng = np.random.default_rng(12)
fx, fy = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N)


def noise(wide, high):
    """Støy som er wide bølger bortover og high nedover, og som gjentar seg uten skjøt."""
    f = np.fft.fft2(rng.standard_normal((N, N))) * np.exp(-(fx / wide) ** 2 - (fy / high) ** 2)
    a = np.fft.ifft2(f).real
    return (a - a.mean()) / a.std()


bend = noise(2, 4)
y = np.arange(N)[:, None] / N
rings = np.sin(2 * np.pi * (9 * y + 0.32 * bend)) + 0.5 * np.sin(2 * np.pi * (23 * y + 0.7 * bend))
grain = 0.45 * rings + 0.55 * noise(5, 150) + 0.35 * noise(14, 230) + 0.4 * noise(3, 6)
t = np.clip(0.5 + grain * 0.17, 0, 1)[..., None]
colour = np.array([196, 146, 88]) * (1 - t) + np.array([238, 205, 150]) * t
out = os.path.join(os.path.dirname(__file__), '..', 'bilder', 'side-tre.webp')
Image.fromarray(colour.clip(0, 255).astype('uint8')).save(out, quality=72, method=6)
