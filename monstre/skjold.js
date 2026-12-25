// Skjoldet til vakten i arenaen. Forfra tar det alt, til plankene er slått av. Når vakten stikker, må skjoldet til side, og da kommer du til.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from '../verden/flater.js';

const WIDE = 0.43;    // halve bredden, i meter
const PLANKS = 5;
const ORDER = [0, 4, 1, 3, 2]; // plankene ryker utenfra og innover
const COVER = 1.15;   // så langt til siden for vakten dekker det, i radianer

const [from, to, way, turn, own] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()];

// Dreier et ledd så det neste peker mot target. much er hvor mye av veien.
function aim(bone, next, target, much) {
  bone.getWorldPosition(from);
  next.getWorldPosition(way).sub(from).normalize();
  to.copy(target).sub(from).normalize();
  turn.setFromUnitVectors(way, to);
  bone.parent.getWorldQuaternion(own);
  // Dreiningen er i verden, og må gjøres om til leddets eget rom.
  turn.premultiply(own.clone().invert()).multiply(own);
  bone.quaternion.slerp(turn.multiply(bone.quaternion), much);
}

const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

let parts = null;
function shapes() {
  if (parts) return parts;
  const step = (2 * WIDE) / PLANKS;
  const planks = Array.from({ length: PLANKS }, (_, i) => {
    const x = -WIDE + (i + 0.5) * step;
    const tall = Math.sqrt(Math.max(0.02, WIDE ** 2 - (Math.abs(x) - step * 0.2) ** 2)) * 2;
    // Litt buet, så skjoldet ikke er flatt som en dør.
    return new THREE.BoxGeometry(step * 0.95, tall, 0.035).rotateY(x * 0.9).translate(x, 0, -x * x * 0.55);
  });
  const nails = [];
  for (const y of [-0.2, 0.2]) {
    nails.push(new THREE.BoxGeometry(WIDE * 1.72, 0.05, 0.02).translate(0, y, 0.012));
    for (const x of [-0.24, -0.08, 0.08, 0.24]) nails.push(new THREE.SphereGeometry(0.014, 6, 4).translate(x, y, 0.026));
  }
  const boss = new THREE.SphereGeometry(0.105, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.8).translate(0, 0, 0.015);
  const ring = new THREE.TorusGeometry(0.115, 0.016, 6, 18).translate(0, 0, 0.022);
  parts = { planks, iron: mergeGeometries([...nails, boss, ring]) };
  return parts;
}

export class Shield {
  constructor() {
    const { planks, iron } = shapes();
    this.wood = look.prop('#6b4226', { light: [0.62, 0.5, 0.36], shine: 0.12 });
    this.metal = look.prop('#77746c', { light: [0.62, 0.56, 0.48], shine: 0.9 });
    this.group = new THREE.Group();
    this.planks = planks.map((g) => new THREE.Mesh(g, this.wood));
    this.group.add(...this.planks, new THREE.Mesh(iron, this.metal));
    this.group.visible = false;
    this.aside = 0;  // 0 er foran kroppen, 1 er til side
    this.kick = 0;   // støtet når du treffer det
    this.arm = new THREE.Vector3();
    this.face = new THREE.Vector3();
    this.grip = new THREE.Vector3();
  }

  // left er hvor mange slag det tåler ennå, av whole.
  wear(left, whole) {
    const gone = left > 0 ? Math.min(PLANKS - 1, Math.floor(((whole - left) / whole) * PLANKS)) : PLANKS;
    this.planks.forEach((p, i) => { p.visible = ORDER.indexOf(i) >= gone; });
  }

  // Er det mellom deg og vakten nå? turn er veien vakten ser, og x og z er der slaget kommer fra.
  covers(hunter, x, z) {
    return this.aside < 0.5 && Math.abs(wrap(Math.atan2(x - hunter.x, z - hunter.z) - hunter.turn)) < COVER;
  }

  update(delta, { root, bones, open, shown }) {
    const { group } = this;
    const { OverarmL: upper, UnderarmL: arm, HåndL: hand } = bones;
    const head = bones.Munn ?? bones.Hode;
    group.visible = shown;
    if (!shown) return;
    this.aside += ((open ? 1 : 0) - this.aside) * (1 - Math.exp(-(open ? 14 : 5) * delta));
    this.kick *= Math.exp(-11 * delta);
    // Det sitter på venstre underarm. Vakten går framoverbøyd, så skjoldet står foran hodet når den dekker seg, med øynene over kanten.
    root.worldToLocal(arm.getWorldPosition(this.arm));
    root.worldToLocal(head.getWorldPosition(this.face));
    const a = this.aside;
    group.position.set(
      THREE.MathUtils.lerp(this.face.x + 0.06, this.arm.x + 0.12, a),
      THREE.MathUtils.lerp(Math.max(0.5, this.face.y - 0.42), this.arm.y, a),
      THREE.MathUtils.lerp(this.face.z + 0.26, this.arm.z + 0.05, a) - 0.14 * this.kick,
    );
    group.rotation.set(-0.12 - 0.35 * this.kick, 0.12 + 1.15 * a, 0.06 + 0.2 * this.kick);
    // Underarmen ligger på tvers bak plankene, som i en reim.
    if (!delta) return;
    aim(upper, arm, group.localToWorld(this.grip.set(0.4, -0.12, -0.3)), 0.95 * (1 - a));
    aim(arm, hand, group.localToWorld(this.grip.set(-0.35, 0.02, -0.14)), 0.95 * (1 - a));
  }

  dispose() { this.wood.dispose(); this.metal.dispose(); }
}
