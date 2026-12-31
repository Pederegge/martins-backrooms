// Moderskipet som jager dere hjem: seks kanoner på dekket, tolv skjold rundt en glasskuppel, og et av de store romvesenene inni.
// Her er alt man ser. Hvordan det kjemper, står i forfolgere.js. Formene er laget i verktoy/fluktskip.py, der skipet er 82 meter bredt.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { Figure } from '../monstre/figur.js';
import { gape } from '../monstre/gap.js';
import { layArm } from '../monstre/kjemper.js';
import { loadWindowAttack } from '../monstre/vindu.js';
import { shared } from './flater.js';
import { GLOWING, shader } from './kosmos.js';
import { baked, loadBaked } from './metall.js';
import { FIRE } from './romsmell.js';

export const DRAWN = 0.75;                   // så stort er det i rommet, mot formene sine
export const GUNS = [-78, -47, -17, 17, 47, 78].map((d) => (d * Math.PI) / 180); // retningene kanonene står i. Null er rett mot dere
const [DECK, RING] = [3.9, 33.5];            // hvor høyt de står, og hvor langt fra midten
const MUZZLE = [0, 3, 11];                   // munningene, målt fra foten av kanonen
const LEAVES = 12;                           // skjold
const [LEAF_UP, LEAF_OUT, OPENS, FRONT] = [10.6, 17.6, 1.35, 2.05]; // hengslene deres, og så langt de går ut, i radianer. De foran legger seg helt ned, så dere ser inn
const DOME = { y: 10.2, r: 16.4, high: 22 }; // glasset
export const HEART = [0, 21, 9];             // midt på det dere skal skyte på
const ALIEN = { at: [0, 9.6, -1.5], size: 11 };
const HAND = 1.75;                           // hvor tykke armene er, i meter
const JOINTS = 10;
const CRACKS = 7;
const FIRES = 10;                            // høyst så mange flammer på dekket
const SPRITES = FIRES + 16;
const [BLAZE, AIM, MARK, ORB] = [0, 1, 2, 3];        // slagene av ting som alltid er vendt mot dere

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const [v, w, size] = [V(), V(), V()];
const [place, lean] = [new THREE.Matrix4(), new THREE.Matrix4()];
const turn = new THREE.Quaternion();

// Skulder, albue, håndledd og hånd når den hviler på pulten, og når den slår mot glasset. Den høyre er den samme speilet.
const REST = [V(-7, 12, -2.5), V(-11.5, 16, 1), V(-9.5, 13.5, 8), V(-5, 13.2, 11.8)];
const HIGH = [V(-7, 12, -2.5), V(-12, 22, -1), V(-10, 28, 3), V(-7, 27, 7)];
const SMASH = [V(-7, 12, -2.5), V(-11, 18, 2), V(-9, 24, 9), V(-5.5, 24, 12.2)];

// Sola lyser på skroget, og dere lyser litt selv, så det aldri er helt svart. Dekket får varmt lys fra det som brenner.
const LIGHTS = /* glsl */`
  uniform sampler2D uNoise;
  uniform vec3 uSun; uniform float uHurt, uBurn, uInside;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 c = base * vec3(0.34, 0.4, 0.52) * (0.8 + 0.35 * n.y);
    c += spill(uSun * 90.0, vec3(2.9, 2.6, 2.2), 0.0, n, v, base, f0, rough);
    float edge = 1.0 - max(dot(n, v), 0.0);
    c += vec3(0.16, 0.24, 0.42) * edge * edge * edge * (1.0 - 0.5 * rough); // kaldt lys langs kantene, så det skiller seg fra det svarte
    return c + (base * 1.3 + vec3(0.04, 0.025, 0.012)) * uHurt;
  }`;
const EMBER = /* glsl */`
  float char_ = texture2D(uNoise, vO.xz * 0.02 + vO.y * 0.04).r * 0.55 + texture2D(uNoise, vO.xz * 0.11 - vO.y * 0.09).r * 0.45;
  float hot_ = smoothstep(0.66 - 0.1 * uBurn, 0.86 - 0.08 * uBurn, char_ + 0.16 * smoothstep(34.0, 8.0, length(vO.xz))) * uBurn;
  c = mix(c, c * 0.3, uBurn) + (vec3(1.0, 0.16, 0.015) + vec3(0.6, 0.45, 0.12) * hot_ * hot_) * hot_ * (1.2 + 0.3 * sin(uTime * 7.0 + char_ * 30.0));`;
const RED = `${EMBER}
  c = c * (1.0 - 0.9 * data.r) + (1.0 - uBurn) * data.r * vec3(1.0, 0.1, 0.035) * (1.25 + 0.4 * sin(uTime * 3.0 + vO.x * 0.1));`;
const GREEN = `${EMBER}
  c = c * (1.0 - 0.9 * data.r) + (1.0 - uBurn) * data.r * mix(vec3(0.08, 1.0, 0.45), vec3(1.0, 0.3, 0.04), uInside) * 1.2;`;
// Kanonene: vGun er hvor klar den er til å skyte, glimtet når den er truffet, og om den er i stykker.
const GUN = `c = c * (1.0 - 0.9 * data.r) + data.r * vec3(1.0, 0.1, 0.035) * (1.2 + 5.0 * vGun.x) * (1.0 - vGun.z) + (paint * 1.6 + vec3(0.1, 0.06, 0.03)) * vGun.y;
  c = mix(c, c * 0.35 + vec3(1.0, 0.2, 0.02) * smoothstep(0.6, 0.85, texture2D(uNoise, vO.xz * 0.09 + vO.y * 0.07).r * 0.5 + texture2D(uNoise, vO.xz * 0.47 - vO.y * 0.39).r * 0.5) * (1.0 + 0.4 * sin(uTime * 5.0 + vO.x)), vGun.z);`;

export const loadMothership = (renderer) => Promise.all([loadBaked('moderskip', renderer), loadWindowAttack()]);

// Én form av kanonen hel og i stykker. whole er 1 på det som hører til den hele.
function cannons(parts, material) {
  const [a, b] = [parts.kanon.geometry, parts['kanon-vrak'].geometry].map((g) => (g.index ? g.toNonIndexed() : g));
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['uv', 2]]) {
    const all = new Float32Array(a.attributes[name].array.length + b.attributes[name].array.length);
    all.set(a.attributes[name].array);
    all.set(b.attributes[name].array, a.attributes[name].array.length);
    g.setAttribute(name, new THREE.BufferAttribute(all, n));
  }
  g.setAttribute('whole', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1, 0, a.attributes.position.count), 1));
  g.setAttribute('gun', new THREE.InstancedBufferAttribute(new Float32Array(GUNS.length * 3), 3).setUsage(THREE.DynamicDrawUsage));
  material.vertexShader = material.vertexShader
    .replace('void main() {', 'attribute float whole; attribute vec3 gun; varying vec3 vGun;\nvoid main() {\n vGun = gun; vec3 own = abs(whole + gun.z - 1.0) < 0.5 ? position : vec3(0.0);')
    .replaceAll('vec4(position, 1.0)', 'vec4(own, 1.0)');
  material.fragmentShader = `varying vec3 vGun;\n${material.fragmentShader}`;
  return new THREE.InstancedMesh(g, material, GUNS.length);
}

// Glasset rundt romvesenet: bare gjenskinn og sprekker, så man ser rett inn.
function glass(uniforms) {
  const line = Array.from({ length: 10 }, (_, i) => { const t = (i / 9) * 1.27; return new THREE.Vector2(DOME.r * Math.cos(t), DOME.y + DOME.high * Math.sin(t)); });
  const m = new THREE.Mesh(new THREE.LatheGeometry(line, 40), new THREE.ShaderMaterial({
    uniforms: { ...shared, ...uniforms, uCracks: { value: Array.from({ length: CRACKS }, () => new THREE.Vector4()) } }, ...GLOWING,
    vertexShader: `varying vec3 vOn, vN, vV; void main() { vOn = (position - vec3(0.0, ${DOME.y.toFixed(1)}, 0.0)) / vec3(${DOME.r.toFixed(1)}, ${DOME.high.toFixed(1)}, ${DOME.r.toFixed(1)}); vec4 p = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vV = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */`
      uniform vec4 uCracks[${CRACKS}]; uniform vec3 uSun; uniform float uHurt, uInside, uTime; varying vec3 vOn, vN, vV;
      float rand(float n) { return fract(sin(n * 91.7) * 43758.5); }
      void main() {
        vec3 n = normalize(vN), v = normalize(vV), r = reflect(-v, n), at = normalize(vOn);
        float edge = 1.0 - max(dot(n, v), 0.0);
        vec3 c = mix(vec3(0.1, 0.5, 0.34), vec3(0.6, 0.24, 0.08), uInside) * edge * edge * 0.75;
        c += vec3(0.75, 0.9, 1.0) * (smoothstep(0.42, 0.46, r.y) * smoothstep(0.62, 0.55, r.y) * 0.13 + pow(max(dot(r, normalize(uSun)), 0.0), 90.0) * 1.4);
        float line = 0.0;
        for (int i = 0; i < ${CRACKS}; i++) {
          vec4 k = uCracks[i];
          if (k.w <= 0.0) continue;
          // Flatt ut fra der skuddet traff.
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.001), k.xyz)), up = cross(k.xyz, side);
          vec2 p = vec2(dot(at, side), dot(at, up)) + 4.0 * step(dot(at, k.xyz), 0.0);
          float far = length(p), seed = float(i) * 13.0, a = (atan(p.y, p.x) / 6.2831853 + 0.5) * 11.0;
          float bent = a + 0.6 * abs(fract(far * 6.0 + rand(floor(a) + seed)) - 0.5), cell = mod(floor(bent), 11.0);
          float reach = k.w * (0.4 + 0.6 * rand(cell + seed)), wide = 0.004 + 0.6 * fwidth(far);
          line += smoothstep(wide, 0.0, abs(fract(bent) - 0.5) / 11.0 * 6.28 * far) * smoothstep(reach, reach * 0.6, far);
          float ring = far / k.w * 3.5 + 0.6 * rand(cell + seed);
          line += smoothstep(wide * 1.2, 0.0, abs(fract(ring) - 0.5) * k.w / 3.5) * step(0.5, rand(floor(ring) * 7.0 + cell + seed)) * smoothstep(k.w * 0.8, k.w * 0.3, far) * 0.7;
          line += smoothstep(0.05, 0.0, far) * 0.7;
        }
        c += vec3(0.8, 1.0, 0.94) * min(1.0, line) * 0.8 + vec3(1.0, 0.85, 0.6) * uHurt * (0.02 + 0.24 * edge);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = -4;
  return m;
}

// Ild på dekket, lyset i munningen før et skudd, og klørne rundt det dere skal skyte på. Alt i ett tegnekall.
// Fargen på hver av dem: r er alder eller styrke, g gjør dem ulike, og b er slaget.
function sprites() {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...shared }, ...GLOWING,
    // Trukket litt mot dere, så de ikke forsvinner inn i det de sitter på.
    vertexShader: 'varying vec2 vAt; varying vec3 vKind; void main() { vAt = position.xy; vKind = instanceColor; vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); p.xy += position.xy * length(instanceMatrix[0].xyz); p.xyz *= abs(instanceColor.b - 2.0) < 0.5 ? 0.6 : instanceColor.b > 2.5 ? 1.0 : 0.88; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec2 vAt; varying vec3 vKind; ${FIRE}
      void main() {
        vec3 c; float r = length(vAt);
        if (vKind.b < 0.5) c = blaze(vAt, vKind.r, vKind.g) * 0.9;
        else if (vKind.b < 1.5) c = (vec3(1.0, 0.12, 0.04) * pow(max(1.0 - r, 0.0), 2.0) * 1.7 + vec3(1.0, 0.8, 0.6) * exp(-r * r * 40.0)) * vKind.r;
        else if (vKind.b > 2.5) { // en kule av grønn plasma. vKind.r er hvor mye den lyser
          float a = atan(vAt.y, vAt.x), wild = texture2D(uNoise, vAt * 0.35 + vec2(uTime * 0.21, vKind.g)).r;
          float ball = smoothstep(0.62, 0.3, r + 0.22 * (wild - 0.5));
          c = vec3(0.12, 1.0, 0.36) * (ball * (0.45 + 1.1 * wild) + 0.7 * pow(max(1.0 - r, 0.0), 2.0) + 0.5 * exp(-abs(r - 0.6 - 0.05 * sin(a * 5.0 + uTime * 6.0)) * 26.0)) + vec3(0.8, 1.0, 0.75) * exp(-r * r * 26.0);
          c *= vKind.r;
        } else {
          vec2 q = abs(vAt);
          float far = max(q.x, q.y), near = min(q.x, q.y);
          float line = smoothstep(0.76, 0.79, far) * smoothstep(0.88, 0.85, far) * smoothstep(0.36, 0.4, near);
          c = mix(vec3(1.0, 0.55, 0.1), vec3(0.3, 1.0, 0.5), vKind.g) * line * vKind.r;
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }), SPRITES);
  for (let i = 0; i < SPRITES; i++) m.setColorAt(i, new THREE.Color(0, 0, 0));
  m.frustumCulled = false;
  m.renderOrder = -3;
  return m;
}

export class Mothership {
  // Svarer med null når den som spør, har gitt opp i mellomtiden.
  constructor(game, flight, sun, [{ parts, maps }, [face, arm]]) {
    Object.assign(this, { game, flight, sun, open: 0, how: 0, anger: 0, hits: 0, time: 0, orbs: [], blows: [{ side: -1, clock: 0.4, k: 0 }, { side: 1, clock: 0, k: 0 }], fires: [], list: [] });
    this.uniforms = { uSun: sun, uHurt: { value: 0 }, uBurn: { value: 0 }, uInside: { value: 0 } };
    const metal = (glow) => baked(maps, this.uniforms, LIGHTS, { glow });
    const root = this.root = new THREE.Group();
    root.scale.setScalar(DRAWN);
    root.visible = false;
    this.hull = new THREE.InstancedMesh(parts.del.geometry, metal(RED), 8);
    for (let i = 0; i < 8; i++) this.hull.setMatrixAt(i, place.makeRotationY((i * Math.PI) / 4));
    this.guns = cannons(parts, metal(GUN));
    GUNS.forEach((a, i) => this.guns.setMatrixAt(i, place.makeRotationY(a * 0.35).setPosition(RING * Math.sin(a), DECK, RING * Math.cos(a))));
    this.shields = new THREE.InstancedMesh(parts.skjold.geometry, metal(RED), LEAVES);
    this.frame = new THREE.Mesh(parts.kuppel.geometry, metal(GREEN));
    this.glass = glass(this.uniforms);
    // Et rødt skjær bak skipet, så det synes mot det svarte.
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({}, `void main() { float r = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(vec3(0.34, 0.04, 0.03) * pow(max(1.0 - r, 0.0), 2.0) * (0.7 + 0.15 * sin(uTime * 4.0)), 1.0);
      #include <colorspace_fragment>
      }`, GLOWING));
    this.halo.scale.set(170, 120, 1);
    this.halo.renderOrder = -7;
    root.add(this.hull, this.guns, this.shields, this.frame, this.glass, this.halo);
    for (const m of root.children) m.frustumCulled = false;
    this.sprites = sprites(); // disse står i rommet og ikke på skipet
    this.sprites.count = 0;
    flight.field.add(root, this.sprites);
    this.build(face, arm);
    this.fold();
  }

  // Romvesenet på plassen sin. Pulten lyser det opp nedenfra, og det er et lilla lys bak.
  build(face, arm) {
    const light = { at: (x, y, z, nx, ny, nz) => {
      const front = Math.max(0, 0.35 + 0.6 * nz - 0.35 * ny), back = Math.max(0, -nz), hot = this.uniforms.uInside.value;
      return [mix(1.2, 3.4, hot) * front + 1.4 * back + 0.5 * Math.max(0, ny), mix(3.0, 2.0, hot) * front + 0.7 * back + 0.6 * Math.max(0, ny), mix(1.9, 1.0, hot) * front + 2.4 * back + 0.7 * Math.max(0, ny), 0, 0, 0, 0, 0, 0, 0];
    } };
    this.cabin = new THREE.Group();
    this.cabin.visible = false;
    this.root.add(this.cabin);
    this.face = new Figure(face, light, { own: true, wet: 1, form: formOf('romvesen') });
    this.face.root.position.set(...ALIEN.at);
    this.face.root.scale.setScalar(ALIEN.size);
    this.face.play('Stå', { speed: 0.6 });
    this.cabin.add(this.face.root);
    for (const b of this.blows) {
      const figure = b.figure = new Figure(arm, light, { own: true, wet: 1, form: formOf('romvesen') });
      b.joints = Array.from({ length: JOINTS }, (_, i) => figure.bones[`Ledd${i}`]);
      for (const j of b.joints) j.matrixAutoUpdate = j.matrixWorldAutoUpdate = false;
      this.cabin.add(figure.root);
    }
  }

  // Et sted på skipet, i rommet dere flyr i.
  spot(at, out = V()) { return out.set(...at).multiplyScalar(DRAWN).applyQuaternion(this.root.quaternion).add(this.root.position); }

  gun(i, up = 2.6, out = V()) { const a = GUNS[i]; return this.spot([RING * Math.sin(a), DECK + up, RING * Math.cos(a)], out); }

  muzzle(i, out = V()) { const [x, y, z] = MUZZLE, a = GUNS[i], b = a * 0.35; return this.spot([RING * Math.sin(a) + z * Math.sin(b) + x, DECK + y, RING * Math.cos(a) + z * Math.cos(b)], out); }

  // Skjoldene rundt kuppelen. how er hvor åpne de er, fra 0 til 1. De går opp ett etter ett.
  fold() {
    for (let i = 0; i < LEAVES; i++) {
      const own = smooth(this.how * 1.35 - 0.35 * (((i * 5) % LEAVES) / LEAVES), 0, 1);
      place.makeRotationY((i * Math.PI * 2) / LEAVES).multiply(lean.makeTranslation(0, LEAF_UP, LEAF_OUT)).multiply(lean.makeRotationX(mix(FRONT, OPENS, smooth(Math.min(i, LEAVES - i), 1, 3)) * own));
      this.shields.setMatrixAt(i, place);
    }
    this.shields.instanceMatrix.needsUpdate = true;
  }

  // Et skudd traff glasset. at er stedet i rommet, og much hvor mye som er ødelagt, fra 0 til 1.
  crack(at, much) {
    const p = v.copy(at).sub(this.root.position).applyQuaternion(turn.copy(this.root.quaternion).invert()).divideScalar(DRAWN);
    p.set(p.x / DOME.r + 0.5 * (Math.random() - 0.5), (p.y - DOME.y) / DOME.high + 0.35 * (Math.random() - 0.5), Math.abs(p.z / DOME.r) + 0.4);
    p.y = THREE.MathUtils.clamp(p.y, 0.15, 0.8);
    p.normalize();
    this.glass.material.uniforms.uCracks.value[this.hits++ % CRACKS].set(p.x, p.y, p.z, 0.25 + 0.55 * much + 0.15 * Math.random());
  }

  // Noe begynner å brenne på dekket. at er målt på skipet.
  ignite(at, big = 7) { if (this.fires.length >= FIRES) this.fires.shift(); this.fires.push({ at, big, age: Math.random(), seed: Math.random(), pace: 0.55 + 0.3 * Math.random() }); }

  // Kommandosenteret er borte: romvesenet, glasset og skjoldene foran.
  gut() {
    this.cabin.visible = this.glass.visible = false;
    this.gutted = true;
    this.ignite([0, 15, 4], 19);
    this.ignite([-7, 13, 6], 12);
    this.ignite([7, 14, 5], 13);
  }

  // Bare skroget er igjen, og det slites i stykker.
  strip() { for (const m of [this.guns, this.shields, this.frame, this.glass, this.halo, this.cabin, this.sprites]) m.visible = false; }

  // guns er { aim, hurt, dead } for hver kanon, og marks er { at, big, lit } for det dere kan skyte på. anger er hvor sint romvesenet er.
  update(delta, { guns, open, anger, marks, burn }) {
    const { uniforms, root } = this;
    this.time += delta;
    this.anger += (anger - this.anger) * Math.min(1, delta * 2);
    uniforms.uHurt.value *= Math.exp(-6 * delta);
    uniforms.uBurn.value = burn;
    uniforms.uInside.value += ((anger > 0.6 ? 1 : 0) - uniforms.uInside.value) * Math.min(1, delta * 1.5);
    if (Math.abs(open - this.how) > 0.002) { this.how += THREE.MathUtils.clamp(open - this.how, -0.5 * delta, 0.5 * delta); this.fold(); }
    const { gun } = this.guns.geometry.attributes;
    guns.forEach((g, i) => gun.setXYZ(i, g.aim, g.hurt, g.dead ? 1 : 0));
    gun.needsUpdate = true;
    root.updateWorldMatrix(true, true);
    this.halo.quaternion.copy(root.getWorldQuaternion(turn)).invert();
    this.halo.position.set(0, 4, -60).applyQuaternion(this.halo.quaternion); // godt bak skipet
    this.cabin.visible = this.how > 0.04 && !this.gutted;
    this.halo.visible = burn < 0.5;
    if (this.cabin.visible) this.live(delta);
    this.draw(delta, guns, marks);
  }

  // Romvesenet ser på dere, gaper og slår mot glasset når skjoldene er borte.
  live(delta) {
    const { face, anger } = this;
    const { root } = face;
    let press = 0;
    for (const b of this.blows) {
      b.clock += delta * (0.5 + anger);
      const raging = anger > 0.6;
      const t = b.clock % 1.5;
      const high = raging ? smooth(t, 0, 0.7) * (1 - smooth(t, 0.8, 0.92)) : 0;
      const on = raging ? smooth(t, 0.8, 0.92) * (1 - smooth(t, 1.2, 1.5)) : 0;
      if (on > 0.9 && !b.hit) { b.hit = true; this.onSmash?.(b.side); }
      if (on < 0.1) b.hit = false;
      press = Math.max(press, on);
      const sway = 0.5 * Math.sin(this.time * 0.9 + b.side);
      const points = REST.map((p, i) => v.copy(p).lerp(HIGH[i], high).lerp(SMASH[i], on).add(w.set(0, i ? sway * (1 - on) : 0, 0)).clone());
      for (const p of points) p.x *= -b.side;
      layArm(b.joints, (k, out) => {
        const s = 1 - k;
        out.set(0, 0, 0).addScaledVector(points[0], s * s * s).addScaledVector(points[1], 3 * s * s * k).addScaledVector(points[2], 3 * s * k * k).addScaledVector(points[3], k * k * k);
        return this.root.localToWorld(out);
      }, HAND);
      for (const j of b.joints) for (const c of j.children) if (!c.name.startsWith('Ledd')) c.updateMatrixWorld(true);
      b.figure.spot = root.position;
      b.figure.update(0, root.position);
      b.figure.uniforms.uHazeMix.value = 0;
    }
    root.rotation.set(0.12 * press, 0.22 * Math.sin(this.time * 0.5) * (1 - anger), 0.05 * Math.sin(this.time * 0.8));
    root.position.set(0, ALIEN.at[1] + 0.8 * anger, ALIEN.at[2] + 2.2 * press + 1.5 * anger);
    face.play('Stå', { speed: 0.6 + 0.9 * anger });
    face.update(delta, root.position);
    gape(face, Math.min(1, 0.15 + 0.5 * anger + 0.5 * press));
    face.uniforms.uHazeMix.value = 0;
    face.uniforms.uRim.value = 1;
  }

  draw(delta, guns, marks) {
    const { sprites } = this;
    let n = 0;
    const put = (at, big, r, g, b) => { if (n >= SPRITES) return; sprites.setMatrixAt(n, place.compose(at, turn.identity(), size.setScalar(big))); sprites.instanceColor.setXYZ(n++, r, g, b); };
    for (const f of this.fires) {
      f.age += delta * f.pace;
      if (f.age >= 1) { f.age %= 1; f.seed = Math.random(); }
      put(this.spot(f.at, v).add(w.set(0, 2.5 * f.age, 0)), f.big * DRAWN * (0.55 + 0.6 * f.age), f.age, f.seed, BLAZE);
    }
    guns.forEach((g, i) => { if (g.aim > 0.01 && !g.dead) put(this.muzzle(i, v), (2.5 + 8 * g.aim) * DRAWN, g.aim, 0, AIM); });
    for (const o of this.orbs) put(o.at, o.big * (1 + 0.08 * Math.sin(this.time * 7 + 9 * o.seed)), 1 + 1.5 * o.hurt, o.seed, ORB);
    for (const m of marks) put(m.at, m.big * (1 + 0.05 * Math.sin(this.time * 5)), 0.55 + 0.35 * m.lit, m.lit, MARK);
    sprites.count = n;
    sprites.visible = n > 0;
    sprites.instanceMatrix.needsUpdate = sprites.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.face.dispose();
    for (const { figure } of this.blows) figure.dispose();
    this.root.removeFromParent();
    this.sprites.removeFromParent();
    for (const m of [this.guns, this.glass, this.halo, this.sprites]) m.geometry.dispose();
    for (const m of [this.hull, this.guns, this.shields, this.frame, this.glass, this.halo, this.sprites]) { m.material.dispose(); m.dispose?.(); }
  }
}
