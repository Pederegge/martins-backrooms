// Lyden av hendene dine. Hva du legger hånden på, bestemmer lyden: teppe, fliser, betong, metall, gress, tre, sand eller grus.
// Lydene regnes ut her, i flere utgaver av hver, så to tak aldri er helt like.
import { GRASS, HOUSE, LOBBY, SAND, SHIP } from './bane.js';
import { load } from './lyd.js';

const MANY = 4; // utgaver av hver lyd

// dump er dunket i bunnen: [tonehøyde, hvor lenge, styrke]. Hold det lavt, ellers høres skrittene ut som slag på et bryst. sus er støyen over: [lavest, høyest, hvor lenge, styrke].
// toner er det som klinger etter: [tonehøyde, hvor lenge, styrke]. korn er små biter som flytter på seg.
const KINDS = {
  teppe: { dump: [95, 0.04, 0.22], sus: [250, 1500, 0.07, 0.6] },
  flis: { dump: [150, 0.025, 0.2], sus: [900, 4600, 0.035, 0.8], toner: [[1750, 0.03, 0.12], [2600, 0.02, 0.08]] },
  betong: { dump: [115, 0.035, 0.24], sus: [400, 3000, 0.05, 0.8] },
  metall: { dump: [92, 0.06, 0.3], sus: [600, 4200, 0.03, 0.6], toner: [[312, 0.22, 0.24], [743, 0.17, 0.16], [1187, 0.11, 0.1], [1960, 0.07, 0.06]] },
  gress: { dump: [80, 0.03, 0.06], sus: [500, 2600, 0.055, 0.42], korn: [22, 0.2, 1100, 4800, 0.34] },
  tre: { dump: [135, 0.04, 0.2], sus: [450, 2600, 0.035, 0.6], toner: [[262, 0.05, 0.22], [431, 0.04, 0.2], [905, 0.025, 0.1]] },
  sand: { dump: [75, 0.035, 0.08], sus: [900, 4500, 0.12, 0.45], korn: [24, 0.16, 2500, 8000, 0.2] },
  grus: { dump: [85, 0.035, 0.16], sus: [500, 3200, 0.05, 0.4], korn: [13, 0.18, 1400, 5200, 0.9] },
};
const FLOORS = { 1: 'teppe', 2: 'flis', 3: 'betong', 4: 'metall', [SHIP]: 'metall', [GRASS]: 'gress', [HOUSE]: 'tre', [SAND]: 'sand', [LOBBY]: 'flis' };
const LOUD = { teppe: 0.8, flis: 0.75, betong: 0.85, metall: 0.7, gress: 0.75, tre: 0.8, sand: 0.8, grus: 0.8, bark: 1.5 };

// Hva hånden ligger på. against er 'vegg' eller 'stamme', og uten den er det gulvet.
export function underlagAt(bane, x, z, against = null) {
  if (bane.key === 'ruinbyen') return against ? 'betong' : 'grus';
  if (bane.key === 'oya') return against === 'stamme' ? 'tre' : against ? 'betong' : 'sand';
  if (against === 'stamme') return 'tre';
  const floor = FLOORS[bane.floorAt(Math.floor(x / 2), Math.floor(z / 2))] ?? 'betong';
  if (!against) return floor;
  return { teppe: 'betong', gress: 'tre', sand: 'betong' }[floor] ?? floor; // veggene er av noe annet enn gulvet
}

// Støy mellom to tonehøyder.
function noise(rate, long, low, high) {
  const n = Math.ceil(long * rate);
  const out = new Float32Array(n);
  const [a, b] = [1 - Math.exp((-2 * Math.PI * high) / rate), 1 - Math.exp((-2 * Math.PI * low) / rate)];
  let [s, t, u] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    s += a * (Math.random() * 2 - 1 - s);
    t += a * (s - t);
    u += b * (t - u);
    out[i] = t - u;
  }
  return out;
}

function strike(context, { dump, sus, toner = [], korn }) {
  const rate = context.sampleRate;
  const long = 0.05 + Math.max(dump[1] * 5, sus[2] * 5, korn?.[1] ?? 0, ...toner.map((t) => t[1] * 5));
  const buffer = context.createBuffer(1, Math.ceil(long * rate), rate);
  const data = buffer.getChannelData(0);
  const off = () => 0.94 + 0.12 * Math.random();
  const add = (n, f) => { for (let i = 0; i < n && i < data.length; i++) data[i] += f(i / rate, i); };
  const deep = dump[0] * off();
  add(data.length, (t) => dump[2] * Math.sin(2 * Math.PI * deep * t * (1 - 0.8 * t)) * Math.exp(-t / dump[1]) * Math.min(1, t * 260));
  const hiss = noise(rate, long, sus[0], sus[1] * off());
  add(hiss.length, (t, i) => 2.2 * sus[3] * hiss[i] * Math.exp(-t / sus[2]) * Math.min(1, t * 420)); // mykt, som en hånd som legges ned
  for (const [high, last, much] of toner) { const f = high * off(); add(data.length, (t) => much * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / last)); }
  if (korn) {
    const [many, over, low, high, much] = korn;
    for (let k = 0; k < many; k++) {
      const from = Math.floor(over * Math.random() ** 1.6 * rate);
      const bit = noise(rate, 0.02, low, low + (high - low) * Math.random());
      const loud = much * (0.3 + 0.7 * Math.random()) * (1 - 0.6 * from / (over * rate));
      for (let i = 0; i < bit.length && from + i < data.length; i++) data[from + i] += 3 * loud * bit[i] * Math.exp((-i / rate) / 0.004);
    }
  }
  let top = 0;
  for (const v of data) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < data.length; i++) data[i] *= (0.8 / top) * Math.min(1, (data.length - i) / 300);
  return buffer;
}

const made = new Map(); // de regnes ut én gang, og brukes på alle kartene

export class Underlag {
  constructor(sound) {
    this.sound = sound;
    this.hands = {};
    this.last = {};
  }

  // Gjør lydene klare, så det ikke hakker første gang.
  ready(kinds) { for (const k of kinds) this.sounds(k); }

  sounds(kind) {
    if (kind === 'bark') return this.bark();
    if (!made.has(kind)) made.set(kind, Array.from({ length: MANY }, () => strike(this.sound.context, KINDS[kind])));
    return made.get(kind);
  }

  // Stammene i den store jungelen er tatt opp, ikke regnet ut. Til de er hentet, brukes treet.
  bark() {
    if (!made.has('bark')) {
      made.set('bark', null);
      Promise.all(['', '-2', '-3', '-4'].map((n) => load(this.sound.context, `bark-grep${n}`))).then((list) => made.set('bark', Array.from({ length: MANY }, (_, i) => list[i % 4]))).catch(() => made.delete('bark'));
    }
    return made.get('bark') ?? this.sounds('tre');
  }

  // Én av lydene til et underlag, og hvor høyt den skal spilles. Til føttene på monstrene.
  one(kind) { return [this.sounds(kind)[Math.floor(Math.random() * MANY)], LOUD[kind]]; }

  // side er hånden, at er stedet den traff, og force går fra 0 til 1.
  touch(side, kind, at, force, under = false) {
    const { context } = this.sound;
    const way = (this.hands[side] ??= this.sound.way([at.x, at.y, at.z], 1));
    way.positionX.value = at.x;
    way.positionY.value = at.y;
    way.positionZ.value = at.z;
    const list = this.sounds(kind);
    let n = Math.floor(Math.random() * MANY);
    if (n === this.last[side]) n = (n + 1) % MANY;
    this.last[side] = n;
    const source = new AudioBufferSourceNode(context, { buffer: list[n], playbackRate: (under ? 0.6 : 1) * (0.93 + 0.14 * Math.random()) });
    const gain = new GainNode(context, { gain: LOUD[kind] * (0.18 + 0.72 * force) * (under ? 0.6 : 1) });
    source.connect(gain).connect(way);
    source.onended = () => gain.disconnect();
    source.start();
  }
}

// Alle slagene som kan møtes på et kart.
export function underlagOn(bane) {
  if (bane.key === 'ruinbyen') return ['grus', 'betong'];
  if (bane.key === 'oya') return ['sand', 'tre', 'betong'];
  const floors = new Set([...bane.floor].filter(Boolean).map((f) => FLOORS[f] ?? 'betong'));
  return [...new Set([...floors, 'betong', 'tre'])];
}
