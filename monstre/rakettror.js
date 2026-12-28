// Bazookaen i arenaen. Den er den samme som i stormen, med de samme rakettene og den samme ladingen, men her er det fiender den treffer.
// Så lenge du har den, er sverdet borte. Er den tom, eller vil du ha sverdet, hiver du den fra deg. Er det raketter igjen, kan den tas opp igjen.
// I brillene: slipp grepet i et kast, eller trykk av når den er tom. På skjermen: T.
import * as THREE from 'three';
import { Bazooka } from '../verden/bazooka.js';
import { Puffs, air } from '../verden/ruinlys.js';
import { shared } from '../verden/flater.js';
import { MIRROR, MIRROR_UNIFORMS } from './klinge.js';

export const ROCKETS = 4;  // så mange er det i den når du finner den
const NEAR = 1.3;          // så nær går du for å ta den første gangen, i meter
const PALM = 0.75;         // og så nær må høyre hånd være for å ta den opp igjen
const FLING = 1.6;         // meter i sekundet hånden må ha for at det er et kast og ikke bare at du åpner den
const HARD = 2.2;          // så hardt slår den når den treffer noen
const FLIES = 1.5;         // sekunder den er i lufta når publikum kaster den ned til deg
const [OFF, HIGH] = [12, 5]; // så langt unna og så høyt oppe sitter de
const RESTS = 4;           // sekunder en tom en blir liggende

const metal = () => new THREE.ShaderMaterial({
  uniforms: { ...MIRROR_UNIFORMS, uNoise: shared.uNoise }, side: THREE.DoubleSide,
  vertexShader: 'attribute vec3 tint; varying vec3 vTint, vN, vWorld, vP; void main() { vTint = tint; vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform sampler2D uNoise; varying vec3 vTint, vN, vWorld, vP; ${MIRROR}
    void main() {
      vec3 view = normalize(cameraPosition - vWorld), n = normalize(vN);
      if (dot(n, view) < 0.0) n = -n;
      float worn = texture2D(uNoise, vP.zy * 1.7 + vP.x).r * 0.6 + texture2D(uNoise, vP.zy * 6.0 + vP.xz).g * 0.4;
      float bare = smoothstep(0.60, 0.72, worn);
      vec3 paint = pow(vTint, vec3(2.2)) * mix(0.18, 0.62, worn), c = paint * (0.30 + 0.22 * n.y) + mix(paint * 0.35, vec3(0.30), bare * 0.5) * room(reflect(-view, n));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

export class ArenaBazooka extends Bazooka {
  constructor(game, group) {
    const puffs = new Puffs(shared.uNoise, 70, [0.5, 0.47, 0.44]);
    // Røyken helt inntil øynene ble en grå vegg, så den slippes ikke ut der.
    const smoke = { puff: (x, y, z, ...how) => { if (Math.hypot(x - game.head.x, y - game.head.y, z - game.head.z) > 1.6) puffs.puff(x, y, z, ...how); } };
    super(game, group, { iron: metal() }, {
      puffs: smoke, load: ROCKETS, most: ROCKETS, self: 4,
      targets: () => this.foes(),
      ground: (x, z) => (game.bane.isInside(x, z) ? game.bane.groundAt?.(x, z) ?? 0 : 99), // veggen stopper den også, men ikke når du skal treffe maskinen oppe på tribunen
      onEmpty: () => this.hurl(),
    });
    Object.assign(this, { cloud: puffs.mesh, sea: false, state: 'borte', spin: new THREE.Vector3(), speed: new THREE.Vector3(), last: null, squeezed: false, over: 0, hit: new Set() });
    group.add(puffs.mesh);
    this.root.visible = this.cloud.visible = false;
  }

  // Det raketten kan finne: fiendene, og ansiktet og kroppen til de største.
  foes() {
    const { game } = this;
    const hit = () => {};
    const list = game.aims().map((t) => ({ ...t, radius: Math.max(0.5, t.radius), hit }));
    const { huge } = game;
    const face = huge?.alive && (huge.face ?? huge.figure?.head);
    if (face) list.push({ position: face.clone(), radius: 1.3, hit }, { position: new THREE.Vector3(huge.x, 1.6, huge.z), radius: 1.6, hit });
    return list;
  }

  // Noen på tribunen kaster den ned til deg, og der ligger den til du tar den.
  offer(at) {
    const { game } = this;
    this.fill(ROCKETS);
    this.state = 'kommer';
    this.owned = false;
    this.lie(at, 0.6);
    const way = at.clone().sub(game.head).setY(0);
    if (way.lengthSq() < 0.1) way.copy(game.forward).setY(0);
    this.from = at.clone().addScaledVector(way.normalize(), OFF).setY(at.y + HIGH);
    this.to = this.root.position.clone();
    this.rest = this.root.quaternion.clone();
    this.age = 0;
    this.root.position.copy(this.from);
    game.flat('sving', 0.7, 0.6);
    game.world?.arena?.cheer(4);
    game.say?.('The crowd threw you\na bazooka!', 3.5);
  }

  arrive(delta) {
    const { root, game } = this;
    this.age += delta;
    const t = Math.min(1, this.age / FLIES);
    root.position.lerpVectors(this.from, this.to, t);
    root.position.y += 2.4 * Math.sin(Math.PI * t);
    root.quaternion.setFromAxisAngle(this.spin.set(1, 0.2, 0.3).normalize(), 9 * (1 - t)).multiply(this.rest);
    if (t < 1) return;
    root.quaternion.copy(this.rest);
    this.state = 'premie';
    game.sound?.from('metall', this.to.toArray(), { level: 0.9, rate: 0.7, reach: 5 });
    game.crowd?.onDust?.({ x: this.to.x, z: this.to.z }, 0.8);
  }

  grab() {
    this.take();
    this.state = 'hånd';
    this.squeezed = true; // hånden må åpnes og lukkes før grepet teller som et kast
    this.held = false;
    this.last = null;
    this.speed.set(0, 0, 0);
    this.game.flat('klikk', 0.7, 0.6);
    this.game.shudder(0.8, 120, 'R');
    this.game.advise('rør', this.game.inVR ? 'Right trigger: fire!\nLet go to throw it.' : 'Click: fire!\nT: throw it away.', 5);
  }

  // Hiver den fra deg. Uten fart fra hånden flyr den dit du ser.
  hurl(speed = null) {
    const { game } = this;
    if (!this.owned) return;
    this.drop();
    this.state = 'kastet';
    this.hit.clear();
    this.speed.copy(speed ?? game.forward.clone().setY(0).normalize().multiplyScalar(6.5).setY(2.6));
    if (this.speed.length() > 9) this.speed.setLength(9);
    this.spin.set(4 + 2 * Math.random(), 0, 2);
    game.flat('sving', 0.8, 0.7);
    game.shudder(0.8, 120, 'R');
  }

  // pressed er T på skjermen. Svarer sant når trykket ble brukt.
  press() {
    if (this.owned) { this.hurl(); return true; }
    const { root, game } = this;
    if (this.state !== 'ligger' || !this.load || Math.hypot(root.position.x - game.head.x, root.position.z - game.head.z) > 2) return false;
    this.grab();
    return true;
  }

  update(delta, hands, { clicked, grip, busy }) {
    const { game, root } = this;
    this.cloud.visible = this.state !== 'borte';
    air.uTime.value += delta; // røyken og ilden går etter denne, og i arenaen er det ingen andre som stiller den
    this.fly(delta);
    this.blasts.rings.visible = false; // trykkbølgen er skum på vann, og her er det sand
    if (this.owned) {
      this.carry(delta, busy ? {} : hands, game.camera, clicked);
      const hand = hands.R;
      if (this.owned && game.inVR && hand) {
        const own = hand.position.clone().sub(game.head);
        if (this.last) this.speed.lerp(own.clone().sub(this.last).divideScalar(Math.max(delta, 0.001)), 0.5);
        this.last = own;
        if (!grip) { if (this.held && this.speed.length() > FLING) this.hurl(this.speed.clone().multiplyScalar(1.6)); this.held = this.squeezed = false; }
        else if (!this.squeezed) this.held = true;
      }
      return;
    }
    if (this.state === 'kommer') this.arrive(delta);
    else if (this.state === 'kastet') this.tumble(delta);
    else if (this.state === 'premie' && Math.hypot(root.position.x - game.head.x, root.position.z - game.head.z) < NEAR && !game.laidDown) this.grab();
    else if (this.state === 'ligger') {
      const reach = hands.R && Math.min(hands.R.position.distanceTo(root.position), 0.35 + Math.hypot(hands.R.position.x - root.position.x, hands.R.position.z - root.position.z));
      if (this.load && game.inVR && grip && !this.squeezed && reach < PALM && !game.laidDown) { this.grab(); this.squeezed = false; }
      if (!this.load && (this.over -= delta) < 0) { this.state = 'borte'; root.visible = false; }
    }
    this.squeezed = grip;
  }

  // Den flyr, treffer kanskje noen, og blir liggende i sanden.
  tumble(delta) {
    const { game, root, speed } = this;
    speed.y -= 9.8 * delta;
    for (const axis of ['x', 'z']) {
      const next = root.position[axis] + speed[axis] * delta;
      if (axis === 'x' ? game.bane.isInside(next, root.position.z) : game.bane.isInside(root.position.x, next)) root.position[axis] = next; else speed[axis] *= -0.3;
    }
    root.position.y += speed.y * delta;
    root.rotateX(-this.spin.x * delta);
    root.rotateZ(this.spin.z * delta);
    if (speed.length() > 3) game.thump(root.position, 0.5, HARD, this.hit);
    const floor = (game.bane.groundAt?.(root.position.x, root.position.z) ?? 0) + 0.12;
    if (root.position.y > floor) return;
    game.sound?.from('metall', root.position.toArray(), { level: 0.9, rate: 0.6, reach: 4 });
    this.lie(root.position.setY(floor).clone(), 6.28 * Math.random());
    root.rotation.set(0, root.rotation.y, 1.2);
    this.state = 'ligger';
    this.over = RESTS;
  }

  // Smellet slår alle som står rundt, og de største kjenner det også.
  burst(at, size, hit) {
    super.burst(at, 0.6 * size, false);
    const { game } = this;
    game.explode(at.clone(), true);
    game.huge?.shot(at, at, { mine: true, kind: 'rakett', size: 1.2, heavy: 3, at, way: new THREE.Vector3(0, 0, 1) }, (a, b, p) => p.distanceTo(b));
    return hit;
  }

  // Alt er borte igjen.
  reset() {
    this.clear();
    this.drop();
    this.state = 'borte';
    this.root.visible = false;
  }

  hide() { this.ring.visible = this.shell.visible = false; if (this.owned) this.root.visible = false; }

  dispose() {
    this.reset();
    const { balls, sparks, rings } = this.blasts;
    for (const o of [this.root, this.ring, this.shell, this.cloud, balls, sparks, rings]) o.removeFromParent();
  }
}
