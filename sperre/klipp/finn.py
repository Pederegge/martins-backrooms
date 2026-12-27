#!/usr/bin/env python3
"""Finner gode øyeblikk i et opptak fra brillene, så noen kan velge klipp uten å se hele filmen.
   python3 sperre/klipp/finn.py opptak.mp4 UTMAPPE [--navn navn.txt] [--antall 12]
Lager tale.txt (det som blir sagt), forslag.json (tider, poeng og hva som må dempes) og ark.jpg (seks bilder per forslag).
Forslagene er bare tall for lyd, prat og bevegelse. Hva som er gøy, avgjøres av den som ser på arket og leser talen.
Talegjenkjenningen kan ta feil og overse ord. Et menneske må høre gjennom hvert klipp før det legges ut.
Trenger ffmpeg og `pip install sherpa-onnx numpy`. Modellene hentes første gang til ~/.cache/apeduction-tale (rundt 1 GB)."""
import argparse, json, os, re, subprocess, sys, tempfile
import numpy as np
import sherpa_onnx

RATE, STEP, LONG = 16000, 0.5, 14
MODELS = os.path.expanduser('~/.cache/apeduction-tale')
SOURCE = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/'
# Starten på ord som ikke skal høres i et klipp, på norsk og engelsk.
BAD = r"\b(fuck|shit|bitch|bastard|asshole|damn|dick|cunt|crap|wtf|hell\b|omfg|faen|fæn|fan\b|helvete|jævl|jævel|satan|dritt|drit\b|fitte|kuk|pikk|hore|ræv|rasshøl|pule|retard|nigg)"

ap = argparse.ArgumentParser()
ap.add_argument('film'); ap.add_argument('ut'); ap.add_argument('--navn'); ap.add_argument('--antall', type=int, default=12)
arg = ap.parse_args()
os.makedirs(arg.ut, exist_ok=True)
names = [w.strip().lower() for w in open(arg.navn, encoding='utf8') if w.strip()] if arg.navn else []


def model():
    folder = f'{MODELS}/sherpa-onnx-whisper-turbo'
    os.makedirs(MODELS, exist_ok=True)
    if not os.path.exists(f'{MODELS}/silero_vad.onnx'):
        subprocess.run(['curl', '-sSfL', '-o', f'{MODELS}/silero_vad.onnx', SOURCE + 'silero_vad.onnx'], check=True)
    if not os.path.exists(f'{folder}/turbo-tokens.txt'):
        with tempfile.TemporaryDirectory(dir=MODELS) as t:
            subprocess.run(['curl', '-sSfL', '-o', f'{t}/m.tar.bz2', SOURCE + 'sherpa-onnx-whisper-turbo.tar.bz2'], check=True)
            subprocess.run(['tar', 'xjf', f'{t}/m.tar.bz2', '-C', t], check=True)
            os.rename(f'{t}/sherpa-onnx-whisper-turbo', folder)
    return folder


def raw(*args):
    return subprocess.run(['ffmpeg', '-v', 'error', *args, '-'], check=True, capture_output=True).stdout


def clock(t):
    return f'{int(t // 60)}:{t % 60:04.1f}'


info = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', arg.film], check=True, capture_output=True).stdout)
length = float(info['format']['duration'])
picture = next(s for s in info['streams'] if s['codec_type'] == 'video')
has_sound = any(s['codec_type'] == 'audio' for s in info['streams'])
sound = np.frombuffer(raw('-i', arg.film, '-vn', '-ac', '1', '-ar', str(RATE), '-f', 'f32le'), np.float32) if has_sound else np.zeros(int(length * RATE), np.float32)

said = []
if has_sound:
    folder = model()
    # Det høres på norsk og på engelsk hver for seg. Lar vi modellen velge språk, blir korte norske rop til engelsk, og banneordet forsvinner.
    ears = {tongue: sherpa_onnx.OfflineRecognizer.from_whisper(language=tongue, encoder=f'{folder}/turbo-encoder.int8.onnx', decoder=f'{folder}/turbo-decoder.int8.onnx', tokens=f'{folder}/turbo-tokens.txt', num_threads=os.cpu_count()) for tongue in ('no', 'en')}
    setup = sherpa_onnx.VadModelConfig()
    setup.silero_vad.model = f'{MODELS}/silero_vad.onnx'
    setup.silero_vad.threshold, setup.silero_vad.min_silence_duration, setup.silero_vad.max_speech_duration = 0.4, 0.35, 8
    setup.sample_rate = RATE
    vad = sherpa_onnx.VoiceActivityDetector(setup, buffer_size_in_seconds=60)

    def hear():
        while not vad.empty():
            part = vad.front
            # Begynnelsen av ordet kommer før prat blir oppdaget, så vi tar med litt lyd foran og bak.
            a, b = max(0, part.start - int(0.4 * RATE)), min(len(sound), part.start + len(part.samples) + int(0.2 * RATE))
            start, samples = a / RATE, sound[a:b]
            vad.pop()
            heard = {}
            for tongue, ear in ears.items():
                stream = ear.create_stream()
                stream.set_option('max_tokens_per_second', '12')
                stream.accept_waveform(RATE, np.concatenate([samples, np.zeros(RATE // 2, np.float32)]))
                ear.decode_stream(stream)
                heard[tongue] = stream.result.text.strip()
            # Modellen finner på slike linjer når det ikke er prat.
            heard = {k: '' if re.match(r'(teksting av|undertekst|thanks for watching|thank you for watching)', v.lower()) else v for k, v in heard.items()}
            if any(heard.values()):
                said.append({'fra': round(start, 2), 'til': round(start + len(samples) / RATE, 2), 'ord': heard['no'], 'engelsk': heard['en']})

    for i in range(0, len(sound), 512):
        vad.accept_waveform(sound[i:i + 512])
        hear()
    vad.flush()
    hear()

# Hele setningen dempes når den har et ord som ikke skal ut, for tidene er ikke nøyaktige nok til å treffe ett ord.
for s in said:
    low = f"{s['ord']} {s['engelsk']}".lower()
    s['demp'] = bool(re.search(BAD, low)) or any(re.search(rf'\b{re.escape(n)}', low) for n in names)
with open(f'{arg.ut}/tale.txt', 'w', encoding='utf8') as f:
    f.writelines(f"{clock(s['fra'])} til {clock(s['til'])}{'  [DEMPES]' if s['demp'] else ''}  {s['ord']}  |  {s['engelsk']}\n" for s in said)

n = max(1, int(length / STEP))
loud = np.array([np.sqrt(np.mean(sound[int(i * STEP * RATE):int((i + 1) * STEP * RATE)] ** 2) + 1e-10) if int(i * STEP * RATE) < len(sound) else 1e-5 for i in range(n)])
loud = 20 * np.log10(loud)
frames = np.frombuffer(raw('-i', arg.film, '-an', '-vf', f'fps={1 / STEP},scale=48:48,format=gray', '-f', 'rawvideo'), np.uint8).reshape(-1, 48 * 48).astype(np.float32)
move = np.zeros(n)
diff = np.abs(np.diff(frames, axis=0)).mean(axis=1)[:n - 1]
move[1:1 + len(diff)] = diff
talk = np.zeros(n)
for s in said:
    talk[int(s['fra'] / STEP):int(s['til'] / STEP) + 1] = 1 + 0.5 * s['ord'].count('!')


def norm(x):
    lo, hi = np.percentile(x, [10, 95])
    return np.clip((x - lo) / max(hi - lo, 1e-6), 0, 1.5)


jump = np.maximum(0, loud - np.convolve(np.pad(loud, 10, 'edge'), np.ones(21) / 21, 'valid'))
black = np.array([frames[min(i, len(frames) - 1)].mean() < 6 for i in range(n)])
score = norm(jump) + 0.8 * norm(move) + 0.8 * talk + 0.4 * norm(loud) - 2 * black
w = min(n, int(LONG / STEP))
total = np.convolve(score, np.ones(w), 'valid')
best = []
while len(best) < arg.antall and np.isfinite(total).any() and total.max() > -np.inf:
    i = int(np.argmax(total))
    start, end = i * STEP, min(length, i * STEP + LONG)
    inside = [s for s in said if s['til'] > start and s['fra'] < end]
    best.append({'fra': start, 'til': round(end, 2), 'poeng': round(float(total[i] / w), 2), 'sagt': [f"{s['ord']} | {s['engelsk']}" for s in inside], 'stille': [[max(0, round(s['fra'] - 0.25, 2)), round(s['til'] + 0.25, 2)] for s in inside if s['demp']]})
    total[max(0, i - w + 1):i + w] = -np.inf
json.dump({'film': os.path.abspath(arg.film), 'lengde': round(length, 1), 'bredde': picture['width'], 'hoyde': picture['height'], 'forslag': best}, open(f'{arg.ut}/forslag.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)

# Arket: én rad per forslag, seks bilder fra start til slutt, i samme rekkefølge som i forslag.json.
rows = []
with tempfile.TemporaryDirectory() as t:
    for i, b in enumerate(best):
        for j in range(6):
            at = b['fra'] + (b['til'] - b['fra']) * (j + 0.5) / 6
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(at), '-i', arg.film, '-frames:v', '1', '-vf', 'scale=300:300:force_original_aspect_ratio=decrease,pad=300:300:(ow-iw)/2:(oh-ih)/2', f'{t}/{i * 6 + j:03d}.jpg'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '1', '-i', f'{t}/%03d.jpg', '-vf', f'tile=6x{len(best)}', '-frames:v', '1', '-update', '1', f'{arg.ut}/ark.jpg'], check=True)
print(f"{clock(length)}, {picture['width']}x{picture['height']}, {len(said)} setninger, {sum(s['demp'] for s in said)} dempes, {len(best)} forslag i {arg.ut}")
