// Låta i havet. Den spiller fra begynnelse til slutt, og så er det stille en stund. Er en ål ute etter deg, tones den ut med en gang,
// og når den har gitt seg, tar musikken opp igjen ved nærmeste skille før der den slapp.
import { between } from './smaatt.js';

const FIRST = [7, 11];  // sekunder i vannet før den begynner
const REST = [35, 60];  // stille mellom hver gang
const SAFE = 12;        // så lenge må det være trygt før den kommer tilbake
const PARTS = [0, 12.05, 24.05, 48.05]; // her begynner delene i låta, i sekunder
const LEVEL = 1.1;
const RATE = 22050;     // halvparten av minnet, og låta har ingenting over 10 kHz

export class SeaSong {
  constructor(context, output) {
    this.context = context;
    this.wait = between(...FIRST);
    this.from = 0;
    this.gain = new GainNode(context, { gain: 0 });
    this.gain.connect(output);
    fetch(new URL('./lyd/hav-laat.mp3', import.meta.url)).then((r) => {
      if (!r.ok) throw new Error('Fant ikke låta i havet');
      return r.arrayBuffer();
    }).then((data) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(data)).then((buffer) => { this.buffer = buffer; }).catch((error) => console.error(error));
  }

  get playing() { return Boolean(this.source); }

  // calm er sann når ingenting er ute etter deg og ingenting annet spiller.
  update(delta, calm) {
    if (!calm) {
      this.wait = Math.max(this.wait, SAFE);
      if (this.source) this.leave();
      return;
    }
    if (this.source || !this.buffer || (this.wait -= delta) > 0) return;
    const { currentTime: now } = this.context;
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffer });
    source.connect(this.gain);
    source.onended = () => {
      if (this.source !== source) return; // den ble tonet ut
      this.source = null;
      this.from = 0;
      this.wait = between(...REST);
    };
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(LEVEL, now, this.from ? 0.9 : 0.05);
    source.start(now, this.from);
    this.source = source;
    this.began = now - this.from;
  }

  leave() {
    const { currentTime: now } = this.context;
    const reached = now - this.began;
    this.from = PARTS.findLast((at) => at <= reached) ?? 0;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(0, now, 0.45);
    this.source.stop(now + 2.5);
    this.source = null;
  }

  stop() {
    this.source?.stop();
    this.source = null;
    this.gain.disconnect();
  }
}
