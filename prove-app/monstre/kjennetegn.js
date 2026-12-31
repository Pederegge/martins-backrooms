// Det Bo, Kiki og Pip alltid har på kroppen: slitt teip rundt hendene til Bo, armbånd og et plaster på kneet til Kiki, og verktøybeltet til Pip.
// Alt er én form som følger skjelettet, så hver av dem koster ett kall, og det sitter likt på vennene, på kopiene og på deg når du er en av dem.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { litMaterial } from './figur.js';

export const MARKS = 'Kjennetegn'; // navnet på formen
const [SKIN, PLASTIC, BRASS, LEATHER, DARK, GREEN] = ['#ffd45e', '#e0452f', '#e0b957', '#a56a35', '#5a3519', '#5f8a4a'];
const V = (...a) => new THREE.Vector3(...a);
const cylinder = (...a) => new THREE.CylinderGeometry(...a);
const box = (...a) => new THREE.BoxGeometry(...a);

const paint = (g, colour) => {
  const { r, g: green, b } = new THREE.Color(colour);
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [r, green, b][i % 3]), 3));
  return g;
};
const matrix = (at, turn) => new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1));

// Delene, som [knokkel, former, plassen på knokkelen, og leddet formene går over]. wrist er hvor lang underarmen er, og langs armen er y.
const PARTS = {
  // Stripene ligger litt skjevt over hverandre, og bøyer seg med håndleddet.
  bo(wrist) {
    const strip = (i) => paint(cylinder(1.03, 1, 0.031, 18, 1, true).scale(0.095 + 0.003 * (i % 2), 1, 0.096 + 0.003 * (i % 2)).rotateX(0.10 * (i % 2 ? 1 : -1)).rotateZ(0.07 * (i % 3 - 1)).translate(0, wrist - 0.085 + i * 0.021, 0), i % 2 ? '#efe3c8' : '#bda57c');
    return ['L', 'R'].map((side) => [`Underarm${side}`, [0, 1, 2, 3, 4, 5, 6].map(strip), null, { to: `Hånd${side}`, from: wrist - 0.03, full: wrist + 0.04 }]);
  },
  kiki(wrist, legs) {
    const ring = (colour, i, tilt) => paint(new THREE.TorusGeometry(0.057 - 0.002 * i, 0.0095, 6, 16).rotateX(Math.PI / 2).rotateZ(tilt).translate(0, wrist - 0.062 - i * 0.022, 0), colour);
    const parts = [
      ['UnderarmL', ['#2fb3a2', '#ffd24a', '#8a5cf0'].map((c, i) => ring(c, i, 0.12 * (i - 1)))],
      ['UnderarmR', ['#ffd24a', '#ff7a3c', '#2fb3a2'].map((c, i) => ring(c, i, i ? 0.1 : -0.1))],
    ];
    if (legs) {
      const patch = (w, h, colour, out) => paint(new THREE.SphereGeometry(0.058 + out, 12, 4, Math.PI / 2 - w / 2, w, Math.PI / 2 - h / 2, h), colour);
      const dots = [-0.16, 0, 0.16].flatMap((a) => [-0.12, 0.12].map((b) => paint(new THREE.SphereGeometry(0.0028, 5, 4).translate(0.065 * Math.sin(a), 0.065 * b, 0.065 * Math.cos(a)), '#e08a3a')));
      parts.push(['LeggL', [patch(2.1, 0.62, SKIN, 0.004), patch(0.75, 0.60, '#fff8e4', 0.0065), ...dots], KNEE]);
    }
    return parts;
  },
  pip() {
    const [w, d] = [0.168, 0.158];
    const on = (a, g, y = 0, out = 0.012) => g.rotateY(a).translate((w + out) * Math.sin(a), y, (d + out) * Math.cos(a));
    const parts = [paint(new THREE.TorusGeometry(1, 0.1, 6, 28).rotateX(Math.PI / 2).scale(w, 0.26, d), '#7a4a26')];
    parts.push(paint(on(0, box(0.072, 0.060, 0.016)), BRASS), paint(on(0, box(0.044, 0.032, 0.022)), '#7a4a26'));
    for (const [a, colour] of [[0.80, LEATHER], [-0.80, GREEN], [1.5, GREEN], [-1.5, LEATHER]]) {
      parts.push(paint(on(a, box(0.088, 0.094, 0.050), -0.022, 0.026), colour), paint(on(a, box(0.094, 0.034, 0.058), 0.022, 0.026), DARK));
      parts.push(paint(on(a, new THREE.SphereGeometry(0.0085, 6, 5), 0.004, 0.056), '#ecd083'));
    }
    // En skrutrekker og en nøkkel stikker opp av den ene lomma.
    parts.push(paint(on(0.68, cylinder(0.014, 0.014, 0.080, 8), 0.080, 0.026), PLASTIC), paint(on(0.94, cylinder(0.006, 0.006, 0.10, 6), 0.085, 0.026), '#cfcfcf'), paint(on(0.94, box(0.030, 0.022, 0.012), 0.135, 0.026), '#cfcfcf'));
    // Ledninger henger i buer mellom lommene.
    for (const [a, b, colour, low] of [[-0.72, -0.1, PLASTIC, -0.055], [-0.86, -0.02, '#3f8fd0', -0.082], [0.10, 0.72, '#f0c23a', -0.060]]) {
      const points = [a, a + (b - a) * 0.3, a + (b - a) * 0.7, b].map((t, i) => V((w + 0.040) * Math.sin(t), i % 3 ? low : 0.02, (d + 0.046) * Math.cos(t)));
      parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, 0.0062, 5), colour));
    }
    return [['Hofte', parts, WAIST]];
  },
};
// Hvor plasteret og beltet sitter, målt fra knokkelen: stedet og vridningen.
const KNEE = matrix([-0.0043, -0.0016, 0.0095], [1.9774, -0.2747, 0.5053]);
const WAIST = matrix([0, 0.2081, 0.004], [0.06, 0, 0.05]);

const shapes = new Map();
function shape(ape, legs, { bones, boneInverses }) {
  const name = ape === 'kiki' && legs ? 'kiki med plaster' : ape;
  if (shapes.has(name)) return shapes.get(name);
  const indexOf = (bone) => bones.findIndex((b) => b.name === bone);
  const home = (bone) => boneInverses[indexOf(bone)].clone().invert();
  const wrist = V().setFromMatrixPosition(home('UnderarmL')).distanceTo(V().setFromMatrixPosition(home('HåndL')));
  const g = mergeGeometries(PARTS[ape](wrist, legs).flatMap(([bone, parts, seat, joint]) => parts.map((part) => {
    if (seat) part.applyMatrix4(seat);
    const { position } = part.attributes;
    const [index, weight] = [new Uint16Array(position.count * 4), new Float32Array(position.count * 4)];
    for (let i = 0; i < position.count; i++) {
      const over = joint ? THREE.MathUtils.smoothstep(position.getY(i), joint.from, joint.full) : 0;
      index.set([indexOf(bone), joint ? indexOf(joint.to) : 0], i * 4);
      weight.set([1 - over, over], i * 4);
    }
    part.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    part.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    return part.applyMatrix4(home(bone));
  })));
  shapes.set(name, g);
  return g;
}

// Setter det på en figur. Har ape ingenting eget, skjer det ingenting. Uten bein er det heller ikke noe plaster.
export function mark(figure, ape, legs) {
  const body = PARTS[ape] && figure.meshes.find((m) => m.isSkinnedMesh && m.skeleton.bones.some((b) => b.name === 'Hofte'));
  if (!body) return;
  const form = shape(ape, legs, body.skeleton);
  if (figure.meshes.some((m) => m.name === MARKS && m.userData.form === form)) return;
  unmark(figure);
  const from = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(form, litMaterial(from, figure.uniforms));
  mesh.name = MARKS;
  Object.assign(mesh.userData, { original: from, form });
  mesh.frustumCulled = false;
  body.parent.add(mesh);
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
  mesh.scale.copy(body.scale);
  mesh.bind(body.skeleton, body.bindMatrix);
  figure.meshes.push(mesh);
}

function unmark({ meshes }) {
  const i = meshes.findIndex((m) => m.name === MARKS);
  if (i < 0) return;
  meshes[i].removeFromParent();
  meshes[i].material.dispose();
  meshes.splice(i, 1);
}

// Under en hel drakt fra butikken er det ikke plass til det.
export function covered(figure, on) { for (const m of figure.meshes) if (m.name === MARKS) m.visible = !on; }
