// De gjemte gullnuggetene. De du har funnet, huskes i nettleseren, også når spillet begynner på nytt.
import * as THREE from 'three';
import * as look from './flater.js';
import { onFresh } from './friskt.js';
import { NUGGETS, reachable } from './skjult.js';

const STORE = 'chimps.nuggets';
export const EVERY = 5;  // for hver femte du finner, får du et ekstra liv

// En nugget heter stedet og et nummer, for eksempel «tretopp-2».
const all = Object.entries(NUGGETS).flatMap(([place, n]) => Array.from({ length: n }, (_, i) => `${place}-${i}`));
export const TOTAL = all.length;

let mine = null;
function read() {
  if (mine) return mine;
  let list = [];
  try { list = JSON.parse(localStorage.getItem(STORE)) ?? []; } catch { /* da begynner man på nytt */ }
  mine = new Set((Array.isArray(list) ? list : []).filter((id) => all.includes(id)));
  return mine;
}

onFresh(() => { mine = null; });
export const hasNugget = (id) => read().has(id);
export const foundIn = (place) => [...read()].filter((id) => id.startsWith(`${place}-`)).length;
export const foundAll = () => read().size;
// Så mange er det igjen å finne nå. De i bonusverdenene teller først når de er åpne.
export const leftNow = () => all.filter((id) => !read().has(id) && reachable(id.replace(/-\d+$/, ''))).length;

// Svarer nei hvis du hadde den fra før.
export function keepNugget(id) {
  if (!all.includes(id) || read().has(id)) return false;
  mine.add(id);
  try { localStorage.setItem(STORE, JSON.stringify([...mine])); } catch { /* da huskes den bare til siden lukkes */ }
  return true;
}

let shape = null;
// En klump av gull. Den du alt har funnet, er bare en grå skygge av seg selv.
export function nuggetMesh(old = false) {
  if (!shape) {
    shape = new THREE.IcosahedronGeometry(0.15, 4);
    const at = shape.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i);
      const lump = 1 + 0.2 * Math.sin(v.x * 31 + 1) * Math.sin(v.y * 27 + 2) + 0.14 * Math.sin(v.z * 38 + v.x * 17);
      at.setXYZ(i, v.x * lump * 1.2, v.y * lump * 0.92, v.z * lump);
    }
    shape.computeVertexNormals();
    // Klumpen er rund, så hvert hjørne lener seg litt utover i stedet for å følge flaten sin.
    const n = shape.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      v.fromBufferAttribute(at, i).normalize().multiplyScalar(0.9).add(new THREE.Vector3().fromBufferAttribute(n, i)).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
  }
  return new THREE.Mesh(shape.clone(), look.prop(old ? '#8b8d92' : '#ffb21e', { glow: old ? 0.04 : 0.34, light: old ? [0.3, 0.3, 0.32] : [0.95, 0.8, 0.5], shine: old ? 0.5 : 2.4 }));
}
