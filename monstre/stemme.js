// Lydene til monsteret. De kommer fra der det står, og dempes bak vegger.
import { speakers } from '../verden/lydbryter.js';
import { later } from '../verden/senere.js';

const own = (name) => `./lyd/${name}.mp3`;
const FILES = { pust: '../verden/lyd/pust.mp3', hvisk: '../verden/lyd/hvisking.mp3' };
for (const name of ['hyl', 'hyl2', 'hyl3', 'tramp', 'plask', 'dunk', 'knurr', 'pustnær', 'hjerte', 'slag', 'ambolt', 'hogg', 'shing', 'sjokk', 'evne', 'klask', 'sving', 'uhyre', 'sveip', 'sag', 'skrik', 'skrik2', 'skrik3', 'sug', 'knas', 'negler', 'mumle', 'skudd', 'fnis', 'boing', 'spilledåse', 'dyp', 'smell', 'jakt1', 'jakt2', 'glefs', 'spytt', 'brus', 'plasma', 'plasmastor', 'plasmatreff', 'plasmasmell', 'lad', 'damp', 'klikk', 'nedslag', 'parade', 'lystreff', 'avvæpnet', 'nådestøt', 'bossfall', 'kjedetomgang', 'kjedegass', 'kjederus', 'kjedebitt', 'sverdsus', 'eparade', 'etenn', 'espinn', 'elyn', 'sverdlad', 'sverdkling']) FILES[name] = own(name.replace('æ', 'ae').replace('å', 'aa').replace('ø', 'oe'));
const TAKES = { slag: 4, ambolt: 3, hogg: 3, shing: 2, dunk: 3, sjokk: 3, sverdsus: 4, fsus: 4, ftreff: 4, fching: 3, fsyng: 3, eparade: 2, 'smell-tung': 3, 'treff-stein': 3, 'treff-metall': 3, 'treff-pels': 3 }; // de som høres ofte, finnes i flere utgaver
for (const name of ['fsus', 'ftreff', 'fching', 'fsyng', 'fkraft', 'ftrekk']) FILES[name] = `../verden/lyd/${name}.mp3`; // sverdet, som også brukes i Build to survive
for (const name of ['tak-over', 'tak-dyp']) { FILES[name] = `../verden/lyd/${name}.mp3`; TAKES[name] = 4; } // svømmetakene
for (const name of ['smell-tung', 'treff-stein', 'treff-metall', 'treff-pels']) FILES[name] = own(name); // opptak av ekte slag, se slagkraft.js
for (const [name, count] of Object.entries(TAKES)) for (let i = 2; i <= count; i++) FILES[`${name}-${i}`] = FILES[name].replace('.mp3', `-${i}.mp3`);
// Monstrene i The Colosseum har sine egne stemmer: [lyden de har i stedet, hvor sterk den er mot den gamle, og hvor dypt og lyst den kan spilles].
const HOME = new Set(['arena', 'gladiator', 'bossjakt', 'uendelig']);
const WILD = { knurr: ['mknurr', 0.8, 0.8, 1.25], hyl2: ['mknurr', 0.95, 0.85, 1.3], hyl3: ['mfall', 1.5, 0.75, 1.25], uhyre: ['mbrol', 1, 0.7, 1.1], tramp: ['mtramp', 0.45, 0.8, 1.2], sving: ['msus', 0.85, 0.8, 1.2], hjerte: ['hjerte', 0.55, 0.9, 1.1] };
const OWN = { mknurr: 4, mfall: 3, mbrol: 3, mtramp: 4, msus: 3, mvondt: 4, 'mtelle-stikk': 2, 'mtelle-sveip': 2, 'mtelle-tungt': 2, mpust: 1 };
Object.assign(TAKES, OWN);
const NEW = Object.entries(OWN).flatMap(([name, count]) => Array.from({ length: count }, (_, i) => (i ? `${name}-${i + 1}` : name)));
for (const name of NEW) FILES[name] = own(name);
const [NEAR, AFAR, APART] = [7, 16, 0.17]; // så nær må den være for at skrittene høres, i meter, og sekunder mellom hvert
const HUNTS = new Set(['uendelig']); // her skal du høre at noen kommer, så der gjelder AFAR
const trod = new WeakMap();
const FAINT = 2200; // varsler som gjelder andre, mangler det lyse som betyr at det er deg
const SORE = 0.35; // sekunder mellom hver gang det roper av et treff
export const WARNS = { stikk: 0.48, sveip: 0.58, tungt: 0.68 }; // så lenge varer varslene. De slutter idet slaget kommer
const last = {};
function take(name) {
  if (!TAKES[name]) return name;
  let i = 1 + Math.floor(Math.random() * (TAKES[name] - 1));
  if (i >= last[name]) i++; // aldri den samme to ganger på rad
  last[name] = i;
  return i > 1 ? `${name}-${i}` : name;
}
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
    this.roof.connect(this.gain).connect(speakers(context));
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

// En sløyfe som går til noen stopper den.
function circle(context, buffer, output, pitch = 1) {
  const source = new AudioBufferSourceNode(context, { buffer, playbackRate: pitch, loop: true, loopStart: PAD, loopEnd: PAD + Math.round((buffer.duration - PAD * 2) * 10) / 10 });
  source.connect(output);
  source.start(0, PAD);
  return source;
}

// Motoren i motorsagene, den samme enten monsteret jager deg, er en venn, eller er deg selv. Lydene lages av verktoy/lag_motorsag.py.
const [IDLE, FULL, BITE] = [0.6, 0.85, 1]; // hvor høyt den går på tomgang og på full gass, og hvor høyt den biter
const HUSHED = 0.3; // så mye er igjen mens noen snakker
export class Engine {
  // way er veien ut, og master hovedlyden til rommet, som sier fra når noen snakker, se verden/lyd.js.
  constructor(context, way, master) {
    Object.assign(this, { context, way, master, load: 0, last: 0 });
    this.out = new GainNode(context, { gain: 0 });
    this.parts = ['kjedetomgang', 'kjedegass'].map((name) => {
      const part = { gain: new GainNode(context, { gain: 0 }), source: null };
      part.gain.connect(this.out);
      load(context, name).then((buffer) => { if (!this.stopped) part.source = circle(context, buffer, part.gain); }).catch(() => {});
      return part;
    });
  }

  // Kalles for hvert bilde den går.
  run(gas, level = 1) {
    const now = this.context.currentTime;
    const [idle, full] = this.parts;
    if (!this.wired) { this.out.connect(this.way); this.wired = true; }
    this.load *= Math.exp(-(now - this.last) * 5);
    this.last = now;
    // Slutter noen å kalle, for eksempel når spillet får pause, tar den siste linja over og gjør det stille.
    const { gain } = this.out;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level * (this.master.hushed?.() ? HUSHED : 1), now, 0.06);
    gain.setTargetAtTime(0, now + 0.3, 0.12);
    // Den ene glir over i den andre mens turtallet stiger, og sammen er de like sterke hele veien.
    const over = Math.min(1, Math.max(0, (gas - 0.08) / 0.4)) * Math.PI / 2;
    idle.gain.gain.setTargetAtTime(IDLE * Math.cos(over), now, 0.05);
    full.gain.gain.setTargetAtTime(FULL * Math.sin(over) * (0.7 + 0.3 * gas), now, 0.05);
    // Turtallet stiger med gassen, vandrer litt, og synker når kjedet får motstand.
    const pace = (1 + 0.018 * Math.sin(now * 5.3) + 0.012 * Math.sin(now * 2.1 + 1)) * (1 - 0.24 * this.load);
    idle.source?.playbackRate.setTargetAtTime((0.96 + 1.6 * gas) * pace, now, 0.05);
    full.source?.playbackRate.setTargetAtTime((0.5 + 0.56 * gas) * pace, now, 0.05);
  }

  // Kjedet treffer noe.
  bite() {
    this.load = 1;
    load(this.context, 'kjedebitt').then((buffer) => {
      if (this.stopped || !this.wired) return;
      const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: 0.95 + 0.12 * Math.random() });
      source.connect(new GainNode(this.context, { gain: BITE })).connect(this.out);
      source.start();
    }).catch(() => {});
  }

  // Har den stått en stund, kobles den fra, for retningen koster brillene noe også når det er stille.
  rest() {
    if (!this.wired || this.context.currentTime - this.last < 1.5) return;
    this.out.disconnect();
    this.wired = false;
  }

  stop() {
    this.stopped = true;
    for (const { source } of this.parts) source?.stop();
    this.out.disconnect();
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
    this.wild = HOME.has(bane?.key);
    this.hunts = HUNTS.has(bane?.key);
    this.loop(this.wild ? 'mpust' : 'pust', this.breath);
    later(() => { for (const name of Object.keys(FILES)) if (this.wild || !NEW.includes(name)) load(context, name).catch(() => {}); });
  }

  async loop(name, output) {
    const buffer = await load(this.context, name).catch(() => null);
    if (buffer && !this.stopped) this.loops.push(circle(this.context, buffer, output, this.pitch));
  }

  // Uten egen tonehøyde blir den litt ulik hver gang, så det samme ikke høres helt likt ut.
  async once(name, volume, output = this.filter, pitch = this.pitch * (0.95 + 0.1 * Math.random())) {
    if (this.wild) {
      if (name === 'slag' && output === this.filter) this.sore();
      if (name === 'tramp' && !this.treads()) return null;
      const other = WILD[name];
      if (other) { name = other[0]; volume *= other[1]; pitch = Math.min(other[3], Math.max(other[2], pitch)); }
    }
    const buffer = await load(this.context, take(name)).catch(() => null);
    return this.play(buffer, volume, output, pitch);
  }

  // Skal dette skrittet høres? De store høres alltid. Av de andre er det bare de nære, ikke for tett, og aldri oppå et varsel som gjelder deg.
  treads() {
    if (this.pitch < 0.62) return true;
    const now = this.context.currentTime;
    if (this.far > (this.hunts ? AFAR : NEAR) || now - (trod.get(this.context) ?? -9) < APART || this.output.warned?.()) return false;
    trod.set(this.context, now);
    return true;
  }

  // Det gjør vondt. Ikke for hvert treff når de kommer tett.
  sore() {
    const now = this.context.currentTime;
    if (now - (this.cried ?? -9) < SORE) return;
    this.cried = now;
    this.once('mvondt', 0.7);
  }

  // Slaget begynner. I The Colosseum er det bare et lavt knurr, for det egentlige varselet kommer til slutt, se warn.
  tells(name, volume = 1) { return this.once(this.wild ? 'knurr' : name, this.wild ? 0.55 * volume : volume); }

  // De siste tidelene før slaget kommer. Alle varslene slutter likt, så du lærer å kjenne dem igjen. Gjelder det deg, viker musikken og publikum.
  warn(kind, mine) {
    // Det skal høres like godt om det står rett ved deg eller fire meter unna.
    const pitch = 0.97 + 0.06 * Math.random();
    if (mine) {
      this.once(`mtelle-${kind}`, 1.9 * Math.min(2.2, 1 + 0.5 * Math.max(0, this.far - 1.6)), undefined, pitch);
      this.output.danger?.(WARNS[kind] + 0.1);
      return;
    }
    if (!this.dull) { this.dull = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: FAINT }); this.dull.connect(this.filter); }
    this.once(`mtelle-${kind}`, 0.35, this.dull, pitch);
  }

  // Slag nummer to og tre i et angrep: bare det siste av varselet.
  async again(kind) {
    const buffer = await load(this.context, take(`mtelle-${kind}`)).catch(() => null);
    if (!buffer || this.stopped) return;
    const source = new AudioBufferSourceNode(this.context, { buffer });
    source.connect(new GainNode(this.context, { gain: 1.2 })).connect(this.filter);
    source.start(0, Math.max(0, WARNS[kind] - 0.25));
    this.output.danger?.(0.3);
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

  // Motorsagene. gas går fra 0, som er tomgang, til 1. Kalles for hvert bilde de går, og stilner av seg selv når ingen kaller.
  engine(gas) { (this.saws ??= new Engine(this.context, this.filter, this.output)).run(gas); }

  // Sagene treffer noe.
  bite() { this.saws?.bite(); }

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
    this.saws?.rest();
    // Pusten går hele tiden. Er den for langt unna til å høres, kobles den fra, for retningen koster brillene noe også når det er stille.
    const breathes = present && this.far < (this.wired ? 22 : 19);
    if (breathes && !this.wired) { this.breath.connect(this.filter); this.wired = true; }
    this.breath.gain.setTargetAtTime(breathes ? (chasing ? 1 : 0.6) * (this.wild ? 0.7 : 1) : 0, now, 0.15);
    if (breathes || !this.wired) this.still = now;
    else if (now - this.still > 1.5) { this.breath.disconnect(); this.wired = false; }
  }

  stop() {
    this.stopped = true;
    for (const s of this.loops) s.stop();
    this.saws?.stop();
    this.panner.disconnect();
  }
}
