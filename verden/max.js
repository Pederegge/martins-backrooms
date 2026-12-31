// Max, hunden du kan låse opp i lobbyen. Han følger deg, vil bli klappet, henter leker, og slåss sammen med deg i arenaen.
// Han er ikke sterkere enn en av apene på laget, og i Gladiator og Bossjakt har du ham i stedet for en av dem, så topplistene er like for alle.
// Han blir aldri borte: når han har fått nok, løper han unna, legger seg og puster, og så kommer han tilbake.
// Alt han gjør, står i beside(), så dyret ditt kan slåss på samme måte, se kampdyr.js.
// Hvordan han ser ut og beveger seg, står i monstre/hund.js. Kurven og skiltet i lobbyen står i makskrok.js.
import * as THREE from 'three';
import { Dog, loadMax } from '../monstre/hund.js';
import { attackOf } from '../monstre/angrep.js';
import { worn } from './oppgaver.js';
import { Berth } from '../monstre/fri.js';
import { between, gap, pick, wrap } from './smaatt.js';

// health er hvor mange slag han tåler før han må hvile, force hvor hardt han biter, der 1 er et vanlig slag med sverdet ditt, hits hvor ofte han får tak, og rest sekunder mellom hvert bitt.
export const SKILL = { health: 3, force: 0.5, hits: 0.75, rest: [2, 3.6] };
const NAP = 14;              // sekunder han hviler når han er sliten
const REACH = 0.62;          // så nær må han være, i meter ut fra et monster i vanlig størrelse
const LANDS = 0.3;           // sekunder fra han starter til tennene treffer, se BITE i monstre/hund.js
const [WALK, TROT, RUN] = [1.2, 2.2, 3.7]; // meter i sekundet
const NEAR = 1.7;            // så langt fra deg slår han seg til ro
const FIGHT = 1.6;           // så langt fra deg holder han seg i kampen
const FACE = 0.85;           // og nærmere enn dette går han unna, så han ikke står i beina på deg
const TOUCH = 0.24;          // så nær hodet må hånda være når du klapper ham
const LOST = 9;              // er han lenger unna enn dette, løper han
const LEASH = 11;            // så langt fra deg kan et monster være før han lar det være
const TURN = 6.5;            // så fort kan han snu seg, i radianer i sekundet

const V = (...a) => new THREE.Vector3(...a);
const { clamp } = THREE.MathUtils;

const VOICES = { call: 'max-bjeff', calls: 'max-bjeff2', growl: 'max-knurr', cry: 'max-klynk', pant: 'max-pes', bite: 'max-bitt' };
export const SOUNDS = Object.values(VOICES);

// Er han din, og vil du ha ham med?
export const hasMax = () => worn().dog === 'max';

// En som er med deg og slåss sammen med deg. Body er kroppen, med update(), spot(), head, mouth, snap(), woof() og shiver().
// place er det samme som for apene, se Mate i apeliv.js: free, ground og route. body er det kroppen trenger.
export const beside = (Body) => class extends Body {
  constructor(game, place, ...body) {
    super(...body);
    Object.assign(this, { game, place, size: this.size ?? 1, act: null, pace: 0, still: 0, mood: 0.4, petted: 0, idle: between(4, 8), trick: null, health: this.skill.health, wait: 1, foe: null, bout: null, floored: false, nap: 0, seen: new Map(), yelp: 0, puff: 0 });
    this.ground = place.ground(this.x, this.z);
    this.berth = new Berth();
    this.click = (e) => { if (e.button === 0 && document.pointerLockElement) this.clicked = true; };
    addEventListener('mousedown', this.click);
    game.cold = true;
  }

  get skill() { return SKILL; }
  get voices() { return VOICES; }
  get name() { return 'Max'; }
  get arm() { return 0; }    // så mye lenger når han enn Max
  get back() { return 0.42 - this.at.drop; }

  // Det som er etter ham, bruker de samme navnene som for apene.
  get chimp() { return this; }

  say(what, level = 0.9, rate = 1) { const name = this.voices[what]; if (name) this.game.sound.from(name, [this.x, this.ground + 0.5, this.z], { level, rate: rate * between(0.97, 1.03), reach: 4 }); }

  call(twice = false) { this.woof(); this.say(twice ? 'calls' : 'call'); this.again = twice ? 0.3 : 0; }

  face(delta, at, quick = TURN) {
    const off = wrap(Math.atan2(at.x - this.x, at.z - this.z) - this.heading);
    this.heading += clamp(off * Math.min(1, delta * 7), -quick * delta, quick * delta);
    return Math.abs(off);
  }

  // Et stykke på vei til målet. Svarer ja når han er framme.
  go(delta, goal, speed, close = 0.3) {
    const far = gap(goal, this);
    if (far < close) { this.pace = Math.max(0, this.pace - 9 * delta); return true; }
    const to = this.place.route?.(this, goal) ?? goal;
    // Han bremser når han nærmer seg, og svinger i stedet for å snu på flekken.
    const want = Math.min(speed, 0.5 + 2.6 * (far - close));
    this.pace += clamp(want - this.pace, -9 * delta, 5 * delta);
    const off = this.face(delta, to, TURN);
    const step = this.pace * Math.max(0, Math.cos(Math.min(off, 1.5))) * delta;
    this.side ??= 1;
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const a = this.heading + turn * this.side;
      const [x, z] = [this.x + Math.sin(a) * step, this.z + Math.cos(a) * step];
      if (!this.place.free(x + 0.18 * Math.sin(a), z + 0.18 * Math.cos(a), this)) continue;
      if (turn) this.heading += turn * this.side * Math.min(1, 6 * delta);
      this.x = x;
      this.z = z;
      return false;
    }
    this.side *= -1;
    // Sitter han fast, kommer han seg ut uansett.
    if (!this.place.free(this.x, this.z, this)) { this.x += Math.sin(Math.atan2(to.x - this.x, to.z - this.z)) * step; this.z += Math.cos(Math.atan2(to.x - this.x, to.z - this.z)) * step; }
    return false;
  }

  // Klapper du ham? I brillene med hånda, på skjermen ved å klikke på ham.
  patted(delta) {
    const { game } = this;
    const { clicked } = this;
    this.clicked = false;
    if (gap(game.head, this) > 1.9) { this.petted = Math.max(0, this.petted - delta); return false; }
    const top = this.head.add(V(0, 0.09, 0));
    let hand = null;
    if (game.inVR) hand = Object.entries(game.hands()).find(([, h]) => h.position.distanceTo(top) < TOUCH || h.position.distanceTo(this.spot(0, this.back, 0)) < TOUCH);
    else if (clicked && new THREE.Ray(game.head.clone(), game.forward.clone()).distanceToPoint(top) < 0.3) this.petted = 1.6;
    if (hand) {
      this.petted = 0.8;
      this.stroke = (this.stroke ?? 0) - delta;
      if (this.stroke < 0) { this.stroke = 0.3; game.shudder?.(0.14, 70, hand[0]); }
    }
    this.petted = Math.max(0, this.petted - delta);
    return this.petted > 0;
  }

  // Alt han gjør, ender her. how er det samme som i Dog.update.
  show(delta, how = {}) {
    const { head } = this.game;
    this.yelp = Math.max(0, this.yelp - delta);
    // Han går ut av veien når du kommer, også når du rygger.
    const calm = this.petted > 0 || this.floored;
    const to = this.berth.step(delta, this, head, calm ? 0 : how.angry ? FIGHT : FACE, (x, z) => this.place.free(x, z, this), !calm);
    if (to) Object.assign(this, to);
    if (this.again > 0 && (this.again -= delta) <= 0) this.woof();
    this.ground += (this.place.ground(this.x, this.z) + (this.lifted ?? 0) - this.ground) * Math.min(1, delta * 10);
    if (how.pant && (this.puff -= delta) < 0) { this.puff = 2.3; this.say('pant', 0.5); }
    if (!how.pant) this.puff = Math.min(this.puff, 0.3);
    super.update(delta, head, { happy: this.mood, ...how });
  }

  // --- Når det er rolig ---

  // Han holder seg hos deg. at er deg, eller et annet sted han skal være.
  follow(delta, at = this.game.head) {
    const { head, forward } = this.game;
    const far = gap(at, this);
    if (this.patted(delta)) {
      this.still += delta;
      this.mood += (1 - this.mood) * Math.min(1, delta * 6);
      this.pace = 0;
      this.trick = null;
      this.idle = Math.max(this.idle, 3);
      this.face(delta, head, 2);
      this.show(delta, { pose: this.still > 1 ? 'sit' : 'stand', look: null, closed: this.petted > 0.4 && Math.sin(this.time * 0.9) > -0.3, tilt: 0.22 * Math.sin(this.time * 1.4), pant: false });
      return;
    }
    this.mood += ((far < 3 ? 0.65 : 0.4) - this.mood) * Math.min(1, delta * 0.8);
    // Står han i veien, flytter han seg til siden.
    if (gap(head, this) < FACE && !this.away) {
      const a = Math.atan2(this.x - head.x, this.z - head.z);
      const ways = [0.5, -0.5, 1.2, -1.2, 2, -2].map((w) => ({ x: head.x + 1.35 * Math.sin(a + w), z: head.z + 1.35 * Math.cos(a + w) }));
      this.away = ways.find((w) => this.place.free(w.x, w.z, this)) ?? null;
      this.moving = 0;
    }
    if (this.away) {
      this.moving += delta;
      if (this.go(delta, this.away, WALK, 0.2) || this.moving > 2.5) this.away = null;
      this.still = 0;
      this.show(delta, { look: head });
      return;
    }
    if (far > NEAR + 1 || (this.coming && far > NEAR)) {
      this.coming = true;
      this.still = 0;
      this.trick = null;
      this.go(delta, at, far > LOST ? RUN : far > 4 ? 3 : far > 2.6 ? TROT : WALK + 0.3, NEAR);
      this.show(delta, { look: far < 4 ? head : null, pant: far > LOST });
      return;
    }
    this.coming = false;
    this.pace = Math.max(0, this.pace - 9 * delta);
    this.still += delta;
    this.idle -= delta;
    if (this.trick) { this.perform(delta); return; }
    if (this.idle < 0) {
      this.idle = between(7, 15);
      this.trick = { name: pick(['bow', 'shiver', 'sniff', 'tilt', 'tilt', 'pant']), time: 0 };
      return;
    }
    // Ser du på ham, ser han på deg, og halen går fortere.
    const [dx, dz] = [this.x - head.x, this.z - head.z];
    const looked = (dx * forward.x + dz * forward.z) / (Math.hypot(dx, dz) || 1) > 0.9;
    if (looked) this.mood = Math.min(1, this.mood + delta * 0.8);
    if (Math.abs(wrap(Math.atan2(-dx, -dz) - this.heading)) > (this.still > 1.5 ? 1.3 : 0.3)) this.face(delta, head, 3);
    this.show(delta, { pose: this.still > 40 ? 'lie' : this.still > 1.4 ? 'sit' : 'stand', look: looked || Math.sin(this.time * 0.35) > -0.2 ? head : this.spot(1.5 * Math.sin(this.time * 0.23), 0.5, 2) });
  }

  perform(delta) {
    const { trick } = this;
    const { head } = this.game;
    const t = (trick.time += delta);
    const end = { bow: 1.8, shiver: 1.1, sniff: 2.6, tilt: 2, pant: 3.5 }[trick.name];
    if (t > end) { this.trick = null; this.still = trick.name === 'bow' ? 0 : 3; }
    const first = !trick.said;
    trick.said = true;
    if (trick.name === 'bow') {
      if (first) this.call(true);
      this.show(delta, { pose: 'bow', happy: 1, look: head });
    } else if (trick.name === 'shiver') {
      if (first) this.shiver();
      this.show(delta, { pose: 'stand' });
    } else if (trick.name === 'sniff') this.show(delta, { pose: 'stand', sniff: 0.62 + 0.05 * Math.sin(t * 9), happy: 0.5 });
    else if (trick.name === 'pant') this.show(delta, { pose: 'sit', look: head, pant: true, happy: 0.9 });
    else this.show(delta, { pose: 'sit', look: head, tilt: (trick.way ??= pick([-1, 1])) * 0.38 * Math.sin(Math.PI * Math.min(1, t / end)) ** 0.4 });
  }

  // --- Kampen ---

  // Alt på nytt.
  heal() { Object.assign(this, { health: this.skill.health, floored: false, foe: null, bout: null, nap: 0, trick: null }); this.seen.clear(); }

  // foes er monstrene som er oppe. keen er monsteret som er etter ham nå, om noe er det.
  fight(delta, foes, keen = null) {
    this.still = 0;
    this.coming = false;
    this.away = null;
    this.wait -= delta;
    if (this.floored) { this.recover(delta, foes); return; }
    this.dodge(foes, keen);
    if (this.floored) return;
    this.mood += (0.3 - this.mood) * Math.min(1, delta * 2);
    if (this.bout) { this.chomp(delta); return; }
    if (!this.foe || !foes.includes(this.foe) || (this.think -= delta) < 0) this.choose(foes, keen);
    const { foe } = this;
    if (!foe) { this.follow(delta); return; }
    const { hunter } = foe;
    const at = V(hunter.x, foe.root.position.y + 0.7 * foe.kind.size, hunter.z);
    const far = gap(this, hunter);
    const reach = REACH + this.arm + 0.34 * foe.kind.size;
    // Den som er midt i et angrep, går han ikke inn på.
    const wild = foe.attack && !foe.attack.done;
    if (this.wait <= 0 && !wild) {
      if (far < reach + 0.15) {
        if (this.face(delta, hunter, 9) < 0.5) { this.bout = { foe, time: 0 }; this.snap(); this.pace = 0; }
        this.show(delta, { pose: 'tense', angry: 1, look: at });
        return;
      }
      this.go(delta, hunter, RUN, reach);
      this.show(delta, { angry: 1, look: at });
      return;
    }
    // Ellers går han rundt det, knurrer og bjeffer.
    if ((this.grumble = (this.grumble ?? 1) - delta) < 0) {
      this.grumble = between(2.2, 4.5);
      if (Math.random() < 0.55) this.call(Math.random() < 0.4); else this.say('growl', 0.8);
    }
    const ring = reach + 1.1;
    this.round ??= pick([-1, 1]);
    const a = Math.atan2(this.x - hunter.x, this.z - hunter.z) + 0.7 * this.round;
    const goal = { x: hunter.x + ring * Math.sin(a), z: hunter.z + ring * Math.cos(a) };
    if (!this.place.free(goal.x, goal.z, this)) this.round *= -1;
    if (far < ring - 0.5 || far > ring + 0.6 || Math.sin(this.time * 0.8) > 0.2) { this.go(delta, goal, far < ring - 0.5 ? RUN : TROT, 0.25); this.show(delta, { angry: 0.8, look: at }); return; }
    this.pace = 0;
    this.face(delta, hunter);
    this.show(delta, { pose: 'tense', angry: 1, look: at });
  }

  // Helst det som er etter ham selv eller plager deg, og ellers det nærmeste.
  choose(foes, keen) {
    this.think = between(2, 4.5);
    const { head } = this.game;
    const worth = (m) => gap(m.hunter, this) - (m === keen ? 5 : 0) - (gap(m.hunter, head) < 3 ? 3 : 0) + (m.blocks(this.x, this.z) ? 2 : 0) + between(0, 2);
    this.foe = foes.filter((m) => m === keen || gap(m.hunter, head) < LEASH).map((m) => [worth(m), m]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  }

  chomp(delta) {
    const { bout } = this;
    const { foe } = bout;
    bout.time += delta;
    const alive = foe.away <= 0 && foe.sunk < 0.5 && foe.root.visible;
    if (alive) this.face(delta, foe.hunter, 5);
    if (!bout.done && bout.time > LANDS) { bout.done = true; if (alive) this.land(foe); }
    this.show(delta, { pose: 'tense', angry: 1, look: V(foe.hunter.x, foe.root.position.y + 0.6 * foe.kind.size, foe.hunter.z) });
    if (bout.time < 0.65) return;
    this.bout = null;
    this.wait = between(...this.skill.rest);
    this.round = pick([-1, 1]);
  }

  land(m) {
    const { game } = this;
    const { hunter, kind } = m;
    this.say('bite', 1);
    if (gap(this, hunter) > REACH + this.arm + 0.34 * kind.size + 0.45 || Math.random() > this.skill.hits) return;
    const at = this.mouth;
    const dull = m.blocks(this.x, this.z) || m.armour > 0 || m.roar > 0;
    if (dull) game.spark(at, 8); else game.glint(at, 8);
    m.voice.once(dull ? 'dunk' : 'slag', 0.5, undefined, 1.3);
    const dead = m.aid(this.x, this.z, game.sword.power, this.skill.force);
    if (m.prey) m.prey.had = m.health;
    if (!dead) return;
    game.fell(m, V(hunter.x - this.x, 0, hunter.z - this.z).normalize());
    this.foe = null;
    this.wait = 1.5;
    this.call(true);
  }

  // Et slag som var ment for deg eller en ape, kan treffe ham også når han står midt i det.
  dodge(foes, keen) {
    for (const m of this.seen.keys()) if (!foes.includes(m) || !m.attack) this.seen.delete(m);
    for (const m of foes) {
      const { attack } = m;
      if (!attack?.done || this.seen.get(m) === attack || m === keen) continue;
      this.seen.set(m, attack);
      const how = attackOf(m);
      const reach = Math.min(2.4, how?.reach ?? 1.4) * m.kind.size;
      const off = Math.abs(wrap(Math.atan2(this.x - m.hunter.x, this.z - m.hunter.z) - m.hunter.turn));
      if (gap(m.hunter, this) < reach && off < 0.8 && Math.random() < 0.6) { this.hurt(); return; }
    }
  }

  hurt() {
    if (this.floored || this.yelp > 0) return;
    this.yelp = 1.5; // så lenge kan han ikke treffes igjen
    this.health--;
    this.bout = null;
    this.wait = between(1, 2);
    this.say('cry', 1);
    this.game.glint(this.spot(0, 0.4, 0), 10);
    this.shiver();
    if (this.health > 0) return;
    Object.assign(this, { floored: true, nap: 0, foe: null, bed: null });
    if (!this.told) { this.told = true; this.game.say(`${this.name} needs a rest.\nBack soon!`, 3); }
  }

  // Han løper unna, legger seg og puster. Så reiser han seg, rister på seg og kommer tilbake.
  recover(delta, foes) {
    this.nap += delta;
    const close = foes.some((m) => gap(m.hunter, this) < 2.6);
    if (!this.bed || (close && this.moved > 1.5)) { this.bed = this.quiet(foes); this.moved = 0; }
    this.moved += delta;
    if (this.nap > NAP) {
      this.heal();
      this.wait = 1;
      this.shiver();
      this.call(true);
      this.show(delta, { happy: 1 });
      return;
    }
    const there = this.moved > 6 || this.go(delta, this.bed, RUN, 0.4);
    if (there) this.pace = 0;
    this.show(delta, there ? { pose: 'lie', pant: true, happy: 0.2, look: this.nap > NAP - 4 ? this.game.head : null } : { happy: 0 });
  }

  // Et sted langt fra alle monstrene, men ikke for langt fra deg.
  quiet(foes) {
    const { head } = this.game;
    let best = { x: this.x, z: this.z, good: -99 };
    for (let i = 0; i < 24; i++) {
      const [a, r] = [(i / 12) * 2 * Math.PI, i < 12 ? 4 : 7];
      const at = { x: this.x + r * Math.sin(a), z: this.z + r * Math.cos(a) };
      if (!this.place.free(at.x, at.z, this)) continue;
      const good = Math.min(7, ...foes.map((m) => gap(m.hunter, at))) - 0.35 * Math.max(0, gap(at, head) - 7);
      if (good > best.good) best = { ...at, good };
    }
    return best;
  }

  // Bølgen er over, eller vi er framme et nytt sted.
  cheer() {
    this.heal();
    this.mood = 1;
    this.trick = { name: 'bow', time: 0 };
  }

  dispose() {
    removeEventListener('mousedown', this.click);
    super.dispose();
  }
};

export class Max extends beside(Dog) {
  static async make(game, group, place, at) {
    const file = await loadMax();
    game.sound?.prepare?.(...SOUNDS);
    return new Max(game, place, file, game.figureLight, group, at); // lyset kan bli laget mens filen hentes
  }
}
