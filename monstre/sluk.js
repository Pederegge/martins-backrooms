// De store bossene griper av og til en av apene på laget og prøver å spise den. Du redder den ved å slå på hånden eller ved å treffe bossen to ganger.
// Den går etter apen først, og apen stivner når den er framme, så du ser det komme. Noen av de vanlige fiendene gjør det også, se ALSO.
// Rekker du det ikke, spytter den apen ut igjen, og den må hjelpes opp.
import * as THREE from 'three';
import { bendArm } from './kropp.js';
import { wrap } from '../verden/smaatt.js';

const FIRST = 9;             // sekunder ut i kampen før det kan skje
const EVERY = [14, 24];      // og så lenge er det mellom hver gang
const [REACH, LIFT, HOLD] = [0.9, 0.9, 6.5]; // sekunder den strekker seg etter apen, løfter den, og holder den før den biter
const NEAR = 1.6;            // så nær må apen være, i meter for en figur i vanlig størrelse
const FAR = 10;              // så langt unna kan apen være når den blir valgt, i meter
const CHASES = 9;            // så lenge går den etter apen før den gir opp
const ALSO = { stor: ['hånd', 'R'], mutant: ['hånd', 'L'] };
const BLOWS = 2;             // så mange treff må til når du ikke treffer hånden
const FILLS = 0.06;          // så mye av livet får bossen tilbake om den rekker det

const [mouth, hand, at, way] = Array.from({ length: 4 }, () => new THREE.Vector3());
const smooth = THREE.MathUtils.smoothstep;
const away = (m, b) => Math.hypot(b.x - m.hunter.x, b.z - m.hunter.z);

const eats = (m) => m.kind.eats ?? ALSO[m.name]?.[0];

// Oppfører seg som et angrep i angrep.js, men det er rettet mot apen, og du er ikke i fare av det.
class Feast {
  constructor(meal, m, mate) {
    Object.assign(this, { meal, m, mate, time: 0, wind: REACH, done: 0, lift: 0, pace: 0.6, clip: 'Stå', how: { hits: [0] }, had: m.health, blows: 0, caught: false, over: false });
  }

  get locked() { return false; }

  update(delta) {
    const { m, mate, meal } = this;
    const { hunter } = m;
    const { game } = meal;
    this.time += delta;
    if (this.over) return 'ferdig';
    if (mate.floored) { this.drop(); return 'ferdig'; }
    if (m.health < this.had - 0.01) { this.blows++; this.had = m.health; }
    if (!this.caught) {
      const [dx, dz] = [mate.x - hunter.x, mate.z - hunter.z];
      hunter.turn += Math.max(-4 * delta, Math.min(4 * delta, wrap(Math.atan2(dx, dz) - hunter.turn)));
      if (Math.hypot(dx, dz) > (NEAR + 0.7) * m.kind.size) { this.over = true; return 'ferdig'; } // den kom seg unna
      if (this.time > REACH) this.grab();
      return null;
    }
    // Du redder den ved å slå på hånden, eller ved å treffe bossen nok ganger.
    this.hold(at);
    if (!game.inVR) game.marks.gleam(at.clone(), 0.6 + 0.4 * Math.sin(this.time * 9)); // hånden lyser, så du ser hvor du skal treffe
    const near = game.sword.swinging && game.sword.from && game.sword.distance(at) < 0.32 + 0.16 * m.kind.size;
    if (near || this.blows >= BLOWS) { this.rescue(at); return 'ferdig'; }
    if (this.time > REACH + LIFT + HOLD) { this.chew(); return 'ferdig'; }
    if ((this.growl = (this.growl ?? 0) - delta) < 0) { this.growl = 1.6; m.voice.once('knurr', 1, undefined, 0.8); }
    game.shudder(0.12, 40);
    return null;
  }

  grab() {
    const { m, mate, meal } = this;
    this.caught = true;
    this.from = new THREE.Vector3(mate.x, mate.chimp.ground + 0.35, mate.z);
    this.had = m.health;
    this.blows = 0;
    mate.forget();
    mate.hunter = m;
    mate.stop('fallen', LIFT + HOLD + 1);
    mate.cry('sjimp-skrik', 1.4);
    meal.game.world.arena?.react('stor');
    meal.game.say(`Save ${mate.name}!\nHit the hand!`, 3.5);
    meal.held = this;
  }

  // Der apen er nå: fra bakken, opp foran munnen, og så nærmere og nærmere.
  hold(out) {
    const { m, time } = this;
    const { bones } = m.figure;
    const { size } = m.kind;
    (bones.Munn ?? bones.Kjeve ?? bones.Hode).getWorldPosition(mouth);
    way.set(Math.sin(m.hunter.turn), 0, Math.cos(m.hunter.turn));
    const close = smooth(time, REACH + LIFT + 1.5, REACH + LIFT + HOLD);
    const struggle = 0.05 * Math.sin(time * 9);
    hand.copy(mouth).addScaledVector(way, (0.52 - 0.3 * close) * size + 0.12).setY(Math.min(mouth.y - 0.1 * size, m.root.position.y + 1.5) + struggle);
    return out.copy(this.from ?? hand).lerp(hand, smooth(time, REACH, REACH + LIFT));
  }

  // Armen strekker seg etter apen og løfter den. De uten hender bruker munnen.
  swing() {
    const { m, mate } = this;
    const { bones } = m.figure;
    if (eats(m) !== 'hånd') return;
    const goal = this.caught ? this.hold(at) : at.set(mate.x, mate.chimp.ground + 0.35, mate.z);
    const much = smooth(this.time, 0, REACH * 0.8);
    const side = m.kind.grabs ?? ALSO[m.name]?.[1] ?? 'R';
    bones[`Hånd${side}`].getWorldPosition(way);
    hand.copy(way).lerp(goal, much);
    hand.addScaledVector(way.set(Math.sin(m.hunter.turn), 0, Math.cos(m.hunter.turn)), -0.10 * m.kind.size * much);
    bendArm(bones, side, { position: hand, direction: way.clone().setY(0.25).normalize() }, m.hunter.turn, 1);
    m.stretched = true;
  }

  // Kalles for hvert bilde etter at laget har flyttet seg, så apen blir med hånden.
  carry() {
    const { mate } = this;
    this.hold(at);
    Object.assign(mate.chimp, { x: at.x, z: at.z });
    mate.chimp.root.position.set(at.x, at.y - 0.3, at.z);
    if (mate.sword) mate.sword.visible = false;
  }

  let() {
    const { mate, meal } = this;
    this.over = true;
    if (meal.held !== this) return;
    meal.held = null;
    if (mate.hunter === this.m) mate.hunter = null;
    mate.leave();
    // Den lander ved siden av, ikke inni bossen.
    const { hunter, kind } = this.m;
    for (let i = 0; i < 12; i++) {
      const a = hunter.turn + (i % 2 ? 1 : -1) * 0.5 * Math.ceil(i / 2);
      const [x, z] = [hunter.x + Math.sin(a) * (0.9 * kind.size + 0.5), hunter.z + Math.cos(a) * (0.9 * kind.size + 0.5)];
      if (!meal.team.free(x, z)) continue;
      Object.assign(mate.chimp, { x, z });
      break;
    }
  }

  // Bossen ble slått ut av balanse, eller mistet apen av andre grunner.
  drop() { if (this.caught && !this.over) this.free(); this.let(); }

  free() {
    const { mate, meal } = this;
    mate.pause = 0;
    this.let();
    mate.stop('hop', 1);
    mate.cry('sjimp-glad', 1.2);
    meal.game.say(`${mate.name} is free!`, 2);
    meal.game.world.arena?.react('felt');
  }

  rescue(where) {
    const { m, meal } = this;
    const { game } = meal;
    game.marks.mark('slått', where.clone());
    game.slow(0.3, 0.3);
    game.jolt('avvæpnet', 'R');
    this.free();
    m.voice.once('hyl3', 0.8, undefined, 0.8);
    game.throwOff(m); // og da står den åpen
  }

  chew() {
    const { m, mate, meal } = this;
    m.voice.once('knas', 0.8, undefined, 0.6);
    m.health = Math.min(m.full ?? m.kind.health, m.health + FILLS * m.kind.health);
    this.let();
    Object.assign(mate, { health: 0, floored: true, helped: 0 });
    mate.cry('sjimp-skrik2', 1.2);
    meal.game.say(`Yuck! It spat out ${mate.name}.\nGo and help.`, 3.5);
  }
}

export class Meal {
  constructor(game, team) { Object.assign(this, { game, team, wait: FIRST, held: null, stalk: null }); }

  reset() { this.held?.drop(); this.held = this.stalk = null; this.wait = FIRST; }

  update(delta, fighting) {
    const { game, team, held } = this;
    if (held) { if (held.m.attack !== held || held.over) held.drop(); else held.carry(); return; }
    if (!fighting) { this.wait = FIRST; this.stalk = null; return; }
    if (this.stalk) { this.follow(delta); return; }
    this.wait -= delta;
    if (this.wait > 0) return;
    const able = game.monsters.filter((m) => eats(m) && this.fit(m) && !m.prey);
    const pairs = able.flatMap((m) => team.bots.filter((b) => !b.floored && !b.hunter).map((b) => [away(m, b) / m.kind.size, m, b])).filter(([d, m]) => d * m.kind.size < FAR).sort((a, b) => a[0] - b[0]);
    if (!pairs.length) { this.wait = 1; return; }
    const [, m, mate] = pairs[0];
    // Den går etter apen på samme måte som de andre, se hunt i verden/lagkamerater.js.
    mate.hunter = m;
    m.hunter.ring = null;
    m.prey = { mate, time: 0, had: m.health, at: { x: mate.x, z: mate.z, running: true, hidden: false, sheltered: false, lifted: false }, eye: new THREE.Vector3(mate.x, 0.62, mate.z), hit: () => team.hurt(mate, m) };
    this.stalk = { m, mate, prey: m.prey, time: 0 };
  }

  fit(m) { return m.root.visible && m.away <= 0 && !(m.sunk > 0) && !m.attack && !(m.roar > 0) && !(m.opened > 0) && !(m.hunter.stun > 0) && !(m.friendly > 0); }

  // Den er på vei mot apen. Slår du den imens, glemmer den apen.
  follow(delta) {
    const { game, team, stalk } = this;
    const { m, mate } = stalk;
    stalk.time += delta;
    if (m.prey !== stalk.prey || mate.floored || stalk.time > CHASES || !this.fit(m)) { this.stalk = null; this.wait = 4; return; }
    const reach = NEAR * m.kind.size;
    const far = away(m, mate);
    if (far < reach + 1.4 && !stalk.scared) {
      stalk.scared = true;
      mate.stop('freeze', 1.6, { fear: 1, to: new THREE.Vector3(m.hunter.x, m.root.position.y + 1.3 * m.kind.size, m.hunter.z) });
      mate.cry('sjimp-skrik', 1.2);
    }
    if (far > reach || game.bane.wallsBetween(mate.x, mate.z, m.hunter.x, m.hunter.z)) return;
    this.stalk = null;
    team.release(m);
    m.attack = new Feast(this, m, mate);
    m.hunter.held = true;
    m.rest = 0;
    m.voice.once('uhyre', 0.7, undefined, 1.1 * m.kind.pitch + 0.2);
    this.wait = EVERY[0] + Math.random() * (EVERY[1] - EVERY[0]);
  }
}
