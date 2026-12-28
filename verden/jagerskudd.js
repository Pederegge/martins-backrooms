// Kanonene på romjageren. Begge avtrekkerne skyter, og holder du inne, går det av seg selv, ett skudd fra hvert løp.
// Skuddene går dit siktet peker og finner den steinen som er nærmest. Steiner og kometer sprekker, så veien blir fri.
import * as THREE from 'three';

const AGAIN = 0.16;      // sekunder mellom skuddene
const FAST = 190;        // meter i sekundet, i tillegg til jagerens egen fart
const LIVES = 1.9;       // sekunder et skudd varer
const HELP = 0.13;       // så langt fra siktet kan steinen være og fortsatt bli truffet, i radianer
const [NEAR, FAR] = [14, 330]; // og så langt framme, i meter
const MOUTHS = [0.5, -1.2, -4.6]; // der løpene under snuta ender, i forhold til deg
const [BOLTS, BITS, FLASHES] = [16, 110, 5];
const EACH = 20;         // biter av hver stein
const BURNS = 0.55;      // sekunder glimtet varer

const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const ahead = new THREE.Vector3(0, 0, -1);
const place = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const glow = (colour) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });

export class Guns {
  constructor(game, flight) {
    Object.assign(this, { game, flight, wait: 0, side: 1, shots: 0, broke: 0 });
    const many = (geometry, material, count, order) => {
      const m = new THREE.InstancedMesh(geometry, material, count);
      m.frustumCulled = false;
      m.renderOrder = order;
      m.count = 0;
      flight.field.add(m);
      return m;
    };
    this.bolts = many(new THREE.CapsuleGeometry(0.2, 7, 3, 8).rotateX(Math.PI / 2), glow(0x5dff9a), BOLTS, -5);
    this.bits = many(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), BITS, -9);
    this.flashes = many(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; varying float vAge; void main() { vAge = instanceColor.r; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelViewMatrix) * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN, vV; varying float vAge; void main() { float f = max(dot(normalize(vN), normalize(vV)), 0.0), left = 1.0 - vAge; vec3 c = vec3(1.0, 0.42, 0.10) * pow(f, 2.0) + vec3(1.0, 0.9, 0.7) * pow(f, 7.0) * left; gl_FragColor = vec4(c * left * left * 1.5, 1.0);\n#include <colorspace_fragment>\n}',
    }), FLASHES, -4);
    for (let i = 0; i < FLASHES; i++) this.flashes.setColorAt(i, new THREE.Color(1, 0, 0));
    for (let i = 0; i < BITS; i++) this.bits.setColorAt(i, new THREE.Color(1, 1, 1));
    this.list = [];
    this.pieces = [];
    this.fires = [];
    this.foes = []; // skipene som jager dere, se forfolgere.js
  }

  // Holdes en avtrekker inne? På skjermen er det mellomrom eller museknappen.
  pressed(mouse) {
    const { game } = this;
    if (!game.inVR) return game.keys.has('Space') || Boolean(mouse);
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.gamepad?.buttons[0]?.pressed) return true;
    return false;
  }

  // Steinen som ligger nærmest siktet, og de nære går foran.
  target() {
    const { flight } = this;
    let best = null;
    for (const o of [...this.foes.filter((f) => f.ready), ...flight.list]) {
      v.subVectors(o.at, flight.at);
      const far = v.length();
      if (far < NEAR || far > FAR) continue;
      const off = Math.max(0, v.angleTo(flight.way) - Math.atan(o.size / far));
      const worth = off + far * 0.00025 - (o.ship ? 0.06 : 0); // skipene går foran
      if (off < HELP && (!best || worth < best.worth)) best = { o, worth };
    }
    return best?.o ?? null;
  }

  fire() {
    const { game, flight } = this;
    this.wait = AGAIN;
    this.shots++;
    this.side *= -1;
    const at = v.set(MOUTHS[0] * this.side, MOUTHS[1], MOUTHS[2]).applyQuaternion(flight.quaternion).add(flight.at).clone();
    const goal = this.target();
    const pace = FAST + flight.speed;
    const to = goal ? goal.at.clone().addScaledVector(goal.pace, goal.at.distanceTo(at) / pace) : flight.at.clone().addScaledVector(flight.way, 260);
    if (this.list.length >= BOLTS) this.list.shift();
    this.list.push({ at, way: to.sub(at).normalize(), pace, left: LIVES });
    game.flat?.('plasma', 0.4, 0.72 + 0.06 * Math.random());
    game.shudder?.(0.35, 40);
  }

  // Et glimt der noe smeller.
  flash(at, size) {
    if (this.fires.length >= FLASHES) this.fires.shift();
    this.fires.push({ at: at.clone(), size, age: 0 });
  }

  // Noe går i tusen biter.
  blow(at, much, colour) {
    const { game, flight } = this;
    const far = at.distanceTo(flight.at);
    for (let i = 0; i < EACH; i++) {
      if (this.pieces.length >= BITS) this.pieces.shift();
      v.randomDirection();
      this.pieces.push({ at: at.clone().addScaledVector(v, much * 0.5), speed: v.clone().multiplyScalar(6 + 14 * Math.random()).addScaledVector(flight.way, 12), axis: w.randomDirection().clone(), spin: 3 + 6 * Math.random(), size: much * (0.1 + 0.2 * Math.random()), age: 0, colour, dim: 0.5 + 0.7 * Math.random() });
    }
    this.flash(at, 2 + 2.2 * much);
    game.sound.from('eksplosjon', flight.field.localToWorld(at.clone()).setLength(Math.min(far, 14)).toArray(), { level: 1.7, rate: 0.75 + 0.3 * Math.random(), reach: 12 });
    if (far < 90) game.shudder?.(0.6, 140);
  }

  // Steinen sprekker. Er den nær, kjennes det.
  burst(o) {
    const { flight } = this;
    this.broke++;
    this.blow(o.at, o.size, o.comet ? [0.6, 0.85, 1] : [0.46, 0.38, 0.32]);
    // Den er borte, og en ny kommer langt framme så lenge det skal være steiner.
    if (flight.leaving) o.at.copy(flight.at).addScaledVector(flight.way, -500); else flight.lay(o, 400);
  }

  update(delta, { able, mouse = false }) {
    this.wait -= delta;
    if (able && this.wait <= 0 && this.pressed(mouse)) this.fire();
    const { flight, bolts, bits, flashes } = this;
    this.list = this.list.filter((b) => {
      b.left -= delta;
      const step = b.pace * delta;
      for (const o of [...this.foes.filter((f) => f.ready), ...flight.list]) {
        v.subVectors(o.at, b.at);
        const along = THREE.MathUtils.clamp(v.dot(b.way), 0, step);
        if (v.addScaledVector(b.way, -along).length() > o.size + 1.3) continue;
        if (o.ship) o.hit(b.at); else this.burst(o);
        return false;
      }
      b.at.addScaledVector(b.way, step);
      return b.left > 0;
    });
    this.list.forEach((b, i) => bolts.setMatrixAt(i, place.compose(b.at, turn.setFromUnitVectors(ahead, b.way), size.setScalar(1))));
    this.pieces = this.pieces.filter((p) => (p.age += delta) < 1.6);
    this.pieces.forEach((p, i) => {
      p.at.addScaledVector(p.speed, delta);
      bits.setMatrixAt(i, place.compose(p.at, turn.setFromAxisAngle(p.axis, p.age * p.spin), size.setScalar(p.size * Math.min(1, (1.6 - p.age) * 2))));
      const hot = Math.max(0, 1 - p.age * 2.2);
      bits.instanceColor.setXYZ(i, p.colour[0] * p.dim + hot, p.colour[1] * p.dim + 0.45 * hot, p.colour[2] * p.dim + 0.1 * hot);
    });
    this.fires = this.fires.filter((f) => (f.age += delta / BURNS) < 1);
    this.fires.forEach((f, i) => {
      flashes.setMatrixAt(i, place.compose(f.at, turn.identity(), size.setScalar(f.size * (0.4 + 0.9 * Math.sqrt(f.age)))));
      flashes.instanceColor.setX(i, f.age);
    });
    for (const [m, list] of [[bolts, this.list], [bits, this.pieces], [flashes, this.fires]]) {
      m.count = list.length;
      m.visible = list.length > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  dispose() { for (const m of [this.bolts, this.bits, this.flashes]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
}
