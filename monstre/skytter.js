// Skytteren i arenaen holder en blaster, og kulene kommer fra løpet på den. Når han faller, ryker den ut av hånden og lander der du kan ta den.
// Slik er det tydelig hvor blasteren din kommer fra. Den ene hånden hans er ei sag, så han holder den i den andre.
import * as THREE from 'three';
import { blasterMesh } from './blaster.js';
import { bendArm } from './kropp.js';

const SIZE = 1.35;        // så mye større enn din, i forhold til hvor stor han er
const AIMS = 1.2;         // sekunder før skuddet løfter han den og sikter på deg
const FLIES = 0.95;       // så lenge flyr den når han mister den
const LIES = 9;           // og så lenge ligger den, hvis det ikke er din å ta. Er den det, ligger den til du kan ta den
const MUZZLE = 0.3;       // fra hånden til enden av løpet
const [at, way, elbow, out] = Array.from({ length: 4 }, () => new THREE.Vector3());
const [spin, aim] = [new THREE.Quaternion(), new THREE.Matrix4()];
const UP = new THREE.Vector3(0, 1, 0);

export const isGunner = (m) => Boolean(m.kind.saw && m.kind.shoots);

export class Gunner {
  constructor(scene) {
    this.scene = scene;
    this.model = null;
    // goal settes når det er meningen at du skal ta den. Den lander ved ham, og goal sier hvor høyt, og hvor den havner hvis det ikke er plass der.
    this.reset();
  }

  reset() {
    this.who = null;
    this.fall = null;
    this.goal = null;
    this.raise = 0;
    if (this.model) this.model.root.visible = false;
  }

  // Løpet på blasteren, eller null når han ikke har den.
  muzzle(m) { return m === this.who ? new THREE.Vector3(0, 0.02, -MUZZLE).applyMatrix4(this.model.root.matrixWorld) : null; }

  // bring flytter blasteren du kan ta, når den finnes. Da er det den som flyr. Svarer med «mistet» idet han slipper den.
  update(delta, monsters, eye, { floor = () => 0, clear = () => true, bring = null } = {}) {
    const m = monsters.find((o) => isGunner(o) && o.root.visible && o.away <= 0 && !(o.sunk > 0) && o.tip === null);
    if (!m && !this.who && !this.fall) return null;
    const model = this.model ??= blasterMesh();
    const { root, uniforms } = model;
    if (!root.parent) this.scene.add(root);
    uniforms.uTime.value += delta;
    if (this.who && this.who !== m) { this.drop(floor, clear, eye); this.who = null; if (!m) return 'mistet'; }
    if (m) { this.who = m; this.fall = null; this.hold(delta, m, eye); return null; }
    this.tumble(delta, bring);
    return null;
  }

  hold(delta, m, eye) {
    const { model: { root, uniforms } } = this;
    const { bones } = m.figure;
    const size = m.kind.size;
    const aims = m.hunter.stun <= 0 && m.reload < AIMS;
    this.raise += ((aims ? 1 : 0.25) - this.raise) * (1 - Math.exp(-7 * delta));
    uniforms.uCharge.value = aims ? THREE.MathUtils.clamp(1 - m.reload / AIMS, 0, 1) : 0;
    root.visible = true;
    m.root.updateWorldMatrix(true, true);
    bones.OverarmR.getWorldPosition(at);
    way.copy(eye).sub(at);
    const yaw = Math.atan2(way.x, way.z);
    way.normalize();
    way.y -= 0.9 * (1 - this.raise);
    way.normalize();
    out.set(-Math.cos(yaw), 0, Math.sin(yaw)); // ut til høyre for ham
    at.addScaledVector(way, 0.5 * size).addScaledVector(out, 0.05 * size);
    elbow.copy(out).multiplyScalar(0.7).addScaledVector(UP, -0.8).normalize();
    bendArm(bones, 'R', { position: at.clone(), direction: way.clone(), elbow: elbow.clone() }, m.root.rotation.y);
    m.root.updateWorldMatrix(true, true);
    bones.HåndR.getWorldPosition(root.position).addScaledVector(way, 0.04 * size);
    root.quaternion.setFromRotationMatrix(aim.lookAt(at.set(0, 0, 0), way, UP));
    root.scale.setScalar(SIZE * size * 0.8);
    root.updateMatrixWorld(true);
  }

  // Rett ved siden av ham, på den siden du står. Er det en vegg eller vann der, prøves de andre sidene.
  beside({ hunter: { x, z }, kind }, clear, eye) {
    const turn = Math.atan2(eye.x - x, eye.z - z);
    for (const far of [0.9, 1.5, 2.4, 3.4]) {
      for (const aside of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
        const p = { x: x + far * kind.size * Math.sin(turn + aside), z: z + far * kind.size * Math.cos(turn + aside) };
        if (clear(p.x, p.z)) return p;
      }
    }
    return null;
  }

  drop(floor, clear, eye) {
    const { root } = this.model;
    const from = root.position.clone();
    const near = this.beside(this.who, clear, eye);
    const to = new THREE.Vector3().copy(this.goal ?? from);
    if (near) Object.assign(to, near);
    to.y = floor(to.x, to.z) + (this.goal ? this.goal.y : 0.12);
    this.model.uniforms.uCharge.value = 0;
    this.fall = { from, to, age: 0, mine: Boolean(this.goal), size: root.scale.x, axis: new THREE.Vector3(1, 0.4, 0.2).normalize() };
  }

  tumble(delta, bring) {
    const { fall, model: { root } } = this;
    if (!fall) return;
    fall.age += delta;
    const k = Math.min(1, fall.age / FLIES);
    root.position.lerpVectors(fall.from, fall.to, k).y += 1.5 * Math.sin(Math.PI * k) * (1 - 0.4 * k);
    if (k < 1) root.quaternion.premultiply(spin.setFromAxisAngle(fall.axis, 9 * delta));
    // Den blir like stor som din på veien.
    root.scale.setScalar(THREE.MathUtils.lerp(fall.size, 1.1, k));
    if (fall.mine && bring) {
      root.visible = false;
      bring(root.position);
      if (k === 1) this.fall = null;
    }
    if (!fall.mine && fall.age > LIES) { this.fall = null; root.visible = false; }
  }
}
