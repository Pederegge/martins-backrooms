// Sittegruppa på toppen av trærne: fire saccosekker på et teppe helt ute på kanten av paviljongen, vendt mot solnedgangen.
// Her sitter vennene dine når UFO-en kommer, her slutter historien, og her blir de sittende etterpå. Den blå er din.
import * as THREE from 'three';
import { SET } from './toppdogn.js';
import { DECKS } from './toppkart.js';

const FLOOR = DECKS[4][4];
export const MIDDLE = { x: 55.47, z: 20.98 };   // plassen din
const flat = Math.hypot(SET[0], SET[2]);
export const SUN = { x: SET[0] / flat, z: SET[2] / flat }; // dit dere ser
export const FACING = Math.atan2(SUN.x, SUN.z);
export const SEATS = { kiki: [-0.86, 0], me: [0, 0], bo: [1.1, 0], pip: [2.05, 0] }; // så langt til høyre for deg, og så langt fram
export const SOFT = 0.17;                       // så høyt over plankene sitter du i en av dem
const BAGS = [['kiki', 0.46, [3.1, 1.75, 0.35]], ['me', 0.44, [0.5, 1.5, 3.2]], ['bo', 0.56, [0.75, 1.9, 0.7]], ['pip', 0.44, [2.9, 0.75, 0.5]]]; // hvor stor hver av dem er, og fargen
const smooth = THREE.MathUtils.smoothstep;

// Et sted sett fra deg: så langt til høyre, og så langt fram mot sola.
export const spot = (right, ahead = 0) => ({ x: MIDDLE.x - SUN.z * right + SUN.x * ahead, z: MIDDLE.z + SUN.x * right + SUN.z * ahead });
export const seat = (name) => spot(...SEATS[name]);
export const seatOf = ({ who }) => seat(who.name.toLowerCase());

// En saccosekk: rund og tung nederst, med en grop å sitte i og en høyere rygg bak.
export function bag(r, low, around = 20, rings = 14) {
  const g = new THREE.SphereGeometry(1, around, rings);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const back = smooth(-z, 0, 0.9);
    const dent = 0.16 * smooth(y, 0.5, 1) * (1 - back);
    const high = y > 0 ? y * (0.52 + (low ? 0.12 : 0.62) * back) - dent : y * 0.16;
    const fold = 1 + 0.03 * Math.sin(Math.atan2(x, z) * 7) * (1 - Math.abs(y));
    at.setXYZ(i, x * r * fold, (high + 0.16) * r, z * r * fold - (y > 0 ? 0.12 * r * back * y : 0));
  }
  g.computeVertexNormals();
  return g;
}

// Legger sekkene, teppet og et lite bord med kokosnøtter i haugen med det som er av tre, så det ikke koster et eget tegnekall.
export function lounge(wood) {
  const turn = new THREE.Matrix4().makeRotationY(FACING);
  for (const [name, r, tint] of BAGS) {
    const { x, z } = seat(name);
    wood.add(bag(r, name === 'me'), turn.clone().setPosition(x, FLOOR + 0.02, z), tint, 0.004);
  }
  const on = (r, a, y) => { const p = spot(r, a); return [p.x, FLOOR + y, p.z]; };
  const RUG = [[3, 0.75, 0.4], [3.2, 2.6, 1.9], [0.5, 1.5, 1.7]];
  for (let i = 0; i < 9; i++) { // striper på tvers
    const [a, b] = [-0.85 + i * 0.18, -0.85 + (i + 1) * 0.18];
    wood.quad(on(-1.35, a, 0.02), on(2.55, a, 0.02), on(2.55, b, 0.02), on(-1.35, b, 0.02), RUG[i % 3], null, 0.004);
  }
  const table = spot(0.55, 0.82);
  wood.tube([table.x, FLOOR, table.z], [table.x, FLOOR + 0.16, table.z], 0.2, [1.3, 0.95, 0.6], 14, 0.24);
  for (const [r, a] of [[0.47, 0.8], [0.64, 0.86]]) { const p = spot(r, a); wood.add(new THREE.SphereGeometry(0.065, 10, 8), new THREE.Matrix4().makeTranslation(p.x, FLOOR + 0.21, p.z), [0.75, 0.5, 0.3], 0.3); }
}
