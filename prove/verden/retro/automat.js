// Spillemaskinen i lobbyen, uten noe om rommet: menyen, spillet og resultatet. Én spiller, og ingen mynter eller innsats.
// Står ingen der, spiller den litt for seg selv, så man ser hva det er.
import { C, Pixels } from './piksler.js';
import { Climb, climber } from './klatre.js';
import { Fruit, HIGH, WIDE, taste } from './frukt.js';

const STEP = 1 / 60;
const GAMES = [Fruit, Climb];
const CARD = [14, 164, 86];     // venstre kant, bredde og høyde på et kort i menyen
const TOPS = [52, 146];
const SHOWN = 14;               // sekunder den viser hvert spill når ingen er der

export class Arcade {
  // say får navnet på alt som skal høres. onRun får { key, score } når en runde er over, og svarer { best } om det var en ny rekord.
  constructor({ say = () => {}, onRun = () => {}, best = () => 0 } = {}) {
    Object.assign(this, { say, onRun, best, screen: new Pixels(WIDE, HIGH), time: 0, behind: 0, ticks: 0, state: 'show', pick: 0, wait: 0, was: { a: true, touch: true }, mind: {}, paused: false, read: () => ({}) });
    this.start(GAMES[0], true);
  }

  get playing() { return this.state === 'play'; }

  // Du stiller deg foran maskinen, eller går.
  come() { this.state = 'menu'; this.wait = 0; this.game = null; this.was = { a: true, touch: true }; this.fresh = true; this.say('join'); }

  leave() {
    if (this.state === 'play' && this.game.score > this.best(this.key)) this.count(); // gikk du midt i, teller det bare når det er rekord
    this.start(GAMES[this.pick], true);
  }

  start(Game, show = false) {
    this.game = new Game({ seed: Math.floor(Math.random() * 1e9), say: (name) => { if (!show) this.say(name); } });
    this.mind = {};
    this.game.dress(this.screen);
    this.key = Game.key;
    this.state = show ? 'show' : 'play';
    this.wait = 0;
    this.fresh = true;
    if (!show) this.say('start');
  }

  update(delta, watched = true) {
    // Er det ingen som ser på, står den stille.
    if (!watched && this.state === 'show') return false;
    this.behind = Math.min(this.behind + delta, STEP * 5);
    while (this.behind >= STEP) {
      this.behind -= STEP;
      this.step();
      if (++this.ticks % 2 === 0) this.fresh = true;
    }
    if (!this.fresh || !watched) return false;
    this.fresh = false;
    this.draw();
    return true;
  }

  step() {
    if (this.paused) return;
    this.time += STEP;
    this.wait += STEP;
    if (this.state === 'show') {
      this.game.step(this.game.think(this.mind));
      if (this.wait > SHOWN || this.game.wait > 1.5) { this.pick = 1 - this.pick; this.start(GAMES[this.pick], true); }
      return;
    }
    const pad = this.read();
    if (this.state === 'play') {
      this.game.step(this.wait > 0.35 ? pad : {});
      if (this.game.over && this.game.wait > 1.5) { this.count(); this.state = 'result'; this.wait = 0; this.was = { a: true, touch: true }; }
      return;
    }
    const { was } = this;
    const way = Math.sign(pad.y ?? 0);
    const a = Boolean(pad.a) && !was.a;
    const b = Boolean(pad.b) && !was.b;
    const tap = pad.touch && !was.touch ? pad.touch : null;
    const turned = way && way !== was.way;
    this.was = { a: pad.a, b: pad.b, touch: Boolean(pad.touch), way };
    if (this.wait < 0.4) return;
    if (this.state === 'menu') {
      if (turned) { this.pick = way > 0 ? 0 : 1; this.say('move'); }
      const hit = tap ? TOPS.findIndex((y) => tap.y >= y && tap.y < y + CARD[2]) : -1;
      if (hit >= 0) this.pick = hit;
      if (a || hit >= 0) { this.say('choose'); this.start(GAMES[this.pick]); }
    } else if (this.state === 'result') {
      if (a || (tap && tap.y > 150 && tap.y < 194)) this.start(GAMES[this.pick]);
      else if (b || (tap && tap.y >= 200)) { this.say('move'); this.come(); }
    }
  }

  count() {
    const { key, game: { score } } = this;
    const { stage } = this.game;
    this.won = { score, stage, old: this.best(key) };
    this.won.best = score > this.won.old;
    if (score > 0) this.onRun(key, { score, best: this.won.best, ...(stage && { stage }) });
    if (this.won.best) this.say('win');
  }

  // --- Bildet ---

  draw() {
    const { screen: s } = this;
    if (this.state === 'menu') { this.menu(s); this.hand(s); return; }
    if (this.state === 'result') { this.result(s); this.hand(s); return; }
    this.game.draw(s);
    if (this.state !== 'show') { this.hand(s); return; }
    s.rect(0, HIGH - 30, WIDE, 30, C.ink);
    s.rect(0, HIGH - 31, WIDE, 1, C.gold);
    s.text(GAMES[this.pick].title, WIDE / 2, HIGH - 26, C.gold, { size: 2, align: 'center', shadow: C.wine });
    if (this.time % 1.2 < 0.85) s.text('TOUCH TO PLAY', WIDE / 2, HIGH - 9, C.white, { align: 'center' });
  }

  // Den lille pila som følger musa. I brillene er fingeren din der i stedet.
  hand(s) {
    const { pointer: p } = this;
    if (!p || (this.key === 'klatre' && this.playing)) return;
    const [x, y] = [Math.round(p.x), Math.round(p.y)];
    for (let i = 0; i < 12; i++) { const w = i < 9 ? i + 1 : 4; s.rect(x - 1, y - 1 + i, w + 2, 2, C.black); }
    for (let i = 0; i < 10; i++) s.rect(x, y + i, i < 7 ? i + 1 : 3, 1, C.white);
  }

  back(s, a, b) {
    s.clear(a);
    for (let i = 0; i < 12; i++) { const y = ((i * 37 + this.time * 9) % (HIGH + 40)) - 20; const x = (i * 61) % WIDE; s.disc(x, y, 15, b); s.disc(x + 9, y + 5, 11, b); s.line(x - 11, y + 4, x + 14, y - 2, a); }
  }

  menu(s) {
    this.back(s, C.deep, C.moss);
    s.rect(0, 10, WIDE, 30, C.ink);
    s.text('PICK A GAME', WIDE / 2, 18, C.gold, { size: 2, align: 'center', shadow: C.wine });
    GAMES.forEach((Game, i) => {
      const on = i === this.pick;
      const [x, w, h] = CARD;
      const y = TOPS[i];
      s.rect(x + 3, y + 3, w, h, C.black);
      s.rect(x, y, w, h, on ? C.dusk : C.night);
      s.frame(x, y, w, h, on ? C.gold : C.steel);
      s.frame(x + 1, y + 1, w - 2, h - 2, on ? C.gold : C.slate);
      s.text(Game.title, x + w / 2, y + 7, C.white, { size: 2, align: 'center', shadow: C.black });
      (i ? climber : taste)(s, x + (i ? 46 : 60), y + (i ? 48 : 42), on ? this.time : 0);
      Game.help.forEach((words, k) => s.text(words, x + w / 2 + (i ? 30 : 0), i ? y + 36 + k * 11 : y + 64 + k * 10, C.sky, { align: 'center' }));
      const best = this.best(Game.key);
      if (i) s.text(best ? `BEST ${best}` : 'NO SCORE', x + w / 2 + 30, y + 64, C.gold, { align: 'center' });
      else s.text(best ? `BEST ${best}` : 'NO SCORE', x + w - 8, y + 30, C.gold, { align: 'right' });
    });
  }

  result(s) {
    const { score, best, old } = this.won;
    this.back(s, best ? C.plum : C.night, best ? C.dusk : C.navy);
    s.text(best ? 'NEW BEST!' : 'WELL PLAYED', WIDE / 2, 34, best ? C.gold : C.sky, { size: 2, align: 'center', shadow: C.black });
    s.text(Math.round(score * Math.min(1, this.wait / 0.7)), WIDE / 2, 68, C.white, { size: 5, align: 'center', shadow: C.black });
    if (this.won.stage) s.text(`LEVEL ${this.won.stage}`, WIDE / 2, 56, C.cream, { align: 'center' });
    if (old) s.text(`${best ? 'BEFORE' : 'YOUR BEST'} ${old}`, WIDE / 2, 118, C.cream, { align: 'center' });
    [['PLAY AGAIN', 152, C.leaf, C.moss], ['GAMES', 202, C.steel, C.slate]].forEach(([words, y, c, dark]) => { s.rect(24, y, 144, 38, C.black); s.rect(26, y + 2, 140, 34, dark); s.rect(26, y + 2, 140, 28, c); s.text(words, WIDE / 2, y + 11, C.white, { size: 2, align: 'center', shadow: C.black }); });
  }
}
