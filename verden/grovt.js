// Hodet på en ape er mer enn halvparten av det som tegnes av den. Litt unna ser man ikke forskjell på det og et med færre flater,
// så da byttes det. Punktene er de samme, det er bare trekantene mellom dem som er færre, så det koster nesten ikke minne.
import * as THREE from 'three';

const FINE = 34;         // punkter som ligger tettere enn så mange deler av høyden, slås sammen
const PATCH = 14;        // men ikke over sømmene i bildet på huden, som er delt i så mange ruter hver vei
const [AWAY, BACK] = [4.6, 4]; // så langt unna byttes det, og så nær byttes det tilbake
const made = new WeakMap();

export function coarse(geometry) {
  if (made.has(geometry)) return made.get(geometry);
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const cell = Math.max(size.x, size.y, size.z) / FINE;
  const { position, uv, normal } = geometry.attributes;
  const { index } = geometry;
  const first = new Map();
  const same = new Uint32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i) / cell, position.getY(i) / cell, position.getZ(i) / cell, uv ? uv.getX(i) * PATCH : 0, uv ? uv.getY(i) * PATCH : 0, normal ? normal.getZ(i) * 0.9 : 0].map(Math.round).join();
    if (!first.has(key)) first.set(key, i);
    same[i] = first.get(key);
  }
  const list = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [same[index.getX(i)], same[index.getX(i + 1)], same[index.getX(i + 2)]];
    if (a !== b && b !== c && c !== a) list.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
  g.setIndex(list);
  g.boundingSphere = geometry.boundingSphere;
  g.boundingBox = geometry.boundingBox;
  made.set(geometry, g);
  return g;
}

// Kalles hvert bilde. chimps er apene, og eye er der du ser fra.
export function thin(chimps, eye) {
  for (const chimp of chimps) {
    if (!chimp?.root?.visible) continue;
    const far = Math.hypot(chimp.x - eye.x, chimp.z - eye.z, (chimp.ground ?? eye.y) + 0.7 - eye.y);
    const want = chimp.coarse ? far > BACK : far > AWAY;
    if (want === Boolean(chimp.coarse)) continue;
    chimp.coarse = want;
    for (const m of chimp.figure.meshes) {
      if (!/^(Hodet|Kropp)/.test(m.name) || !m.geometry.index) continue;
      if (want) { m.userData.fine = m.geometry; m.geometry = coarse(m.geometry); }
      else if (m.userData.fine) { m.geometry = m.userData.fine; m.userData.fine = null; }
    }
  }
}
