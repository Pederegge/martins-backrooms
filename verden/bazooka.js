// Bazookaen på stranden. Den ligger på skulderen og sikter dit høyre hånd peker. Rakettene søker litt mot målet.
import * as THREE from 'three';
import * as look from './flater.js';
import { Pile, air } from './ruinlys.js';

const FAST = 34;       // meter i sekundet
const AGAIN = 1.5;     // sekunder mellom hvert skudd
const HELP = 0.2;      // så skjevt kan du sikte og fortsatt treffe, i radianer
const REACH = 0.7;

function model(mats) {
  const pile = new Pile();
  const [green, dark, bare] = [[0.62, 0.72, 0.42], [0.3, 0.3, 0.32], [1.0, 0.92, 0.8]];
  // Løpet ligger langs z, og munningen er mot minus z. Hånden er ved origo.
  pile.rod([0, 0.13, 0.62], [0, 0.13, -0.62], 0.068, green, 14);
  pile.rod([0, 0.13, -0.56], [0, 0.13, -0.68], 0.088, dark, 14);
  pile.rod([0, 0.13, 0.5], [0, 0.13, 0.72], 0.078, dark, 14);
  for (const z of [-0.3, 0.06, 0.4]) pile.rod([0, 0.13, z + 0.018], [0, 0.13, z - 0.018], 0.077, bare, 14);
  pile.box([0, 0.02, 0], [0.034, 0.15, 0.05], { tint: dark, turn: new THREE.Matrix4().makeRotationX(0.25) });
  pile.box([0, 0.02, -0.24], [0.032, 0.13, 0.04], { tint: dark });
  pile.box([0, 0.055, -0.06], [0.014, 0.012, 0.11], { tint: dark });
  pile.box([0, 0.225, -0.2], [0.03, 0.05, 0.16], { tint: dark });
  pile.box([0.085, 0.13, 0.16], [0.02, 0.07, 0.16], { tint: [1.3, 0.35, 0.2] });
  const root = new THREE.Group();
  root.add(pile.mesh(mats.iron));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.066, 16).rotateY(Math.PI).translate(0, 0.13, -0.683), new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide }));
  root.add(hole);
  return root;
}

export class Bazooka {
  // targets() er en liste med { position, radius, hit(sted) }.
  constructor(game, group, mats, at, { targets, puffs, ground }) {
    Object.assign(this, { game, group, targets, puffs, ground, owned: false, spent: false, wait: 0, flying: [], down: false });
    this.root = model(mats);
    this.at = at;
    group.add(this.root);
    this.glow = look.billboards([{ place: [at.x, at.y + 0.4, at.z, 0], size: [2.6, 2.6], tint: [1.4, 0.7, 0.25, 0] }], look.halo());
    this.glow.renderOrder = 3;
    group.add(this.glow);
    const nose = new Pile();
    nose.rod([0, 0, 0.16], [0, 0, -0.12], 0.045, [0.55, 0.62, 0.4], 9);
    nose.add(new THREE.ConeGeometry(0.05, 0.16, 9).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, -0.2), [1.3, 0.4, 0.2]);
    this.rocket = nose.geometry();
    this.mats = mats;
    // Siktet: en ring der raketten treffer. Den blir rød når den har målet.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false, side: THREE.DoubleSide }));
    this.ring.renderOrder = 8;
    this.ring.visible = false;
    group.add(this.ring);
    const ball = () => new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.ShaderMaterial({
      uniforms: { uAge: { value: 1 }, uDim: air.uDim }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float uAge, uDim; varying vec3 vN, vV; void main() { float e = max(dot(normalize(vN), normalize(vV)), 0.0);
        gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.35), vec3(0.9, 0.2, 0.03), uAge) * pow(e, 1.5) * pow(1.0 - uAge, 1.4) * 1.3 * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.blasts = [ball(), ball()];
    this.boom = 0;
    for (const b of this.blasts) { b.visible = false; b.renderOrder = 5; group.add(b); }
    this.lie();
  }

  lie() {
    this.root.visible = !this.spent;
    this.glow.visible = !this.spent;
    this.root.position.copy(this.at).y += 0.22;
    this.root.rotation.set(0.5, 0.5, 0.35);
  }

  // Den er tom, og du trenger den ikke lenger.
  empty() {
    this.owned = false;
    this.spent = true;
    this.root.visible = this.glow.visible = this.ring.visible = false;
  }

  sheathe() { this.ring.visible = false; if (this.owned) this.root.visible = false; }

  trigger(side) {
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if ({ left: 'L', right: 'R' }[s.handedness] === side) return Boolean(s.gamepad?.buttons[0]?.pressed);
    return false;
  }

  // Svarer 'tatt' når du plukker den opp, og 'skudd' når du skyter.
  carry(delta, hands, camera, clicked) {
    const { game, root } = this;
    if (this.spent) return null;
    if (!this.owned) {
      const near = game.inVR ? Object.values(hands).some((h) => h.position.distanceTo(root.position) < REACH) : Math.hypot(game.head.x - this.at.x, game.head.z - this.at.z) < 1.5;
      if (!near) return null;
      this.owned = true;
      this.glow.visible = false;
      this.wait = 0.6;
      return 'tatt';
    }
    const hand = hands.R;
    root.visible = !game.inVR || Boolean(hand);
    this.wait = Math.max(0, this.wait - delta);
    this.kick = Math.max(0, (this.kick ?? 0) - delta * 4);
    const way = new THREE.Vector3();
    if (hand) {
      way.copy(hand.direction);
      hand.hold = 1;
      root.position.copy(hand.position);
    } else {
      camera.getWorldDirection(way);
      root.position.set(0.2, -0.27, -0.2).applyMatrix4(camera.matrixWorld);
    }
    root.up.set(0, 1, 0);
    root.lookAt(root.position.clone().sub(way)); // munningen er mot minus z
    root.position.addScaledVector(way, -0.09 * this.kick);
    root.updateMatrixWorld(true);
    this.ring.visible = root.visible;
    if (!root.visible) return null;
    const muzzle = root.localToWorld(new THREE.Vector3(0, 0.13, -0.75));
    let goal = null;
    let best = HELP;
    for (const t of this.targets()) {
      const to = t.position.clone().sub(muzzle);
      const off = Math.max(0, to.angleTo(way) - Math.atan(t.radius / to.length()));
      if (off < best) { best = off; goal = t; }
    }
    const spot = goal ? goal.position.clone() : muzzle.clone().addScaledVector(way, 30);
    this.ring.position.lerp(spot, Math.min(1, delta * 16));
    this.ring.lookAt(game.head);
    this.ring.scale.setScalar(this.ring.position.distanceTo(game.head) * 0.055 * (1 + 0.8 * (this.wait / AGAIN)));
    this.ring.material.color.set(goal ? 0xff3a20 : 0xffffff);
    this.ring.material.opacity = this.wait ? 0.3 : 0.85;
    const pressed = game.inVR ? this.trigger('R') : clicked;
    const fire = pressed && !this.down && !this.wait;
    this.down = game.inVR && pressed;
    if (!fire) return null;
    this.wait = AGAIN;
    this.kick = 1;
    const mesh = new THREE.Mesh(this.rocket, this.mats.iron);
    mesh.position.copy(muzzle);
    this.group.add(mesh);
    this.flying.push({ mesh, way: way.clone(), goal, left: 3 });
    game.sound.once('bazooka');
    game.shudder(1, 260);
    const back = root.localToWorld(new THREE.Vector3(0, 0.13, 0.9));
    for (let i = 0; i < 4; i++) this.puffs.puff(back.x, back.y, back.z, 0.9, 1, -way.x * (3 + 2 * i), 0.4, -way.z * (3 + 2 * i));
    return 'skudd';
  }

  fly(delta) {
    for (const f of [...this.flying]) {
      const { position } = f.mesh;
      f.left -= delta;
      if (f.goal) f.way.lerp(f.goal.position.clone().sub(position).normalize(), Math.min(1, delta * 5)).normalize();
      const before = position.clone();
      position.addScaledVector(f.way, FAST * delta);
      f.mesh.lookAt(position.clone().sub(f.way));
      f.smoke = (f.smoke ?? 0) - delta;
      if (f.smoke < 0) { f.smoke = 0.035; this.puffs.puff(before.x, before.y, before.z, 0.7, 1.1, 0, 0.3, 0); }
      const hit = this.targets().find((t) => {
        const line = new THREE.Line3(before, position);
        return line.closestPointToPoint(t.position, true, new THREE.Vector3()).distanceTo(t.position) < t.radius;
      });
      if (!hit && f.left > 0 && position.y > Math.max(-0.3, this.ground(position.x, position.z))) continue;
      this.burst(position, hit ? 4.5 : 2.6);
      hit?.hit(position.clone());
      f.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(f), 1);
    }
    for (const b of this.blasts) {
      const { uAge } = b.material.uniforms;
      if (!b.visible) continue;
      uAge.value = Math.min(1, uAge.value + delta * 2.2);
      b.scale.setScalar(b.userData.size * (0.35 + 0.65 * Math.sqrt(uAge.value)));
      b.visible = uAge.value < 1;
    }
  }

  burst(at, size) {
    const b = this.blasts[this.boom++ % this.blasts.length];
    b.position.copy(at);
    b.userData.size = size;
    b.material.uniforms.uAge.value = 0;
    b.visible = true;
    for (let i = 0; i < 9; i++) { const a = i * 0.7; this.puffs.puff(at.x, at.y, at.z, size * 0.8, 2, Math.cos(a) * size * 1.4, 1 + 2 * Math.random(), Math.sin(a) * size * 1.4); }
    this.game.sound.from('eksplosjon', at.toArray(), { level: 3, reach: 14 });
    this.game.shudder(0.7, 350);
  }

  clear() { for (const f of this.flying) f.mesh.removeFromParent(); this.flying = []; }
}
