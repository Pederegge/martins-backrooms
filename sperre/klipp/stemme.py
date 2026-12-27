"""Skiller stemmen fra lyden i spillet og forvrenger den litt. Bare til prøver og klipp der Peder har sagt ja til stemmen.
  python3 sperre/klipp/stemme.py opptak.mp4 UT 4.62-6.95 15.9-17.5     tidene er det som skal være med, resten blir helt stille
Gir UT/liten.wav for rolige replikker og UT/stor.wav for rop, begge like lange som opptaket. Ta aldri med navn, steder eller privat prat, og hør gjennom før bruk.
Trenger ffmpeg og `pip install sherpa-onnx numpy soundfile praat-parselmouth`. Modellen (67 MB) hentes første gang.
Mild endring av en ren stemme høres naturlig ut. Endres hele opptaket, blir spillyden med og det høres forstyrrende ut (27.12.2026)."""
import os, subprocess, sys, tempfile
import numpy as np, parselmouth, sherpa_onnx, soundfile as sf
from parselmouth.praat import call

MODEL = os.path.expanduser('~/.cache/apeduction-tale/UVR-MDX-NET-Voc_FT.onnx')
URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/source-separation-models/UVR-MDX-NET-Voc_FT.onnx'
# Tegneserieapen, valgt av Peder 28.12.2026. Klang, halvtoner, hvor mye tonen svinger. Bruk den lite: korte replikker med pauser imellom.
KINDS = {'liten': (1.17, 3.5, 1.1), 'stor': (1.23, 5, 1.3)}
SOFT = 0.55  # hvor mye som er igjen av det skarpe over 5 kHz
LOW, HIGH = 130, 750  # grunntonen til en barnestemme som roper


def voice(clip):
    if not os.path.exists(MODEL):
        os.makedirs(os.path.dirname(MODEL), exist_ok=True)
        subprocess.run(['curl', '-sSfL', '-o', MODEL + '.del', URL], check=True)
        os.rename(MODEL + '.del', MODEL)
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clip, '-ar', '44100', '-ac', '2', f'{t}/a.wav'], check=True)
        x, rate = sf.read(f'{t}/a.wav', dtype='float32', always_2d=True)
    setup = sherpa_onnx.OfflineSourceSeparationModelConfig(uvr=sherpa_onnx.OfflineSourceSeparationUvrModelConfig(model=MODEL), num_threads=os.cpu_count())
    out = sherpa_onnx.OfflineSourceSeparation(sherpa_onnx.OfflineSourceSeparationConfig(model=setup)).process(sample_rate=rate, samples=np.ascontiguousarray(x.T))
    return np.array(out.stems[0].data).mean(0).astype(float), out.sample_rate


def main(clip, folder, *spans):
    spans = [tuple(map(float, s.split('-'))) for s in spans]
    if not spans: sys.exit('Skriv hvilke tider som skal være med.')
    x, rate = voice(clip)
    keep = np.zeros(len(x))
    for a, b in spans: keep[int(a * rate):int(b * rate)] = 1
    fade = np.hanning(int(0.03 * rate)); keep = np.convolve(keep, fade / fade.sum(), 'same')
    sound = parselmouth.Sound(x * keep, rate)
    tones = sound.to_pitch(None, LOW, HIGH).selected_array['frequency']
    middle = float(np.median(tones[tones > 0]))
    os.makedirs(folder, exist_ok=True)
    for name, (formant, steps, swing) in KINDS.items():
        y = call(sound, 'Change gender', LOW, HIGH, formant, middle * 2 ** (steps / 12), swing, 1.0).values[0][:len(x)]
        y = np.pad(y, (0, len(x) - len(y))) * keep
        tone = np.fft.rfft(y); tone *= 1 - (1 - SOFT) / (1 + (5000 / np.maximum(np.fft.rfftfreq(len(y), 1 / rate), 1)) ** 4)
        y = np.fft.irfft(tone, len(y))
        sf.write(f'{folder}/{name}.wav', y * 0.7 / np.abs(y).max(), rate)
        print(f'{folder}/{name}.wav')


main(*sys.argv[1:])
