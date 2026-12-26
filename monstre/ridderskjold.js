// Skjoldet spilleren finner: et høyt ridderskjold med apeansikt, glorie og vinger, spent fast utenpå venstre underarm med to reimer.
// Holder du det mellom deg og den som slår, tar det imot. Tar du imot for mye på rad, blir du slått ut av balanse selv.
// Slår du med det, mister fienden pusten et øyeblikk. I brillene slår du med armen. På skjermen holder du X inne og klikker.
// Det første er av jern og tåler lite. For hver del du finner, blir mer av det gull, og det tåler ett slag til.
// Formen lages i verktoy/lag_ridderskjold.py. Der er x langs armen, y opp og z ut fra den, og armen ligger ARM bak skjoldet.
import * as THREE from 'three';
import * as look from '../verden/flater.js';
import { loadFigure } from './figur.js';

const FILE = './figurer/ridderskjold.glb';
const ARM = 0.066;       // fra midten av armen og ut til skjoldet, i meter
const HOLDS = 1;         // så mange slag på rad tar det, og ett til for hver del du har funnet. Så mister du balansen
const FULL = 4;          // så mange deler til det er ferdig pyntet. Etter det blir det bare sterkere
const EACH = 3.2;        // sekunder uten slag før det tåler ett til
const TIRED = 4.5;       // så lenge er armen nede når det ble for mye
const SHOWN = 2.6;       // så lenge vises det fram foran deg når du får det, før det setter seg på armen
const FACES = 0.6;       // så rett mot den som slår må det vende
const COVER = 0.42;      // så langt fra linja mellom øynene dine og den kan midten være
const CATCH = 0.33;      // og så nær midten tar det kuler
const BASH = 2.1;        // så fort må skjoldet gå for å slå noen, i meter i sekundet
const FAR = 0.16;        // og så langt i samme retning
const AGAIN = 0.7;       // sekunder mellom hvert slag med det
const THRUST = 0.32;     // så lenge varer slaget på skjermen
export const REACH = 0.42; // så langt fra midten når slaget, i tillegg til hvor tykk fienden er

const [a, b, c, side, up, out] = Array.from({ length: 6 }, () => new THREE.Vector3());
const basis = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

const material = (uniforms) => new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `varying vec3 vN, vWorld; varying vec2 vAt; varying mat3 vTurn;
    void main() { vAt = uv; vTurn = mat3(modelMatrix); vN = vTurn * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uMap, uWay, uKind, uNoise; uniform vec3 uSix[6]; uniform float uOn, uFlash, uLevel;
    varying vec3 vN, vWorld; varying vec2 vAt; varying mat3 vTurn;
    ${look.FINISH}
    ${look.AROUND}
    void main() {
      vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld), c, lit = vec3(0.0);
      float metal, rough;
      if (vAt.x < 1.5) {
        // Forsiden: retningen ligger ferdig i bildet, sett fra skjoldet selv.
        n = normalize(vTurn * (texture2D(uWay, vAt).xyz * 2.0 - 1.0));
        c = pow(texture2D(uMap, vAt).rgb, vec3(2.2));
        vec3 kind = texture2D(uKind, vAt).rgb;
        metal = step(0.25, kind.r); rough = kind.g;
        // Delene du ikke har ennå, er av jern: først blir kanten gull, så ansiktet og slyngene, og til slutt glorien og vingene.
        float iron = kind.r > 0.85 ? step(uLevel, 3.5) : kind.r > 0.675 ? step(uLevel, 2.5) : kind.r > 0.53 ? step(uLevel, 1.5) : 0.0;
        c = mix(c, (0.035 + 0.42 * dot(c, vec3(0.3, 0.6, 0.1))) * vec3(0.92, 0.95, 1.05), iron);
        c *= 1.0 - 0.1 * max(0.0, 4.0 - uLevel) * metal * (1.0 - iron);
        rough = min(1.0, rough + 0.14 * iron);
        float glow = kind.b * kind.b;
        lit = c * glow * (2.6 * uOn * min(1.0, 0.03 + 0.11 * (uLevel - 1.0) * (uLevel - 1.0)) + 5.0 * uFlash);
        c *= 1.0 - min(1.0, glow * 8.0);
      } else if (vAt.x < 3.5) {
        vec2 p = vAt * vec2(9.0, 6.0);
        float grain = texture2D(uNoise, p).r * 0.6 + texture2D(uNoise, p * 3.1).g * 0.4;
        c = mix(vec3(0.030, 0.013, 0.006), vec3(0.135, 0.060, 0.026), grain);
        metal = 0.0; rough = 0.62;
      } else { c = vec3(0.55, 0.33, 0.12); metal = 1.0; rough = 0.3; }
      vec3 q = n * n;
      vec3 light = q.x * (n.x > 0.0 ? uSix[0] : uSix[1]) + q.y * (n.y > 0.0 ? uSix[2] : uSix[3]) + q.z * (n.z > 0.0 ? uSix[4] : uSix[5]);
      vec3 r = reflect(-view, n);
      vec3 rq = r * r;
      vec3 room = rq.x * (r.x > 0.0 ? uSix[0] : uSix[1]) + rq.y * (r.y > 0.0 ? uSix[2] : uSix[3]) + rq.z * (r.z > 0.0 ? uSix[4] : uSix[5]);
      // Metallet drar mot varmt og hvitt, så gull er gull også i blått lys.
      light = mix(light, dot(light, vec3(0.35, 0.5, 0.15)) * vec3(1.12, 1.0, 0.86), 0.65);
      room = mix(room, dot(room, vec3(0.35, 0.5, 0.15)) * vec3(1.12, 1.0, 0.86), 0.65);
      float edge = pow(1.0 - max(dot(n, view), 0.0), 4.0);
      vec3 tint = mix(vec3(0.035 + 0.30 * edge * (1.0 - rough)), c + (1.0 - c) * edge * 0.6, metal);
      vec3 o = c * light * mix(1.15, 0.85, metal);
      o += tint * (around(r, rough) * 1.7 + room * 1.3);
      o += tint * light * pow(max(dot(r, normalize(vec3(0.25, 1.0, 0.2))), 0.0), mix(60.0, 8.0, rough)) * 2.2;
      o *= mix(0.45, 1.0, uOn);
      gl_FragColor = vec4(finish(o + lit), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Bare selve skjoldet, til å ligge på bakken før du tar det. level er hvor mange deler det har.
export function kiteMesh(level = 1, uniforms = kiteUniforms(level)) {
  const root = new THREE.Group();
  loadFigure(FILE).then((file) => {
    const from = file.scene.getObjectByName('Ridderskjold');
    const old = from.userData.original ??= from.material;
    for (const t of [old.map, old.normalMap, old.roughnessMap]) { t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; }
    Object.assign(uniforms, { uMap: { value: old.map }, uWay: { value: old.normalMap }, uKind: { value: old.roughnessMap } });
    root.add(new THREE.Mesh(from.geometry, material(uniforms)));
  }).catch(console.error);
  return root;
}

const kiteUniforms = (level = 1) => ({ ...look.shared, uSix: { value: SIX.map(() => new THREE.Vector3(0.3, 0.27, 0.23)) }, uOn: { value: 1 }, uFlash: { value: 0 }, uLevel: { value: level } });

export class Kite {
  constructor(scene) {
    this.uniforms = kiteUniforms();
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.middle = new THREE.Vector3();
    this.facing = new THREE.Vector3(0, 0, 1);
    this.way = new THREE.Vector3();
    this.level = 0; // så mange deler du har funnet. Uten noen har du ikke skjoldet
    this.reset();
  }

  // Figuren hentes først når skjoldet er ditt.
  dress() { if (!this.group.children.length) this.group.add(kiteMesh(this.level, this.uniforms)); }

  get earned() { return this.level > 0; }

  get holds() { return HOLDS + this.level; }

  // Du fant en del til. Den vises fram foran deg.
  grow() {
    this.level++;
    this.age = 0;
    this.left = this.holds;
    this.tired = 0;
    this.uniforms.uFlash.value = 1;
  }

  reset() {
    this.left = this.holds;
    this.idle = this.tired = this.raised = this.age = this.thrust = this.wait = 0;
    this.owned = false;
    this.still();
  }

  still() { this.last = null; this.pace = this.sweep = 0; this.bashing = false; }

  // hand er venstre hånd i brillene. På skjermen er den tom, og up_ er om knappen holdes inne. head er øynene dine.
  update(delta, hand, camera, up_, big = 1, { six = null, head = null } = {}) {
    const { group, uniforms } = this;
    this.idle += delta;
    this.wait = Math.max(0, this.wait - delta);
    this.thrust = Math.max(0, this.thrust - delta);
    this.tired = Math.max(0, this.tired - delta);
    if (this.idle > EACH && this.left < this.holds) { this.left++; this.idle = 0; }
    uniforms.uLevel.value = Math.min(FULL, this.level);
    uniforms.uFlash.value *= Math.exp(-7 * delta);
    uniforms.uOn.value += ((this.tired > 0 ? 0 : 0.4 + 0.6 * Math.min(1, this.left / this.holds)) - uniforms.uOn.value) * Math.min(1, 5 * delta);
    group.visible = this.owned && Boolean(hand || !this.worn);
    if (!group.visible) { this.age = 0; this.still(); return; }
    this.dress();
    if (six) uniforms.uSix.value = six; // det samme lyset som kroppen din får
    this.age += delta;
    const kick = uniforms.uFlash.value * 0.06;
    if (hand) {
      // Fram til kroppen har bøyd armen, står det langs hånden. strap() setter det på selve underarmen.
      this.raised = 1;
      this.lay(a.copy(hand.position).addScaledVector(hand.direction, -0.13), hand.direction, hand.up ?? THREE.Object3D.DEFAULT_UP, kick);
    } else {
      this.raised += ((up_ || this.thrust ? 1 : 0) - this.raised) * (1 - Math.exp(-14 * delta));
      const r = this.raised;
      const push = Math.sin(Math.PI * this.thrust / THRUST) * 0.34;
      group.position.set(-0.66 + 0.52 * r + 0.10 * push, -0.62 + 0.46 * r, -0.66 + 0.08 * r + kick - push).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(group.quaternion);
      group.quaternion.multiply(turn.setFromAxisAngle(a.set(0, 1, 0), Math.PI + 0.75 * (1 - r) + 0.15)).multiply(turn.setFromAxisAngle(a.set(0, 0, 1), 0.35 * (1 - r)));
    }
    group.scale.setScalar(hand ? big : big * (1 - 0.28 * this.raised)); // på skjermen skal du se forbi det
    if (this.age < SHOWN) this.show(camera, big);
    this.settle();
    if (hand && head) this.measure(delta, a.copy(this.middle).sub(head));
  }

  // Legger det utenpå armen: middle er midt i den, along er veien mot hånden og over er opp fra håndbaken.
  lay(middle, along, over, kick = 0) {
    const { group } = this;
    out.crossVectors(over, along).normalize();
    up.crossVectors(along, out).normalize();
    side.crossVectors(up, out);
    group.position.copy(middle).addScaledVector(out, (ARM - kick) * group.scale.x).addScaledVector(up, -0.05 * group.scale.x);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, out));
  }

  // Kroppen har bøyd armen. arm er der underarmen er nå, fra albuen til håndleddet.
  strap(arm, hand, camera, big = 1) {
    if (!arm || !hand || !this.group.visible) return;
    const along = b.copy(arm.to).sub(arm.from).normalize();
    this.lay(c.lerpVectors(arm.from, arm.to, 0.52).clone(), along.clone(), hand.up ?? THREE.Object3D.DEFAULT_UP, this.uniforms.uFlash.value * 0.06);
    if (this.age < SHOWN) this.show(camera, big);
    this.settle();
  }

  settle() {
    const { group } = this;
    group.updateMatrixWorld(true);
    this.middle.set(0, 0.03, 0.02).applyMatrix4(group.matrixWorld);
    this.facing.set(0, 0, 1).applyQuaternion(group.quaternion);
  }

  // Måler om du slår med det. at er midten sett fra hodet, så det ikke slår bare fordi du går.
  measure(delta, at) {
    if (!this.last || delta <= 0) { this.last = at.clone(); return; }
    b.copy(at).sub(this.last).divideScalar(delta);
    this.last.copy(at);
    if (b.length() > 20) return; // brillene mistet kontrolleren et øyeblikk
    this.pace += (b.length() - this.pace) * 0.6;
    this.way.lerp(b, 0.4);
    if (b.dot(this.way) < 0 || this.pace < 0.6) { this.sweep = 0; this.way.copy(b); } else this.sweep += b.length() * delta;
    this.bashing = this.pace > BASH && this.sweep > FAR && this.age > SHOWN && !this.tired;
  }

  // Klikket på skjermen, når skjoldet er oppe. Svarer ja når det blir et slag.
  push() {
    if (this.worn || !this.ready || this.thrust > 0) return false;
    this.thrust = THRUST;
    return true;
  }

  // Slår skjoldet akkurat nå, og er det klart for et nytt treff?
  get hits() { return this.owned && this.group.visible && this.wait <= 0 && (this.worn ? this.bashing : this.thrust > 0 && this.thrust < THRUST * 0.75); }

  hit() { this.wait = AGAIN; this.uniforms.uFlash.value = 0.7; }

  // Snur seg rolig foran deg så du ser det, og flyr så til armen.
  show(camera, big) {
    const { group, age } = this;
    if (!camera) return;
    const go = THREE.MathUtils.smoothstep(age, SHOWN - 0.8, SHOWN);
    a.set(-0.16, -0.10, -0.85 * big).applyMatrix4(camera.matrixWorld);
    camera.getWorldQuaternion(turn).multiply(new THREE.Quaternion().setFromAxisAngle(b.set(0, 1, 0), 0.55 * Math.sin(age * 1.6)));
    group.position.lerpVectors(a, group.position.clone(), go);
    group.quaternion.copy(turn.slerp(group.quaternion, go));
  }

  get ready() { return this.owned && this.group.visible && this.tired <= 0 && this.raised > 0.6; }

  // Er skjoldet mellom deg og dette stedet?
  meets(from, head) {
    if (!this.ready) return false;
    b.set(from.x - head.x, 0, from.z - head.z).normalize();
    if (this.facing.x * b.x + this.facing.z * b.z < FACES) return false;
    c.copy(this.middle).sub(head);
    const ahead = c.x * b.x + c.z * b.z;
    return ahead > 0.08 && Math.hypot(c.x - b.x * ahead, c.z - b.z * ahead) < COVER && c.y > -0.62 && c.y < 0.35;
  }

  // Treffer kulen skjoldet på veien fra a til b?
  stops(was, at, passes, size) { return this.ready && passes(was, at, this.middle) < CATCH + size; }

  // Tok støyten. Tunge slag teller for to. Svarer ja når det ble for mye, og du mister balansen.
  spend(much = 1) {
    this.uniforms.uFlash.value = 1;
    this.idle = 0;
    this.left -= much;
    if (this.left > 0) return false;
    this.left = this.holds;
    this.tired = TIRED;
    return true;
  }
}
