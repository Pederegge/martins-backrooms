// Lyden av bandet på scenen i lobbyen, laget her og nå. Alt er stemt i samme toneart, så det låter bra uansett hva man treffer.
const TEMPO = 104;                                // slag i minuttet
export const STEP = 30 / TEMPO;                   // en halv takt av et slag, i sekunder
export const BARS = 16;                           // så mange takter varer sangen
const note = (n) => 440 * 2 ** ((n - 69) / 12);

// Akkordene i sangen: am, F, C og G. De går i ring, én takt hver. Den første tonen er bassen.
const CHORDS = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 52, 55, 60, 64], [43, 50, 55, 59, 62]];
export const KEYS = [60, 62, 64, 67, 69, 72, 74, 76];   // tangentene på pianoet
export const BANANAS = [72, 74, 76, 79, 81, 84];        // og bananene

const awake = (sound) => (sound?.context && sound.context.state !== 'closed' ? sound.context : null);

export function tone(sound, at, { type = 'sine', from, to = from, long, level, late = 0, way = sound?.context && sound.way(at, 6) }) {
  const context = awake(sound);
  if (!context) return;
  const now = context.currentTime + late;
  const [osc, gain] = [new OscillatorNode(context, { type, frequency: from }), new GainNode(context, { gain: 0 })];
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(to, now + long * 0.6);
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + long);
  osc.connect(gain).connect(way);
  osc.start(now);
  osc.stop(now + long + 0.02);
  osc.onended = () => gain.disconnect();
}

let hiss = null;
export function noise(sound, at, { type, pitch, long, level, late = 0, way = sound?.context && sound.way(at, 6) }) {
  const context = awake(sound);
  if (!context) return;
  if (hiss?.sampleRate !== context.sampleRate) {
    hiss = new AudioBuffer({ length: context.sampleRate, sampleRate: context.sampleRate });
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const now = context.currentTime + late;
  const [source, filter, gain] = [new AudioBufferSourceNode(context, { buffer: hiss, loop: true }), new BiquadFilterNode(context, { type, frequency: pitch, Q: 0.7 }), new GainNode(context, { gain: 0 })];
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + long);
  source.connect(filter).connect(gain).connect(way);
  source.start(now, Math.random() * 0.5);
  source.stop(now + long + 0.02);
  source.onended = () => gain.disconnect();
}

// En streng som klimpres på: støy som går i ring og blir rundere for hver gang.
const strings = new Map();
function pluck(context, n) {
  const kept = strings.get(n);
  if (kept?.sampleRate === context.sampleRate) return kept;
  const { sampleRate } = context;
  const round = Math.round(sampleRate / note(n));
  const buffer = new AudioBuffer({ length: Math.round(sampleRate * 1.6), sampleRate });
  const data = buffer.getChannelData(0);
  for (let i = 0; i < round; i++) data[i] = Math.random() * 2 - 1;
  for (let i = 1; i < round; i++) data[i] = (data[i] + data[i - 1]) / 2; // litt mykere anslag
  for (let i = round; i < data.length; i++) data[i] = 0.4985 * (data[i - round] + data[i - round + (i > round ? -1 : 0)]);
  strings.set(n, buffer);
  return buffer;
}

export function strum(sound, at, chord, force) {
  const context = awake(sound);
  if (!context) return;
  const way = sound.way(at, 6);
  const list = CHORDS[chord % CHORDS.length];
  list.forEach((n, i) => {
    const [source, gain] = [new AudioBufferSourceNode(context, { buffer: pluck(context, n) }), new GainNode(context, { gain: 0.42 * force })];
    source.connect(gain).connect(way);
    source.start(context.currentTime + i * 0.014);
    if (i === list.length - 1) source.onended = () => way.disconnect();
  });
}

export function drum(sound, at, kind, force, late = 0, way) {
  const t = (o) => tone(sound, at, { late, way, ...o });
  const n = (o) => noise(sound, at, { late, way, ...o });
  if (kind === 'stor') { t({ from: 130, to: 44, long: 0.42, level: 1.3 * force }); n({ type: 'lowpass', pitch: 900, long: 0.05, level: 0.4 * force }); }
  if (kind === 'skarp') { t({ type: 'triangle', from: 240, to: 160, long: 0.14, level: 0.5 * force }); n({ type: 'highpass', pitch: 1500, long: 0.2, level: 0.6 * force }); }
  if (kind === 'dyp') t({ from: 170, to: 80, long: 0.4, level: 1.1 * force });
  if (kind === 'lys') t({ from: 260, to: 130, long: 0.32, level: 1 * force });
  if (kind === 'fat') { n({ type: 'highpass', pitch: 5500, long: 1.1, level: 0.42 * force }); t({ type: 'square', from: 3300, to: 3100, long: 0.25, level: 0.03 * force }); }
  if (kind === 'hatt') n({ type: 'highpass', pitch: 8000, long: 0.09, level: 0.5 * force });
  if (kind === 'riste') n({ type: 'bandpass', pitch: 5200, long: 0.11, level: 1.1 * force });
  if (kind === 'bjelle') { t({ from: 2100, to: 2096, long: 1.2, level: 0.4 * force }); t({ from: 5650, to: 5640, long: 0.5, level: 0.13 * force }); }
}

export function key(sound, at, i, force) {
  const f = note(KEYS[i]);
  tone(sound, at, { type: 'triangle', from: f, long: 1.3, level: 0.55 * force });
  tone(sound, at, { from: f * 2, long: 0.7, level: 0.2 * force });
  tone(sound, at, { from: f * 4.02, long: 0.12, level: 0.1 * force });
}

export function banana(sound, at, i, force) {
  const f = note(BANANAS[i]);
  tone(sound, at, { from: f, long: 0.55, level: 0.6 * force });
  tone(sound, at, { from: f * 3.9, long: 0.1, level: 0.25 * force });
}

// Trommene og bassen man kan spille til. Den går av seg selv i BARS takter, eller til noen slår den av.
export class Beat {
  constructor() { this.from = null; }

  get on() { return this.from !== null; }
  get chord() { return this.on ? Math.floor(Math.max(0, this.step) / 8) % CHORDS.length : null; }

  start(sound, at) {
    const context = awake(sound);
    if (!context) return;
    this.stop();
    Object.assign(this, { sound, context, from: context.currentTime + 0.1, next: 0, step: 0, way: sound.way(at, 7) });
    this.gain = new GainNode(context, { gain: 0.55 });
    this.gain.connect(this.way);
    sound.listen(STEP * 8 * BARS, 0.12); // musikken i lobbyen gir plass
  }

  // Kalles i hvert bilde, og legger ut lydene litt i forveien så takten er jevn.
  update() {
    if (!this.on) return;
    const { context, sound, gain } = this;
    this.step = (context.currentTime - this.from) / STEP;
    while (this.next < BARS * 8 && this.next * STEP + this.from < context.currentTime + 0.25) {
      const [i, late] = [this.next % 8, this.next * STEP + this.from - context.currentTime];
      this.next++;
      if (late < 0) continue; // spillet hakket
      const bar = Math.floor((this.next - 1) / 8);
      const root = note(CHORDS[bar % CHORDS.length][0]);
      const hit = (kind, force) => drum(sound, null, kind, force, late, gain);
      if (i === 0 || i === 5) hit('stor', 0.7);
      if (i === 2 || i === 6) hit('skarp', 0.45);
      hit('hatt', i % 2 ? 0.3 : 0.18);
      if (bar % 4 === 3 && i === 7) hit('lys', 0.6);
      if ([0, 3, 5, 6].includes(i)) tone(sound, null, { type: 'triangle', from: root * (i === 6 ? 2 : 1), long: 0.3, level: 0.8, late, way: gain });
    }
    if (this.step > BARS * 8) this.stop();
  }

  stop() {
    if (!this.on) return;
    this.from = null;
    const { context, gain, way, sound } = this;
    if (context.state === 'closed') return;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
    sound.listen(0.1, 0.3);
    setTimeout(() => { gain.disconnect(); way.disconnect(); }, 600);
  }
}
