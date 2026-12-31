// Dyrene i den store jungelen: Noodle, den snille ålen i lagunen, små fisker i alle farger, en flokk kapybaraer på stranden, to skilpadder og noen frosker.
// Ingen av dem gjør noe vondt. De ser på deg, lar seg klappe, og går litt til siden når du kommer for nær.
// Alle dyrene er én figur for skjermkortet: hvert punkt hører til ett ledd, og leddene ligger i et lite bilde. Fiskene regnes ut i skjermkortet.
import * as THREE from 'three';
import { SHADE, shading } from './dagslys.js';
import { shared } from './flater.js';
import { play } from './oppgaver.js';
import { DUSTY, air } from './ruinlys.js';
import { LAGOON, PIER, ground, lagoonAt, roll, taken } from './villmark.js';

const V = (...a) => new THREE.Vector3(...a);
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const UP = V(0, 1, 0);
const TAU = Math.PI * 2;

const RINGS = 30;        // ledd i ålen
const LONG = 3.1;        // så lang er den, i meter
const TRACK = 0.05;      // meter mellom punktene i sporet den legger etter seg
const FISH = 44;
const HEART = 5;         // sekunder mellom to hjerter fra det samme dyret
const PET = 0.34;        // så nær må hånden være for at det er en klapp

// Det som er under vann, tegnes etter vannflaten og får vannets farge selv. Ellers skjuler det dype vannet alt.
const SUNK = /* glsl */`
  vec3 sunk(vec3 c, vec3 p) {
    if (cameraPosition.y < 0.0 || p.y > 0.0) return c;
    vec3 to = normalize(p - cameraPosition);
    float span = -p.y / max(0.22, -to.y), up = 1.0 + to.y;
    vec3 water = mix(vec3(0.03, 0.27, 0.27) * (uSoft * 1.1 + uSunny * 0.4), airAt(vec3(to.x, -to.y, to.z)), 0.03 + 0.75 * up * up * up * up);
    return mix(water, c, exp(-span * 0.32) * (1.0 - 0.8 * up * up * up));
  }`;

// --- Formene ---

class Body {
  constructor() { this.position = []; this.normal = []; this.paint = []; this.part = []; this.index = []; this.bones = 0; }

  bone() { return this.bones++; }

  // paint er en farge, eller noe som svarer med en farge for et punkt. gloss er 0 for pels, 1 for våt hud og 2 for øyne.
  add(bone, geometry, matrix, paint, gloss = 0) {
    const g = geometry.applyMatrix4(matrix);
    const k = this.position.length / 3;
    const { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)];
      this.position.push(...at);
      this.normal.push(n.getX(i), n.getY(i), n.getZ(i));
      this.paint.push(...(typeof paint === 'function' ? paint(...at, n.getY(i)) : paint));
      this.part.push(bone, gloss);
    }
    if (g.index) for (const i of g.index.array) this.index.push(k + i); else for (let i = 0; i < p.count; i++) this.index.push(k + i);
    g.dispose();
  }

  ball(bone, [x, y, z], [w, h, d], paint, { gloss = 0, fine = 12, turn = [0, 0, 0] } = {}) {
    this.add(bone, new THREE.SphereGeometry(1, fine, Math.max(5, Math.round(fine * 0.6))), new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(w, h, d)), paint, gloss);
  }

  // En kropp trukket gjennom ovaler: [z, halv bredde, halv høyde, høyden på midten]. box under 1 gjør den mer firkantet.
  loft(bone, profile, paint, { gloss = 0, box = 1, sides = 16, rings = 20 } = {}) {
    const curve = [1, 2, 3].map((c) => new THREE.CatmullRomCurve3(profile.map((p) => V(p[0], p[c], 0))));
    const [points, index] = [[], []];
    for (let i = 0; i <= rings; i++) {
      const [w, h, y] = curve.map((c) => c.getPoint(i / rings).y);
      const z = curve[0].getPoint(i / rings).x;
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * TAU;
        const flat = (v) => Math.sign(v) * Math.abs(v) ** box;
        points.push(flat(Math.sin(a)) * Math.max(0.001, w), y - flat(Math.cos(a)) * Math.max(0.001, h), z);
        if (i < rings) { const [p, q, r, s] = [i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides]; index.push(p, q, r, r, q, s); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    this.add(bone, g, new THREE.Matrix4(), paint, gloss);
  }

  // Et øye som ser snilt ut: stort og mørkt, med et lyst punkt oppe.
  eye(bone, [x, y, z], r, ring = null) {
    const out = Math.sign(x);
    if (ring) this.ball(bone, [x - out * r * 0.25, y, z], [r * 1.16, r * 1.16, r * 1.16], ring, { gloss: 1, fine: 12 });
    this.ball(bone, [x, y, z], [r, r, r], [0.012, 0.009, 0.008], { gloss: 2, fine: 12 });
    this.ball(bone, [x + out * r * 0.62, y + r * 0.5, z + r * 0.52], [r * 0.3, r * 0.3, r * 0.3], [1.6, 1.6, 1.6], { gloss: 3, fine: 6 });
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['paint', 3], ['part', 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    g.setIndex(this.index);
    return g;
  }
}

const FUR = [0.36, 0.2, 0.095];
const shade = (c, k) => c.map((v) => v * k);

function capybara(body, crown) {
  const [trunk, head] = [body.bone(), body.bone()];
  const fur = (x, y, z) => shade(FUR, 0.72 + 0.7 * smooth(y, 0.1, 0.6));
  body.loft(trunk, [[-0.45, 0.01, 0.01, 0.35], [-0.42, 0.1, 0.11, 0.355], [-0.33, 0.19, 0.19, 0.37], [-0.18, 0.225, 0.22, 0.375], [0, 0.215, 0.215, 0.375], [0.13, 0.185, 0.2, 0.395], [0.25, 0.145, 0.175, 0.44], [0.34, 0.11, 0.14, 0.48], [0.4, 0.01, 0.01, 0.5]], fur);
  // Hodet er stort og firkantet, med øyne og ører høyt oppe.
  const face = (x, y, z) => { const k = 0.9 + 0.5 * smooth(y, -0.08, 0.14); const dark = smooth(z, 0.1, 0.3); return shade(FUR.map((c, i) => lerp(c, [0.2, 0.115, 0.065][i], dark)), k); };
  body.loft(head, [[-0.14, 0.01, 0.01, 0.03], [-0.1, 0.085, 0.09, 0.04], [0, 0.118, 0.125, 0.05], [0.09, 0.116, 0.12, 0.045], [0.18, 0.1, 0.103, 0.03], [0.25, 0.092, 0.095, 0.022], [0.29, 0.066, 0.072, 0.02], [0.305, 0.01, 0.01, 0.02]], face, { box: 0.72 });
  for (const s of [-1, 1]) {
    body.eye(head, [s * 0.108, 0.1, 0.085], 0.024);
    body.ball(head, [s * 0.104, 0.119, 0.082], [0.022, 0.014, 0.03], shade(FUR, 1.05), { fine: 8 }); // et tungt øyelokk
    body.ball(head, [s * 0.082, 0.165, -0.055], [0.03, 0.037, 0.02], [0.2, 0.105, 0.06], { fine: 8, turn: [0.2, s * 0.5, -s * 0.3] });
    body.ball(head, [s * 0.036, 0.065, 0.286], [0.014, 0.011, 0.012], [0.03, 0.016, 0.012], { gloss: 1, fine: 8 });
    // Smilet.
    body.add(head, new THREE.TorusGeometry(0.05, 0.0045, 5, 10, 1.7), new THREE.Matrix4().compose(V(s * 0.037, 0.012, 0.266), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, s * 0.42, Math.PI + 0.72)), V(1, 1, 1)), [0.045, 0.02, 0.015]);
  }
  if (crown) { // en appelsin på hodet
    body.ball(head, [0, 0.222, 0.015], [0.056, 0.052, 0.056], [0.95, 0.31, 0.025], { gloss: 1, fine: 16 });
    body.ball(head, [0.022, 0.278, 0.01], [0.03, 0.004, 0.014], [0.12, 0.42, 0.06], { fine: 8, turn: [0, 0.4, 0.35] });
  }
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const leg = body.bone();
    body.ball(leg, [0, -0.02, 0], [0.066, 0.12, f > 0 ? 0.07 : 0.095], shade(FUR, 0.8), { fine: 12 });
    body.ball(leg, [0, -0.13, 0], [0.042, 0.1, 0.045], shade(FUR, 0.62), { fine: 8 });
    body.ball(leg, [0, -0.215, 0.022], [0.048, 0.025, 0.062], [0.1, 0.06, 0.04], { fine: 8 });
    return { bone: leg, at: V(s * 0.115, 0.24, f > 0 ? 0.2 : -0.27), step: s * f };
  });
  return { trunk, head, neck: V(0, 0.49, 0.3), legs, high: 0.62 };
}

function turtle(body) {
  const [trunk, head] = [body.bone(), body.bone()];
  const shell = (x, y, z) => {
    // Plater med lyse kanter.
    const cell = Math.min(...[[0, 0], [0.09, 0.05], [-0.09, 0.05], [0.09, -0.07], [-0.09, -0.07], [0, 0.13], [0, -0.14]].map(([a, b]) => Math.hypot(x - a, z - b)));
    return cell > 0.052 ? [0.5, 0.42, 0.12] : shade([0.12, 0.34, 0.12], 1.2 - 6 * cell);
  };
  body.add(trunk, new THREE.SphereGeometry(1, 26, 12, 0, TAU, 0, Math.PI / 2), new THREE.Matrix4().makeScale(0.185, 0.15, 0.225).setPosition(0, 0.075, 0), shell, 1);
  body.add(trunk, new THREE.TorusGeometry(1, 0.1, 8, 26).rotateX(Math.PI / 2), new THREE.Matrix4().makeScale(0.186, 0.22, 0.226).setPosition(0, 0.078, 0), [0.56, 0.42, 0.14], 1);
  body.ball(trunk, [0, 0.066, 0], [0.17, 0.035, 0.21], [0.6, 0.5, 0.24], { fine: 14 });
  const skin = [0.26, 0.5, 0.16];
  body.ball(head, [0, 0, 0.0], [0.035, 0.035, 0.08], shade(skin, 0.85), { gloss: 1, fine: 8 });
  body.ball(head, [0, 0.022, 0.08], [0.052, 0.046, 0.06], skin, { gloss: 1, fine: 14 });
  for (const s of [-1, 1]) body.eye(head, [s * 0.042, 0.036, 0.098], 0.016, shade(skin, 1.3));
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => {
    const leg = body.bone();
    body.ball(leg, [s * 0.045, -0.018, f * 0.012], [0.062, 0.024, 0.036], skin, { gloss: 1, fine: 8, turn: [0, -s * f * 0.5, -s * 0.3] });
    return { bone: leg, at: V(s * 0.13, 0.055, f * 0.13), step: s * f };
  });
  return { trunk, head, neck: V(0, 0.085, 0.2), legs, high: 0.22 };
}

function frog(body, tint) {
  const trunk = body.bone();
  const skin = (x, y, z, n) => (n < -0.25 ? [0.75, 0.78, 0.42] : shade(tint, 0.9 + 0.4 * n));
  body.ball(trunk, [0, 0.05, -0.012], [0.052, 0.042, 0.066], skin, { gloss: 1, fine: 16, turn: [-0.35, 0, 0] });
  body.ball(trunk, [0, 0.072, 0.04], [0.05, 0.032, 0.04], skin, { gloss: 1, fine: 16 });
  for (const s of [-1, 1]) {
    body.eye(trunk, [s * 0.035, 0.102, 0.045], 0.016, shade(tint, 1.15));
    body.ball(trunk, [s * 0.042, 0.022, 0.03], [0.012, 0.03, 0.013], tint, { gloss: 1, fine: 8 });
    body.ball(trunk, [s * 0.046, 0.005, 0.043], [0.017, 0.006, 0.02], [0.95, 0.5, 0.12], { gloss: 1, fine: 8 });
  }
  const legs = [-1, 1].map((s) => {
    const leg = body.bone();
    body.ball(leg, [s * 0.014, 0.004, 0.012], [0.02, 0.022, 0.044], tint, { gloss: 1, fine: 8, turn: [0, s * 0.45, 0] });
    body.ball(leg, [s * 0.02, -0.022, 0.018], [0.02, 0.007, 0.042], [0.95, 0.5, 0.12], { gloss: 1, fine: 8, turn: [0, s * 0.3, 0] });
    return { bone: leg, at: V(s * 0.046, 0.032, -0.04), step: s };
  });
  return { trunk, legs, high: 0.16 };
}

// Ålen: en rund snute med smil og store øyne, og en stripete kropp med en myk finne langs ryggen.
function noodle(body) {
  const rings = Array.from({ length: RINGS }, () => body.bone());
  const sides = 14;
  const ORANGE = [1.0, 0.36, 0.045];
  const CREAM = [1.0, 0.82, 0.5];
  const BLUE = [0.05, 0.5, 0.62];
  const wide = (t) => 0.155 * Math.sqrt(smooth(t, -0.06, 0.05)) * (1 - 0.94 * smooth(t, 0.3, 1.02));
  const k = body.position.length / 3;
  rings.forEach((bone, i) => {
    const t = i / (RINGS - 1);
    const r = wide(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU;
      const [x, y] = [Math.sin(a), -Math.cos(a)];
      const fin = y > 0.94 && t > 0.09 ? 0.075 * smooth(t, 0.09, 0.2) * (1 - 0.35 * t) : 0;
      body.position.push(x * r, y * r * 1.08 + fin, 0);
      body.normal.push(x, y, 0);
      const stripe = i > 3 && i % 5 < 2;
      body.paint.push(...(fin ? BLUE : y < -0.55 ? CREAM : stripe ? BLUE : ORANGE));
      body.part.push(bone, 1);
    }
  });
  for (let i = 0; i + 1 < RINGS; i++) for (let j = 0; j < sides; j++) { const [a, b] = [k + i * (sides + 1) + j, k + (i + 1) * (sides + 1) + j]; body.index.push(a, a + 1, b, b, a + 1, b + 1); }
  const head = rings[0];
  const face = (x, y) => (y < -0.05 ? CREAM : ORANGE);
  body.ball(head, [0, 0.005, 0.03], [0.165, 0.155, 0.2], face, { gloss: 1, fine: 20 });
  body.ball(head, [0, -0.018, 0.15], [0.125, 0.1, 0.11], face, { gloss: 1, fine: 18 });
  for (const s of [-1, 1]) {
    body.eye(head, [s * 0.112, 0.092, 0.115], 0.05, [1.0, 0.95, 0.85]);
    body.ball(head, [s * 0.132, -0.03, 0.135], [0.026, 0.018, 0.026], [1.0, 0.2, 0.2], { gloss: 1, fine: 8 }); // røde kinn
    body.ball(head, [s * 0.18, -0.03, -0.07], [0.075, 0.012, 0.05], BLUE, { gloss: 1, fine: 8, turn: [0.3, s * 0.6, -s * 0.4] });
  }
  body.add(head, new THREE.TorusGeometry(0.072, 0.007, 6, 16, 2.2), new THREE.Matrix4().compose(V(0, -0.012, 0.235), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, Math.PI + (Math.PI - 2.2) / 2)), V(1, 1, 1)), [0.25, 0.03, 0.03]);
  return { rings };
}

function hide(bones) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, uNoise: shared.uNoise, uBones: { value: bones } }, transparent: true,
    vertexShader: /* glsl */`
      attribute vec3 paint; attribute vec2 part; uniform highp sampler2D uBones;
      varying vec3 vN, vP, vPaint, vAt; varying float vSun; flat varying float vGloss;
      ${SHADE}
      void main() {
        int b = int(part.x + 0.5) * 4;
        mat4 m = mat4(texelFetch(uBones, ivec2(b, 0), 0), texelFetch(uBones, ivec2(b + 1, 0), 0), texelFetch(uBones, ivec2(b + 2, 0), 0), texelFetch(uBones, ivec2(b + 3, 0), 0));
        vec4 w = m * vec4(position, 1.0);
        vN = mat3(m) * normal; vP = w.xyz; vPaint = paint; vAt = position; vGloss = part.y;
        vSun = reaches(w.xyz + vec3(0.0, 0.15, 0.0), vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vN, vP, vPaint, vAt; varying float vSun; flat varying float vGloss;
      ${DUSTY}
      ${SUNK}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP), c = vPaint;
        if (vGloss < 0.5) c *= 0.72 + 0.56 * texture2D(uNoise, vec2(vAt.x * 5.0 + vAt.y * 4.0, vAt.z * 1.1)).r; // pelsen ligger bakover
        float soft = 0.5 + 0.5 * dot(n, uWay), sun = mix(0.15, 1.0, vSun);
        vec3 light = uSoft * (0.6 + 0.3 * n.y) + uSunny * sun * (0.42 * soft * soft + 0.04) + firesOn(vP, n);
        float wet = vGloss > 1.5 ? 1.6 : vGloss > 0.5 ? 0.28 : 0.0;
        c = pow(c, vec3(1.25));
        vec3 col = c * light + wet * (uSoft + uSunny * sun) * pow(max(dot(reflect(-uWay, n), v), 0.0), 40.0);
        col += c * (uSoft + uSunny * sun) * 0.25 * pow(1.0 - max(dot(n, v), 0.0), 3.0);
        if (vP.y < -0.02) { // under vann: litt blått, og lys som danser
          float dance = texture2D(uNoise, vP.xz * 0.35 + uTime * 0.05).r * texture2D(uNoise, vP.zx * 0.31 - uTime * 0.04).g;
          col = col * vec3(0.85, 1.0, 1.02) + c * uSunny * smoothstep(0.2, 0.5, dance) * 0.25;
        }
        gl_FragColor = vec4(tone(throughAir(sunk(col, vP), vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// --- Fiskene ---

const COATS = [[[1.0, 0.33, 0.03], [1.0, 0.95, 0.85]], [[1.0, 0.75, 0.05], [0.05, 0.25, 0.85]], [[0.05, 0.42, 1.0], [1.0, 0.85, 0.1]], [[1.0, 0.15, 0.4], [1.0, 0.7, 0.75]], [[0.1, 0.85, 0.6], [0.45, 0.15, 0.85]]];

function shoals() {
  const body = new THREE.SphereGeometry(1, 10, 8);
  const [position, normal, kind] = [[], [], []];
  const put = (g, part) => { const f = g.index ? g.toNonIndexed() : g; position.push(...f.attributes.position.array); normal.push(...f.attributes.normal.array); for (let i = 0; i < f.attributes.position.count; i++) kind.push(part); };
  put(body.applyMatrix4(new THREE.Matrix4().makeScale(0.17, 0.33, 0.5)), 0);
  for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.075, 7, 5).translate(s * 0.13, 0.08, 0.3), 2);
  const flat = (points, part) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => [0.8, 0.6, 0]), 3)); put(g, part); };
  flat([[0, 0, -0.42], [0, 0.34, -0.86], [0, 0.0, -0.7], [0, 0, -0.42], [0, 0, -0.7], [0, -0.34, -0.86]], 1);
  flat([[0, 0.28, 0.2], [0, 0.5, -0.2], [0, 0.2, -0.32], [0, -0.28, 0.05], [0, -0.2, -0.3], [0, -0.46, -0.2]], 1);
  const g = new THREE.InstancedBufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['kind', kind, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  const [ring, how, coat, trim] = [[], [], [], []];
  for (let i = 0, n = 0; n < FISH && i < 4000; i++) {
    const [a, far] = [roll(i * 1.3 + 5) * TAU, 0.86 * Math.sqrt(roll(i * 2.1 + 9))];
    const [x, z] = [LAGOON.x + Math.cos(a) * LAGOON.rx * far, LAGOON.z + Math.sin(a) * LAGOON.rz * far];
    const [wide, y] = [0.9 + 1.7 * roll(i * 3.7), -0.32 - 0.75 * roll(i * 4.3)];
    let fine = true;
    for (let k = 0; k < 10; k++) { const [px, pz] = [x + Math.cos(k * TAU / 10) * wide * 1.15, z + Math.sin(k * TAU / 10) * wide * 1.15]; if (ground.at(px, pz) > y - 0.35 || taken(px, pz, 0.2)) fine = false; }
    if (!fine) continue;
    // Fire og fire svømmer sammen.
    const many = 4;
    const c = COATS[Math.floor(n / many) % COATS.length];
    const way = roll(i * 7.1) > 0.5 ? 1 : -1;
    for (let k = 0; k < many && n < FISH; k++, n++) {
      ring.push(x, y + 0.16 * (roll(n * 3) - 0.5), z, wide * (0.8 + 0.25 * roll(n * 5)));
      how.push(a + k * 0.42 * (1 + 0.4 * roll(n)), way * (0.34 + 0.05 * roll(i)), 0.27 + 0.13 * roll(n * 9), roll(n * 11));
      coat.push(...c[0]);
      trim.push(...c[1]);
    }
  }
  for (const [name, list, size] of [['ring', ring, 4], ['how', how, 4], ['coat', coat, 3], ['trim', trim, 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
  g.instanceCount = ring.length / 4;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uWho: { value: V(0, 99, 0) } }, transparent: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float kind; attribute vec4 ring, how; attribute vec3 coat, trim; uniform float uTime; uniform vec3 uWho;
      varying vec3 vN, vP, vCoat, vTrim, vAt; flat varying float vKind;
      void main() {
        float a = how.x + how.y * uTime + 0.25 * sin(uTime * 0.6 + how.w * 40.0), wide = ring.w * (1.0 + 0.12 * sin(uTime * 0.37 + how.w * 60.0));
        vec3 at = ring.xyz + vec3(cos(a) * wide, 0.09 * sin(uTime * 0.9 + how.w * 50.0), sin(a) * wide);
        // De gir deg plass når du kommer.
        vec3 off = at - uWho; float near = length(off);
        at += off / max(near, 0.1) * 0.75 * smoothstep(1.7, 0.2, near) * vec3(1.0, 0.25, 1.0);
        vec3 front = normalize(vec3(-sin(a), 0.0, cos(a))) * sign(how.y), right = cross(vec3(0.0, 1.0, 0.0), front);
        vec3 p = position;
        p.x += 0.13 * sin(uTime * 9.0 + how.w * 90.0 + p.z * 3.5) * smoothstep(0.35, -0.85, p.z);
        vP = at + (right * p.x + vec3(0.0, p.y, 0.0) + front * p.z) * how.z;
        vN = right * normal.x + vec3(0.0, normal.y, 0.0) + front * normal.z;
        vCoat = coat; vTrim = trim; vAt = position; vKind = kind;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vN, vP, vCoat, vTrim, vAt; flat varying float vKind;
      ${DUSTY}
      ${SUNK}
      void main() {
        vec3 n = normalize(vN);
        vec3 c = mix(vCoat, vTrim, smoothstep(0.07, 0.05, abs(vAt.z - 0.12)) + smoothstep(0.06, 0.04, abs(vAt.z + 0.2)));
        if (vKind > 1.5) c = mix(vec3(0.95), vec3(0.01), smoothstep(0.155, 0.17, abs(vAt.x)));
        else if (vKind > 0.5) c = vTrim;
        float dance = texture2D(uNoise, vP.xz * 0.35 + uTime * 0.05).r * texture2D(uNoise, vP.zx * 0.31 - uTime * 0.04).g;
        vec3 col = pow(c, vec3(1.25)) * (uSoft * (0.7 + 0.25 * n.y) + uSunny * (0.22 + 0.14 * n.y + 0.25 * smoothstep(0.2, 0.5, dance)));
        gl_FragColor = vec4(tone(throughAir(sunk(col, vP), vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4; // etter vannflaten, som er 3
  return mesh;
}

// En myk skygge under hvert dyr på land.
function shadows(count) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 place; attribute vec2 shape; varying vec2 vAt; void main() { vAt = position.xz; float c = cos(shape.x), s = sin(shape.x); vec2 p = position.xz * vec2(shape.y, 1.0) * place.w; gl_Position = projectionMatrix * viewMatrix * vec4(place.x + p.x * c + p.y * s, place.y + 0.03, place.z + p.y * c - p.x * s, 1.0); }',
    fragmentShader: 'varying vec2 vAt; void main() { float d = 1.0 - length(vAt); if (d <= 0.0) discard; gl_FragColor = vec4(0.02, 0.025, 0.01, 0.62 * d * d * (3.0 - 2.0 * d)); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  return mesh;
}

// --- Livet deres ---

const dry = (x, z) => ground.at(x, z) > 0.16 && !taken(x, z, 0.7);
// Steder langs vannkanten, på den siden der stranden er. r er hvor langt fra midten av lagunen, der 1 er vannkanten.
function shore(count, r, seed, fits) {
  const out = [];
  for (let i = 0; i < 600 && out.length < count; i++) {
    const a = 0.12 * Math.PI + 0.76 * Math.PI * roll(i * 1.9 + seed);
    const far = r[0] + (r[1] - r[0]) * roll(i * 2.7 + seed);
    const [x, z] = [LAGOON.x + Math.cos(a) * LAGOON.rx * far, LAGOON.z + Math.sin(a) * LAGOON.rz * far];
    if (fits(x, z) && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 1.6)) out.push({ x, z });
  }
  return out;
}

const SEEN_AT = { kapybara: 38, skilpadde: 24, frosk: 18, eel: 30 }; // meter

export class Critters {
  // herd: false er uten kapybaraene, der det er monstre på land.
  constructor(chapter, { herd = true } = {}) {
    const { game, group } = chapter;
    Object.assign(this, { chapter, game, time: 0 });
    const body = new Body();
    const sand = shore(14, [1.12, 1.4], 3, dry);
    const edge = shore(16, [0.99, 1.06], 21, (x, z) => ground.at(x, z) > 0.02 && !taken(x, z, 0.3));
    const make = (kind, shape, list, i, more) => ({ kind, shape, list, x: list[i].x, z: list[i].z, turn: roll(i + 7) * TAU, seed: roll(i * 5 + 2), wait: 3 + 9 * roll(i + 1), walk: 0, look: 0, nod: 0, joy: 0, loved: -HEART, ...more });
    this.animals = [
      ...(herd ? [make('kapybara', capybara(body, true), sand, 0, { size: 1.12, pace: 0.42 }), make('kapybara', capybara(body), sand, 0, { size: 1, pace: 0.4, near: 0, beside: [1.15, 0.2] }), make('kapybara', capybara(body), sand, 0, { size: 0.5, pace: 0.62, near: 0, beside: [-0.75, -0.5] })] : []),
      make('skilpadde', turtle(body), sand, 4, { size: 1.15, pace: 0.13 }), make('skilpadde', turtle(body), sand, 7, { size: 0.8, pace: 0.15 }),
      ...[[0.12, 0.55, 0.06], [0.05, 0.42, 0.5], [0.75, 0.6, 0.05], [0.15, 0.6, 0.12]].map((tint, i) => make('frosk', frog(body, tint), edge, 1 + i * 3, { size: 1.35, pace: 0, hop: null })),
    ];
    for (const a of this.animals) if (a.beside) { a.x += a.beside[0]; a.z += a.beside[1]; }
    this.eel = { ...noodle(body), at: V(LAGOON.x + 4, -0.9, LAGOON.z + 2), turn: 1, tilt: 0, speed: 0.7, wave: 0, goal: null, clock: 0, track: [], loved: -HEART, joy: 0, roll: 0 };
    this.eel.track = Array.from({ length: Math.ceil(LONG / TRACK) + 6 }, (_, i) => this.eel.at.clone().add(V(-Math.sin(1) * i * TRACK, 0, -Math.cos(1) * i * TRACK)));
    this.data = new Float32Array(body.bones * 16);
    this.bones = new THREE.DataTexture(this.data, body.bones * 4, 1, THREE.RGBAFormat, THREE.FloatType);
    this.mesh = new THREE.Mesh(body.geometry(), hide(this.bones));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4; // etter vannflaten, som er 3
    this.fish = shoals();
    this.shade = shadows(this.animals.length);
    group.add(this.mesh, this.fish, this.shade);
    this.update(0.01);
  }

  set(bone, matrix) { matrix.toArray(this.data, bone * 16); }

  // Er en hånd borti dette stedet? På skjermen holder det å stå helt inntil og se på det.
  petted(at, reach) {
    const { game } = this;
    if (game.inVR) return Object.values(game.hands?.() ?? {}).some((h) => h && h.position.distanceTo(at) < reach);
    const to = at.clone().sub(game.head);
    const far = to.length();
    return far < 1.5 && to.divideScalar(far).dot(game.forward) > 0.9;
  }

  love(who, at) {
    who.joy = 1.6;
    if (this.time - who.loved < HEART) return;
    who.loved = this.time;
    play('klappe', at);
    this.chapter.gathering?.marks.show(at.clone().add(V(0, 0.3, 0)), '♥\uFE0E', '#ff7fa0', this.game.head);
    this.game.sound?.from('ping', at.toArray(), { level: 0.4, rate: 1.5 + 0.3 * Math.random(), reach: 2 });
    this.game.shudder?.(0.25, 90);
  }

  update(delta) {
    this.time += delta;
    const { head } = this.game;
    this.fish.material.uniforms.uWho.value.set(head.x, Math.min(head.y, -0.3), head.z);
    this.fish.visible = lagoonAt(head.x, head.z) < 2;
    const eel = this.eel.at;
    this.shade.visible = this.animals.some((a) => this.sees(a));
    this.mesh.visible = this.shade.visible || this.sees(eel);
    this.animals.forEach((a, i) => { this.live(delta, a); this.stand(a, i); });
    this.shade.geometry.attributes.place.needsUpdate = this.shade.geometry.attributes.shape.needsUpdate = true;
    this.swim(delta);
    this.pose();
    this.bones.needsUpdate = true;
  }

  // Dyr som er langt unna eller bak deg, tegnes ikke.
  sees({ x, z, kind = 'eel' }) {
    const { head, forward } = this.game;
    const far = Math.hypot(x - head.x, z - head.z);
    return far < 3 || (far < SEEN_AT[kind] && (x - head.x) * forward.x + (z - head.z) * forward.z > 0.1 * far * Math.hypot(forward.x, forward.z));
  }

  live(delta, a) {
    const { head } = this.game;
    const far = Math.hypot(head.x - a.x, head.z - a.z);
    a.joy = Math.max(0, a.joy - delta);
    if (a.kind === 'frosk') { this.hop(delta, a, far); return; }
    const facing = wrap(Math.atan2(head.x - a.x, head.z - a.z) - a.turn);
    const seen = far < 5 && Math.abs(facing) < 1.7;
    a.look += ((seen ? clamp(facing, -0.75, 0.75) : 0.35 * Math.sin(this.time * 0.3 + a.seed * 30)) - a.look) * Math.min(1, delta * 2.2);
    a.nod += ((a.joy ? -0.28 : seen ? clamp((head.y - ground.at(a.x, a.z) - a.shape.high * a.size) / Math.max(far, 1) * -0.6, -0.4, 0.2) : 0.1 + 0.07 * Math.sin(this.time * 0.5 + a.seed * 9)) - a.nod) * Math.min(1, delta * 2.5);
    a.wait -= delta;
    const lead = a.near === undefined ? null : this.animals[a.near];
    if (lead) a.goal = { x: lead.x + a.beside[0], z: lead.z + a.beside[1] };
    else if (a.wait < 0 && far > 1.6) { a.goal = a.list[Math.floor(Math.random() * a.list.length)]; a.wait = 24 + 30 * Math.random(); }
    // Står du oppå det, går det et lite stykke til siden.
    if (far < 0.55 * a.size + 0.2) { a.x += (a.x - head.x) / Math.max(far, 0.05) * delta * 0.5; a.z += (a.z - head.z) / Math.max(far, 0.05) * delta * 0.5; }
    const { goal } = a;
    const left = goal ? Math.hypot(goal.x - a.x, goal.z - a.z) : 0;
    const go = left > (a.walking ? 0.15 : lead ? 0.8 : 0.3) && !(far < 1.5 && !lead) && !a.joy;
    a.walking = go;
    a.stir = lerp(a.stir ?? 0, go ? 1 : 0, Math.min(1, delta * 4));
    if (!go) return;
    let way = Math.atan2(goal.x - a.x, goal.z - a.z);
    // Rundt brygga og vannet.
    if (!dry(a.x + Math.sin(way) * 0.8, a.z + Math.cos(way) * 0.8)) for (const s of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) if (dry(a.x + Math.sin(way + s) * 0.8, a.z + Math.cos(way + s) * 0.8)) { way += s; break; }
    const off = wrap(way - a.turn);
    a.turn += clamp(off, -1.3 * delta, 1.3 * delta);
    const step = a.pace * a.size ** 0.5 * (Math.abs(off) > 1 ? 0.25 : 1) * delta;
    a.x += Math.sin(a.turn) * step;
    a.z += Math.cos(a.turn) * step;
    a.walk += (step / a.size) * (a.kind === 'kapybara' ? 9 : 26);
  }

  hop(delta, a, far) {
    if (a.leap) {
      const { leap } = a;
      leap.time = Math.min(1, leap.time + delta / leap.long);
      a.x = lerp(leap.from.x, leap.to.x, leap.time);
      a.z = lerp(leap.from.z, leap.to.z, leap.time);
      a.up = 4 * leap.high * leap.time * (1 - leap.time);
      if (leap.time === 1) { a.leap = null; a.up = 0; a.wait = Math.min(a.wait, 0.12); }
      return;
    }
    a.wait -= delta;
    if (a.wait > 0) return;
    if (!a.goal || Math.hypot(a.goal.x - a.x, a.goal.z - a.z) < 0.2) {
      a.goal = null;
      if (far > 1.5 && a.calm > this.time) { a.wait = 0.3; return; }
      const { head } = this.game;
      const next = a.list.filter((p) => { const d = Math.hypot(p.x - a.x, p.z - a.z); return d > 0.5 && d < 7 && Math.hypot(p.x - head.x, p.z - head.z) > 2.2 && !this.animals.some((o) => o !== a && Math.hypot(o.x - p.x, o.z - p.z) < 0.6); });
      a.calm = this.time + 6 + 12 * Math.random();
      if (!next.length) { a.wait = 1; return; }
      a.goal = next[Math.floor(Math.random() * next.length)];
    }
    const [dx, dz] = [a.goal.x - a.x, a.goal.z - a.z];
    const left = Math.hypot(dx, dz);
    const jump = Math.min(left, 0.75);
    a.turn = Math.atan2(dx, dz);
    a.leap = { from: { x: a.x, z: a.z }, to: { x: a.x + dx / left * jump, z: a.z + dz / left * jump }, time: 0, long: 0.34, high: 0.32 };
    a.wait = 0.2;
  }

  // Leddene til et dyr på land.
  stand(a, i) {
    const { shape, size } = a;
    const y = Math.max(ground.at(a.x, a.z), a.kind === 'frosk' ? -0.02 : -0.1);
    const stir = a.stir ?? 0;
    const breath = Math.sin(this.time * (a.kind === 'frosk' ? 5 : 1.6) + a.seed * 40);
    const bob = a.kind === 'kapybara' ? 0.012 * stir * Math.sin(a.walk * 2) : 0;
    // Helningen på bakken, foran og bak.
    const [s, c] = [Math.sin(a.turn), Math.cos(a.turn)];
    const lean = a.kind === 'frosk' ? (a.leap ? -0.5 * (1 - 2 * a.leap.time) : 0) : Math.atan2(ground.at(a.x - s * 0.3, a.z - c * 0.3) - ground.at(a.x + s * 0.3, a.z + c * 0.3), 0.6);
    const root = new THREE.Matrix4().compose(V(a.x, y + (a.up ?? 0) + bob, a.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, a.turn, 0.02 * stir * Math.sin(a.walk), 'YXZ')), V(size, size, size));
    this.set(shape.trunk, root.clone().multiply(new THREE.Matrix4().makeScale(1 + 0.012 * breath, 1 + 0.015 * breath, 1)));
    const part = (at, turn) => root.clone().multiply(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), V(1, 1, 1)));
    if (shape.head !== undefined) this.set(shape.head, part(shape.neck, [a.nod + 0.02 * breath, a.look, a.joy ? 0.12 * Math.sin(this.time * 5) : 0]));
    for (const leg of shape.legs) {
      const swing = a.kind === 'frosk' ? (a.leap ? 1.5 * Math.sin(Math.PI * a.leap.time) : 0) : 0.5 * stir * Math.sin(a.walk + (leg.step > 0 ? 0 : Math.PI));
      this.set(leg.bone, part(leg.at, a.kind === 'skilpadde' ? [0, swing, 0] : [swing, 0, 0]));
    }
    const { place, shape: flat } = this.shade.geometry.attributes;
    const long = size * { kapybara: 0.62, skilpadde: 0.32, frosk: 0.13 }[a.kind];
    place.setXYZW(i, a.x, y, a.z, y < 0.04 && a.kind !== 'frosk' ? 0 : long);
    flat.setXY(i, a.turn, 0.62);
    if (a.kind === 'frosk') return;
    const top = V(a.x + s * 0.1 * size, y + shape.high * size * 0.85, a.z + c * 0.1 * size);
    if (this.game.head.distanceTo(top) < 2 && this.petted(top, PET * Math.max(0.7, size))) this.love(a, top);
  }

  // Er det dypt nok her for ålen?
  wet(x, z, y = -0.5) { return lagoonAt(x, z) < 0.96 && ground.at(x, z) < y - 0.35 && !PIER.some((p) => p.raft && x > p.x0 - 0.3 && x < p.x1 + 0.3 && z > p.z0 - 0.3 && z < p.z1 + 0.3 && y > -0.7); }

  // Den svømmer rundt for seg selv. Er du i vannet, svømmer den sammen med deg, og står du på brygga, kommer den opp og ser på deg.
  swim(delta) {
    const { eel, game } = this;
    const { head } = game;
    const { at } = eel;
    eel.clock += delta;
    eel.joy = Math.max(0, eel.joy - delta);
    const far = Math.hypot(head.x - at.x, head.z - at.z);
    const inside = lagoonAt(head.x, head.z) < 1;
    const with_ = inside && game.swims && !game.trip;
    const watching = !with_ && lagoonAt(head.x, head.z) < 1.12 && head.y < 3 && !game.trip;
    let [fast, bend] = [0.75, 1.1];
    let [x, y, z] = [0, 0, 0];
    if (with_) {
      // Ved siden av deg, aldri rett i ansiktet.
      const a = Math.atan2(at.x - head.x, at.z - head.z) + 0.7;
      const ring = 1.9 + 0.35 * Math.sin(this.time * 0.4);
      [x, y, z] = [head.x + Math.sin(a) * ring, Math.min(-0.3, head.y - 0.15 + 0.35 * Math.sin(this.time * 0.6)), head.z + Math.cos(a) * ring];
      [fast, bend] = [clamp(0.8 + (far - ring) * 0.5, 0.75, 2.3), 2.4];
    } else if (watching && eel.clock % 40 < 16 && far < 16) {
      const back = V(LAGOON.x - head.x, 0, LAGOON.z - head.z).normalize();
      for (let k = 1.6; k < 7; k += 0.5) { [x, z] = [head.x + back.x * k, head.z + back.z * k]; if (this.wet(x, z)) break; }
      y = far < 5 ? 0.02 : -0.5;
      fast = clamp(far * 0.4 - 0.5, 0.12, 1.2);
    } else {
      if (!eel.goal || Math.hypot(eel.goal.x - at.x, eel.goal.z - at.z) < 1 || eel.goal.until < this.time) {
        for (let i = 0; i < 30; i++) {
          const [a, r] = [Math.random() * TAU, 0.8 * Math.sqrt(Math.random())];
          const [gx, gz] = [LAGOON.x + Math.cos(a) * LAGOON.rx * r, LAGOON.z + Math.sin(a) * LAGOON.rz * r];
          if (this.wet(gx, gz, -1)) { eel.goal = { x: gx, z: gz, y: -0.45 - 0.7 * Math.random(), until: this.time + 25 }; break; }
        }
      }
      ({ x, y, z } = eel.goal ?? { x: LAGOON.x, y: -0.8, z: LAGOON.z });
    }
    const flat = Math.hypot(x - at.x, z - at.z);
    let way = Math.atan2(x - at.x, z - at.z);
    if (!this.wet(at.x + Math.sin(way) * 0.9, at.z + Math.cos(way) * 0.9, Math.min(at.y, -0.3))) for (const s of [0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) if (this.wet(at.x + Math.sin(way + s) * 0.9, at.z + Math.cos(way + s) * 0.9, Math.min(at.y, -0.3))) { way += s; break; }
    eel.turn += clamp(wrap(way - eel.turn), -bend * delta, bend * delta);
    eel.tilt += (clamp(Math.atan2(y - at.y, Math.max(flat, 0.8)), -0.6, 0.6) - eel.tilt) * Math.min(1, delta * 2);
    eel.speed += (fast - eel.speed) * Math.min(1, delta * 1.6);
    eel.wave += delta * (1.6 + 3.2 * eel.speed);
    const go = eel.speed * delta;
    const [nx, nz] = [at.x + Math.sin(eel.turn) * Math.cos(eel.tilt) * go, at.z + Math.cos(eel.turn) * Math.cos(eel.tilt) * go];
    if (this.wet(nx, nz, Math.min(at.y, -0.3)) || !this.wet(at.x, at.z, Math.min(at.y, -0.3))) { at.x = nx; at.z = nz; } else eel.turn += 1.6 * delta;
    at.y = clamp(at.y + Math.sin(eel.tilt) * go + (y > -0.1 ? delta * 0.12 : 0), ground.at(at.x, at.z) + 0.22, y > -0.1 ? 0.03 : -0.22);
    const { track } = eel;
    for (let gap = track[1].distanceTo(at); gap > TRACK; gap -= TRACK) { const last = track.pop(); last.lerpVectors(track[1], at, TRACK / gap); track.splice(1, 0, last); }
    track[0].copy(at);
    if (far < 2.2 && this.petted(at, 0.42)) { this.love(eel, at); }
  }

  // Leddene i ålen ligger langs sporet, med en bølge som går bakover.
  pose() {
    const { eel } = this;
    const { track, rings } = eel;
    const lead = track[0].distanceTo(track[1]);
    const spot = (far, out) => { const k = far < lead ? far / Math.max(lead, 1e-4) : 1 + (far - lead) / TRACK; const i = Math.min(track.length - 2, Math.floor(k)); return out.lerpVectors(track[i], track[i + 1], Math.min(1, k - i)); };
    const [a, b, way, right, up, at] = [V(), V(), V(), V(), V(), V()];
    const m = new THREE.Matrix4();
    const points = rings.map((_, i) => {
      const far = (i / (RINGS - 1)) * LONG;
      spot(far, at);
      way.subVectors(spot(Math.max(0, far - 0.12), a), spot(far + 0.12, b));
      right.crossVectors(UP, way).normalize();
      return at.clone().addScaledVector(right, 0.16 * smooth(far, 0.1, 1.6) * Math.sin(eel.wave - far * 3.1));
    });
    points.forEach((p, i) => {
      const [f, k] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      way.subVectors(f, k);
      if (i === 0) way.set(Math.sin(eel.turn), 0.7 * Math.sin(eel.tilt), Math.cos(eel.turn)).lerp(a.subVectors(p, k).normalize(), 0.35);
      way.normalize();
      right.crossVectors(UP, way).normalize();
      up.crossVectors(way, right);
      if (i === 0 && eel.joy) { const w = 0.3 * Math.sin(this.time * 7) * Math.min(1, eel.joy); right.applyAxisAngle(way, w); up.applyAxisAngle(way, w); }
      m.makeBasis(right, up, way).setPosition(p);
      this.set(rings[i], m);
    });
  }

  dispose() {
    for (const o of [this.mesh, this.fish, this.shade]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
    this.bones.dispose();
  }
}
