// Apene som kaster kokosnøtter sammen med deg. De sikter, bommer, jubler og ergrer seg, og poengene deres følger hvor god du er, så det alltid er noen å slå.
import * as THREE from 'three';
import { Bot, Squad, between, gap } from './medspillere.js';
import { COCONUTS as C } from './lett.js';
import { nut, reach } from './kokos.js';
import { outside } from './vakter.js';

// Plassene ved disken, og hvor gode de er i forhold til deg.
const PLACES = [{ x: 30.6, z: 43.9 }, { x: 35.5, z: 43.9 }, { x: 29, z: 44.3 }];
const LEVELS = [0.6, 0.86, 1.04];

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const WIND = [0.38, 0.52]; // sekunder: når armen er lengst bak, og når nøtta slipper

class Thrower extends Bot {
  constructor(squad, file, who, at) {
    super(squad, file, who, at);
    this.card = squad.range.fresh(who.name);
    this.home = squad.homes.shift() ?? PLACES[0];
    this.level = squad.levels.shift() ?? 0.8;
    if (who.pal !== undefined) this.level = [0.7, 1.04, 0.86][who.pal]; // Bo kaster hardt, men ikke så rett
    this.rest = between(0.5, 1.5);
    this.nut = new THREE.Mesh(nut(), squad.game.bane.mats.nut);
    this.nut.visible = false;
    squad.group.add(this.nut);
  }

  update(delta, eye) {
    const { squad } = this;
    const { range } = squad;
    const playing = range.state === 'runde';
    this.rest -= delta;
    this.nut.visible = false;
    this.secret = playing; // navnet er borte mens de kaster, for da står det på tavla
    const wish = playing || range.state === 'teller' ? { ...this.home, close: 0.3, speed: 1.8 } : null;
    if (playing && this.rest <= 0 && gap(this, this.home) < 0.6 && !['toss', 'bonked'].includes(this.act?.name)) this.pickTarget();
    super.update(delta, eye, wish);
  }

  // Helst en blink på sin egen side, og ikke den du sikter på.
  pickTarget() {
    const { range, game } = this.squad;
    const head = game.head;
    let best = null;
    for (const t of range.targets) {
      if (!t.open || t.left < 0.9 || this.squad.bots.some((b) => b !== this && b.act?.mark === t)) continue;
      const to = t.position.clone().sub(head).normalize();
      const yours = to.dot(game.forward) > 0.985 ? 6 : 0;
      const cost = Math.abs(t.position.x - this.x) * 0.4 + gap(t.position, this) * 0.15 + yours - (t.kind === 'gold' && this.level > 0.8 ? 1 : 0) + Math.random() * 3;
      if (!best || cost < best.cost) best = { t, cost };
    }
    if (!best) { this.rest = 0.2; return; }
    this.begin('toss', { length: 0.95, mark: best.t, held: true });
  }

  // Tar fart, slipper og følger nøtta med øynene.
  toss(delta, act, eye) {
    const { mark } = act;
    this.turn(delta, mark.position.x, mark.position.z, 9);
    const back = smooth(act.time, 0.05, WIND[0]);
    const go = smooth(act.time, WIND[0], WIND[1] + 0.05);
    const hand = this.at(-0.24 + 0.08 * go, 0.5 + 0.5 * back - 0.34 * go * smooth(act.time, WIND[1], 0.75), 0.22 - 0.42 * back + 0.78 * go);
    if (!act.sent) {
      this.nut.visible = true;
      this.nut.position.copy(hand);
      if (act.time >= WIND[1]) { act.sent = true; this.release(mark, hand); }
    }
    return { look: mark.position, roll: -0.12 * back + 0.2 * go, nod: V(-0.1 * back + 0.25 * go * (1 - smooth(act.time, 0.6, 0.9)), 0, 0), hands: { R: hand, L: this.at(0.22, 0.4 + 0.2 * back * (1 - go), 0.3 * (1 - go) + 0.08) } };
  }

  release(mark, from) {
    const { range } = this.squad;
    // Ligger den an til mer enn den skal ha, bommer den oftere og tar seg bedre tid.
    const ahead = (this.card.score - this.goal * (1 - range.time / C.time) ** 1.15) / 60;
    const spread = THREE.MathUtils.clamp(0.62 + 0.3 * ahead, 0.25, 1.35) * mark.radius;
    const time = from.distanceTo(mark.position) / between(12.5, 15);
    const at = mark.position.clone().addScaledVector(mark.speed, time * between(0.8, 1.1));
    const [a, r] = [Math.random() * 6.28, spread * Math.sqrt(-2 * Math.log(1 - 0.95 * Math.random())) * 0.75];
    at.x += Math.cos(a) * r;
    at.y += Math.sin(a) * r;
    range.throwing.send(from, reach(from, at, time), this);
    this.rest = between(0.95, 1.9) + THREE.MathUtils.clamp(0.7 * ahead, -0.5, 2);
  }

  scored(t) {
    this.feeling = 'happy';
    this.cheerful = 1.2;
    if (t.kind === 'gold' || this.card.streak % 5 === 0) this.cry('sjimp-glad', 0.8);
  }

  // Du traff den med en kokosnøtt. Den synes det er litt morsomt.
  bonked(delta, act, eye) {
    const t = act.time;
    if (!act.said) { act.said = true; this.cry('sjimp-klynk2', 1); }
    if (t > 0.6) this.turn(delta, eye.x, eye.z, 7);
    const rub = 0.03 * Math.sin(t * 16);
    return { look: t > 0.5 ? eye : undefined, roll: 0.25 * Math.sin(Math.min(1, t * 2) * Math.PI), hands: { R: this.at(-0.1 + rub, 0.95, 0.06) } };
  }

  face() { return this.act?.name === 'bonked' ? 'sad' : this.act?.name === 'toss' ? 'brave' : super.face(); }

  dispose() {
    this.nut.removeFromParent();
    super.dispose();
  }
}

export class Throwers extends Squad {
  constructor(range) {
    super(range.game, range.group, { count: C.apes, door: { x: 33, z: 51 }, Kind: Thrower });
    this.range = range;
    this.homes = PLACES.slice(0, C.apes);
    this.levels = [...LEVELS].sort(() => Math.random() - 0.5);
    this.next = 1;
  }

  get light() { return outside; }

  // De holder seg på dekket, og går ikke inn i kurvene.
  block(x, z) { return x < 28.5 || x > 37.5 || z < 43.65 || z > 53; }

  get heads() {
    return this.bots.map((b) => ({ position: b.head, radius: 0.24 * b.size, hit: (speed, at, f) => {
      if (f.who === b || b.act?.name === 'bonked') return;
      b.begin('bonked', { length: 1.5 });
      b.rest = 1.6;
    } }));
  }

  begin() {
    const { form } = this.range;
    const par = Math.max(C.par, form.length ? form.reduce((a, b) => a + b, 0) / form.length : C.first);
    this.levels = [...LEVELS].sort(() => Math.random() - 0.5);
    this.bots.forEach((b, i) => {
      b.card = this.range.fresh(b.name);
      b.level = this.levels[i];
      b.goal = par * b.level * between(0.9, 1.1);
      b.rest = between(0.3, 1.4);
      b.forget();
    });
  }

  // Den som vant, slår seg på brystet eller danser, og de andre tar det ulikt.
  end(table) {
    for (const b of this.bots) {
      const rank = table.indexOf(b.card);
      if (rank === 0) b.stop(Math.random() < 0.5 ? 'beat' : 'hop', between(2, 3));
      else if (Math.random() < 0.6) b.stop(rank === table.length - 1 ? 'shrug' : 'wave', between(1.2, 1.8));
    }
  }

  update(delta) {
    super.update(delta);
    const { range, game } = this;
    if ((this.next -= delta) <= 0 && ['klar', 'teller', 'slutt'].includes(range.state) && this.waiting?.length) {
      this.next = between(0.5, 1.1);
      this.admit();
      if (range.state === 'teller') this.begin(); // den er med fra start
    }
    this.jokes(delta, range.state === 'klar');
    for (const b of [...this.bots]) {
      if ((b.cheerful = (b.cheerful ?? 0) - delta) < 0) b.feeling = null;
      if (range.state === 'klar' && !b.act && !this.greet(b, delta) && Math.random() < delta * 0.08) b.stop('point', 1.4, { to: V(33, 11.7, 34.5) });
      b.update(delta, game.head);
      // Bare de nærmeste får omriss, så det holder seg lett.
      b.inked(range.state !== 'runde' && gap(b, game.head) < 4);
    }
  }
}
