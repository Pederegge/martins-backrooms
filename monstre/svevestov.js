// Det som faller, drypper og ryker av monstrene: sand av de døde, glør av steinen, vann av krabben, syre, damp, eksos, gnister og fluer.
// Alt for alle monstrene tegnes i ett kall, og ingenting når det ikke er noe i lufta.
import * as THREE from 'three';
import { dots } from '../verden/prikker.js';
import { shared } from '../verden/flater.js';

const MANY = 220;
const REACH = 17;  // lenger unna enn dette lages ingenting, i meter
const DARK = 0.02; // så mye lys er det alltid på støvet

// rate er hvor mange i sekundet når det står stille, og busy når det jager eller slår. from er hvor på kroppen, way er farten, spread er hvor mye den varierer.
// fall er tyngden, life sekunder, size meter, grow hvor mye større den blir. lit: farge i lyset der den er. glow: lyser selv.
const KINDS = {
  sand: { rate: 5, busy: 16, from: 'body', way: [0, -0.1, 0], spread: 0.12, fall: -3.2, life: 0.9, size: [0.010, 0.026], grow: 0.3, lit: [0.34, 0.26, 0.17], solid: 0.8 },
  glor: { rate: 12, busy: 24, from: 'body', way: [0, 0.55, 0], spread: 0.28, fall: 0.25, life: 2.0, size: [0.010, 0.026], grow: -0.5, glow: [1.0, 0.33, 0.05], wavers: 1 },
  drypp: { rate: 5, busy: 11, from: 'low', way: [0, -0.15, 0], spread: 0.05, fall: -6.5, life: 0.65, size: [0.010, 0.018], grow: 0, lit: [0.42, 0.50, 0.52], solid: 0.7, long: 1 },
  syre: { rate: 3, busy: 7, from: 'mouth', way: [0, -0.1, 0], spread: 0.05, fall: -5.0, life: 0.6, size: [0.010, 0.019], grow: 0, glow: [0.20, 0.27, 0.02], solid: 0.5, long: 1 },
  pust: { rate: 0, breath: [2.6, 5], from: 'mouth', way: [0, 0.08, 0], ahead: 0.3, spread: 0.06, fall: 0.12, life: 1.2, size: [0.05, 0.09], grow: 2.2, lit: [0.17, 0.17, 0.17], solid: 0.06, soft: 1 },
  damp: { rate: 0, breath: [1.9, 7], from: 'mouth', way: [0, -0.10, 0], ahead: 0.45, spread: 0.12, fall: 0.35, life: 1.0, size: [0.05, 0.10], grow: 2.4, lit: [0.20, 0.20, 0.20], solid: 0.10, soft: 1 },
  eksos: { rate: 2.5, busy: 7, from: 'hands', way: [0, 0.40, 0], spread: 0.14, fall: 0.15, life: 1.5, size: [0.06, 0.12], grow: 3.0, lit: [0.07, 0.065, 0.06], solid: 0.26, soft: 1 },
  gnist: { rate: 0, busy: 14, from: 'saw', way: [0, 0.7, 0], spread: 1.5, fall: -5.5, life: 0.45, size: [0.008, 0.018], grow: -0.5, glow: [1.0, 0.55, 0.16] },
  fluer: { rate: 1.4, busy: 1.4, from: 'body', way: [0, 0.05, 0], spread: 0.10, fall: 0, life: 4.0, size: [0.010, 0.014], grow: 0, lit: [0.006, 0.006, 0.006], solid: 0.95, orbits: 1 },
};
const at = new THREE.Vector3();
const some = (a, b) => a + (b - a) * Math.random();
const either = () => Math.random() - 0.5;

class Air {
  constructor() {
    const g = new THREE.BufferGeometry();
    const make = (name) => { const a = new THREE.BufferAttribute(new Float32Array(MANY * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MANY * 3), 3));
    [this.spot, this.way, this.tint, this.make] = ['spot', 'way', 'tint', 'make'].map(make);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uNoise: shared.uNoise, uNow: { value: 0 }, uHigh: { value: 900 } }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // det som lyser legges til, og det andre dekker
      vertexShader: /* glsl */`attribute vec4 spot, way, tint, make; uniform float uNow, uHigh; varying vec4 vTint; varying vec2 vKind;
        void main() {
          float t = uNow - spot.w, age = t / max(way.w, 0.01);
          float how = floor(make.w), turn = fract(make.w) * 6.2831;
          vec3 p = spot.xyz + way.xyz * t; p.y += 0.5 * make.y * t * t;
          if (how > 0.5 && how < 1.5) p += vec3(sin(t * 3.1 + turn), 0.0, cos(t * 2.7 + turn)) * 0.06 * t;
          if (how > 3.5) p += vec3(sin(t * 5.3 + turn), 0.45 * sin(t * 7.9 + turn * 2.0), cos(t * 4.7 + turn)) * 0.24 + 0.02 * vec3(sin(t * 31.0), cos(t * 37.0), sin(t * 29.0));
          vec4 c = viewMatrix * vec4(p, 1.0); float far = length(c.xyz);
          float seen = spot.w > 0.0 && age < 1.0 ? smoothstep(0.0, how > 2.5 && how < 3.5 ? 0.25 : 0.06, age) * smoothstep(1.0, 0.55, age) * smoothstep(0.35, how > 2.5 && how < 3.5 ? 1.6 : 0.8, far) * smoothstep(${REACH.toFixed(1)}, 12.0, far) : 0.0;
          vTint = vec4(tint.rgb, tint.a) * seen; vKind = vec2(how, turn);
          gl_Position = seen > 0.0 ? projectionMatrix * c : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = clamp(make.x * max(0.1, 1.0 + make.z * age) * uHigh * projectionMatrix[1][1] * 0.5 / max(far, 0.3), 1.5, 150.0);
        }`,
      fragmentShader: /* glsl */`uniform sampler2D uNoise; varying vec4 vTint; varying vec2 vKind; void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          if (vKind.x > 1.5 && vKind.x < 2.5) p.x *= 3.0; // dråper er lange
          float r = dot(p, p); if (r > 1.0) discard;
          float a = vKind.x > 2.5 && vKind.x < 3.5 ? (1.0 - r) * (1.0 - r) * smoothstep(0.30, 0.68, texture2D(uNoise, p * 0.22 + vKind.y).r + 0.15 * (1.0 - r)) * 1.6 : 1.0 - r * r;
          vec4 c = vTint * a;
          gl_FragColor = vec4(c.rgb, 1.0);
          #include <colorspace_fragment>
          // Regnes om til skjermens farger uten dekningen, ellers ble røyken for lys.
          gl_FragColor.a = c.a;
        }`,
    }));
    this.points.name = 'Svevestøv';
    this.points.onBeforeRender = (renderer) => { this.points.material.uniforms.uHigh.value = (renderer.getRenderTarget()?.height ?? renderer.domElement.height) / dots(); }; // prikker.js ganger med dots()
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.visible = false;
    this.now = 1; this.next = 0; this.until = 0; this.last = 0;
  }

  tick() {
    const now = performance.now();
    this.now += Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.points.material.uniforms.uNow.value = this.now;
    this.points.visible = this.now < this.until;
  }

  add(kind, p, turn, size, light) {
    const i = this.next = (this.next + 1) % MANY, { spread, way, ahead = 0, life, fall, grow } = kind;
    const lasts = life * some(0.7, 1.2), big = Math.sqrt(size), k = kind.soft ? big : 1;
    const go = ahead * some(0.7, 1.2) * big;
    this.spot.setXYZW(i, p.x + either() * 0.16 * size, p.y + either() * 0.10 * size, p.z + either() * 0.16 * size, this.now);
    this.way.setXYZW(i, way[0] + either() * 2 * spread + Math.sin(turn) * go, way[1] + either() * 2 * spread, way[2] + either() * 2 * spread + Math.cos(turn) * go, lasts);
    const c = kind.glow ?? kind.lit, solid = kind.solid ?? 0, much = kind.soft ? solid : kind.glow ? 1 : 1;
    this.tint.setXYZW(i, c[0] * much * (kind.glow ? 1 : light.x), c[1] * much * (kind.glow ? 1 : light.y), c[2] * much * (kind.glow ? 1 : light.z), solid);
    this.make.setXYZW(i, some(...kind.size) * k * 2, fall, grow, (kind.orbits ? 4 : kind.soft ? 3 : kind.long ? 2 : kind.wavers ? 1 : 0) + Math.random() * 0.98);
    for (const a of [this.spot, this.way, this.tint, this.make]) a.needsUpdate = true;
    this.until = Math.max(this.until, this.now + lasts);
  }
}

let air = null, users = 0;
const light = new THREE.Vector3();

// Ett monsters del av det. Kalles for hvert bilde med figuren slik den står.
export class Shed {
  constructor() { users++; this.due = 0; this.breath = 1 + Math.random() * 2; }

  update(delta, { figure, root, size, turn, busy, digging, eye }) {
    const kind = KINDS[figure.form?.motes];
    if (!root.parent) return;
    air ??= new Air();
    if (air.points.parent !== root.parent) root.parent.add(air.points);
    air.tick();
    if (!kind || !delta || shared.uFine.value < 0.5 || !figure.meshes[0]?.visible || root.position.distanceTo(eye) > REACH) return;
    // Så mye lys er det der monsteret står.
    const { uSix, uKey } = figure.uniforms;
    light.setScalar(DARK);
    for (const s of uSix.value) light.addScaledVector(s, 0.16);
    for (const k of uKey.value) light.addScaledVector(k, 0.35);
    light.set(Math.min(light.x, 1), Math.min(light.y, 1), Math.min(light.z, 1));
    const rate = (busy ? kind.busy ?? kind.rate : kind.rate) * Math.min(2.2, size);
    this.due = Math.min(4, this.due + rate * delta);
    while (this.due >= 1) { this.due--; if (this.place(figure, kind.from, size, root)) air.add(kind, at, turn, size, light); }
    // Når det graver seg opp, renner sanden av det.
    if (digging) { this.sand = Math.min(5, (this.sand ?? 0) + 45 * delta); while (this.sand >= 1) { this.sand--; if (this.place(figure, 'body', size, root)) air.add(KINDS.sand, at, turn, size, light); } }
    if (!kind.breath) return;
    this.breath -= delta * (busy ? 1.7 : 1);
    if (this.breath > 0) return;
    this.breath = kind.breath[0] * some(0.8, 1.25);
    if (this.place(figure, 'mouth', size, root)) for (let i = 0; i < kind.breath[1]; i++) air.add(kind, at, turn, size, light);
  }

  // Finner et sted på kroppen. Svarer nei når figuren ikke har det, eller når det er nede i bakken.
  place(figure, from, size, root) {
    const { bones } = figure;
    this.all ??= new Map();
    if (!this.all.has(figure)) this.all.set(figure, Object.values(bones).filter((b) => b.name !== 'Rot'));
    const all = this.all.get(figure);
    const bone = from === 'mouth' ? bones.Munn ?? bones.Kjeve ?? bones.Hode : from === 'saw' ? bones.Sag : from === 'hands' ? bones[Math.random() < 0.5 ? 'HåndL' : 'HåndR'] ?? bones.Sag : all[Math.floor(Math.random() * all.length)];
    if (!bone) return false;
    at.setFromMatrixPosition(bone.matrixWorld);
    if (from === 'mouth') { at.x += Math.sin(root.rotation.y) * 0.16 * size; at.z += Math.cos(root.rotation.y) * 0.16 * size; }
    return Number.isFinite(at.x);
  }

  dispose() {
    if (--users > 0 || !air) return;
    air.points.removeFromParent();
    air.points.geometry.dispose();
    air.points.material.dispose();
    air = null;
  }
}
