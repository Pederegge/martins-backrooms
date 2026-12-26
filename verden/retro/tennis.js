// Tennis sett fra siden, oppe i trekronene. Ballen går i bue over et nett, slik det aller første tennisspillet på en skjerm gjorde.
// Spillet regner i faste skritt på en sekstidel, og bruker bare knappene og sitt eget frø. Derfor blir det likt overalt der det får de samme knappene.
import { C, H, Pixels, W, blend, dice, drawApe, widthOf } from './piksler.js';
import { STAND, cheer, idle, leap, lookOf, run, sulk } from './aper.js';

const STEP = 1 / 60;
const GROUND = 164;           // her er planken de står på
const NET = [W / 2, 25];      // midten og høyden
const EDGE = [12, W - 12];    // banens to ender
const NEAR = 13;              // så nær nettet kan de gå
const PULL = 230;             // tyngden, i punkter
const RUN = 112;              // punkter i sekundet
const JUMP = 128;
const SIZE = 0.86;
const SWING = [0.24, 0.42];   // så lenge kan slaget treffe, og så lenge varer det
const REACH = 25;             // så langt til siden når racketen
const HIGH = 62;              // og så høyt
const WIN = 5;                // poeng for å vinne
const SERVE = 9;              // sekunder før serven går av seg selv

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let scenery = null;

export class Tennis {
  static title = 'TREETOP TENNIS';
  static help = ['A HIT', 'B LOB', 'UP JUMP'];

  // sides er de to spillerne, { name, ape }. say får navnet på det som skjer, så konsollen kan lage lyd.
  constructor({ seed = 1, sides, say = () => {} }) {
    Object.assign(this, { sides, say, random: dice(seed), score: [0, 0], time: 0, over: null, best: 0, rally: 0, shake: 0, bits: [], shout: null });
    this.men = [0, 1].map((side) => ({ side, x: 0, y: 0, vx: 0, vy: 0, way: side ? -1 : 1, far: 0, swing: 9, hit: false, was: {}, kind: 'a' }));
    this.serve(this.random() < 0.5 ? 0 : 1);
  }

  dress(screen) { this.sides.forEach((s, i) => screen.dress(i, lookOf(s.ape).colours)); }

  home(side) { return side ? W - 52 : 52; }

  serve(side) {
    this.server = side;
    this.state = 'serve';
    this.wait = 0;
    this.men.forEach((m) => { m.goal = this.home(m.side); });
    this.ball = { x: 0, y: 0, vx: 0, vy: 0, trail: [] };
    this.last = side;
    this.bounces = 0;
    this.rally = 0;
  }

  step(pads) {
    this.time += STEP;
    this.shake = Math.max(0, this.shake - STEP);
    this.bits = this.bits.filter((b) => { b.left -= STEP; b.x += b.vx * STEP; b.y += b.vy * STEP; b.vy -= 160 * STEP; return b.left > 0; });
    if (this.shout && (this.shout.left -= STEP) <= 0) this.shout = null;
    this.men.forEach((m, i) => this.move(m, this.state === 'over' ? {} : pads[i] ?? {}));
    const { ball } = this;
    if (this.state === 'serve') {
      const m = this.men[this.server];
      this.wait += STEP;
      ball.x = m.x + m.way * 9;
      ball.y = 24 + 2 * Math.sin(this.time * 6);
      if (this.wait > 0.5 && (m.pressed || this.wait > SERVE)) { m.swing = 0; m.hit = true; this.strike(m, m.pressed ?? 'a', pads[this.server] ?? {}, true); }
    } else if (this.state === 'rally') this.fly(pads);
    else if (this.state === 'point') {
      this.fall();
      if ((this.wait += STEP) > 1.5) { if (this.score.some((s) => s >= WIN)) this.finish(); else this.serve(this.loser); }
    } else this.wait += STEP;
  }

  move(m, pad) {
    const edge = (k) => Boolean(pad[k]) && !m.was[k];
    m.pressed = edge('a') || edge('c') ? 'a' : edge('b') ? 'b' : null;
    const jumps = pad.y > 0.5 && !(m.was.y > 0.5);
    m.was = { a: pad.a, b: pad.b, c: pad.c, y: pad.y };
    const pace = this.state === 'serve' && this.wait < 0.5 ? 0 : pad.x ?? 0;
    m.vx += (pace * RUN * (m.swing < SWING[0] ? 0.55 : 1) - m.vx) * Math.min(1, STEP * (m.y > 0 ? 5 : 16));
    if (this.state === 'point' || (this.state === 'serve' && this.wait < 0.5)) m.vx = clamp((m.goal ?? m.x) - m.x, -1, 1) * RUN * 0.9 * (this.state === 'point' ? 0 : 1);
    const [low, high] = m.side ? [NET[0] + NEAR, EDGE[1] - 4] : [EDGE[0] + 4, NET[0] - NEAR];
    if (!m.x) m.x = this.home(m.side);
    m.x = clamp(m.x + m.vx * STEP, low, high);
    m.far += Math.abs(m.vx) * STEP;
    if (jumps && m.y <= 0 && this.state === 'rally') { m.vy = JUMP; this.say('jump', { side: m.side }); }
    m.vy -= PULL * 1.5 * STEP;
    m.y = Math.max(0, m.y + m.vy * STEP);
    if (!m.y) m.vy = Math.max(0, m.vy);
    m.swing += STEP;
    if (m.pressed && m.swing > SWING[1] * 0.8 && this.state === 'rally') Object.assign(m, { swing: 0, hit: false, kind: m.pressed }) && this.say('swing', { side: m.side });
  }

  fly(pads) {
    const { ball } = this;
    for (const m of this.men) {
      if (m.swing > SWING[0] || m.hit || this.last === m.side || (ball.x < NET[0]) === Boolean(m.side)) continue;
      const ahead = (ball.x - m.x) * m.way;
      const up = ball.y - m.y;
      if (ahead > -12 && ahead < REACH && up > -4 && up < HIGH) { m.hit = true; this.strike(m, m.kind, pads[m.side] ?? {}, false, ahead); break; }
    }
    this.fall();
  }

  // Slår ballen. Hvor den lander, bestemmes av styrekorset, og hvor fort den går, av hvor godt den ble truffet.
  strike(m, kind, pad, serve, ahead = 9) {
    const { ball, random } = this;
    const forward = (pad.x ?? 0) * m.way;
    const sweet = !serve && Math.abs(ahead - 9) < 6;
    const smash = !serve && kind === 'a' && ball.y > 42;
    let deep = 74 + 32 * forward + (random() - 0.5) * (sweet ? 8 : 26);
    let time = kind === 'b' ? 1.5 : smash ? 0.52 : 1.04 - 0.1 * Math.max(0, forward);
    if (!serve) time *= Math.max(0.5, 0.967 ** this.rally) * (sweet && kind === 'a' ? 0.92 : 1);
    if (kind === 'b') deep += 14;
    const to = NET[0] + m.way * clamp(deep, 26, 108);
    // Går den i nettet, får den litt mer tid og dermed en høyere bue.
    for (let i = 0; i < 14; i++) {
      ball.vx = (to - ball.x) / time;
      ball.vy = (PULL * time) / 2 - ball.y / time;
      const t = (NET[0] - ball.x) / ball.vx;
      if (ball.y + ball.vy * t - (PULL * t * t) / 2 > NET[1] + 5) break;
      time *= 1.07;
    }
    this.last = m.side;
    this.state = 'rally';
    this.bounces = 0;
    this.rally++;
    this.best = Math.max(this.best, this.rally);
    this.aim = null;
    this.burst(ball.x, ball.y, smash ? 14 : sweet ? 8 : 4, smash ? C.red : sweet ? C.gold : C.white);
    if (smash) { this.shake = 0.18; this.yell('SMASH!', C.red, 0.6); } else if (sweet && !serve && this.rally > 2) this.yell('NICE', C.gold, 0.4, ball.x, GROUND - ball.y - 22);
    this.say(smash ? 'smash' : kind === 'b' ? 'lob' : 'hit', { side: m.side, sweet });
  }

  fall() {
    const { ball } = this;
    const from = ball.x;
    ball.vy -= PULL * STEP;
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    ball.trail.unshift([ball.x, ball.y]);
    ball.trail.length = Math.min(ball.trail.length, 7);
    if ((from - NET[0]) * (ball.x - NET[0]) <= 0 && ball.y < NET[1]) { ball.x = from; ball.vx *= -0.12; this.say('net'); }
    if (ball.y > 2.5 || ball.vy > 0) { if (this.state === 'rally' && (ball.x < -20 || ball.x > W + 20)) this.point(this.bounces ? this.last : 1 - this.last); return; }
    ball.y = 2.5;
    ball.vy *= -0.74;
    ball.vx *= 0.82;
    if (this.state !== 'rally') { if (ball.vy > 14) this.say('bounce', { x: ball.x }); return; }
    this.burst(ball.x, 1, 3, C.sand);
    this.say('bounce', { x: ball.x });
    const mine = (ball.x < NET[0]) === (this.last === 0);
    if (!this.bounces && (mine || ball.x < EDGE[0] - 4 || ball.x > EDGE[1] + 4)) { this.yell(mine ? 'NET' : 'OUT', C.white, 1); this.point(1 - this.last); return; }
    if (++this.bounces > 1) this.point(this.last);
  }

  point(side) {
    this.score[side]++;
    this.loser = 1 - side;
    this.state = 'point';
    this.wait = 0;
    this.men[side].glad = this.time + 1.4;
    this.men[1 - side].sad = this.time + 1.4;
    if (!this.shout || this.shout.words !== 'OUT') this.yell(this.rally > 9 ? `RALLY ${this.rally}!` : `POINT ${this.sides[side].name}`, C.gold, 1.3);
    this.say('point', { side, rally: this.rally });
  }

  finish() {
    this.state = 'over';
    this.wait = 0;
    this.over = this.score[0] > this.score[1] ? 0 : 1;
    this.men[this.over].glad = this.men[1 - this.over].sad = Infinity;
    this.say('win', { side: this.over });
  }

  // Det en seier er verdt: poengene du vant med, og det lengste ballvekslingen.
  worth(side) { return this.score[side] * 100 - this.score[1 - side] * 50 + this.best * 10; }

  yell(words, colour, left, x = W / 2, y = 62) { this.shout = { words, colour, left, x: clamp(x, 40, W - 40), y }; }

  burst(x, y, n, colour) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: (this.random() - 0.5) * 120, vy: this.random() * 90, left: 0.2 + this.random() * 0.25, colour }); }

  // --- Boten. Den ser det du ser, bruker litt tid på å skjønne hvor ballen kommer, og bommer av og til ---

  // memory er boten sin egen, og skill går fra 0 til 1. Svarer med knappene den holder.
  think(side, memory, skill, random = Math.random) {
    const m = this.men[side];
    const { ball } = this;
    const pad = { x: 0, y: 0, a: false, b: false };
    memory.time = (memory.time ?? 0) + STEP;
    if (this.state === 'serve' && this.server === side) {
      memory.serve ??= 0.9 + random() * 0.9;
      pad.x = memory.aim ?? 0;
      if (this.wait > memory.serve) { pad.a = true; memory.serve = undefined; memory.aim = random() * 1.4 - 0.7; }
      return pad;
    }
    const go = (x, slack = 3) => { const d = x - m.x; pad.x = Math.abs(d) < slack ? 0 : clamp(d / 12, -1, 1); };
    if (this.state !== 'rally' || this.last === side) {
      memory.plan = null;
      if (this.state === 'rally') go(this.home(side) + m.way * 4, 8);
      return pad;
    }
    if (!memory.plan) {
      const wild = (random() + random() + random() - 1.5) * 1.3;
      memory.plan = { from: memory.time + 0.34 - 0.26 * skill + random() * 0.12, off: wild * (27 - 17 * skill) * (1 + 0.05 * this.rally), late: (random() - 0.5) * (0.2 - 0.15 * skill), lazy: random() < 0.2 * (1 - skill) ** 1.5, lob: random() < 0.22, way: random() < 0.3 + 0.4 * skill ? this.gapFor(side) : random() * 2 - 1, leap: random() < 0.15 + 0.5 * skill };
    }
    const { plan } = memory;
    if (memory.time < plan.from) return pad;
    // Der ballen er på vei ned igjen etter spretten, er det lettest å slå.
    const { x, soon } = this.where(side);
    go(clamp(x - m.way * 9 + plan.off, 4, W - 4));
    const ahead = (ball.x - m.x) * m.way;
    const up = ball.y - m.y;
    const ripe = this.bounces ? up < 34 || ball.vy < 0 : up < HIGH - 6 && ball.vy < 0 && ball.y > 30 && plan.leap;
    if (!this.bounces && plan.leap && ball.vy < 0 && ball.y > 50 && ball.y < 84 && Math.abs(ahead - 9) < 14) pad.y = 1;
    if (!plan.lazy && ripe && ahead > -8 && ahead < REACH - 4 + plan.late * 40 && soon) { pad[plan.lob && ball.y < 40 ? 'b' : 'a'] = true; pad.x = plan.way * m.way; }
    return pad;
  }

  // Dit den andre har lengst å løpe: kort eller langt.
  gapFor(side) {
    const foe = this.men[1 - side];
    return Math.abs(foe.x - NET[0]) > 72 ? -0.9 : 0.9;
  }

  // Hvor ballen er når den er i passe høyde etter å ha sprettet på denne siden.
  where(side) {
    const b = { ...this.ball };
    let n = this.bounces;
    for (let i = 0; i < 180; i++) {
      b.vy -= PULL * STEP;
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      if (b.y < 2.5 && b.vy < 0) { if (n++) break; b.y = 2.5; b.vy *= -0.74; b.vx *= 0.82; }
      if (n && b.vy < 20 && (b.x < NET[0]) === !side) break;
    }
    return { x: b.x, soon: true };
  }

  // --- Bildet ---

  draw(screen) {
    scenery ??= paintScenery();
    screen.stamp(scenery);
    const { time, ball } = this;
    screen.dx = this.shake ? Math.round(2 * Math.sin(time * 90)) : 0;
    const loud = this.state === 'point' || this.state === 'over';
    // Publikum på grenene. De hopper når det blir poeng, og følger ballen med blikket.
    for (const [i, [x, y]] of CROWD.entries()) head(screen, x, y - (loud ? Math.abs(Math.sin(time * 9 + i)) * 4 : 0), CROWDS[i % CROWDS.length], Math.sign(ball.x - x));
    screen.rect(NET[0] - 1, GROUND - NET[1], 3, NET[1], C.cream);
    for (let y = GROUND - NET[1] + 3; y < GROUND; y += 4) for (let x = -5; x < 6; x += 3) screen.dot(NET[0] + x + ((y >> 2) & 1), y, C.sand);
    screen.rect(NET[0] - 6, GROUND - NET[1], 13, 2, C.white);
    for (const m of this.men) screen.rect(m.x - 10 + m.y * 0.1, GROUND + 2, 20 - m.y * 0.2, 2, C.bark);
    if (this.state !== 'over') screen.rect(ball.x - 3, GROUND + 2, 6, 1, C.bark);
    for (const m of this.men) drawApe(screen, m.side, m.x, GROUND + 2 - m.y, m.way, this.pose(m), lookOf(this.sides[m.side].ape), { size: SIZE });
    ball.trail.forEach(([x, y], i) => { if (this.state === 'rally' && i % 2) screen.disc(x, GROUND - y, 1.5, i < 4 ? C.lime : C.leaf); });
    if (this.state !== 'over') { screen.disc(ball.x, GROUND - ball.y, 4.2, C.ink); screen.disc(ball.x, GROUND - ball.y, 3.2, C.lime); screen.dot(ball.x - 1, GROUND - ball.y - 1, C.white); }
    for (const b of this.bits) screen.rect(b.x, GROUND - b.y, 2, 2, b.colour);
    screen.dx = 0;
    this.board(screen);
    const { shout } = this;
    if (shout?.y === 62) screen.rect(W / 2 - widthOf(shout.words, 2) / 2 - 7, 56, widthOf(shout.words, 2) + 14, 26, C.ink);
    if (shout) screen.text(shout.words, shout.x, shout.y, shout.colour, { size: shout.y === 62 ? 2 : 1, align: 'center', shadow: C.ink });
    if (this.state === 'serve' && this.sides[this.server].human && this.wait > 0.5 && time % 0.8 < 0.55) screen.text('PRESS A', this.home(this.server), 92, C.white, { align: 'center', shadow: C.ink });
  }

  board(screen) {
    for (const side of [0, 1]) {
      const x = side ? W - 100 : 4;
      screen.rect(x, 4, 96, 15, C.ink);
      screen.text(this.sides[side].name, side ? x + 92 : x + 4, 8, C.white, { align: side ? 'right' : 'left' });
      for (let i = 0; i < WIN; i++) screen.rect(side ? x + 5 + i * 7 : x + 59 + i * 7, 8, 5, 7, i < this.score[side] ? C.gold : C.slate);
    }
  }

  pose(m) {
    const { time } = this;
    if (m.glad > time) return cheer(time + m.side);
    if (m.sad > time) return sulk(time);
    let body = m.y > 0 ? leap(m.vy) : Math.abs(m.vx) > 12 ? run(m.far * 0.16, Math.sign(m.vx) * m.way) : idle(time + m.side);
    body = { ...body, handF: [11, 25 + Math.sin(time * 5)], racket: 1.1 };
    if (m.swing < SWING[1]) {
      const t = m.swing / SWING[1];
      const from = { ...body, handF: [-8, 30], chest: [body.chest[0] - 1, body.chest[1]], racket: 2.7 };
      const to = { ...body, handF: m.kind === 'b' ? [11, 42] : [16, 31], chest: [body.chest[0] + 3, body.chest[1] - 1], racket: m.kind === 'b' ? 1.5 : -0.1 };
      body = t < 0.12 ? from : t < 0.45 ? blend(from, to, (t - 0.12) / 0.33) : blend(to, body, (t - 0.45) / 0.55);
      body.face = 'angry';
    }
    return body;
  }
}

const CROWD = [[22, 112], [38, 109], [55, 113], [84, 100], [101, 98], [153, 99], [170, 101], [200, 112], [217, 108], [235, 112]];
const CROWDS = [[C.brown, C.sand], [C.blue, C.cream], [C.clay, C.cream], [C.grey, C.white], [C.plum, C.peach]];

export function head(screen, x, y, [fur, skin], gaze = 0) {
  screen.disc(x, y, 5, C.ink);
  screen.rect(x - 7, y - 1, 14, 3, C.ink);
  screen.rect(x - 6, y - 1, 12, 2, skin);
  screen.disc(x, y, 4, fur);
  screen.rect(x - 3 + gaze, y - 1, 6, 4, skin);
  screen.dot(x - 2 + gaze, y, C.ink);
  screen.dot(x + 1 + gaze, y, C.ink);
}

// Solnedgang over jungelen, og planken de spiller på.
function paintScenery() {
  const s = new Pixels();
  const random = dice(7);
  const bands = [C.dusk, C.plum, C.rose, C.coral, C.peach, C.cream];
  bands.forEach((c, i) => {
    s.rect(0, i * 20, W, 21, c);
    if (i) s.dither(0, i * 20 - 10, W, 12, c, (_, v) => v);
  });
  s.rect(0, 120, W, H - 120, C.cream);
  s.disc(176, 84, 23, C.gold);
  s.disc(176, 84, 20, C.cream);
  for (let i = 0; i < 26; i++) s.dot(random() * W, random() * 34 + 20, C.cream);
  for (const [x, y, w] of [[30, 44, 44], [96, 30, 30], [214, 40, 36]]) for (let k = 0; k < 3; k++) s.rect(x - w / 2 + k * 5, y + k * 3, w - k * 7, 3, [C.coral, C.peach, C.peach][k]);
  // Åsene og trærne bakerst, lag for lag.
  const ridge = (y, tall, c, seed, rough) => { const r = dice(seed); let h = 0; for (let x = 0; x < W; x += 6) { h += (r() - 0.5) * rough; h = Math.max(-tall, Math.min(tall, h)); s.disc(x, y + h, 9, c); s.rect(x - 9, y + h, 18, H - y, c); } };
  ridge(108, 8, C.plum, 3, 8);
  ridge(120, 7, C.dusk, 5, 9);
  ridge(133, 5, C.deep, 9, 8);
  // Grenene publikum sitter på, og to store stammer.
  for (const [x, w, y] of [[0, 72, 118], [186, 70, 118], [72, 42, 105], [142, 42, 105]]) { s.rect(x, y, w, 5, C.bark); s.rect(x, y, w, 2, C.brown); for (let k = 0; k < w; k += 7) s.disc(x + k, y + 6 + (k % 3), 4, k % 2 ? C.moss : C.leaf); }
  for (const x of [0, W - 9]) { s.rect(x, 20, 9, H - 20, C.bark); s.rect(x + 2, 20, 2, H - 20, C.brown); }
  for (let i = 0; i < 46; i++) { const left = i % 2; const x = (left ? 0 : W) + (random() - 0.5) * 60; const y = 28 + random() * 20; s.disc(x, y, 6 + random() * 5, [C.deep, C.moss, C.leaf][i % 3]); }
  // Planken.
  s.rect(0, GROUND, W, 14, C.clay);
  s.rect(0, GROUND, W, 2, C.sand);
  s.rect(0, GROUND + 9, W, 5, C.rust);
  for (let x = 0; x < W; x += 32) { s.rect(x, GROUND + 2, 1, 12, C.rust); s.dot(x + 3, GROUND + 5, C.bark); s.dot(x + 29, GROUND + 5, C.bark); }
  s.rect(EDGE[0], GROUND, 2, 3, C.white);
  s.rect(EDGE[1] - 2, GROUND, 2, 3, C.white);
  s.rect(0, GROUND + 14, W, H, C.deep);
  for (let x = 0; x < W; x += 9) { const y = GROUND + 18 + random() * 6; s.disc(x, y, 6, C.moss); s.disc(x + 3, y + 5, 5, C.deep); s.dot(x - 2, y - 3, C.leaf); s.dot(x, y - 4, C.leaf); }
  return s.data;
}
