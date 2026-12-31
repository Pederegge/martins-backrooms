// Oppdragene i den store jungelen. Apene i landsbyen planlegger årets største fest, og alt mangler. Tolv av dem trenger hjelp, hver med noe helt eget,
// og når alle har fått hjelp, blir det fest. Gjør man dem om igjen, er tingene andre steder.
// Her står det som er felles: hvem som spør, hvordan et oppdrag begynner og slutter, ildfluene som viser vei, og det vennene får vite.
// Selve oppdragene er i oppdragjungelspill.js og oppdragjungelspill2.js, og formene i oppdragjungelbygg.js.
//
// Slik legger man til et oppdrag: lag en klasse som arver Favour, gi den static id, title, giver (navnet på apen), pic (bildet i bobla) og asks, og sett den inn i LIST.
import * as THREE from 'three';
import { Dots, PIC, Props, pulse } from './oppdragjungelbygg.js';
import { LIST, PARTY, PET } from './oppdragjungelliste.js';
import { petAway, petKind } from './dyret.js';
import { feat } from './laaser.js';
import { PartyBoard } from './oppdragjungeltavle.js';
import { play } from './oppgaver.js';
import { clamp, gap } from './smaatt.js';
import { TESTING } from './tester.js';
import { TopPlay } from './toppleker.js';
import { MIDDLE } from './landsby.js';

const { sin, cos, min, max, hypot, atan2 } = Math;
const OPEN = 3;                // så mange spør om hjelp samtidig
const [SHOWS, PATIENCE] = [26, 25]; // meter bobla synes, og sekunder du får lete selv før ildfluene hjelper
const TALKS = 9;               // meter en som har fått låne plassen sin, må være unna før den er hjemme igjen
const BEAT = 5;                // sekunder mellom hver gang laget får vite hvor langt dere er kommet
const REACH = 0.42;            // så nær må hånda være, i meter
const STORE = `chimps.jungeloppdrag${TESTING ? '.test' : ''}`;
const ALL = [...LIST, PARTY, PET];
const whole = (n, most) => Number.isInteger(n) && n >= 0 && n < most;

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    return { done: (Array.isArray(s?.done) ? s.done : []).filter((id, i, all) => LIST.some((f) => f.id === id) && all.indexOf(id) === i), partied: s?.partied > 0 ? s.partied : 0, pet: s?.pet > 0 ? s.pet : 0 };
  } catch { return { done: [], partied: 0, pet: 0 }; }
}

export class Favours {
  constructor(chapter) {
    const { game, bane, group } = chapter;
    Object.assign(this, { chapter, game, bane, group, time: 0, active: null, lent: new Set(), leaving: new Set(), asking: [], left: null, idle: 0, near: null, saved: read() });
    this.props = new Props(group, bane.scenery.mats.wood);
    this.dots = new Dots(group);
    this.board = new PartyBoard(this);
    this.tip = TopPlay.prototype.label.call(this);
    this.deaf = game.together?.room?.hear('tjen', (d, seat) => this.heard(d, seat));
    this.spot = new THREE.Vector3();
  }

  get join() { return this.chapter.join; }
  get done() { return this.saved.done; }
  get busy() { const { tag, race, course, hut, top } = this.chapter; return Boolean(tag.on || race.on || course.on || hut.on || top.open || this.game.trip); }

  save() { try { localStorage.setItem(STORE, JSON.stringify(this.saved)); } catch { /* da huskes det til siden lukkes */ } }

  // --- Hvem som spør ---

  who(name) { return this.join.all.find((p) => p.name === name) ?? null; }

  // De tre som står for tur. Er alle hjulpet, er det festen, og etter den er det tre nye hver gang.
  // Har du et dyr, spør en fjerde om hjelp fra det.
  get turn() { return [...this.three, ...(petKind() && !petAway() ? [PET] : [])]; }
  get three() {
    const { done, partied } = this.saved;
    const left = LIST.filter((f) => !done.includes(f.id));
    if (left.length) return left.slice(0, OPEN);
    if (!partied) return [PARTY];
    this.again ??= Math.floor(Math.random() * LIST.length);
    return Array.from({ length: OPEN }, (_, i) => LIST[(this.again + i * 5) % LIST.length]);
  }

  ask() {
    const turn = this.active ? [] : this.turn;
    const wanted = turn.map((f) => [f, this.who(f.giver)]).filter(([, p]) => p);
    for (const { p } of this.asking) if (!wanted.some(([, o]) => o === p)) { p.asks = p.favour = null; p.stays = p.stayed; }
    this.asking = wanted.map(([f, p]) => {
      if (p.favour !== f) { if (!p.favour) p.stayed = p.stays; Object.assign(p, { favour: f, asks: f.asks, stays: true }); }
      return { f, p };
    });
  }

  // En high five, eller A, og så er dere i gang. Svarer nei hvis den ikke spurte om noe.
  slap(p, side) {
    if (p.task) { p.task(side); return true; }
    if (!p.favour || this.active) return false;
    this.join.free(p);
    this.begin(p.favour.id, Math.floor(Math.random() * 1e6), true);
    return true;
  }

  // --- Å begynne og slutte ---

  begin(id, seed, mine = false) {
    const Kind = ALL.find((f) => f.id === id);
    if (!Kind || this.active) return;
    for (const { p } of this.asking) { p.asks = p.favour = null; p.stays = p.stayed; }
    this.asking = [];
    for (const p of this.leaving) this.settle(p);
    this.idle = this.beat = 0;
    this.mine = mine;
    const q = this.active = new Kind(this, seed);
    q.begin();
    if (mine) {
      const p = this.who(Kind.giver);
      if (p) { this.join.say(p, q.says, 4.5); p.busy = 'joy'; p.joy = 1.4; }
      this.tell({ d: 'begin', q: id, s: seed });
    } else this.game.say(`Team mission!\n${Kind.title}`, 4);
    this.game.sound?.once('svar');
    this.told = q.brief;
    this.wait = 4.2;
  }

  // Noe er funnet, levert eller tent. Alle på laget får det.
  hit(i, mine = true) {
    const q = this.active;
    if (!q || q.over || q.got.has(i)) return false;
    q.got.add(i);
    this.idle = 0;
    q.took(i, mine);
    if (mine) this.tell({ d: 'hit', q: q.id, s: q.seed, i });
    if (q.complete) this.finish();
    return true;
  }

  // Noe som bare gjelder akkurat nå, som en tone.
  note(n) { const q = this.active; if (!q || q.over) return; this.idle = 0; this.tell({ d: 'note', q: q.id, s: q.seed, i: n }); q.note(n, true); }

  finish() {
    const q = this.active;
    q.over = true;
    const extra = q.id === PARTY.id || q.id === PET.id;
    const fresh = !extra && !this.done.includes(q.id);
    if (q.id === PET.id) this.saved.pet++;
    if (fresh) this.done.push(q.id);
    if (q.id === PARTY.id) { this.saved.partied++; feat('fest'); this.again = null; }
    this.save();
    const { game } = this;
    play(`oppdrag-${q.id}`, game.head);
    game.sound?.once('jubel');
    game.shudder?.(0.8, 200);
    const { x, y, z } = game.head;
    game.world.puffs?.ring(x, y - 0.5, z, 0.8, { many: 9, size: 0.4, seconds: 1.1, up: 0.8 });
    this.burst = { x, y: y + 0.6, z, at: this.time };
    for (const p of this.join.all) if (!p.busy && p.gap < 14) Object.assign(p, { busy: 'joy', joy: 2.5 });
    const left = LIST.length - this.done.length;
    if (q.id === PET.id) game.say(q.thanks, 4.5);
    if (!extra) game.say(`${q.thanks}\n${!fresh ? 'Well done!' : left ? `${this.done.length} of ${LIST.length} helped` : 'Party time! Go to the village'}`, 4.5);
    this.end();
    this.board.stale = true;
  }

  stop() {
    const q = this.active;
    if (!q) return;
    this.left = q.seed;
    if (this.mine) this.tell({ d: 'stop', q: q.id, s: q.seed });
    this.end();
  }

  end() {
    this.last = this.active.seed;
    this.active.end();
    for (const p of [...this.lent]) this.back(p);
    this.props.clear();
    this.active = null;
    this.near = null;
    this.tip.visible = false;
  }

  // Til pausemenyen.
  get running() { return this.active ? { name: 'MISSION', stop: () => this.stop() } : null; }

  get lines() { return this.active ? [this.active.constructor.title, this.active.progress] : null; }
  get news() { return this.active ? `oppdrag ${this.active.seed} ${this.active.stage}` : null; }

  // --- Apene som er med ---

  // Låner en av apene som alt finnes, så den ikke koster noe ekstra. task er det som skjer når du slår hånda mot den.
  lend(name, { x, z, h, turn = 0 }, clip, task = () => {}) {
    const { join } = this;
    const p = this.who(name);
    if (!p) return null;
    if (join.offers === p || join.host?.p === p) join.free(p);
    if (join.train.includes(p)) join.train = join.train.filter((o) => o !== p);
    join.walkers = join.walkers.filter((o) => o !== p);
    this.leaving.delete(p);
    join.unpost(p);
    Object.assign(p, { x, z, h, turn, from: null, trail: null, fall: null, prank: null, rate: 1, busy: 'oppdrag', task, light: -9 });
    p.flock.play(p, clip);
    this.lent.add(p);
    return p;
  }

  back(p) { this.lent.delete(p); if (p.busy === 'tog') { p.kept = false; p.task = null; this.join.goHome(p); return; } p.task = () => {}; p.busy = 'oppdrag'; p.flock.play(p, 'klapp'); this.leaving.add(p); }

  settle(p) { this.leaving.delete(p); p.task = null; p.kept = false; this.join.settle(p); }

  // --- Hjelp til oppdragene ---

  floor(x, z, h = 1000) { return this.bane.floorFor(x, z, h + 0.9); }

  // Hånda di som er nær nok, eller null.
  hand(at, reach = REACH) {
    const { game } = this;
    if (!game.inVR) return null;
    for (const [side, h] of Object.entries(game.hands())) if (h && h.position.distanceTo(at) < reach) return side;
    return null;
  }

  // Tar du i det, eller står du så å si oppå det?
  takes(at, wide = 0.95, reach = REACH) {
    const { head } = this.game;
    if (this.hand(at, reach)) return true;
    const low = head.y - at.y;
    return gap(at, head) < wide && low > -0.9 && low < 2;
  }

  // Ser du på det, og er nær nok til å bruke det?
  faces(at, far = 2.2, wide = 0.75) {
    const { head, forward } = this.game;
    const to = this.spot.copy(at).sub(head);
    const d = to.length();
    return d < far && (d < 0.8 || to.dot(forward) / d > wide);
  }

  sound(name, at, more) { this.game.sound?.from(name, [at.x, at.y ?? at.h, at.z], { reach: 6, ...more }); }

  // Et sted ved hofta di, der du bærer noe mens hendene er fri til å klatre.
  hip(side = 0, up = 0) {
    const { game } = this;
    if (!game.inVR) return this.spot.set(0.27 + side, -0.31 + up, -0.62).applyMatrix4(game.camera.matrixWorld);
    const { forward, head } = game;
    const l = hypot(forward.x, forward.z);
    if (l > 0.2) this.way = { x: forward.x / l, z: forward.z / l };
    const { x, z } = this.way ?? { x: 0, z: -1 };
    return this.spot.set(head.x + x * 0.34 - z * side, head.y - 0.62 + up, head.z + z * 0.34 + x * side);
  }

  get yaw() { const { forward } = this.game; return atan2(-forward.x, -forward.z); }

  // --- Knappen ---

  press() {
    if (this.busy) return false;
    if (this.active) return Boolean(this.near) && this.active.use(this.near) !== false;
    if (!this.near?.p) return false;
    return this.slap(this.near.p, null);
  }

  // Skiltet over det du kan bruke.
  sign(what) {
    const { tip, game } = this;
    this.near = what;
    if (what) TopPlay.prototype.write.call(this, what.words);
    tip.visible = Boolean(what);
    if (!what) return;
    const d = this.spot.copy(what.at).sub(game.head).length();
    tip.position.copy(what.at);
    tip.scale.set(0.3 + 0.07 * d, (0.3 + 0.07 * d) * 80 / 256, 1);
  }

  // --- Ildfluene som viser vei ---

  guide(goal) {
    const { game: { head, forward }, dots, time } = this;
    const [dx, dy, dz] = [goal.x - head.x, goal.y - head.y, goal.z - head.z];
    const [flat, far] = [hypot(dx, dz), hypot(dx, dy, dz)];
    if (far > 3) dots.glow(goal.x, goal.y, goal.z, 0.9 + 0.022 * far + 0.12 * pulse(time), [1, 0.78, 0.3], 0.6);
    if (far < 7) return;
    const lift = clamp(dy / max(flat, 0.5), -0.7, 0.9);
    const [ux, uz] = flat > 0.5 ? [dx / flat, dz / flat] : [forward.x, forward.z];
    for (let i = 0; i < 9; i++) {
      const t = (i / 9 + time * 0.17) % 1;
      const s = 1.5 + 5 * t;
      const sway = 0.3 * sin(time * 1.3 + i * 2.1);
      dots.glow(head.x + ux * s - uz * sway, head.y - 0.28 + lift * s * 0.8 + 0.12 * sin(time * 2.1 + i * 1.7), head.z + uz * s + ux * sway, 0.13, [1, 0.85, 0.35], 1.4 * sin(Math.PI * t));
    }
  }

  // Bobla over dem som trenger hjelp.
  clouds() {
    const { dots, time, game: { head } } = this;
    for (const { f, p } of this.asking) {
      const far = gap(p, head);
      if (far > SHOWS || p.away) continue;
      const up = p.h + 1.42 * p.size + 0.5 + 0.05 * sin(time * 2 + p.x);
      const { x: fx, z: fz } = this.game.forward;
      if (far > 3 && (p.x - head.x) * fx + (p.z - head.z) * fz < 0) continue;
      dots.glow(p.x, up, p.z, 1.5, [1, 0.8, 0.4], 0.22 + 0.12 * pulse(time, 2.4));
      dots.dot(p.x, up, p.z, min(1.1, 0.56 + 0.022 * far), 1 + f.pic, { alpha: clamp((SHOWS - far) / 3, 0, 1), turn: 0.05 * sin(time * 1.6) });
    }
  }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    const { dots, props, game, active: q } = this;
    const { head } = game;
    dots.begin();
    this.board.update(delta);
    if (!this.join.all.length) { dots.end(); return; }
    for (const p of this.leaving) if (gap(p, head) > p.flock.reach || (gap(p, head) > TALKS && (p.x - head.x) * game.forward.x + (p.z - head.z) * game.forward.z < 0)) this.settle(p); else p.flock.play(p, 'klapp');
    if (this.busy) { this.sign(null); dots.end(); props.update(head); return; }
    if (this.wait > 0 && (this.wait -= delta) <= 0 && this.told && q) game.say(this.told, 5);
    if (!q) {
      if (gap(head, MIDDLE) < 40) { this.ask(); this.clouds(); }
      const a = this.asking.find(({ p }) => gap(p, head) < 2.4 && this.faces({ x: p.x, y: p.h + 1, z: p.z }, 2.8, 0.8));
      this.sign(a ? { p: a.p, words: a.f === PARTY ? 'party' : 'help', at: { x: a.p.x, y: a.p.h + 0.55, z: a.p.z } } : null);
    } else {
      this.idle += delta;
      this.near = null;
      q.time += delta;
      q.update(delta);
      if (this.active === q) {
        this.sign(q.tip ?? null);
        const goal = q.goal;
        if (goal && (q.known || this.idle > PATIENCE)) this.guide(goal);
        if (this.mine && (this.beat += delta) > BEAT) { this.beat = 0; this.tell({ d: 'now', q: q.id, s: q.seed, g: [...q.got] }); }
      }
    }
    this.sparks();
    dots.end();
    props.update(head);
  }

  // Stjernene når noe er klart.
  sparks() {
    const { burst: b, time, dots } = this;
    if (!b) return;
    const t = time - b.at;
    if (t > 1.6) { this.burst = null; return; }
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, r = (0.5 + (i % 4) * 0.35) * (1 - Math.exp(-3 * t)) * 1.6;
      dots.dot(b.x + cos(a) * r, b.y + (0.4 + 0.25 * (i % 3)) * t * 1.6 - 1.1 * t * t, b.z + sin(a) * r, 0.16 * (1 - t / 1.6), PIC.star, { tint: [[1, 0.8, 0.25], [1, 0.45, 0.6], [0.4, 0.95, 1]][i % 3], add: 1, turn: t * 3 + i });
    }
  }

  shine(at) { this.burst = { x: at.x, y: at.y, z: at.z, at: this.time }; }

  // --- Vennene ---

  tell(d) { const { room } = this.game.together ?? {}; if (!room?.inside || room.alone) return; if (!room.open) { room.tell('tjen', d); return; } for (const seat of room.mates) room.tell('tjen', d, seat); }

  // Bare laget ditt slipper til, og alt som kommer blir sjekket.
  heard(d, seat) {
    const { room } = this.game.together;
    if (!d || typeof d !== 'object' || !room.people.has(seat) || !room.mate(seat)) return;
    const Kind = ALL.find((f) => f.id === d.q);
    if (!Kind || !whole(d.s, 1e6) || this.left === d.s) return;
    const q = this.active;
    const same = q && q.id === d.q && q.seed === d.s;
    if (d.d === 'begin' || d.d === 'now') {
      if (!q && this.join.all.length && !this.busy && this.last !== d.s) this.begin(d.q, d.s);
      if (d.d === 'now' && this.active?.seed === d.s && Array.isArray(d.g)) for (const i of d.g.slice(0, 40)) if (whole(i, 40)) this.hit(i, false);
      return;
    }
    if (!same) return;
    if (d.d === 'hit' && whole(d.i, 40)) this.hit(d.i, false);
    else if (d.d === 'note' && whole(d.i, 40)) { this.idle = 0; q.note(d.i, false); }
    else if (d.d === 'stop' && !this.mine) { this.left = d.s; this.end(); this.game.say('Mission stopped.', 2.5); }
  }

  // Det som endrer hvordan du faller: drikken som gjør deg lett, og dragen.
  get light() { return this.time < (this.floats ?? 0); }
  get kite() { return this.active?.flies === true; }

  leave() {
    if (this.active) { this.active.end(); this.active = null; }
    this.deaf?.();
    this.props.dispose();
    this.dots.dispose();
    this.board.dispose();
    this.tip.removeFromParent();
    this.tip.material.map.dispose();
    this.tip.material.dispose();
  }
}
