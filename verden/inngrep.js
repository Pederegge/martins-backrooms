// Sagmonsteret tar beina dine. Du ligger på benken og kan bare se deg rundt, mens romvesenene ser på bak glasset.
// Selve kuttet vises aldri. Da er det helt svart, og du har bare lydene. Etterpå har du to stubber med bandasje.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { GLOWING, shader } from './kosmos.js';
import { Surgery, loadSurgery } from '../monstre/operasjon.js';

// Når ting skjer, i sekunder: lampa tennes, monsteret kommer, det blir svart, og lyset kommer tilbake.
const [LAMP, ENTER, CUT, QUIET, BACK] = [2.6, 4.2, 16.2, 21, 23.2];
export const LENGTH = BACK + 7;
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// Skyggene av romvesenene på det matte glasset. uNear er hvor nær de står.
const glass = () => shader({ uOn: { value: 0 }, uNear: { value: 0 }, uEyes: { value: 0 } }, `uniform float uOn, uNear, uEyes;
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
const lit = (colour, uniforms, { fur = 0, shine = 0.4, wrap = false } = {}) => shader({ ...uniforms, uColour: { value: new THREE.Color(colour) } }, `uniform float uLamp, uBack; uniform vec3 uColour; varying vec3 vN;
  void main() {
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    float grain = texture2D(uNoise, vP.xz * ${fur ? 'vec2(9.0, 1.6)' : 'vec2(0.8)'}).r, fine = texture2D(uNoise, (vP.xy + vP.zz) * ${fur ? '7.0' : '2.3'}).g;
    vec3 to = vec3(0.0, 1.05, -1.05) - vP; float d = length(to); vec3 l = to / d;
    vec3 v = normalize(-vP);
    float cone = smoothstep(0.45, 0.85, l.y);
    float hit = max(dot(n, l), 0.0);
    vec3 light = vec3(1.0, 0.97, 0.85) * uLamp * cone * (1.5 * hit + ${shine.toFixed(2)} * pow(max(dot(reflect(-l, n), v), 0.0), 18.0)) / (0.5 + d * d * d);
    light += vec3(0.25, 0.9, 0.72) * uBack * (0.03 + 0.2 * max(dot(n, normalize(vec3(0.0, 0.35, -1.0))), 0.0) + ${(shine * 0.3).toFixed(2)} * pow(1.0 - max(dot(n, v), 0.0), 4.0));
    vec3 c = uColour * (0.45 + 0.8 * grain) * (0.7 + 0.6 * fine) * light;
    ${wrap ? `float turn = fract(-vP.z * 17.0 + atan(vP.y + 0.5, abs(vP.x) - 0.15) * 0.16);
    c *= 0.55 + 0.45 * smoothstep(0.0, 0.16, turn);
    c = mix(c, c * vec3(0.55, 0.12, 0.08), smoothstep(0.42, 0.7, grain) * smoothstep(-0.3, -0.45, vP.z));` : ''}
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

// Det som er igjen: to korte lår surret inn i bandasje, tykkere ytterst og med en løs ende.
function stubShape(side) {
  const x = side * 0.15;
  const rows = [[0, 0.115], [0.1, 0.122], [0.17, 0.12], [0.24, 0.118], [0.29, 0.1], [0.325, 0.062], [0.335, 0]];
  const wrap = new THREE.LatheGeometry(rows.map(([y, r]) => new THREE.Vector2(r, y)), 18);
  // Hver runde med bandasje ligger litt oppå den forrige.
  const { position } = wrap.attributes;
  for (let i = 0; i < position.count; i++) {
    const [px, y, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    const k = 1 + 0.035 * Math.sin(y * 150 + Math.atan2(pz, px) * 2);
    position.setXYZ(i, px * k, y, pz * k);
  }
  wrap.computeVertexNormals();
  const tail = new THREE.BoxGeometry(0.045, 0.22, 0.006, 1, 5, 1).translate(0, -0.08, 0.12).rotateY(side * 1.1);
  return mergeGeometries([wrap.toNonIndexed(), tail.toNonIndexed()]).rotateX(-Math.PI / 2).translate(x, -0.5, -0.12);
}

const bandage = (uniforms) => lit('#b8ad95', uniforms, { shine: 0.1, wrap: true });

export class Operation {
  constructor(game, group) {
    this.game = game;
    this.time = 0;
    this.done = new Set();
    this.root = new THREE.Group();
    this.root.visible = false;
    group.add(this.root);
    const u = this.uniforms = { uLamp: { value: 0 }, uBack: { value: 0 }, uRoom: { value: new THREE.Matrix4() } };
    const add = (g, m, parent = this.root) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; parent.add(mesh); return mesh; };
    const steel = lit('#7c898c', u, { shine: 1.4 });
    const dark = lit('#39454a', u, { shine: 0.8 });
    const fur = lit('#234a8c', u, { fur: 1, shine: 0.12 });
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
    this.stubs = new THREE.Group();
    this.root.add(this.stubs);
    for (const side of [-1, 1]) {
      const thigh = new THREE.CylinderGeometry(0.108, 0.122, 0.3, 14).rotateX(-Math.PI / 2).translate(side * 0.145, -0.52, 0.02);
      add(thigh, fur, this.stubs);
      add(stubShape(side), bandage(u), this.stubs);
    }
    this.stubs.visible = false;
    loadSurgery().catch(() => {});
    // Bordet med verktøyet hans.
    add(mergeGeometries([new THREE.BoxGeometry(0.5, 0.03, 0.8), new THREE.CylinderGeometry(0.02, 0.02, 0.75, 8).translate(0, -0.38, 0).toNonIndexed(), ...[-0.3, -0.12, 0.05, 0.24].map((z, i) => new THREE.BoxGeometry(0.3 - 0.04 * i, 0.012, 0.03 + 0.012 * i).rotateY(0.2 * (i - 1.5)).translate(0, 0.024, z))].map((g) => (g.index ? g.toNonIndexed() : g))).translate(-1.02, -0.52, -0.95), steel);
  }

  once(name, when) {
    if (this.time < when || this.done.has(name + when)) return;
    this.done.add(name + when);
    this.game.sound.once(name);
  }

  // Nå blir det svart. Monsteret er ferdig, og beina er borte.
  black() {
    if (this.gone) return;
    this.gone = true;
    this.engine?.stop();
    this.time = Math.max(this.time, CUT);
    if (this.game.me) this.game.me.legs = false;
  }

  update(delta) {
    this.time += delta;
    const { uLamp, uBack, uRoom } = this.uniforms;
    this.root.visible = true;
    this.root.updateWorldMatrix(true, false);
    uRoom.value.copy(this.root.matrixWorld).invert();
    this.once('summing', 0.4);
    this.once('hvisking', 1.2);
    this.once('knapp', LAMP);
    this.once('stot', LAMP);
    this.once('pesing', LAMP + 1);
    this.once('port', ENTER);
    this.once('verktoy', ENTER + 3.4);
    this.once('pesing', ENTER + 7);
    this.once('sjimp-rop', ENTER + 2);      // du ser hva som kommer
    this.once('sjimp-klynk', ENTER + 5.6);  // det ser på deg
    this.once('sjimp-skrik', ENTER + 10.2); // hodet er helt inntil, og skriket varer inn i mørket
    if (this.time > ENTER && !this.gone) {
      this.surgeon ??= new Surgery(this.root, this.game.context, { onCut: () => this.black() });
      this.surgeon.lamp = uLamp.value;
      this.surgeon.update(delta);
      this.motor(this.time - ENTER);
    }
    if (this.time >= CUT) this.black();
    const t = this.time;
    this.once('knapp', CUT);
    this.once('sag', CUT + 0.3);
    this.once('sjimp-skrik2', CUT + 2.6);
    for (const at of [QUIET + 0.2, QUIET + 1.1, QUIET + 1.9]) this.once('hjerte', at);
    this.once('knapp', BACK);
    this.once('pesing', BACK + 0.8);
    this.once('hvisking', BACK + 3);
    this.once('sjimp-klynk2', BACK + 1.4);
    if (t > 3.6 && !this.said) { this.said = true; this.game.say('You can not move.', 3); }
    if (t > BACK + 1.6 && !this.told) { this.told = true; this.game.say('Your legs ...', 3.5); }
    // Kontrollerne rister mens du hører sagen.
    if (t > CUT + 0.8 && t < QUIET - 0.6) {
      this.buzz = (this.buzz ?? 0) - delta;
      if (this.buzz < 0) { this.buzz = 0.18; this.game.shudder?.(0.35, 120); }
    }
    const after = t >= CUT;
    uLamp.value = after ? 0.7 * smooth(t, BACK, BACK + 1.6) : smooth(t, LAMP, LAMP + 0.25);
    uBack.value = after ? 0.5 * smooth(t, BACK, BACK + 2) : smooth(t, 0.4, 2.4);
    const g = this.glass.material.uniforms;
    g.uOn.value = 0.5 * uBack.value;
    g.uNear.value = after ? 0 : smooth(t, 1.5, 9.5);
    g.uEyes.value = smooth(t, BACK + 2.6, BACK + 4) * (1 - smooth(t, LENGTH - 1.2, LENGTH - 0.3));
    this.legs.visible = this.straps.visible = !after;
    this.open.visible = this.stubs.visible = after;
    // Tærne spreller når du skjønner hva som skjer.
    const fear = 0.05 + 0.2 * smooth(t, LAMP, ENTER + 2);
    this.feet.forEach((f, i) => { f.rotation.set(-0.35 + fear * Math.sin(t * 6 + i * 2), 0, (i ? -0.1 : 0.1) + fear * Math.sin(t * 4.3 + i)); });
    // Stubbene rykker litt når du prøver å bevege beina.
    this.stubs.rotation.x = after ? 0.05 * Math.sin(t * 5) * smooth(t, BACK + 1, BACK + 2) : 0;
  }

  // Motoren i saga: den hoster i gang når han løfter den, og går for fullt når han ser på deg.
  motor(t) {
    if (t < 7.4) return;
    this.engine ??= this.game.sound.hold('sagmotor', this.root.localToWorld(new THREE.Vector3(0.4, -0.2, -1.2)).toArray(), { reach: 3 });
    const full = smooth(t, 7.4, 9.5);
    this.engine.set({ level: 0.25 + 0.65 * full, rate: 0.5 + 0.55 * full + 0.03 * Math.sin(t * 17) });
  }

  stop() {
    this.engine?.stop();
    this.surgeon?.stop();
  }

  // Er det helt svart nå?
  get blind() { return this.time >= CUT && this.time < BACK; }
}
