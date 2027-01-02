// Spiller musikk og lyder. Hver lyd kommer fra et sted og blir dumpere når det er vegger imellom.
import { speakers } from './lydbryter.js';
import { CELL, LOOPING, SOUNDS } from './bane.js';
import { setting } from './innstillinger.js';
import { sealed } from './laaser.js';
import { Score } from './partitur.js';
import { Atmosphere } from './atmos.js';
import { Klang } from './klang.js';
import { Underlag, underlagAt, underlagOn } from './underlag.js';

const PAD = 0.2;        // ekstra lyd i hver ende av en sløyfe. Samme tall står i verktoy/lyder.py.
const HEARD = 20;       // så langt unna kan en lyd høres, i meter
const AT_ONCE = 6;      // brillene får høyst så mange steder å regne på samtidig
const DUCK = 0.3;       // så mye viker slagene og stemmene når musikken skinner. Teppet i atmos.js og det som står og surrer, viker mye mer
const BESIDE = 0.35;    // og av lydene i rommet mens Mango snakker
const TASTE = 0.9;      // så lenge hører du det du stiller på i pausemenyen
const CROWD = 8;        // så mange ganger kan den samme lyden gå på likt
const ASIDE = 0.4;      // så mye er igjen av musikken mens noen snakker
const FADING = 0.4;     // sekunder lyden bruker på å bli borte når banen lukkes
const LOUDNESS = { vifte: 0.4, summing: 0.06, vann: 0.5, ild: 0.9, vind: 0.7, portal: 0.7, fall: 1, pust: 0.8, drypp: 0.8, torden: 1.2, felt: 0.6 };

// Beskjeder midt i hodet skal høres, men ikke være sterkere enn slagene og stemmene i rommet.
const NOTICE = { alarm: 0.5, metall: 0.6, bit: 0.7, nokkel: 0.75, jubel: 0.7, feltav: 0.6, gjennom: 0.65, ping: 0.65, port: 0.7, liv: 0.8, horn: 0.8, kast: 0.8, hvisking: 0.8, loft: 0.8, sirene: 0.6 };
const TAKES = { kroppsfall: 3, nottsus: 3, nottdunk: 3, nottskudd: 4, nottreff: 3, rakettsmell: 3, 'bue-slipp': 3, 'pil-sus': 2, 'pil-treff': 3, fsus: 4, ftreff: 4, fching: 3, fsyng: 3, 'liane-grep': 4, 'liane-stram': 4, 'liane-slipp': 4, 'gren-land': 4, 'mose-land': 4, 'sopp-sprett': 4, 'skip-luft': 3, 'skip-skrog': 3, 'skip-luke': 3, 'gang-ror': 3, 'gang-dor': 3, 'gang-drar': 3, 'by-stein': 3, 'by-plate': 3, 'by-vindu': 3, 'dyp-vrak': 3, 'dyp-stor': 3, 'flate-slag': 3, 'oy-taarn': 3, 'oy-palme': 3, 'lob-liv': 3, 'eng-gynge': 3, 'eng-gress': 3, 'eng-dor': 3, 'celle-pumpe': 3, 'celle-glass': 3, 'celle-gass': 3, 'hall-port': 3, 'hall-kasse': 3, 'bygg-legg': 4 }; // finnes i flere utgaver
const take = (name) => { const i = TAKES[name] ? 1 + Math.floor(Math.random() * TAKES[name]) : 1; return i > 1 ? `${name}-${i}` : name; };

const buffers = new Map();

export function load(context, name) {
  if (!buffers.has(name)) {
    const url = new URL(`./lyd/${name}.mp3`, import.meta.url);
    buffers.set(name, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Fant ikke lyden ${name}`);
      return r.arrayBuffer();
    }).then((data) => context.decodeAudioData(data)));
    buffers.get(name).catch((error) => { buffers.delete(name); console.error(error); });
  }
  return buffers.get(name);
}

const UP = { x: 0, y: 1, z: 0 };
const BRIEF = 2.6;      // så lenge varer en lyd som ellers går i ring, når den bare skal høres én gang
const isLoop = (name) => LOOPING.has(name) || name.startsWith('musikk-') || name.startsWith('atmos-') || name.startsWith('sted-') || ['publikum-sorl', 'pub-murr', 'pub-varm', 'pub-vill', 'pub-stamp', 'jun-bakke', 'jun-krone', 'jun-topp', 'jun-natt', 'jun-lagune', 'orevind', 'vifte', 'foss', 'susing', 'lavaelv', 'ild', 'vann', 'portal', 'felt', 'straalejakt', 'laser', 'sirene', 'motor', 'energi', 'regn', 'skurr', 'nottsveiv', 'flammekaster'].includes(name);

export function play(context, buffer, name, output) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  if (isLoop(name)) {
    source.loop = true;
    source.loopStart = PAD;
    source.loopEnd = PAD + Math.round((buffer.duration - PAD * 2) * 10) / 10;
    source.start(0, PAD + Math.random() * (source.loopEnd - PAD));
  } else {
    source.start();
  }
  return source;
}

// Den samme lyden én eneste gang. En sløyfe får en myk begynnelse og slutt, ellers ville den gått til banen lukkes.
function playOnce(context, buffer, name, output) {
  if (!isLoop(name)) return play(context, buffer, name, output);
  const now = context.currentTime;
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setTargetAtTime(1, now, 0.03);
  gain.gain.setTargetAtTime(0, now + BRIEF * 0.45, BRIEF * 0.14);
  gain.connect(output);
  const source = play(context, buffer, name, gain);
  source.stop(now + BRIEF);
  return source;
}

// Spiller én lyd rett fram, til høreknappen i rombyggeren.
let sample;
export async function hear(context, name) {
  sample?.stop();
  sample = null;
  context.resume();
  const buffer = await load(context, name);
  sample?.stop();
  const gain = context.createGain();
  gain.gain.value = 0.7 * (LOUDNESS[name] ?? 1);
  gain.connect(speakers(context));
  const source = play(context, buffer, name, gain);
  if (isLoop(name)) {
    gain.gain.setValueAtTime(gain.gain.value, context.currentTime + 5);
    gain.gain.linearRampToValueAtTime(0, context.currentTime + 6);
    source.stop(context.currentTime + 6);
  }
  sample = source;
}
export function hush() {
  sample?.stop();
  sample = null;
}

export class Soundscape {
  // music er musikken fra banen du kom fra, når den skal spille videre her, se carry().
  constructor(context, bane, music = null) {
    this.context = context;
    this.bane = bane;
    this.stopped = false;
    this.day = 0;
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(0.9, context.currentTime + 1.5);
    // Musikken har sin egen vei ut, så alt det andre kan vike når den skal skinne. Den blir heller ikke dempet under vann.
    // Alt går gjennom et tak til slutt, så ingenting sprekker når mye skjer på en gang. Taket løfter litt, og det tas igjen med end.
    const roof = new DynamicsCompressorNode(context, { threshold: -4, knee: 3, ratio: 20, attack: 0.002, release: 0.15 });
    this.end = new GainNode(context, { gain: 0.8 });
    roof.connect(this.end).connect(speakers(context));
    this.out = context.createGain();
    this.beside = context.createGain(); // lydene i rommet viker når Mango snakker
    // Det spilleren har stilt på i menyen, ligger ytterst, så ingenting annet i spillet endrer det.
    this.volume = new GainNode(context, { gain: setting('sound') });
    this.loudness = new GainNode(context, { gain: setting('music') });
    this.volume.connect(roof);
    this.loudness.connect(roof);
    this.master.connect(this.out).connect(this.beside).connect(this.volume);
    this.talk = new GainNode(context, { gain: 1.25 }); // stemmen til Mango går utenom, så den alltid høres
    this.talk.connect(this.volume);
    this.music = context.createGain();
    this.music.gain.value = music ? 0.9 : 0;
    if (!music) this.music.gain.linearRampToValueAtTime(0.9, context.currentTime + 1.5);
    this.aside = context.createGain(); // viker når noen snakker
    this.yields = context.createGain(); // og når noe farlig er på vei mot deg, se makeRoom
    this.music.connect(this.aside).connect(this.yields).connect(this.loudness);
    this.stands = context.createGain(); // publikum i The Colosseum, se publikum.js
    this.stands.connect(this.master);
    this.master.danger = (seconds) => this.danger(seconds);
    this.master.warned = () => (this.warnedTo ?? 0) > this.context.currentTime;
    // Det som kommer fra et sted i rommet, klinger også i rommet. room følger med master, så stemmene til monstrene finner det.
    this.klang = new Klang(context, this.master, bane);
    this.master.room = this.klang.in;
    this.master.hushed = () => Math.max(this.quiet ?? 0, this.spoken ?? 0) > this.context.currentTime; // noen snakker, og motorsagene skal være lavere
    this.underlag = new Underlag(this);
    if (bane.key) this.underlag.ready(underlagOn(bane));
    this.shining = 0;
    this.emitters = [];
    this.check = 0;
    this.surprise = 6;
    for (const t of bane.things) {
      if (!bane.floorAt(t.x, t.y)) continue;
      const at = [(t.x + 0.5) * CELL, 1.4, (t.y + 0.5) * CELL];
      if (t.type === 'lyd') this.add(t.sound, at).eerie = true; // høres bare om natta, der det er dag og natt
      if (t.type === 'musikk') this.add(`musikk-${t.music}`, at);
      if (t.type === 'ild') this.add('ild', at);
      if (t.type === 'portal' && !t.locked && !sealed(t) && !(t.gate && t.x % 4 !== 3)) this.add('portal', at);
      if (t.type === 'lampe' && t.mode === 'flimrer') this.add('summing', [at[0], 2.6, at[2]]);
    }
    for (const f of bane.fittings?.fans ?? []) this.add('vifte', [f.x + 0.3 * Math.sin(f.turn), 2.05, f.z + 0.3 * Math.cos(f.turn)]);
    if (bane.fittings) load(context, 'banking').catch(() => {});
    for (const name of bane.key ? ['stot', 'bit', 'liv', 'jubel', 'ras', 'gjennom', 'alarm', 'feltav', 'nokkel', 'kroppsfall', 'kroppsfall-2', 'kroppsfall-3', 'knapp', 'ping', 'metall', 'port', 'kast', 'knirk', 'klapp', 'klapp-2', ...(bane.sea ? ['gisp', 'bobler', 'hjerte', 'fallvind', 'plaskstor'] : [])] : ['stot']) load(context, name).catch(() => {});
    this.addWater();
    this.score = new Score(context, bane.key ? this.music : this.master, bane, music);
    this.atmos = new Atmosphere(this);
  }

  // Ett vannsted per 4 x 4 ruter, ellers blir det altfor mange lyder i et basseng.
  addWater() {
    const pools = new Map();
    this.bane.water.forEach((wet, i) => {
      const x = i % 32;
      const y = Math.floor(i / 32);
      if (!wet || wet === 3 || !this.bane.floorAt(x, y)) return;
      const key = `${x >> 2},${y >> 2}`;
      const pool = pools.get(key) ?? [0, 0, 0];
      pools.set(key, [pool[0] + x, pool[1] + y, pool[2] + 1]);
    });
    for (const [x, y, n] of pools.values()) this.add('vann', [(x / n + 0.5) * CELL, 0, (y / n + 0.5) * CELL]);
  }

  // Alarmen på skipet uler så lenge lyset er på.
  siren(level, at) {
    if (!level && !this.wail) return;
    this.wail ??= this.hold('sirene', at, { reach: 40 });
    if (level > 0.05) this.wail.set({ level: 0.42 * level, at: [at[0], at[1] + 6, at[2]] });
    else { this.wail.stop(); this.wail = null; }
  }

  // Et høydepunkt der musikken kommer helt fram: 'rolig', 'jakt' eller 'stor'. Bruk det sjelden, så det merkes.
  shine(kind, seconds) { this.score.shine(kind, seconds); }

  // Et merke i musikken, på takten: 'inn', 'bolge', 'seier' eller 'tap'. late er sekunder til slaget skal falle.
  mark(name, late) { this.score.mark(name, late); }

  // En lyd som bare spilles én gang, midt i hodet.
  once(name) {
    load(this.context, take(name)).then((buffer) => {
      if (this.stopped || this.crowded(name)) return;
      this.count(name, playOnce(this.context, buffer, name, this.voiced(name)));
    }).catch(() => {});
  }

  // Veien inn for en beskjed, med styrken den skal ha.
  voiced(name) {
    const level = NOTICE[name];
    if (!level) return this.master;
    this.notices ??= new Map();
    if (!this.notices.has(level)) {
      const gain = new GainNode(this.context, { gain: level });
      gain.connect(this.master);
      this.notices.set(level, gain);
    }
    return this.notices.get(level);
  }

  // Et slag som skal kjennes: musikken gir plass et kort øyeblikk. much går fra 0 til 1.
  punch(much = 1) {
    const now = this.context.currentTime;
    if (this.quiet > now) return; // noen snakker, og da er den alt nede
    const { gain } = this.aside;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(1 - 0.5 * much, now, 0.008);
    gain.setTargetAtTime(1, now + 0.11, 0.12);
  }

  // Musikken og publikum viker for noe som er viktigere. Kommer det en til imens, gjelder det som varer lengst og viker mest.
  makeRoom(seconds, left = 0.4) {
    const now = this.context.currentTime;
    const { until = 0, low = 1 } = this.room ?? {};
    const room = this.room = until > now ? { until: Math.max(until, now + seconds), low: Math.min(low, left) } : { until: now + seconds, low: left };
    for (const { gain } of [this.yields, this.stands]) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(room.low, now, 0.05);
      gain.setTargetAtTime(1, room.until, 0.18);
    }
  }

  // Et slag mot deg er på vei. Varselet går foran alt, også Mango.
  danger(seconds) {
    const now = this.context.currentTime;
    this.warnedTo = now + seconds;
    this.makeRoom(seconds);
    for (const [node, level] of [[this.beside, 1], [this.talk, 0.45]]) {
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(level, now, 0.03);
    }
    this.talk.gain.setTargetAtTime(1.25, now + seconds, 0.15);
  }

  // Noen sier noe du skal få med deg. Musikken går ned så lenge det varer, i sekunder.
  listen(seconds, left = ASIDE) {
    const { gain } = this.aside;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    this.quiet = now + seconds;
    gain.setTargetAtTime(left, now, 0.06);
    gain.setTargetAtTime(1, now + seconds, 0.35);
  }

  // Mango snakker. Da viker både musikken og lydene i rommet.
  give(seconds, left = BESIDE, music = ASIDE) {
    this.listen(seconds, music);
    const { gain } = this.beside;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(left, now, 0.06);
    gain.setTargetAtTime(1, now + seconds, 0.25);
  }

  // En vei ut til hodetelefonene fra et sted i rommet. reach er hvor nær den må være for å være på sitt høyeste.
  // to er stemmen til en venn: den går utenom, så lydene i rommet kan vike for den.
  way(at, reach, to = this.master) {
    const panner = this.context.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = reach;
    panner.rolloffFactor = 1.1;
    ['X', 'Y', 'Z'].forEach((axis, i) => { panner[`position${axis}`].value = at[i]; });
    panner.connect(to);
    panner.connect(this.klang.in);
    return panner;
  }

  // Går denne lyden alt mange ganger på likt? Da er det en feil et sted, og hundre like lyder oppå hverandre kveler alt annet.
  crowded(name) { return (this.going?.get(name) ?? 0) >= CROWD; }

  count(name, source, done) {
    this.going ??= new Map();
    this.going.set(name, (this.going.get(name) ?? 0) + 1);
    source.onended = () => { this.going.set(name, this.going.get(name) - 1); done?.(); };
  }

  // En lyd som spilles én gang fra et bestemt sted. Svarer med kilden når den er i gang, så den kan stanses.
  from(name, at, { level = 1, rate = 1, reach = 3, to } = {}) {
    if ((this.crowd || this.atmos.wild) && name === 'steg') { // skrittene til vennene skal ikke fylle hele arenaen eller jungelen
      const now = this.context.currentTime;
      if (now - (this.stepped ?? -9) < (this.atmos.wild ? 0.4 : 0.2) || this.master.warned?.()) return Promise.resolve(null);
      this.stepped = now;
      level *= 0.5;
    }
    return load(this.context, take(name)).then((buffer) => {
      if (this.stopped || this.crowded(name)) return null;
      const gain = this.context.createGain();
      gain.gain.value = level;
      const panner = this.way(at, reach, to);
      // Er det en vegg imellom, blir den dumpere. Det aller største høres gjennom alt.
      const walls = !this.ground && this.ear && reach < 10 && Math.hypot(at[0] - this.ear.x, at[2] - this.ear.z) > 3 ? this.bane.wallsBetween(this.ear.x, this.ear.z, at[0], at[2], 3) : 0;
      if (walls) gain.connect(new BiquadFilterNode(this.context, { type: 'lowpass', frequency: [0, 2400, 1500, 1000][walls] })).connect(panner);
      else gain.connect(panner);
      const source = playOnce(this.context, buffer, name, gain);
      source.playbackRate.value = rate;
      this.count(name, source, () => panner.disconnect());
      return source;
    }).catch(() => null);
  }

  // Noe som skjer på den andre siden av veggen eller taket. dull er hvor dump lyden er, i hertz, og late er sekunder til den kommer.
  beyond(name, at, { level = 1, late = 0, dull = 1000 } = {}) {
    load(this.context, take(name)).then((buffer) => {
      if (this.stopped) return;
      const { context } = this;
      const panner = this.way(at, 40);
      const [gain, wall] = [new GainNode(context, { gain: level }), new BiquadFilterNode(context, { type: 'lowpass', frequency: dull, Q: 0.4 })];
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(gain).connect(wall).connect(panner);
      source.start(context.currentTime + late);
      source.onended = () => panner.disconnect();
    }).catch(() => {});
  }

  // En hånd treffer noe. side er 'L' eller 'R', wall og trunk sier hva den traff, og force går fra 0 til 1.
  // ground settes av filmene som foregår et annet sted enn på kartet.
  touch(side, at, force, { wall = false, trunk = null, under = false } = {}) {
    const kind = this.ground ? (trunk || wall ? 'tre' : this.ground) : underlagAt(this.bane, at.x, at.z, trunk ? (trunk.stand ? 'vegg' : 'stamme') : wall ? 'vegg' : null);
    this.underlag.touch(side, trunk && !trunk.stand && this.atmos.wild ? 'bark' : kind, at, force, under);
    return kind;
  }

  // En sløyfe som styres mens den går: styrke, fart og sted. Husk stop().
  hold(name, at, { reach = 3 } = {}) {
    const { context } = this;
    const gain = context.createGain();
    gain.gain.value = 0;
    const panner = this.way(at, reach);
    gain.connect(panner);
    let source;
    let ended = false;
    (this.held ??= new Set()).add(stop);
    load(context, name).then((buffer) => { if (!ended && !this.stopped) source = play(context, buffer, name, gain); }).catch(() => {});
    const { held } = this;
    function stop() {
      if (ended) return;
      ended = true;
      held.delete(stop);
      gain.gain.setTargetAtTime(0, context.currentTime, 0.15);
      source?.stop(context.currentTime + 1);
      setTimeout(() => panner.disconnect(), 1100);
    }
    return {
      set({ level, rate, at: next }) {
        const now = context.currentTime;
        if (level !== undefined) gain.gain.setTargetAtTime(level, now, 0.08);
        if (rate !== undefined) source?.playbackRate.setTargetAtTime(rate, now, 0.1);
        if (next) ['X', 'Y', 'Z'].forEach((axis, i) => panner[`position${axis}`].setTargetAtTime(next[i], now, 0.04));
      },
      stop,
    };
  }

  // Henter lyder som skal være klare når de trengs.
  prepare(...names) { for (const name of names) load(this.context, name).catch(() => {}); }

  add(name, at) {
    const e = { name, at, wait: 1 + Math.random() * 9 };
    this.emitters.push(e);
    load(this.context, name).catch(() => {});
    return e;
  }

  remove(e) {
    this.emitters = this.emitters.filter((x) => x !== e);
    if (e.live) this.close(e);
  }

  // Lydveien: kilde, dumpere bak vegger, retning, ut.
  open(e) {
    const c = this.context;
    e.filter = c.createBiquadFilter();
    e.filter.type = 'lowpass';
    e.filter.frequency.value = 18000;
    e.gain = c.createGain();
    e.gain.gain.value = 0;
    e.panner = c.createPanner();
    e.panner.panningModel = 'HRTF';
    e.panner.distanceModel = 'inverse';
    e.panner.refDistance = 1.6;
    e.panner.rolloffFactor = 1.3;
    e.panner.positionX.value = e.at[0];
    e.panner.positionY.value = e.at[1];
    e.panner.positionZ.value = e.at[2];
    e.filter.connect(e.gain).connect(e.panner).connect(this.master);
    e.panner.connect(this.klang.in);
    e.live = true;
  }

  close(e) {
    e.source?.stop();
    e.source = null;
    e.panner.disconnect();
    e.live = false;
    e.loading = false;
  }

  async start(e) {
    if (e.loading) return;
    e.loading = true;
    try {
      const buffer = await load(this.context, e.name);
      if (this.stopped || !e.live) return;
      const source = play(this.context, buffer, e.name, e.filter);
      e.source = source;
      source.onended = () => { if (e.source === source) e.source = null; };
    } catch {
      e.wait = Infinity;
    } finally {
      e.loading = false;
    }
  }

  muffle(e, x, z, now = false) {
    const walls = this.bane.wallsBetween(x, z, e.at[0], e.at[2], 3);
    const time = now ? 0.001 : 0.15;
    e.filter.frequency.setTargetAtTime([18000, 1100, 550, 320][walls], this.context.currentTime, time);
    e.gain.gain.setTargetAtTime((LOUDNESS[e.name] ?? 1) * (e.eerie ? 1 - this.day : 1) * [1, 0.75, 0.5, 0.35][walls] * (1 - 0.6 * this.shining), this.context.currentTime, time);
  }

  // Spilleren har stilt på musikken eller lydene.
  tune() {
    const now = this.context.currentTime;
    this.volume.gain.setTargetAtTime(setting('sound'), now, 0.05);
    this.loudness.gain.setTargetAtTime(setting('music'), now, 0.05);
  }

  // I pausen er det stille. Dette lar deg høre litt av det du stiller på.
  taste(what) {
    const { gain } = what === 'music' ? this.music : this.master;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0.9, now, 0.05);
    gain.setTargetAtTime(0, now + TASTE, 0.2);
    if (what === 'sound') this.once('sjimp-glad');
  }

  setSafe(on) {
    for (const { gain } of [this.master, this.music]) {
      gain.cancelScheduledValues(this.context.currentTime);
      gain.setTargetAtTime(on ? 0 : 0.9, this.context.currentTime, 0.05);
    }
  }

  // position er hodet, forward er dit du ser, og up er issen, så retningene stemmer også når hodet vippes.
  update(delta, position, forward, mood, up = UP) {
    this.day = mood?.day ?? 0;
    this.ear = position;
    if (this.score.update(delta, mood)) this.once('stot');
    if (this.score.shining !== this.shining) {
      this.shining = this.score.shining;
      this.out.gain.setTargetAtTime(1 - (this.crowd ? 0.4 : 1) * DUCK * this.shining, this.context.currentTime, this.shining ? 0.25 : 1);
    }
    const ear = this.context.listener;
    if (ear.positionX) {
      ear.positionX.value = position.x;
      ear.positionY.value = position.y;
      ear.positionZ.value = position.z;
      ear.forwardX.value = forward.x;
      ear.forwardY.value = forward.y;
      ear.forwardZ.value = forward.z;
      ear.upX.value = up.x;
      ear.upY.value = up.y;
      ear.upZ.value = up.z;
    } else { // eldre Safari
      ear.setPosition(position.x, position.y, position.z);
      ear.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }

    this.check -= delta;
    if (this.check <= 0) {
      this.check = 0.2;
      const far = (e) => Math.hypot(e.at[0] - position.x, e.at[2] - position.z);
      const close = this.emitters.filter((e) => far(e) < HEARD).sort((a, b) => far(a) - far(b)).slice(0, AT_ONCE);
      for (const e of this.emitters) {
        const wanted = close.includes(e);
        if (wanted && !e.live) {
          this.open(e);
          this.muffle(e, position.x, position.z, true);
          if (isLoop(e.name)) this.start(e);
        } else if (!wanted && e.live) this.close(e);
        else if (wanted) this.muffle(e, position.x, position.z);
      }
    }

    for (const e of this.emitters) {
      if (!e.live || isLoop(e.name) || e.source) continue;
      e.wait -= delta;
      if (e.wait <= 0) {
        e.wait = 4 + Math.random() * 14;
        this.start(e);
      }
    }
    this.atmos.update(delta, position, this.day);
    this.klang.update(delta, this.atmos.place === undefined ? this.atmos.where(position) : this.atmos.place, position);
    this.siren(mood?.alarm ?? 0, position.toArray());
    if (!mood?.only && this.day < 0.5) this.surprises(delta, position);
  }

  // Lyder som dukker opp rundt deg uten at Martin har satt dem ut.
  surprises(delta, position) {
    const amount = this.bane.settings.surprises;
    if (!amount) return;
    this.surprise -= delta;
    if (this.surprise > 0) return;
    this.surprise = (amount === 2 ? 7 : 22) + Math.random() * (amount === 2 ? 12 : 35);
    const names = Object.keys(SOUNDS).filter((n) => !LOOPING.has(n));
    const turn = Math.random() * Math.PI * 2;
    const distance = 4 + Math.random() * 8;
    const e = {
      name: names[Math.floor(Math.random() * names.length)],
      at: [position.x + Math.cos(turn) * distance, 1.4, position.z + Math.sin(turn) * distance],
    };
    this.open(e);
    this.muffle(e, position.x, position.z, true);
    this.start(e).then(() => {
      if (e.source) e.source.onended = () => this.close(e);
      else this.close(e);
    });
  }

  // Musikken som spiller nå, tas ut herfra så den kan fortsette i neste bane uten et kutt.
  carry() { return this.score.release(); }

  // Lyden tones ut på et øyeblikk. Kuttes den tvert, høres det ut som noe gikk i stykker.
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.end.gain.setTargetAtTime(0, this.context.currentTime, FADING / 4);
    setTimeout(() => this.cut(), FADING * 1000);
  }

  cut() {
    this.score.stop();
    this.atmos.stop();
    this.klang.stop();
    for (const end of [...(this.held ?? [])]) end();
    for (const e of this.emitters) if (e.live) this.close(e);
    for (const node of [this.master, this.out, this.beside, this.talk, this.music, this.aside, this.volume, this.loudness, this.end]) node.disconnect();
  }
}
