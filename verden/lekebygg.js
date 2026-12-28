// Slik lekene i den store jungelen ser ut: rennene, stolpene, husken, masta med tauene og skiltene. Hvor de står er i lekekart.js.
// Alt ligger i tre biter, så det koster få tegnekall, og hele gruppa kan skjules mens historien begynner.
import * as THREE from 'three';
import { Pile } from './ruinlys.js';
import { bush, planks, pole } from './villbygg.js';
import { nearest } from './villferdbygg.js';
import { ground } from './villmark.js';
import { BRANCH, LIFTS, PERCH, SIGNS, SLIDES, STANDS, SWING, WHEEL } from './lekekart.js';

const BARK = [0.92, 0.87, 0.78];
const [HONEY, RIM] = [[1.7, 1.15, 0.5], [2.1, 0.62, 0.3]]; // renna er lys, og kanten rød, så banen synes godt mellom trærne
const [HALF, SIDES] = [0.62, 5]; // bredden på renna til hver side, og hvor mange flater den har
const EVERY = 2;                 // så mange punkter på banen går det på hver bit
const V = (...a) => new THREE.Vector3(...a);

function slide(wood, bark, { path, name }) {
  const ring = (i) => {
    const way = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
    const side = V(-way.z, 0, way.x).normalize();
    const up = side.clone().cross(way).normalize();
    if (up.y < 0) up.negate();
    return (k, r = HALF) => { const a = (k / SIDES) * Math.PI; return path[i].clone().addScaledVector(side, -Math.cos(a) * r).addScaledVector(up, HALF - Math.sin(a) * r).toArray(); };
  };
  for (let i = 0; i < path.length - 1; i += EVERY) {
    const [a, b] = [ring(i), ring(Math.min(path.length - 1, i + EVERY))];
    const tone = 0.92 + 0.16 * ((i / EVERY) % 2);
    for (let k = 0; k < SIDES; k++) wood.quad(a(k), b(k), b(k + 1), a(k + 1), HONEY.map((c) => c * tone * (0.75 + 0.25 * Math.abs(k - 2) / 2)));
    for (const k of [0, SIDES]) wood.rod(a(k), b(k), 0.075, RIM, 3);
  }
  // Stolper ned til bakken, og en krybbe renna ligger i.
  for (let i = 12; i < path.length - 4; i += 22) {
    const p = path[i];
    const low = ground.at(p.x, p.z);
    const at = ring(i);
    pole(bark, [p.x, low - 0.4, p.z], [p.x, p.y - 0.15, p.z], 0.17, BARK, 6, { toy: true });
    for (const k of [0.6, SIDES - 0.6]) bark.rod([p.x, p.y - 1, p.z], at(k, HALF + 0.08), 0.08, BARK, 4);
  }
  if (name === 'skog') for (const k of [0, SIDES]) { const [x, y, z] = ring(1)(k); wood.rod([x, y, z], [x, y + 1.1, z], 0.07, RIM, 6); }
}

function lifts(bark, green) {
  for (const s of LIFTS) {
    const [x, y, z] = s.rail;
    // En krokete stamme ved siden av, med en grein ut over der du henger.
    const [dx, dz] = [-Math.sign(s.toss[0]), -Math.sign(s.toss[1])];
    if (s.hung) {
      const t = nearest(x, z);
      const out = V(x - t.x, 0, z - t.z).normalize();
      bark.rod([t.x, y - 1.6, t.z], [x + out.x * 0.5, y + 0.3, z + out.z * 0.5], 0.17, BARK, 5);
      bush(green, [x, y + 0.7, z], 1.2, 5, 7150 + x, 1);
      continue;
    }
    const foot = [x + dx * 1.7, ground.at(x + dx * 1.7, z + dz * 1.7) - 0.4, z + dz * 1.7];
    pole(bark, foot, [foot[0], y - 1.2, foot[2]], 0.3, BARK, 8, { toy: true });
    bark.rod([foot[0], y - 1.4, foot[2]], [x - dx * 0.3, y + 0.3, z - dz * 0.3], 0.19, BARK, 6);
    for (let i = 0; i < 3; i++) bush(green, [foot[0] - dx * 0.6 * i, y - 0.4 + 0.5 * i, foot[2] - dz * 0.6 * i], 1.2, 6, 7100 + i + x, 1);
  }
}

function swing(wood, bark, green) {
  const { x, y, z } = SWING;
  for (const s of [-1, 1]) {
    pole(bark, [x + s * 3.7, ground.at(x + s * 3.7, z) - 0.4, z], [x + s * 3.3, y + 0.5, z], 0.24, BARK, 8, { toy: true });
    bark.rod([x + s * 3.5, y - 1.6, z], [x + s * 1.9, y + 0.1, z], 0.1, BARK, 5);
    bush(green, [x + s * 3.3, y + 0.7, z], 1.1, 7, 7200 + s, 1);
  }
  bark.rod([x - 3.9, y + 0.15, z], [x + 3.9, y + 0.15, z], 0.19, BARK, 8);
  for (const p of STANDS) planks(wood, p, p.x0 * 3 + 640, { tone: 1.1, board: p === BRANCH ? 0.5 : 0.45 });
  const h = PERCH.h0;
  for (const [px, pz] of [[PERCH.x0 + 0.2, PERCH.z0 + 0.3], [PERCH.x1 - 0.2, PERCH.z0 + 0.3], [PERCH.x0 + 0.2, PERCH.z1 - 0.2], [PERCH.x1 - 0.2, PERCH.z1 - 0.2]]) pole(bark, [px, ground.at(px, pz) - 0.3, pz], [px, h + (pz > 55 ? 0.95 : -0.1), pz], 0.12, BARK, 6, { toy: true, top: h - 0.1 });
  for (const px of [PERCH.x0 + 0.2, PERCH.x1 - 0.2]) wood.rod([px, h + 0.85, PERCH.z1 - 0.2], [px, h + 0.05, PERCH.z0 + 0.3], 0.04, HONEY, 5);
  // Greina opp fra leiren hviler på en rund stamme.
  const m = (BRANCH.x0 + BRANCH.x1) / 2;
  bark.rod([m, BRANCH.h1 - 0.35, BRANCH.z1 + 0.3], [m, BRANCH.h0 - 0.3, BRANCH.z0 - 0.4], 0.26, BARK, 8);
}

function mast(bark, wood, green) {
  const { x, z, high } = WHEEL;
  pole(bark, [x, ground.at(x, z) - 0.5, z], [x, high + 0.7, z], 0.26, BARK, 10, { toy: true });
  wood.rod([x, high - 0.28, z], [x, high + 0.28, z], 0.42, RIM, 10);
  wood.rod([x, high + 0.7, z], [x, high + 1.05, z], 0.34, HONEY, 8);
  bush(green, [x, high + 1.1, z], 0.9, 8, 7300, 1);
}

// Skiltene er malt på ett bilde, og hvert av dem bruker sin stripe.
function signs(bark) {
  const [wide, tall] = [512, 160];
  const kinds = [...new Set(SIGNS.map((s) => `${s.words}|${s.arrow}`))];
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: tall * kinds.length });
  const pen = canvas.getContext('2d');
  kinds.forEach((kind, i) => {
    const [words, arrow] = kind.split('|');
    pen.save();
    pen.translate(0, i * tall);
    pen.fillStyle = '#6b3f1f';
    pen.fillRect(0, 0, wide, tall);
    pen.lineWidth = 4;
    for (let k = 0; k < 7; k++) { pen.strokeStyle = k % 2 ? 'rgba(40, 20, 8, .3)' : 'rgba(190, 125, 65, .25)'; pen.beginPath(); for (let x = 0; x <= wide; x += 32) pen.lineTo(x, 12 + k * 23 + 5 * Math.sin(x * 0.013 + k * 2)); pen.stroke(); }
    pen.lineWidth = 12;
    pen.strokeStyle = '#c98f4b';
    pen.strokeRect(6, 6, wide - 12, tall - 12);
    pen.font = '900 82px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#fff1cf';
    pen.fillText(words, wide / 2 - 48, tall / 2 + 6, wide - 160);
    pen.translate(wide - 74, tall / 2);
    if (arrow === 'on') pen.rotate(Math.PI / 2);
    pen.fillStyle = '#ffcf4a';
    pen.beginPath();
    for (const [px, py] of [[0, -46], [38, -2], [15, -2], [15, 44], [-15, 44], [-15, -2], [-38, -2]]) pen.lineTo(px, py);
    pen.fill();
    pen.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const [position, uv, index] = [[], [], []];
  for (const { words, arrow, at: [x, y, z], turn, big = 1 } of SIGNS) {
    const row = kinds.indexOf(`${words}|${arrow}`);
    const [w, h, up] = [0.52 * big, 0.17 * big, 0.85 + 0.17 * big];
    const [ax, az] = [Math.cos(turn), -Math.sin(turn)];
    const [fx, fz] = [Math.sin(turn) * 0.06, Math.cos(turn) * 0.06];
    const k = position.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      position.push(x + ax * w * s + fx, y + up + h * t, z + az * w * s + fz);
      uv.push((s + 1) / 2, 1 - (row + (1 - t) / 2) / kinds.length);
    }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    pole(bark, [x, y - 0.3, z], [x, y + up + h + 0.05, z], 0.05 * big, BARK, 6, { toy: true });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
}

export function buildToys(mats) {
  const [wood, bark, green] = [new Pile(), new Pile(), new Pile()];
  for (const s of SLIDES) slide(wood, bark, s);
  lifts(bark, green);
  swing(wood, bark, green);
  mast(bark, wood, green);
  const plates = signs(bark);
  const group = new THREE.Group();
  const meshes = [wood.mesh(mats.wood), bark.mesh(mats.bark), green.mesh(mats.leaf)];
  group.add(...meshes, plates);
  return { group, casters: meshes.slice(0, 2).map((m) => ({ geometry: m.geometry })) };
}
