// Låtene i havet og på øya. De spiller fra begynnelse til slutt, og så er det stille en stund. Er en ål eller en vakt ute etter deg, tones den ut med en gang,
// og når den har gitt seg, tar musikken opp igjen ved nærmeste skille før der den slapp.
import { between } from './smaatt.js';

const bar = (n) => 0.05 + (n * 240) / 88; // låta til øya har 88 slag i minuttet
// file er fila, parts er stedene der delene begynner, og level er styrken. first er sekundene før den begynner, rest er hvilen mellom hver gang,
// safe er hvor lenge det må være trygt før den kommer tilbake, og calm er hvor spent det kan være uten at den gir seg.
export const SONGS = {
  havet: { file: 'hav-laat', parts: [0, 12.05, 24.05, 48.05], level: 1.1, first: [7, 11], rest: [35, 60], safe: 12, calm: 0.05 },
  oya: { file: 'oy-laat', parts: [0, bar(8), bar(16), bar(24), bar(28)], level: 1, first: [2, 4], rest: [20, 35], safe: 6, calm: 0.7 },
};
const RATE = 22050;     // halvparten av minnet, og låtene har ingenting over 10 kHz

// En hel låt fra lyd/.
export async function fetchSong(name) {
  const r = await fetch(new URL(`./lyd/${name}.mp3`, import.meta.url));
  if (!r.ok) throw new Error(`Fant ikke ${name}`);
  return new OfflineAudioContext(2, 1, RATE).decodeAudioData(await r.arrayBuffer());
}

export class SeaSong {
  constructor(context, output, song = SONGS.havet) {
    this.context = context;
    this.song = song;
    this.wait = between(...song.first);
    this.from = 0;
    this.gain = new GainNode(context, { gain: 0 });
    this.gain.connect(output);
    fetchSong(song.file).then((buffer) => { this.buffer = buffer; }).catch((error) => console.error(error));
  }

  get playing() { return Boolean(this.source); }

  // calm er sann når ingenting er ute etter deg og ingenting annet spiller.
  update(delta, calm) {
    if (!calm) {
      this.wait = Math.max(this.wait, this.song.safe);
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
      this.wait = between(...this.song.rest);
    };
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(this.song.level, now, this.from ? 0.9 : 0.05);
    source.start(now, this.from);
    this.source = source;
    this.began = now - this.from;
  }

  leave() {
    const { currentTime: now } = this.context;
    const reached = now - this.began;
    this.from = this.song.parts.findLast((at) => at <= reached) ?? 0;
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
