// Der romvesenene tar beina dine. Du ligger på benken og kan bare se deg rundt.
// Selve kuttet vises aldri. Da er lyset slukket, et skjold står foran, og du har bare lydene og skyggene.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { GLOWING, shader, solid } from './kosmos.js';

export const LENGTH = 23;
// Når ting skjer, i sekunder.
const [LAMP, ARM, SHIELD, DARK, SAW, QUIET, BACK] = [3.2, 5.2, 7.6, 10.2, 10.9, 15.4, 17.6];
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// Skyggene av romvesenene på det matte glasset. uNear er hvor nær de står, uArm hvor langt sagen har kommet ned.
const glass = () => shader({ uOn: { value: 0 }, uNear: { value: 0 }, uArm: { value: 0 }, uEyes: { value: 0 } }, `uniform float uOn, uNear, uArm, uEyes;
  float blob(vec2 p, vec2 r) { return length(p / r) - 1.0; }
  float limb(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * h) - w * (1.0 - 0.45 * h); }
  float alien(vec2 p, float seed) {
    float sway = 0.05 * sin(uTime * 0.9 + seed * 7.0);
    p.x -= sway * (p.y + 1.0);
    // Langt hode som heller, tynn hals og smale skuldre.
    vec2 q = p - vec2(0.03, 0.62); float a = 0.25 * sin(uTime * 0.55 + seed * 3.0); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    float d = min(blob(q, vec2(0.2, 0.32)) * 0.2, blob(q + vec2(0.0, 0.2), vec2(0.11, 0.2)) * 0.11);
    d = min(d, limb(p, vec2(0.0, 0.45), vec2(0.0, -0.2), 0.1));
    d = min(d, min(blob(p + vec2(0.0, 0.12), vec2(0.27, 0.13)) * 0.13, limb(p, vec2(0.0, -0.1), vec2(0.0, -1.3), 0.21)));
    // Tentakler under haken.
    for (int k = 0; k < 4; k++) { float f = float(k) - 1.5; d = min(d, limb(p, vec2(0.06 * f, 0.42), vec2(0.1 * f + 0.05 * sin(uTime * 1.3 + f * 2.0 + seed * 8.0), 0.08), 0.03)); }
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? -1.0 : 1.0, up = 0.5 + 0.5 * sin(uTime * 0.7 + seed * 5.0 + s);
      vec2 elbow = vec2(s * 0.46, -0.5 + 0.15 * up), hand = vec2(s * (0.4 + 0.08 * sin(uTime + seed)), -0.75 + (seed * s > 0.5 ? 0.95 : 0.2) * up);
      d = min(d, min(limb(p, vec2(s * 0.2, 0.0), elbow, 0.05), limb(p, elbow, hand, 0.035)));
      for (int k = 0; k < 3; k++) { float f = float(k) - 1.0; d = min(d, limb(p, hand, hand + vec2(0.07 * f, (hand.y > elbow.y ? 1.0 : -1.0) * (0.17 + 0.03 * sin(uTime * 2.0 + f * 2.0 + seed * 9.0))), 0.014)); }
    }
    return d;
  }
  void main() {
    vec2 p = vP.xy; p.y -= 0.35;
    float grain = texture2D(uNoise, p * 0.8).r, fine = texture2D(uNoise, p * 5.0).g;
    float back = exp(-dot(p * vec2(0.42, 0.6), p * vec2(0.42, 0.6))) * (0.75 + 0.5 * grain);
    float soft = mix(0.22, 0.035, uNear);
    float size = mix(0.8, 1.45, uNear);
    float shade = 1.0;
    shade *= smoothstep(-soft * 0.4, soft, alien((p - vec2(-1.15, mix(-0.3, 0.0, uNear))) / size, 0.2) * size);
    shade *= smoothstep(-soft * 0.4, soft, alien((p - vec2(1.25, mix(-0.35, -0.08, uNear))) / (size * 0.92), 0.7) * size);
    shade *= smoothstep(-soft, soft * 1.5, alien((p - vec2(0.1, mix(-0.5, 0.05, uNear))) / (size * 1.08), 1.3) * size);
    // Skyggen av sagen kommer ovenfra.
    vec2 q = p - vec2(0.42, mix(2.4, 0.1, uArm)); float a = atan(q.y, q.x);
    float saw = length(q) - 0.34 - 0.03 * fract(a * 16.0 / 6.2832 + uTime * 1.7);
    saw = min(saw, limb(p, vec2(0.75, 2.6), q * 0.0 + vec2(0.42, mix(2.4, 0.1, uArm)), 0.07));
    shade *= mix(1.0, smoothstep(-0.02, 0.03, saw), step(0.01, uArm));
    vec3 c = mix(vec3(0.05, 0.42, 0.36), vec3(0.5, 1.0, 0.82), back) * back * shade * (0.85 + 0.15 * fine) * uOn;
    // To øyne helt inntil glasset når det er over.
    vec2 e = vec2(abs(p.x - 0.1) - 0.36, p.y - 0.25); e = mat2(0.94, -0.34, 0.34, 0.94) * e;
    float lid = smoothstep(1.0, 0.86, length(e / vec2(0.21, 0.1)));
    float slit = smoothstep(0.012, 0.03, abs(e.x) * (1.0 + 3.0 * abs(e.y)));
    c += vec3(1.0, 0.42, 0.1) * lid * slit * (0.4 + 0.6 * texture2D(uNoise, vec2(atan(e.y, e.x) * 0.8, 0.3)).r) * uEyes;
    gl_FragColor = vec4(c + vec3(0.003, 0.006, 0.006), 1.0);
    #include <colorspace_fragment>
  }`);

// Alt i rommet får lys fra lampa over benken og fra glasset der framme. position er i rommet sitt.
const lit = (colour, uniforms, { fur = 0, shine = 0.4 } = {}) => shader({ ...uniforms, uColour: { value: new THREE.Color(colour) } }, `uniform float uLamp, uBack, uSpark; uniform vec3 uColour; varying vec3 vN;
  void main() {
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    float grain = texture2D(uNoise, vP.xz * ${fur ? 'vec2(9.0, 1.6)' : 'vec2(0.8)'}).r, fine = texture2D(uNoise, (vP.xy + vP.zz) * ${fur ? '7.0' : '2.3'}).g;
    vec3 to = vec3(0.0, 1.05, -1.05) - vP; float d = length(to); vec3 l = to / d;
    vec3 v = normalize(-vP);
    float cone = smoothstep(0.45, 0.85, l.y);
    float hit = max(dot(n, l), 0.0);
    vec3 light = vec3(1.0, 0.97, 0.85) * uLamp * cone * (1.5 * hit + ${shine.toFixed(2)} * pow(max(dot(reflect(-l, n), v), 0.0), 18.0)) / (0.5 + d * d * d);
    light += vec3(0.25, 0.9, 0.72) * uBack * (0.03 + 0.2 * max(dot(n, normalize(vec3(0.0, 0.35, -1.0))), 0.0) + ${(shine * 0.3).toFixed(2)} * pow(1.0 - max(dot(n, v), 0.0), 4.0));
    vec3 s = vec3(0.05, -0.1, -1.35) - vP; light += vec3(1.0, 0.5, 0.14) * uSpark * max(dot(n, normalize(s)), 0.0) / (0.1 + dot(s, s));
    vec3 c = uColour * (0.45 + 0.8 * grain) * (0.7 + 0.6 * fine) * light;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, {
  side: THREE.DoubleSide,
  vertexShader: 'uniform mat4 uRoom; varying vec2 vUv; varying vec3 vP, vN; void main() { vUv = uv; mat4 m = uRoom * modelMatrix; vP = (m * vec4(position, 1.0)).xyz; vN = mat3(m) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
});

// Et bein med lår, kne, legg og en apefot med lange tær.
function legShape(side) {
  const at = (a, b, wide, narrow) => {
    const from = new THREE.Vector3(...a);
    const way = new THREE.Vector3(...b).sub(from);
    const g = new THREE.CylinderGeometry(narrow, wide, way.length(), 12, 3).translate(0, way.length() / 2, 0);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, way.normalize())).translate(...a);
  };
  const ball = (p, x, y, z) => new THREE.SphereGeometry(1, 12, 8).scale(x, y, z).translate(...p);
  const x = side * 0.16;
  return mergeGeometries([
    at([x * 0.9, -0.62, 0.12], [x * 1.25, -0.4, -0.86], 0.125, 0.085), ball([x * 1.25, -0.39, -0.86], 0.088, 0.09, 0.095),
    at([x * 1.25, -0.4, -0.86], [x * 1.1, -0.52, -1.42], 0.085, 0.05), ball([x * 1.1, -0.52, -1.44], 0.056, 0.06, 0.07),
  ]);
}

function footShape(side) {
  const parts = [new THREE.SphereGeometry(1, 12, 8).scale(0.055, 0.1, 0.045).translate(0, 0.08, 0)];
  for (let i = 0; i < 4; i++) parts.push(new THREE.CapsuleGeometry(0.0145, 0.075, 3, 8).translate(0, 0.05, 0).rotateZ(-(i - 1.5) * 0.14).rotateX(0.25).translate((i - 1.5) * 0.028, 0.15, 0.01));
  parts.push(new THREE.CapsuleGeometry(0.018, 0.07, 3, 8).translate(0, 0.04, 0).rotateZ(side * 0.9).translate(-side * 0.04, 0.07, 0.015));
  return mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p));
}

function sawShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = i % 2 ? 0.235 : 0.205;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a - (i % 2 ? 0.05 : 0)) * r, Math.sin(a - (i % 2 ? 0.05 : 0)) * r);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }).translate(0, 0, -0.004);
}

export class Operation {
  constructor(game, group) {
    this.game = game;
    this.time = 0;
    this.done = new Set();
    this.root = new THREE.Group();
    this.root.visible = false;
    group.add(this.root);
    const u = this.uniforms = { uLamp: { value: 0 }, uBack: { value: 0 }, uSpark: { value: 0 }, uRoom: { value: new THREE.Matrix4() } };
    const add = (g, m, parent = this.root) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; parent.add(mesh); return mesh; };
    const steel = lit('#7c898c', u, { shine: 1.4 });
    const dark = lit('#39454a', u, { shine: 0.8 });
    const fur = lit('#4a2f1e', u, { fur: 1, shine: 0.12 });
    const skin = lit('#8a6350', u, { shine: 0.25 });
    const strap = lit('#1d2326', u, { shine: 0.9 });
    this.glass = add(new THREE.PlaneGeometry(6.4, 3.8), glass());
    this.glass.position.set(0, 0.2, -3.6);
    // Rommet: ribber, vegger og et tak som forsvinner i mørket.
    add(new THREE.BoxGeometry(7, 5, 9).translate(0, 0.6, 0.85), dark);
    for (const x of [-3.2, -1.07, 1.07, 3.2]) add(new THREE.BoxGeometry(0.09, 4, 0.14).translate(x, 0.2, -3.55), steel);
    // Benken.
    add(mergeGeometries([new THREE.BoxGeometry(0.86, 0.09, 1.9).translate(0, -0.66, -0.85), new THREE.BoxGeometry(0.05, 0.07, 1.9).translate(-0.45, -0.6, -0.85), new THREE.BoxGeometry(0.05, 0.07, 1.9).translate(0.45, -0.6, -0.85), new THREE.CylinderGeometry(0.16, 0.3, 1.2, 12).translate(0, -1.3, -0.9).toNonIndexed()].map((g) => g.index ? g.toNonIndexed() : g)), steel);
    this.legs = new THREE.Group();
    this.root.add(this.legs);
    this.feet = [-1, 1].map((side) => {
      add(legShape(side), fur, this.legs);
      const foot = add(footShape(side), skin, this.legs);
      foot.position.set(side * 0.176, -0.54, -1.47);
      return foot;
    });
    // Reimene. De åpne reimene ligger igjen etterpå.
    this.straps = add(mergeGeometries([[-0.65, 0.17], [-1.22, 0.115]].flatMap(([z, h]) => [-1, 1].map((s) => new THREE.TorusGeometry(0.115, 0.016, 6, 14, Math.PI).scale(1, 0.6 + h, 2.4).translate(s * 0.19, -0.5 + h * 0.35, z)))), strap);
    this.open = add(mergeGeometries([-0.65, -1.22].flatMap((z) => [-1, 1].map((s) => new THREE.BoxGeometry(0.3, 0.012, 0.075).rotateZ(-s * 0.5).translate(s * 0.55, -0.67, z)))), strap);
    // Lampa.
    const lamp = add(mergeGeometries([new THREE.CylinderGeometry(0.42, 0.5, 0.12, 24), new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8).translate(0, 0.85, 0)]), dark);
    lamp.position.set(0, 1.25, -1.05);
    this.bulbs = add(new THREE.CircleGeometry(0.44, 32).rotateX(Math.PI / 2), shader({ uLamp: u.uLamp }, `uniform float uLamp; void main() {
      vec2 p = vP.xz; float r = length(p); float a = atan(p.y, p.x);
      float ring = smoothstep(0.075, 0.05, length(vec2(r - 0.28, (fract(a * 7.0 / 6.2832) - 0.5) * r * 0.897))) + smoothstep(0.1, 0.07, r);
      gl_FragColor = vec4(vec3(1.0, 0.97, 0.86) * ring * (0.03 + 1.2 * uLamp) + 0.01, 1.0);
      #include <colorspace_fragment>
    }`));
    this.bulbs.position.set(0, 1.185, -1.05);
    this.cone = add(new THREE.CylinderGeometry(0.4, 0.95, 1.75, 28, 1, true).translate(0, 0.3, -1.05), shader({ uLamp: u.uLamp }, `uniform float uLamp; void main() {
      gl_FragColor = vec4(vec3(1.0, 0.96, 0.82) * 0.05 * uLamp * vUv.y * (0.6 + 0.8 * texture2D(uNoise, vec2(vUv.x * 3.0, vUv.y * 0.6 + uTime * 0.02)).r), 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, side: THREE.DoubleSide }));
    // Robotarmen med sagen.
    this.arm = new THREE.Group();
    this.root.add(this.arm);
    add(mergeGeometries([new THREE.CylinderGeometry(0.05, 0.07, 1.3, 10).translate(0, 0.65, 0).rotateZ(-0.5), new THREE.SphereGeometry(0.09, 12, 8), new THREE.CylinderGeometry(0.035, 0.05, 0.5, 10).translate(0, -0.25, 0), new THREE.BoxGeometry(0.1, 0.1, 0.16).translate(0, -0.5, 0)].map((g) => g.index ? g.toNonIndexed() : g)), steel, this.arm);
    this.saw = add(sawShape(), lit('#b9c4c6', u, { shine: 2 }), this.arm);
    this.saw.position.set(0, -0.5, 0.1);
    this.shield = add(new THREE.CylinderGeometry(0.62, 0.62, 0.62, 20, 1, true, Math.PI * 0.72, Math.PI * 0.56).scale(1.25, 1, 0.5), steel);
    // Gnister.
    const seeds = Array.from({ length: 90 * 3 }, () => Math.random());
    this.sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3)), shader({ uSpark: u.uSpark }, `uniform float uSpark; varying float vA; void main() {
      gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.9, 0.6), vA) * vA * uSpark * smoothstep(0.5, 0.1, distance(gl_PointCoord, vec2(0.5))), 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, vertexShader: `uniform float uTime; varying vec2 vUv; varying vec3 vP; varying float vA; void main() {
      vUv = vec2(0.0); vP = position; float life = fract(uTime * (0.9 + position.x) + position.y * 7.0); vA = 1.0 - life;
      float a = (position.z - 0.5) * 2.4; float v = 1.2 + 1.5 * position.y;
      vec3 p = vec3(0.05 + sin(a) * v * life * 0.8, -0.35 + cos(a) * v * life - 2.6 * life * life, -1.35 + (position.x - 0.5) * life);
      vec4 w = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * w; gl_PointSize = clamp(22.0 * vA / max(-w.z, 0.3), 1.0, 16.0); }` }));
    this.sparks.frustumCulled = false;
    this.root.add(this.sparks);
  }

  once(name, when) {
    if (this.time < when || this.done.has(name + when)) return;
    this.done.add(name + when);
    this.game.sound.once(name);
  }

  update(delta) {
    this.time += delta;
    const t = this.time;
    const { uLamp, uBack, uSpark, uRoom } = this.uniforms;
    this.root.visible = true;
    this.root.updateWorldMatrix(true, false);
    uRoom.value.copy(this.root.matrixWorld).invert();
    this.once('summing', 0.4);
    this.once('hvisking', 1.4);
    this.once('knapp', LAMP);
    this.once('stot', LAMP);
    this.once('metall', ARM);
    this.once('piping', ARM + 0.6);
    this.once('knirk', SHIELD);
    this.once('knapp', DARK);
    this.once('sag', SAW);
    for (const at of [QUIET + 0.3, QUIET + 1.2, QUIET + 2]) this.once('hjerte', at);
    this.once('knapp', BACK);
    this.once('hvisking', BACK + 1.2);
    if (t > 4.2 && !this.said) { this.said = true; this.game.say('You can not move.', 3); }
    const cutting = smooth(t, SAW + 0.5, SAW + 1) * (1 - smooth(t, QUIET - 0.6, QUIET - 0.1));
    if (cutting > 0.5) {
      this.buzz = (this.buzz ?? 0) - delta;
      if (this.buzz < 0) { this.buzz = 0.18; this.game.shudder?.(0.35, 120); }
    }
    const after = t > QUIET;
    uLamp.value = after ? 0.55 * smooth(t, BACK, BACK + 1.6) : smooth(t, LAMP, LAMP + 0.25) * (1 - smooth(t, DARK, DARK + 0.12));
    uBack.value = after ? 0.5 * smooth(t, BACK, BACK + 2) : smooth(t, 0.4, 2.6) * (1 - 0.55 * smooth(t, DARK, DARK + 0.3)) * (1 - smooth(t, QUIET - 0.2, QUIET));
    // Gnistene blafrer mykt, så det aldri blir blinking.
    uSpark.value = cutting * (0.5 + 0.3 * Math.sin(t * 7) + 0.2 * Math.sin(t * 11.3));
    this.sparks.visible = cutting > 0;
    const g = this.glass.material.uniforms;
    g.uOn.value = uBack.value;
    g.uNear.value = after ? 0 : smooth(t, 1.5, 9.5);
    g.uArm.value = after ? 0 : smooth(t, ARM, ARM + 2.6) * 0.75 + 0.25 * smooth(t, SAW, SAW + 1.2);
    g.uEyes.value = smooth(t, BACK + 1.4, BACK + 2.6) * (1 - smooth(t, LENGTH - 1.2, LENGTH - 0.3));
    const down = after ? 0 : smooth(t, ARM, ARM + 2.6) * 0.78 + 0.22 * smooth(t, DARK, SAW + 1);
    this.arm.visible = !after;
    this.arm.position.set(mix(0.9, 0.05, down), mix(1.9, 0.27, down), -1.3);
    this.spin = Math.min(26, (this.spin ?? 0) + (t > ARM + 1 ? delta * 9 : 0));
    this.saw.rotation.z -= this.spin * delta;
    const up = smooth(t, SHIELD, SHIELD + 1.8) * (1 - smooth(t, BACK + 0.6, BACK + 2.6));
    this.shield.position.set(0, mix(-1.05, -0.33, up), -0.42);
    this.shield.visible = up > 0;
    this.legs.visible = this.straps.visible = !after;
    this.open.visible = after;
    // Tærne spreller når du skjønner hva som skjer.
    const fear = 0.05 + 0.2 * smooth(t, LAMP, ARM + 2);
    this.feet.forEach((f, i) => { f.rotation.set(-0.35 + fear * Math.sin(t * 6 + i * 2), 0, (i ? -0.1 : 0.1) + fear * Math.sin(t * 4.3 + i)); });
  }
}
