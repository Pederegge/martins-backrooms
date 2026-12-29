// De hele låtene, én linje for hver bane. De spiller fra begynnelse til slutt, og så er det stille en stund. Jager en ål deg, eller har en vakt slått alarm, tones den ut med en gang,
// og når den har gitt seg, tar musikken opp igjen ved nærmeste skille før der den slapp.
import { between } from './smaatt.js';

const bars = (tempo, ...at) => [0, ...at.map((n) => 0.05 + (n * 240) / tempo)]; // delene, i takter
// file er fila, parts er stedene der delene begynner, og level er styrken. first er sekundene før den begynner, rest er hvilen mellom hver gang,
// alone er sann når hjertet i puls.js skal tie også i hvilen, til noe jager deg. safe er hvor lenge det må være trygt før den kommer tilbake, og calm er hvor spent det kan være uten at den gir seg.
export const SONGS = {
  havet: { file: 'hav-laat', parts: [0, 12.05, 24.05, 48.05], level: 1.1, first: [1, 2], rest: [3, 6], safe: 6, calm: 0.3, alone: true },
  oya: { file: 'oy-snik', parts: bars(82, 8, 16, 24, 28), level: 1.1, first: [1, 2], rest: [3, 6], safe: 4, calm: 0.97, alone: true },
  romskip: { file: 'romskip-laat', parts: bars(86, 8, 16, 24), level: 1, first: [5, 8], rest: [20, 35], safe: 8, calm: 0.5 },
  overlev: { file: 'bygg-laat', parts: bars(98, 6, 14, 24, 32), level: 1, first: [2, 4], rest: [30, 50], safe: 6, calm: 0.7 },
  krone: { file: 'traer-laat', parts: bars(88, 4, 12, 20, 28), level: 1, first: [2, 4], rest: [40, 60], safe: 5, calm: 0.4 }, // også i jungelen om natten
  sandbox: { file: 'lek-laat', parts: bars(124, 8, 16, 24, 36), level: 1, first: [2, 4], rest: [30, 50], safe: 6, calm: 0.4 },
  maane: { file: 'maane-laat', parts: bars(80, 4, 12, 20, 28), level: 1, first: [2, 4], rest: [40, 60], safe: 5, calm: 0.7 },
  ruinbyen: { file: 'ruinby-laat', parts: bars(54, 4, 8, 12, 16, 20), level: 1.1, first: [1, 2], rest: [3, 6], safe: 5, calm: 0.6, alone: true },
  stormen: { file: 'storm-laat', parts: bars(120, 8, 16, 24, 30, 38), level: 1.1, first: [0.5, 1], rest: [2, 4], safe: 4, calm: 0.7, asked: true }, // se mood i storm.js
  // I jungelen må stedet be om låta si, se mood i villdag.js. Imellom spiller jungelen sitt eget tema.
  skogen: { file: 'skog-laat', parts: bars(84, 8, 16, 24), level: 1, first: [30, 45], rest: [90, 140], safe: 5, calm: 0.4, asked: true },
  lagunen: { file: 'lagune-laat', parts: bars(76, 4, 12, 20, 28), level: 1, first: [2, 4], rest: [60, 90], safe: 5, calm: 0.4, asked: true },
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
    this.gain = new GainNode(context, { gain: 0 });
    this.gain.connect(output);
    this.pick(song);
  }

  // Bytter låt. Bare én ligger i minnet om gangen.
  pick(song) {
    if (song === this.song) return;
    if (this.source) this.leave();
    this.song = song;
    this.wait = between(...song.first);
    this.from = 0;
    this.buffer = null;
    fetchSong(song.file).then((buffer) => { if (this.song === song) this.buffer = buffer; }).catch((error) => console.error(error));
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
