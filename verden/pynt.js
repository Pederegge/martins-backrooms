// Det hver av vennene har på seg, så du kjenner dem igjen. Blir en venn borte, er det dette som ligger igjen.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { figureUniforms, litMaterial } from '../monstre/figur.js';

const paint = (g, colour) => {
  const { r, g: green, b } = new THREE.Color(colour);
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  const { count } = flat.attributes.position;
  flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [r, green, b][i % 3]), 3));
  return flat;
};

// Rundt halsen er kroppen smalere fra side til side enn man tror. Alt er i meter på en ape i full størrelse.
const THINGS = {
  // Et gammelt skjerf med knute foran. Ligger det på bakken, ligger endene flatt utover.
  scarf(lying) {
    const parts = [paint(new THREE.TorusGeometry(0.135, 0.038, 7, 22).rotateX(Math.PI / 2 - 0.12).scale(1, 0.85, 0.95), '#a8412c')];
    parts.push(paint(new THREE.SphereGeometry(0.036, 8, 6).translate(0.03, -0.02, 0.15), '#8f3424'));
    for (const [x, turn, long] of [[0.0, -0.22, 0.17], [0.06, 0.25, 0.13]]) parts.push(paint(new THREE.CylinderGeometry(0.018, 0.04, long, 6).scale(1, 1, 0.35).translate(0, -long / 2, 0).rotateZ(turn).rotateX(lying ? -1.5 : -0.18).translate(x, -0.03, 0.155), '#a8412c'));
    return parts;
  },
  // En oransje blomst ved øret.
  flower() {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push(paint(new THREE.SphereGeometry(0.036, 8, 5).scale(1, 1.3, 0.3).translate(0, 0.05, 0).rotateX(0.25).rotateZ((i * Math.PI) / 3), i % 2 ? '#e8842c' : '#f09a3c'));
    parts.push(paint(new THREE.SphereGeometry(0.024, 8, 6).scale(1, 1, 0.6).translate(0, 0, 0.012), '#5b3216'));
    for (const s of [-1, 1]) parts.push(paint(new THREE.SphereGeometry(0.04, 7, 5).scale(0.5, 1.4, 0.16).translate(0, -0.07, -0.012).rotateZ(s * 0.8), '#4f7a34'));
    return parts;
  },
  // Hatten på et eikenøtt, med stilk.
  acorn() {
    const parts = [paint(new THREE.SphereGeometry(0.155, 16, 7, 0, 2 * Math.PI, 0, Math.PI * 0.46).scale(1, 0.72, 1), '#7a5230')];
    parts.push(paint(new THREE.TorusGeometry(0.15, 0.019, 6, 20).rotateX(Math.PI / 2).translate(0, 0.012, 0), '#5f3d22'));
    parts.push(paint(new THREE.CylinderGeometry(0.012, 0.02, 0.09, 6).rotateZ(-0.35).translate(0.016, 0.14, 0), '#4c3019'));
    return parts.map((g) => g.scale(1.38, 1.5, 1.38));
  },
  // Hjemmelagde briller av ståltråd og tre. Det ene glasset er sprukket.
  glasses() {
    const parts = [];
    for (const s of [-1, 1]) {
      parts.push(paint(new THREE.TorusGeometry(0.078, 0.011, 7, 26).rotateY(s * 0.16).translate(s * 0.09, 0, 0), '#c79a5c'));
      parts.push(paint(new THREE.CylinderGeometry(0.007, 0.007, 0.17, 5).rotateX(Math.PI / 2).rotateY(s * -0.3).translate(s * 0.19, 0.012, -0.09), '#8a6a3f'));
    }
    parts.push(paint(new THREE.TorusGeometry(0.016, 0.008, 6, 10, Math.PI).translate(0, 0.006, 0.006), '#8a6a3f'));
    for (const [turn, long, y] of [[0.5, 0.12, 0.012], [-0.75, 0.08, -0.018]]) parts.push(paint(new THREE.BoxGeometry(0.004, long, 0.002).rotateZ(turn).rotateY(0.16).translate(0.096, y, 0), '#dfe6e2'));
    return parts;
  },
  // Radioen til Pip, laget av det han fant: en trekasse, en blikkboks til høyttaler, knapper og en bøyd antenne.
  radio() {
    const parts = [paint(new THREE.BoxGeometry(0.34, 0.2, 0.13).translate(0, 0.1, 0), '#8a5a34')];
    parts.push(paint(new THREE.BoxGeometry(0.36, 0.018, 0.15).translate(0, 0.205, 0), '#6b4326'), paint(new THREE.BoxGeometry(0.36, 0.018, 0.15).translate(0, 0.006, 0), '#6b4326'));
    parts.push(paint(new THREE.CylinderGeometry(0.072, 0.072, 0.03, 22).rotateX(Math.PI / 2).translate(-0.075, 0.105, 0.072), '#b9b2a2'), paint(new THREE.CylinderGeometry(0.06, 0.06, 0.006, 22).rotateX(Math.PI / 2).translate(-0.075, 0.105, 0.088), '#2d2b28'));
    for (let i = -2; i < 3; i++) parts.push(paint(new THREE.BoxGeometry(0.1, 0.005, 0.004).translate(-0.075, 0.105 + i * 0.019, 0.093), '#b9b2a2'));
    parts.push(paint(new THREE.BoxGeometry(0.12, 0.045, 0.012).translate(0.085, 0.145, 0.067), '#f2c66a'), paint(new THREE.BoxGeometry(0.004, 0.04, 0.004).translate(0.1, 0.145, 0.075), '#a02c1c'));
    for (const x of [0.055, 0.12]) parts.push(paint(new THREE.CylinderGeometry(0.02, 0.023, 0.028, 14).rotateX(Math.PI / 2).translate(x, 0.07, 0.076), '#b3552e'));
    parts.push(paint(new THREE.CylinderGeometry(0.004, 0.005, 0.2, 6).translate(0, 0.1, 0).rotateZ(-0.25).translate(0.13, 0.21, 0), '#c9c4b8'), paint(new THREE.CylinderGeometry(0.003, 0.004, 0.14, 6).translate(0, 0.07, 0).rotateZ(-0.95).translate(0.18, 0.4, 0), '#c9c4b8'));
    return parts;
  },
  // Trekuler på en snor, med en grønn stein foran.
  beads() {
    const parts = [];
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * 2 * Math.PI;
      const front = (1 + Math.cos(a)) / 2; // den henger lavest foran
      parts.push(paint(new THREE.SphereGeometry(i ? 0.024 : 0.038, 7, 5).translate(0.15 * Math.sin(a), -0.07 * front ** 2, 0.14 * Math.cos(a) + 0.02 * front), i ? ['#c49a63', '#8a5f35'][i % 2] : '#5fae8a'));
    }
    return parts;
  },
};

// Hvor det sitter: knokkelen, stedet målt fra den, og hvor mye det er vridd.
const WORN = {
  scarf: ['Bryst', [0, 0.2, 0.0], [0, 0, 0]],
  beads: ['Bryst', [0, 0.2, 0.0], [0, 0, 0]],
  flower: ['Hode', [0.155, 0.285, 0.1], [-0.35, 0.65, -0.35]],
  acorn: ['Hode', [0, 0.3, -0.02], [-0.2, 0, 0.1]],
  glasses: ['Hode', [0, 0.13, 0.238], [0, 0, 0]],
};
// Så høyt over bakken ligger det når det er mistet, og hvor mye det er vridd da.
const LYING = { scarf: [0.05, [0.05, 0, 0]], beads: [0.03, [0, 0, 0]], flower: [0.04, [-1.3, 0, 0]], acorn: [0.02, [0, 0, 0.12]], glasses: [0.09, [-0.5, 0, 0.12]], radio: [0, [0, 0, 0]] };

const shapes = new Map();
function shape(kind, lying = false) {
  const name = `${kind}${lying}`;
  if (!shapes.has(name)) shapes.set(name, mergeGeometries(THINGS[kind](lying)));
  return shapes.get(name);
}

// figure er figuren det skal lyses opp sammen med. Formen deles, så bare materialet må kastes.
const make = (kind, figure, lying) => new THREE.Mesh(shape(kind, lying), litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), figure.uniforms));

// Tar det på.
export function wear(chimp, kind) {
  const [bone, place, turn] = WORN[kind];
  const mesh = make(kind, chimp.figure);
  mesh.position.set(...place);
  mesh.rotation.set(...turn);
  mesh.frustumCulled = false;
  chimp.figure.bones[bone].add(mesh);
  if (kind !== 'glasses') chimp.worn = mesh; // brillene blir med den som blir tatt
  return mesh;
}

// Det samme, men løst. lamp er lyset det skal ha, fra 0 til 1.
export function keepsake(kind, lamp = 0.6) {
  const [up, turn] = LYING[kind];
  const lit = new THREE.Vector3(1, 0.95, 0.88).multiplyScalar(lamp);
  const uniforms = figureUniforms();
  uniforms.uSix.value.forEach((v, i) => v.copy(lit).multiplyScalar(i === 2 ? 1.15 : i === 3 ? 0.4 : 0.8));
  const mesh = make(kind, { uniforms }, true);
  mesh.rotation.set(...turn);
  mesh.position.y = up;
  const root = new THREE.Group();
  root.add(mesh);
  return root;
}
