// Lyden av den store jungelen. Teppet følger høyden: insekter nederst, fugler i kronene og vind på toppen. Dyrene svarer hverandre, og stilner når du lander tungt.
import { load, play } from './lyd.js';
import { within as between } from './smaatt.js';

// Hvor høyt teppene ligger når de er helt framme. Vinden på toppen er der om natten også, bare lavere.
const BEDS = { 'jun-bakke': 0.9, 'jun-krone': 0.85, 'jun-topp': 0.95, 'jun-natt': 1.05, 'jun-lagune': 0.9 };
const [LOW, MIDDLE, OPEN, TOP] = [3, 9, 15, 22]; // meter over vannet: insektene slutter å råde, fuglene er framme, løvet åpner seg, og bare vinden er igjen
const SHORE = 15;          // så langt fra vannkanten hører du lagunen, i meter
const HUSH = 4.5;          // sekunder insektene er stille etter at noe tungt landet
const FLUSH = 14;          // og så lenge går det minst mellom hver gang en fugl letter
const DEAF = 0.6;          // skinner musikken mer enn dette, holder dyrene munn
const BRUSH = [0.9, 1.6, 0.5]; // hvor nær en plante, i meter, hvor fort, og sekunder mellom hver gang løvet sveiper forbi

// Dyrene og skogen: utgaver, styrke, sekunder mellom hver gang, meter unna og meter opp. answer er den som svarer.
const CALLS = {
  'jun-fugl-a': { many: 4, level: 0.8, wait: [14, 34], far: [12, 24], up: [3, 8], when: 'dag', answer: 'jun-fugl-b' },
  'jun-fugl-b': { many: 4, level: 1, wait: [26, 60], far: [14, 26], up: [3, 8], when: 'dag', answer: 'jun-fugl-a' },
  'jun-nattdyr': { many: 4, level: 1, wait: [30, 80], far: [16, 28], up: [2, 7], when: 'natt', answer: 'jun-nattdyr' },
  'jun-frosk': { many: 4, level: 0.8, wait: [7, 20], far: [5, 12], up: [-1, 0], when: 'natt', low: true },
  'jun-kast': { many: 3, level: 0.9, wait: [28, 70], far: [6, 12], up: [4, 8] },
  'jun-knak': { many: 3, level: 1, wait: [60, 150], far: [18, 30], up: [0, 5] },
  'jun-frukt': { many: 3, level: 0.7, wait: [45, 120], far: [4, 9], up: [0, 2], low: true },
};
const ANSWERS = 0.65;      // så ofte får et rop svar

const near = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));

export class Jungle {
  constructor(sound) {
    this.sound = sound;
    this.beds = {};
    this.last = {};
    this.next = Object.fromEntries(Object.entries(CALLS).map(([name, c]) => [name, between(c.wait) * 0.5]));
    this.hush = this.flushed = this.brushed = 0;
  }

  bed(name) {
    const { context, master } = this.sound;
    const b = this.beds[name] = { gain: new GainNode(context, { gain: 0 }), level: 0 };
    b.gain.connect(master);
    load(context, name).then((buffer) => { if (!this.stopped) b.source = play(context, buffer, name, b.gain); }).catch(() => {});
    return b;
  }

  // Like sterkt hele veien opp, også midt mellom to tepper.
  mix({ x, y, z }, night) {
    const [ground, open] = [1 - near(LOW, MIDDLE, y), near(OPEN, TOP, y)];
    const { lagoon: l } = this.sound.bane;
    const shore = l ? Math.max(0, Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) - 1) * l.rz : SHORE;
    const day = 1 - night;
    const still = this.hush > 0 ? 0.3 : 1;
    return {
      'jun-bakke': Math.sqrt(ground * day) * still,
      'jun-krone': Math.sqrt(near(LOW, MIDDLE, y) * (1 - open) * day),
      'jun-topp': Math.sqrt(open) * (1 - 0.35 * night),
      'jun-natt': Math.sqrt((1 - 0.7 * open) * night) * still,
      'jun-lagune': (1 - near(0, SHORE, shore)) * (1 - near(LOW, OPEN, y)),
    };
  }

  update(delta, at, night) {
    this.hush -= delta;
    this.flushed -= delta;
    const { sound } = this;
    if (this.night !== undefined && night !== this.night && !night) this.say('jun-morgen', 2, [at.x + 6, at.y + 6, at.z - 8], 1);
    this.night = night;
    const mix = this.mix(at, night);
    for (const name in BEDS) {
      const level = BEDS[name] * mix[name] * (1 - 0.6 * sound.shining); // teppet viker for musikken
      const b = this.beds[name] ?? (level > 0.02 ? this.bed(name) : null);
      if (!b || Math.abs(level - b.level) < 0.02) continue;
      b.gain.gain.setTargetAtTime(level, sound.context.currentTime, level < b.level && this.hush > 0 ? 0.25 : 1.4);
      b.level = level;
    }
    this.brush(delta, at);
    if (sound.shining > DEAF || this.hush > 0) return;
    for (const name in CALLS) {
      const c = CALLS[name];
      if ((this.next[name] -= delta) > 0) continue;
      this.next[name] = between(c.wait);
      if (c.when && (c.when === 'natt') !== Boolean(night) || c.low && at.y > MIDDLE) continue;
      this.call(name, at);
      if (!c.answer || Math.random() > ANSWERS) continue;
      this.next[c.answer] = Math.max(this.next[c.answer], 8);
      const wait = between([1.6, 4.5]);
      setTimeout(() => { if (!this.stopped && this.hush <= 0) this.call(c.answer, at, this.turn + Math.PI * between([0.6, 1.4])); }, wait * 1000);
    }
  }

  call(name, at, turn = Math.random() * Math.PI * 2) {
    const c = CALLS[name], far = between(c.far);
    this.turn = turn;
    this.say(name, c.many, [at.x + Math.cos(turn) * far, at.y + between(c.up), at.z + Math.sin(turn) * far], c.level);
  }

  // Aldri den samme utgaven to ganger på rad.
  say(name, many, at, level, rate = 0.96 + 0.08 * Math.random()) {
    let n = 1 + Math.floor(Math.random() * many);
    if (n === this.last[name]) n = 1 + (n % many);
    this.last[name] = n;
    this.sound.from(n > 1 ? `${name}-${n}` : name, at, { level, rate, reach: 5 });
  }

  // Noe tungt landet. Insektene tier, og en fugl letter rett ved deg.
  startle(at, heavy) {
    if (heavy < 0.15) return;
    this.hush = HUSH * (0.5 + 0.5 * heavy);
    if (this.flushed > 0) return;
    this.flushed = FLUSH;
    if (this.night) return;
    const turn = Math.random() * Math.PI * 2;
    this.say('jun-vinge', 4, [at.x + 4 * Math.cos(turn), at.y + 2, at.z + 4 * Math.sin(turn)], 0.9);
  }

  // Du løper gjennom en busk.
  brush(delta, at) {
    const [close, fast, rest] = BRUSH;
    const was = this.was ?? at;
    const speed = Math.hypot(at.x - was.x, at.z - was.z) / Math.max(delta, 0.001);
    this.was = { x: at.x, z: at.z };
    this.brushed -= delta;
    const plants = this.sound.bane.scenery?.thicket?.plants;
    if (!plants || this.brushed > 0 || speed < fast || speed > 25) return;
    this.cells ??= plants.reduce((all, p) => { const key = `${Math.floor(p.x / 3)},${Math.floor(p.z / 3)}`; all.get(key)?.push(p) ?? all.set(key, [p]); return all; }, new Map());
    const [i, j] = [Math.floor(at.x / 3), Math.floor(at.z / 3)];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const p of this.cells.get(`${i + a},${j + b}`) ?? []) {
      if (p === this.leaf || Math.hypot(p.x - at.x, p.z - at.z) > close || at.y - p.y > 2.4) continue;
      this.leaf = p;
      this.brushed = rest;
      this.say('lov-sveip', 4, [p.x, at.y - 0.5, p.z], Math.min(1.1, 0.35 + 0.12 * speed), 0.88 + 0.26 * Math.random());
      return;
    }
  }

  stop() {
    this.stopped = true;
    for (const b of Object.values(this.beds)) { b.source?.stop(); b.gain.disconnect(); }
  }
}
