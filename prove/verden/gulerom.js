// Martins kart, bygget og lyssatt på forhånd. De gule gangene: vegger med tykkelse, møbler og lys som er regnet ut på forhånd i Blender (verktoy/gulerom.py).
// Resten av kartet, med bassengene, betonghallene og kjelegangen, lages på samme måte av verktoy/kjeller.py.
// Er kartet endret siden lyset ble regnet ut, brukes de gamle gangene i stedet, så ingenting ser feil ut.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { BROKEN, FINISH, shared, surface } from './flater.js';
import { loadSight, reachOf } from './bakvegg.js';
import { Furniture } from './moebler.js';
import { sameJson } from './samme.js';
import { TOPS, rebuilt, remains, taller } from './veggtopp.js';
import { RICH } from './svake.js';
import { trimmed } from './labyrintformer.js';

export const YELLOW = 1;
const CELLAR = [2, 3, 4]; // flis, betong og rust
// Lysene som er lagt til i verktoy/kjeller.py: under vann, to slags nødlys og arbeidslamper.
const GLOWS = [[0.1, 0.8, 0.85], [1, 0.5, 0.16], [1, 0.08, 0.04], [0.9, 0.95, 1]];
// Dette mangler i lista over møbler: eskene som er stablet to i høyden, og plaststolene som står i det grunne vannet.
const MORE = [
  { x: 6.6, z: 31.5, turn: 3.26, wide: 0.42, deep: 0.52, high: 0.68 }, { x: 7.34, z: 23.59, turn: 3.26, wide: 0.52, deep: 0.55, high: 0.68 }, { x: 13.2, z: 16.5, turn: 0.12, wide: 0.48, deep: 0.55, high: 0.68 },
  { x: 53.36, z: 51.5, turn: 0, wide: 0.6, deep: 0.56, high: 0.5 }, { x: 36.24, z: 49.64, turn: 0, wide: 0.6, deep: 0.6, high: 0.5 },
];
// Kostene har ikke noe skaft når de tegnes, bare hodet på gulvet. Boksene rundt skaftene var vegger ingen så.
const isBroom = ({ wide, high }) => (wide === 0.406 && high === 1.198) || (wide === 1.198 && high === 0.406);
const FAR = 9; // møbler lenger unna enn dette tegnes grovere, i meter
const here = (path) => new URL(path, import.meta.url).href;

// Et tall som sier om kartet er det samme som lyset er regnet ut for.
export const isMade = (floor) => floor === YELLOW || CELLAR.includes(floor);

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
    const [halls, cellar] = await Promise.all(['gulerom', 'kjeller'].map((name) => sameJson(here(`./rom/${name}.json`))));
    const same = fingerprint(bane);
    if (halls.map !== same || cellar.map !== same) { console.warn('Kartet er endret. Kjør verktoy/gulerom.py og verktoy/kjeller.py for å få tilbake de nye rommene.'); return; }
    bane.sight = await loadSight(bane);
    bane.furniture = new Furniture([...halls.boxes, ...cellar.boxes, ...MORE].filter((b) => !isBroom(b)));
    bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
    bane.glows = cellar.lights.map(({ at: [x, y, z], glow, power }) => ({ x, y, z, rgb: GLOWS[glow], under: y < 0, power: power * 0.06 }));
  } catch (error) { console.error(error); }
}

const flat = (...colours) => {
  const map = new THREE.DataTexture(new Uint8Array(colours.flatMap((c) => [...c, 255])), colours.length, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
};

// Hvordan flatene ser ut i hver av de to filene. walls er bildene fra verden.js, etter romtype.
const LOOKS = {
  gulerom: (walls, ceiling, room, wall = { ...room, crown: TOPS.gulerom }) => ({
    vegg: surface(walls[1].wall, { ...wall, damp: 1, relief: 0.35, shine: 0.25 }),
    feil: surface(walls[3].wall, { ...wall, dirt: 0.4, bright: 1.5, relief: 1.1, shine: 0.3 }),
    gulv: surface(walls[1].floor, { ...room, damp: 2, relief: 0.8 }),
    list: RICH ? surface(walls[7].floor, { ...wall, dirt: 0.6, bright: 1.15, relief: 0.35, shine: 0.3, shaded: true, side: THREE.DoubleSide }) : surface(flat([122, 102, 62]), { ...wall, dirt: 0.8, side: THREE.DoubleSide }),
    rester: surface(ceiling, { ...wall, dirt: 0.8, bright: 0.75, side: THREE.DoubleSide }),
  }),
  kjeller: (walls, ceiling, room, wall = { ...room, crown: TOPS.kjeller }) => ({
    vegg1: surface(walls[1].wall, { ...wall, damp: 1, relief: 0.35, shine: 0.25 }),
    vegg2: surface(walls[2].wall, { ...wall, damp: 1, dirt: 0.7, bright: 1.15, relief: 0.5, shine: 1 }),
    gulv2: surface(walls[2].floor, { ...room, dirt: 0.8, bright: 1.1, relief: 0.5, shine: 1, gloss: 0.6, ponds: 0.49 }),
    vegg3: surface(walls[3].wall, { ...wall, damp: 1, dirt: 0.25, bright: 1.7, relief: 1.1, shine: 0.3 }),
    gulv3: surface(walls[3].floor, { ...room, dirt: 0.35, bright: 1.6, relief: 1.1, shine: 0.9, gloss: 0.6, ponds: 0.49 }),
    vegg4: surface(walls[4].wall, { ...wall, damp: 1, dirt: 0.5, bright: 1.7, relief: 0.8, shine: 0.9 }),
    gulv4: surface(walls[4].floor, { ...room, dirt: 0.5, bright: 1.5, relief: 0.8, shine: 0.9, gloss: 0.6, ponds: 0.49 }),
    stripe: surface(flat([38, 84, 88]), { ...room, dirt: 0.8, shine: 0.6 }),
    kant: surface(flat([176, 184, 172]), { ...room, dirt: 0.9 }),
    ...Object.fromEntries(GLOWS.map((rgb, i) => [`glod${i}`, glowing(rgb)])),
  }),
};

// Takplatene og stålet de lå i. De er i fila, men de sto i veien for romvesenene som kikker ned på deg. I stedet henger det bare rester langs veggene, se veggtopp.js.
const GONE = ['tak', 'stal'];

// Bildene av betong og blikk dekker mer enn de to meterne det ble regnet med i Blender.
const STRETCH = { vegg4: [2 / 2.4, 2 / 2.4], vegg3: [2 / 3.6, 2 / 3.6], feil: [2 / 3.6, 2 / 3.6], gulv3: [2 / 3, 2 / 3], gulv4: [2 / 3, 2 / 3] };

// Ruta i en lampe. Den går ut når strømmen går, som de andre.
function glowing(rgb) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uRgb: { value: new THREE.Vector3(...rgb) } },
    vertexShader: `varying float vDist, vOn; ${BROKEN} void main() { vec4 p = modelMatrix * vec4(position, 1.0); vOn = lampOn(p.xz); vDist = distance(p.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform vec3 uRgb; uniform vec4 uLevels; varying float vDist, vOn;
      ${FINISH}
      void main() { gl_FragColor = vec4(finish(mix(uRgb, vec3(1.0), 0.35) * (0.08 + 1.5 * uLevels.x * vOn) * (1.0 - 0.7 * fogAmount(vDist))), 1.0);
      #include <colorspace_fragment>
      }`,
  });
}

// Hvert punkt husker fargen på den nærmeste lampa i hver av de to gruppene som flimrer, for bildene har bare styrken.
function tint(geometry, lamps, shift = 0) {
  const p = geometry.attributes.position;
  const both = [1, 2].map((group) => {
    const own = lamps.filter((l) => l.group === group);
    const out = new Uint8Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      let best = null;
      let least = Infinity;
      for (const l of own) { const d = (l.x - x) ** 2 + (l.z - z) ** 2; if (d < least) { least = d; best = l; } }
      if (best) out.set(best.rgb.map((c) => c * 255), i * 3);
    }
    return out;
  });
  both.forEach((out, i) => geometry.setAttribute(['tintA', 'tintB'][i], new THREE.BufferAttribute(out, 3, true)));
}

// Plassene er lagret som hele tall innenfor et kjent område, se pack() i verktoy/kjeller.py.
const [LOW, SPAN] = [[0, -8, 0], [64, 13, 64]];
function unpacked(packed) {
  const out = new Float32Array(packed.count * 3);
  for (let i = 0; i < packed.count; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = LOW[k] + SPAN[k] * packed.getComponent(i, k);
  return new THREE.BufferAttribute(out, 3);
}

const MODELS = { gulerom: 'gulerom-3', kjeller: 'kjeller' }; // døra til lobbyen er flyttet i den første, og stua er gjort lengre, se verktoy/flyttdor.cjs og verktoy/storrelobby.cjs
const files = {};
const users = {}; // så mange baner bruker bildene nå

function load(name, renderer, walls, lamps) {
  files[name] ??= (async () => {
    const loader = new THREE.TextureLoader();
    const picture = async (part, colour, small = false) => {
      const map = await loader.loadAsync(here(`./bilder/${name}-${part}.webp`));
      Object.assign(map, { flipY: false, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace });
      // Lysbildene trenger ikke mindre utgaver av seg selv. Det sparer minne, og lyset smitter ikke mellom flatene.
      if (!small) Object.assign(map, { generateMipmaps: false, minFilter: THREE.LinearFilter });
      else map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return map;
    };
    const [gltf, ceiling, things, light, blink, thingLight, thingBlink] = await Promise.all([
      new GLTFLoader().loadAsync(here(`./modeller/${MODELS[name]}.glb`)), name === 'gulerom' ? loader.loadAsync(here('../room/ceiling.webp')) : null,
      picture('ting', true, true), picture('lys'), picture('blink'), picture('ting-lys'), picture('ting-blink'),
    ]);
    if (ceiling) Object.assign(ceiling, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const tinted = name === 'kjeller';
    const looks = LOOKS[name](walls, ceiling, { baked: [light, blink], tinted });
    const ting = surface(things, { baked: [thingLight, thingBlink], tinted, dirt: 0.25, bright: tinted ? 1.25 : 1 });
    const meshes = [];
    const pieces = {};
    gltf.scene.updateMatrixWorld(true);
    let rest = null;
    if (ceiling) gltf.scene.traverse((o) => { if (o.isMesh && o.material.name === 'vegg') { rest = remains(o.geometry, TOPS[name]); if (RICH) rest.trim = trimmed(o.geometry, TOPS[name]); } });
    if (rest) meshes.push({ name: 'rester', near: rest.tiles, look: looks.rester, cells: reachOf(rest.tiles) });
    gltf.scene.traverse((o) => {
      if (!o.isMesh || GONE.includes(o.material.name)) return;
      const { position } = o.geometry.attributes;
      if (position.normalized) {
        o.geometry.setAttribute('position', unpacked(position));
        // Ytterkantene fra fila gjelder de pakkede tallene. Står de igjen, blir veggene borte når du snur deg.
        o.geometry.computeBoundingBox();
        o.geometry.computeBoundingSphere();
      }
      if (/^(vegg|feil)/.test(o.material.name)) o.geometry = taller(o.geometry, TOPS[name]);
      if (rest && o.material.name === 'list') {
        const all = [...rest.bars, ...(rest.trim ?? [])], old = o.geometry.attributes.position.count;
        o.geometry = rebuilt(o.geometry, all);
        if (rest.trim) o.geometry.setAttribute('shade', new THREE.Float32BufferAttribute([...new Array(old).fill(0.8), ...all.map((v) => v.shade ?? 0.8)], 1));
      }
      if (tinted) tint(o.geometry, lamps);
      const look = looks[o.material.name];
      const { uv } = o.geometry.attributes;
      // Bildene til veggene er lagret opp ned i forhold til det Blender skriver.
      const [wide, tall] = STRETCH[o.material.name] ?? [1, 1];
      if (look) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * wide, (1 - uv.getY(i)) * tall);
      const cells = reachOf(o.geometry, tinted && Boolean(look));
      if (look) { meshes.push({ name: o.material.name, near: o.geometry, look, cells }); return; }
      const [how, piece] = o.name.split('-');
      pieces[piece] ??= { name: `ting-${piece}`, look: ting, cells };
      pieces[piece][how === 'fjern' ? 'far' : 'near'] = o.geometry;
    });
    // Avstanden måles til midten av hver bit.
    for (const p of Object.values(pieces)) {
      p.near.computeBoundingSphere();
      p.at = p.near.boundingSphere.center.clone();
      for (const g of [p.near, p.far]) { g.translate(-p.at.x, -p.at.y, -p.at.z); g.computeBoundingSphere(); }
      meshes.push(p);
    }
    return { meshes, maps: [...(ceiling ? [ceiling] : []), things, light, blink, thingLight, thingBlink] };
  })();
  files[name].catch(() => { files[name] = null; });
  return files[name];
}

function place({ name, near, far, at, look, cells }) {
  const mesh = Object.assign(new THREE.Mesh(near, look), { name, userData: { cells } });
  if (!far) return mesh;
  const both = new THREE.LOD().addLevel(mesh, 0).addLevel(Object.assign(new THREE.Mesh(far, look), { userData: { cells } }), FAR, 0.08);
  both.position.copy(at);
  return both;
}

// Svarer med formene, eller null når de ikke kan hentes. release() gir minnet tilbake når man går videre til neste bane.
export async function madeRooms(name, renderer, walls, lamps, behind = false) {
  try {
    const { meshes, maps } = await load(name, renderer, walls, lamps);
    if (!behind) for (const map of maps) { renderer.initTexture(map); await new Promise((next) => setTimeout(next)); } // ett om gangen, så det ikke hakker
    users[name] = (users[name] ?? 0) + 1;
    return { meshes: meshes.map(place), release() { if (!--users[name]) for (const map of maps) map.dispose(); } };
  } catch (error) {
    console.error(error);
    return null;
  }
}
