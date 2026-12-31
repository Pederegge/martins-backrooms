// Buen i Build to survive. Du har den fra du begynner, og pilene tar aldri slutt. X (G på skjerm) bytter mellom buen og klubba.
import * as THREE from 'three';
import { elvenBow } from '../monstre/alvebue.js';
import { BOW_SOUNDS, Bow, DROP } from '../monstre/bue.js';
import { gap } from './smaatt.js';

const SPARE = 5;          // piler du alltid har igjen
const SWIFT = 1.25;       // pilene er så mye raskere enn i den store buen, for her er det langt til fiendene
const HELP = 0.075;        // så skjevt kan du sikte og fortsatt treffe, i radianer
const REACH = 45;         // og så langt unna
const FAN = 0.07;         // så langt til siden de ekstra pilene går, i radianer
const FULL = 22;          // går pila fortere enn dette, var buen trukket mer enn halvveis
const up = new THREE.Vector3(0, 1, 0);
const a = new THREE.Vector3();

export class Archery {
  // onHit(monsteret, veien, om buen var helt trukket, stedet, om det var i hodet) og onLand(stedet) tar modusen seg av.
  constructor(chapter, { horde, onHit, onLand = null, strength = () => ({}) }) {
    const { game } = chapter;
    Object.assign(this, { chapter, game, horde, onHit, onLand, strength, drawn: false });
    this.bow = new Bow(chapter.group, { onSound: (name, level, rate) => { const { x, y, z } = game.head; return game.sound?.from(name, [x, y - 0.2, z], { level, rate, reach: 3 }); }, onBang: () => {} });
    game.sound?.prepare?.(...BOW_SOUNDS);
    this.bow.model = elvenBow({ level: 0, endless: true });
    this.bow.root.add(this.bow.model.root);
    this.bow.bang = (at) => this.landed(at);
    // På skjermen slipper du pila når du slipper knappen.
    addEventListener('mouseup', this.lift = () => { this.bow.holding = false; });
  }

  // Bytter til buen for det nivået.
  wear(level) {
    const { bow } = this;
    bow.model.root.removeFromParent();
    bow.model.root.traverse((o) => o.geometry?.dispose());
    bow.model.material.dispose();
    bow.model = elvenBow({ level, endless: true });
    bow.root.add(bow.model.root);
  }

  reset() { this.bow.reset(); this.drawn = false; }

  swap() {
    this.drawn = !this.drawn;
    this.known = true;
    this.game.sound?.once('knapp');
    this.game.shudder?.(0.4, 40);
  }

  // Buen kommer fram av seg selv.
  ready() { if (!this.drawn) this.swap(); }

  pull() {
    if (this.game.inVR || !this.drawn) return false;
    this.bow.holding = true;
    return true;
  }

  carry(delta, hands, camera, busy = false) {
    const { bow, game } = this;
    const out = this.drawn && !busy && !game.trip && !game.slings?.hanging;
    bow.owned = out;
    bow.root.visible = out;
    if (out) {
      if (!game.inVR) bow.root.scale.setScalar(0.78); // på skjermen skal den ikke dekke for mye
      bow.left = SPARE + 1;
      const before = bow.draw;
      let down = false;
      for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') down = Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[1]?.pressed);
      const shot = bow.carry(delta, game.inVR ? { hands, pulls: down } : { camera });
      if (shot?.at) this.guide(shot);
      if (shot?.at && !game.inVR) this.streak(shot);
      if (shot?.at) this.spread(shot);
      if (shot?.at) game.shudder?.(0.9, 70);
      else if (bow.gripped && before < 0.97 && bow.draw >= 0.97) game.shudder?.(0.9, 45);
    } else { bow.relax(); bow.gripped = bow.holding = bow.asked = false; bow.draw = 0; }
    this.beat = delta;
    bow.fly(delta, (from, to) => this.meets(from, to));
  }

  // Hjelper pila det siste stykket. Den sikter dit monsteret er når pila kommer fram, ikke der det var da du slapp.
  guide(shot) {
    const speed = shot.speed.length() * SWIFT;
    const course = shot.speed.clone().addScaledVector(up, -0.5).normalize();
    let best = Infinity;
    let goal = null;
    let aimed = null;
    for (const target of this.horde.aims()) {
      const { foe, position, radius } = target;
      const way = a.copy(position).sub(shot.at);
      const far = way.length();
      if (far > REACH) continue;
      const off = way.angleTo(course);
      if (off >= best || off - Math.atan(0.6 * radius / far) > HELP) continue;
      best = off;
      aimed = target;
      goal = position.clone().addScaledVector(foe.pace, far / speed);
    }
    if (aimed) aimed.foe.eyed = Boolean(aimed.head); // siktet du på hodet, teller det som et treff der
    if (goal) course.copy(goal).sub(shot.at).normalize();
    shot.speed.copy(course).multiplyScalar(speed).y += goal ? 0.5 * DROP * goal.distanceTo(shot.at) / speed : 0.5;
  }

  // Med den beste buen følger det en pil på hver side, og de gjør halvparten så mye.
  spread(shot) {
    const { side = 0 } = this.strength();
    for (let i = 0; i < side; i++) {
      const mesh = shot.mesh.clone();
      this.chapter.group.add(mesh);
      const extra = { mesh, at: shot.at.clone(), speed: shot.speed.clone().applyAxisAngle(up, (i % 2 ? 1 : -1) * FAN * (1 + (i >> 1))), left: shot.left, part: 0.5 };
      this.bow.flying.push(extra);
      this.bow.aim(extra);
    }
  }

  // På skjerm er pila liten og rask, så den får en lys stripe etter seg.
  streak({ mesh }) {
    this.tail ??= new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.004, 1.7, 6).rotateX(-Math.PI / 2).translate(0, 0, 0.7), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.55, depthWrite: false }));
    mesh.scale.setScalar(1.25);
    const tail = this.tail.clone();
    tail.frustumCulled = false;
    mesh.add(tail);
  }

  // Det pila treffer på veien fra from til to.
  meets(from, to) {
    const flight = this.bow.flying.find((f) => f.at === to) ?? {};
    const hit = this.horde.pierced(from, to, flight.through);
    if (hit) {
      this.game.sound?.from('pil-treff', hit.at.toArray(), { level: 0.8, rate: 0.96 + 0.08 * Math.random(), reach: 9 });
      this.onHit(hit.foe, to.clone().sub(from).normalize(), to.distanceTo(from) > FULL * SWIFT * this.beat, hit.at, hit.head || hit.foe.eyed, flight.part);
      // En sterk bue skyter gjennom, og pila fortsetter til den neste.
      const { through = [] } = flight;
      if (through.length >= (this.strength().through ?? 0)) return hit.at;
      flight.through = [...through, hit.foe];
      return null;
    }
    const { bane } = this.chapter;
    if (to.y < bane.earth(to.x, to.z) + 0.03 || bane.solidAt(to.x, to.y, to.z)) return to.clone();
    if ((bane.close(to.x, to.z)?.trunks ?? []).some((t) => t.tree && to.y < t.top && gap(t, to) < t.r)) return from.clone();
    return null;
  }

  landed(at) {
    this.onLand?.(at);
    this.game.sound?.from('pil-treff', at.toArray(), { level: 0.6, rate: 1.05, reach: 6 });
    this.game.world.puffs?.ring(at.x, at.y, at.z, 0.15, { many: 3, size: 0.2, seconds: 0.5, up: 0.1 });
  }

  dispose() {
    removeEventListener('mouseup', this.lift);
    this.bow.reset();
    this.bow.root.removeFromParent();
    for (const m of this.bow.balls) m.removeFromParent();
  }
}
