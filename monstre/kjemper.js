// De kjempestore romvesenene. De står bak veggene i mørket, og griper etter deg med lange sveip.
// Det er bare ett oppe om gangen, for brillenes skyld. Det dukker opp der du er.
import * as THREE from 'three';
import { CELL } from '../verden/bane.js';
import { Figure } from './figur.js';
import { Voice } from './stemme.js';

const SIZE = 3.3;         // hvor mange ganger større det er enn i Blender
const NEAR = 11;          // så nær plassen dets må du være før det kommer
const RISE = 2.8;         // sekunder det bruker på å reise seg
const DOWN = 9;           // så langt ned det synker når det er borte
const HANGS = 9.3;        // så høyt oppe det holder seg fast når det henger opp ned
const STANDS = 1.9;       // og så høyt det står bak veggen, så ansiktet kommer over kanten
const JOINTS = 10;
const SHOULDER = [0.72, -0.18, 0.10]; // til siden, fram og opp. Armen kommer bakfra, så den går over veggen og ikke gjennom den
const HAND = 0.85;        // hvor nær hånden bladet må komme, i meter. Litt snilt, for alt går fort
const STEPS = 24;         // så mange biter er varselbåndet delt i
const GRASP = 0.62;       // kommer hånden så nær hodet ditt, har den deg

// Hvor lenge hver del av angrepet varer, i sekunder. Du ser alltid hvor hånden kommer før den kommer.
const TIMES = { sikte: 1.7, slag: 1.15, nappe: 0.42, hold: 0.5, tilbake: 1.3, vekk: 0.9 };
const REST = [2.2, 4.5];
const GONE = 25;          // så lenge er det borte når du har slått det vekk nok ganger

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const up = new THREE.Vector3(0, 1, 0);
const [a, b, c, d, e] = Array.from({ length: 5 }, () => new THREE.Vector3());
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const m = new THREE.Matrix4();

// Et rødt skinn i lufta eller på gulvet som viser hvor hånden kommer.
function warning(geometry) {
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uShow: { value: 0 }, uTime: { value: 0 }, uRound: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uShow, uTime, uRound; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float band = smoothstep(1.0, 0.6, abs(p.y)) * smoothstep(1.0, 0.85, abs(p.x)) * (0.45 + 0.55 * smoothstep(0.25, 0.0, abs(fract(vUv.x * 3.0 - uTime * 1.2) - 0.5)));
        float r = length(p);
        float disc = smoothstep(1.0, 0.92, r) * (0.35 + 0.9 * smoothstep(0.75, 0.98, r));
        gl_FragColor = vec4(vec3(0.20, 0.010, 0.003) * mix(band, disc, uRound) * uShow, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}

// Legger leddene i armen langs en kurve. at(t) gir stedet i rommet fra skulderen (0) til hånden (1).
export function layArm(joints, at, size = 1) {
  let before = at(0, new THREE.Vector3());
  q.identity();
  for (let i = 0; i < JOINTS; i++) {
    const next = at((i + 1) / JOINTS, new THREE.Vector3());
    const along = d.subVectors(next, before);
    const long = along.length() || 0.01;
    along.divideScalar(long);
    // Vrir seg så lite som mulig fra forrige ledd, så armen ikke tvinnes.
    e.copy(up).applyQuaternion(q);
    q.premultiply(r.setFromUnitVectors(e, along));
    const bone = joints[i];
    const thick = (0.95 - 0.02 * i) * size;
    bone.matrixWorld.copy(m.compose(before, q, e.set(thick, i === JOINTS - 1 ? Math.min(1.1 * size, long / 0.8) : long / 0.8, thick)));
    before = next;
  }
}

export class Giants {
  constructor(file, armFile, light, bane, sound, context) {
    this.bane = bane;
    this.places = bane.things.filter((t) => t.type === 'romvesen').map((t) => this.stand(t));
    this.kind = { size: SIZE };
    this.sunk = 0;
    this.figure = new Figure(file, light, { wet: 1.4 });
    this.root = this.figure.root;
    this.arm = new Figure(armFile, light, { wet: 1.4 });
    this.arm.spot = new THREE.Vector3();
    this.voice = new Voice(context, bane, sound, 0.6);
    this.band = warning(new THREE.PlaneGeometry(1, 1, STEPS, 1));
    this.disc = warning(new THREE.PlaneGeometry(1, 1));
    this.disc.material.uniforms.uRound.value = 1;
    this.disc.rotation.x = -Math.PI / 2;
    this.ring = warning(new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1, true)); // så du ser det uten å se ned
    this.group = new THREE.Group();
    this.group.add(this.root, this.arm.root, this.band, this.disc, this.ring);
    // Knoklene i armen plasseres rett i rommet. Klørne henger på den siste.
    this.joints = Array.from({ length: JOINTS }, (_, i) => this.arm.bones[`Ledd${i}`]);
    this.claws = Object.values(this.arm.bones).filter((o) => o.name.startsWith('Klo'));
    this.straight = new Map(this.claws.map((o) => [o, o.quaternion.clone()]));
    for (const j of this.joints) j.matrixAutoUpdate = j.matrixWorldAutoUpdate = false;
    this.hand = new THREE.Vector3(0, 6, 0);
    this.curl = 0;
    this.time = 0;
    this.reset();
  }

  // Det står bak den nærmeste veggen og lener seg inn over den. Midt i store rom henger det ned fra mørket, opp ned.
  stand(t) {
    const x = (t.x + 0.5) * CELL;
    const z = (t.y + 0.5) * CELL;
    for (let far = 1; far <= 3; far++) {
      const out = [[0, -1], [1, 0], [0, 1], [-1, 0]].find(([dx, dy]) => !this.bane.floorAt(t.x + dx * far, t.y + dy * far));
      if (out) return { x, z, sx: x + out[0] * CELL * (far + 0.25), sz: z + out[1] * CELL * (far + 0.25) };
    }
    return { x, z, sx: x, sz: z, hangs: true };
  }

  shape() { this.root.scale.setScalar(SIZE); }

  reset() {
    this.place = null;
    this.there = 0;       // 0 er nede i mørket, 1 er oppe
    this.leaving = false;
    this.state = 'venter';
    this.clock = 0;
    this.wait = 3;
    this.gone = 0;
    this.blocks = 0;
    this.root.visible = this.arm.root.visible = this.band.visible = this.disc.visible = this.ring.visible = false;
    this.shape();
  }

  get active() { return this.there > 0.95 && !this.leaving; }

  // Hvor hardt det går for seg. Svarer «tatt» når hånden har deg, og «slått» når sverdet traff.
  update(delta, { head, look, floor, danger, hidden, sword }) {
    if (!this.places.length) return null;
    this.time += delta;
    this.gone -= delta;
    this.choose(delta, head);
    if (!this.place) return null;
    this.pose(delta, head, look);
    if (!this.active || hidden) {
      if (this.state !== 'venter') this.go('tilbake');
      this.rest(delta, head);
      return null;
    }
    this.clock += delta;
    const t = this.clock;
    const quick = 1 - 0.3 * danger; // nærmere utgangen går alt fortere
    if (this.state === 'venter') {
      this.rest(delta, head);
      this.wait -= delta;
      if (this.wait <= 0 && Math.hypot(head.x - this.place.x, head.z - this.place.z) < NEAR) this.aim(head, floor);
    } else if (this.state === 'sikte') {
      const k = t / (TIMES.sikte * quick);
      if (this.kindOf === 'nappe' && k < 0.6) this.target.set(head.x, this.floor, head.z); // skyggen følger deg, og så stopper den
      this.warn(delta, smooth(k, 0, 0.35));
      this.reach(delta, this.kindOf === 'nappe' ? a.copy(this.target).setY(this.floor + 4.6) : this.along(0, a).setY(this.from.y + 1.5 * (1 - smooth(k, 0.6, 1))), 4);
      this.curl = mix(this.curl, -0.5, delta * 4);
      if (k >= 1) {
        this.voice.once('sveip', 1);
        this.go('slag');
      }
    } else if (this.state === 'slag') {
      const k = Math.min(1, t / (TIMES[this.kindOf === 'nappe' ? 'nappe' : 'slag'] * quick));
      this.warn(delta, 1 - smooth(k, 0.3, 0.8));
      if (this.kindOf === 'nappe') this.hand.copy(this.target).setY(this.floor + mix(4.6, 0.55, k * k));
      else this.along(smooth(k, 0, 1), this.hand);
      this.curl = mix(this.curl, this.kindOf === 'nappe' ? 0.6 * k : 0.1, Math.min(1, delta * 8));
      if (this.struck(sword)) return this.block();
      if (this.catches(head)) return 'tatt';
      if (k >= 1) this.go('hold');
    } else if (this.state === 'hold') {
      if (this.struck(sword)) return this.block();
      if (this.kindOf === 'nappe' && this.clock < 0.12 && this.catches(head)) return 'tatt';
      this.curl = mix(this.curl, 0.9, Math.min(1, delta * 6));
      if (t > TIMES.hold) this.go('tilbake');
    } else {
      this.rest(delta, head, this.state === 'vekk' ? 5 : 1.6);
      if (t > TIMES[this.state]) {
        this.state = 'venter';
        this.wait = mix(...REST, Math.random()) * (1 - 0.5 * danger);
      }
    }
    this.bend();
    return null;
  }

  go(state) {
    this.state = state;
    this.clock = 0;
    if (state !== 'sikte' && state !== 'slag') this.band.visible = this.disc.visible = this.ring.visible = false;
  }

  // Finner plassen nærmest deg. Bytter du del av kartet, synker det ned og kommer opp der du er.
  choose(delta, head) {
    const far = (p) => Math.hypot(p.x - head.x, p.z - head.z);
    const best = this.places.reduce((x, y) => (far(x) < far(y) ? x : y));
    const want = this.gone <= 0 && far(best) < NEAR + (this.place === best ? 5 : 0) ? best : null;
    this.leaving = Boolean(this.place) && want !== this.place;
    if (!this.place && want) {
      this.place = want;
      this.there = 0;
      this.wait = 1.5;
      this.voice.once('uhyre', 1);
      const { sx, sz } = want;
      this.hand.set(sx, want.hangs ? 12 : 0, sz);
    }
    this.there = THREE.MathUtils.clamp(this.there + (this.leaving ? -delta : delta) / RISE, 0, 1);
    if (this.leaving && this.there === 0) {
      this.place = null;
      this.go('venter');
      this.root.visible = this.arm.root.visible = false;
    }
  }

  // Bestemmer hvor hånden skal: et langt sveip fra side til side, høyt eller lavt, eller rett ned.
  aim(head, floor) {
    this.kindOf = ['høyt', 'lavt', 'nappe'][Math.floor(Math.random() * 3)];
    this.floor = floor;
    this.target = new THREE.Vector3(head.x, floor, head.z);
    this.go('sikte');
    this.voice.once('knurr', 1);
    if (this.kindOf === 'nappe') return;
    a.set(head.x - this.place.sx, 0, head.z - this.place.sz).normalize();
    const side = Math.random() < 0.5 ? 1 : -1;
    const across = b.set(a.z * side, 0, -a.x * side);
    const y = floor + (this.kindOf === 'høyt' ? 1.05 : 0.22);
    // Sveipet stopper ved veggene.
    const end = (sign) => {
      let far = 0.6;
      while (far < 2.5 && !this.bane.wallsBetween(head.x, head.z, head.x + across.x * sign * (far + 0.3), head.z + across.z * sign * (far + 0.3))) far += 0.2;
      return new THREE.Vector3(head.x + across.x * sign * far, y, head.z + across.z * sign * far);
    };
    this.from = end(-1);
    this.to = end(1);
    this.middle = new THREE.Vector3(head.x, y, head.z);
    // Det begynner og slutter lenger framme, så du ser hele buen komme.
    for (const p of [this.from, this.to]) {
      let ahead = 2.6;
      while (ahead > 0 && this.bane.wallsBetween(p.x, p.z, p.x - a.x * (ahead + 0.3), p.z - a.z * (ahead + 0.3))) ahead -= 0.3;
      p.addScaledVector(a, -Math.max(0, ahead));
    }
    // Båndet følger buen.
    const { position } = this.band.geometry.attributes;
    for (let i = 0; i <= STEPS; i++) {
      this.along(i / STEPS, c);
      position.setXYZ(i, c.x, c.y + 0.3, c.z);
      position.setXYZ(i + STEPS + 1, c.x, c.y - 0.3, c.z);
    }
    position.needsUpdate = true;
  }

  // Stedet i sveipet. Midt i buen er det der du sto da det siktet.
  along(t, out) {
    const [f, g, h] = [(1 - t) * (1 - 2 * t), 4 * t * (1 - t), t * (2 * t - 1)];
    return out.set(0, 0, 0).addScaledVector(this.from, f).addScaledVector(this.middle, g).addScaledVector(this.to, h);
  }

  warn(delta, show) {
    const { band, disc, ring } = this;
    for (const mesh of this.kindOf === 'nappe' ? [disc, ring] : [band]) {
      mesh.visible = show > 0.01;
      mesh.material.uniforms.uShow.value = show;
      mesh.material.uniforms.uTime.value += delta;
    }
    disc.position.copy(this.target).setY(this.floor + 0.04);
    disc.scale.setScalar(2.2);
    ring.position.copy(this.target).setY(this.floor + 0.35);
    ring.scale.set(2.2, 0.7, 2.2);
    // Båndet henger i lufta der hånden kommer. Er det høyt, dukker du. Er det lavt, hopper du.
  }

  // Hodet ditt er i hånden. Under et høyt sveip og over et lavt går du fri.
  catches(head) {
    if (Math.hypot(this.hand.x - head.x, this.hand.z - head.z) > GRASP) return false;
    if (this.kindOf === 'nappe') return this.hand.y - head.y < 0.7;
    if (this.kindOf === 'høyt') return head.y > this.hand.y - 0.50;
    return head.y - this.floor < 1.05;
  }

  // Sverdet kan treffe hånden eller underarmen.
  struck(sword) {
    if (!sword) return false;
    if (sword.touches(this, this.hand, HAND)) return true;
    return [8, 7].some((i) => sword.touches(this, a.setFromMatrixPosition(this.joints[i].matrixWorld), HAND * 0.7));
  }

  // Sverdet traff. Etter tre slag gir det seg en stund.
  block() {
    this.blocks++;
    this.voice.once('slag', 1);
    this.voice.once(this.blocks < 3 ? 'hyl2' : 'uhyre', 0.8);
    this.go('vekk');
    if (this.blocks >= 3) {
      this.blocks = 0;
      this.gone = GONE;
    }
    this.bend();
    return 'slått';
  }

  // Hånden henger klar over veggen.
  rest(delta, head, speed = 1.6) {
    const { sx, sz } = this.place;
    const flat = d.set(head.x - sx, 0, head.z - sz).normalize();
    a.set(sx + flat.x * 2.4 - flat.z * 2.2, 4.4 + 0.4 * Math.sin(this.time * 0.9) + (this.place.hangs ? 1 : -1) * DOWN * (1 - smooth(this.there, 0, 1)), sz + flat.z * 2.4 + flat.x * 2.2);
    this.reach(delta, a, speed);
    this.curl = mix(this.curl, 0.25 + 0.2 * Math.sin(this.time * 1.3), Math.min(1, delta * 2));
    this.bend();
  }

  reach(delta, goal, speed) { this.hand.lerp(goal, 1 - Math.exp(-delta * speed)); }

  pose(delta, head, look) {
    const { root, figure, place } = this;
    const lean = this.state === 'sikte' || this.state === 'slag' ? 0.8 : 0;
    this.lean = mix(this.lean ?? 0, lean, Math.min(1, delta * 2));
    const turn = Math.atan2(head.x - place.sx, head.z - place.sz);
    root.visible = this.arm.root.visible = true;
    const gone = DOWN * (1 - smooth(this.there, 0, 1));
    const y = place.hangs ? HANGS - 0.5 * this.lean + gone : STANDS - 0.4 * this.lean - gone;
    root.position.set(place.sx + Math.sin(turn) * this.lean, y, place.sz + Math.cos(turn) * this.lean);
    root.rotation.set(0.12 + 0.12 * this.lean, turn, place.hangs ? Math.PI : 0, 'YXZ');
    this.shape();
    figure.play('Stå', { speed: this.lean > 0.3 ? 2 : 1 });
    figure.uniforms.uTorch.value = 1.6;
    this.arm.uniforms.uTorch.value = 1.2;
    figure.update(delta, head);
    const ahead = (root.position.x - head.x) * look.x + (root.position.z - head.z) * look.z > -3;
    for (const o of figure.meshes) o.visible = ahead;
  }

  // Legger armen i en bue fra skulderen, over veggen og ned til hånden.
  bend() {
    const { root } = this;
    root.updateMatrixWorld(true);
    const from = a.set(-SHOULDER[0], SHOULDER[2], SHOULDER[1]).applyMatrix4(root.matrixWorld);
    // Skulderen på den siden hånden er.
    b.set(SHOULDER[0], SHOULDER[2], SHOULDER[1]).applyMatrix4(root.matrixWorld);
    this.side = mix(this.side ?? 0.5, b.distanceTo(this.hand) < from.distanceTo(this.hand) ? 1 : 0, 0.05);
    from.lerp(b, Math.round(this.side));
    const far = from.distanceTo(this.hand);
    const one_ = b.copy(from).setY(this.place?.hangs ? from.y - far * 0.1 : Math.max(from.y + 1.2, 5.8 * smooth(this.there, 0, 1)) + far * 0.3);
    const two = c.lerpVectors(this.hand, from, 0.22).setY(this.hand.y + 1.3 + far * 0.18);
    const at = (t, out) => {
      const s = 1 - t;
      return out.set(0, 0, 0).addScaledVector(from, s * s * s).addScaledVector(one_, 3 * s * s * t).addScaledVector(two, 3 * s * t * t).addScaledVector(this.hand, t * t * t);
    };
    layArm(this.joints, at);
    for (const claw of this.claws) {
      claw.quaternion.copy(this.straight.get(claw)).multiply(r.setFromAxisAngle(e.set(1, 0, 0), this.curl * (claw.name.endsWith('1') ? 0.9 : 0.5)));
      claw.updateMatrix();
      claw.matrixWorld.multiplyMatrices(claw.parent.matrixWorld, claw.matrix);
    }
    this.arm.spot.copy(this.hand);
  }

  // Etter at bevegelsene er regnet ut, får armen lyset der hånden er.
  light(delta, eye) { if (this.arm.root.visible) this.arm.update(delta, eye); }

  dispose() {
    this.voice.stop();
    this.figure.dispose();
    this.arm.dispose();
    for (const o of [this.band, this.disc, this.ring]) { o.geometry.dispose(); o.material.dispose(); }
    this.group.removeFromParent();
  }
}
