// Pels som stikker ut av kroppen til apene: små, spisse dotter langs pelsen, så omrisset blir mykt og ikke som plast.
// De er en del av den samme formen som kroppen, så de følger med i alle bevegelser og koster ingen egne tegnekall.
// Hver dott har fargen til stedet den vokser fra. De ligger bakerst i lista, så de ikke tegnes på avstand. Ansikt, hender og bar hud har ingen.
import * as THREE from 'three';
import { shared } from '../verden/flater.js';
import { RICH } from '../verden/svake.js';

const MANY = 1000;
const CLOSE = [2.2, 4.5]; // innenfor det første tegnes alle, og så færre og færre til det er ingen igjen, i meter
const FAIR = 0.20;  // lysere enn dette i den mørkeste av de tre fargene er bar hud. Magen og skuldrene kan være hvite og likevel ha pels
const BODY = /^(Bryst|Rygg|Hofte|Nakke)$/;
const ARM = /^(Overarm|Underarm)/; // dem ser du selv hele tiden, så der står dottene tettere
const INKY = 0.16; // så lys er streken mot pelsen
const TONE = [-0.55, -0.55, -0.1, 1];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Hvor lang dotten er på hver del av kroppen, i meter. Det som ikke står her, er bart.
const APE = { Bryst: 0.044, Rygg: 0.044, Hofte: 0.040, Nakke: 0.044, Hode: 0.036, OverarmL: 0.042, OverarmR: 0.042, UnderarmL: 0.048, UnderarmR: 0.048, LårL: 0.036, LårR: 0.036, LeggL: 0.038, LeggR: 0.038, Hale1: 0.032, Hale2: 0.034, Hale3: 0.038, Hale4: 0.044 };
const AHEAD = { OverarmL: 'UnderarmL', OverarmR: 'UnderarmR', UnderarmL: 'HåndL', UnderarmR: 'HåndR', LårL: 'LeggL', LårR: 'LeggR', LeggL: 'FotL', LeggR: 'FotR', Hale1: 'Hale2', Hale2: 'Hale3', Hale3: 'Hale4' };

// Fargene i et bilde, lest ut i lav oppløsning. Lineære, som i spillet.
const seen = new WeakMap();
function pixels(map) {
  if (seen.has(map)) return seen.get(map);
  const size = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(map.image, 0, 0, size, size);
  const { data } = pen.getImageData(0, 0, size, size);
  const own = (u, v) => {
    const at = 4 * (Math.min(size - 1, Math.max(0, Math.floor((map.flipY ? 1 - v : v) * size))) * size + Math.min(size - 1, Math.max(0, Math.floor(u * size))));
    return (Math.min(data[at], data[at + 1], data[at + 2]) / 255) ** 2.2;
  };
  own.at = (u, v, k) => (data[4 * (Math.min(size - 1, Math.max(0, Math.floor((map.flipY ? 1 - v : v) * size))) * size + Math.min(size - 1, Math.max(0, Math.floor(u * size)))) + k] / 255) ** 2.2;
  seen.set(map, own);
  return own;
}

function tufted(mesh, maps, { many, size, long: LONG, fair: pale = FAIR, face, lean = 0.34 }) {
  const old = mesh.geometry;
  const { index, attributes } = old;
  const { position, normal, uv, skinIndex, skinWeight, part } = attributes;
  const { bones, boneInverses } = mesh.skeleton;
  // Hvor knoklene er når figuren står slik den ble bygget.
  const spots = {};
  bones.forEach((b, i) => { spots[b.name] = V().setFromMatrixPosition(boneInverses[i].clone().invert().premultiply(mesh.bindMatrixInverse)); });
  const eyes = spots.Øyne;
  const looks = maps.map(pixels);
  const total = index.count / 3;
  const [a, b, c, p, n, way, side, spare] = Array.from({ length: 8 }, () => V());
  let seed = 11;
  const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const sums = new Float32Array(total);
  for (let i = 0, sum = 0; i < total; i++) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, index.getX(3 * i + k))); sum += b.sub(a).cross(c.sub(a)).length() * (size < 1 && ARM.test(bones[skinIndex.getX(index.getX(3 * i))].name) ? 14 : 1); sums[i] = sum; }
  many = Math.floor(many);
  const most = position.count + 4 * many;
  const grown = {};
  for (const [name, { array, itemSize }] of Object.entries(attributes)) { grown[name] = new array.constructor(most * itemSize); grown[name].set(array.subarray(0, position.count * itemSize)); }
  const tone = new Float32Array(most); // mørkt ved roten og lyst i tuppen, 0 på resten av kroppen. Se toon i strek.js
  // Der det er pels, er streken en mørk utgave av fargen på pelsen. Svart strek ble til løse, svarte biter mellom dottene. Se hull i strek.js.
  const inks = new Float32Array(3 * most);
  const main = (i) => { let top = 0; for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, top)) top = k; return bones[skinIndex.getComponent(i, top)].name; };
  const inkAt = (i, x, y, p0) => { for (let k = 0; k < 3; k++) inks[3 * i + k] = 0.004 + INKY * looks[p0].at(x, y, k); };
  if (eyes) for (let i = 0; i < position.count; i++) {
    const own = main(i), which = part ? part.getX(i) : 0;
    if (LONG[own] && own !== 'Hode' && (BODY.test(own) || looks[which](uv.getX(i), uv.getY(i)) <= pale)) inkAt(i, uv.getX(i), uv.getY(i), which);
  }
  const tris = new Uint32Array(index.count + 6 * many);
  tris.set(index.array);
  let end = index.count;
  let count = position.count;
  for (let m = 0; m < many; m++) {
    const want = luck() * sums[total - 1];
    let [lo, hi] = [0, total - 1];
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sums[mid] < want) lo = mid + 1; else hi = mid; }
    const ids = [0, 1, 2].map((k) => index.getX(3 * lo + k));
    let [u, v] = [luck(), luck()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const share = [1 - u - v, u, v];
    const lead = ids[share.indexOf(Math.max(...share))];
    const bone = main(lead);
    const grows = LONG[bone];
    if (!grows) continue;
    p.set(0, 0, 0); n.set(0, 0, 0);
    ids.forEach((id, k) => { p.addScaledVector(spare.fromBufferAttribute(position, id), share[k]); n.addScaledVector(spare.fromBufferAttribute(normal, id), share[k]); });
    n.normalize();
    p.lerp(spare.fromBufferAttribute(position, lead), 0.5); // nær punktet den følger, så den ikke løsner når armen bøyes
    const look = looks[part ? part.getX(lead) : 0];
    const [at0, at1] = [0, 1].map((q) => ids.reduce((sum, id, k) => sum + share[k] * uv.getComponent(id, q), 0));
    const fair = !BODY.test(bone) && (ids.some((id) => look(uv.getX(id), uv.getY(id)) > pale) || look(at0, at1) > pale);
    if (fair) continue;
    if (eyes && BODY.test(bone) && p.distanceTo(spots.Nakke) < 0.11) continue; // skjerf og halsbånd
    let long = grows * size;
    if (eyes && bone.startsWith('Underarm') && p.distanceTo(spots[AHEAD[bone]]) < 0.09) continue; // klokka og det du har rundt håndleddet
    if (face?.(p)) continue;
    if (bone === 'Hode' && !eyes) way.set(Math.sign(p.x) * 0.3, -0.7, -0.6);
    else if (bone === 'Hode') {
      if (p.distanceTo(spare.set(0, eyes.y + 0.06, eyes.z - 0.17)) > 0.25) continue; // luggen og ørene har formen sin fra før
      // Ansiktet er bart. Bak og på kinnene ligger pelsen bakover og ned.
      if (p.z > eyes.z - 0.10 && p.y < eyes.y + 0.16 && Math.abs(p.x) < 0.19) continue;
      way.set(Math.sign(p.x) * 0.35, -0.75, -0.55);
    } else if (AHEAD[bone] && spots[AHEAD[bone]]) way.copy(spots[AHEAD[bone]]).sub(spots[bone]).normalize();
    else if (bone === 'Hale4') way.copy(spots.Hale4).sub(spots.Hale3).normalize();
    else way.set(0, -1, -0.25);
    way.addScaledVector(n, -way.dot(n));
    if (way.lengthSq() > 1e-6) way.normalize();
    way.multiplyScalar(0.93).addScaledVector(n, lean).normalize();
    side.crossVectors(way, n).normalize();
    way.addScaledVector(side, 0.5 * (luck() - 0.5)).normalize();
    long *= 0.65 + 0.7 * luck();
    const wide = size < 1 ? 0.0012 + 0.13 * long : 0.004 + 0.23 * long;
    const points = [p.clone().addScaledVector(side, wide).addScaledVector(n, -0.003), p.clone().addScaledVector(side, -wide).addScaledVector(n, -0.003), p.clone().addScaledVector(n, 0.6 * wide), p.clone().addScaledVector(way, long)];
    points.forEach((point, k) => {
      const to = count + k;
      for (const [name, { array, itemSize }] of Object.entries(attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') for (let q = 0; q < itemSize; q++) grown[name][to * itemSize + q] = array[lead * itemSize + q];
      point.toArray(grown.position, 3 * to);
      spare.copy(n).addScaledVector(side, k === 0 ? 0.75 : k === 1 ? -0.75 : 0).addScaledVector(way, k === 3 ? 0.5 : 0).normalize().toArray(grown.normal, 3 * to);
      grown.uv[2 * to] = at0;
      grown.uv[2 * to + 1] = at1;
      inkAt(to, at0, at1, part ? part.getX(lead) : 0);
      tone[to] = TONE[k] * (bone === 'Hode' ? 0.35 : 1); // hodet er rundt og glatt, og der ser lyse tupper ut som skjell
    });
    // Undersiden mangler, den ligger mot kroppen og synes ikke.
    for (const k of [0, 2, 3, 2, 1, 3]) tris[end++] = count + k;
    count += 4;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, { itemSize, normalized }] of Object.entries(attributes)) out.setAttribute(name, new THREE.BufferAttribute(grown[name].slice(0, count * itemSize), itemSize, normalized));
  out.setAttribute('inked', new THREE.BufferAttribute(inks.slice(0, 3 * count), 3));
  out.setAttribute('dott', new THREE.BufferAttribute(tone.slice(0, count), 1));
  out.setIndex(new THREE.BufferAttribute(tris.slice(0, end), 1));
  out.boundingSphere = old.boundingSphere;
  out.boundingBox = old.boundingBox;
  out.userData = { ...old.userData, base: index.count, body: position.count }; // der dottene begynner, blant trekantene og blant punktene
  return out;
}

// Monstrene med pels. parts er delene den vokser på, og face er stedene den ikke skal være.
const limbs = (body, head, upper, lower, leg, shin) => ({ Bryst: body, Rygg: body, Hofte: body, Hals: body, Hode: head, OverarmL: upper, OverarmR: upper, UnderarmL: lower, UnderarmR: lower, LårL: leg, LårR: leg, LeggL: shin, LeggR: shin, Hale: body, Hale1: 0.05, Hale2: 0.05, Hale3: 0.06, Hale4: 0.07 });
const BEASTS = {
  mutant: { reach: 2, parts: /^(Kropp|Hodet)$/, many: 2000, long: limbs(0.085, 0.06, 0.08, 0.09, 0.07, 0.07), fair: 1, face: (p) => p.z > 0.06 && p.y > 1.4 && Math.abs(p.x) < 0.2 },
  flaggermus: { reach: 2, parts: /^Kropp$/, many: 2200, long: { Bryst: 0.085, Rygg: 0.08, Hofte: 0.07, Hals: 0.11, Hode: 0.05, LårL: 0.05, LårR: 0.05 }, fair: 1, face: (p) => Math.abs(p.x) > 0.42 || (p.y > 1.3 && (p.z > 0.12 || p.y > 1.72)) },
  bukk: { reach: 2, parts: /^Kropp$/, many: 2600, long: limbs(0.10, 0.05, 0.08, 0.06, 0.07, 0.05), fair: 1, face: (p) => p.z > 0.62 && p.y > 0.85 || p.z > 0.5 && Math.abs(p.x) > 0.2 || p.y > 1.15 },
  bamse: { reach: 2, parts: /^(Kropp|Råtten)$/, many: 2600, long: limbs(0.030, 0.030, 0.028, 0.028, 0.028, 0.028), fair: 1, lean: 0.5, face: (p) => p.z > 0.10 && p.y > 0.55 && Math.abs(p.x) < 0.13 },
};
export function beast(figure, name) { if (RICH && BEASTS[name]) fuzz(figure, BEASTS[name]); }

const done = new WeakMap(); // figurer fra samme fil deler formen
const [at, eye] = [V(), V()];

// Gir en ape pels som stikker ut. Den tegnes bare på nært hold, og bare der brillene har kraft til det ekstra.
// many er hvor mange dotter hver del får, og size hvor store de er. Dine egne armer er så nær at de må være små og mange.
export function fuzz(figure, { many = MANY, size = 1, long = APE, reach = 1, ...more } = {}) {
  for (const mesh of figure.meshes) {
    if (!mesh.isSkinnedMesh || !(mesh.geometry.attributes._strek || more.parts?.test(mesh.name)) || / strek$/.test(mesh.name)) continue;
    if (size < 1 && !mesh.name.startsWith('Kropp')) continue; // stubbene av dine egne bein ser du så vidt
    const line = figure.meshes.find((m) => m.name === `${mesh.name} strek`);
    const maps = mesh.userData.sewn?.maps ?? [mesh.userData.original?.map];
    if (!maps.every((m) => m?.image)) continue;
    const plain = mesh.geometry;
    const before = mesh.onBeforeRender;
    mesh.onBeforeRender = function furry(renderer, scene, camera, ...rest) {
      before.call(this, renderer, scene, camera, ...rest);
      const { geometry } = mesh;
      const { base } = geometry.userData;
      if (base === undefined) return; // noen har gitt den en enklere form
      const far = at.setFromMatrixPosition(mesh.skeleton.bones[0].matrixWorld).distanceTo(eye.setFromMatrixPosition(camera.matrixWorld));
      const share = shared.uRich.value * Math.min(1, Math.max(0, (CLOSE[1] - far / reach) / (CLOSE[1] - CLOSE[0])));
      geometry.setDrawRange(0, base + 6 * Math.floor((geometry.index.count - base) * share / 6));
    };
    if (!done.has(plain)) done.set(plain, tufted(mesh, maps, { many, size, long, ...more }));
    mesh.geometry = done.get(plain);
    if (line && size >= 1) { line.geometry = mesh.geometry; line.onBeforeRender = mesh.onBeforeRender; } // dottene får også strek rundt seg, men ikke de små på dine egne armer
  }
}
