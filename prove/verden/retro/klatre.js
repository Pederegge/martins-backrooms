// Kiki Up: Kiki klatrer av seg selv opp mellom to trær. Trykk for å hoppe over til det andre, og trykk i lufta for å snu.
// Torner og vepsebol må du unna. Ildfluene gir poeng, og med ti av dem tåler du ett uhell.
import { C, Pixels, dice, drawApe } from './piksler.js';
import { STAND, sulk } from './aper.js';
import { clamp } from '../smaatt.js';

const STEP = 1 / 60;
const [WIDE, HIGH] = [192, 256];
const [LEFT, RIGHT] = [38, WIDE - 38];  // der hun henger på hver side
const FOOT = 176;                       // så langt nede på skjermen er hun
const SPEED = [58, 150];                // punkter i sekundet: først, og på det meste
const RAMP = 95;                        // sekunder til det går så fort som det kan
const LEAP = 0.42;                      // sekunder over
const METRE = 16;                       // punkter i en meter
const GLOW = 10;                        // ildfluer til et skjold

export const KIKI = { colours: ['#2a0c20', '#ec7fb0', '#ffb8d4', '#b04c84', '#fbe0c8', '#e8a08c', '#ffd23e', '#d8902c'], hat: 'tuft', big: 1.1 };

let bark = null;

// Et stykke stamme som gjentas oppover.
function trunk() {
  const s = new Pixels(30, 64);
  s.rect(0, 0, 30, 64, C.bark);
  s.rect(0, 0, 30, 64, C.brown);
  const random = dice(3);
  s.rect(24, 0, 6, 64, C.bark);
  s.rect(0, 0, 2, 64, C.bark);
  for (let i = 0; i < 26; i++) { const [x, y, h] = [2 + random() * 24, random() * 64, 4 + random() * 12]; for (let j = 0; j < h; j++) s.data[(Math.floor(y + j) % 64) * 30 + Math.floor(x)] = i % 3 ? C.bark : C.clay; }
  return s.data;
}

export class Climb {
  static title = 'KIKI UP';
  static key = 'klatre';
  static help = ['TAP TO JUMP', 'AGAIN TO TURN'];

  constructor({ seed = 1, say = () => {} } = {}) {
    Object.assign(this, { say, random: dice(seed), score: 0, time: 0, over: false, wait: 0, up: 0, bugs: 0, glow: 0, safe: 0, side: 0, x: LEFT, leap: null, things: [], next: 190, was: true, bits: [], shouts: [], shake: 0, fall: 0 });
    while (this.next < HIGH * 2) this.grow();
  }

  dress(screen) { screen.dress(0, KIKI.colours); }

  get speed() { return SPEED[0] + (SPEED[1] - SPEED[0]) * (1 - Math.exp(-this.time / (RAMP * 0.45))); }

  // Legger ut det neste stykket oppover. Det er alltid en vei forbi: aldri noe farlig på begge sider samtidig.
  grow() {
    const { random, things, next } = this;
    const hard = Math.min(1, next / 9000);
    const side = random() < 0.5 ? 0 : 1;
    const bug = (at, y) => things.push({ kind: 'bug', x: at, y, t: random() * 6 });
    const roll = random();
    const free = side ? LEFT : RIGHT;
    if (roll < 0.5 - hard * 0.12) {
      const n = 1 + Math.floor(random() * (1 + hard * 2.4));
      for (let i = 0; i < n; i++) things.push({ kind: 'thorn', side, x: side ? RIGHT + 9 : LEFT - 9, y: next + i * 15 });
      for (let i = 0; i < 3; i++) bug(free, next - 12 + i * 15);
      this.next += n * 15 + 74 + (1 - hard) * 44;
    } else if (roll < 0.72) {
      // Et vepsebol på den ene siden, og en veps som flyr fram og tilbake foran det.
      things.push({ kind: 'nest', side, x: side ? RIGHT + 4 : LEFT - 4, y: next });
      if (hard > 0.12) things.push({ kind: 'wasp', x: WIDE / 2, y: next + 62, t: random() * 6, wide: 24 + hard * 14 });
      bug(free, next - 8); bug(free, next + 8);
      this.next += 128 + (1 - hard) * 34;
    } else {
      for (let i = 0; i < 5; i++) bug(side ? RIGHT - ((RIGHT - LEFT) * i) / 4 : LEFT + ((RIGHT - LEFT) * i) / 4, next + i * 12);
      this.next += 104;
    }
  }

  step(pad = {}) {
    this.time += STEP;
    this.shake = Math.max(0, this.shake - STEP);
    this.safe = Math.max(0, this.safe - STEP);
    this.bits = this.bits.filter((b) => { b.left -= STEP; b.x += b.vx * STEP; b.y += b.vy * STEP; b.vy -= 200 * STEP; return b.left > 0; });
    this.shouts = this.shouts.filter((b) => (b.left -= STEP) > 0);
    if (this.over) { this.wait += STEP; this.fall += STEP; return; }
    const press = Boolean(pad.a || pad.b || pad.touch);
    const tap = press && !this.was;
    this.was = press;
    this.up += this.speed * STEP;
    if (tap) {
      // I lufta snur hun og bruker like lang tid tilbake som hun har brukt.
      if (this.leap) { if (!this.leap.turned) { this.leap = { from: 1 - this.leap.from, time: LEAP - this.leap.time, turned: true }; this.say('lob'); } } else { this.leap = { from: this.side, time: 0, turned: false }; this.say('jump'); }
    }
    if (this.leap) {
      this.leap.time += STEP;
      const t = clamp(this.leap.time / LEAP, 0, 1);
      const u = this.leap.from ? 1 - t : t;
      this.x = LEFT + (RIGHT - LEFT) * u;
      if (t === 1) { this.side = 1 - this.leap.from; this.leap = null; this.say('bounce'); }
    } else this.x = this.side ? RIGHT : LEFT;
    while (this.next < this.up + HIGH * 1.6) this.grow();
    const me = { x: this.x, y: this.up + 17 };
    this.things = this.things.filter((o) => {
      if (o.kind === 'wasp') o.x = WIDE / 2 + Math.sin(this.time * 1.9 + o.t) * o.wide;
      if (o.y < this.up - 110) return false;
      const [dx, dy] = [Math.abs(o.x - me.x), Math.abs(o.y - me.y)];
      if (o.kind === 'bug') {
        if (dx > 17 || dy > 20) return true;
        this.bugs++;
        this.score += 5;
        this.say('fluer');
        this.puff(o.x, o.y, C.lime, 4);
        if (++this.glow >= GLOW) { this.glow = GLOW; if (!this.lit) { this.lit = true; this.say('charge'); this.shout('GLOWING!', C.lime); } }
        return false;
      }
      const near = { thorn: [16, 15], nest: [18, 17], wasp: [14, 15] }[o.kind];
      if (dx > near[0] || dy > near[1] || this.safe > 0) return true;
      this.puff(me.x, me.y, C.coral, 14);
      this.shake = 0.35;
      if (this.lit) { this.lit = false; this.glow = 0; this.safe = 1.3; this.say('guard'); this.shout('LUCKY!', C.white); return false; }
      this.over = true;
      this.say('ko');
      return true;
    });
    const metres = Math.floor(this.up / METRE);
    if (metres !== this.metres) { this.score += metres - (this.metres ?? 0); this.metres = metres; if (metres && metres % 100 === 0) { this.shout(`${metres} METRES`, C.gold); this.say('point'); } }
  }

  shout(words, c) { this.shouts.push({ words, c, left: 1.2 }); }

  puff(x, y, c, n) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: (this.random() - 0.5) * 150, vy: (this.random() - 0.3) * 150, left: 0.3 + this.random() * 0.4, c }); }

  // Boten hopper når noe farlig kommer på hennes side, og av og til for ildfluene.
  think(mind, wits = 0.75) {
    if (this.over) return {};
    mind.rest = (mind.rest ?? 0) - STEP;
    if (mind.rest > 0 || this.leap) return {};
    const ahead = (o) => o.y - this.up - 17;
    const bad = this.things.find((o) => (o.kind === 'thorn' || o.kind === 'nest') && o.side === this.side && ahead(o) > 0 && ahead(o) < this.speed * (0.5 + 0.25 * wits));
    if (!bad) return {};
    mind.rest = 0.3;
    return this.random() < 0.9 + wits * 0.1 ? { a: true } : {};
  }

  // --- Bildet ---

  draw(s) {
    s.dx = s.dy = 0;
    const { up } = this;
    // Fra jungelen i skumringen til stjernene, etter hvor høyt hun er.
    const high = Math.min(1, up / 6500);
    const [low, top] = high < 0.33 ? [C.moss, C.deep] : high < 0.66 ? [C.plum, C.dusk] : [C.dusk, C.night];
    s.clear(top);
    s.dither(30, 0, WIDE - 60, HIGH, low, (u, v) => v * 0.8 - 0.15);
    if (high > 0.4) for (let i = 0; i < 26; i++) s.dot(32 + ((i * 53) % 128), (i * 37 + up * 0.08) % HIGH, i % 4 ? C.grey : C.white);
    // Greiner og løv lenger bak går saktere.
    for (let i = 0; i < 7; i++) { const y = ((i * 71 + up * 0.35) % (HIGH + 80)) - 40; const x = i % 2 ? 54 : WIDE - 54; s.disc(x, y, 17, top); s.disc(x + (i % 2 ? 14 : -14), y + 7, 12, top); s.disc(x - 3, y - 4, 8, low); }
    if (this.shake > 0) { s.dx = Math.round(Math.sin(this.time * 70) * this.shake * 9); s.dy = Math.round(Math.cos(this.time * 60) * this.shake * 7); }
    bark ??= trunk();
    for (let y = 0; y < HIGH; y++) {
      const row = (((y - Math.floor(up)) % 64) + 64) % 64;
      for (let i = 0; i < 26; i++) { s.data[y * WIDE + i] = bark[row * 30 + i]; s.data[y * WIDE + WIDE - 1 - i] = bark[row * 30 + i]; }
      s.data[y * WIDE + 26] = s.data[y * WIDE + WIDE - 27] = C.black;
    }
    const Y = (y) => FOOT - (y - up);
    for (const o of this.things) if (Y(o.y) > -20 && Y(o.y) < HIGH + 20) this.thing(s, o, Y(o.y));
    this.kiki(s);
    for (const b of this.bits) s.rect(b.x, Y(b.y), 2, 2, b.c);
    s.dx = s.dy = 0;
    s.rect(0, 0, WIDE, 24, C.ink);
    s.rect(0, 24, WIDE, 1, C.black);
    s.text(this.score, 6, 5, C.white, { size: 2, shadow: C.black });
    s.text(`${this.metres ?? 0} M`, WIDE - 6, 3, C.gold, { align: 'right' });
    for (let i = 0; i < GLOW; i++) s.rect(WIDE - 7 - (GLOW - i) * 6, 14, 5, 5, i < this.glow ? (this.lit && this.time % 0.8 < 0.4 ? C.white : C.lime) : C.slate);
    for (const b of this.shouts) s.text(b.words, WIDE / 2, 78 - (1.2 - b.left) * 14, b.c, { size: 2, align: 'center', shadow: C.black });
    if (this.over && this.wait > 0.5) { s.rect(0, 110, WIDE, 34, C.ink); s.text('OUCH!', WIDE / 2, 116, C.gold, { size: 3, align: 'center', shadow: C.wine }); }
  }

  thing(s, o, y) {
    const { time } = this;
    if (o.kind === 'bug') { const [x, v] = [o.x + Math.sin(time * 3 + o.t) * 2, y + Math.cos(time * 4 + o.t) * 2]; s.disc(x, v, 4.5, C.moss); s.disc(x, v, 3, C.lime); s.rect(x - 1, v - 1, 2, 2, C.white); return; }
    if (o.kind === 'thorn') {
      const way = o.side ? -1 : 1;
      const root = o.side ? WIDE - 26 : 25;
      for (let i = 0; i < 17; i++) { const h = 7 * (1 - i / 17); s.rect(root + way * i, y - h - 1, 1, h * 2 + 2, C.black); if (h > 1) { s.rect(root + way * i, y - h, 1, h * 2, C.wine); s.rect(root + way * i, y - h, 1, h, C.red); } }
      return;
    }
    if (o.kind === 'nest') { s.disc(o.x, y, 14.5, C.black); s.disc(o.x, y, 13, C.amber); for (let i = -2; i < 3; i++) s.rect(o.x - 12 + Math.abs(i) * 2, y + i * 5, 24 - Math.abs(i) * 4, 1, C.brown); s.disc(o.x + (o.side ? -4 : 4), y + 3, 3.4, C.black); s.disc(o.x - 4, y - 6, 2.5, C.gold); return; }
    // vepsen
    const beat = Math.floor(time * 20) % 2 ? 6 : 3;
    s.disc(o.x - 2, y - 7, beat, C.sky); s.disc(o.x + 4, y - 7, beat, C.white);
    s.disc(o.x, y, 7, C.black); s.disc(o.x, y, 5.6, C.gold); s.rect(o.x - 1, y - 5, 2, 11, C.black); s.rect(o.x + 3, y - 3, 1, 7, C.black);
    s.rect(o.x - 5, y - 2, 2, 2, C.black); s.line(o.x + 6, y, o.x + 10, y + 1, C.black);
  }

  kiki(s) {
    const { time, leap, side } = this;
    if (this.safe > 0 && time % 0.3 < 0.12) return;
    const y = FOOT + (this.over ? -60 * Math.min(0.5, this.fall) + 420 * this.fall ** 2 : 0);
    if (this.lit) { s.disc(this.x, y - 20, 22, C.moss); }
    if (this.over) { drawApe(s, 0, this.x, y, 1, { ...sulk(time), face: 'hurt' }, KIKI, { size: 0.86, spin: this.fall * 5 }); return; }
    if (leap) { const way = leap.from ? -1 : 1; drawApe(s, 0, this.x, y, way, { hip: [-2, 17], chest: [3, 27], head: [7, 37], handF: [19, 33], handB: [17, 24], footF: [-11, 11], footB: [-9, 6], tail: -3, face: 'glad' }, KIKI, { size: 0.86 }); return; }
    const t = Math.sin(this.up * 0.16);
    const way = side ? 1 : -1;
    drawApe(s, 0, this.x, y, way, { ...STAND, hip: [2, 13], chest: [2.5, 25], head: [3, 37], handF: [13, 36 + t * 8], handB: [12, 34 - t * 8], footF: [11, 7 - t * 5], footB: [10, 6 + t * 5], tail: t * 2 }, KIKI, { size: 0.86 });
  }
}

export function climber(s, x, y, time) {
  s.dress(1, KIKI.colours);
  s.rect(x + 22, y - 26, 16, 52, C.black);
  s.rect(x + 23, y - 26, 14, 52, C.brown);
  for (let i = 0; i < 6; i++) s.rect(x + 25 + (i % 3) * 4, y - 24 + ((i * 17 + time * 20) % 46), 1, 7, C.bark);
  const t = Math.sin(time * 7);
  drawApe(s, 1, x + 12, y + 20, 1, { ...STAND, hip: [2, 13], chest: [2.5, 25], head: [3, 37], handF: [13, 36 + t * 8], handB: [12, 34 - t * 8], footF: [11, 7 - t * 5], footB: [10, 6 + t * 5], tail: t * 2 }, KIKI, { size: 0.8 });
  for (let i = 0; i < 3; i++) { const [u, v] = [x - 26 + i * 12, y + 10 - i * 13]; s.disc(u, v + Math.sin(time * 4 + i) * 2, 3, C.lime); s.dot(u, v, C.white); }
}
