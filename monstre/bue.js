// Jaktbuen med sprengpiler. Du holder den i venstre hånd, tar tak i strengen med høyre, drar bakover, sikter og slipper.
// Du har noen få piler. Når den siste er skutt, kaster du buen fra deg og får sverdet og blasteren tilbake.
import * as THREE from 'three';
import { elvenBow } from './alvebue.js';
import { fistAt } from './kropp.js';

export const ARROWS = 4;
const LONGEST = 0.50;    // så langt kan strengen dras, i meter
const NOCK = 0.10;       // så langt bak hånden er strengen i ro
const HIGH = 0.072;      // og så høyt over hånden pila ligger
const NEAR = 0.42;       // så nær strengen må hånden være for å få tak
const LEAST = 0.25;      // trekker du mindre enn dette, går det ikke noe skudd
const FAST = [13, 30];   // farten på pila ved lite og fullt trekk, i meter i sekundet
export const DROP = 3.2;        // hvor fort den faller. Mye mindre enn i virkeligheten, så det er lett å treffe
export const BOW_SOUNDS = ['bue-spenn', 'bue-ladet', 'bue-slipp', 'bue-slipp-2', 'bue-slipp-3', 'pil-sus', 'pil-sus-2', 'pil-treff', 'pil-treff-2', 'pil-treff-3'];
const TONE = [1.15, 1.05, 0.95, 0.85]; // en stor bue er dypere enn en liten
const HELP = 0.1;        // så skjevt kan du sikte og fortsatt treffe, i radianer
const AGAIN = 0.55;      // sekunder før neste pil er lagt på
const SNAP = 0.4;        // et kort klikk på skjermen trekker så mye før pila går
const QUICK = 0.7;       // så lenge må du holde knappen inne på skjermen for fullt trekk
export const BANG = 2.8; // så langt ut sprengningen når

const [a, b, c, way] = Array.from({ length: 4 }, () => new THREE.Vector3());
const [q, turned] = [new THREE.Quaternion(), new THREE.Matrix4()];
const up = new THREE.Vector3(0, 1, 0);
const { clamp, lerp } = THREE.MathUtils;

// Buen med sprengpiler. Den skyter mot minus z, og hånden er i origo.
export const bowMesh = () => elvenBow({ spare: ARROWS - 1, fire: true });

// Ildkulen når en pil sprenger. Den vokser og slukner én gang, så det blir ingen blinking.
function fireball() {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({
    uniforms: { uAge: { value: 1 }, uSeed: { value: 0 } }, transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform float uAge, uSeed; varying vec3 vN, vV, vAt;
      void main() {
        vec3 p = position;
        float lump = sin(p.x * 4.0 + uSeed) * sin(p.y * 5.0 - uSeed) + 0.6 * sin(p.z * 9.0 + uSeed * 2.0 + p.x * 6.0);
        vAt = p; p *= 1.0 + 0.16 * lump; p.y += 0.35 * uAge * uAge;
        vec4 w = modelViewMatrix * vec4(p, 1.0); vN = normalMatrix * position; vV = -w.xyz; gl_Position = projectionMatrix * w;
      }`,
    fragmentShader: `uniform float uAge, uSeed; varying vec3 vN, vV, vAt;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.7))) * 43758.5); }
      float soft(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + 1.0), f.x), f.y), f.z); }
      void main() {
        float e = max(dot(normalize(vN), normalize(vV)), 0.0);
        float n = 0.65 * soft(vAt * 3.2 + uSeed) + 0.35 * soft(vAt * 8.0 - uSeed);
        // Først gløder alt, så blir det svart røyk med ild i sprekkene, og så løser det seg opp.
        float heat = clamp(1.35 - 1.9 * uAge + 0.7 * (n - 0.5) * (1.0 + uAge), 0.0, 1.0);
        vec3 fire = mix(vec3(0.35, 0.03, 0.0), vec3(1.0, 0.36, 0.05), smoothstep(0.15, 0.55, heat));
        fire = mix(fire, vec3(1.0, 0.82, 0.45), smoothstep(0.6, 1.0, heat)) * smoothstep(0.05, 0.3, heat);
        float cover = smoothstep(0.0, 0.45, e) * smoothstep(1.0, 0.45, uAge + 0.5 * (n - 0.5));
        gl_FragColor = vec4((fire + vec3(0.022, 0.019, 0.017) * (0.6 + n)) * cover, cover * 0.92);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.visible = false;
  mesh.renderOrder = 6;
  return mesh;
}

export class Bow {
  // onSound(navn, styrke, tone), som kan svare med kilden, og onBang(sted, pilas vei) tar spillet seg av.
  constructor(scene, { onSound, onBang }) {
    Object.assign(this, { scene, onSound, onBang, owned: false, holding: false });
    this.model = null; // hentes først når noen finner buen
    this.root = new THREE.Group();
    this.root.visible = false;
    this.balls = [fireball(), fireball()];
    scene.add(this.root, ...this.balls);
    this.flying = [];
    this.boom = 0;
    this.speed = new THREE.Vector3();
    this.reset();
  }

  gain() {
    this.reset();
    this.owned = true;
    this.left = ARROWS;
    if (this.model) return;
    this.model = bowMesh();
    this.root.add(this.model.root);
  }

  reset() {
    this.relax?.();
    for (const f of this.flying) f.mesh.removeFromParent();
    this.flying.length = 0;
    for (const m of this.balls) m.visible = false;
    Object.assign(this, { owned: false, holding: false, gripped: false, draw: 0, left: 0, wait: 0, shiver: 0, over: 0, tossed: 0 });
    this.root.visible = false;
  }

  // Hvor er strengen akkurat nå, i rommet?
  nock(out) { return out.set(0, HIGH, NOCK + 0.035 + LONGEST * this.draw).applyMatrix4(this.root.matrixWorld); }

  // hands er hendene i rommet, og pulls er sant mens avtrekkeren på høyre hånd er inne. camera brukes på skjerm.
  // Svarer med pila som ble skutt, ellers null.
  carry(delta, { hands = null, camera = null, pulls = false, big = 1, targets = [] }) {
    if (this.tossed > 0) this.toss(delta);
    if (!this.owned) return null;
    const { root, model } = this;
    this.wait = Math.max(0, this.wait - delta);
    this.shiver = Math.max(0, this.shiver - delta * 3);
    const { L, R } = hands ?? {};
    root.visible = Boolean(L || camera);
    let shot = null;
    if (hands) {
      if (!L) return null; // hånden er ute av syne et øyeblikk
      const lift = L.up ?? up;
      const reach = R ? a.copy(R.position).sub(L.position).length() : 0;
      if (pulls && !this.gripped && !this.was && R && !this.wait && R.position.distanceTo(this.nock(b)) < NEAR * big) { this.gripped = true; this.strain(); }
      this.was = pulls;
      if (this.gripped && R) {
        // Pila peker fra den ene hånden til den andre, akkurat som på en ekte bue.
        way.copy(L.position).addScaledVector(lift, HIGH * big).sub(R.position);
        if (way.lengthSq() > 0.01) way.normalize(); else way.copy(L.direction);
        this.draw = clamp((reach / big - NOCK - 0.10) / LONGEST, 0, 1);
      } else way.copy(L.direction);
      this.way ??= way.clone();
      this.way.lerp(way, Math.min(1, delta * (this.gripped ? 22 : 30))).normalize();
      way.copy(this.way);
      // Buen står i neven med lemmene langs tommelen.
      const tall = c.copy(lift).addScaledVector(way, -lift.dot(way)).normalize();
      L.thumb = tall.clone();
      L.fingers = way.clone();
      L.hold = 0.95;
      const before = this.at?.copy(root.position) ?? (this.at = root.position.clone());
      root.quaternion.setFromRotationMatrix(turned.makeBasis(b.crossVectors(tall, a.copy(way).negate()).normalize(), tall, a));
      fistAt('L', L, L.fingers, L.thumb, big, root.position);
      if (delta) this.speed.lerp(a.copy(root.position).sub(before).divideScalar(delta).clampLength(0, 6), 0.3);
      root.scale.setScalar(big);
      root.updateMatrixWorld(true);
      if (this.gripped && R) {
        // Hånden din følger strengen.
        this.nock(R.position).addScaledVector(way, -0.05 * big);
        R.direction = way.clone();
        R.hold = 0.9;
        if (!pulls) shot = this.loose(targets);
      }
    } else {
      // Et kort klikk er også et skudd: buen trekkes litt av seg selv før den slipper.
      if (this.holding) this.asked = true;
      const pulls = this.holding || this.asked;
      if (pulls && !this.wait && !this.straining) this.strain();
      this.draw = pulls && !this.wait ? Math.min(1, this.draw + delta / QUICK) : pulls ? 0 : this.draw;
      if (this.draw >= SNAP) this.asked = false;
      camera.getWorldQuaternion(q);
      way.set(0, 0, -1).applyQuaternion(q);
      root.position.set(0.17 - 0.08 * this.draw, -0.20 + 0.04 * this.draw, -0.70 - 0.16 * this.draw).applyMatrix4(camera.matrixWorld);
      root.quaternion.copy(q);
      root.rotateZ(-0.32);
      root.updateMatrixWorld(true);
      this.way = way.clone();
      this.speed.copy(way).multiplyScalar(1.5);
      if (!this.holding && !this.asked && this.draw > 0) { this.eyes = camera.getWorldPosition(new THREE.Vector3()); shot = this.loose(targets); }
    }
    if (this.draw < 0.8) this.ripe = false;
    if (this.draw >= 0.97 && !this.ripe) { this.ripe = true; this.onSound('bue-ladet', 0.6, this.tone); }
    model.pose(this.draw, this.left > 0 && !this.wait, this.left, this.shiver * 0.02 * Math.sin(this.shiver * 60));
    if (this.left === 0 && !this.wait) {
      // Tom. Du hiver den fra deg.
      this.owned = false;
      this.tossed = 1.8;
      this.speed.addScaledVector(this.way, 2.2).add(a.set(0, 1.6, 0));
      this.onSound('kast', 0.7, 0.8);
      return { empty: true };
    }
    return shot;
  }

  get tone() { return TONE[this.model?.level ?? 2]; }

  // Treet knaker mens du trekker. Lyden stanser når strengen slippes.
  strain() {
    const mine = this.straining = {};
    Promise.resolve(this.onSound('bue-spenn', 0.7, this.tone)).then((sound) => { if (this.straining === mine) mine.stop = () => sound?.stop?.(); else sound?.stop?.(); });
  }

  relax() { this.straining?.stop?.(); this.straining = null; }

  // Slipper strengen.
  loose(targets) {
    const { draw } = this;
    this.relax();
    this.gripped = this.holding = false;
    this.draw = 0;
    if (draw < LEAST || !this.left || !this.model?.arrow) return null;
    this.shiver = 1;
    this.left--;
    this.wait = this.left ? AGAIN : 0.8;
    const mesh = this.model.arrow();
    const at = new THREE.Vector3(0, HIGH, -0.05).applyMatrix4(this.root.matrixWorld);
    const speed = lerp(...FAST, draw);
    const course = this.way.clone();
    // På skjermen går pila dit krysset i midten ligger.
    if (this.eyes) { course.multiplyScalar(18).add(this.eyes).sub(at).normalize(); this.eyes = null; }
    // Sikter du nesten rett, hjelper buen det siste stykket.
    let best = HELP;
    let goal = null;
    for (const { position, radius, lead } of targets) {
      const to = a.copy(lead ?? position).sub(at);
      const far = to.length();
      if (far > 40) continue;
      const off = Math.max(0, to.angleTo(course) - Math.atan(0.6 * radius / far));
      if (off < best) { best = off; goal = (lead ?? position).clone(); }
    }
    if (goal) course.copy(goal).sub(at).normalize();
    const lift = goal ? 0.5 * DROP * (goal.distanceTo(at) / speed) : 0.5; // litt opp, så den ikke faller for kort
    const flight = { mesh, at, speed: course.multiplyScalar(speed), left: 4 };
    flight.speed.y += lift;
    mesh.scale.setScalar(this.root.scale.x);
    this.scene.add(mesh);
    this.flying.push(flight);
    this.aim(flight);
    this.onSound('bue-slipp', 0.65 + 0.35 * draw, this.tone);
    this.onSound('pil-sus', 0.2 + 0.35 * draw, 0.95 + 0.15 * draw);
    return flight;
  }

  aim({ mesh, at, speed }) {
    mesh.quaternion.setFromUnitVectors(a.set(0, 0, -1), b.copy(speed).normalize());
    mesh.position.copy(at).addScaledVector(b, -0.6);
  }

  // hits(fra, til) svarer med stedet pila traff noe, ellers null.
  fly(delta, hits) {
    for (const f of [...this.flying]) {
      const from = f.at.clone();
      f.speed.y -= DROP * delta;
      f.at.addScaledVector(f.speed, delta);
      f.left -= delta;
      const hit = hits(from, f.at);
      if (!hit && f.left > 0) { this.aim(f); continue; }
      f.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(f), 1);
      if (hit) this.bang(hit, f.speed.clone().normalize());
    }
    for (const m of this.balls) {
      if (!m.visible) continue;
      const { uAge } = m.material.uniforms;
      uAge.value += delta * 1.25;
      m.scale.setScalar(BANG * 0.62 * (0.25 + 0.75 * (1 - (1 - Math.min(1, uAge.value * 1.6)) ** 3)));
      m.visible = uAge.value < 1.2;
    }
  }

  bang(at, course) {
    const ball = this.balls[this.boom++ % this.balls.length];
    ball.position.copy(at);
    ball.material.uniforms.uAge.value = 0;
    ball.material.uniforms.uSeed.value = Math.random() * 20;
    ball.scale.setScalar(0.3);
    ball.visible = true;
    this.onBang(at, course);
  }

  // Buen flyr en bue i lufta, ruller rundt og blir borte.
  toss(delta) {
    this.tossed -= delta;
    const { root } = this;
    this.speed.y -= 9.8 * delta;
    root.position.addScaledVector(this.speed, delta);
    root.rotateX(-5 * delta);
    root.rotateZ(2.5 * delta);
    root.visible = this.tossed > 0 && !this.owned;
  }
}
