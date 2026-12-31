// Låta til hinderløypa. Den begynner når du slår på gongen, og går i ring så lenge du løper. Er alle ringene tatt, kommer oppløpet,
// og sluttslaget faller når du er i mål. Gir du deg, tones den ut.
import { fetchSong } from './havlaat.js';

const BEAT = 60 / 138;
const at = (beat) => beat * BEAT;                  // sekunder inn i låta
const LAP = [at(16), at(112)];                     // melodien, som går i ring. Før den er det bare kokosnøtter
const PUSH = [at(112), at(128)];                   // oppløpet
const END = at(128);
const LEVEL = 0.8;
const [SWAP, OUT] = [0.012, 0.15];                 // hvor fort ett sted i låta tar over for et annet, og hvor fort den tones ut

export class RaceSong {
  constructor(context, output) {
    Object.assign(this, { context, output, time: 0, part: null });
    fetchSong('loype-laat').then((buffer) => { this.buffer = buffer; }).catch((error) => console.error(error));
  }

  // Sann så lenge låta høres, også mens slutten klinger.
  get playing() { return Boolean(this.voice); }

  // run er { time, last } mens du løper, { won: true } når du er i mål, og ellers null.
  update(run) {
    const again = run?.time < this.time; // du slo på gongen på nytt
    this.time = run?.time ?? 0;
    if (!this.buffer) return;
    if (run && !run.won) {
      if (!this.voice || again || this.part === 'slutt') this.play('runde', 0, LAP);
      else if (run.last && this.part === 'runde') this.play('mot', PUSH[0], PUSH, this.nextBeat());
    } else if (this.voice && this.part !== 'slutt') {
      if (run?.won) this.play('slutt', END); else this.leave(OUT);
    }
  }

  // Neste slag i takten, så oppløpet begynner på det.
  nextBeat() {
    const { currentTime: now } = this.context;
    return now + BEAT - ((now - this.began) % BEAT);
  }

  play(part, from, loop = null, when = this.context.currentTime) {
    this.leave(SWAP, when);
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer, ...(loop && { loop: true, loopStart: loop[0], loopEnd: loop[1] }) });
    const gain = new GainNode(this.context, { gain: LEVEL });
    source.connect(gain).connect(this.output);
    const voice = { source, gain };
    source.onended = () => { gain.disconnect(); if (this.voice === voice) this.voice = null; };
    source.start(when, from);
    Object.assign(this, { voice, part, began: when });
  }

  leave(seconds, when = this.context.currentTime) {
    if (!this.voice) return;
    const { source, gain } = this.voice;
    gain.gain.setTargetAtTime(0, when, seconds);
    source.stop(when + seconds * 8);
    this.voice = null;
  }

  stop() { this.leave(SWAP); }
}
