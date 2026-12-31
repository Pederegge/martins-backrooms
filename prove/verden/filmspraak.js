// Lyden og kameraet i filmene. Reglene er de samme overalt:
// - Kameraet står, eller glir rett fram. Det dreier og rister aldri, og bildet byttes bare i svart.
// - Først vidt, med en liten ape mot noe stort, og så nært. Ett lys man kan se, og mørkt rundt.
// - Rommet er helt stille rett før det store, mens musikken går videre, og bilde og lyd slutter i samme øyeblikk.
// - Kryssklipp mellom vennene blir kortere for hver gang. Minst ett bilde har ingen tekst.
// Alle tonene er i a moll, som musikken når UFO-en kommer. De ligger så høyt at de høres i høyttalerne på brillene.
import { load } from './lyd.js';

const ROOT = 55;                      // a, i svingninger i sekundet
const STEPS = 5;                      // stemmene i den stigende tonen, en oktav fra hverandre
const CLIMB = [0.03, 0.16];           // så mange oktaver i sekundet stiger den, fra svakest til sterkest
const LIVES = 0.5;                    // sekunder: får den ikke beskjed på så lenge, for eksempel i pausen, blir den stille
const LEVEL = { drone: 0.16, rise: 0.2, brass: 0.5 };
// Overtonene i gongen og hvor sterke de er. De går ikke opp i hverandre, og derfor klinger den som metall.
const GONG = [[1, 1], [1.48, 0.7], [2, 1], [2.51, 0.75], [2.76, 0.6], [3.42, 0.65], [4.07, 0.55], [5.13, 0.45], [6.31, 0.35], [7.74, 0.25]];
const mix = (a, b, k) => a + (b - a) * k;

// Glir rett fram mot det du ser på, så sakte at det bare merkes som at det kommer nærmere. speed er meter i sekundet.
export const GLIDE = 0.05;
export function glide(film, way, delta, speed = GLIDE) {
  film.game.body.position.addScaledVector(way, speed * delta);
  film.settle();
}

export class FilmSound {
  constructor(sound) {
    this.sound = sound;
    this.muted = false;
    if (!sound?.context) return;
    const c = this.context = sound.context;
    this.out = new GainNode(c, { gain: 1 });
    this.out.connect(sound.talk); // utenom det som blir stille
    // Ekkoet lager det store rommet rundt messingen og det som er langt borte.
    this.space = new GainNode(c, { gain: 1 });
    const back = new GainNode(c, { gain: 0.55 });
    const damp = new BiquadFilterNode(c, { type: 'lowpass', frequency: 1300 });
    const late = new DelayNode(c, { delayTime: 0.31, maxDelayTime: 1 });
    this.space.connect(late).connect(damp).connect(back).connect(late);
    damp.connect(new GainNode(c, { gain: 0.6 })).connect(this.out);
    this.voices = [];
    this.high = 0;
    this.beatAt = 0;
    this.beats = 0;
    for (const name of ['hjerte']) load(c, name).catch(() => {});
  }

  // Alt annet blir borte så lenge den er på: musikken, rommet og havet. Bare filmens egne lyder og Mango er igjen.
  // Med 'music' er det bare musikken som er borte, så vinden høres. Med 'room' er det omvendt: vinden er borte, og musikken går videre.
  mute(on, quick = 0.015) {
    if (!this.context || (!on && !this.muted)) return;
    const was = this.muted;
    this.muted = on;
    const now = this.context.currentTime;
    for (const [{ gain }, off] of [[this.sound.aside, on && on !== 'room'], [this.sound.beside, on && on !== 'music']]) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(off ? 0 : 1, now, off ? quick : was ? 0.4 : 0.05);
    }
    this.checked = now;
  }

  // Rommet og vinden er borte i noen sekunder, rett før noe stort. Musikken går videre, for ellers høres det ut som en feil.
  still(seconds, what = 'room') { this.mute(what); this.until = this.context ? this.context.currentTime + seconds : 0; }

  // Kalles i hvert bilde. drone er bunnen, rise er tonen som alltid stiger, og pulse er slag i sekundet. De to første går fra 0 til 1.
  update(delta, { drone = 0, rise = 0, pulse = 0 } = {}) {
    if (!this.context) return;
    const now = this.context.currentTime;
    if (this.until && now > this.until) { this.until = 0; this.mute(false); }
    if (this.muted && now > this.checked + 0.4) this.mute(this.muted, 0.1); // Mango slår dem på igjen når han er ferdig
    if (drone + rise > 0 && !this.voices.length) this.build();
    if (!this.voices.length) return;
    this.high = (this.high + delta * mix(...CLIMB, rise)) % 1;
    for (const [i, v] of this.voices.entries()) {
      const at = (i + this.high) / STEPS;
      v.osc.frequency.setTargetAtTime(2 * ROOT * 2 ** (i + this.high), now, 0.02);
      // Når den øverste begynner forfra nederst, er den helt stille.
      v.gain.gain.setTargetAtTime(Math.sin(Math.PI * at) ** 2 / (1 + 0.5 * i), now, 0.03);
    }
    this.keep(this.low.gain, LEVEL.drone * drone, now);
    this.keep(this.top.gain, LEVEL.rise * rise, now);
    this.tone.frequency.setTargetAtTime(420 + 900 * drone + 1500 * rise, now, 0.2);
    if (!pulse) { if (this.pulsed) { this.pulsed = false; this.pump.gain.setTargetAtTime(1, now, 0.1); } return; }
    this.pulsed = true;
    this.beatAt -= delta * pulse;
    if (this.beatAt > 0) return;
    this.beatAt = 1;
    this.pump.gain.cancelScheduledValues(now);
    this.pump.gain.setTargetAtTime(1.25, now, 0.012);
    this.pump.gain.setTargetAtTime(0.3, now + 0.06, 0.32 / pulse);
  }

  // Akkorden i bunnen: seks toner, i halvtoner over den dypeste a-en. Den glir over i den nye.
  harmony(steps, slow = 0.12) {
    if (!this.context) return;
    if (!this.voices.length) this.build();
    for (const [i, step] of steps.entries()) this.fixed[i]?.frequency.setTargetAtTime(ROOT * 2 ** (step / 12), this.context.currentTime, slow);
  }

  keep(param, level, now) {
    param.cancelScheduledValues(now);
    param.setTargetAtTime(level, now, 0.08);
    param.setTargetAtTime(0, now + LIVES, 0.12);
  }

  build() {
    const c = this.context;
    this.pump = new GainNode(c, { gain: 1 });
    this.tone = new BiquadFilterNode(c, { type: 'lowpass', frequency: 420, Q: 0.6 });
    this.low = new GainNode(c, { gain: 0 });
    this.top = new GainNode(c, { gain: 0 });
    this.low.connect(this.tone);
    this.top.connect(this.tone);
    this.tone.connect(this.pump).connect(this.out);
    this.pump.connect(new GainNode(c, { gain: 0.35 })).connect(this.space);
    this.fixed = [];
    for (const [step, level, off] of [[1, 0.5, -4], [1, 0.5, 5], [2, 0.5, 3], [3, 0.32, -3], [4, 0.3, 4], [6, 0.14, -6]]) this.fixed.push(this.string(ROOT * step, level, off, this.low).osc);
    for (let i = 0; i < STEPS; i++) this.voices.push(this.string(2 * ROOT * 2 ** i, 0, 0, this.top, 'triangle'));
  }

  string(frequency, level, detune, to, type = 'sawtooth') {
    const osc = new OscillatorNode(this.context, { type, frequency, detune });
    const gain = new GainNode(this.context, { gain: level });
    osc.connect(gain).connect(to);
    osc.start();
    return { osc, gain };
  }

  // Ett stort støt i messingen, når det store kommer. Bruk det én gang i en film.
  brass(much = 1) {
    if (!this.context) return;
    const c = this.context;
    const now = c.currentTime;
    const tone = new BiquadFilterNode(c, { type: 'lowpass', frequency: 180, Q: 0.8 });
    const level = new GainNode(c, { gain: 0 });
    tone.connect(level).connect(this.out);
    level.connect(new GainNode(c, { gain: 0.5 })).connect(this.space);
    tone.frequency.setTargetAtTime(2600, now, 0.09);
    tone.frequency.setTargetAtTime(260, now + 0.7, 0.6);
    level.gain.setTargetAtTime(LEVEL.brass * much, now, 0.03);
    level.gain.setTargetAtTime(0, now + 0.9, 0.55);
    for (const [step, loud] of [[1, 0.5], [2, 0.5], [3, 0.35], [4, 0.3], [4.76, 0.2]]) for (const off of [-7, 6]) {
      const { osc } = this.string(ROOT * step, loud * 0.5, off, tone);
      osc.stop(now + 4.5);
      if (step === 1 && off < 0) osc.onended = () => level.disconnect();
    }
  }

  // En svær gong. Lyden vokser litt etter slaget, som i en ekte. far er den samme tonen langt borte, uten selve slaget. Svarer med noe som kan stoppes.
  gong(much = 1, { far = false } = {}) {
    if (!this.context) return { stop() {} };
    const c = this.context;
    const now = c.currentTime + 0.01;
    const level = new GainNode(c, { gain: much });
    level.connect(this.out);
    level.connect(new GainNode(c, { gain: far ? 0.9 : 0.3 })).connect(this.space);
    const oscs = [];
    for (const [i, [ratio, loud]] of GONG.entries()) for (const off of [-1, 1]) {
      const high = i / GONG.length;
      if (far && high > 0.6) continue;
      const osc = new OscillatorNode(c, { frequency: 2 * ROOT * ratio + off * (0.35 + 0.5 * high) });
      const gain = new GainNode(c, { gain: 0 });
      const rise = far ? 0.5 : 0.006 + 0.11 * high;
      gain.gain.setTargetAtTime(0.075 * loud, now, rise);
      gain.gain.setTargetAtTime(0, now + (far ? 1.6 : 0.25 + 0.3 * high), (far ? 1.1 : 2.4) - 1.3 * high * (far ? 0.5 : 1));
      osc.connect(gain).connect(level);
      osc.start(now);
      osc.stop(now + 9);
      oscs.push(osc);
    }
    if (!far) this.thud(level, now);
    oscs[0].onended = () => level.disconnect();
    return { stop: () => { const at = c.currentTime; level.gain.setTargetAtTime(0, at, 0.05); for (const osc of oscs) osc.stop(at + 0.5); } };
  }

  // Klubba mot metallet.
  thud(to, now) {
    const c = this.context;
    const buffer = new AudioBuffer({ length: c.sampleRate / 4, sampleRate: c.sampleRate });
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.035));
    const source = new AudioBufferSourceNode(c, { buffer });
    source.connect(new BiquadFilterNode(c, { type: 'lowpass', frequency: 900 })).connect(new GainNode(c, { gain: 0.5 })).connect(to);
    source.start(now);
  }

  // Et slag som høres også når alt annet er stille.
  beat(level = 1) { this.play('hjerte', this.out, level); }

  // En lyd langt borte, som et minne: dump og med ekko.
  far(name, level = 1) {
    if (!this.context) return;
    const dull = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 1500 });
    const quiet = new GainNode(this.context, { gain: 0.5 });
    dull.connect(quiet).connect(this.out);
    dull.connect(this.space);
    this.play(name, dull, level);
  }

  play(name, to, level) {
    if (!this.context) return;
    load(this.context, name).then((buffer) => {
      if (this.gone) return;
      const gain = new GainNode(this.context, { gain: level });
      const source = new AudioBufferSourceNode(this.context, { buffer });
      source.connect(gain).connect(to);
      source.start();
    }).catch(() => {});
  }

  // Noen få toner på en myk klokke. list er [halvtoner over a, når, styrke].
  bells(list, level = 1) {
    if (!this.context) return;
    for (const [step, when, loud = 1] of list) for (const [over, part] of [[1, 1], [2, 0.35], [3.01, 0.12]]) {
      const at = this.context.currentTime + 0.02 + when;
      const osc = new OscillatorNode(this.context, { frequency: 8 * ROOT * 2 ** (step / 12) * over });
      const gain = new GainNode(this.context, { gain: 0 });
      gain.gain.setTargetAtTime(0.11 * level * loud * part, at, 0.025);
      gain.gain.setTargetAtTime(0, at + 0.16, 0.7 / over);
      osc.connect(gain).connect(this.out);
      gain.connect(this.space);
      osc.start(at);
      osc.stop(at + 4);
    }
  }

  // Klippes helt av, i samme øyeblikk som bildet blir svart.
  cut() {
    if (!this.context || this.gone) return;
    const now = this.context.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(0, now, 0.01);
  }

  dispose() {
    if (!this.context || this.gone) return;
    this.cut();
    this.gone = true;
    this.mute(false);
    const end = this.context.currentTime + 0.2;
    for (const osc of [...(this.fixed ?? []), ...this.voices.map((v) => v.osc)]) osc.stop(end);
    setTimeout(() => this.out.disconnect(), 400);
  }
}
