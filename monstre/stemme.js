// Lydene til monsteret. De kommer fra der det står, og dempes bak vegger.
const FILES = { pust: '../verden/lyd/pust.mp3', jakt: '../verden/lyd/musikk-jakt.mp3', hyl: './lyd/hyl.mp3', tramp: './lyd/tramp.mp3', plask: './lyd/plask.mp3' };
const PAD = 0.2; // sløyfene har litt ekstra lyd i hver ende, se verden/lyd.js

const buffers = new Map();
function load(context, name) {
  if (!buffers.has(name)) {
    const sound = fetch(new URL(FILES[name], import.meta.url)).then((r) => {
      if (!r.ok) throw new Error(`Fant ikke lyden ${name}`);
      return r.arrayBuffer();
    }).then((data) => context.decodeAudioData(data));
    buffers.set(name, sound);
    sound.catch((error) => { buffers.delete(name); console.error(error); });
  }
  return buffers.get(name);
}

export class Voice {
  // output er hovedlyden til rommet. Den blir stille når nødstoppen trykkes, og da blir dette det også.
  constructor(context, bane, output) {
    this.context = context;
    this.bane = bane;
    this.panner = new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.6, rolloffFactor: 1.3 });
    this.filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 18000 });
    this.breath = new GainNode(context, { gain: 0 });
    this.music = new GainNode(context, { gain: 0 });
    this.filter.connect(this.panner).connect(output);
    this.breath.connect(this.filter);
    this.music.connect(output);
    this.loops = [];
    this.loop('pust', this.breath);
    this.loop('jakt', this.music);
    load(context, 'hyl').catch(() => {});
    load(context, 'tramp').catch(() => {});
    load(context, 'plask').catch(() => {});
  }

  async loop(name, output) {
    const buffer = await load(this.context, name).catch(() => null);
    if (!buffer || this.stopped) return;
    const source = new AudioBufferSourceNode(this.context, { buffer, loop: true, loopStart: PAD, loopEnd: PAD + Math.round((buffer.duration - PAD * 2) * 10) / 10 });
    source.connect(output);
    source.start(0, PAD);
    this.loops.push(source);
  }

  async once(name, volume) {
    const buffer = await load(this.context, name).catch(() => null);
    if (!buffer || this.stopped) return null;
    const source = new AudioBufferSourceNode(this.context, { buffer });
    const gain = new GainNode(this.context, { gain: volume });
    source.connect(gain).connect(this.filter);
    source.start();
    return source;
  }

  async scream() {
    const turn = (this.turn = {});
    const source = await this.once('hyl', 0.9);
    if (this.turn === turn) this.screaming = source;
    else source?.stop();
  }

  hush() {
    this.turn = null;
    this.screaming?.stop();
    this.screaming = null;
  }

  update(at, ear, { present, chasing }) {
    const now = this.context.currentTime;
    this.panner.positionX.value = at.x;
    this.panner.positionY.value = at.y + 1.5;
    this.panner.positionZ.value = at.z;
    const walls = this.bane.wallsBetween(at.x, at.z, ear.x, ear.z, 3);
    this.filter.frequency.setTargetAtTime([18000, 1100, 550, 320][walls], now, 0.1);
    this.breath.gain.setTargetAtTime(present ? (chasing ? 1 : 0.6) : 0, now, 0.15);
    this.music.gain.setTargetAtTime(present && chasing ? 0.4 : 0, now, chasing ? 0.4 : 1.2);
  }

  stop() {
    this.stopped = true;
    this.hush();
    for (const s of this.loops) s.stop();
    this.panner.disconnect();
    this.music.disconnect();
  }
}
