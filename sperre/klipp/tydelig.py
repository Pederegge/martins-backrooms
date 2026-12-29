"""Gjør talen i et opptak lettere å høre: skiller stemmen fra spillyden, jevner den ut og demper spillet mens noen snakker.
  python3 sperre/klipp/tydelig.py opptak.mp4 ut.mp4
Bare for å høre tilbakemeldinger. Den ekte stemmen er med, så resultatet skal aldri publiseres, ligge i prosjektmappa eller på GitHub.
Trenger det samme som stemme.py. Stemmen spilles ikke raskere eller lysere, og bildet kopieres uendret."""
import os, subprocess, sys, tempfile
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'stemme.py')).read().rsplit('main(*', 1)[0])

DUCK, REST = 0.16, 0.6        # spillyden mens noen snakker (-16 dB) og ellers (-4 dB)
PART, OVER = 60, 1            # sekunder per bit, og overlapp
SPEECH = 0.006                # svakere enn dette regnes ikke som tale
EQ = 'highpass=f=110,equalizer=f=300:t=q:w=1:g=-2,equalizer=f=3000:t=q:w=0.9:g=4,lowpass=f=11000'


def split(clip, folder):
    """Stemmen i korte biter, så et langt opptak får plass i minnet."""
    length = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip], capture_output=True, text=True).stdout)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clip, '-vn', '-ar', '44100', '-ac', '2', f'{folder}/alt.wav'], check=True)
    whole, rate = sf.read(f'{folder}/alt.wav', dtype='float32', always_2d=True)
    talk = np.zeros(len(whole)); weight = np.zeros(len(whole)); step = PART * rate; over = OVER * rate
    for at in range(0, len(whole), step):
        a, b = max(0, at - over), min(len(whole), at + step + over)
        if b - a < rate: continue
        sf.write(f'{folder}/bit.wav', whole[a:b], rate)
        v = voice(f'{folder}/bit.wav')[0][:b - a]
        w = np.minimum(1, np.minimum(np.arange(1, len(v) + 1), np.arange(len(v), 0, -1)) / (2 * over))
        talk[a:a + len(v)] += v * w; weight[a:a + len(v)] += w
        print(f'{min(at + step, len(whole)) / rate:.0f} av {length:.0f} s', flush=True)
    return whole, talk / np.maximum(weight, 1e-6), rate


def smooth(x, up, down, rate):
    """Rask opp, sakte ned, målt hvert hundredels sekund."""
    a, b = np.exp(-.01 / up), np.exp(-.01 / down); y = np.empty_like(x); last = 0.
    for i, v in enumerate(x): last = v + (last - v) * (a if v > last else b); y[i] = last
    return y


def clear(clip, out):
    with tempfile.TemporaryDirectory() as t:
        whole, talk, rate = split(clip, t)
        hop = rate // 100; n = len(talk) // hop
        level = np.sqrt((talk[:n * hop].reshape(n, hop) ** 2).mean(1)); level = np.convolve(level, np.ones(5) / 5, 'same')
        on = np.convolve((level > SPEECH).astype(float), np.ones(25), 'same') > 4            # litt før og etter hvert ord
        hold = smooth(on.astype(float), .03, .35, rate)
        gain = np.where(level > SPEECH, np.clip(.12 / np.maximum(smooth(level, .05, .6, rate), 1e-4), .5, 10), 0)
        for i in range(1, n):                                                                   # mellom ordene holdes forrige styrke
            if gain[i] == 0: gain[i] = gain[i - 1]
        gain = np.convolve(gain, np.ones(20) / 20, 'same')
        at = np.arange(len(talk)) / hop
        loud = talk * np.interp(at, np.arange(n), gain) * np.interp(at, np.arange(n), hold)
        sf.write(f'{t}/s.wav', loud, rate)
        game = (whole - talk[:, None]) * np.interp(at, np.arange(n), REST + (DUCK - REST) * hold)[:, None]
        sf.write(f'{t}/g.wav', game, rate)
        said = np.interp(at, np.arange(n), (level > SPEECH).astype(float)) > .5
        rms = lambda x: 20 * np.log10(np.sqrt((x[said] ** 2).mean()) + 1e-9)
        if said.any(): print(f'Stemmen mot spillet mens noen snakker: {rms(talk) - rms((whole - talk[:, None]).mean(1)):.0f} dB før, {rms(loud) - rms(game.mean(1)):.0f} dB etter')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clip, '-i', f'{t}/s.wav', '-i', f'{t}/g.wav', '-filter_complex',
            f'[1:a]{EQ},acompressor=threshold=0.1:ratio=3:attack=5:release=120:makeup=1.6,pan=stereo|c0=c0|c1=c0[s];[s][2:a]amix=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000[a]',
            '-map', '0:v?', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out], check=True)


if __name__ == '__main__': clear(*sys.argv[1:3])
