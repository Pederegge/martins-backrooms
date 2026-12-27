// Gjør lyden i et opptak om til en brummende apestemme, så den som snakker ikke kan kjennes igjen.
// Bare styrken i noen frekvensbånd tas med videre. Tonehøyden og klangen i stemmen kastes og byttes med en fast, lav tone,
// så det går ikke an å skru den tilbake slik man kan når en stemme bare er gjort dypere.
// To utgaver: «ape» beholder ordene, så navn, banneord og privat prat må klippes bort av en som hører gjennom.
// «grynt» beholder bare rytmen og styrken i tre brede bånd, så ordene blir borte også. Den er det trygge valget.
import { spawnSync } from 'node:child_process';

const RATE = 48000, LOW = 110, SHIFT = 0.8;
const KINDS = { ape: { bands: 18, high: 7500, q: 5, follow: 20 }, grynt: { bands: 3, high: 1100, q: 1.2, follow: 5 } };

function bandpass(freq, q) {
  const w = 2 * Math.PI * freq / RATE, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  const b0 = alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}

export function apeVoice(from, to, kind = 'ape') {
  const { bands, high, q, follow } = KINDS[kind];
  const read = spawnSync('ffmpeg', ['-v', 'error', '-i', from, '-vn', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (read.status !== 0) throw new Error(`stemme: ${read.stderr}`);
  const n = read.stdout.length >> 2, sound = new Float32Array(new Uint8Array(read.stdout).buffer, 0, n), out = new Float32Array(n);
  // Sagtann rundt 85 Hz som vagger litt etter klokka, ikke etter stemmen. Litt sus gir s og t.
  const saw = new Float32Array(n), hiss = new Float32Array(n);
  let phase = 0, seed = 7;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    phase = (phase + (85 + 9 * Math.sin(t * 5.3) + 6 * Math.sin(t * 1.9)) / RATE) % 1;
    seed = (seed * 1103515245 + 12345) % 2147483648;
    saw[i] = phase * 2 - 1; hiss[i] = seed / 1073741824 - 1;
  }
  const smooth = 1 - Math.exp(-2 * Math.PI * follow / RATE);
  for (let b = 0; b < bands; b++) {
    const freq = LOW * (high / LOW) ** (b / (bands - 1)), hear = [bandpass(freq, q), bandpass(freq, q)], say = [bandpass(freq * SHIFT, q), bandpass(freq * SHIFT, q)];
    const air = Math.min(1, Math.max(0, (freq - 1500) / 3000)), lift = 1 + freq / 1500;
    let e1 = 0, e2 = 0;
    for (let i = 0; i < n; i++) {
      e1 += smooth * (Math.abs(hear[1](hear[0](sound[i]))) - e1); e2 += smooth * (e1 - e2);
      out[i] += say[1](say[0](saw[i] * (1 - air) + hiss[i] * (0.15 + air) * 0.5)) * e2 * lift;
    }
  }
  let peak = 1e-9;
  for (const x of out) peak = Math.max(peak, Math.abs(x));
  if (peak > 1e-6) for (let i = 0; i < n; i++) out[i] *= 0.7 / peak;
  const write = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-ac', '2', '-c:a', 'pcm_s16le', to], { input: Buffer.from(out.buffer) });
  if (write.status !== 0) throw new Error(`stemme: ${write.stderr}`);
}
