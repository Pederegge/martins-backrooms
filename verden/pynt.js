// Det hver av vennene har på seg, så du kjenner dem igjen. Blir en venn borte, er det dette som ligger igjen.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { figureUniforms, litMaterial } from '../monstre/figur.js';
import { banana, slab } from './laptop.js';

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
    // Slitt i endene, og lappet med en gul bit.
    const hang = lying ? -1.5 : -0.18;
    for (const [x, turn, long] of [[0.0, -0.22, 0.17], [0.06, 0.25, 0.13]]) for (let i = -2; i < 3; i++) parts.push(paint(new THREE.CylinderGeometry(0.0045, 0.0018, 0.055 + (i % 2 ? 0.018 : 0), 4).translate(i * 0.014, -long - 0.022 - 0.006 * ((i * i) % 3), 0).rotateZ(turn).rotateX(hang).translate(x, -0.03, 0.155), i % 2 ? '#8f3424' : '#c25a40'));
    parts.push(paint(new THREE.BoxGeometry(0.034, 0.034, 0.006).rotateZ(0.2).translate(0, -0.10, 0.016).rotateZ(-0.22).rotateX(hang).translate(0, -0.03, 0.155), '#d9a441'));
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
  // Hjemmelagde briller av det Pip fant: to ulike ringer, teip på midten, og en sprekk i det ene glasset.
  glasses() {
    const parts = [];
    for (const s of [-1, 1]) {
      const colour = s > 0 ? '#9a5a2a' : '#4f8a86';
      parts.push(paint(new THREE.TorusGeometry(0.106, 0.0165, 7, 26).scale(1, 1.04, 1).rotateY(s * 0.16).translate(s * 0.127, 0, 0), colour));
      parts.push(paint(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 5).rotateX(Math.PI / 2).rotateY(s * 0.12).translate(s * 0.231, 0.012, -0.10), colour));
    }
    parts.push(paint(new THREE.BoxGeometry(0.04, 0.042, 0.036).rotateZ(0.12).translate(0, 0.01, 0.014), '#efe6cf'));
    for (const [turn, long, y] of [[0.5, 0.15, 0.016], [-0.75, 0.10, -0.024]]) parts.push(paint(new THREE.BoxGeometry(0.004, long, 0.002).rotateZ(turn).rotateY(0.16).translate(0.135, y, 0), '#dfe6e2'));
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
  // Laptopen til Pip på ryggen, lukket, med klistremerker på lokket og en rem over hver skulder. Den er med fra første stund, så du kjenner den igjen når den er stjålet.
  laptop() {
    const back = -0.205;
    const parts = [paint(slab(0.42, 0.3, 0.03, 0.026).rotateY(Math.PI).translate(0, 0.1, back), '#3a3f4a'), paint(slab(0.425, 0.305, 0.03, 0.005).translate(0, 0.1, back - 0.012), '#1b1e25')];
    parts.push(paint(banana().scale(1.5, 1.5, 1).rotateY(Math.PI).translate(0, 0.11, back - 0.0285), '#ffd84a'));
    parts.push(paint(new THREE.CircleGeometry(0.03, 20).rotateY(Math.PI).translate(0.14, 0.02, back - 0.0285), '#ff4f7b'), paint(new THREE.CircleGeometry(0.024, 6).rotateY(Math.PI).translate(-0.145, 0.19, back - 0.0285), '#4df3ff'));
    parts.push(paint(new THREE.PlaneGeometry(0.09, 0.028).rotateZ(0.25).rotateY(Math.PI).translate(-0.12, 0.01, back - 0.0285), '#7dffa0'));
    for (const s of [-1, 1]) {
      const path = [[0.12, 0.23, back + 0.01], [0.13, 0.27, -0.09], [0.135, 0.245, 0.06], [0.135, 0.12, 0.15], [0.15, -0.02, 0.07], [0.14, -0.04, back + 0.01]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z));
      parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 26, 0.012, 6), '#7a4f2c'));
    }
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
  glasses: ['Hode', [0, 0.131, 0.262], [0, 0, 0]],
  laptop: ['Bryst', [0, 0, 0], [0, 0, 0]],
};
// Vennene har hver sin kropp, så det de alltid har på seg, er tilpasset den. Det siste er hvor mye større det er.
const FITS = {
  bo: { scarf: [[0, 0.205, 0.04], [0.40, 0.62, 0], [1.35, 1.2, 1.5]] },
  kiki: { flower: [[0.175, 0.300, 0.115], [-0.35, 0.65, -0.35], [1.2, 1.2, 1.2]] },
  pip: { acorn: [[0, 0.345, -0.03], [-0.12, 0, 0.12], [1.12, 1.12, 1.12]], glasses: [[0, 0.085, 0.275], [0.16, 0, 0], [0.84, 0.84, 0.84]] }, // brillene har sklidd ned på nesa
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
  const [bone, usual, way] = WORN[kind];
  const [place, turn, big = [1, 1, 1]] = FITS[chimp.ape]?.[kind] ?? [usual, way];
  const mesh = make(kind, chimp.figure);
  mesh.position.set(...place);
  mesh.rotation.set(...turn);
  mesh.scale.set(...big);
  mesh.frustumCulled = false;
  chimp.figure.bones[bone].add(mesh);
  if (!['glasses', 'laptop'].includes(kind)) chimp.worn = mesh; // brillene og laptopen blir med den som blir tatt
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

// Skjerfet ligger ikke knyttet, men slengt utover gulvet i en bue, med striper og frynser i endene.
function looseScarf() {
  const [long, wide, rows, columns] = [0.62, 0.075, 34, 5];
  const position = [];
  const colour = [];
  const index = [];
  const tones = ['#9c3b28', '#c9a878', '#7d2c1f'].map((c) => new THREE.Color(c));
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const s = (t - 0.5) * long * 1.7;
    const [cx, cz, turn] = [s * 0.8, 0.13 * Math.sin(t * 5.2), Math.atan2(0.13 * 5.2 * Math.cos(t * 5.2), long * 1.36)];
    const end = t < 0.06 || t > 0.94;
    for (let i = 0; i <= columns; i++) {
      const u = i / columns - 0.5;
      const w = wide * (0.8 + 0.25 * Math.sin(t * 11)) * 2;
      const y = 0.012 + 0.028 * Math.abs(Math.sin(t * 9 + u * 5)) + (end ? -0.008 : 0.012 * Math.cos(u * 9 + t * 4));
      position.push(cx - Math.sin(turn) * u * w, Math.max(0.006, y), cz + Math.cos(turn) * u * w);
      const tone = end ? tones[i % 2 ? 1 : 0] : tones[Math.floor(t * 17) % 5 === 2 ? 1 : i === 0 || i === columns ? 2 : 0];
      colour.push(tone.r, tone.g, tone.b);
      if (i < columns && j < rows && !(end && i % 2)) {
        const k = j * (columns + 1) + i;
        index.push(k, k + 1, k + columns + 1, k + 1, k + columns + 2, k + columns + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Tingen slik den ligger på bakken.
export function lying(kind, big = 1) {
  const root = keepsake(kind, 0.38);
  const [mesh] = root.children;
  if (kind === 'scarf') { mesh.geometry = looseScarf(); mesh.position.y = 0; mesh.rotation.set(0, 0, 0); }
  root.scale.setScalar(big);
  return root;
}
