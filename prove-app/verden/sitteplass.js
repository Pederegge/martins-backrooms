// Sittegruppa på toppen av trærne: fire saccosekker på et teppe helt ute på kanten av paviljongen, vendt mot solnedgangen.
// Her sitter vennene dine når UFO-en kommer, her slutter historien, og her blir de sittende etterpå. Den blå er din.
import * as THREE from 'three';
import { CLOTH, KIND } from './ruinlys.js';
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
const V = (...a) => new THREE.Vector3(...a);

// Et sted sett fra deg: så langt til høyre, og så langt fram mot sola.
export const spot = (right, ahead = 0) => ({ x: MIDDLE.x - SUN.z * right + SUN.x * ahead, z: MIDDLE.z + SUN.x * right + SUN.z * ahead });
export const seat = (name) => spot(...SEATS[name]);
export const seatOf = ({ who }) => seat(who.name.toLowerCase());

// En saccosekk: rund og tung nederst, med en grop å sitte i og en høyere rygg bak.
const RIPPLES = 9;                              // folder rundt
const BRIGHT = 0.95;
const plush = (r, low) => (x, y, z) => {
  const back = smooth(-z, 0, 0.9);
  const dent = 0.16 * smooth(y, 0.5, 1) * (1 - back);
  const high = y > 0 ? y * (0.42 + (low ? 0.12 : 0.62) * back) - dent : -0.26 * Math.sqrt(1 - (1 + y) ** 2);
  const a = Math.atan2(x, z);
  const side = 1 - Math.abs(y);
  const fold = 1 + (0.022 * Math.sin(a * RIPPLES + 2 * y) + 0.012 * Math.sin(a * 17 - 5 * y)) * side;
  return [x * r * fold, (high + 0.26) * r, z * r * fold - (y > 0 ? 0.12 * r * back * y : 0)];
};
// Sekken legges i haugen med sømmer rundt og over, en knapp i gropa og en hank bak. Fargen er mørkere i foldene og nederst, så den ser myk ut.
// Alle punktene peker på hjørnet av trebildet, ellers blir årringene synlige som trapper. Akkurat null, for ellers blir det støy i relieffet, se rich i dagslys.js.
export function bag(pile, r, low, matrix, tint, { around = 40, rings = 22, sewn = true } = {}) {
  const form = plush(r, low);
  const put = (g, colour) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 1.6, uv.getY(i) * r * 0.8);
    const first = pile.tint.length;
    const own = g.attributes.position.array.slice();
    pile.as(CLOTH).add(g, matrix, tint);
    for (let i = 0; i < own.length; i += 3) { const k = colour(own[i] / r, own[i + 1] / r, own[i + 2] / r); for (let c = 0; c < 3; c++) pile.tint[first + i + c] = tint[c] * k * BRIGHT + (c ? 0 : CLOTH * KIND); }
  };
  const g = new THREE.SphereGeometry(1, around, rings);
  const at = g.attributes.position;
  const shade = [];
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const crease = Math.sin(Math.atan2(x, z) * RIPPLES + 2 * y) * (1 - Math.abs(y));
    shade.push((0.62 + 0.38 * smooth(y, -0.5, 0.25)) * (1 + 0.13 * crease) * (1 - 0.16 * smooth(y, 0.8, 1)));
    at.setXYZ(i, ...form(x, y, z));
  }
  g.computeVertexNormals();
  let n = 0;
  put(g, () => shade[n++]);
  if (!sewn) return;
  const seam = (points, wide, closed, k) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...form(...p))), closed), closed ? 48 : 26, wide, 5, closed), () => k);
  seam(Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * 2 * Math.PI; return [Math.sin(a) * 1.004, 0.02, Math.cos(a) * 1.004]; }), 0.011, true, 1.45); // kanten rundt
  for (let k = 0; k < 6; k++) { // og sømmene opp mot knappen
    const a = ((k + 0.5) / 6) * 2 * Math.PI;
    seam(Array.from({ length: 12 }, (_, i) => { const b = 0.03 + (i / 11) * 1.42; return [Math.sin(a) * Math.cos(b) * 1.004, Math.sin(b) * 1.004, Math.cos(a) * Math.cos(b) * 1.004]; }), 0.006, false, 0.55);
  }
  const top = V(...form(0, 1, 0));
  put(new THREE.SphereGeometry(0.03, 12, 8).scale(1, 0.5, 1).translate(top.x, top.y + 0.004, top.z), () => 1.6);
  const [from, to] = [form(-0.16, 0.42, -0.89), form(0.16, 0.42, -0.89)];
  put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(...from), V(0, from[1] + 0.09, from[2] - 0.12), V(...to)), 12, 0.013, 6), () => 0.6);
}

// Legger sekkene, teppet og et lite bord med kokosnøtter i haugen med det som er av tre, så det ikke koster et eget tegnekall.
export function lounge(wood) {
  const turn = new THREE.Matrix4().makeRotationY(FACING);
  for (const [name, r, tint] of BAGS) {
    const { x, z } = seat(name);
    bag(wood, r, name === 'me', turn.clone().setPosition(x, FLOOR + 0.02, z), tint);
  }
  const on = (r, a, y) => { const p = spot(r, a); return [p.x, FLOOR + y, p.z]; };
  const RUG = [[3, 0.75, 0.4], [3.2, 2.6, 1.9], [0.5, 1.5, 1.7]];
  for (let i = 0; i < 9; i++) { // striper på tvers
    const [a, b] = [-0.85 + i * 0.18, -0.85 + (i + 1) * 0.18];
    wood.as(CLOTH).quad(on(-1.35, a, 0.02), on(2.55, a, 0.02), on(2.55, b, 0.02), on(-1.35, b, 0.02), RUG[i % 3]);
  }
  for (const [a, way] of [[-0.85, -1], [0.77, 1]]) for (let i = 0; i < 44; i++) { // frynser i begge ender
    const r = -1.33 + (i / 43) * 3.86;
    wood.as(CLOTH).rod(on(r, a, 0.022), on(r + 0.012 * Math.sin(i * 5), a + way * (0.085 + 0.02 * Math.sin(i * 3)), 0.012), 0.008, RUG[(i >> 1) % 3], 3);
  }
  const table = spot(0.55, 0.82);
  wood.tube([table.x, FLOOR, table.z], [table.x, FLOOR + 0.16, table.z], 0.2, [1.3, 0.95, 0.6], 14, 0.24);
  for (const [r, a] of [[0.47, 0.8], [0.64, 0.86]]) { const p = spot(r, a); wood.add(new THREE.SphereGeometry(0.065, 10, 8), new THREE.Matrix4().makeTranslation(p.x, FLOOR + 0.21, p.z), [0.75, 0.5, 0.3], 0.3); }
}
