// Buen av bambus i Build to survive. Du har den fra du begynner, og pilene tar aldri slutt. X (G på skjerm) bytter mellom buen og klubba.
import * as THREE from 'three';
import { Bow, DROP } from '../monstre/bue.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { rich } from './dagslys.js';
import { Pile, grit } from './ruinlys.js';
import { gap } from './smaatt.js';

const SPARE = 5;          // piler man ser på buen
const [HIGH, NOCK, LONGEST] = [0.072, 0.135, 0.5]; // der pila ligger, og strengen i ro og helt trukket, som i bue.js
const SWIFT = 1.25;       // pilene er så mye raskere enn i den store buen, for her er det langt til fiendene
const HELP = 0.075;        // så skjevt kan du sikte og fortsatt treffe, i radianer
const REACH = 45;         // og så langt unna
const FULL = 22;          // går pila fortere enn dette, var buen trukket mer enn halvveis
const up = new THREE.Vector3(0, 1, 0);
const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];

const CANE = [1.35, 1.12, 0.52];
const ROPE = [1.7, 1.35, 0.8];
const FLINT = [0.62, 0.66, 0.7];

// En bue av bambus og bast, med piler av bambus og stein. Den svarer på det samme som buen i bue.js.
export function bambooBow(material) {
  const root = new THREE.Group();
  const grip = new Pile();
  grip.tube([0, -0.1, 0], [0, 0.12, 0], 0.021, ROPE, 9);
  for (let i = 0; i < 7; i++) grip.tube([0, -0.09 + i * 0.03, 0], [0, -0.08 + i * 0.03, 0], 0.0235, [1.2, 0.85, 0.45], 8);
  root.add(grip.mesh(material));
  // Hver lem er tre stykker bambus som bøyer seg litt mer utover.
  const limbs = [1, -1].map((m) => {
    const p = new Pile();
    const path = [[0, 0.01], [0.2, -0.035], [0.38, -0.02], [0.53, 0.05]];
    for (let i = 1; i < path.length; i++) p.tube([0, m * path[i - 1][0], path[i - 1][1]], [0, m * path[i][0], path[i][1]], 0.016 - 0.003 * (i - 1), CANE, 8, 0.013 - 0.003 * (i - 1));
    for (const i of [1, 2]) p.tube([0, m * (path[i][0] - 0.014), path[i][1]], [0, m * (path[i][0] + 0.014), path[i][1]], 0.0185 - 0.002 * i, ROPE, 8);
    for (const [s, t] of [[-1, [2.2, 0.5, 0.25]], [1, [0.35, 1.2, 1.9]]]) p.add(new THREE.ConeGeometry(0.014, 0.12, 5).rotateX(Math.PI), new THREE.Matrix4().makeTranslation(s * 0.014, m * 0.5 - 0.06, 0.03), t, 0.05);
    const mesh = p.mesh(material);
    mesh.position.y = m * 0.1;
    root.add(mesh);
    return { mesh, m, tip: new THREE.Vector3() };
  });
  const thread = new THREE.MeshBasicMaterial({ color: 0xcdb98a });
  const strings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 5), thread); root.add(m); return m; });
  const arrow = new Pile();
  arrow.tube([0, 0, 0.3], [0, 0, -0.42], 0.0075, CANE, 6);
  arrow.add(new THREE.ConeGeometry(0.02, 0.075, 4).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, -0.45), FLINT, 0.4);
  for (const t of [0, 2.09, 4.19]) arrow.add(new THREE.BoxGeometry(0.003, 0.034, 0.11), new THREE.Matrix4().makeRotationZ(t).multiply(new THREE.Matrix4().makeTranslation(0, 0.018, 0.22)), t ? [2.3, 2.1, 1.7] : [2.2, 0.5, 0.25], 0.05);
  const first = arrow.mesh(material);
  const model = { root, glow: { color: new THREE.Color() }, drawn: 0, ready: Promise.resolve() };
  // Bue.js legger pila 0,6 m bak spissen, og der er det ingenting her. Derfor flyttes den fram.
  model.arrow = () => { const g = new THREE.Group(); const m = first.clone(); m.position.z = -0.2; g.add(m); return g; };
  model.nocked = first.clone();
  root.add(model.nocked);
  // Pilene på siden av buen tar aldri slutt, så de er én form.
  root.add(new THREE.Mesh(mergeGeometries(Array.from({ length: SPARE }, (_, i) => first.geometry.clone().rotateX(Math.PI / 2).translate(0.05, -0.1, 0.03 + 0.022 * i))), first.material));
  root.traverse((o) => { o.frustumCulled = false; });
  model.pose = (drawn, on, _, shiver = 0) => {
    model.drawn = drawn;
    for (const { mesh, m, tip } of limbs) {
      const bent = 0.42 * drawn;
      mesh.rotation.x = m * bent;
      tip.set(0, m * (0.1 + 0.52 * Math.cos(bent) - 0.05 * Math.sin(bent)), 0.52 * Math.sin(bent) + 0.05 * Math.cos(bent));
    }
    const nock = b.set(shiver, HIGH, NOCK + LONGEST * drawn);
    // Strengen er rett når den er i ro.
    if (drawn < 0.02) nock.z = limbs[0].tip.z + 0.02;
    limbs.forEach(({ tip }, i) => {
      const s = strings[i];
      s.position.copy(tip).add(nock).multiplyScalar(0.5);
      a.subVectors(nock, tip);
      s.scale.y = a.length();
      s.quaternion.setFromUnitVectors(up, a.normalize());
    });
    model.nocked.visible = on;
    model.nocked.position.copy(nock).setX(0).z -= 0.3;
  };
  model.pose(0, true, SPARE);
  return model;
}

export class Archery {
  // onHit(monsteret, veien, om buen var helt trukket, stedet, om det var i hodet) og onLand(stedet) tar modusen seg av.
  constructor(chapter, { horde, onHit, onLand = null }) {
    const { game } = chapter;
    Object.assign(this, { chapter, game, horde, onHit, onLand, drawn: false });
    const material = rich(grit(chapter.bane.scenery.plank, { pale: 0.88, bright: 2.7 }), { relief: 0.012, moss: 0, worn: 0.25 });
    this.bow = new Bow(chapter.group, { onSound: (name, level, rate) => { const { x, y, z } = game.head; game.sound?.from(name, [x, y - 0.2, z], { level, rate, reach: 3 }); }, onBang: () => {} });
    this.bow.model = bambooBow(material);
    this.bow.root.add(this.bow.model.root);
    this.bow.bang = (at) => this.landed(at);
    // På skjermen slipper du pila når du slipper knappen.
    addEventListener('mouseup', this.lift = () => { this.bow.holding = false; });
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
      if (shot?.at) game.shudder?.(0.9, 70);
      else if (bow.gripped && before < 0.97 && bow.draw >= 0.97) game.shudder?.(0.9, 45);
    } else { bow.gripped = bow.holding = bow.asked = false; bow.draw = 0; }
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
    const hit = this.horde.pierced(from, to);
    if (hit) { this.onHit(hit.foe, to.clone().sub(from).normalize(), to.distanceTo(from) > FULL * SWIFT * this.beat, hit.at, hit.head || hit.foe.eyed); return hit.at; }
    const { bane } = this.chapter;
    if (to.y < bane.earth(to.x, to.z) + 0.03 || bane.solidAt(to.x, to.y, to.z)) return to.clone();
    if ((bane.close(to.x, to.z)?.trunks ?? []).some((t) => t.tree && to.y < t.top && gap(t, to) < t.r)) return from.clone();
    return null;
  }

  landed(at) {
    this.onLand?.(at);
    this.game.sound?.from('kokos', at.toArray(), { level: 0.6, rate: 1.7, reach: 5 });
    this.game.world.puffs?.ring(at.x, at.y, at.z, 0.15, { many: 3, size: 0.2, seconds: 0.5, up: 0.1 });
  }

  dispose() {
    removeEventListener('mouseup', this.lift);
    this.bow.reset();
    this.bow.root.removeFromParent();
    for (const m of this.bow.balls) m.removeFromParent();
  }
}
