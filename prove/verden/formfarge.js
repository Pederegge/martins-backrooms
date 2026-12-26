// Farger en form punkt for punkt, så mange deler kan tegnes i én omgang. Brukes av hattene, lekene og det du kan kjøpe i butikken.
import * as THREE from 'three';

// Farger formen. Litt ujevnt, så det ser ut som stoff og ikke plast.
export function paint(g, colour, uneven = 0.12) {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  const at = flat.attributes.position;
  const c = new THREE.Color();
  const out = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const k = i - (i % 3); // hver trekant har én farge, så kantene mellom fargene blir skarpe
    const mid = (axis) => (at.getComponent(k, axis) + at.getComponent(k + 1, axis) + at.getComponent(k + 2, axis)) / 3;
    c.set(typeof colour === 'function' ? colour(mid(0), mid(1), mid(2)) : colour).multiplyScalar(1 + uneven * Math.sin(x * 13 + z * 7) * Math.sin(y * 11 + x * 5 + 2));
    c.toArray(out, i * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return flat;
}
