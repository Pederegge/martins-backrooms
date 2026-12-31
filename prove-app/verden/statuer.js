// Statuene i Be a statue. Alle er støpt av de samme apene som er med i spillet: figuren stilles i en positur, og punktene regnes ut og fryses.
// En ape som later som, blir støpt på akkurat samme måte, så den eneste forskjellen er at den ikke klarer å være helt stille.
// En positur er { h, L, R }: hodet (sted og retning, sju tall) og hendene (sted, fingrene og tommelen, ni tall), målt fra gulvet midt under apen når den ser mot +z.
import * as THREE from 'three';
import { SIX, loadFigure } from '../monstre/figur.js';
import { PlayerBody } from '../monstre/kropp.js';
import { apeFile } from '../monstre/valgt.js';
import { loadApes } from './ape.js';
import { CELL } from './bane.js';
import { OneCall } from './ettkall.js';
import * as look from './flater.js';
import { Furniture } from './moebler.js';
import { between, gap, pick, shuffled, wrap } from './smaatt.js';
import { GLOBE } from './statuehall.js';

const { shared } = look;
const COARSE = 0.05;      // så store er rutene punktene samles i på statuer langt unna, i meter på apen
const FAR = [3.6, 4.4];  // her bytter de, i meter. To tall, så de ikke hopper fram og tilbake
const TIER = 0;           // hvor mange flater statuene har, se ettkall.js
const BUDGET = 2.5;       // millisekunder i hvert bilde til å støpe
const [WIDE, HIGH] = [0.5, 1.02]; // så mye plass en statue tar når du slår på den, i meter
const FOOT = 0.2;         // så langt fra midten av statuen kroppene stopper
const APART = 1.2;        // og så langt er det mellom to av dem
const STONES = { marmor: 0, sand: 1, bronse: 2, gull: 3 };

const V = (...a) => new THREE.Vector3(...a);
const [p, n, a, b] = [V(), V(), V(), V()];
const [q, turned, bone] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4()];
const UP = V(0, 1, 0);
const clamp = THREE.MathUtils.clamp;

// --- Posituren ---

// Målt fra øynene: til siden (+ er venstre), opp og fram, som deler av høyden på apen. spread er hvor mye en hånd kan ligge fra det stedet.
// Den første er den du står i når du ikke har valgt noen på skjermen. Navnene står i spillet.
export const POSES = [
  { name: 'Calm', L: [0.24, -0.62, 0.1], R: [-0.24, -0.62, 0.1] },
  { name: 'Hero', L: [0.34, -0.42, 0.02], R: [-0.34, -0.42, 0.02], nod: [0.1, 0.25] },
  { name: 'Thinker', L: [0.05, -0.42, 0.24], R: [-0.03, -0.17, 0.22], nod: [-0.2, 0.1] },
  { name: 'Winner', L: [0.3, 0.42, 0.05], R: [-0.3, 0.42, 0.05], nod: [0.2, 0] },
  { name: 'Strong', L: [0.42, 0.08, 0.02], R: [-0.42, 0.08, 0.02] },
  { name: 'Pointer', L: [0.26, -0.5, 0.05], R: [-0.16, -0.05, 0.58] },
  { name: 'Captain', L: [0.26, -0.5, 0.02], R: [-0.14, 0.1, 0.2], nod: [0, 0.2] },
  { name: 'See nothing', L: [0.08, -0.01, 0.22], R: [-0.08, -0.01, 0.22] },
  { name: 'Hear nothing', L: [0.21, 0, 0.03], R: [-0.21, 0, 0.03] },
  { name: 'Hush', L: [0.05, -0.14, 0.22], R: [-0.05, -0.14, 0.22] },
  { name: 'Reach', L: [0.12, 0.52, 0.12], R: [-0.27, -0.5, -0.05], nod: [0.35, 0.1] },
  { name: 'Sleepwalker', L: [0.17, -0.2, 0.52], R: [-0.17, -0.2, 0.52] },
  { name: 'Archer', L: [0.6, -0.12, 0.12], R: [-0.16, -0.12, 0.16], nod: [0, 0.6] },
  { name: 'Dancer', L: [0.44, 0.24, 0.12], R: [-0.44, -0.4, 0.12], nod: [0.05, -0.3], roll: 0.15 },
  { name: 'Sorry', L: [0.42, -0.3, 0.26], R: [-0.42, -0.3, 0.26], nod: [0, 0], roll: 0.22 },
];

// Hodet og hendene i en positur. tall er høyden til øynene, loose hvor mye den kan avvike fra tegningen, og flip bytter side.
export function strike(shape, tall, { loose = 0, flip = false, low = 1 } = {}) {
  const off = () => (loose ? between(-loose, loose) : 0);
  const m = flip ? -1 : 1;
  const [nod, look] = shape.nod ?? [0, 0];
  q.setFromEuler(new THREE.Euler(nod + 1.4 * off(), Math.PI + m * look + 2.6 * off(), m * (shape.roll ?? 0) + off(), 'YXZ'));
  const head = [off() * 0.4, tall * (low - Math.abs(off()) * 0.7), off() * 0.4];
  const hand = (side) => {
    const [x, y, z] = shape[flip ? (side === 'L' ? 'R' : 'L') : side];
    const at = V(m * x + off(), y + off(), z + off()).multiplyScalar(tall).add(a.fromArray(head));
    at.y = Math.max(0.09, at.y);
    const s = side === 'L' ? 1 : -1;
    // Fingrene peker bort fra skulderen, og litt inn.
    const way = at.clone().sub(b.set(s * 0.13 * tall, head[1] - 0.3 * tall, 0)).normalize();
    if (z > 0.15 && z < 0.4 && Math.abs(x) < 0.12) way.set(-s * 0.75, 0.6, 0.12).normalize(); // foran ansiktet
    way.x += off(); way.y += off();
    way.normalize();
    const thumb = V(-s * 0.35, 0.35, 0.9).addScaledVector(way, -way.dot(b.set(-s * 0.35, 0.35, 0.9))).normalize();
    return [...at.toArray(), ...way.toArray(), ...thumb.toArray()];
  };
  return { h: [...head, ...q.toArray()], L: hand('L'), R: hand('R') };
}

// Posituren til noen i spillet. head, turn (kvaternion) og hands er i verden, og floor er gulvet. Svaret har med stedet og retningen den ser.
export function poseOf(head, facing, hands, floor = 0) {
  a.set(0, 0, -1).applyQuaternion(facing);
  b.set(0, 1, 0).applyQuaternion(facing);
  const turn = Math.atan2(a.x - b.x * a.y, a.z - b.z * a.y);
  turned.setFromAxisAngle(UP, -turn);
  const near = (v) => V().copy(v).sub(a.set(head.x, floor, head.z)).applyQuaternion(turned).toArray();
  const way = (v) => V().copy(v).applyQuaternion(turned).toArray();
  const hand = (h) => (h ? [...near(h.position), ...way(h.direction), ...way(h.up)] : null);
  return { x: head.x, z: head.z, turn, pose: { h: [...near(head), ...turned.clone().multiply(facing).toArray()], L: hand(hands.L), R: hand(hands.R) } };
}

// Hvor modig en positur er, fra 0 til 1. Hender høyt oppe og langt ut er tyngst å holde.
export function boldness({ h, L, R }) {
  let sum = 0;
  for (const hand of [L, R]) if (hand) sum += 0.5 * clamp((hand[1] - h[1]) / h[1] + 0.35, 0, 0.7) / 0.7 + 0.35 * clamp(Math.hypot(hand[0], hand[2]) / h[1] - 0.25, 0, 0.4) / 0.4;
  return clamp(sum + 0.6 * clamp(0.85 - h[1] / 0.78, 0, 0.3), 0, 1);
}

// Hvor langt det er mellom to stillinger, der 1 er så mye at noen ser det. Hodet kan svaie litt, for det gjør alle.
export function apart(one, two, { still: [head, hand, turn] }) {
  const far = (s, t) => Math.hypot(s[0] - t[0], s[1] - t[1], s[2] - t[2]);
  const { pose: c } = one;
  const { pose: d } = two;
  let most = Math.hypot(one.x - two.x, c.h[1] - d.h[1], one.z - two.z) / head;
  // Retningen hodet ser, uansett hvordan resten av kroppen er regnet ut.
  const facing = (o) => q.fromArray(o.pose.h, 3).premultiply(turned.setFromAxisAngle(UP, o.turn));
  const was = facing(one).clone();
  most = Math.max(most, was.angleTo(facing(two)) / turn);
  const place = (o, h) => { a.fromArray(h).applyAxisAngle(UP, o.turn); return [a.x + o.x, a.y, a.z + o.z]; };
  for (const side of ['L', 'R']) if (c[side] && d[side]) most = Math.max(most, far(place(one, c[side]), place(two, d[side])) / hand);
  return most;
}

// --- Støpingen ---

// Apen som står modell. Den vises aldri selv, så den trenger ikke noe lys.
const UNLIT = { at: () => new Float32Array(10), strongest: () => [], sources: [] };
class Mould {
  constructor(file, ape) {
    this.ape = ape;
    this.body = new PlayerBody(file, UNLIT, { guest: true, legs: true, ape });
    this.one = OneCall.of(this.body);
    if (!this.one) throw new Error(`${ape} kan ikke støpes`);
    this.one.shape(TIER);
    const { data } = this.one.made[TIER];
    this.data = data;
    this.skeleton = this.one.whole.flesh.skeleton;
    this.bind = this.one.whole.flesh.bindMatrix;
    this.maps = { uMap: this.one.whole.flesh.material.map, uEyes: this.one.whole.eyes?.material.map ?? this.one.whole.flesh.material.map };
    this.mats = this.skeleton.bones.map(() => new Float32Array(12));
    // Det som er likt for alle avstøpninger av denne apen.
    const own = (name, size) => new THREE.BufferAttribute(name, size);
    this.same = { uv: own(data.uv, 2), part: own(data.part, 1), tint: own(data.tint, 3), rest: own(data.position, 3) };
    this.index = new THREE.BufferAttribute(new Uint16Array(data.index), 1);
    this.few = new THREE.BufferAttribute(new Uint16Array(this.fewer(data)), 1);
    this.tall = this.body.height;
  }

  // Færre flater til dem som står langt unna. Punktene er de samme, så bare lista over flater byttes. Øynene får være i fred.
  fewer({ position: at, uv, part, index }) {
    const first = new Map();
    const to = Array.from(part, (kind, i) => {
      if (kind > 2.5 && kind < 3.5) return i;
      const key = [...at.slice(i * 3, i * 3 + 3)].map((v) => Math.round(v / COARSE)).join() + [...uv.slice(i * 2, i * 2 + 2)].map((v) => Math.round(v * 9)).join() + kind;
      if (!first.has(key)) first.set(key, i);
      return first.get(key);
    });
    const out = [];
    for (let k = 0; k < index.length; k += 3) { const [a, b, c] = [to[index[k]], to[index[k + 1]], to[index[k + 2]]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
    return out;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, at] of Object.entries(this.same)) g.setAttribute(name, at);
    g.setIndex(this.index);
    for (const name of ['position', 'normal']) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(this.data.position.length), 3).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(V(0, 0.55, 0), 1.1);
    return g;
  }

  cast({ h, L, R }, geometry) {
    const { body, data, skeleton, bind, mats } = this;
    q.fromArray(h, 3).normalize();
    const hand = (l) => l && { position: V().fromArray(l), direction: V().fromArray(l, 3).normalize(), up: V().fromArray(l, 6).normalize() };
    const hands = Object.fromEntries([['L', hand(L)], ['R', hand(R)]].filter(([, o]) => o));
    body.reset();
    body.pressing = null;
    const head = V().fromArray(h);
    body.update(1, { head, forward: V(0, 0, -1).applyQuaternion(q), upward: V(0, 1, 0).applyQuaternion(q), inVR: true, hands, floor: 0 });
    const { back } = body.mirrored();
    for (let i = 0; i < mats.length; i++) {
      const e = bone.multiplyMatrices(skeleton.bones[i].matrixWorld, skeleton.boneInverses[i]).multiply(bind).elements;
      const m = mats[i];
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = e[c * 4 + r];
    }
    back();
    const { position, normal, skinIndex, skinWeight } = data;
    const [to, way] = [geometry.attributes.position, geometry.attributes.normal];
    const [out, outN] = [to.array, way.array];
    for (let i = 0, k = 0, j = 0; i < position.length; i += 3, k += 4) {
      const [x, y, z, u, v, w] = [position[i], position[i + 1], position[i + 2], normal[i], normal[i + 1], normal[i + 2]];
      let [px, py, pz, nx, ny, nz] = [0, 0, 0, 0, 0, 0];
      for (j = 0; j < 4; j++) {
        const s = skinWeight[k + j];
        if (!s) continue;
        const m = mats[skinIndex[k + j]];
        px += s * (m[0] * x + m[3] * y + m[6] * z + m[9]);
        py += s * (m[1] * x + m[4] * y + m[7] * z + m[10]);
        pz += s * (m[2] * x + m[5] * y + m[8] * z + m[11]);
        nx += s * (m[0] * u + m[3] * v + m[6] * w);
        ny += s * (m[1] * u + m[4] * v + m[7] * w);
        nz += s * (m[2] * u + m[5] * v + m[8] * w);
      }
      out[i] = px; out[i + 1] = py; out[i + 2] = pz;
      outN[i] = nx; outN[i + 1] = ny; outN[i + 2] = nz;
    }
    to.needsUpdate = way.needsUpdate = true;
  }

  dispose() { this.one.dispose(); this.body.dispose(); }
}

// Steinen: marmor med årer, sandstein med korn, bronse med irr i fordypningene, og gull. Tegningen i pelsen og ansiktet er hugget inn.
function stone(maps, kind, six, moon) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { KIND: kind },
    uniforms: { ...shared, uMap: { value: maps.uMap }, uEyes: { value: maps.uEyes }, uOn: { value: six }, uDark: { value: moon }, uGlow: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float part; attribute vec3 tint, rest; varying vec2 vUv; varying float vPart; varying vec3 vRest, vN, vWorld, vTint;
      void main() {
        vUv = uv; vPart = part; vRest = rest; vTint = tint; vN = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uEyes, uNoise; uniform vec3 uOn[6], uDark[6]; uniform vec4 uLevels; uniform float uGlow, uOpen, uFine, uGain;
      varying vec2 vUv; varying float vPart; varying vec3 vRest, vN, vWorld, vTint;
      ${look.FINISH}
      vec3 lamp(vec3 s[6], vec3 d) { vec3 e = d * d; return e.x * (d.x > 0.0 ? s[0] : s[1]) + e.y * (d.y > 0.0 ? s[2] : s[3]) + e.z * (d.z > 0.0 ? s[4] : s[5]); }
      float three(vec3 at, vec3 w) { return dot(vec3(texture2D(uNoise, at.zy).r, texture2D(uNoise, at.xz).g, texture2D(uNoise, at.xy).r), w); }
      void main() {
        vec3 n = normalize(vN), to = cameraPosition - vWorld; float far = length(to); vec3 eye = to / far;
        if (dot(n, eye) < -0.2) n = -n;
        vec3 w = abs(n); w /= w.x + w.y + w.z;
        vec4 skin = vPart > 2.5 ? texture2D(uEyes, vUv) : texture2D(uMap, vUv);
        float tone = vPart > 3.5 ? dot(vTint, vec3(0.33)) : dot(skin.rgb, vec3(0.35, 0.5, 0.15));
        tone = sqrt(clamp(tone, 0.0, 1.0));
        float rough = three(vRest * 1.7, w), fine = uFine > 0.0 ? three(vRest * 9.0 + 0.3, w) : 0.5;
        float low = smoothstep(0.5, 0.0, vRest.y), top = smoothstep(0.35, 0.95, n.y);
        vec3 c; float shine = 0.25, tight = 22.0;
        #if KIND == 0
          float vein = 1.0 - smoothstep(0.0, 0.045, abs(rough - 0.5 + 0.22 * (fine - 0.5)));
          c = mix(vec3(0.60, 0.58, 0.55), vec3(0.95, 0.92, 0.86), tone) * (0.86 + 0.28 * rough);
          c = mix(c, vec3(0.30, 0.28, 0.29), 0.45 * vein); shine = 0.4; tight = 34.0;
        #elif KIND == 1
          c = mix(vec3(0.56, 0.45, 0.32), vec3(0.90, 0.75, 0.55), tone) * (0.78 + 0.44 * fine) * (0.9 + 0.2 * sin(vRest.y * 46.0 + rough * 9.0) * 0.5);
          shine = 0.06;
        #elif KIND == 2
          float green = smoothstep(0.42, 0.62, rough * 0.7 + fine * 0.3 + 0.12 * low - 0.10 * top + 0.12 * (0.6 - tone));
          c = mix(mix(vec3(0.24, 0.14, 0.07), vec3(0.56, 0.34, 0.16), tone), vec3(0.24, 0.44, 0.37) * (0.8 + 0.4 * fine), 0.8 * green);
          shine = mix(1.1, 0.12, green); tight = 26.0;
        #else
          c = mix(vec3(0.42, 0.22, 0.05), vec3(0.95, 0.62, 0.19), tone) * (0.86 + 0.24 * rough); shine = 1.9; tight = 20.0;
        #endif
        // Støv på det som vender opp, og mørkere nederst og innunder.
        #if KIND < 3
          c = mix(c, vec3(0.62, 0.59, 0.54), 0.22 * top * smoothstep(0.35, 0.7, fine));
        #endif
        float nook = (1.0 - 0.38 * low) * (0.68 + 0.32 * smoothstep(-0.9, 0.3, n.y));
        vec3 r = reflect(-eye, n);
        vec3 lit = lamp(uOn, n) * uLevels.x + lamp(uDark, n) * uLevels.y, back = lamp(uOn, r) * uLevels.x + lamp(uDark, r) * uLevels.y;
        float edge = 1.0 - max(dot(n, eye), 0.0);
        vec3 all = (uOn[0] + uOn[1] + uOn[2] + uOn[4] + uOn[5]) * 0.2 * uLevels.x + (uDark[0] + uDark[1] + uDark[2] + uDark[4] + uDark[5]) * 0.2 * uLevels.y;
        vec3 out_ = c * (0.85 * lit + (0.8 + 0.16 * n.y) * all) * nook * 2.05;
        #if KIND > 1
          out_ += c * back * shine * (0.35 + 0.65 * edge) * nook;
        #endif
        out_ += back * shine * (0.05 + 0.5 * edge * edge * edge) * pow(max(r.y, 0.0), tight * 0.12) * (0.6 + 0.8 * fine) * nook * (KIND > 1 ? c * 1.6 : vec3(0.55));
        // Øynene er hugget ut. Kikker den, er de ekte et lite øyeblikk.
        if (vPart > 2.5 && vPart < 3.5) {
          vec3 see = normalize(cameraPosition - vWorld);
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), see));
          float glint = smoothstep(0.965, 0.98, dot(n, normalize(see + vec3(0.0, 0.36, 0.0) + side * 0.26))) + 0.5 * smoothstep(0.982, 0.99, dot(n, normalize(see - vec3(0.0, 0.3, 0.0) - side * 0.2)));
          out_ = mix(out_ * mix(0.45, 1.1, tone), skin.rgb * skin.rgb * (1.3 + 1.6 * dot(lit, vec3(0.33))) + 0.01 + vec3(0.9, 0.86, 0.8) * min(glint, 1.0), uOpen);
        }
        out_ += vec3(1.0, 0.62, 0.22) * uGlow * (0.05 + 0.5 * edge * edge);
        out_ = mix(out_, uFogColour * (0.02 + 0.5 * dot(lit, vec3(0.33))), fogAmount(far));
        gl_FragColor = vec4(finish(out_ * min(uGain, 1.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Jevnere retninger på flatene, for den som er så stor at man ser hver av dem.
function soften(g) {
  g.computeVertexNormals();
  const { position: at, normal } = g.attributes;
  const sums = new Map();
  const key = (i) => `${Math.round(at.getX(i) * 500)},${Math.round(at.getY(i) * 500)},${Math.round(at.getZ(i) * 500)}`;
  for (let i = 0; i < at.count; i++) { const k = key(i); if (!sums.has(k)) sums.set(k, V()); sums.get(k).add(n.fromBufferAttribute(normal, i)); }
  for (const v of sums.values()) v.normalize();
  for (let i = 0; i < at.count; i++) { const v = sums.get(key(i)); normal.setXYZ(i, v.x, v.y, v.z); }
}

// Myke skygger under alle som står der, i ett kall.
class Shadows {
  constructor(group, many) {
    const g = new THREE.InstancedBufferGeometry();
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    g.index = flat.index;
    g.setAttribute('position', flat.attributes.position);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(many * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('place', this.at);
    g.instanceCount = 0;
    this.many = many;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: 'attribute vec3 place; varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(place.x + vAt.x * place.z, 0.014, place.y + vAt.y * place.z, 1.0); }',
      fragmentShader: 'varying vec2 vAt; void main() { float r = length(vAt), a = max(1.0 - r, 0.0); gl_FragColor = vec4(0.03, 0.02, 0.02, 0.72 * a * a + 0.25 * smoothstep(0.55, 0.2, r)); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    group.add(this.mesh);
  }

  lay(places) {
    let i = 0;
    for (const { x, z, big = 0.46 } of places) { if (i >= this.many) break; this.at.setXYZ(i++, x, z, big); }
    this.at.needsUpdate = true;
    this.mesh.geometry.instanceCount = i;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// --- Alle statuene ---

export class Statues {
  constructor(group, bane, light) {
    Object.assign(this, { group, bane, light, list: [], moulds: new Map(), asked: new Map(), todo: new Map(), spots: [], turnOf: 0, clock: 0 });
    this.shadows = new Shadows(group, 64);
    this.steady = [...bane.furniture.boxes];
  }

  // Henter apene som kan støpes. mine er den du er, og others de som er med.
  async load(mine, others) {
    await this.mould(mine, true);
    this.mine = mine;
    this.giant();
    for (const ape of others) await this.mould(ape).catch((error) => console.warn(ape, error));
    this.ready = true;
  }

  // Alle hentes slik vennene hentes, så formen er den samme.
  mould(ape, whole = false) {
    if (!this.asked.has(ape)) this.asked.set(ape, (whole ? loadFigure(apeFile(ape)).catch(() => loadApes(ape)) : loadApes(ape)).then((file) => { if (!this.gone) this.moulds.set(ape, new Mould(file, ape)); }));
    const got = this.asked.get(ape);
    got.catch(() => this.asked.delete(ape));
    return got;
  }

  get apes() { return [...this.moulds.keys()]; }

  // Den store gullapen midt i hallen er apen du har valgt.
  giant() {
    const m = this.moulds.get(this.mine);
    const { x, z } = this.bane.middle;
    const pose = strike({ L: [0.13, 0.42, 0.03], R: [-0.13, 0.42, 0.03], nod: [0.12, 0] }, m.tall);
    const g = m.geometry();
    m.cast(pose, g);
    soften(g);
    const at = g.attributes.position;
    let most = 0;
    for (let i = 0; i < at.count; i++) most = Math.max(most, at.getY(i));
    const size = (GLOBE.y - 0.2 - 0.93) / most;
    this.gold = this.cast(m, g, 'gull', { x, z, y: 0.93, turn: 0, size });
    g.boundingSphere.radius = 1.3;
    this.shine(this.gold);
  }

  cast(mould, geometry, kind, { x, z, y = 0, turn, size = 1 }) {
    const six = SIX.map(() => V());
    const moon = SIX.map(() => V());
    const mesh = new THREE.Mesh(geometry, stone(mould.maps, STONES[kind], six, moon));
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.scale.setScalar(size);
    mesh.name = 'statue';
    this.group.add(mesh);
    return { mesh, six, moon, x, y, z, size };
  }

  // Lyset der den står. Det regnes ut bare når den flytter seg.
  shine(t) {
    const light = this.light();
    if (!light) return;
    SIX.forEach(([nx, ny, nz], i) => {
      const got = light.at(t.x, t.y + 0.6 * t.size, t.z, nx, ny, nz);
      t.six[i].set(got[0], got[1], got[2]);
      t.moon[i].set(got[3], got[4], got[5]);
    });
    t.lightAt = [t.x, t.z];
  }

  // En statue til. fake er hvem den egentlig er: en ape, en venn, 'you', eller ingen. Din egen ser du aldri, for du står inne i den.
  add(ape, { x, z, turn = 0, pose = null, fake = null, size = 1, kind = null }) {
    const t = { ape, x, z, y: 0, turn, pose, fake, size, wide: WIDE * size, deep: WIDE * size, high: HIGH * size, glow: 0, open: 0, tilt: 0, seen: true, kind: kind ?? pick(['marmor', 'marmor', 'sand', 'bronse']) };
    const mould = this.moulds.get(ape) ?? this.moulds.get(this.mine);
    if (fake !== 'you' && mould) {
      Object.assign(t, { mould }, this.cast(mould, mould.geometry(), t.kind, t));
      t.mesh.visible = false; // til den er støpt
      this.shine(t);
      if (pose) this.todo.set(t, pose);
    }
    this.list.push(t);
    return t;
  }

  // Støpes på nytt når det er tid. now er med en gang.
  repose(t, pose, now = false) {
    t.pose = pose;
    if (!t.mesh) return;
    if (now) { this.todo.delete(t); this.make(t, pose); } else this.todo.set(t, pose);
  }

  make(t, pose) {
    t.mould.cast(pose, t.mesh.geometry);
    t.made = true;
  }

  remove(t) {
    this.list = this.list.filter((o) => o !== t);
    this.todo.delete(t);
    if (!t.mesh) return;
    t.mesh.removeFromParent();
    t.mesh.geometry.dispose();
    t.mesh.material.dispose();
  }

  clear() { for (const t of [...this.list]) this.remove(t); }

  // Alle stedene det kan stå noen. De ligger langs veggene og midt på gulvet, med plass til å gå mellom.
  scatter(many = 60) {
    const { bane } = this;
    const doors = [];
    for (const c of bane.inside) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const o = bane.inside.find((k) => k.x === c.x + dx && k.y === c.y + dy);
      if (o && o.room !== c.room && !bane.wallsBetween((c.x + 0.5) * CELL, (c.y + 0.5) * CELL, (o.x + 0.5) * CELL, (o.y + 0.5) * CELL)) doors.push({ x: (c.x + 0.5 + dx / 2) * CELL, z: (c.y + 0.5 + dy / 2) * CELL });
    }
    doors.push({ x: (bane.den.x + 0.5) * CELL, z: bane.den.y * CELL });
    this.spots = [];
    const tries = shuffled([...bane.inside, ...bane.inside, ...bane.inside]);
    for (const c of tries) {
      if (this.spots.length >= many) break;
      const at = { x: (c.x + between(0.08, 0.92)) * CELL, z: (c.y + between(0.08, 0.92)) * CELL };
      if (doors.some((d) => gap(d, at) < 1.25) || this.spots.some((s) => gap(s, at) < APART) || !this.room(at.x, at.z, 0.42)) continue;
      // De ser helst mot midten av hallen eller ut i rommet, men ikke alle.
      const { middle } = bane;
      this.spots.push({ ...at, room: c.room, turn: Math.atan2(middle.x - at.x, middle.z - at.z) + between(-1.5, 1.5) });
    }
    return this.spots;
  }

  // Er det plass til noen her?
  room(x, z, reach) {
    const { bane } = this;
    if (!bane.isInside(x, z)) return false;
    if (this.steady.some((o) => Furniture.distance(o, x, z) < reach)) return false;
    return Array.from({ length: 8 }, (_, i) => i * Math.PI / 4).every((w) => bane.isInside(x + reach * Math.sin(w), z + reach * Math.cos(w)) && !bane.wallsBetween(x, z, x + reach * Math.sin(w), z + reach * Math.cos(w)));
  }

  get vacant() { return this.spots.filter((s) => this.list.every((t) => gap(s, t) > APART * 0.8)); }

  // Et tilfeldig sett av statuer. Kalles med det samme tallet hos alle, se froe.js.
  // apes er slagene de kan være. Med venner er det de samme hos alle.
  furnish(many, learned = [], apes = this.apes) {
    const kinds = [...new Set(apes)].filter((a) => this.moulds.get(a)?.geometry).sort();
    this.clear();
    this.scatter();
    for (const s of shuffled(this.spots).slice(0, many)) { const ape = pick(kinds); this.add(ape, { ...s, pose: this.random(learned, ape), size: between(0.94, 1.06) }); }
  }

  // En positur ingen har stått i før. learned er positurer du har brukt selv, så statuene lærer av deg.
  random(learned = [], ape = this.mine) {
    if (learned.length && Math.random() < 0.4) return pick(learned);
    const { tall } = this.moulds.get(ape) ?? this.moulds.get(this.mine);
    return strike(pick(POSES), tall, { loose: 0.07, flip: Math.random() < 0.5, low: Math.random() < 0.25 ? between(0.72, 0.9) : 1 });
  }

  // I mørket bytter noen av dem positur, og et par står et annet sted når lyset kommer. Da hjelper det ikke å huske rommet.
  shift(much, moved, learned = []) {
    const real = shuffled(this.list.filter((t) => !t.fake));
    const free = shuffled(this.vacant);
    real.slice(0, Math.round(real.length * moved)).forEach((t) => {
      const s = free.pop();
      if (!s) return;
      Object.assign(t, { x: s.x, z: s.z, turn: s.turn });
      this.shine(t);
    });
    for (const t of real.slice(0, Math.round(real.length * much))) this.repose(t, this.random(learned, t.ape));
  }

  // Alle unntatt deg selv er noe man går rundt. Ingen er mer i veien enn de andre, ellers ville det røpet hvem som lever.
  obstruct(on = true) {
    const { bane } = this;
    const boxes = on ? this.list.filter((t) => t.fake !== 'you').map((t) => ({ x: t.x, z: t.z, turn: 0, wide: 2 * FOOT * 0.8, deep: 2 * FOOT * 0.8, high: 0.85, slim: true, open: true })) : [];
    bane.furniture.boxes = [];
    bane.furniture.add([...this.steady, ...boxes]);
  }

  // Statuen strålen fra from treffer først, nærmere enn reach.
  aimed(from, way, reach, but = null) {
    let [best, least] = [null, reach];
    const flat = Math.hypot(way.x, way.z) || 1e-6;
    for (const t of this.list) {
      if (t === but) continue;
      const along = ((t.x - from.x) * way.x + (t.z - from.z) * way.z) / flat;
      if (along < -0.1 || along > least) continue;
      const side = Math.abs((t.x - from.x) * way.z - (t.z - from.z) * way.x) / flat;
      const y = from.y + (way.y / flat) * along;
      if (side > 0.3 * t.size || y < -0.15 || y > t.high + 0.25 || this.bane.wallsBetween(from.x, from.z, t.x, t.z)) continue;
      [best, least] = [t, along];
    }
    return best;
  }

  // others er skyggene til dem som går rundt.
  update(delta, head, others = []) {
    this.clock += delta;
    const start = performance.now();
    for (const [t, pose] of this.todo) {
      this.todo.delete(t);
      this.make(t, pose);
      if (performance.now() - start > BUDGET) break;
    }
    const { list } = this;
    if (this.gold && !this.gold.lightAt) this.shine(this.gold);
    // Et par av dem hvert bilde: kan de ses?
    for (let i = 0; i < Math.min(8, list.length); i++) {
      const t = list[this.turnOf++ % list.length];
      const far = gap(t, head);
      t.seen = far < 2.5 || [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(([dx, dz]) => !this.bane.wallsBetween(head.x, head.z, t.x + dx, t.z + dz));
    }
    for (const t of list) {
      if (!t.mesh) continue;
      const { mesh } = t;
      const { uniforms } = mesh.material;
      mesh.visible = Boolean(t.made && t.seen);
      mesh.position.set(t.x, 0, t.z);
      mesh.rotation.set(t.tilt, t.turn, 0, 'YXZ');
      const away = gap(t, head) > FAR[t.few ? 0 : 1];
      if (away !== Boolean(t.few)) { t.few = away; mesh.geometry.setIndex(away ? t.mould.few : t.mould.index); }
      uniforms.uGlow.value = t.glow;
      uniforms.uOpen.value = t.open;
      if (!t.lightAt || Math.hypot(t.x - t.lightAt[0], t.z - t.lightAt[1]) > 0.25) this.shine(t);
    }
    this.shadows.lay([...list.filter((t) => t.fake !== 'you' && t.seen), ...others]);
  }

  // Et lite bilde av posituren din, nederst i hjørnet på skjermen.
  portrait(camera, pose) {
    const m = this.moulds.get(this.mine);
    if (!m) return;
    if (!this.small) {
      const t = this.small = this.cast(m, m.geometry(), 'marmor', { x: 0, z: 0, turn: 0, size: 0.2 });
      t.six.forEach((v, i) => v.setScalar([0.2, 0.05, 0.3, 0.05, 0.24, 0.06][i]));
      t.moon.forEach((v, i) => v.setScalar([0.1, 0.06, 0.2, 0.05, 0.12, 0.06][i]));
      Object.assign(t.mesh.material, { depthTest: true });
      t.mesh.geometry.boundingSphere.radius = 9;
      t.mesh.frustumCulled = false;
    }
    if (pose !== this.shown) { this.shown = pose; m.cast(pose, this.small.mesh.geometry); }
    const { mesh } = this.small;
    const wide = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    camera.updateMatrixWorld();
    mesh.position.set(0.8 * wide * 0.62, -0.42 * 0.62, -0.62).applyMatrix4(camera.matrixWorld);
    mesh.quaternion.copy(camera.getWorldQuaternion(q)).multiply(turned.setFromAxisAngle(UP, 0.45));
    mesh.scale.setScalar(0.2);
    mesh.visible = true;
  }

  hidePortrait() { if (this.small) this.small.mesh.visible = false; }

  dispose() {
    this.gone = true;
    this.clear();
    for (const t of [this.gold, this.small]) if (t) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); t.mesh.material.dispose(); }
    this.shadows.dispose();
    this.obstruct(false);
    for (const m of this.moulds.values()) m.dispose();
  }
}

export { wrap };
