// Hånden som kommer ned gjennom taket i den siste flukten: en lang, våt arm og fem fingre som lukker seg som en griper, så man hele tiden ser vennen som henger i den.
// Formen er laget i verktoy/romhand.py. Leddene regnes ut her, og armen bøyes i shaderen. To kall for hver hånd som synes.
import * as THREE from 'three';
import * as look from './flater.js';
import { LAMPS } from './jaktmaskin.js';

const FILE = new URL('../monstre/romhand.bin', import.meta.url).href;
export const SIZE = 1.12;
const V = (...a) => new THREE.Vector3(...a);
const REST = [28, 52, 72].map(THREE.MathUtils.degToRad);
// Hvor langt ned leddene peker når hånden er åpen, i ro og lukket rundt noen.
const OPEN = [-6, 22, 46].map(THREE.MathUtils.degToRad);
const SHUT = [42, 98, 142].map(THREE.MathUtils.degToRad);
const [m, m2, q, axis] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion(), V()];

const SKIN = /* glsl */`
  vec3 zoneOf(vec3 p) { return zone(p); }
  // Hud som ser våt ut: folder på tvers, årer under, og et rødt skinn der lyset går gjennom de tynne delene.
  vec3 skin(vec3 p, vec3 own, vec3 n, float ao, float nail, float pad, float thin) {
    vec3 v = cameraPosition - p; float far = length(v); v /= far;
    vec2 a = own.xy + own.z * vec2(0.71, 0.62), b = own.zy - own.x * vec2(0.66, 0.74);
    float mottle = texture2D(uNoise, a * 0.8).g, folds = texture2D(uNoise, a * vec2(0.9, 4.2)).r + texture2D(uNoise, b * vec2(0.9, 4.0)).g;
    float pores = texture2D(uNoise, a * 6.0).g + texture2D(uNoise, b * 5.6).b;
    float line = smoothstep(0.0, 0.16 + 2.5 * fwidth(folds), abs(folds - 1.0));
    float near = smoothstep(9.0, 2.5, far) * (1.0 - nail);
    float high = (0.012 * line + 0.006 * pores / (1.0 + 60.0 * fwidth(pores))) * near;
    vec3 px = dFdx(p), py = dFdy(p), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
    vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2) / max(abs(det), 1e-9);
    vec3 soft_ = n; n = normalize(n - 0.55 * slope / (1.0 + 1.6 * length(slope))); soft_ = normalize(mix(soft_, n, 0.3));
    vec3 z = zone(p), key, light = lamps(p, n, z, key);
    float vein = 1.0 - smoothstep(0.0, 0.07, abs(texture2D(uNoise, a * 0.62 + 0.05 * pores).b - 0.5));
    vec3 c = mix(vec3(0.27, 0.22, 0.29), vec3(0.46, 0.25, 0.28), smoothstep(0.35, 0.7, mottle));
    c = mix(c, vec3(0.11, 0.05, 0.13), 0.6 * vein * (1.0 - pad)); c *= 0.55 + 0.45 * mix(1.0, line, near);
    c = mix(c, vec3(0.62, 0.30, 0.30), 0.75 * pad);
    c = mix(c, vec3(0.030, 0.022, 0.026) + 0.10 * smoothstep(0.55, 0.75, folds * 0.5), nail);
    float edge = pow(1.0 - max(dot(soft_, v), 0.0), 3.0) * (1.0 - 0.75 * nail);
    vec3 up = normalize(v + normalize(vec3(0.25, 1.0, 0.2))), sideways = normalize(v + normalize(vec3(-0.7, 0.35, -0.5)));
    float wet = 0.55 + 0.9 * texture2D(uNoise, a * 1.4 + 0.3).r;
    vec3 lit = c * (light * 1.75 + 0.10) * ao;
    lit += key * wet * (0.55 * pow(max(dot(soft_, up), 0.0), 60.0) + 0.28 * pow(max(dot(soft_, sideways), 0.0), 34.0) + 0.16 * edge) * (0.35 + 0.65 * ao) * (1.0 + nail);
    lit += vec3(0.55, 0.06, 0.05) * thin * (0.35 + 0.65 * edge) * (0.3 + dot(light, vec3(0.33))) * ao * (1.0 - nail);
    vec3 haze = z.x * vec3(0.012, 0.075, 0.05) + z.y * vec3(0.028, 0.034, 0.075) + z.z * vec3(0.095, 0.035, 0.014);
    return finish(mix(lit, haze, (1.0 - exp(-far * 0.021)) * 0.8));
  }`;

function material(vertexShader, uniforms, extra) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uClock: { value: 0 }, ...uniforms }, vertexShader,
    fragmentShader: `uniform sampler2D uNoise; uniform float uClock; varying vec3 vN, vP, vOwn; varying vec3 vKind;\n${look.FINISH}\n${LAMPS}\n${SKIN}\nvoid main() { ${extra} gl_FragColor = vec4(skin(vP, vOwn, normalize(vN), vKind.x, vKind.y, vKind.z, 0.6), 1.0);\n#include <colorspace_fragment>\n }`,
  });
}

let file = null;
async function load() {
  const data = await (await fetch(FILE)).arrayBuffer();
  const long = new DataView(data).getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long)));
  let at = 4 + long;
  const take = (Kind, many) => { const list = new Kind(data, at, many); at += list.byteLength; at += -at & 3; return list; };
  const { points, faces } = info;
  const g = new THREE.BufferGeometry();
  const place = take(Int16Array, points * 3);
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(place, (v) => v / 16000), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, points * 4), 4, true));
  g.setAttribute('bone', new THREE.BufferAttribute(take(Uint8Array, points * 4), 4));
  g.setAttribute('kind', new THREE.BufferAttribute(take(Uint8Array, points * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(take(Uint16Array, faces * 3), 1));
  return { g, fingers: info.fingers.map((f) => ({ out: V(...f.out), side: V(-f.out[2], 0, f.out[0]), at: f.at.map((p) => V(...p)) })) };
}

// Armen: et rør der x er veien rundt og y er veien fra taket til håndleddet.
function tube(round = 18, rows = 34) {
  const at = (j) => (j < rows - 6 ? 0.955 * j / (rows - 7) : [0.962, 0.966, 0.98, 0.992, 0.996, 1, 1][j - rows + 6]); // tettere der ringen sitter
  const g = new THREE.BufferGeometry();
  const [p, index] = [[], []];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= round; i++) { p.push(i / round, at(j), 0); if (i < round && j < rows) { const k = j * (round + 1) + i; index.push(k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(index);
  return g;
}

export class RoofHand {
  constructor(parent) {
    this.root = new THREE.Group();
    this.root.visible = false;
    parent.add(this.root);
    this.turn = 0;
    this.lean = V();
    this.arm = new THREE.Mesh(tube(), material(/* glsl */`
      uniform vec3 uCurve[4]; uniform vec3 uSide; uniform float uClock; varying vec3 vN, vP, vOwn, vKind;
      vec3 way(float t) { float s = 1.0 - t; return s*s*s * uCurve[0] + 3.0*s*s*t * uCurve[1] + 3.0*s*t*t * uCurve[2] + t*t*t * uCurve[3]; }
      // Tykk oppe, smal over albuen, og så muskler og sener ned mot håndleddet.
      vec3 skinAt(float a, float t) {
        vec3 d = normalize(way(t + 0.004) - way(t - 0.004)), u = normalize(cross(d, uSide)), w = cross(d, u);
        float elbow = exp(-pow((t - 0.52) * 13.0, 2.0)), fore = exp(-pow((t - 0.68) * 6.5, 2.0));
        float r = mix(0.52, 0.2, smoothstep(0.0, 0.95, t)) + 0.09 * elbow + 0.12 * fore;
        r += (0.035 + 0.02 * fore) * sin(a * 3.0 + 5.0 * t) + 0.018 * sin(a * 7.0 - t * 9.0) * smoothstep(0.5, 0.95, t) + 0.07 * elbow * max(0.0, sin(a));
        r += 0.02 * sin(uClock * 2.6 - t * 14.0) * (1.0 - t);
        r = mix(r, 0.19, smoothstep(0.93, 0.965, t)); r += 0.055 * smoothstep(0.962, 0.966, t) * smoothstep(0.996, 0.992, t) * (0.8 + 0.2 * step(0.5, fract(a * 1.9))); // en jernring rundt håndleddet
        r = r * ${SIZE.toFixed(2)};
        return way(t) + r * (cos(a) * u + sin(a) * w);
      }
      void main() {
        float a = position.x * 6.28318, t = position.y;
        vP = skinAt(a, t);
        vN = normalize(cross(skinAt(a, t + 0.006) - skinAt(a, t - 0.006), skinAt(a + 0.05, t) - vP));
        if (dot(vN, vP - way(t)) < 0.0) vN = -vN;
        vOwn = vec3(cos(a) * 0.35, t * 14.0, sin(a) * 0.35);
        vKind = vec3(0.75 + 0.25 * smoothstep(0.955, 0.93, t), smoothstep(0.96, 0.963, t), 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`, { uCurve: { value: [V(), V(), V(), V()] }, uSide: { value: V(1, 0, 0.13).normalize() } }, ''));
    this.arm.frustumCulled = false;
    this.root.add(this.arm);
    this.bones = Array.from({ length: 16 }, () => new THREE.Matrix4());
    this.fist = material(/* glsl */`
      attribute vec4 bone, kind; uniform mat4 uBone[16]; varying vec3 vN, vP, vOwn, vKind;
      void main() {
        mat4 b = uBone[int(bone.x + 0.5)] * (bone.z / 255.0) + uBone[int(bone.y + 0.5)] * (1.0 - bone.z / 255.0);
        vP = (b * vec4(position, 1.0)).xyz; vN = mat3(b) * normal; vOwn = position; vKind = kind.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`, { uBone: { value: this.bones } }, '');
    this.gone = false;
    this.ready = (file ??= load()).then(({ g, fingers }) => {
      if (this.gone) return;
      this.fingers = fingers;
      this.hand = new THREE.Mesh(g, this.fist);
      this.hand.frustumCulled = false;
      this.root.add(this.hand);
    });
  }

  hide() { this.root.visible = false; }

  // from er der armen kommer ut av taket, og at er midt under håndflaten. curl er -0,5 når hånden er åpen, og 1 når den holder noe.
  show(from, at, curl, time, delta, flat = 0) {
    if (!this.fingers) return;
    this.root.visible = !this.rests;
    if (this.rests) return;
    const { uCurve } = this.arm.material.uniforms;
    this.arm.material.uniforms.uClock.value = this.fist.uniforms.uClock.value = time;
    const wrist = this.wrist ??= V();
    // Hånden henger litt etter når armen flytter seg, så den får tyngde.
    this.was ??= at.clone();
    if (this.was.distanceTo(at) > 4) this.was.copy(at);
    const move = at.clone().sub(this.was).divideScalar(Math.max(delta, 0.004)).clampLength(0, 9);
    this.was.copy(at);
    this.lean.lerp(move.setY(0).multiplyScalar(-0.055), 1 - Math.exp(-6 * delta));
    q.setFromUnitVectors(V(0, 1, 0), V(-this.lean.x + 0.05 * Math.sin(time * 1.3), 1, -this.lean.z + 0.05 * Math.cos(time * 1.1)).normalize());
    this.turn = 0.35 * Math.sin(time * 0.6);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.turn));
    const top = V(0, 0.42, 0).multiplyScalar(SIZE).applyQuaternion(q);
    wrist.copy(at).add(V(0, 0.87 - 0.76 * flat, 0).multiplyScalar(SIZE).applyQuaternion(q)); // origo i hånden
    const [a, b, c, d] = uCurve.value;
    a.copy(from);
    d.copy(wrist).add(top);
    const high = Math.max(0.5, from.y - d.y);
    b.set(from.x + 0.13 * high, from.y - 0.42 * high, from.z + 0.1 * high);
    c.copy(d).add(V(0, 0.36 * high, 0).applyQuaternion(q));
    m.compose(wrist, q, V(SIZE, SIZE, SIZE));
    this.bones[0].copy(m);
    this.fingers.forEach((f, i) => {
      const own = THREE.MathUtils.clamp(curl + 0.09 * Math.sin(time * (2.3 + 0.4 * i) + i * 1.9), -0.6, 1.15); // fingrene lever hver for seg
      const k = own < 0 ? [OPEN, -own * 2] : [SHUT, own];
      let spot = f.at[0].clone();
      f.at.forEach((p, n) => {
        const angle = REST[n] + (k[0][n] - REST[n]) * Math.min(1.1, k[1]);
        m2.makeRotationAxis(axis.copy(f.side), 0).makeRotationAxis(axis, this.sign * (angle - REST[n]));
        const bone = this.bones[1 + 3 * i + n];
        bone.copy(m).multiply(new THREE.Matrix4().makeTranslation(spot)).multiply(m2).multiply(new THREE.Matrix4().makeTranslation(p.clone().negate()));
        if (n < 2) spot = spot.clone().add(f.at[n + 1].clone().sub(p).applyMatrix4(m2));
      });
    });
  }

  // Å dreie fra ut til ned, er denne veien rundt side.
  get sign() { return -1; }

  dispose() {
    this.gone = true;
    this.root.removeFromParent();
    this.arm.geometry.dispose();
    this.arm.material.dispose();
    this.fist.dispose();
  }
}
