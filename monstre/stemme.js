// Lydene til monsteret. De kommer fra der det står, og dempes bak vegger.
const own = (name) => `./lyd/${name}.mp3`;
const FILES = { pust: '../verden/lyd/pust.mp3', hvisk: '../verden/lyd/hvisking.mp3' };
for (const name of ['hyl', 'hyl2', 'hyl3', 'tramp', 'plask', 'dunk', 'knurr', 'pustnær', 'hjerte', 'slag', 'sjokk', 'evne', 'klask', 'sving', 'uhyre', 'sveip', 'sag', 'skrik', 'skrik2', 'skrik3', 'sug', 'knas', 'negler', 'mumle', 'skudd', 'fnis', 'boing', 'spilledåse', 'dyp', 'smell', 'jakt1', 'jakt2', 'glefs', 'spytt', 'brus', 'plasma', 'plasmastor', 'plasmatreff', 'plasmasmell', 'lad', 'damp', 'klikk', 'nedslag', 'parade', 'lystreff', 'avvæpnet', 'nådestøt', 'bossfall', 'motorsag', 'sagtomgang', 'esving', 'etreff', 'eparade', 'etenn', 'espinn', 'elyn', 'sverdlad', 'sverdkling']) FILES[name] = own(name.replace('æ', 'ae').replace('å', 'aa').replace('ø', 'oe'));
const TAKES = { slag: 4, dunk: 3, sjokk: 3, esving: 4, etreff: 4, eparade: 2 }; // de som høres ofte, finnes i flere utgaver
for (const [name, count] of Object.entries(TAKES)) for (let i = 2; i <= count; i++) FILES[`${name}-${i}`] = own(`${name}-${i}`);
const last = {};
function take(name) {
  if (!TAKES[name]) return name;
  let i = 1 + Math.floor(Math.random() * (TAKES[name] - 1));
  if (i >= last[name]) i++; // aldri den samme to ganger på rad
  last[name] = i;
  return i > 1 ? `${name}-${i}` : name;
}
const [IDLE, FULL] = [0.5, 0.85]; // hvor høyt motorsagene går på tomgang og på full gass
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

// Lydene i jumpscarene. De går utenom resten av lyden i rommet, som blir helt stille imens.
// Til slutt går de gjennom et tak, så det aldri blir for sterkt rett ved ørene.
const LOUDEST = 0.75;
export class Fright {
  constructor(context) {
    this.context = context;
    this.roof = new DynamicsCompressorNode(context, { threshold: -16, knee: 6, ratio: 20, attack: 0.001, release: 0.12 });
    this.gain = new GainNode(context, { gain: LOUDEST });
    this.roof.connect(this.gain).connect(context.destination);
    this.playing = new Set();
    this.turn = {};
  }

  // side er -1 for venstre øre og 1 for høyre.
  async play(name, volume = 1, side = 0, pitch = 1) {
    const { turn } = this;
    const buffer = await load(this.context, name).catch(() => null);
    if (!buffer || turn !== this.turn) return;
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: pitch });
    source.connect(new GainNode(this.context, { gain: volume })).connect(new StereoPannerNode(this.context, { pan: side })).connect(this.roof);
    source.start();
    this.playing.add(source);
  }

  hush() {
    this.turn = {};
    for (const s of this.playing) s.stop();
    this.playing.clear();
  }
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
    if (output.room) this.panner.connect(output.room); // etterklangen, se verden/klang.js
    this.wired = false; // se update
    this.loops = [];
    this.loop('pust', this.breath);
    for (const name of Object.keys(FILES)) load(context, name).catch(() => {});
  }

  async loop(name, output) {
    const buffer = await load(this.context, name).catch(() => null);
    if (!buffer || this.stopped) return null;
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: this.pitch, loop: true, loopStart: PAD, loopEnd: PAD + Math.round((buffer.duration - PAD * 2) * 10) / 10 });
    source.connect(output);
    source.start(0, PAD);
    this.loops.push(source);
    return source;
  }

  // Uten egen tonehøyde blir den litt ulik hver gang, så det samme ikke høres helt likt ut.
  async once(name, volume, output = this.filter, pitch = this.pitch * (0.95 + 0.1 * Math.random())) {
    const buffer = await load(this.context, take(name)).catch(() => null);
    return this.play(buffer, volume, output, pitch);
  }

  // En lyd som er hentet et annet sted, for eksempel ordene til Mimicen i verden/mimic.js.
  play(buffer, volume, output = this.filter, pitch = 1) {
    if (!buffer || this.stopped) return null;
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: pitch });
    const gain = new GainNode(this.context, { gain: volume });
    source.connect(gain).connect(output);
    source.start();
    return source;
  }

  // Motoren i sagene. gas går fra 0, som er tomgang, til 1. Kalles for hvert bilde den går, og stilner av seg selv når ingen kaller.
  engine(gas) {
    const now = this.context.currentTime;
    if (!this.motor) {
      const { context } = this;
      this.motor = ['sagtomgang', 'motorsag'].map((name) => {
        const part = { gain: new GainNode(context, { gain: 0 }), source: null };
        this.loop(name, part.gain).then((source) => { part.source = source; });
        return part;
      });
    }
    const [idle, full] = this.motor;
    if (!this.running) for (const { gain } of this.motor) gain.connect(this.filter);
    this.running = true;
    this.choked = 0;
    this.fired = now;
    const loud = Math.min(1, gas * 1.6);
    idle.gain.gain.setTargetAtTime(IDLE * (1 - loud), now, 0.05);
    full.gain.gain.setTargetAtTime(FULL * loud * (0.7 + 0.3 * gas), now, 0.05);
    idle.source?.playbackRate.setTargetAtTime(0.92 + 1.1 * gas, now, 0.06);
    full.source?.playbackRate.setTargetAtTime(0.62 + 0.5 * gas, now, 0.07); // turtallet stiger med gassen
  }

  // Motoren stopper når ingen gir gass lenger.
  choke(now) {
    if (!this.running || now - this.fired < 0.15) return;
    if (!this.choked) { this.choked = now; for (const { gain, source } of this.motor) { gain.gain.setTargetAtTime(0, now, 0.12); source?.playbackRate.setTargetAtTime(0.4, now, 0.2); } }
    if (now - this.choked < 1) return;
    for (const { gain } of this.motor) gain.disconnect();
    this.running = false;
    this.choked = 0;
  }

  // En lyd midt i hodet.
  flat(name, volume) { return this.once(name, volume, this.output, 1); }

  update(at, ear, { present, chasing }) {
    const now = this.context.currentTime;
    this.panner.positionX.value = at.x;
    this.panner.positionY.value = at.y + 1.5;
    this.panner.positionZ.value = at.z;
    this.far = Math.hypot(at.x - ear.x, at.z - ear.z);
    const walls = this.bane.wallsBetween(at.x, at.z, ear.x, ear.z, 3);
    this.filter.frequency.setTargetAtTime([18000, 2000, 1200, 800][walls], now, 0.1);
    this.choke(now);
    // Pusten går hele tiden. Er den for langt unna til å høres, kobles den fra, for retningen koster brillene noe også når det er stille.
    const breathes = present && this.far < (this.wired ? 22 : 19);
    if (breathes && !this.wired) { this.breath.connect(this.filter); this.wired = true; }
    this.breath.gain.setTargetAtTime(breathes ? (chasing ? 1 : 0.6) : 0, now, 0.15);
    if (breathes || !this.wired) this.still = now;
    else if (now - this.still > 1.5) { this.breath.disconnect(); this.wired = false; }
  }

  stop() {
    this.stopped = true;
    for (const s of this.loops) s.stop();
    this.panner.disconnect();
  }
}
