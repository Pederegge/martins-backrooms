// Armbåndet romvesenene satte på deg, tas av når du er hjemme. En av vennene får opp låsen, det faller i gresset, og lyset i det slukker.
// Er du alene, tar du det av selv.
import * as THREE from 'three';
import { gap } from './smaatt.js';

const [WAITS, ALONE] = [6, 14];   // sekunder hjemme før noen kommer bort til deg, og før det løsner av seg selv når du er alene
const PATIENCE = 14;              // kommer ikke vennen fram, løsner det likevel
const CLOSE = 1.4;                // så nær deg stiller den seg, i meter
const PICKS = 2.2;                // så lenge fikler den med låsen
const OWN = 0.27;                 // så nær må den andre hånda din være
const V = (...a) => new THREE.Vector3(...a);

export class Unlock {
  // ground(x, z) er bakken. Selve armbåndet er en kopi av det du har hatt på hele tiden, med de samme formene.
  constructor(game, ground) {
    Object.assign(this, { game, ground, time: 0, picked: 0, speed: V(), spin: V(), off: false, still: false });
    game.sound.prepare('klikker', 'metall');
    this.root = game.bracelet?.root.clone(true) ?? null;
    if (!this.root) { this.still = true; return; }
    this.root.visible = false;
    this.dark = new THREE.MeshBasicMaterial({ color: '#050706' });
    game.scene.add(this.root);
  }

  // Hvem som skal hjelpe deg. Pip er den som kan låser.
  helper(mates) { return this.off || this.still || this.time < WAITS ? null : mates.find((m) => m.who.id === 2) ?? mates[0] ?? null; }

  // Det vennen gjør imens. Svarer med ønsket den skal ha, eller null.
  wish(mate) {
    const { head } = this.game;
    return { x: head.x, z: head.z, close: CLOSE, speed: 2, act: 'unpick', more: { at: this.at } };
  }

  // Uten mates sitter det bare på armen din, som når UFO-en tar deg før noen rakk å hjelpe.
  update(delta, mates) {
    const { game, root } = this;
    if (this.still) return;
    this.time += delta;
    const { head } = game;
    if (this.off) { this.fall(delta); return; }
    // På armen din i brillene. På skjermen ser du det først når det faller.
    root.visible = Boolean(game.inVR && game.me?.root.visible);
    const worn = game.bracelet.root;
    root.position.copy(worn.position);
    root.quaternion.copy(worn.quaternion);
    root.scale.copy(worn.scale);
    if (!game.inVR) root.position.set(0.24, -0.3, -0.55).applyMatrix4(game.camera.matrixWorld);
    (this.at ??= V()).copy(root.position);
    if (!mates) return;
    const mate = this.helper(mates);
    if (mate?.act?.name === 'unpick' && gap(mate, head) < CLOSE + 0.6) this.pick(delta);
    else if (!mates.length && this.time > WAITS) {
      const hand = game.inVR ? game.hands().L : null;
      if (hand && hand.position.distanceTo(root.position) < OWN) this.pick(delta);
    }
    if (this.picked > PICKS || this.time > (mates.length ? WAITS + PATIENCE : ALONE)) this.open();
  }

  pick(delta) {
    const before = this.picked;
    this.picked += delta;
    if (Math.floor(before / 0.55) !== Math.floor(this.picked / 0.55)) {
      this.game.shudder?.(0.25, 40, 'R');
      this.game.sound.from('klikker', this.at.toArray(), { level: 0.6, rate: 1.4, reach: 2 });
    }
  }

  // Låsen er åpen.
  open() {
    const { game, root } = this;
    this.off = true;
    root.visible = true;
    const { map } = game.bracelet;
    root.traverse((o) => { if (o.material?.map === map || o.material?.isMeshBasicMaterial) o.material = this.dark; });
    root.scale.setScalar(Math.max(1, root.scale.x));
    const { forward: f } = game;
    this.speed.set(0.45 * f.x, 0.6, 0.45 * f.z);
    this.spin.set(3.1, 1.2, 2.3);
    game.shudder?.(0.8, 180, 'R');
    game.sound.from('metall', this.at.toArray(), { level: 0.5, rate: 1.5, reach: 2 });
  }

  // Faller, spretter en gang og blir liggende.
  fall(delta) {
    const { root, speed, spin } = this;
    speed.y -= 9.8 * delta;
    root.position.addScaledVector(speed, delta);
    root.rotation.x += spin.x * delta;
    root.rotation.y += spin.y * delta;
    root.rotation.z += spin.z * delta;
    const floor = this.ground(root.position.x, root.position.z) + 0.05;
    if (root.position.y > floor || speed.y > 0) return;
    root.position.y = floor;
    if (speed.y > -0.8) { this.still = true; return; }
    this.game.sound.from('steg', root.position.toArray(), { level: 0.8, reach: 2 });
    speed.set(speed.x * 0.4, -speed.y * 0.25, speed.z * 0.4);
    spin.multiplyScalar(0.3);
  }

  dispose() {
    this.root?.removeFromParent(); // formene hører til armbåndet du går med
    this.dark?.dispose();
  }
}
