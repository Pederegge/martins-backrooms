// Plankebyen, låta til Build to survive. Den følger runden: rolig mens du bygger, med trommer når bølgen kommer, og en halvtone opp i den siste.
// Hver del går i ring. Når runden skifter, spilles et kort trommeløp på neste slag, og så tar neste del over. Når du vinner eller taper, får låta en slutt,
// og så kommer den rolige delen tilbake. Delene ligger etter hverandre i én fil.
import { fetchSong } from './havlaat.js';

const BEAT = 60 / 112;
const PARTS = { // [fra, til] i sekunder
  bygge: [0.12, 34.4057], kamp: [34.7957, 69.0814], siste: [69.4714, 103.7571],
  kall: [104.0271, 105.9557], seier: [106.1057, 111.9986], tap: [112.1486, 118.0414],
};
const LEVEL = 1;
const CALL = 2 * BEAT;                             // så lenge varer trommeløpet
const [SWAP, OUT] = [0.012, 0.25];                 // hvor fort en del tar over for en annen, og hvor fort den tones ut
const ENDS = { seier: 5 * BEAT, tap: 6 * BEAT };  // sluttene, og når den rolige delen kommer tilbake under klangen

export class BuildSong {
  constructor(context, output) {
    Object.assign(this, { context, output, part: null, voices: new Set() });
    fetchSong('bygg-runde').then((buffer) => { this.buffer = buffer; }).catch((error) => { this.failed = true; console.error(error); });
  }

  get playing() { return this.voices.size > 0; }

  // stage er en av delene i PARTS, eller null når låta skal tie.
  update(stage) {
    if (!this.buffer || this.stopped) return;
    if (!stage) { if (this.part) this.leave(this.context.currentTime, OUT); return; }
    const { currentTime: now } = this.context;
    if (this.part === null) { this.play(stage, now + 0.05); return; }
    if (ENDS[this.part] && now >= this.until) { this.play('bygge', now + 0.05); this.told = stage; return; } // slutten er spilt
    if (stage === this.part || stage === this.told || now < this.began) return; // et skifte er alt på vei
    if (stage === 'bygge' && ENDS[this.part]) return; // la slutten klinge ut
    this.told = null;
    const beat = now + 0.03 + BEAT - ((now + 0.03 - this.began) % BEAT);
    if (ENDS[stage] || stage === 'bygge') { this.play(stage, beat); return; }
    this.sound('kall', beat);
    this.play(stage, beat + CALL);
  }

  play(part, when) {
    this.leave(when, part === 'bygge' ? OUT : SWAP);
    this.main = this.sound(part, when, !ENDS[part]);
    Object.assign(this, { part, began: when, until: when + (ENDS[part] ?? 0) });
  }

  sound(part, when, loop = false) {
    const [from, to] = PARTS[part];
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer, loop, loopStart: from, loopEnd: to });
    const gain = new GainNode(this.context, { gain: LEVEL });
    source.connect(gain).connect(this.output);
    const voice = { source, gain };
    source.onended = () => { gain.disconnect(); this.voices.delete(voice); };
    if (loop) source.start(when, from); else source.start(when, from, to - from);
    this.voices.add(voice);
    return voice;
  }

  leave(when, seconds) {
    if (!this.main) return;
    if (!ENDS[this.part]) { // en slutt klinger ut av seg selv
      this.main.gain.gain.setTargetAtTime(0, when, seconds);
      this.main.source.stop(when + seconds * 8);
    }
    Object.assign(this, { main: null, part: null, told: null });
  }

  stop() {
    this.stopped = true;
    for (const { source } of this.voices) source.stop();
  }
}
