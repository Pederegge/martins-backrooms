// Tingene i banene for den som utforsker. De ligger litt utenfor veien, og ingen trenger dem for å komme videre.
// Du får tingen når du tar på den, også om du blir tatt rett etterpå. Stormen og arenaen er jakt og kamp hele veien, så der får du den for å klare det, se earnedThere() i oppgaver.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { loose } from './pynt-paa.js';
import { STORY } from './varer.js';

// x og z i meter, og hvor høyt over bakken. Ligger den under tak, er det siste tallet høyden på gulvet.
export const FINDS = {
  'martins-kart': [5.2, 47, 0.7],
  havet: [56.5, 56.5, 0.6],
  bum: [57, 5, 0.7],
  ruinbyen: [19, 110, 0.7, 0],
  oya: [52.8, 26.4, 0.7],
  kopiene: [3, 45, 0.7],
  romskip: [23, 41, 0.7],
};
export const findOf = (map) => STORY.find((g) => g.hidden && g.story === map) ?? null;

// Pelsen fra romskipet, rullet sammen med to reimer rundt. Hårene ligger i rader utover rullen, og i endene ser du hvordan den er rullet.
function roll() {
  const parts = [paint(new THREE.CylinderGeometry(0.098, 0.098, 0.4, 24, 1).rotateZ(Math.PI / 2), '#0d3b30', 0.15)];
  const chance = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
  const [rows, round] = [15, 17];
  for (let r = 0; r < rows; r++) for (let i = 0; i < round; i++) {
    const n = r * round + i, x = (r / (rows - 1) - 0.5) * 0.39 + (chance(n) - 0.5) * 0.016;
    if (Math.abs(Math.abs(x) - 0.11) < 0.017) continue; // under reimene ligger pelsen flat
    const long = 0.075 + 0.03 * chance(n + 500);
    const tuft = new THREE.ConeGeometry(0.02, long, 6, 1).scale(1, 1, 0.55).translate(0, long * 0.4, 0).rotateX(1.12 + 0.3 * chance(n + 900)).rotateZ((chance(n + 200) - 0.5) * 0.5);
    parts.push(paint(tuft.translate(0, 0.096, 0).rotateX(((i + (r % 2) / 2 + chance(n + 70) * 0.4) / round) * Math.PI * 2).translate(x, 0, 0), ['#1b6e57', '#23856a', '#2d9a7a', '#17604c', '#54c79d'][Math.floor(chance(n + 31) * 4.35)], 0.12));
  }
  for (const side of [-1, 1]) {
    const turns = Array.from({ length: 60 }, (_, i) => { const a = i * 0.27, r = 0.012 + 0.082 * (i / 59); return new THREE.Vector3(side * 0.2, Math.cos(a) * r, Math.sin(a) * r); });
    parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(turns), 90, 0.011, 6), '#8fd9bb', 0.1));
    parts.push(paint(new THREE.CylinderGeometry(0.119, 0.119, 0.026, 28, 1, true).rotateZ(Math.PI / 2).translate(side * 0.11, 0, 0), '#6b4426', 0.14));
    for (const edge of [-1, 1]) parts.push(paint(new THREE.TorusGeometry(0.119, 0.0035, 5, 28).rotateY(Math.PI / 2).translate(side * 0.11 + edge * 0.013, 0, 0), '#4a2d18', 0.1));
    parts.push(paint(new THREE.TorusGeometry(0.019, 0.0045, 6, 4).rotateZ(Math.PI / 4).translate(side * 0.11, 0, 0.123), '#c9a24a', 0.05)); // spennen
  }
  return new THREE.Mesh(mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; })), roomPaint());
}

const WIDE = 0.5; // så bred er tingen der den ligger

// Tingen slik den ligger i banen, med midten i null.
export function findMesh(good) {
  const mesh = good.mark ? roll() : loose(good.id);
  mesh.geometry.computeBoundingBox();
  const [mid, size] = [mesh.geometry.boundingBox.getCenter(new THREE.Vector3()), mesh.geometry.boundingBox.getSize(new THREE.Vector3())];
  const holder = new THREE.Group();
  const scale = WIDE / Math.max(size.x, size.y, size.z);
  mesh.scale.setScalar(scale);
  mesh.position.copy(mid).multiplyScalar(-scale);
  holder.add(mesh);
  return holder;
}

// Den synes først når du er i nærheten, og aldri mens det går film.
export const inSight = (quest, item) => !quest.finale && Math.hypot(item.home.x - quest.game.head.x, item.home.z - quest.game.head.z) < 20;
