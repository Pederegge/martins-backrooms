// Lydene til monsteret. De kommer fra der det står, og dempes bak vegger.
const own = (name) => `./lyd/${name}.mp3`;
const FILES = { pust: '../verden/lyd/pust.mp3', hvisk: '../verden/lyd/hvisking.mp3' };
for (const name of ['hyl', 'hyl2', 'hyl3', 'tramp', 'plask', 'dunk', 'knurr', 'pustnær', 'hjerte', 'slag', 'sjokk', 'evne', 'klask', 'sving', 'uhyre', 'sveip', 'sag']) FILES[name] = own(name.replace('æ', 'ae'));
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
  // output er hovedlyden til rommet. pitch gjør stemmen lysere eller mørkere.
  constructor(context, bane, output, pitch = 1) {
    this.context = context;
    this.bane = bane;
    this.output = output;
    this.pitch = pitch;
    this.panner = new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.6, rolloffFactor: 1.3 });
    this.filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 18000 });
    this.breath = new GainNode(context, { gain: 0 });
    this.filter.connect(this.panner).connect(output);
    this.breath.connect(this.filter);
    this.loops = [];
    this.playing = new Set();
    this.loop('pust', this.breath);
    for (const name of Object.keys(FILES)) load(context, name).catch(() => {});
  }

  async loop(name, output) {
    const buffer = await load(this.context, name).catch(() => null);
    if (!buffer || this.stopped) return;
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: this.pitch, loop: true, loopStart: PAD, loopEnd: PAD + Math.round((buffer.duration - PAD * 2) * 10) / 10 });
    source.connect(output);
    source.start(0, PAD);
    this.loops.push(source);
  }

  async once(name, volume, output = this.filter, pitch = this.pitch) {
    const buffer = await load(this.context, name).catch(() => null);
    if (!buffer || this.stopped) return null;
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: pitch });
    const gain = new GainNode(this.context, { gain: volume });
    source.connect(gain).connect(output);
    source.start();
    return source;
  }

  // En lyd midt i hodet.
  flat(name, volume) { return this.once(name, volume, this.output, 1); }

  // Lyder som hører til jumpscaren. De stopper når den er over.
  async near(name) {
    const turn = (this.turn ??= {});
    const source = await this.once(name, 1, ['dunk', 'knurr'].includes(name) ? this.output : this.filter);
    if (!source) return;
    if (this.turn === turn) this.playing.add(source);
    else source.stop();
  }

  scream(name = 'hyl') {
    this.near('dunk');
    return this.near(name);
  }

  hush() {
    this.turn = null;
    for (const s of this.playing) s.stop();
    this.playing.clear();
  }

  update(at, ear, { present, chasing }) {
    const now = this.context.currentTime;
    this.panner.positionX.value = at.x;
    this.panner.positionY.value = at.y + 1.5;
    this.panner.positionZ.value = at.z;
    const walls = this.bane.wallsBetween(at.x, at.z, ear.x, ear.z, 3);
    this.filter.frequency.setTargetAtTime([18000, 1100, 550, 320][walls], now, 0.1);
    this.breath.gain.setTargetAtTime(present ? (chasing ? 1 : 0.6) : 0, now, 0.15);
  }

  stop() {
    this.stopped = true;
    this.hush();
    for (const s of this.loops) s.stop();
    this.panner.disconnect();
  }
}
