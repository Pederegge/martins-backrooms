// Spiller musikk og lyder. Hver lyd kommer fra et sted og blir dumpere når det er vegger imellom.
import { CELL, LOOPING, SOUNDS } from './bane.js';
import { Score } from './partitur.js';

const PAD = 0.2;        // ekstra lyd i hver ende av en sløyfe. Samme tall står i verktoy/lyder.py.
const HEARD = 20;       // så langt unna kan en lyd høres, i meter
const AT_ONCE = 8;      // brillene får høyst så mange steder å regne på samtidig
const LOUDNESS = { summing: 0.35, vann: 0.5, ild: 0.9, vind: 0.7, portal: 0.7, fall: 1, pust: 0.8, drypp: 0.8, torden: 1.2, felt: 0.6 };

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

export const forget = (name) => buffers.delete(name);

const isLoop = (name) => LOOPING.has(name) || name.startsWith('musikk-') || name.startsWith('soul-') || ['ild', 'vann', 'portal', 'felt'].includes(name);

// at er hvor mange sekunder inn i sløyfa den begynner. Uten det begynner den et tilfeldig sted.
export function play(context, buffer, name, output, at = null) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  if (isLoop(name)) {
    source.loop = true;
    source.loopStart = PAD;
    source.loopEnd = PAD + Math.round((buffer.duration - PAD * 2) * 10) / 10;
    const length = source.loopEnd - PAD;
    source.start(0, PAD + (at === null ? Math.random() * length : at % length));
  } else {
    source.start();
  }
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
  gain.connect(context.destination);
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
  constructor(context, bane) {
    this.context = context;
    this.bane = bane;
    this.stopped = false;
    this.day = 0;
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(0.9, context.currentTime + 1.5);
    this.master.connect(context.destination);
    this.emitters = [];
    this.check = 0;
    this.surprise = 6;
    for (const t of bane.things) {
      if (!bane.floorAt(t.x, t.y)) continue;
      const at = [(t.x + 0.5) * CELL, 1.4, (t.y + 0.5) * CELL];
      if (t.type === 'lyd') this.add(t.sound, at).eerie = true; // høres bare om natta, der det er dag og natt
      if (t.type === 'musikk') this.add(`musikk-${t.music}`, at);
      if (t.type === 'ild') this.add('ild', at);
      if (t.type === 'portal' && !t.locked) this.add('portal', at);
      if (t.type === 'lampe' && t.mode === 'flimrer') this.add('summing', [at[0], 2.6, at[2]]);
    }
    for (const name of bane.key ? ['stot', 'bit', 'liv', 'jubel', 'ras', 'gjennom', 'alarm', 'feltav', 'nokkel', ...(bane.water.includes(5) ? ['gisp', 'bobler', 'hjerte'] : [])] : ['stot']) load(context, name).catch(() => {});
    this.addWater();
    this.score = new Score(context, this.master, bane);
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

  // En lyd som bare spilles én gang, midt i hodet.
  once(name) {
    load(this.context, name).then((buffer) => {
      if (!this.stopped) play(this.context, buffer, name, this.master);
    }).catch(() => {});
  }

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
    e.gain.gain.setTargetAtTime((LOUDNESS[e.name] ?? 1) * (e.eerie ? 1 - this.day : 1) * [1, 0.75, 0.5, 0.35][walls], this.context.currentTime, time);
  }

  setSafe(on) {
    this.master.gain.cancelScheduledValues(this.context.currentTime);
    this.master.gain.setTargetAtTime(on ? 0 : 0.9, this.context.currentTime, 0.05);
  }

  // position er hodet, forward er dit du ser.
  update(delta, position, forward, mood) {
    this.day = mood?.day ?? 0;
    if (this.score.update(delta, mood)) this.once('stot');
    const ear = this.context.listener;
    if (ear.positionX) {
      ear.positionX.value = position.x;
      ear.positionY.value = position.y;
      ear.positionZ.value = position.z;
      ear.forwardX.value = forward.x;
      ear.forwardY.value = forward.y;
      ear.forwardZ.value = forward.z;
    } else { // eldre Safari
      ear.setPosition(position.x, position.y, position.z);
      ear.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0);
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

  stop() {
    this.stopped = true;
    this.score.stop();
    for (const e of this.emitters) if (e.live) this.close(e);
    this.master.disconnect();
  }
}
