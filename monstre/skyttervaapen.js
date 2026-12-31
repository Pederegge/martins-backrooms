// Det skytterne i arenaen holder i hendene, og det de skyter: buen av bein, pila, pistolen, rakettkasteren, raketten og steinen av lava. Se skyttere.js.
// Alt peker mot minus z, og hånden er i origo.
import * as THREE from 'three';
import { BRIGHT, Craft, DULL, LEATHER, LIGHT, SMOOTH, STEEL, coarse, leaf, paint, ring, sweep } from './smie.js';
import { crafted, launcherCraft, rocketCraft } from './vaapenformer.js';
import { blasterMesh } from './blaster.js';
import { throwable } from './kastevaapen.js';

const [BONE, OLD, BLOOD, GUT] = [[0.62, 0.53, 0.37], [0.3, 0.23, 0.15], [0.34, 0.035, 0.03], [0.5, 0.4, 0.27]];
const HIGH = 0.05;                 // så høyt over hånden ligger pila
export const REST = 0.17;          // så langt bak hånden er strengen i ro
export const LONGEST = 0.46;       // og så langt dras den
const TIP = [0.74, 0.17];          // der strengen sitter, høyt og bak
const V = (...n) => new THREE.Vector3(...n);

// Hver lem er et ribbein som er spleiset med et horn, og de er ikke like.
const RIB = [[0.03, -0.004, 0.017, 0.021], [0.12, -0.034, 0.0155, 0.023], [0.24, -0.066, 0.017, 0.0185], [0.36, -0.066, 0.0175, 0.0155], [0.45, -0.036, 0.0135, 0.0135]];
const HORN = [[0.39, -0.062, 0.017, 0.018], [0.5, -0.012, 0.0165, 0.0165], [0.61, 0.066, 0.013, 0.013], [0.7, 0.138, 0.0085, 0.009], [0.79, 0.18, 0.0015, 0.0015]];

function bowCraft(k) {
  for (const m of [1, -1]) {
    k.put(SMOOTH, sweep(RIB, m, { sides: 9, ridge: 0.2 }), BONE);
    k.put(SMOOTH, sweep(m > 0 ? HORN : HORN.map(([y, z, w, t], i) => [y - 0.012 * i, z - 0.006 * i, w * 1.08, t * 1.08]), m, { sides: 9, ridge: 0.1 }), m > 0 ? OLD : [0.2, 0.15, 0.1]);
    // Senene som holder ribbeinet og hornet sammen, og riller i hornet.
    for (let i = 0; i < 6; i++) k.put(DULL, ring(0.0215 - 0.0006 * i, 0.0032), i % 2 ? GUT : LEATHER, { at: [0, m * (0.385 + 0.013 * i), -0.062 + 0.004 * i], turn: [m * (0.25 + 0.07 * Math.sin(i * 2.3)), 0, 0.08 * Math.sin(i * 3.1)] });
    for (let i = 0; i < 5; i++) k.put(SMOOTH, ring(0.0178 - 0.0014 * i, 0.0022), OLD, { at: [0, m * (0.5 + 0.034 * i), -0.012 + 0.024 * i], turn: [m * 0.62, 0, 0] });
    // Taggene på ryggen.
    for (const [y, z, long] of [[0.16, -0.062, 0.042], [0.24, -0.086, 0.055], [0.32, -0.088, 0.04]]) k.put(SMOOTH, new THREE.ConeGeometry(0.0085, long, 6), BONE, { at: [0, m * y, z - long * 0.3], turn: [-1.2 * m, 0, 0] });
    // En fille og en fjær som henger.
    k.put(DULL, leaf(0.15, 0.016, 0.0014).rotateX(Math.PI), BLOOD, { at: [0.016, m * 0.4 - 0.01, -0.05], turn: [0.1, 0.5 * m, 0.14] });
  }
  k.put(DULL, new THREE.CylinderGeometry(0.0215, 0.0215, 0.13, 12), LEATHER, { size: [0.95, 1, 1.2] });
  for (let i = 0; i < 7; i++) k.put(DULL, ring(0.0225, 0.0026), i % 3 ? [0.2, 0.11, 0.065] : GUT, { at: [0, -0.06 + i * 0.02, 0], turn: [0.17, 0, 0], size: [0.95, 1, 1.2] });
  // En liten hodeskalle over grepet, med lys i øynene.
  k.put(SMOOTH, new THREE.SphereGeometry(0.021, 10, 8), BONE, { at: [0, 0.088, -0.03], size: [0.9, 1.05, 1.1] });
  k.put(SMOOTH, new THREE.SphereGeometry(0.012, 8, 6), BONE, { at: [0, 0.07, -0.042], size: [0.9, 0.8, 1.1] });
  for (const s of [-1, 1]) k.put(LIGHT, new THREE.SphereGeometry(0.0048, 6, 5), [0.25, 0.7, 1], { at: [s * 0.0085, 0.09, -0.0495] });
}

// Strengen er to tråder fra tuppene og inn til midten. Midten er den som dras.
function stringOf() {
  const g = new THREE.BufferGeometry();
  const at = [];
  for (const m of [1, -1]) for (const [x, z] of [[0.0022, 0], [0, 0.0022]]) {
    const [a, b, c, d] = [[-x, m * TIP[0], TIP[1] - z], [x, m * TIP[0], TIP[1] + z], [x, HIGH, REST + z], [-x, HIGH, REST - z]];
    at.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

function arrowCraft(k) {
  k.put(SMOOTH, new THREE.CylinderGeometry(0.0052, 0.0044, 0.8, 7).rotateX(Math.PI / 2), OLD, { at: [0, 0, 0] });
  k.put(SMOOTH, leaf(0.13, 0.021, 0.0056, 0).rotateX(-Math.PI / 2), BONE, { at: [0, 0, -0.38] });
  for (const s of [-1, 1]) k.put(SMOOTH, leaf(0.05, 0.008, 0.003, 0).rotateX(-Math.PI / 2), BONE, { at: [s * 0.008, 0, -0.375], turn: [0, -s * 2.5, 0] });
  for (let i = 0; i < 4; i++) k.put(DULL, ring(0.0072, 0.002).rotateX(Math.PI / 2), GUT, { at: [0, 0, -0.375 + 0.009 * i] });
  for (let i = 0; i < 3; i++) k.put(DULL, leaf(0.15, 0.026, 0.0012).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2 + i * 2.094), i ? BLOOD : [0.62, 0.56, 0.46], { at: [0.006 * Math.cos(i * 2.094 + 1.57), 0.006 * Math.sin(i * 2.094 + 1.57), 0.35] });
}

const made = {};
const once = (name, build) => (made[name] ??= build());

// Lemmene bøyes og strengen dras i shaderen, så hele buen er ett kall. uDraw er fra 0 til 1.
function bend(material) {
  material.uniforms.uDraw = { value: 0 };
  material.vertexShader = material.vertexShader.replace('void main() {', /* glsl */`uniform float uDraw; attribute float line;
    vec3 bowed(vec3 p) {
      float far = max(abs(p.y) - 0.1, 0.0), side = sign(p.y), a = uDraw * 0.5 * smoothstep(0.0, 0.7, far);
      vec2 q = vec2(far, p.z); q = vec2(q.x * cos(a) - q.y * sin(a) * 0.6, q.y * cos(a) + q.x * sin(a));
      return far > 0.0 ? vec3(p.x, side * (0.1 + q.x), q.y) : p;
    }
    void main() { vec3 own = line > 0.5 ? position + vec3(0.0, 0.0, ${LONGEST.toFixed(3)} * uDraw) : bowed(position);`)
    .replace('modelMatrix * vec4(position, 1.0)', 'modelMatrix * vec4(own, 1.0)');
  return material;
}

export function boneBow() {
  const geometry = once('bue', () => {
    const k = new Craft();
    coarse(() => bowCraft(k));
    const string = stringOf();
    k.put(SMOOTH, string, [0.72, 0.68, 0.56]);
    const g = k.geometry();
    const n = g.attributes.position.count;
    const line = new Float32Array(n);
    for (let i = n - string.attributes.position.count; i < n; i++) line[i] = g.attributes.position.getZ(i) < TIP[1] + 0.004 && Math.abs(g.attributes.position.getY(i)) < 0.2 ? 1 : 0;
    g.setAttribute('line', new THREE.BufferAttribute(line, 1));
    return g;
  });
  const material = bend(paint({ wake: 0.4 }));
  const root = new THREE.Mesh(geometry, material);
  root.frustumCulled = false;
  const nocked = arrow();
  root.add(nocked);
  // drawn er hvor langt strengen er dratt, og on om det ligger en pil på den.
  const pose = (drawn, on) => {
    material.uniforms.uDraw.value = drawn;
    material.uniforms.uWake.value = 0.4 + drawn;
    nocked.visible = on;
    nocked.position.set(0.012, HIGH, REST + LONGEST * drawn - 0.42);
  };
  pose(0, true);
  return { root, nocked, pose, dispose: () => material.dispose() };
}

const skin = () => once('stoff', () => paint({ wake: 0.4 }));
const shape = (name, build, far = true) => once(name, () => crafted(build, { far }).geometry());
const mesh = (g, m = skin()) => Object.assign(new THREE.Mesh(g, m), { frustumCulled: false });
export function arrow() { return mesh(shape('pil', arrowCraft)); }
export function rocket() { return mesh(shape('rakett', rocketCraft)); }
export function launcher() { const root = mesh(shape('kaster', launcherCraft)); return { root, dispose() {} }; }
export function pistol() {
  const model = blasterMesh({ still: true }); // delene er sydd sammen, for du ser den på avstand
  model.slide.removeFromParent();
  const [orb, blob] = model.root.children.slice(0, 2);
  blob.removeFromParent();
  // charge er hvor mye den har ladet, og kick rett etter et skudd.
  const charge = (much, kick, time) => {
    model.uniforms.uTime.value = time;
    model.uniforms.uCharge.value = much;
    model.uniforms.uHot.value = Math.max(0.5 * much, kick);
    model.uniforms.uFlash.value = Math.max(0, kick - 0.6);
    orb.visible = much > 0.05;
    orb.material.uniforms.uSize.value = 0.13 * much;
    orb.material.uniforms.uTime.value = time;
  };
  orb.material.uniforms.uColour.value.set(1, 0.3, 0.08);
  return { root: model.root, charge, dispose() { orb.material.dispose(); } };
}
export const boulder = () => Object.assign(throwable('lava'), { frustumCulled: false });
