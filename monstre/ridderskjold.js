// Skjoldet spilleren finner: et høyt ridderskjold med apeansikt, glorie og vinger, spent fast utenpå venstre underarm med to reimer.
// Holder du det mellom deg og den som slår, tar det imot. Tar du imot for mye på rad, blir du slått ut av balanse selv.
// Løfter du armen foran deg i brillene, låser det seg i vakt: det retter seg opp på armen, vender utover og tar alt som kommer forfra til du senker armen.
// Det skal alltid sitte på armen. Det snur seg rolig, også når armen peker rett opp eller ned, eller når du vrir hånden.
// Slår du med det, mister fienden pusten et øyeblikk. I brillene slår du med armen. På skjermen holder du X inne og klikker.
// Det første er lite og av tre. Med neste del får det beslag av jern, så blir det av stål, og til slutt av stål og gull med hellig lys.
// Lyset er kraften i det. Hvert slag tømmer det litt, og er det tomt, mister du balansen. Får det være i fred, lader det seg opp igjen.
// Formene lages i verktoy/lag_ridderskjold.py. Der er x langs armen, y opp og z ut fra den, og armen ligger ARM bak skjoldet.
import * as THREE from 'three';
import * as look from '../verden/flater.js';
import { loadFigure } from './figur.js';

const FILES = { tre: './figurer/ridderskjold-tre.glb', stål: './figurer/ridderskjold.glb' };
const SIZES = [0.62, 0.78, 0.9, 1]; // hvor stort det er for hver del. De to første er av tre
const ARM = 0.066;       // fra midten av armen og ut til skjoldet, i meter
const HOLDS = 1;         // så mange slag på rad tar det, og ett til for hver del du har funnet. Så mister du balansen
export const HOLY = 4;   // så mange deler til det er ferdig og lyser. Etter det blir det bare sterkere
const EACH = 3.2;        // sekunder uten slag før det tåler ett til
const TIRED = 4.5;       // så lenge er armen nede når det ble for mye
const SHOWN = 2.6;       // så lenge vises det fram foran deg når du får det, før det setter seg på armen
const FACES = 0.42;      // så rett mot den som slår må det vende
const COVER = 0.42;      // så langt fra linja mellom øynene dine og den kan midten være
const CATCH = 0.33;      // og så nær midten tar det kuler
const GUARD = { high: 0.52, low: 0.68, near: 0.75, wait: 0.1, wide: 0.05, catch: 0.62, ahead: 0.5, down: 0.42, off: 0.1, turns: 5 }; // vakten: hvor høyt armen må for å låse og slippe, hvor skjoldet helst vil stå, hvor langt fra armen det får gå, og hvor fort det snur seg i radianer i sekundet
const TWIST = 0.25;      // så mye av vridningen i håndleddet følger det med på
const EASY = 7;          // så fort kan det snu seg rundt armen, i radianer i sekundet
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
    uniform sampler2D uMap, uWay, uKind, uNoise; uniform vec3 uSix[6]; uniform float uOn, uFlash, uLevel, uWood, uHoly;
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
        rough = kind.g;
        if (uWood > 0.5) {
          // Av tre: beslagene er lær og utskåret tre til du har funnet den andre delen.
          float fit = smoothstep(0.45, 0.6, kind.r), hide = step(kind.r, 0.675);
          metal = fit * step(1.5, uLevel);
          float grey = dot(c, vec3(0.3, 0.6, 0.1));
          c = mix(c, mix(vec3(0.62, 0.36, 0.18), vec3(0.30, 0.15, 0.075), hide) * (0.12 + 0.95 * grey), fit - metal);
          rough = mix(rough, 0.6, fit - metal);
        } else {
        metal = step(0.25, kind.r);
        // Delene du ikke har ennå, er av jern: først blir kanten gull, så ansiktet og slyngene, og til slutt glorien og vingene.
        float iron = kind.r > 0.85 ? step(uLevel, 3.5) : kind.r > 0.675 ? step(uLevel, 2.5) : kind.r > 0.53 ? step(uLevel, 1.5) : 0.0;
        c = mix(c, (0.035 + 0.42 * dot(c, vec3(0.3, 0.6, 0.1))) * vec3(0.92, 0.95, 1.05), iron);
        c *= 1.0 - 0.1 * max(0.0, 4.0 - uLevel) * metal * (1.0 - iron);
        rough = min(1.0, rough + 0.14 * iron);
        float glow = kind.b * kind.b;
        lit = c * glow * (2.6 * uOn * min(1.0, 0.03 + 0.11 * (uLevel - 1.0) * (uLevel - 1.0)) + 5.0 * uFlash);
        c *= 1.0 - min(1.0, glow * 8.0);
        // Det hellige lyset: gullet gløder svakt, og et drag av lys går over det.
        float sweep = exp(-pow((fract(vAt.y * 0.8 + vAt.x * 0.35 - uTime * 0.16) - 0.5) * 9.0, 2.0));
        lit += c * metal * (1.0 - iron) * vec3(1.0, 0.86, 0.55) * uHoly * (0.35 + 1.5 * sweep);
        }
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

// Skinnet rundt det ferdige skjoldet: en myk krans og stråler, og ingenting midt på, så det aldri dekker for det du ser etter.
const aura = (uniforms) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7).translate(0, 0, -0.03), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    // Dybden skyves 16 cm bort fra øyet, så lyset alltid ligger bak skjoldet, både forfra og bakfra.
    vertexShader: /* glsl */`
      varying vec2 vAt;
      void main() {
        vAt = position.xy;
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vec4 away = projectionMatrix * vec4(at.xyz * (1.0 + 0.16 / max(length(at.xyz), 0.05)), 1.0);
        gl_Position = projectionMatrix * at;
        gl_Position.z = away.z / away.w * gl_Position.w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uHoly, uTime, uFlash; varying vec2 vAt;
      void main() {
        vec2 p = vAt / vec2(0.215, 0.375);
        float d = pow(pow(abs(p.x), 3.0) + pow(abs(p.y), 3.0), 1.0 / 3.0), a = atan(vAt.x, vAt.y - 0.105);
        float rays = 0.5 + 0.28 * sin(a * 16.0 + uTime * 0.25) + 0.22 * sin(a * 9.0 - uTime * 0.4);
        float ring = smoothstep(0.8, 0.98, d) * exp(-max(d - 1.0, 0.0) * 6.5);
        float edge = smoothstep(1.0, 0.7, max(abs(vAt.x) / 0.75, abs(vAt.y) / 0.85));
        float o = ring * mix(0.5, 1.0, rays) * edge * uHoly * (0.42 + 0.05 * sin(uTime * 1.7) + 0.5 * uFlash);
        gl_FragColor = vec4(vec3(1.0, 0.80, 0.42) * o, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 4;
  return mesh;
};

const kindOf = (level) => (level < 3 ? 'tre' : 'stål');
export const sizeOf = (level) => SIZES[Math.min(level, SIZES.length) - 1] ?? SIZES[0];

// Bare selve skjoldet, i den størrelsen det har på armen. level er hvor mange deler det har.
export function kiteMesh(level = 1, uniforms = kiteUniforms(level)) {
  const root = new THREE.Group();
  root.scale.setScalar(sizeOf(level));
  loadFigure(FILES[kindOf(level)]).then((file) => {
    const from = file.scene.getObjectByName('Ridderskjold');
    const old = from.userData.original ??= from.material;
    for (const t of [old.map, old.normalMap, old.roughnessMap]) { t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; }
    root.add(new THREE.Mesh(from.geometry, material({ ...uniforms, uMap: { value: old.map }, uWay: { value: old.normalMap }, uKind: { value: old.roughnessMap }, uWood: { value: Number(kindOf(level) === 'tre') } })));
    if (level >= HOLY) root.add(aura(uniforms));
  }).catch(console.error);
  return root;
}

const kiteUniforms = (level = 1) => ({ ...look.shared, uSix: { value: SIX.map(() => new THREE.Vector3(0.3, 0.27, 0.23)) }, uOn: { value: 1 }, uFlash: { value: 0 }, uLevel: { value: Math.min(HOLY, level) }, uHoly: { value: Number(level >= HOLY) } });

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

  // Figuren hentes først når skjoldet er ditt, og byttes når det får en ny del.
  dress() {
    const look_ = Math.min(HOLY, this.level);
    if (this.look === look_) return;
    this.look = look_;
    for (const o of [...this.group.children]) { o.removeFromParent(); o.traverse((m) => m.material?.dispose()); }
    this.group.add(kiteMesh(look_, this.uniforms));
  }

  // Er det lite, må du treffe bedre med det.
  get cover() { return 0.45 + 0.55 * sizeOf(this.level); }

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
    this.idle = this.tired = this.raised = this.age = this.thrust = this.wait = this.lifted = this.lock = 0;
    this.locked = false;     // står det i vakt foran deg?
    this.owned = false;
    this.still();
  }

  still() { this.grain = {}; this.last = null; this.pace = this.sweep = 0; this.bashing = false; }

  // hand er venstre hånd i brillene. På skjermen er den tom, og up_ er om knappen holdes inne. head er øynene dine.
  update(delta, hand, camera, up_, big = 1, { six = null, head = null, forward = null, free = true, yaw = 0 } = {}) {
    const { group, uniforms } = this;
    this.step = delta;
    // Snur du deg med stikka, skal skjoldet snu seg like mye med en gang.
    this.swung = yaw - (this.yaw ?? yaw);
    this.yaw = yaw;
    for (const o of [...Object.values(this.grain), this.ahead]) o?.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.swung);
    this.idle += delta;
    this.wait = Math.max(0, this.wait - delta);
    this.thrust = Math.max(0, this.thrust - delta);
    this.tired = Math.max(0, this.tired - delta);
    // Så lenge armen er slått ned, lader det ikke.
    if (this.tired > 0) this.idle = 0;
    else if (this.left < 1) this.left = 1;
    if (this.idle > EACH && this.left < this.holds) { this.left++; this.idle = 0; this.filled = this.left === this.holds && this.level >= HOLY; }
    uniforms.uLevel.value = Math.min(HOLY, this.level);
    const holy = this.level >= HOLY && !this.tired ? Math.max(0, this.left - 1 + Math.min(1, this.idle / EACH)) / this.holds : 0;
    uniforms.uHoly.value += (Math.min(1, holy) - uniforms.uHoly.value) * (1 - Math.exp(-(this.tired ? 9 : 4) * delta));
    uniforms.uFlash.value *= Math.exp(-7 * delta);
    uniforms.uOn.value += ((this.tired > 0 ? 0 : 0.4 + 0.6 * Math.min(1, this.left / this.holds)) - uniforms.uOn.value) * Math.min(1, 5 * delta);
    group.visible = this.owned && Boolean(hand || !this.worn);
    if (!group.visible) { this.age = this.lifted = this.lock = 0; this.locked = false; this.still(); return; }
    this.dress();
    if (six) uniforms.uSix.value = six; // det samme lyset som kroppen din får
    this.age += delta;
    const kick = uniforms.uFlash.value * 0.06;
    if (hand) {
      // Fram til kroppen har bøyd armen, står det langs hånden. strap() setter det på selve underarmen.
      this.raised = 1;
      this.lay(a.copy(hand.position).addScaledVector(hand.direction, -0.13), hand.direction, this.over(hand), kick, 'hånd');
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
    if (hand && head && forward) { this.lift(delta, hand, head, forward, big, free); this.guard(big); }
  }

  // Vrir du håndleddet, følger skjoldet bare litt med, så det ikke vipper rundt på armen.
  over(hand) { return hand.up ? new THREE.Vector3(0, 1, 0).lerp(hand.up, TWIST) : THREE.Object3D.DEFAULT_UP; }

  // Er armen løftet foran deg, og ikke strakt fram for å sikte?
  lift(delta, hand, head, forward, big, free) {
    const away = a.copy(hand.position).sub(head);
    const on = this.locked;
    this.ahead ??= new THREE.Vector3();
    if (!on && this.lock < 0.05) this.ahead.copy(forward).setY(0).normalize();
    // Når det er låst, er det armen og ikke blikket som styrer, så du kan se deg rundt bak det.
    const to = on ? this.ahead : forward;
    const aims = hand.direction.x * to.x + hand.direction.z * to.z;
    const front = away.x * to.x + away.z * to.z;
    const up_ = free && !this.tired && this.age > SHOWN && away.y > -(on ? GUARD.low : GUARD.high) * big && Math.hypot(away.x, away.z) < GUARD.near * big * (on ? 1.25 : 1)
      && front > (on ? -0.05 : 0.05) && aims < (on ? 0.8 : 0.6) && hand.direction.y > -0.4;
    this.lifted = up_ ? this.lifted + delta : 0;
    this.locked = up_ && (on || this.lifted > GUARD.wait);
    if (this.locked && !on) { this.clicked = true; this.uniforms.uFlash.value = Math.max(this.uniforms.uFlash.value, 0.5); }
    this.lock += ((this.locked ? 1 : 0) - this.lock) * (1 - Math.exp(-(this.locked ? 7 : 6) * delta));
    (this.eyes ??= new THREE.Vector3()).copy(head);
    (this.gaze ??= new THREE.Vector3()).copy(forward).setY(0).normalize();
    // Det vender utover fra deg, der armen er.
    if (this.lock > 0.05) {
      b.set(away.x, 0, away.z).addScaledVector(this.ahead, 0.35 * big).normalize();
      const off = Math.atan2(b.x, b.z) - Math.atan2(this.ahead.x, this.ahead.z);
      this.ahead.applyAxisAngle(THREE.Object3D.DEFAULT_UP, THREE.MathUtils.clamp(Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, 6 * delta), -GUARD.turns * delta, GUARD.turns * delta));
    }
  }

  // Retter det opp på armen, vendt utover. Det flytter seg litt mot stedet det dekker best, men blir alltid sittende på armen.
  guard(big) {
    const k = this.lock;
    if (k < 0.01 || !this.eyes) return;
    const { group, ahead } = this;
    side.crossVectors(up.set(0, 1, 0), ahead).normalize();
    a.copy(this.eyes).addScaledVector(ahead, (GUARD.ahead - 0.8 * this.uniforms.uFlash.value * 0.06) * big).addScaledVector(side, 0.05 * big).setY(this.eyes.y - (GUARD.down + 0.06 * (sizeOf(this.level) - 1)) * big);
    group.position.addScaledVector(a.sub(group.position).clampLength(0, GUARD.off * big), k);
    group.quaternion.slerp(turn.setFromRotationMatrix(basis.makeBasis(side, up, ahead)), k);
    this.settle();
  }

  // Legger det utenpå armen: middle er midt i den, along er veien mot hånden og over er opp fra håndbaken.
  lay(middle, along, over, kick = 0, who = 'arm') {
    const { group, step } = this;
    out.crossVectors(over, along);
    // Peker armen nesten rett opp eller ned, er det ikke gitt hva som er utsiden. Da blir det stående som det sto.
    const sure = Math.min(1, out.lengthSq());
    const was = this.grain[who];
    if (was) {
      was.addScaledVector(along, -was.dot(along));
      if (was.lengthSq() > 0.01) {
        was.normalize();
        const off = Math.atan2(up.crossVectors(was, out).dot(along), was.dot(out));
        out.copy(was).applyAxisAngle(along, THREE.MathUtils.clamp(off * (1 - Math.exp(-14 * sure * sure * step)), -EASY * step, EASY * step));
      }
    }
    if (out.lengthSq() < 1e-6) out.set(1, 0, 0).addScaledVector(along, -along.x);
    out.normalize();
    (this.grain[who] ??= new THREE.Vector3()).copy(out);
    up.crossVectors(along, out).normalize();
    side.crossVectors(up, out);
    group.position.copy(middle).addScaledVector(out, (this.level < 3 ? 0.0878 * sizeOf(this.level) : ARM * sizeOf(this.level)) * group.scale.x - kick * group.scale.x).addScaledVector(up, -0.05 * sizeOf(this.level) * group.scale.x);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, out));
  }

  // Kroppen har bøyd armen. arm er der underarmen er nå, fra albuen til håndleddet.
  strap(arm, hand, camera, big = 1) {
    if (!arm || !hand || !this.group.visible) return;
    const along = b.copy(arm.to).sub(arm.from).normalize();
    this.lay(c.lerpVectors(arm.from, arm.to, 0.52).clone(), along.clone(), this.over(hand), this.uniforms.uFlash.value * 0.06, 'arm');
    if (this.age < SHOWN) this.show(camera, big);
    this.settle();
    this.guard(big);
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
    if (this.locked) return Math.max(this.ahead.x * b.x + this.ahead.z * b.z, this.gaze.x * b.x + this.gaze.z * b.z) > GUARD.wide; // i vakt tar det alt som kommer forfra
    if (this.facing.x * b.x + this.facing.z * b.z < FACES) return false;
    c.copy(this.middle).sub(head);
    const ahead = c.x * b.x + c.z * b.z;
    return ahead > 0.08 && Math.hypot(c.x - b.x * ahead, c.z - b.z * ahead) < COVER * this.cover && c.y > -0.62 && c.y < 0.35;
  }

  // Treffer kulen skjoldet på veien fra a til b?
  stops(was, at, passes, size) { return this.ready && passes(was, at, this.middle) < (this.locked ? GUARD.catch : CATCH * this.cover) + size; }

  // Tok støyten. Tunge slag teller for to. Svarer ja når det ble for mye, og du mister balansen.
  spend(much = 1) {
    this.uniforms.uFlash.value = 1;
    this.idle = 0;
    this.left -= much;
    if (this.left > 0) return false;
    this.left = 0; // tomt. Det må lades fra bunnen av igjen
    this.tired = TIRED;
    return true;
  }
}
