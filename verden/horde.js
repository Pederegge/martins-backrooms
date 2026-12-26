// Horden i Build to survive: monstre som graver seg opp i skogen om natten, går mot gullbananen og slår i stykker det som er i veien.
// De bruker figurene til de vanlige monstrene, men går etter villvei.js, så de kan gå opp trapper, stiger og ramper. Noen klatrer rett opp.
// Når de ikke fram, hogger de på det nærmeste du har bygget, og er det for høyt, kaster de stein.
import * as THREE from 'three';
import { attackOf } from '../monstre/angrep.js';
import { loadFigure } from '../monstre/figur.js';
import { Monster } from '../monstre/monster.js';
import { reach as toss } from './kokos.js';
import { gap } from './smaatt.js';
import { outside } from './vakter.js';
import { Ways } from './villvei.js';

const FIGURES = { vanlig: 'monster', liten: 'monster-liten', kryper: 'monster-kryper', stor: 'monster-stor', hornet: 'monster-hornet', kjempe: 'monster-kjempe' };
const MOVES = './figurer/angrep.glb';
// tough er hvor mye de tåler, speed meter i sekundet, bite hva et slag gjør med det du har bygget, climbs om den klatrer rett opp, og from natten den kan komme.
// cost er hvor mye den teller av natten.
export const BREEDS = {
  liten: { tough: 2, speed: 2.0, bite: 1, from: 1, cost: 1 },
  vanlig: { tough: 3, speed: 1.45, bite: 1.6, from: 1, cost: 1.3 },
  kryper: { tough: 2, speed: 2.3, bite: 1, climbs: true, from: 2, cost: 1.5 },
  stor: { tough: 6, speed: 1.2, bite: 3, from: 3, cost: 2.4 },
  hornet: { tough: 8, speed: 1.35, bite: 3.6, from: 4, cost: 3 },
  kjempe: { tough: 24, speed: 1.0, bite: 7, boss: true, from: 5, cost: 6 },
};
const BOSS = 5;           // hver femte natt kommer en kjempe
const MOST = 7;           // så mange kan være oppe samtidig
const [WIND, END] = [0.75, 1.45]; // sekunder fra varselet til slaget, og til den er klar igjen
const AIM = 2.6;          // så langt til siden rekker de når de hogger på noe
const [LOW, TALL] = [0.7, 3.1]; // og så langt ned og opp
const CROWD = 3;          // så mange går etter deg samtidig, resten går etter bananen
const SMELL = 4.5;        // er du så nær, går de etter deg
const PLAN = 0.22;        // sekunder mellom hver gang én av dem får en ny vei
const RISE = 1.5;         // meter i sekundet oppover når de klatrer
const DRAWN = 46;
const FPS = 30;
const STEP = Math.PI * 2 / 12;
const between = (a, b) => a + (b - a) * Math.random();
const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];

// Hvem som kommer denne natten, i den rekkefølgen de graver seg opp.
export function hordeOf(night, random = Math.random) {
  let left = 4 + 2.6 * (night - 1);
  const list = [];
  const boss = night % BOSS === 0;
  if (boss) left *= 0.7;
  const kinds = Object.keys(BREEDS).filter((k) => BREEDS[k].from <= night && !BREEDS[k].boss);
  // Et nytt slag er alltid med den første natten det kan komme.
  for (const k of kinds) if (BREEDS[k].from === night && night > 1) { list.push(k); left -= BREEDS[k].cost; }
  while (left > 0.5) {
    const k = kinds[Math.floor(random() * kinds.length)];
    list.push(k);
    left -= BREEDS[k].cost;
  }
  list.sort(() => random() - 0.5);
  if (boss) for (let i = 0; i < night / BOSS; i++) list.splice(Math.floor(list.length * 0.6), 0, 'kjempe');
  return list;
}

class Foe {
  constructor(horde, monster) {
    Object.assign(this, { horde, m: monster, up: false, trail: [], think: 0, act: null, climb: null, still: 0, rest: 0, sting: 0, stun: 0 });
  }

  get x() { return this.m.hunter.x; }

  get z() { return this.m.hunter.z; }

  get h() { return this.m.hunter.y; }

  get size() { return this.m.kind.size; }

  // Lever den, og er den over bakken så du kan treffe den?
  get there() { return this.up && this.life > 0 && this.m.sunk < 0.6; }

  rise(kind, { x, z, h }, tough) {
    const { m } = this;
    const { hunter } = m;
    m.rise(kind, { x, z });
    Object.assign(this, { kind, mark: null, lost: 0, up: true, breed: BREEDS[kind], life: BREEDS[kind].tough * tough, trail: [], think: 0, act: null, climb: null, still: 0, rest: between(0, 1), sting: 0, stun: 0, lean: 0, told: false });
    m.friendly = m.shield = 0;
    m.armour = 0;
    hunter.y = h;
    hunter.turn = Math.atan2(this.horde.core.x - x, this.horde.core.z - z);
    m.show();
  }

  // Et slag, en pil eller piggene. way er veien den dyttes. Svarer ja når den falt.
  hurt(much, way = null, hard = 1) {
    if (!this.there) return false;
    const { m, horde } = this;
    this.life -= much;
    m.hurt = 1;
    const front = way ? way.x * Math.sin(m.hunter.turn) + way.z * Math.cos(m.hunter.turn) : -1;
    m.jolt.ahead.speed += 5 * hard * Math.sign(front || 1);
    m.jolt.aside.speed += 3 * hard * (Math.random() - 0.5);
    m.voice.once(this.life > 0 ? 'slag' : 'dunk', 0.8);
    if (this.life > 0) {
      if (!this.breed.boss && way && hard > 0.8) { this.stun = Math.max(this.stun, 0.35); this.act = null; }
      return false;
    }
    m.voice.once('hyl2', 0.5);
    if (this.climb) { m.hunter.y = this.climb.from; this.climb = null; }
    m.topple(way);
    this.act = null;
    horde.felled++;
    horde.onFell?.(this);
    return true;
  }

  // --- Hvert bilde ---

  update(delta, eye, look) {
    const { m, horde } = this;
    const { hunter } = m;
    m.hurt = Math.max(0, (m.hurt ?? 0) - delta * 5);
    const glow = this.act && this.act.time < WIND ? this.act.time / WIND : 0;
    const k = 0.09 * m.hurt * m.hurt;
    m.figure.uniforms.uAura.value.set(0.2 * glow + k, 0.013 * glow + k, k);
    if (this.life <= 0) {
      m.dig(delta, 1, eye, look);
      if (m.sunk >= 1) { this.up = false; m.root.visible = false; }
      return;
    }
    if (!m.dig(delta * 1.6, 1, eye, look)) return;
    m.time += delta;
    this.stun = Math.max(0, this.stun - delta);
    this.rest = Math.max(0, this.rest - delta);
    this.sting = Math.max(0, this.sting - delta);
    let pace = 0;
    if (this.stun > 0) m.figure.play('Stå', { speed: 0.3 });
    else if (this.act) this.strike(delta);
    else if (this.climb) this.scale(delta);
    else pace = this.walk(delta);
    if (!this.climb) this.spread(delta);
    this.watch(delta);
    hunter.speed = pace;
    if (!this.act && !(this.stun > 0)) {
      const name = this.climb ? 'Gå' : pace < 0.2 ? 'Stå' : pace > 1.7 ? 'Løp' : 'Gå';
      m.figure.play(name, { speed: name === 'Stå' ? 1 : (this.climb ? 1.4 : pace / { Gå: 1.2, Løp: 3 }[name]) / this.size });
    }
    m.show();
    // Oppover en vegg ligger kroppen inntil.
    this.lean += ((this.climb?.up ? 1 : 0) - this.lean) * Math.min(1, delta * 8);
    if (this.lean > 0.01) { m.root.rotateX(-1.25 * this.lean); m.root.position.y += 0.35 * this.lean * this.size; }
    m.draw(eye, look);
    if (Math.hypot(this.x - eye.x, this.z - eye.z) > DRAWN) for (const o of m.figure.meshes) o.visible = false;
    m.pose(delta, horde.eyeOf(this, eye));
    m.voice.update(m.root.position, eye, { present: true, chasing: pace > 1 });
    this.moan(delta);
  }

  // To av dem står aldri oppå hverandre, og ingen av dem inni bananen.
  spread(delta) {
    const { horde } = this;
    let [dx, dz] = [0, 0];
    const from = (o, room) => {
      const off = gap(o, this);
      if (off >= room) return;
      const a = off > 0.02 ? Math.atan2(this.x - o.x, this.z - o.z) : horde.foes.indexOf(this) * 0.9;
      dx += Math.sin(a) * (1 - off / room);
      dz += Math.cos(a) * (1 - off / room);
    };
    for (const o of horde.foes) if (o !== this && o.there && Math.abs(o.h - this.h) < 1) from(o, 0.5 * (o.size + this.size));
    if (Math.abs(horde.core.h - this.h) < 1) from(horde.core, 0.5 + 0.35 * this.size);
    if (dx || dz) this.shift(dx * 2.2 * delta, dz * 2.2 * delta);
  }

  // Flytter den litt hvis det er gulv og plass der.
  shift(dx, dz) {
    const { hunter } = this.m;
    const { ways } = this.horde;
    const [x, z] = [hunter.x + dx, hunter.z + dz];
    if (Math.abs(ways.floor(x, z, this.h) - this.h) < 0.3 && ways.open(x, z, this.h)) Object.assign(hunter, { x, z });
  }

  // Har den ikke kommet noen vei på lenge, graver den seg ned og kommer opp et annet sted. Ellers tok natten aldri slutt.
  watch(delta) {
    if (this.act || !this.mark || gap(this, this.mark) > 1 || Math.abs(this.h - this.mark.h) > 1) { this.mark = { x: this.x, z: this.z, h: this.h }; this.lost = 0; return; }
    this.lost += delta;
    if (this.lost < 9) return;
    const at = this.horde.place();
    const { life } = this;
    this.horde.dust(this.x, this.h, this.z, 1);
    if (at) { this.rise(this.kind, at, 1); this.life = life; }
    this.lost = 0;
  }

  moan(delta) {
    this.growl = (this.growl ?? between(1, 5)) - delta;
    if (this.growl > 0) return;
    this.growl = between(4, 10);
    this.m.voice.once('knurr', 0.55);
  }

  turn(delta, x, z, quick = 7) {
    const { hunter } = this.m;
    const to = Math.atan2(x - hunter.x, z - hunter.z) - hunter.turn;
    hunter.turn += Math.atan2(Math.sin(to), Math.cos(to)) * Math.min(1, delta * quick);
  }

  // Hva den er ute etter nå: deg når du er nær og på samme høyde, ellers bananen.
  aim() {
    const { player, core } = this.horde;
    const far = gap(this, player);
    // Bare noen få går mot deg samtidig, så du ikke blir klemt inne.
    const others = this.horde.foes.filter((f) => f !== this && f.there && f.angry).length;
    this.angry = !player.away && others < CROWD && far < (this.angry ? SMELL + 2 : SMELL) && Math.abs(player.h - this.h) < 1.5;
    return this.angry ? player : core;
  }

  walk(delta) {
    const { horde, m, breed } = this;
    const { hunter } = m;
    const { player } = horde;
    const goal = this.aim();
    const near = gap(this, goal);
    const level = Math.abs(goal.h - this.h) < 1.3;
    const arm = 0.75 + 0.5 * this.size + (goal === horde.core ? 0.35 : 0);
    if (near < arm && level) {
      // Kommer den helt inntil deg, går den et skritt tilbake.
      if (goal === player && near < 0.7 * arm) this.back(delta, goal);
      this.turn(delta, goal.x, goal.z);
      if (!this.rest) this.begin(goal === horde.core ? { core: true } : { player: true });
      return 0;
    }
    if (this.spiked()) return 0;
    this.think -= delta;
    if (this.think < 0 && horde.turn()) this.plan(goal);
    // Det siste stykket går den rett mot deg.
    if (level && near < 3 && horde.ways.clear({ x: this.x, z: this.z, h: this.h }, goal)) return this.go(delta, goal);
    while (this.trail.length && this.trail[0].how === 'go' && gap(this.trail[0].to, this) < 0.55) this.trail.shift();
    const next = this.trail[0];
    if (!next) return this.siege(delta, goal);
    if (next.how === 'go') {
      const pace = this.go(delta, next.to);
      this.still = gap(this, this.spot ?? { x: 99, z: 99 }) > 0.35 ? 0 : this.still + delta;
      if (!this.still) this.spot = { x: this.x, z: this.z };
      // Står den fast, er det noe i veien.
      if (this.still > 1.1) { this.still = 0; this.think = 0; if (!this.smash(goal)) this.trail.shift(); }
      return pace;
    }
    this.trail.shift();
    this.climb = { to: next.to, by: next.by, from: this.h, x: hunter.x, z: hunter.z, time: 0, up: next.to.h > this.h };
    return breed.speed;
  }

  back(delta, from) {
    const pace = (1.6 * delta) / (gap(this, from) || 1);
    this.shift((this.x - from.x) * pace, (this.z - from.z) * pace);
  }

  plan(goal) {
    const { ways } = this.horde;
    const { climbs } = this.breed;
    this.think = between(1.6, 2.6);
    const from = { x: this.x, z: this.z, h: this.h };
    const way = ways.find(from, goal, null, climbs ? null : (l) => l.how !== 'up' || l.ladder);
    const end = way.at(-1)?.to;
    this.trail = way.slice(1);
    this.open = Boolean(end) && gap(end, goal) < 1.9 && Math.abs(end.h - goal.h) < 1.2;
    // De som klatrer, tar den nærmeste stammen eller stolpen rett opp når det ikke er noen annen vei.
    if (!this.open && climbs && goal.h - this.h > 1.5 && this.trail.length < 2) {
      const top = ways.near(goal);
      if (top && gap(top, this) < 6) this.trail = [{ to: top, how: 'up' }];
    }
    if (!this.open) this.think += 2;
  }

  // Går mot et punkt, og svarer med farten. De holder litt avstand til hverandre.
  go(delta, to) {
    const { m, horde, breed } = this;
    const { hunter } = m;
    let [dx, dz] = [to.x - hunter.x, to.z - hunter.z];
    const far = Math.hypot(dx, dz) || 1;
    [dx, dz] = [dx / far, dz / far];
    for (const o of horde.foes) {
      if (o === this || !o.there || Math.abs(o.h - this.h) > 1) continue;
      const off = gap(o, this);
      const room = 0.55 * (o.size + this.size);
      if (off < room && off > 0.01) { dx += ((this.x - o.x) / off) * (1 - off / room) * 1.2; dz += ((this.z - o.z) / off) * (1 - off / room) * 1.2; }
    }
    const pace = breed.speed * horde.haste * (this.h < -0.2 ? 0.6 : 1);
    const move = Math.min(far, pace * delta);
    const [x, z] = [hunter.x + dx * move, hunter.z + dz * move];
    const h = horde.ways.floor(x, z, this.h);
    if (Math.abs(h - this.h) < 0.75 && horde.ways.open(x, z, h)) {
      hunter.x = x;
      hunter.z = z;
      hunter.y += (h - hunter.y) * Math.min(1, delta * 10);
    } else {
      const under = horde.ways.floor(hunter.x, hunter.z, this.h);
      // Gulvet er borte under den, så den faller.
      if (under < this.h - 0.3) hunter.y = Math.max(under, hunter.y - 7 * delta);
    }
    this.turn(delta, to.x, to.z);
    return pace;
  }

  // Opp en vegg, en stige eller en stamme, eller ned fra en kant.
  scale(delta) {
    const { climb: c, m } = this;
    const { hunter } = m;
    c.time += delta;
    const { to } = c;
    if (c.up) {
      // Først inn til veggen, så opp, og så over kanten.
      const wall = c.by ? { x: c.by.x + ((c.x - c.by.x) / (gap(c, c.by) || 1)) * (c.by.r + 0.3), z: c.by.z + ((c.z - c.by.z) / (gap(c, c.by) || 1)) * (c.by.r + 0.3) } : { x: c.x + (to.x - c.x) * 0.4, z: c.z + (to.z - c.z) * 0.4 };
      const inn = Math.min(1, c.time / 0.4);
      hunter.y = Math.min(to.h, hunter.y + RISE * delta * (inn < 1 ? 0.3 : 1));
      const over = hunter.y >= to.h - 0.05 ? (c.over = (c.over ?? 0) + delta / 0.45) : 0;
      const at = { x: c.x + (wall.x - c.x) * inn, z: c.z + (wall.z - c.z) * inn };
      hunter.x = at.x + (to.x - at.x) * Math.min(1, over);
      hunter.z = at.z + (to.z - at.z) * Math.min(1, over);
      this.turn(delta, c.by?.x ?? to.x, c.by?.z ?? to.z, 10);
      // Er det den klatret mot, borte, slipper den taket.
      if (over >= 1) { hunter.y = this.horde.ways.floor(to.x, to.z, to.h); this.climb = null; }
      return;
    }
    const need = 0.35 + 0.16 * Math.sqrt(Math.max(0, c.from - to.h));
    const t = Math.min(1, c.time / need);
    hunter.x = c.x + (to.x - c.x) * Math.min(1, t * 1.4);
    hunter.z = c.z + (to.z - c.z) * Math.min(1, t * 1.4);
    hunter.y = c.from + (to.h - c.from) * t * t;
    this.turn(delta, to.x, to.z, 10);
    if (t === 1) { this.climb = null; this.horde.dust(to.x, to.h, to.z); }
  }

  // Den kommer ikke lenger. Da hogger den på det som er i veien, eller kaster stein.
  siege(delta, goal) {
    const { horde } = this;
    if (this.open) { const pace = this.go(delta, goal); this.think = Math.min(this.think, 0.3); return pace; }
    this.turn(delta, goal.x, goal.z);
    if (this.rest) return 0;
    if (this.smash(goal)) return 0;
    // Ingenting å hogge på her. Gå nærmere, og kast når det ikke går.
    const flat = { x: goal.x, z: goal.z, h: this.h };
    if (gap(this, goal) > 5.5) { const before = { x: this.x, z: this.z }; const pace = this.go(delta, flat); if (gap(this, before) > 0.2 * pace * delta) return pace; }
    this.begin({ stone: true });
    return 0;
  }

  // Finner noe å hogge på, helst det som er mellom den og målet. Svarer ja når den fant noe.
  smash(goal) {
    if (this.rest) return true;
    const { horde } = this;
    const [gx, gz] = [goal.x - this.x, goal.z - this.z];
    const long = Math.hypot(gx, gz) || 1;
    let best = null;
    for (const p of horde.hut.parts.values()) {
      const [x, y, z] = p.pose.at;
      const [dx, dz] = [x - this.x, z - this.z];
      const far = Math.max(0, Math.hypot(dx, dz) - 0.7);
      if (far > AIM + 0.4 * this.size - 0.7 || y - this.h > TALL + 0.8 * (this.size - 1) || y - this.h < -LOW || p[0] === 'pigger') continue;
      const ahead = (dx * gx + dz * gz) / (long * (Math.hypot(dx, dz) || 1));
      const score = far + 0.35 * Math.max(0, y - this.h) - 1.1 * ahead + (['vegg', 'dor', 'stolpe', 'rekkverk'].includes(p[0]) ? 0 : 0.5);
      if (!best || score < best.score) best = { p, score };
    }
    if (!best) return false;
    this.begin({ part: best.p });
    return true;
  }

  // --- Slagene ---

  begin(what) {
    const { m } = this;
    const how = attackOf(m);
    const clip = m.figure.actions[how.clip] ? how.clip : 'Angrep';
    this.act = { ...what, clip, time: 0, speed: clip === how.clip ? how.hits[0] / FPS / WIND : 0.6, done: false };
    if (what.player || Math.random() < 0.3) m.voice.once(what.player ? 'sug' : 'knurr', 0.6);
  }

  strike(delta) {
    const { act, m, horde } = this;
    act.time += delta;
    m.figure.play(act.clip, { once: true, fade: 0.12, speed: act.time < WIND ? act.speed : 1 });
    const at = act.player ? horde.player : act.part ? { x: act.part.pose.at[0], z: act.part.pose.at[2] } : horde.core;
    if (act.time < WIND) this.turn(delta, at.x, at.z, 6);
    if (act.time >= WIND && !act.done) {
      act.done = true;
      if (act.player) { if (gap(this, at) < 1.15 + 0.6 * this.size && Math.abs(at.h - this.h) < 1.6) horde.onPlayer(this); } else if (act.core) horde.onCore(this.breed.bite, this);
      else if (act.stone) horde.throw(this);
      else this.hew(act.part);
    }
    if (act.time > END) { this.act = null; this.rest = between(0.15, 0.7); }
  }

  hew(part) {
    const { horde } = this;
    const [x, y, z] = horde.hut.middle(part);
    horde.game.sound?.from('knirk', [x, y, z], { level: 0.9, rate: 0.8 + 0.3 * Math.random(), reach: 7 });
    horde.dust(x, y, z, 0.5);
    if (horde.hut.strike(part, this.breed.bite)) { horde.game.sound?.from('kroppsfall', [x, y, z], { level: 1, rate: 0.8, reach: 8 }); this.think = 0; }
  }

  // Piggene stikker den som går på dem, og slites litt hver gang.
  spiked() {
    if (this.sting) return false;
    for (const p of this.horde.spikes) {
      const [x, y, z] = p.pose.at;
      if (Math.abs(x - this.x) > 1.15 || Math.abs(z - this.z) > 1.15 || Math.abs(y - this.h) > 0.8) continue;
      this.sting = 0.9;
      this.horde.hut.strike(p, this.breed.boss ? 2 : 0.7);
      this.hurt(1, v.set(this.x - x, 0, this.z - z), 1);
      return true;
    }
    return false;
  }
}

export class Horde {
  // core er det de vil ha: { x, z, h }. onCore(hvor mye, hvem) og onPlayer(hvem) tar modusen seg av.
  constructor(chapter, { hut, core, onCore, onPlayer, onFell }) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, hut, core, onCore, onPlayer, onFell, ways: new Ways(bane), foes: [], queue: [], spikes: [], player: { x: 0, z: 0, h: 0, away: true }, felled: 0, wait: 0, slot: 0, haste: 1, tough: 1, ready: false });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    this.stones = this.pebbles();
    this.loading = this.fetch().catch((error) => console.error(error));
  }

  // Figurene hentes mens det er dag, og settes inn én om gangen så bildet ikke stopper.
  async fetch() {
    const names = Object.keys(FIGURES);
    const [moves, ...files] = await Promise.all([MOVES, ...names.map((k) => `./figurer/${FIGURES[k]}.glb`)].map(loadFigure));
    if (this.gone) return;
    this.files = Object.fromEntries(names.map((k, i) => [k, files[i]]));
    this.moves = [moves, moves];
  }

  make() {
    const { game, bane } = this;
    // Den siste kan være kjempen, og de andre kan være alt annet. Slik blir det færre former i minnet.
    const last = this.foes.length === MOST - 1;
    const files = Object.fromEntries(Object.entries(this.files).filter(([k]) => k === 'vanlig' || (k === 'kjempe') === last));
    const m = new Monster(files, outside, bane, game.sound.master, game.context, { moves: this.moves });
    m.root.visible = false;
    m.sunk = 1;
    m.onFall = () => this.dust(m.hunter.x, m.hunter.y, m.hunter.z, 1);
    this.group.add(m.root);
    this.foes.push(new Foe(this, m));
    if (this.foes.length === MOST) this.ready = true;
  }

  get left() { return this.queue.length + this.foes.filter((f) => f.up && f.life > 0).length; }

  // De som er så nær at du må passe på.
  near(at, far) { return this.foes.some((f) => f.there && gap(f, at) < far && Math.abs(f.h - at.y) < 5); }

  send(night) {
    this.queue = hordeOf(night);
    this.tough = 1 + 0.08 * (night - 1);
    this.haste = Math.min(1.45, 0.92 + 0.05 * night);
    this.most = Math.min(MOST, 2 + night);
    this.wait = 1;
    // De kommer fra noen få kanter hver natt, så det går an å bygge mot dem.
    const sides = Math.min(4, 1 + Math.floor(night / 2));
    this.sides = Array.from({ length: sides }, () => Math.random() * Math.PI * 2);
  }

  clear() {
    this.queue = [];
    for (const f of this.foes) { f.up = false; f.life = 0; f.act = f.climb = null; f.m.settle(); f.m.sunk = 1; f.m.root.visible = false; }
    for (const s of this.stones) s.visible = false;
  }

  // Et sted i skogen der det går an å stå, langt nok unna deg.
  place() {
    const { core, player, ways } = this;
    for (let i = 0; i < 40; i++) {
      const a = this.sides[Math.floor(Math.random() * this.sides.length)] + between(-0.45, 0.45) + (i > 15 ? i * STEP : 0);
      const far = between(20, 30);
      const [x, z] = [core.x + Math.cos(a) * far, core.z + Math.sin(a) * far];
      const n = ways.near({ x, z, h: this.bane.earth(x, z) });
      if (!n || n.h > this.bane.earth(n.x, n.z) + 0.2 || n.h < 0.2 || gap(n, player) < 9) continue;
      return n;
    }
    return null;
  }

  turn() { if (this.plans > 0) return false; this.plans = PLAN; return true; }

  eyeOf(foe, eye) { return foe.act?.player || foe.angry ? eye : w.set(this.core.x, this.core.h + 0.8, this.core.z); }

  update(delta) {
    const { game } = this;
    this.ways.warm(12);
    this.plans = (this.plans ?? 0) - delta;
    if (this.files && !this.ready) { this.make(); return; }
    const { head } = game;
    Object.assign(this.player, { x: head.x, z: head.z, h: this.ways.floor(head.x, head.z, head.y - 0.6), away: Boolean(game.trip || game.slings?.hanging) });
    this.look = (this.look ?? 0) - delta;
    if (this.look < 0) { this.look = 0.4; this.spikes = [...this.hut.parts.values()].filter((p) => p[0] === 'pigger'); }
    this.wait -= delta;
    if (this.queue.length && this.ready && this.wait < 0 && this.foes.filter((f) => f.up).length < this.most) {
      const boss = this.queue[0] === 'kjempe';
      const free = this.foes.find((f, i) => !f.up && (i === MOST - 1) === boss);
      const at = free && this.place();
      if (at) {
        const kind = this.queue.shift();
        free.rise(kind, at, this.tough);
        this.wait = between(1.6, 4);
        free.m.voice.once(boss ? 'uhyre' : 'knurr', boss ? 1.4 : 0.9);
        this.dust(at.x, at.h, at.z, 1.2);
      } else if (!free && this.queue.length > 1) { this.queue.push(this.queue.shift()); this.wait = 0.5; } else this.wait = 0.4;
    }
    for (const f of this.foes) if (f.up) f.update(delta, head, game.forward);
    this.fly(delta);
  }

  // --- Det du treffer ---

  // Den som er nærmest et punkt, innen far fra kroppen.
  at(point, far) {
    let best = null;
    for (const f of this.foes) {
      if (!f.there) continue;
      const y = point.y - f.m.root.position.y;
      if (y < -0.3 || y > 1.75 * f.size) continue;
      const off = Math.hypot(point.x - f.x, point.z - f.z) - 0.38 * f.size;
      if (off < far && (!best || off < best.off)) best = { f, off };
    }
    return best?.f ?? null;
  }

  // Alt det går an å sikte på.
  aims() { return this.foes.filter((f) => f.there).map((f) => ({ foe: f, position: f.m.root.position.clone().setY(f.m.root.position.y + 0.75 * f.size), radius: 0.45 * f.size })); }

  // Den første en pil går gjennom på veien fra a til b.
  pierced(a, b) {
    const way = w.copy(b).sub(a);
    const long = way.length() || 1;
    let best = null;
    for (const { foe, position, radius } of this.aims()) {
      const t = THREE.MathUtils.clamp(v.copy(position).sub(a).dot(way) / (long * long), 0, 1);
      const off = v.copy(a).addScaledVector(way, t).distanceTo(position);
      if (off < radius + 0.14 && (!best || t < best.t)) best = { foe, t, at: v.clone() };
    }
    return best;
  }

  // --- Steinene de kaster ---

  pebbles() {
    const g = new THREE.IcosahedronGeometry(0.17, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x5d6058 });
    return Array.from({ length: 6 }, () => { const s = new THREE.Mesh(g, material); s.visible = false; this.group.add(s); return s; });
  }

  throw(foe) {
    const s = this.stones.find((o) => !o.visible);
    if (!s) return;
    const { core, player, hut } = this;
    const from = foe.m.root.position.clone().setY(foe.h + 1.3 * foe.size);
    // Den nærmeste delen som henger høyt, eller deg når du er i nærheten.
    let to = null;
    if (!player.away && gap(foe, player) < 12 && Math.random() < 0.4) to = this.game.head.clone();
    else {
      let best = 99;
      for (const p of hut.parts.values()) { const [x, y, z] = p.pose.at; const far = Math.hypot(x - from.x, z - from.z) + 0.3 * Math.abs(y - from.y); if (far < best && far < 14) { best = far; to = new THREE.Vector3(...hut.middle(p)); s.part = p; } }
    }
    to ??= new THREE.Vector3(core.x, core.h + 0.6, core.z);
    const far = from.distanceTo(to);
    s.position.copy(from);
    s.speed = toss(from, to, 0.6 + far / 14);
    s.left = 3;
    s.bite = foe.breed.bite * 0.7;
    s.visible = true;
    this.game.sound?.from('kast', from.toArray(), { level: 0.9, reach: 7 });
  }

  fly(delta) {
    for (const s of this.stones) {
      if (!s.visible) continue;
      const before = s.position.clone();
      s.speed.y -= 9 * delta;
      s.position.addScaledVector(s.speed, delta);
      s.rotation.x += 6 * delta;
      s.left -= delta;
      const { x, y, z } = s.position;
      const { head } = this.game;
      if (!this.player.away && s.position.distanceTo(v.copy(head).setY(head.y - 0.3)) < 0.55) { this.onPlayer(null); this.shatter(s); continue; }
      const way = s.position.clone().sub(before);
      const part = this.hut.crossed(before, way, way.length())?.p;
      if (part) { this.hut.strike(part, s.bite); this.shatter(s); continue; }
      if (Math.hypot(x - this.core.x, z - this.core.z) < 0.7 && Math.abs(y - this.core.h - 0.6) < 0.8) { this.onCore(s.bite, null); this.shatter(s); continue; }
      if (s.left < 0 || y < this.bane.earth(x, z)) this.shatter(s);
    }
  }

  shatter(s) {
    s.visible = false;
    const { x, y, z } = s.position;
    this.game.sound?.from('steinklakk', [x, y, z], { level: 1, reach: 6 });
    this.dust(x, y, z, 0.4);
  }

  dust(x, y, z, big = 0.8) { this.game.world?.puffs?.ring(x, y + 0.1, z, big, { many: 5, size: 0.4 * big + 0.2, seconds: 0.8, up: 0.4 }); }

  dispose() {
    this.gone = true;
    this.clear();
    for (const { m } of this.foes) m.dispose();
    this.group.removeFromParent();
  }
}
