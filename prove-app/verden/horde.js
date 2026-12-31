// Horden i Build to survive: monstre som graver seg opp ytterst på stiene, følger dem inn til reiret, stjeler en gullkokosnøtt og løper mot skogen med den.
// De bruker figurene til de vanlige monstrene. Kommer du nær, går de etter deg. Stiene og murene er i borg.js og forsvar.js.
import * as THREE from 'three';
import { attackOf } from '../monstre/angrep.js';
import { between as roomFor } from '../monstre/avstand.js';
import { loadFigure } from '../monstre/figur.js';
import { Monster } from '../monstre/monster.js';
import { LANES } from './borg.js';
import { reach as toss } from './kokos.js';
import { TEAM } from './lett.js';
import { rules } from './nivaa.js';
import { gap } from './smaatt.js';
import { outside } from './vakter.js';
import { Ways } from './villvei.js';

const FIGURES = { vanlig: 'monster', liten: 'monster-liten', kryper: 'monster-kryper', stor: 'monster-stor', hornet: 'monster-hornet', kjempe: 'monster-kjempe' };
const MOVES = './figurer/angrep.glb';
// tough er hvor mye de tåler, speed meter i sekundet, bite hva et slag gjør på en mur, grabs hvor mange nøtter den tar, pays skrapjernet du får, og cost hvor mye den teller av en bølge.
// climbs hopper over murer og kommer opp til deg, throws kaster stein på deg når du står høyt, og horn tar nesten ikke skade av tårn og feller, bortsett fra spydet til den store buen.
export const BREEDS = {
  liten: { tough: 2, speed: 2.1, bite: 1.5, pays: 2, cost: 1 },
  vanlig: { tough: 3, speed: 1.55, bite: 2.5, pays: 3, cost: 1.4 },
  kryper: { tough: 2, speed: 2.5, bite: 2, pays: 4, climbs: true, from: 3, cost: 1.6 },
  stor: { tough: 8, speed: 1.2, bite: 5, pays: 6, throws: true, from: 4, cost: 3 },
  hornet: { tough: 7, speed: 1.5, bite: 5, pays: 8, horn: true, from: 5, cost: 3.2 },
  kjempe: { tough: 34, speed: 0.95, bite: 9, grabs: 3, pays: 40, boss: true, throws: true, cost: 9 },
};
// De fem første bølgene er bestemt: hvem som kommer, og på hvor mange av stiene.
const WAVES = [
  { lanes: 1, list: 'liten liten vanlig liten liten vanlig liten vanlig' },
  { lanes: 2, list: 'vanlig liten liten vanlig vanlig liten liten liten vanlig liten vanlig vanlig liten' },
  { lanes: 2, list: 'kryper liten kryper vanlig vanlig kryper liten liten kryper vanlig kryper vanlig kryper liten kryper vanlig' },
  { lanes: 3, list: 'stor liten liten vanlig stor kryper liten vanlig kryper stor liten vanlig kryper stor vanlig liten kryper stor' },
  { lanes: 3, list: 'hornet liten vanlig kryper hornet liten vanlig stor kryper liten hornet vanlig kryper kjempe' },
];
export const FIRST = WAVES.length;
const BOSS = 5;           // hver femte bølge kommer en kjempe
const MOST = 6;           // så mange kan være oppe samtidig
const [WIND, END] = [0.75, 1.45]; // sekunder fra varselet til slaget, og til den er klar igjen
const ROOM = 0.45;        // på skjerm stopper de så mye lenger unna, ellers fyller de hele bildet
const CROWD = 3;          // så mange går etter deg samtidig, resten går etter kokosnøtten
const SMELL = 3.6;        // er du så nær, går de etter deg
const ROOFED = 5;         // og så høyt over seg kjenner klatrerne deg
const PLAN = 0.22;        // sekunder mellom hver gang én av dem får en ny vei
const RISE = 2.1;         // meter i sekundet oppover når de klatrer
const [LEAP, OVER] = [0.75, 3]; // sekunder et hopp over en mur tar, og hvor langt det er
const HURL = 5;           // sekunder mellom steinene
const [HASTY, FAR] = [1.5, 20]; // så mye fortere går den ytterst på stien, og så langt ute begynner det
const APART = [1.1, 2.4]; // sekunder mellom hver som kommer, så de ikke går i klump
const FLEE = 0.8;         // så mye av farten har den igjen når den bærer på en nøtt
const BURN = 0.55;        // skade i sekundet når det brenner
const DRAWN = 75;         // så langt unna synes de
const BODY = ['Kropp'];
const FPS = 30;
const between = (a, b) => a + (b - a) * Math.random();
const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const UP = new THREE.Vector3(0, 1, 0);

// Hvem som kommer i denne bølgen, i den rekkefølgen de graver seg opp, og hvor mange stier de bruker.
// more er hvor mange flere det er fordi dere er flere, der 0 er ingen. De er av de samme slagene, og de kommer spredt.
export function waveOf(wave, random = Math.random, more = 0) {
  const { lanes, list } = plain(wave, random);
  if (more > 0 && wave > FIRST) more = TEAM.overlev.more * (1 + more) - 1;
  const kinds = list.filter((k) => !BREEDS[k].boss);
  for (let i = Math.round(more * list.length); i > 0; i--) list.splice(1 + Math.floor(random() * (list.length - 1)), 0, kinds[Math.floor(random() * kinds.length)]);
  return { lanes, list };
}

function plain(wave, random) {
  if (wave <= FIRST) { const { lanes, list } = WAVES[wave - 1]; return { lanes, list: list.split(' ') }; }
  let left = 24 + 3 * (wave - FIRST);
  const list = [];
  const boss = wave % BOSS === 0;
  if (boss) left *= 0.75;
  const kinds = Object.keys(BREEDS).filter((k) => !BREEDS[k].boss);
  while (left > 0.5) {
    const k = kinds[Math.floor(random() * kinds.length)];
    list.push(k);
    left -= BREEDS[k].cost;
  }
  if (boss) for (let i = 0; i < wave / BOSS - 0.5; i++) list.push('kjempe'); // til slutt
  return { lanes: LANES.length, list };
}

class Foe {
  constructor(horde, monster) {
    Object.assign(this, { horde, m: monster, up: false, trail: [], think: 0, act: null, climb: null, still: 0, rest: 0, stun: 0, slow: 1, dozy: 0, loot: 0, lane: 0, out: 0, pace: new THREE.Vector3() });
  }

  get x() { return this.m.hunter.x; }

  get z() { return this.m.hunter.z; }

  get h() { return this.m.hunter.y; }

  get size() { return this.m.kind.size; }

  // Lever den, og er den over bakken så du kan treffe den?
  get there() { return this.up && this.life > 0 && this.m.sunk < 0.6; }

  // Lufta mellom den og en som spiller på skjerm.
  get room() { return this.horde.game.inVR || this.prey.seat !== undefined ? 0 : ROOM; }

  // Den av dere den er etter.
  get prey() { return this.quarry ?? this.horde.player; }

  rise(kind, { x, z, h, lane }, tough) {
    this.times = (this.times ?? 0) + 1;
    this.quarry = null;
    this.quick = 1;
    const { m } = this;
    m.strain = m.aura = m.bred = null;
    const { hunter } = m;
    m.rise(kind, { x, z });
    Object.assign(this, { kind, mark: null, lost: 0, up: true, breed: BREEDS[kind], life: BREEDS[kind].tough * tough, trail: [], think: 0, act: null, climb: null, still: 0, rest: between(0, 1), stun: 0, lean: 0, leap: null, burning: 0, wet: 0, icy: false, by: '', lane, side: between(-0.8, 0.8), out: LANES[lane].long, hurl: between(1, HURL), called: false, loot: 0, dozy: 0, angry: false, eyed: false });
    this.full = this.life;
    m.friendly = m.shield = 0;
    m.armour = 0;
    hunter.y = h;
    hunter.turn = Math.atan2(this.horde.core.x - x, this.horde.core.z - z);
    m.show();
  }

  // Midt på kroppen.
  middle() { return this.m.root.position.clone().setY(this.m.root.position.y + 0.75 * this.size); }

  // Midt i hodet, der det er akkurat nå.
  brow() {
    const { Hode } = this.m.figure.bones;
    return Hode ? Hode.getWorldPosition(new THREE.Vector3()).addScaledVector(UP, 0.1 * this.size) : this.middle().addScaledVector(UP, 0.75 * this.size);
  }

  // way er veien den dyttes, og by er hvem som gjorde det: du, stokk, felle, tårn eller ild. Svarer ja når den falt.
  hurt(much, way = null, hard = 1, by = 'du') {
    if (!this.there) return false;
    const { m, horde } = this;
    if (horde.net?.follows) {
      // En venn styrer det. Slaget ditt sendes dit, og feller og tårn regnes ut der.
      if (by !== 'du') return false;
      m.hurt = 1;
      m.jolt.ahead.speed -= 5 * hard;
      m.voice.once('slag', 0.8);
      horde.net.hits(this, much, way, hard);
      return false;
    }
    this.by = by;
    this.life -= this.breed.horn && ['felle', 'tårn', 'lyn'].includes(by) ? much * 0.3 : much;
    if (this.life < 0.02) this.life = 0; // en rest så liten blir rundet til null hos vennene, og da faller den der og ikke her
    m.hurt = 1;
    const front = way ? way.x * Math.sin(m.hunter.turn) + way.z * Math.cos(m.hunter.turn) : -1;
    m.jolt.ahead.speed += 5 * hard * Math.sign(front || 1);
    m.jolt.aside.speed += 3 * hard * (Math.random() - 0.5);
    if (by !== 'ild' || this.life <= 0) m.voice.once(this.life > 0 ? 'slag' : 'dunk', 0.8);
    if (this.life > 0) {
      if (!this.breed.boss && way && hard > 0.8 && !this.leap) {
        this.stun = Math.max(this.stun, 0.35 * hard);
        this.act = null;
        if (!this.climb) for (let i = 0; i < 3; i++) this.shift(way.x * 0.16 * hard, way.z * 0.16 * hard); // og den skyves bakover
      }
      return false;
    }
    m.voice.once('hyl2', 0.5);
    if (this.climb) { m.hunter.y = this.climb.from; this.climb = null; }
    if (this.leap) { m.hunter.y = this.leap.h; this.leap = null; }
    m.topple(way);
    this.act = null;
    this.way = way;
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
    const lit = this.burning > 0 ? 0.13 + 0.05 * Math.sin(m.time * 17) : 0;
    m.figure.uniforms.uAura.value.set(0.2 * glow + k + lit, 0.013 * glow + k + 0.3 * lit, k);
    if (this.wet > 0) { const cold = this.icy ? 1.7 : 1; m.figure.uniforms.uAura.value.add(v.set(0.004, 0.035 * cold, 0.075 * cold)); } // vått og kaldt lys
    if (m.aura) m.figure.uniforms.uAura.value.add(v.set(...m.aura)); // mutasjonen eller pynten fra Produsenten, se tvborg.js
    if (this.life <= 0) {
      m.dig(delta, 1, eye, look);
      if (m.sunk >= 1) { this.up = false; m.root.visible = false; }
      return;
    }
    if (!m.dig(delta * 1.6, 1, eye, look)) return;
    m.time += delta;
    if (horde.net?.follows) { this.shadow(delta, eye, look); return; }
    this.stun = Math.max(0, this.stun - delta);
    this.rest = Math.max(0, this.rest - delta);
    if (this.burning > 0) { this.burning -= delta; if (this.hurt(BURN * delta, null, 0, 'ild')) return; }
    this.out = LANES[this.lane].along(this.x, this.z).s;
    const was = { x: this.x, z: this.z };
    let pace = 0;
    if (this.stun > 0) m.figure.play('Stå', { speed: 0.3 });
    else if (this.act) this.strike(delta);
    else if (this.climb) this.scale(delta);
    else if (this.leap) this.jump(delta);
    else pace = this.walk(delta);
    if (!this.climb && !this.leap) this.spread(delta);
    this.pace.lerp(v.set(this.x - was.x, 0, this.z - was.z).divideScalar(Math.max(delta, 0.001)), Math.min(1, delta * 5));
    this.watch(delta);
    hunter.speed = pace;
    if (!this.act && !(this.stun > 0)) {
      const name = this.climb || this.leap ? 'Gå' : pace < 0.2 ? 'Stå' : pace > 1.7 ? 'Løp' : 'Gå';
      m.figure.play(name, { speed: name === 'Stå' ? 1 : (this.climb || this.leap ? 1.4 : pace / { Gå: 1.2, Løp: 3 }[name]) / this.size });
    }
    this.present(delta, eye, look, pace);
  }

  present(delta, eye, look, pace) {
    const { m, horde } = this;
    m.show();
    // Oppover en vegg ligger kroppen inntil.
    this.lean += ((this.climb?.up ? 1 : 0) - this.lean) * Math.min(1, delta * 8);
    if (this.lean > 0.01) { m.root.rotateX(-1.25 * this.lean); m.root.position.y += 0.35 * this.lean * this.size; }
    m.draw(eye, look);
    // Kroppen synes helt fra skogkanten, så du ser dem komme lenge før de er framme. Det løse på figuren kommer først når de er nær.
    const away = Math.hypot(this.x - eye.x, this.z - eye.z);
    const ahead = (this.x - eye.x) * look.x + (this.z - eye.z) * look.z > 0.2 * away;
    for (const o of m.figure.meshes) if (BODY.includes(o.name)) o.visible = away < 4 || (ahead && away < DRAWN);
    m.pose(delta, horde.eyeOf(this, eye));
    m.voice.update(m.root.position, eye, { present: true, chasing: pace > 1 });
    this.moan(delta);
  }

  // --- Når en venn styrer det ---

  // Slik er det hos den som leder.
  row(i) {
    const { m, act } = this;
    const r = (x) => Math.round(x * 100) / 100;
    return [i, this.times, this.kind, r(this.x), r(this.z), r(this.h), r(m.hunter.turn), r(this.life), r(this.full), this.lane, r(this.lean), this.stun > 0 ? 1 : 0, this.burning > 0 ? 1 : 0, this.climb || this.leap ? 1 : 0, this.loot, ...(act ? [act.clip, r(act.time), act.speed] : [])];
  }

  show([, times, kind, x, z, h, turn, life, full, lane, lean, stun, burns, aloft, loot, clip, time, speed]) {
    if (!Object.hasOwn(BREEDS, kind) || !LANES[lane] || ![x, z, h, turn, life, full, lean].every((v) => Number.isFinite(v) && Math.abs(v) < 999)) return;
    if (!this.up || this.life <= 0 || this.seen !== times) {
      this.rise(kind, { x, z, h, lane }, 1);
      this.m.hunter.turn = turn;
      this.seen = times;
      this.m.voice.once('knurr', 0.9);
      this.horde.dust(x, h, z, 1.2);
    }
    if (life < this.life - 0.01) this.m.hurt = 1;
    Object.assign(this, { life, full, goal: { x, z, h, turn, lean }, stun: stun ? 0.3 : 0, burning: burns ? 0.5 : 0, aloft: aloft === 1, loot: Number.isInteger(loot) ? Math.min(3, Math.max(0, loot)) : 0, silent: 0 });
    if (!clip) this.act = null;
    else if (this.m.figure.actions[clip] && (this.act?.clip !== clip || time < this.act.time - 0.4)) { this.act = { clip, time, speed: Number.isFinite(speed) ? speed : 1 }; this.m.voice.once('knurr', 0.6); }
  }

  shadow(delta, eye, look) {
    const { m, goal } = this;
    const { hunter } = m;
    this.silent = (this.silent ?? 0) + delta;
    if (this.silent > 2) { this.up = false; m.root.visible = false; return; }
    const was = { x: this.x, z: this.z };
    if (goal) {
      const k = gap(goal, this) > 3 ? 1 : 1 - Math.exp(-9 * delta);
      hunter.x += (goal.x - hunter.x) * k;
      hunter.z += (goal.z - hunter.z) * k;
      hunter.y += (goal.h - hunter.y) * k;
      hunter.turn += Math.atan2(Math.sin(goal.turn - hunter.turn), Math.cos(goal.turn - hunter.turn)) * k;
      this.lean += (goal.lean - this.lean) * k;
    }
    this.pace.lerp(v.set(this.x - was.x, 0, this.z - was.z).divideScalar(Math.max(delta, 0.001)), Math.min(1, delta * 5));
    const pace = this.pace.length();
    hunter.speed = pace;
    if (this.stun > 0) m.figure.play('Stå', { speed: 0.3 });
    else if (this.act) { this.act.time += delta; m.figure.play(this.act.clip, { once: true, fade: 0.12, speed: this.act.time < WIND ? this.act.speed : 1 }); }
    else {
      const name = this.aloft ? 'Gå' : pace < 0.2 ? 'Stå' : pace > 1.7 ? 'Løp' : 'Gå';
      m.figure.play(name, { speed: name === 'Stå' ? 1 : (this.aloft ? 1.4 : pace / { Gå: 1.2, Løp: 3 }[name]) / this.size });
    }
    this.present(delta, eye, look, pace);
  }

  // Den falt hos den som leder.
  drop(way) {
    this.life = 0;
    this.act = null;
    this.m.voice.once('hyl2', 0.5);
    this.m.topple(way);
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
    for (const o of horde.foes) if (o !== this && o.there && Math.abs(o.h - this.h) < 1) from(o, 0.95 * roomFor(o.m.kind, this.m.kind));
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

  // Har den ikke kommet noen vei på lenge, graver den seg ned og begynner på stien igjen. Ellers tok bølgen aldri slutt.
  watch(delta) {
    if (this.act || !this.mark || gap(this, this.mark) > 1 || Math.abs(this.h - this.mark.h) > 1) { this.mark = { x: this.x, z: this.z, h: this.h }; this.lost = 0; return; }
    this.lost += delta;
    if (this.lost < 9) return;
    const at = this.horde.place(this.lane);
    const { life, full } = this;
    if (this.loot) this.horde.onDrop?.(this);
    this.horde.dust(this.x, this.h, this.z, 1);
    if (at) { this.rise(this.kind, at, 1); Object.assign(this, { life, full, called: true }); }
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

  // Hva den er ute etter nå: deg når du er nær og på samme høyde, ellers kokosnøtten. Klatrerne kommer opp til deg også.
  aim() {
    const { core } = this.horde;
    this.quarry = this.horde.closest(this);
    const player = this.prey;
    const far = gap(this, player);
    const above = player.h - this.h;
    // Bare noen få går mot deg samtidig, så du ikke blir klemt inne.
    const others = this.horde.foes.filter((f) => f !== this && f.there && f.angry).length;
    this.angry = !player.away && !(this.horde.peace > 0 && player.seat === undefined) && !this.breed.boss && others < CROWD && far < (this.angry ? SMELL + 2 : SMELL) && (Math.abs(above) < 1.5 || (Boolean(this.breed.climbs) && above > 0 && above < ROOFED));
    return this.angry ? player : core;
  }

  walk(delta) {
    const { horde, breed } = this;
    if (this.loot) return this.flee(delta);
    const goal = this.aim();
    const player = this.prey;
    const near = gap(this, goal);
    const level = Math.abs(goal.h - this.h) < 1.3;
    const arm = 0.75 + 0.5 * this.size + (goal === horde.core ? 0.45 : 0) + (goal === player ? this.room : 0);
    if (near < arm && level) {
      // Kommer den helt inntil deg, går den et skritt tilbake.
      if (goal === player && near < (this.room ? 0.85 : 0.7) * arm) this.back(delta, goal);
      this.turn(delta, goal.x, goal.z);
      if (!this.rest) this.begin(goal === horde.core ? { core: true } : { player: true });
      return 0;
    }
    this.hurl -= delta;
    if (breed.throws && this.hurl < 0 && !player.away && gap(this, player) < 13 && gap(this, player) > 3) { this.hurl = HURL; this.begin({ stone: true }); return 0; }
    if (goal === horde.core && Math.abs(this.h - horde.bane.earth(this.x, this.z)) < 0.6) return this.march(delta);
    if (goal === player && player.h - this.h > 1.5) return this.scramble(delta, player);
    this.think -= delta;
    if (this.think < 0 && horde.turn()) this.plan(goal);
    // Det siste stykket går den rett mot deg.
    if (level && near < 3 && horde.ways.clear({ x: this.x, z: this.z, h: this.h }, goal)) return this.go(delta, goal);
    while (this.trail.length && this.trail[0].how === 'go' && gap(this.trail[0].to, this) < 0.55) this.trail.shift();
    const next = this.trail[0];
    if (!next) return this.go(delta, goal);
    if (next.how === 'go') {
      const pace = this.go(delta, next.to);
      this.still = gap(this, this.spot ?? { x: 99, z: 99 }) > 0.35 ? 0 : this.still + delta;
      if (!this.still) this.spot = { x: this.x, z: this.z };
      if (this.still > 1.1) { this.still = 0; this.think = 0; this.trail.shift(); }
      return pace;
    }
    this.trail.shift();
    this.start(next.to, next.by);
    return breed.speed;
  }

  // Innover langs stien. Står det en mur der, slår den på den, og klatrerne hopper over.
  march(delta) {
    const { horde, breed } = this;
    const lane = LANES[this.lane];
    const { out } = this;
    const wall = horde.wallAt?.(this);
    if (wall && breed.climbs) { this.vault(lane.at(Math.max(0.5, out - OVER))); return breed.speed; }
    if (wall) { this.turn(delta, wall.x, wall.z); if (!this.rest) this.begin({ wall }); return 0; }
    if (out < 1.3) return this.go(delta, horde.core);
    const { x, z, dx, dz } = lane.at(out - 1.4);
    const wide = this.side * Math.min(1, out / 5);
    return this.go(delta, { x: x - dz * wide, z: z + dx * wide });
  }

  // Ut igjen langs stien med det den stjal. Når den fram til skogen, er det borte.
  flee(delta) {
    const { horde, out } = this;
    const lane = LANES[this.lane];
    this.angry = false;
    if (out > lane.long - 1) {
      horde.dust(this.x, this.h, this.z, 1.2);
      this.up = false;
      this.m.root.visible = false;
      horde.onAway?.(this);
      return 0;
    }
    if (horde.wallAt?.(this, true)) { this.vault(lane.at(out + OVER)); return this.breed.speed; }
    const { x, z, dx, dz } = lane.at(out + 1.6);
    const wide = this.side * Math.min(1, out / 5);
    return this.go(delta, { x: x - dz * wide, z: z + dx * wide });
  }

  vault(to) {
    this.leap = { x: this.x, z: this.z, h: this.h, to: { x: to.x, z: to.z }, time: 0 };
    this.m.voice.once('sug', 0.7);
  }

  jump(delta) {
    const { leap: l, m: { hunter } } = this;
    l.time = Math.min(1, l.time + delta / LEAP);
    const t = l.time;
    const land = this.horde.bane.earth(l.to.x, l.to.z);
    hunter.x = l.x + (l.to.x - l.x) * t;
    hunter.z = l.z + (l.to.z - l.z) * t;
    hunter.y = l.h + (land - l.h) * t + 7.6 * t * (1 - t);
    this.turn(delta, l.to.x + (l.to.x - l.x), l.to.z + (l.to.z - l.z), 12);
    if (t === 1) { this.leap = null; hunter.y = land; this.horde.dust(l.to.x, land, l.to.z, 0.7); }
  }

  // Rett opp til deg når du står på et dekk.
  scramble(delta, player) {
    const top = this.horde.ways.near(player);
    if (top && top.h - this.h > 1 && gap(top, this) < 2.3) { this.start(top); return this.breed.speed; }
    return this.go(delta, top ?? player);
  }

  start(to, by) { const { hunter } = this.m; this.climb = { to, by, from: this.h, x: hunter.x, z: hunter.z, time: 0, up: to.h > this.h }; }

  back(delta, from) {
    const pace = (1.6 * delta) / (gap(this, from) || 1);
    this.shift((this.x - from.x) * pace, (this.z - from.z) * pace);
  }

  plan(goal) {
    this.think = between(1.6, 2.6);
    this.trail = this.horde.ways.find({ x: this.x, z: this.z, h: this.h }, goal, null, (l) => l.how !== 'up').slice(1);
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
      const room = roomFor(o.m.kind, this.m.kind);
      if (off < room && off > 0.01) { dx += ((this.x - o.x) / off) * (1 - off / room) * 1.2; dz += ((this.z - o.z) / off) * (1 - off / room) * 1.2; }
    }
    const pace = breed.speed * (this.quick ?? 1) * horde.haste * (horde.mad ?? 1) * this.slow * (this.loot ? FLEE : 1 + (HASTY - 1) * Math.min(1, Math.max(0, (this.out - FAR) / 6)));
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
    const at = act.player || act.stone ? this.prey : act.wall ?? horde.core;
    if (act.time < WIND) this.turn(delta, at.x, at.z, 6);
    if (act.time >= WIND && !act.done) {
      act.done = true;
      if (act.player) { if (gap(this, at) < 1.15 + 0.6 * this.size + this.room && Math.abs(at.h - this.h) < 1.6) { if (at.seat === undefined) horde.onPlayer(this); else horde.net.strikes(this, at); } } else if (act.core) this.loot = horde.onCore(this);
      else if (act.stone) horde.throw(this);
      else horde.onWall?.(act.wall, this.breed.bite, this);
    }
    if (act.time > END) { this.act = null; this.rest = between(0.15, 0.7); }
  }
}

export class Horde {
  // core er det de vil ha: { x, z, h }. onCore(hvem) svarer hvor mange nøtter den fikk, onAway(hvem) er når den kom seg unna, og onDrop(hvem) når den mistet dem.
  // onPlayer(hvem), onFell(hvem), wallAt(hvem, på vei ut) og onWall(muren, hvor mye, hvem) tar modusen seg av også.
  // net er vennene over nett, se borgnett.js.
  constructor(chapter, { hut, core, onCore, onAway, onDrop, onPlayer, onFell, wallAt, onWall, net = null }) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, hut, core, onCore, onAway, onDrop, onPlayer, onFell, wallAt, onWall, net, remains: 0, ways: new Ways(bane), foes: [], queue: [], player: { x: 0, z: 0, h: 0, away: true }, felled: 0, wait: 0, haste: 1, tough: 1, lanes: [0], ready: false });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    this.stones = this.pebbles();
    this.loading = this.fetch().catch((error) => console.error(error));
  }

  // Figurene hentes mens du ser deg om, og settes inn én om gangen så bildet ikke stopper.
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

  // Den av dere som er nærmest og kan nås. Den holder seg til den samme mens den er sint.
  closest(foe) {
    const { players = [] } = this.net ?? {};
    if (!players.length) return this.player;
    const far = (p) => gap(p, foe) + 2 * Math.abs(p.h - foe.h) - (p === foe.quarry && foe.angry ? 1.5 : 0);
    return [this.player, ...players].filter((p) => !p.away).sort((a, b) => far(a) - far(b))[0] ?? this.player;
  }

  // Det lederen sier om monstrene.
  mirror(rows) { if (this.ready) for (const row of rows) if (Array.isArray(row)) this.foes[row[0]]?.show(row); }

  // Den som ledet, er borte, og nå går de videre herfra.
  awake(wave) {
    this.pitch(wave);
    this.count = 0;
    for (const f of this.foes) if (f.up && f.life > 0) Object.assign(f, { act: null, climb: null, leap: null, trail: [], think: 0, still: 0, mark: null, lost: 0, rest: 1, seen: null });
  }

  get left() { if (this.net?.follows) return this.remains; return this.queue.length + this.foes.filter((f) => f.up && f.life > 0).length; }

  // De som er så nær at du må passe på.
  near(at, far) { return this.foes.some((f) => f.there && gap(f, at) < far && Math.abs(f.h - at.y) < 5); }

  // Hvilke stier den neste bølgen kommer på, så du kan se det på forhånd.
  plot(wave) {
    this.counted = this.net?.more ?? 0;
    this.next = waveOf(wave, Math.random, this.counted);
    const first = this.lanes[0] ?? 0;
    this.lanes = LANES.map((_, i) => (first + (wave > 1 ? 1 : 0) + i) % LANES.length).slice(0, this.next.lanes);
  }

  // Hvem som kommer. Produsenten kan bytte ut noen av dem, se tvborg.js.
  get coming() { return this.booker?.mixed(this.next.list) ?? this.next.list; }

  // Hvor harde de er i denne bølgen.
  pitch(wave) {
    this.tough = (1 + 0.14 * (wave - 1)) * rules().tough * (this.net?.tough ?? 1) * (this.stage?.tough ?? 1);
    this.haste = Math.min(1.5, 0.96 + 0.03 * wave) * rules().fierce * (this.net?.haste ?? 1) * (this.stage?.haste ?? 1);
    this.most = Math.min(MOST, 3 + wave + (this.net?.pals.length ?? 0));
  }

  send(wave) {
    if ((this.net?.more ?? 0) !== this.counted) this.next = { ...waveOf(wave, Math.random, this.net.more), lanes: this.next.lanes }; // noen kom eller gikk mens dere bygde
    this.queue = [...this.coming];
    this.pitch(wave);
    this.wait = 0.6;
    this.count = 0;
  }

  clear() {
    this.queue = [];
    for (const f of this.foes) { f.up = false; f.life = f.loot = 0; f.act = f.climb = null; f.m.settle(); f.m.sunk = 1; f.m.root.visible = false; }
    for (const s of this.stones) s.visible = false;
  }

  // Det de bærer på til sammen.
  get loot() { return this.foes.reduce((sum, f) => sum + (f.up && f.life > 0 ? f.loot : 0), 0); }

  // Den som er nærmest skogen med noe den har stjålet.
  get thief() { return this.foes.filter((f) => f.there && f.loot).sort((a, b) => b.out - a.out)[0] ?? null; }

  // Den første tyven, et lite stykke ute på stien, så du ser hva de er ute etter.
  scout(out) {
    const { x, z } = LANES[0].at(out);
    const n = this.ways.near({ x, z, h: this.bane.earth(x, z) });
    const free = this.foes.find((f) => !f.up);
    if (!n || !free) return null;
    this.pitch(1);
    free.rise('liten', { x: n.x, z: n.z, h: n.h, lane: 0 }, 0.75);
    free.m.voice.once('knurr', 1);
    this.dust(n.x, n.h, n.z, 1.2);
    return free;
  }

  // Ytterst på en sti.
  place(lane) {
    const { x, z } = LANES[lane].at(LANES[lane].long - between(0, 2));
    const n = this.ways.near({ x: x + between(-1, 1), z: z + between(-1, 1), h: this.bane.earth(x, z) });
    return n && { x: n.x, z: n.z, h: n.h, lane };
  }

  turn() { if (this.plans > 0) return false; this.plans = PLAN; return true; }

  eyeOf(foe, eye) { return foe.act?.player || foe.angry ? foe.prey.head ?? eye : w.set(this.core.x, this.core.h + 0.8, this.core.z); }

  update(delta) {
    const { game } = this;
    this.ways.warm(12);
    this.plans = (this.plans ?? 0) - delta;
    if (this.files && !this.ready) { this.make(); return; }
    const { head } = game;
    Object.assign(this.player, { x: head.x, z: head.z, h: this.ways.floor(head.x, head.z, head.y - 0.6), away: Boolean(game.trip || game.slings?.hanging) });
    this.wait -= delta;
    this.peace = Math.max(0, (this.peace ?? 0) - delta);
    if (this.queue.length && this.ready && !this.net?.follows && this.wait < 0 && this.foes.filter((f) => f.up).length < this.most) {
      const boss = this.queue[0] === 'kjempe';
      const free = this.foes.find((f, i) => !f.up && (i === MOST - 1) === boss);
      const lane = boss ? 0 : this.booker?.lane(this.queue[0]) ?? this.lanes[this.count % this.lanes.length]; // kjempen kommer alltid midt imot deg
      const at = free && this.place(lane);
      if (at) {
        const kind = this.queue.shift();
        free.rise(kind, at, this.tough);
        this.count++;
        this.wait = between(...APART) * (this.net?.soon ?? 1);
        free.m.voice.once(boss ? 'uhyre' : 'knurr', boss ? 1.4 : 0.9);
        this.dust(at.x, at.h, at.z, 1.2);
      } else if (!free && this.queue.length > 1) { this.queue.push(this.queue.shift()); this.wait = 0.5; } else this.wait = 0.4;
    }
    for (const f of this.foes) if (f.up) f.update(delta, head, game.forward);
    this.fly(delta);
  }

  // --- Det du treffer ---

  // Den som er nærmest et punkt, innen far fra kroppen.
  at(point, far, but = null) {
    let best = null;
    for (const f of this.foes) {
      if (!f.there || f === but) continue;
      const y = point.y - f.m.root.position.y;
      if (y < -0.3 || y > 1.75 * f.size) continue;
      const off = Math.hypot(point.x - f.x, point.z - f.z) - 0.38 * f.size;
      if (off < far && (!best || off < best.off)) best = { f, off };
    }
    return best?.f ?? null;
  }

  // Alt det går an å sikte på: kroppen og hodet til hver av dem.
  aims() { return this.foes.filter((f) => f.there).flatMap((f) => [{ foe: f, position: f.middle(), radius: 0.45 * f.size }, { foe: f, position: f.brow(), radius: 0.24 * f.size, head: true }]); }

  // Den første en pil går gjennom på veien fra a til b.
  pierced(a, b, but = []) {
    const way = w.copy(b).sub(a);
    const long = way.length() || 1;
    let best = null;
    for (const { foe, position, radius, head } of this.aims()) {
      const t = THREE.MathUtils.clamp(v.copy(position).sub(a).dot(way) / (long * long), 0, 1);
      if (but.includes(foe)) continue;
      const off = v.copy(a).addScaledVector(way, t).distanceTo(position);
      if (off > radius + (head ? 0.05 : 0.14)) continue;
      // Hodet teller foran kroppen på den samme.
      if (!best || (best.foe === foe ? head : t < best.t)) best = { foe, t, at: v.clone(), head };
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
    const from = foe.m.root.position.clone().setY(foe.h + 1.3 * foe.size);
    const to = (foe.prey.head ?? this.game.head).clone();
    const speed = toss(from, to, 0.6 + from.distanceTo(to) / 14);
    this.net?.threw(from, speed);
    this.pebble(from, speed);
  }

  pebble(from, speed) {
    const s = this.stones.find((o) => !o.visible);
    if (!s) return;
    s.position.copy(from);
    s.speed = speed.clone();
    s.left = 3;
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
      if (part || s.left < 0 || y < this.bane.earth(x, z)) this.shatter(s);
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
