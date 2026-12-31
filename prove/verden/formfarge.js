// Farger en form punkt for punkt, så mange deler kan tegnes i én omgang. Brukes av hattene, lekene og det du kan kjøpe i butikken.
import * as THREE from 'three';
import { pack } from './stoffer.js';

// Farger formen. Litt ujevnt, så det ser ut som stoff og ikke plast. stuff er hva den er laget av, se stoffer.js. Bruk det bare på det som tegnes med roomPaint().
export function paint(g, colour, uneven = 0.12, stuff) {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  const at = flat.attributes.position;
  const c = new THREE.Color();
  const read = new Map(); // å lese en farge skrevet som tekst tar lengre tid enn resten til sammen
  const rgbOf = (value) => {
    if (typeof value === 'object') return c.set(value).toArray();
    if (!read.has(value)) read.set(value, c.set(value).toArray());
    return read.get(value);
  };
  const out = new Float32Array(at.count * 3);
  const mid = (k, axis) => (at.getComponent(k, axis) + at.getComponent(k + 1, axis) + at.getComponent(k + 2, axis)) / 3;
  let rgb = null;
  for (let i = 0; i < at.count; i++) {
    if (i % 3 === 0) rgb = rgbOf(typeof colour === 'function' ? colour(mid(i, 0), mid(i, 1), mid(i, 2)) : colour); // hver trekant har én farge, så kantene mellom fargene blir skarpe
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const shade = 1 + uneven * Math.sin(x * 13 + z * 7) * Math.sin(y * 11 + x * 5 + 2);
    for (let axis = 0; axis < 3; axis++) out[i * 3 + axis] = rgb[axis] * shade;
  }
  if (stuff !== undefined) pack(flat, out, stuff);
  flat.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return flat;
}
