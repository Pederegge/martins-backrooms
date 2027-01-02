// Kampen mot monstrene med venner over nett: de samme monstrene hos alle, felles liv, og én leder som slipper dem løs.
// Et monster styres av den det er etter. Da parerer og dukker du like raskt som når du spiller alene, og de andre ser det samme.
// Slår du på et monster som er etter en venn, går slaget dit. Dør du, tar en av de andre over monstrene dine.
// Uten venner her gjør filen ingenting. Reglene for hver modus står i modusen selv, se gladiator.js, bossjakt.js og uendelig.js.
import * as THREE from 'three';
import { ATTACKS, Attack } from '../monstre/angrep.js';
import { reels } from '../monstre/flokk.js';
import { poiseOf } from '../monstre/duell.js';
import { lossOf } from '../monstre/lemmer.js';
import { PACKED } from '../monstre/kampspill.js';
import { KINDS, Monster } from '../monstre/monster.js';
import { Fellowship, number, short } from './fellesskap.js';

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const [MOVES, STATE] = [0.1, 0.5]; // sekunder mellom hver gang vi sier hvor monstrene er, og hvordan det står
const LOST = 2.5;                  // så lenge uten et ord om et monster før lederen tar det
const FAR = 500;                   // meter. Alt utenfor er tull
const [KEEPS, BOSS_KEEPS, HALL_KEEPS] = [4, 12, 1.5]; // sekunder et monster minst er etter den samme. I gangene løper det rett forbi en venn hvis det ikke skifter fort
const [NEARER, HALL_NEARER] = [2.5, 1]; // så mye nærmere må en annen være før det skifter
const LOAD = 3;                    // hvert monster du alt har etter deg, teller som så mange meter
const TRUST = 1.2;                 // sekunder dine egne liv gjelder før lederen har fått det med seg
const HARDEST = 30;                // et slag kan aldri være hardere enn dette
const LOCK = 0.25;                 // sekunder før slaget at det lyser helt rødt
const STATES = ['lusker', 'jager', 'leter', 'borte'];
const NAMES_OF = new Map(Object.entries(ATTACKS).map(([name, how]) => [how, name]));

class Ally {
  constructor(net, seat) { Object.assign(this, { net, seat, id: `p${seat}`, heard: 0, fit: false, ready: false }); }

  get guest() { return this.net.game.together.guests.get(this.seat); }
  get name() { return this.net.room.nameOf(this.seat); }
  get x() { return this.guest?.head.x ?? 0; }
  get z() { return this.guest?.head.z ?? 0; }

  update() {}
  dispose() {}
}

// Ett av monstrene på banen. Det samme nummeret er det samme monsteret hos alle.
class Twin {
  constructor(net, m, i) { Object.assign(this, { net, m, i, owner: null, turn: 0, heard: 0, held: 0, on: false, given: false, goal: null, stun: 0, fear: 0 }); }

  get mine() { return this.owner === this.net.room.seat; }

  say(a, more) { this.net.tell(a, { i: this.i, ...more }, this.owner); }

  // En annen styrer det. Her går det bare dit det er der, og slagene dine sendes dit.
  dress() {
    if (this.on) return;
    const { m, net: { game: { crowd } } } = this;
    crowd.stop(m);
    crowd.active = crowd.active.filter((o) => o !== m);
    Object.assign(this, { on: true, goal: null, stun: 0, fear: 0 });
    Object.assign(m, { twin: this, friendly: 0, due: false, prey: { mate: null, time: 0, had: 0, at: { x: 0, z: 0, hidden: true, sheltered: true, running: false, lifted: false }, eye: V(0, 1.4, 0), hit() {} } });
    m.hunter.ring = null;
    m.hunter.update = (delta) => this.walk(delta);
    m.strike = (x, z, power, force = 1, dizzy, weak = false) => {
      if (m.roar > 0) return false;
      this.say('slo', { x: short(x), z: short(z), p: short(power), f: short(force), d: dizzy, w: weak });
      if (m.blocks(x, z)) m.guard.kick = 1;
      m.shaking = true;
      Monster.prototype.shove.call(m, x, z, 0.2);
      return false;
    };
    m.dent = (x, z, force) => { m.guard.kick = 1; this.say('slo', { x: short(x), z: short(z), p: 0, f: force, w: false }); };
    m.shove = (x, z, far) => { this.say('dytt', { x: short(x), z: short(z), l: short(far) }); Monster.prototype.shove.call(m, x, z, Math.min(far, 0.5)); };
    m.expose = (seconds) => { m.opened = m.wide = seconds; this.stun = m.hunter.stun = Math.max(m.hunter.stun, seconds); this.say('mist', { s: short(seconds) }); };
  }

  undress() {
    if (!this.on) return;
    const { m } = this;
    this.on = false;
    for (const what of ['strike', 'dent', 'shove', 'expose']) delete m[what];
    delete m.hunter.update;
    Object.assign(m, { twin: null, prey: null, attack: null, windup: 0, tell: 0, rest: 1, poise: poiseOf(m.kind), greeted: true });
    Object.assign(m.hunter, { held: false, ring: null, hungry: Boolean(this.net.arena), wait: 0 });
  }

  // Nå er det etter deg.
  own() { this.undress(); this.owner = this.net.room.seat; Object.assign(this, { held: 0, given: true }); }

  walk(delta) {
    const { m, goal, net } = this;
    const { hunter } = m;
    // Noe du gjorde, lammet eller skremte det.
    if (hunter.stun > this.stun + 0.25) this.say('lam', { s: short(hunter.stun), r: m.shaking });
    if (hunter.fear > this.fear + 0.5) this.say('skrem', { s: short(hunter.fear) });
    this.stun = hunter.stun = Math.max(0, hunter.stun - delta);
    this.fear = hunter.fear = Math.max(0, hunter.fear - delta);
    m.poise = 1e6;
    const { guest } = net.pals.find((p) => p.seat === this.owner) ?? {};
    if (guest?.shown) m.prey.eye.copy(guest.head);
    if (!goal) { hunter.speed = 0; return false; }
    const far = gap(goal, hunter);
    const k = far > 3 ? 1 : 1 - Math.exp(-9 * delta);
    const [x, z] = [hunter.x, hunter.z];
    hunter.x += (goal.x - x) * k;
    hunter.z += (goal.z - z) * k;
    hunter.turn += angle(goal.turn - hunter.turn) * Math.min(1, delta * 9);
    const pace = far > 3 || !delta ? 0 : gap(hunter, { x, z }) / delta;
    hunter.speed += (Math.min(5, pace) - hunter.speed) * Math.min(1, delta * 6);
    hunter.y += (hunter.depth() - hunter.y) * Math.min(1, delta * 9);
    hunter.state = goal.state;
    return false;
  }

  // Slaget det holder på med, uten at det kan treffe deg.
  play(delta) {
    const { attack } = this.m;
    if (!attack) return;
    attack.time += delta;
    attack.locked = attack.wind - attack.time <= LOCK;
    this.m.tell = attack.done ? 0 : attack.locked ? 1 : 0.35 * attack.time / attack.wind;
  }

  // Slik er det hos den som styrer det.
  get row() {
    const { m, i, turn } = this;
    const { hunter: h, attack: a } = m;
    return [i, turn, m.away > 0 ? 0 : m.name, short(h.x), short(h.z), short(h.turn), Math.max(0, STATES.indexOf(h.state)), short(m.sunk), short(m.health), short(m.opened), short(h.stun), m.armour, m.shield, (m.armed ? 1 : 0) + 2 * lossOf(m), // armene som er borte, følger med
       short(m.roar), m.wild ? 2 : m.fury ? 1 : 0, m.whole ?? 0, short(h.fear),
      ...(a ? [NAMES_OF.get(a.how) ?? 'vanlig', short(a.time), short(a.wind), a.done, short(a.lift)] : [])];
  }

  show(row) {
    const { m, net: { game } } = this;
    const [, , kind, x, z, turn, state, sunk, health, opened, stun, armour, shield, armed, roar, fury, whole, fear, act, time, wind, done, lift] = row;
    this.heard = 0;
    if (!kind) { this.goal = null; if (m.away <= 0) m.banish(); m.away = Infinity; return; }
    if (!Object.hasOwn(KINDS, kind) || ![x, z, turn, sunk, health].every(Number.isFinite) || Math.abs(x) > FAR || Math.abs(z) > FAR) return;
    const fresh = !this.goal && this.on;
    this.goal = { x, z, turn, state: STATES[state] ?? 'lusker' };
    if (game.scare) return; // ansiktet foran deg skal ikke flytte på seg
    if (m.away > 0 || m.name !== kind) {
      this.net.chapter.learnNow?.(KINDS[kind].figure ?? kind);
      m.rise(kind, { x, z }, true);
      Object.assign(m, { sunk, greeted: true, friendly: 0 });
      if (sunk > 0.5 && game.arena) { game.sound?.from('sandbrudd', [x, 0.3, z], { level: 1.4, reach: 6 }); game.world.arena?.crater(x, z, 0.95 * m.kind.size); }
    } else if (fresh || Math.abs(m.sunk - sunk) > 0.4) m.sunk = sunk;
    m.root.visible = true;
    if (armour <= 0 && m.armour > 0) { for (const o of m.figure.meshes) if (o.name === 'Panser') o.material.visible = Boolean(m.kind.shell); m.onArmour?.(m, true); }
    if (m.guard && shield < m.shield) { m.guard.wear(shield, m.kind.shield); m.onShield?.(m, shield <= 0); }
    const [holds, lost] = [armed % 2 === 1, Math.floor(number(armed, 0, 7) / 2)];
    if (!holds && m.armed) m.arm(false); else if (holds && !m.armed) m.arm(true);
    if (lost !== lossOf(m)) ['L', 'R'].forEach((side, i) => { if ((lost >> i) & 1) game.sever(m, side, null, true); });
    if (roar > 0 && m.roar <= 0) m.voice.once('uhyre', 1, undefined, 0.8 * m.kind.pitch + 0.3);
    if (fury && !m.fury && m.kind.molten) for (const o of m.figure.meshes) if (o.name === 'Glød') o.material.userData.glow.setRGB(...m.kind.molten);
    Object.assign(m, { health, armour, shield, roar, fury: fury > 0, wild: fury > 1, whole: whole || null, opened, wide: Math.max(m.wide ?? 0, opened) });
    if (whole) m.full = whole;
    if (stun > 0) m.shaking = true;
    this.stun = m.hunter.stun = number(stun, 0, 20);
    this.fear = m.hunter.fear = number(fear, 0, 20);
    if (!act || !Object.hasOwn(ATTACKS, act)) { if (m.attack) Object.assign(m, { attack: null, windup: 0, tell: 0 }); return; }
    if (!m.attack || m.attack.name !== act || time < m.attack.time - 0.4) {
      m.trick = act;
      m.attack = Object.assign(new Attack(m), { name: act, time, wind });
      m.attack.pace = m.attack.clip === m.attack.how.clip ? m.attack.pace * m.attack.how.wind / wind : m.attack.pace;
      m.voice.once(m.attack.how.tell, 1);
    }
    if (Math.abs(m.attack.time - time) > 0.25) m.attack.time = time;
    Object.assign(m.attack, { done, lift });
    m.windup = time + 0.0001;
  }

  // Nede i bakken, og ledig til noe nytt.
  clear() { this.undress(); Object.assign(this, { owner: null, given: false, goal: null }); this.m.settle(); this.m.banish(); this.m.sunk = 1; this.m.show(); }

  kill() { this.say('fell'); }
}

export class FightNet extends Fellowship {
  // chapter svarer på: standing (det lederen sier om runden), stands(d) (gjør det samme her), defeated() (livene er slutt),
  // base (livene dere begynner med), ready (er du klar for neste?) og learnNow(figur). alike sier om et sted er denne banen.
  constructor(chapter, { alike = null } = {}) {
    const { game, bane } = chapter;
    const ground = bane.shared ?? bane.key;
    super(game, { kind: 'kamp', me: 'you', Pal: Ally, fits: alike ?? ((g) => g === ground) });
    Object.assign(this, { chapter, place: ground, fights: true, twins: [], streamed: 0, stated: 0, counted: new Set(), lives: null, mine: 0, hushed: false, killer: null, fresh: true });
    this.watch();
  }

  get ground() { return this.place; }
  get settled() { return true; }
  get arena() { return this.game.arena; }
  get follows() { return this.company && !this.leads; }
  get seat() { return this.room.seat; }

  // Kan du slåss nå?
  get fit() { const { game } = this; return !game.scare && !game.trip && !game.travelling && !game.light && this.chapter.over !== true && (!this.arena || game.sword.owned); }

  get gist() { return { b: this.fit, r: Boolean(this.chapter.ready), n: this.game.monsters.length }; }

  met(p, d) { p.fit = d.b === true; p.ready = d.r === true; p.pool = number(d.n, 0, 12, PACKED); }

  // Så mange monstre har alle plass til. Den som kom hit alene, har færre, og da brukes ikke de siste.
  get pool() { return Math.min(this.game.monsters.length, ...this.pals.map((p) => p.pool)); }

  // Er alle vennene klare?
  get allReady() { return this.pals.every((p) => p.ready); }

  // Smell i bakken og skudd vises også hos de andre.
  watch() {
    const { crowd } = this.game;
    const kept = { slam: crowd.slam, mark: crowd.mark, onShoot: crowd.onShoot, onHeave: crowd.onHeave, onThrow: crowd.onThrow };
    const send = (a, more) => { if ((this.company || this.spy) && !this.hushed) this.tell(a, more); };
    crowd.slam = (at, far, speed) => { kept.slam.call(crowd, at, far, speed); send('smell', { x: short(at.x), z: short(at.z), f: short(far), s: short(speed) }); };
    crowd.mark = (x, z, wide, time, rock = false, pool = 0) => { send('merke', { x: short(x), z: short(z), w: short(wide), t: short(time), k: rock, p: pool }); return kept.mark.call(crowd, x, z, wide, time, rock, pool); };
    crowd.onShoot = (m, how) => { kept.onShoot(m, how); send('skudd', { i: this.game.monsters.indexOf(m), h: how }); };
    crowd.onHeave = (at, reach, far) => { kept.onHeave(at, reach, far); send('puff', { x: short(at.x), z: short(at.z), r: short(reach), f: short(far) }); };
    crowd.onThrow = (m, to) => { kept.onThrow(m, to); send('spyd', { i: this.game.monsters.indexOf(m), x: short(to.x), y: short(to.y), z: short(to.z) }); };
    this.unwatch = () => { crowd.onThrow = kept.onThrow; crowd.onHeave = kept.onHeave; delete crowd.slam; delete crowd.mark; crowd.onShoot = kept.onShoot; };
  }

  dispose() {
    this.unwatch();
    for (const t of this.twins) t.undress();
    super.dispose();
  }

  // --- Livene, som dere har sammen ---

  start(base) {
    this.counted = new Set(this.pals.map((p) => p.seat));
    this.count(base + this.pals.length);
  }

  // Hvem som alt har gitt et liv til laget, også når det er en annen som leder.
  remember() { for (const p of this.pals) this.counted.add(p.seat); }

  count(lives) { this.lives = this.chapter.quest.lives = lives; this.stated = 0; }

  enlist() {
    for (const p of this.pals) {
      if (this.counted.has(p.seat)) continue;
      this.counted.add(p.seat);
      this.count(this.chapter.quest.lives + 1); // et liv til for hver som er med
    }
  }

  counting() {
    const { quest } = this.chapter;
    if (!this.company) { this.lives = quest.lives; return; }
    const change = quest.lives - (this.lives ?? quest.lives);
    this.lives = quest.lives;
    if (!change) return;
    this.mine = TRUST;
    this.tell('liv', { d: change });
    this.stated = 0;
    if (this.leads && quest.lives <= 0) this.ends();
  }

  // Livene er brukt opp for alle.
  ends() { this.tell('slutt'); this.chapter.defeated(); }

  // --- Hvem som leder ---

  inherit() { this.stated = 0; this.chapter.leads?.(); }
  demote() { this.fresh = true; this.chapter.follows?.(); }

  // --- Det som kommer fra de andre ---

  heard(d, seat, pal) {
    const { game, chapter } = this;
    const { quest } = chapter;
    const twin = this.twins[d.i];
    const { a } = d;
    if (a === 'f') { for (const row of Array.isArray(d.l) ? d.l.slice(0, 12) : []) this.streams(row, seat); return; }
    if (a === 'over') { if (twin && Array.isArray(d.r) && d.t > twin.turn && Number.isInteger(d.o)) this.handed(twin, d); return; }
    if (a === 'felt') { if (twin && d.t > twin.turn) this.fallen(twin, d); return; }
    if (a === 'bort') { if (twin && d.t > twin.turn) { twin.turn = d.t; twin.clear(); } return; }
    if (a === 'smell' || a === 'merke' || a === 'skudd' || a === 'spyd' || a === 'puff') { this.seen(d, twin); return; }
    if (a === 'liv') {
      const change = number(d.d, -5, 5, 0);
      this.lives = quest.lives = Math.max(0, quest.lives + change);
      if (change < 0 && quest.lives > 0) game.say(`${pal.name} got caught!\n${quest.lives} ${quest.lives > 1 ? 'lives' : 'life'} left`, 3);
      if (change < 0) chapter.lost?.(); else chapter.gained?.();
      if (this.leads) { this.stated = 0; if (quest.lives <= 0) this.ends(); }
      return;
    }
    if (['slo', 'dytt', 'mist', 'lam', 'skrem', 'fell', 'arm'].includes(a)) { if (twin?.mine && twin.m.away <= 0) this.struck(twin, d, seat); return; }
    if (this.leads) {
      if (a === 'kø' && Array.isArray(d.k)) { game.queue.push(...d.k.filter((k) => Object.hasOwn(KINDS, k)).slice(0, 6)); game.most = Math.max(game.most ?? 1, number(d.m, 0, 4)); this.stated = 0; }
      chapter.heard?.(d, pal);
      return;
    }
    if (seat !== this.boss) return;
    if (a === 'slutt') { chapter.defeated(); return; }
    if (a === 'tom') { this.twins.forEach((t) => { t.turn = Math.max(t.turn, number(d.t, 0, 1e6)); t.clear(); }); game.queue.length = 0; return; }
    if (a === 'stand') {
      if (Array.isArray(d.q)) game.queue = d.q.filter((k) => Object.hasOwn(KINDS, k));
      if (this.mine <= 0) this.lives = quest.lives = number(d.l, 0, 99);
      chapter.stands(d, this.fresh);
      this.fresh = false;
      return;
    }
    chapter.heard?.(d, pal);
  }

  streams(row, seat) {
    const twin = Array.isArray(row) && this.twins[row[0]];
    if (!twin || !(row[1] > twin.turn || (row[1] === twin.turn && (twin.owner === seat || twin.owner === null || seat < twin.owner)))) return;
    Object.assign(twin, { turn: row[1], owner: seat });
    twin.dress();
    twin.show(row);
  }

  handed(twin, d) {
    Object.assign(twin, { turn: d.t, owner: d.o });
    twin.dress();
    twin.show(d.r);
    if (twin.mine) twin.own();
  }

  // Det en venn gjorde med et monster som er etter deg.
  struck(twin, d, seat) {
    const { m } = twin;
    const { game } = this;
    const [x, z] = [number(d.x, -FAR, FAR), number(d.z, -FAR, FAR)];
    if (d.a === 'dytt') m.shove(x, z, number(d.l, 0, 4));
    if (d.a === 'mist') game.throwOff(m, number(d.s, 0, 6));
    if (d.a === 'lam') { game.crowd.stop(m); m.hunter.stun = Math.max(m.hunter.stun, number(d.s, 0, 10)); m.shaking = d.r === true; }
    if (d.a === 'skrem') m.hunter.fear = number(d.s, 0, 10);
    if (d.a === 'fell') game.fell(m, null, false);
    if (d.a === 'arm' && (d.s === 'L' || d.s === 'R')) game.sever(m, d.s, V(m.hunter.x - x, 0, m.hunter.z - z), true);
    if (d.a !== 'slo') return;
    const soaked = m.armour > 0 || m.blocks(x, z);
    const force = number(d.f, 0, HARDEST);
    const dizzy = Number.isFinite(d.d) ? number(d.d, 0, 3) : undefined;
    const dead = m.strike(x, z, number(d.p, 0, 10), force, dizzy);
    if (d.w && !soaked) { m.opened = 0; m.stall = 0.13; } else game.unbalance(m, { soaked, dead, force, dizzy });
    if (!dead) return;
    this.killer = seat;
    game.fell(m, V(m.hunter.x - x, 0.2, m.hunter.z - z).normalize(), false);
    this.killer = null;
  }

  // Et av dine falt. Kalles fra spillet.
  felled(m, way, yours) {
    const twin = this.twins.find((t) => t.m === m);
    if (!twin || this.hushed) return;
    twin.turn++;
    this.tell('felt', { i: twin.i, t: twin.turn, k: this.killer ?? (yours ? this.seat : null), x: short(way?.x ?? 0), z: short(way?.z ?? 1) });
    if (this.arena) Object.assign(twin, { owner: null, given: false });
  }

  fallen(twin, d) {
    const { m } = twin;
    twin.turn = d.t;
    this.hushed = true;
    if (m.away <= 0 && !this.game.scare) this.game.fell(m, V(number(d.x, -1, 1), 0.2, number(d.z, -1, 1)), d.k === this.seat);
    else m.banish();
    this.hushed = false;
    if (!this.arena) { m.away = Infinity; return; }
    twin.undress();
    Object.assign(twin, { owner: null, given: false, goal: null });
    m.away = Infinity;
  }

  seen(d, twin) {
    const { crowd, bane } = this.game;
    if (this.game.trip || ![d.x ?? 0, d.z ?? 0].every((v) => Number.isFinite(v) && Math.abs(v) < FAR)) return;
    this.hushed = true;
    crowd.bane ??= bane;
    if (d.a === 'smell') crowd.slam({ x: d.x, z: d.z }, number(d.f, 0, 20), number(d.s, 0, 20));
    if (d.a === 'puff') crowd.onHeave({ x: d.x, z: d.z }, number(d.r, 0, 8), number(d.f, 0, 4));
    if (d.a === 'merke') crowd.mark(d.x, d.z, number(d.w, 0, 6), number(d.t, 0, 6), d.k === true, number(d.p, 0, 10));
    if (d.a === 'spyd' && twin?.on && twin.goal) this.game.shooters.copy(twin.m, { x: d.x, y: number(d.y, 0, 6), z: d.z });
    if (d.a === 'skudd' && twin?.on && twin.goal && d.h) {
      const { h } = d;
      crowd.onShoot(twin.m, { fan: number(h.fan, 1, 9), spread: number(h.spread, 0, 2), speed: number(h.speed, 1, 20), size: number(h.size, 0.02, 1), plasma: h.plasma === true });
    }
    this.hushed = false;
  }

  // --- Det vi gjør for hvert bilde ---

  update(delta) {
    const { game } = this;
    super.update(delta);
    this.mine = Math.max(0, this.mine - delta);
    if (this.twins.length !== game.monsters.length || this.twins[0]?.m !== game.monsters[0]) this.twins = game.monsters.map((m, i) => new Twin(this, m, i));
    this.counting();
    if (this.follows) this.remember();
    if (!this.company) { for (const t of this.twins) if (t.owner !== null) { if (t.on) t.own(); t.owner = null; t.given = false; } return; }
    for (const t of this.twins) {
      t.heard += delta;
      t.held += delta;
      if (!t.mine && t.owner !== null && t.heard > LOST) this.missing(t);
      if (this.leads && t.owner === null && (t.m.away <= 0 || !this.arena)) { t.turn++; t.owner = this.seat; t.held = 0; }
      if (t.mine) this.keep(t);
    }
    if ((this.streamed -= delta) > 0) return;
    this.streamed = MOVES;
    const rows = this.twins.filter((t) => t.mine).map((t) => t.row);
    if (rows.length) this.tell('f', { l: rows });
  }

  // Den som hadde det, er borte eller har pause.
  missing(t) {
    if (this.leads) { t.turn++; t.own(); t.given = false; } else if (t.heard > 2 * LOST) t.clear();
  }

  // Skal det fortsatt være etter deg?
  keep(t) {
    const { m } = t;
    if (m.away > 0) return;
    if (this.arena && !t.given && m.sunk > 0) return; // på vei opp
    const first = !t.given;
    t.given = true;
    if (!this.arena && this.game.scare) return; // det som tok deg, går et stykke unna etterpå, akkurat som når du er alene
    if (!this.fit) { const to = this.best(m, false); if (to !== null && !(first && m.sunk > 0)) this.give(t, to); return; }
    if (first) { const to = this.best(m, true); if (to !== null && to !== this.seat) this.give(t, to); return; }
    if (m.attack || reels(m)) return; // en boss som bare rykker til av slagene dine, kan fortsatt snu seg mot en venn
    const keeps = m.kind.title ? this.chapter.keeps ?? BOSS_KEEPS : this.arena ? KEEPS : HALL_KEEPS;
    if (t.held < keeps) return;
    t.held = m.kind.title ? 0 : keeps - 1;
    const to = this.best(m, false);
    if (to === null) return;
    if (!this.arena && this.shares(t)) return;
    const pal = this.pals.find((p) => p.seat === to);
    if (m.kind.title || gap(pal, m.hunter) + (this.arena ? NEARER : HALL_NEARER) < gap(this.game.head, m.hunter)) this.give(t, to);
  }

  // I gangene skal alle ha noe etter seg. Har en av vennene ingen, får den ett av dine som ikke jager.
  shares(t) {
    const mine = this.twins.filter((o) => o.mine && o.m.away <= 0);
    if (mine.length < 2 || t.m.hunter.state === 'jager') return false;
    const bare = this.pals.find((p) => p.fit && p.guest?.shown && !this.twins.some((o) => o.owner === p.seat && o.m.away <= 0));
    if (!bare || mine.some((o) => o !== t && o.m.hunter.state !== 'jager' && gap(bare, o.m.hunter) < gap(bare, t.m.hunter))) return false;
    this.give(t, bare.seat);
    return true;
  }

  // Den det passer best at monsteret går etter.
  best(m, self) {
    const load = (seat) => LOAD * this.twins.filter((t) => t.m !== m && t.owner === seat && t.m.away <= 0).length;
    const all = this.pals.filter((p) => p.fit && p.guest?.shown).map((p) => [gap(p, m.hunter) + load(p.seat), p.seat]);
    if (self) all.push([gap(this.game.head, m.hunter) + load(this.seat), this.seat]);
    return all.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  }

  give(t, to) {
    t.turn++;
    const { row } = t;
    this.tell('over', { i: t.i, t: t.turn, o: to, r: row });
    t.owner = to;
    t.heard = 0;
    t.dress();
    t.show(row);
  }

  // Et monster tok deg, og nå er du tilbake. De som ingen andre kunne ta over, går ned i bakken og kommer opp på nytt.
  again() {
    const { game } = this;
    const mine = this.twins.filter((t) => t.mine && t.m.away <= 0);
    this.calling(mine.map((t) => t.m.name));
    for (const t of mine) { t.turn++; this.tell('bort', { i: t.i, t: t.turn }); t.clear(); }
    for (const t of this.twins) if (t.on) { t.m.root.visible = true; t.m.sunk = 0; }
    game.pause = 3;
  }

  // Flere fiender på vei opp. Det er lederen som slipper dem løs.
  calling(kinds) {
    const { game } = this;
    if (!kinds.length) return;
    if (this.leads) { game.queue.push(...kinds); this.stated = 0; } else this.tell('kø', { k: kinds, m: game.most ?? 1 }, this.boss);
  }

  // Alle monstrene er borte hos alle.
  empty() {
    const turn = Math.max(0, ...this.twins.map((t) => t.turn)) + 1;
    for (const t of this.twins) { t.turn = turn; t.clear(); }
    if (this.leads && this.company) this.tell('tom', { t: turn });
  }

  lead(delta) {
    if ((this.stated -= delta) > 0) return;
    this.stated = STATE;
    this.tell('stand', this.stand);
  }

  get stand() { return { ...this.chapter.standing, l: this.chapter.quest.lives, q: this.game.queue }; }

  // Alt en som bare ser på, trenger for å vise det samme.
  get moves() { return ['f', { l: this.twins.map((t) => t.row) }]; }
}
