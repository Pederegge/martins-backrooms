// Spillkonsollen APE-8: menyen, kampene og hvem som holder de to kontrollene. Den vet ingenting om 3D, det gjør sofakrok.js.
//
// På hver plass sitter det noen: { name, ape, human, read }. read svarer med knappene som holdes akkurat nå, { x, y, a, b, c }.
// Har den ingen read, er det en bot, og spillet tenker for den. Skal en ekte spiller et annet sted ta over for en bot, er det nok å
// kalle join med en plass som leser knappene derfra. Spillene går i faste skritt og har eget frø, så begge sider regner ut det samme.
import { C, H, Pixels, W, drawApe } from './piksler.js';
import { cheer, idle, lookOf, sulk } from './aper.js';
import { Brawl } from './slaass.js';
import { Tennis } from './tennis.js';

const STEP = 1 / 60;
const GAMES = [{ key: 'tennis', make: Tennis }, { key: 'brawl', make: Brawl }];
const EVEN = 0.55;          // så flinke er botene mot hverandre
const EASY = 0.22;          // så flink er den første du møter
const HARDER = 0.12;        // og så mye bedre er den for hver du slår
const REST = 5;             // sekunder mellom kampene når bare botene spiller
const NOTHING = {};

const HIT = [13, 26, 1.1]; // hånda og vinkelen på racketen når ballen treffes i menyen

export class Console {
  // say får navnet på alt som skjer og skal høres. empty svarer ja når det ikke står noen kassett i. onRun får { key, score, wins } når en rekke med seire er over.
  constructor({ say = () => {}, onRun = () => {}, leader = () => null, empty = () => false } = {}) {
    Object.assign(this, { say, onRun, leader, empty, seats: [null, null], minds: [{}, {}], screen: new Pixels(), time: 0, behind: 0, ticks: 0, state: 'title', pick: 0, wait: 0, run: { score: 0, wins: 0 }, losses: 0, was: {}, waiting: false });
    this.key = GAMES[0].key;
    this.draw();
  }

  get playing() { return this.state === 'play'; }
  get human() { return this.seats.findIndex((s) => s?.human); }

  // --- Hvem som sitter hvor ---

  join(side, seat) {
    const before = this.seats[side];
    this.seats[side] = seat;
    this.minds[side] = {};
    if (this.game) this.game.sides[side] = seat;
    if (seat.human && !before?.human) { this.toMenu(); this.say('join'); }
    this.fresh = true;
  }

  leave(side) {
    const was = this.seats[side];
    this.seats[side] = null;
    if (was?.human) this.endRun();
    if (was?.human || !this.seats.some(Boolean)) this.toTitle();
  }

  toTitle() { this.state = 'title'; this.game = null; this.wait = 0; }

  // Går du til menyen, er rekka over.
  toMenu() { this.endRun(); this.state = 'menu'; this.game = null; this.wait = 0; this.was = { a: true, b: true }; }

  start(key) {
    this.key = key;
    const { make: Game } = GAMES.find((g) => g.key === key);
    this.minds = [{}, {}];
    this.game = new Game({ seed: Math.floor(Math.random() * 1e9), sides: [...this.seats], say: (...a) => this.say(...a) });
    this.game.dress(this.screen);
    this.state = 'play';
    this.wait = 0;
    this.say('start');
  }

  // --- Tida ---

  // watched er om noen er nær nok til å se bildet. Er de ikke det, tegnes det ikke, men kampen går videre.
  update(delta, watched = true) {
    this.behind = Math.min(this.behind + delta, STEP * 5);
    while (this.behind >= STEP) {
      this.behind -= STEP;
      this.step();
      if (++this.ticks % 2 === 0) this.fresh = true; // bildet tegnes tretti ganger i sekundet
    }
    if (!this.fresh || !watched) return false;
    this.fresh = false;
    this.draw();
    return true;
  }

  // Så flink er boten på denne plassen. Den blir bedre når du vinner, og snillere når du taper.
  skill() { return this.human < 0 ? EVEN : Math.min(0.96, Math.max(0.05, EASY + HARDER * this.run.wins - 0.07 * this.losses)); }

  pads() {
    return this.seats.map((s, side) => {
      if (!s) return NOTHING;
      const mind = this.minds[side];
      return s.read ? s.read() : (mind.pad = this.game?.think(side, mind, this.skill()) ?? NOTHING);
    });
  }

  step() {
    this.time += STEP;
    this.wait += STEP;
    if (this.empty()) return;
    const ready = this.seats.every(Boolean) && !this.waiting;
    if (this.state === 'play') {
      if (!this.seats.every(Boolean)) return;
      this.game.step(this.pads());
      if (this.game.over !== null && this.game.wait > 1.6) this.finish();
      return;
    }
    const mine = this.human;
    if (mine < 0) {
      if (this.state === 'menu') this.toTitle();
      if (ready && this.wait > REST) this.start(GAMES[Math.floor(Math.random() * GAMES.length)].key);
      return;
    }
    const pad = this.pads()[mine];
    const edge = (k) => Boolean(pad[k]) && !this.was[k];
    const way = Math.abs(pad.x ?? 0) > 0.5 ? Math.sign(pad.x) : 0;
    const [a, b, turned] = [edge('a') || edge('c'), edge('b'), way && way !== this.was.way];
    this.was = { a: pad.a, b: pad.b, c: pad.c, way };
    if (this.state === 'title') this.toMenu();
    else if (this.state === 'menu') {
      if (turned) { this.pick = (this.pick + way + GAMES.length) % GAMES.length; this.say('move'); }
      if (a && ready) { this.say('choose'); this.start(GAMES[this.pick].key); }
    } else if (this.state === 'result' && this.wait > 0.7) {
      if (a && ready) this.start(this.key);
      else if (b) this.toMenu();
    }
  }

  finish() {
    const { game } = this;
    const mine = this.human;
    this.state = 'result';
    this.wait = 0;
    this.winner = game.over;
    this.won = 0;
    if (mine < 0) return;
    const win = game.over === mine;
    // Det er poeng i å tape også, men ikke mange.
    this.won = Math.max(0, Math.round(game.worth(mine) * (win ? 1 : 0.25)));
    this.run.score += this.won;
    if (win) { this.run.wins++; this.losses = 0; } else this.losses++;
    this.shown = { ...this.run };
    if (!win) this.endRun();
  }

  endRun() {
    const { run, key } = this;
    this.run = { score: 0, wins: 0 };
    if (run.score > 0) this.onRun(key, run);
  }

  // --- Bildet ---

  draw() {
    const { screen: s } = this;
    if (this.empty()) this.drawEmpty(s);
    else if (this.state === 'play') this.game.draw(s);
    else if (this.state === 'menu') this.drawMenu(s);
    else if (this.state === 'result') this.drawResult(s);
    else this.drawTitle(s);
  }

  backdrop(s, a, b) {
    s.clear(a);
    const move = (this.time * 14) % 32;
    for (let y = -1; y < 7; y++) for (let x = -1; x < 9; x++) if ((x + y) & 1) s.rect(x * 32 + move, y * 32 + move, 32, 32, b);
  }

  // Uten kassett er det bare snø på skjermen.
  drawEmpty(s) {
    s.clear(C.ink);
    const t = Math.floor(this.time * 12);
    for (let i = 0; i < 520; i++) {
      const n = Math.abs(Math.sin((i + 1) * 12.9898 + t * 78.233) * 43758.5453) % 1;
      const m = Math.abs(Math.sin((i + 1) * 39.346 + t * 11.135) * 24634.6345) % 1;
      s.rect(Math.floor(n * W), Math.floor(m * H), 2 + (i % 5), 1, i % 3 ? C.slate : C.steel);
    }
    s.rect(28, 56, W - 56, 80, C.ink);
    s.frame(28, 56, W - 56, 80, C.steel);
    s.text('NO GAME', W / 2 + 1, 70, C.gold, { size: 4, align: 'center', shadow: C.wine });
    s.text('SOMEONE LEFT IT IN', W / 2, 108, C.white, { align: 'center' });
    s.text('A CROOKED HOUSE', W / 2, 120, C.white, { align: 'center' });
  }

  drawTitle(s) {
    this.backdrop(s, C.ink, C.night);
    const y = 46 + Math.round(3 * Math.sin(this.time * 2));
    s.text('APE-8', W / 2 + 2, y, C.gold, { size: 7, align: 'center', shadow: C.wine });
    s.text('TWO PADS. ONE SOFA.', W / 2, 112, C.sky, { align: 'center' });
    if (this.time % 1.1 < 0.75) s.text('TAKE A PAD', W / 2, 146, C.white, { size: 2, align: 'center', shadow: C.plum });
  }

  drawMenu(s) {
    this.backdrop(s, C.navy, C.blue);
    s.rect(0, 10, W, 22, C.ink);
    s.text('PICK A GAME', W / 2, 14, C.gold, { size: 2, align: 'center' });
    GAMES.forEach(({ key, make: Game }, i) => {
      const x = 10 + i * 122;
      const on = i === this.pick;
      const y = 40;
      s.rect(x + 3, y + 3, 114, 118, C.ink);
      s.rect(x, y, 114, 118, on ? C.dusk : C.slate);
      s.frame(x, y, 114, 118, on ? (this.time % 0.4 < 0.2 ? C.white : C.gold) : C.steel);
      s.text(Game.title, x + 57, y + 6, on ? C.white : C.grey, { align: 'center' });
      this.sample(s, i, x + 57, y + 66, on);
      Game.help.forEach((words, k) => s.text(words, x + 57, y + 72 + k * 10, on ? C.sky : C.grey, { align: 'center' }));
      const best = this.leader(key);
      if (best) s.text(best.who.toUpperCase().slice(0, 18), x + 57, y + 96, C.white, { align: 'center' });
      s.text(best ? best.text.slice(0, 18) : 'NO SCORE YET', x + 57, y + 106, best ? C.gold : C.grey, { align: 'center' });
    });
    const foe = this.seats[1 - Math.max(0, this.human)];
    if (this.waiting && foe) s.text(`${foe.name} IS COMING`, W / 2, 171, C.white, { align: 'center', shadow: C.ink });
    else if (this.time % 1 < 0.7) s.text('PRESS A', W / 2, 168, C.white, { size: 2, align: 'center', shadow: C.ink });
  }

  // En liten smakebit på hvert kort.
  sample(s, i, x, y, on) {
    const t = on ? this.time : 0;
    s.dress(0, lookOf('blaa').colours);
    s.dress(1, lookOf('loeve').colours);
    const fists = (w) => ({ ...idle(t * 1.3 + w), handF: [15 + (w ? 0 : 8 * Math.max(0, Math.sin(t * 7))), 29], handB: [11, 25], face: 'angry' });
    // Ballen er hos den til venstre når u er 0, og hos den til høyre når u er 1.
    const u = (t * 0.8 + 0.5) % 2;
    // Slaget: racketen er bak før ballen kommer, treffer den når away er 0, og følger etter.
    const strike = (w) => {
      const away = ((u - w + 3) % 2) - 1;
      const calm = Math.min(1, Math.max(0, Math.abs(away) - 0.12) / 0.45);
      const from = away < 0 ? [4, 27, 2.3] : [15, 29, 0.6];
      const [hx, hy, turn] = HIT.map((v, k) => v + (from[k] - v) * Math.sin(Math.PI * Math.min(1, Math.abs(away) / 0.3) / 2));
      const [rx, ry, rest] = [11, 25, 1.3];
      return { ...idle(t + w), handF: [hx + (rx - hx) * calm, hy + (ry - hy) * calm], racket: turn + (rest - turn) * calm };
    };
    const [apart, size] = [i ? 32 : 39, 0.86];
    for (const w of [0, 1]) drawApe(s, w, x + (w ? apart : -apart), y, w ? -1 : 1, i ? fists(w) : strike(w), lookOf(w ? 'loeve' : 'blaa'), { size });
    if (i) return;
    s.rect(x - 1, y - 18, 2, 18, C.cream);
    const go = u < 1 ? u : 2 - u;
    // Ballen møter midten av racketen, som er 14 punkter ut fra hånda.
    const reach = apart - (HIT[0] + 14 * Math.cos(HIT[2])) * size - 3;
    s.disc(x - reach + 2 * reach * go, y - (HIT[1] + 14 * Math.sin(HIT[2])) * size - 13 * Math.sin(Math.PI * go), 3, C.lime);
  }

  drawResult(s) {
    const { winner, seats, game } = this;
    this.backdrop(s, C.dusk, C.plum);
    const mine = this.human;
    const words = mine < 0 ? `${seats[winner]?.name ?? 'APE'} WINS` : winner === mine ? 'YOU WIN!' : 'YOU LOSE';
    s.text(words, W / 2 + 1, 16, mine >= 0 && winner !== mine ? C.sky : C.gold, { size: 3, align: 'center', shadow: C.ink });
    for (const side of [0, 1]) {
      const looks = game.men?.[side].kind?.looks ?? lookOf(seats[side]?.ape);
      const good = side === winner;
      drawApe(s, side, side ? 196 : 60, 116, side ? -1 : 1, good ? cheer(this.time) : sulk(this.time), looks, { size: good ? 1.3 : 1.1 });
      s.text(seats[side]?.name ?? '', side ? 196 : 60, 122, C.white, { align: 'center', shadow: C.ink });
    }
    if (mine < 0) return;
    const { shown } = this;
    const score = shown.score - Math.round(this.won * Math.max(0, 1 - this.wait / 0.9)); // telles opp
    s.text(String(score), W / 2 + 1, 62, C.white, { size: 3, align: 'center', shadow: C.ink });
    s.text('POINTS', W / 2, 88, C.peach, { align: 'center' });
    if (shown.wins) s.text(`${shown.wins} IN A ROW`, W / 2, 102, C.lime, { align: 'center' });
    s.rect(0, 140, W, 38, C.ink);
    if (this.wait > 0.7) { s.text(winner === mine ? 'A KEEP GOING' : 'A TRY AGAIN', W / 2, 147, C.white, { align: 'center' }); s.text('B MENU', W / 2, 162, C.grey, { align: 'center' }); }
  }
}
