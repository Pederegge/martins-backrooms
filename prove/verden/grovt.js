// Apene er noe av det tyngste i jungelen. Litt unna ser man ikke forskjell på dem og de samme med færre flater, så da byttes det.
// Streken rundt dem trenger aldri alle flatene. Punktene er de samme, og det er bare trekantene mellom dem som er færre.
import * as THREE from 'three';
import { LIGHT } from './svake.js';

const FINE = [34, 20, 64]; // punkter som ligger tettere enn så mange deler av høyden, slås sammen: litt unna, langt unna, og store ting man ser hele tiden
const PATCH = 14;        // men bildet på huden og lyset beholdes der det er sømmer. Det er delt i så mange ruter hver vei
const AWAY = [4.4, 11];  // så langt unna byttes det, i meter
const SLACK = 0.6;       // og så mye nærmere må de komme før det byttes tilbake
const made = FINE.map(() => new WeakMap());

export function coarse(geometry, level = 0) {
  if (made[level].has(geometry)) return made[level].get(geometry);
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const cell = Math.max(size.x, size.y, size.z) / FINE[level];
  const { index, attributes } = geometry;
  const { position, uv, normal } = attributes;
  // spot er punktet alle i samme rute flyttes til, og kept det som tegnes. Det er flere av dem i en rute der det er en søm, men de står samme sted, så det blir ingen sprekker.
  const [spots, firsts] = [new Map(), new Map()];
  const [spot, kept] = [new Uint32Array(position.count), new Uint32Array(position.count)];
  const first = (map, key, i) => { if (!map.has(key)) map.set(key, i); return map.get(key); };
  // Dottene i pelsen er små nok fra før, og skal være hele. De ligger etter kroppen, se dotter.js.
  const { base = index.count, body = position.count } = geometry.userData;
  for (let i = body; i < position.count; i++) spot[i] = kept[i] = i;
  for (let i = 0; i < body; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v / cell)).join();
    spot[i] = first(spots, at, i);
    const skin = [uv ? uv.getX(i) * PATCH : 0, uv ? uv.getY(i) * PATCH : 0, normal ? normal.getZ(i) * 0.9 : 0].map(Math.round).join();
    kept[i] = first(firsts, `${at} ${skin}`, i);
  }
  const list = [];
  for (let i = 0; i < base; i += 3) {
    const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const [a, b, c] = three.map((n) => spot[n]);
    if (a !== b && b !== c && c !== a) list.push(...three.map((n) => kept[n]));
  }
  const few = list.length;
  for (let i = base; i < index.count; i++) list.push(index.getX(i));
  const g = new THREE.BufferGeometry();
  if (base < index.count) g.userData = { base: few, body };
  for (const [name, a] of Object.entries(attributes)) {
    if (!['position', 'skinIndex', 'skinWeight', '_strek'].includes(name)) { g.setAttribute(name, a); continue; }
    const moved = a.clone();
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) moved.setComponent(i, k, a.getComponent(spot[i], k));
    g.setAttribute(name, moved);
  }
  g.setIndex(list);
  g.boundingSphere = geometry.boundingSphere;
  g.boundingBox = geometry.boundingBox;
  made[level].set(geometry, g);
  return g;
}

const lined = (m) => / strek$/.test(m.name);
function put(m, level) {
  if (!m.isMesh || !m.geometry.index) return;
  m.userData.fine ??= m.geometry;
  m.geometry = level ? coarse(m.userData.fine, level - 1) : m.userData.fine;
}

// Streken rundt din egen kropp. Kalles hvert bilde, men gjør bare noe når figuren er ny.
const drawn = new WeakSet();
export function outline(figure) {
  if (!figure || drawn.has(figure)) return;
  drawn.add(figure);
  for (const m of figure.meshes) if (lined(m)) put(m, 1);
}

// Kalles hvert bilde. chimps er apene, og eye er der du ser fra.
export function thin(chimps, eye) {
  for (const chimp of chimps) {
    if (!chimp?.root?.visible) continue;
    const far = Math.hypot(chimp.x - eye.x, chimp.z - eye.z, (chimp.ground ?? eye.y) + 0.7 - eye.y);
    const now = chimp.coarse ?? 0; // 0 er alle flatene
    const want = AWAY.filter((d, i) => far > d - (now > i ? SLACK : 0)).length;
    if (want === chimp.coarse) continue;
    chimp.coarse = want;
    for (const m of chimp.figure.meshes) if (/^(Hodet|Kropp)(?!_)/.test(m.name)) put(m, lined(m) ? Math.max(1, want) : want);
  }
}

const FOES = LIGHT ? 3 : 6.5;        // monstrene er større enn apene, så de byttes litt lenger unna
// Det samme for monstrene. Tenner, øyne og klør er som før, for det er dem man ser i mørket.
export function thinFoes(foes, eye) {
  for (const foe of foes) {
    const { figure, root } = foe;
    if (!figure || !root.visible) continue;
    const { x, z } = root.position;
    const want = Math.hypot(x - eye.x, z - eye.z) > FOES - (foe.coarse ? SLACK : 0);
    if (want === foe.coarse) continue;
    foe.coarse = want;
    for (const m of figure.meshes) if (m.isSkinnedMesh && m.geometry.index?.count > 9000) { m.userData.fine ??= m.geometry; put(m, want ? 1 : 0); }
  }
}
