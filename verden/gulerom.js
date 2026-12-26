// De gule gangene på Martins kart: vegger med tykkelse, møbler og lys som er regnet ut på forhånd i Blender (verktoy/gulerom.py).
// Er kartet endret siden lyset ble regnet ut, brukes de gamle gangene i stedet, så ingenting ser feil ut.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { surface } from './flater.js';
import { Furniture } from './moebler.js';
import { sameJson } from './samme.js';

export const YELLOW = 1;
const FAR = 9; // møbler lenger unna enn dette tegnes grovere, i meter
const here = (path) => new URL(path, import.meta.url).href;

// Et tall som sier om kartet er det samme som lyset er regnet ut for.
export function fingerprint(bane) {
  const { floor, corner, wallV, wallH, things } = bane.toJSON();
  const lamps = things.filter((t) => t.type === 'lampe').map((t) => `${t.x},${t.y},${t.colour},${t.mode}`).join(';');
  let h = 2166136261;
  for (const c of [floor, corner, wallV, wallH, lamps].join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

// Kalles når kartet leses, før monstrene og tingene får plass.
export async function furnish(bane) {
  try {
    const { map, boxes } = await sameJson(here('./rom/gulerom.json'));
    if (map !== fingerprint(bane)) { console.warn('Kartet er endret. Kjør verktoy/gulerom.py for å få tilbake de nye gule gangene.'); return; }
    bane.furniture = new Furniture(boxes);
    bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
  } catch (error) { console.error(error); }
}

let files;
let users = 0; // så mange baner bruker bildene nå

function load(renderer, walls) {
  files ??= (async () => {
    const loader = new THREE.TextureLoader();
    const picture = async (name, colour, small = false) => {
      const map = await loader.loadAsync(here(`./bilder/gulerom-${name}.webp`));
      Object.assign(map, { flipY: false, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace });
      // Lysbildene trenger ikke mindre utgaver av seg selv. Det sparer minne, og lyset smitter ikke mellom flatene.
      if (!small) Object.assign(map, { generateMipmaps: false, minFilter: THREE.LinearFilter });
      else map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return map;
    };
    const [gltf, ceiling, things, light, blink, thingLight, thingBlink] = await Promise.all([
      new GLTFLoader().loadAsync(here('./modeller/gulerom.glb')), loader.loadAsync(here('../room/ceiling.webp')),
      picture('ting', true, true), picture('lys'), picture('blink'), picture('ting-lys'), picture('ting-blink'),
    ]);
    Object.assign(ceiling, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const flat = (...rgb) => {
      const map = new THREE.DataTexture(new Uint8Array([...rgb, 255]), 1, 1);
      map.colorSpace = THREE.SRGBColorSpace;
      map.needsUpdate = true;
      return map;
    };
    const room = { baked: [light, blink] };
    const looks = {
      vegg: surface(walls.wall, { ...room, damp: 1, relief: 0.35, shine: 0.25 }),
      feil: surface(walls.wrong, { ...room, dirt: 0.4, bright: 1.5, relief: 1.1, shine: 0.3 }),
      gulv: surface(walls.floor, { ...room, damp: 2, relief: 0.8 }),
      tak: surface(ceiling, { ...room, dirt: 0.8 }),
      list: surface(flat(122, 102, 62), { ...room, dirt: 0.8 }),
      stal: surface(flat(116, 116, 108), { ...room, dirt: 0.5 }),
    };
    const ting = surface(things, { baked: [thingLight, thingBlink], dirt: 0.25 });
    const meshes = [];
    const pieces = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const { uv } = o.geometry.attributes;
      const look = looks[o.material.name];
      // Bildene til veggene er lagret opp ned i forhold til det Blender skriver.
      if (look) for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      if (look) { meshes.push({ name: o.material.name, near: o.geometry, look }); return; }
      const [how, piece] = o.name.split('-');
      pieces[piece] ??= { name: `ting-${piece}`, look: ting };
      pieces[piece][how === 'fjern' ? 'far' : 'near'] = o.geometry;
    });
    // Avstanden måles til midten av hver bit.
    for (const p of Object.values(pieces)) {
      p.near.computeBoundingSphere();
      p.at = p.near.boundingSphere.center.clone();
      for (const g of [p.near, p.far]) { g.translate(-p.at.x, -p.at.y, -p.at.z); g.computeBoundingSphere(); }
      meshes.push(p);
    }
    return { meshes, maps: [things, light, blink, thingLight, thingBlink] };
  })();
  files.catch(() => { files = null; });
  return files;
}

function place({ name, near, far, at, look }) {
  const mesh = Object.assign(new THREE.Mesh(near, look), { name });
  if (!far) return mesh;
  const both = new THREE.LOD().addLevel(mesh, 0).addLevel(new THREE.Mesh(far, look), FAR, 0.08);
  both.position.copy(at);
  return both;
}

// Svarer med formene, eller null når de ikke kan hentes. release() gir minnet tilbake når man går videre til neste bane.
export async function yellowRooms(renderer, walls) {
  try {
    const { meshes, maps } = await load(renderer, walls);
    for (const map of maps) { renderer.initTexture(map); await new Promise((next) => setTimeout(next)); } // ett om gangen, så det ikke hakker
    users++;
    return { meshes: meshes.map(place), release() { if (!--users) for (const map of maps) map.dispose(); } };
  } catch (error) {
    console.error(error);
    return null;
  }
}
