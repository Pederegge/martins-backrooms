// Møblene i husene på gresset (verktoy/stueting.py). Hvert hus er innredet for seg, og alt samles til én tegning.
// Tingene står i krokene og mellom vinduene. Da er midten av hver rute fri, så både monstrene og lappene får plass.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { CELL, HEIGHT } from './bane.js';
import { Furniture } from './moebler.js';

// Bredde, dybde og høyde i meter, og hvor mye mindre enn i virkeligheten den er. Alt er litt lite, for spilleren er en ape.
const SIZES = {
  sofa: [1.81, 0.82, 0.71, 0.8], dagseng: [1.97, 0.85, 1.13, 0.75], lenestol: [0.85, 0.77, 1.06, 0.8], gyngestol: [0.72, 0.84, 1, 0.82],
  skap: [1.19, 0.62, 1.19, 0.76], kommode: [1.2, 0.58, 1.21, 0.75], bord: [0.79, 0.79, 0.75, 0.82], ovn: [0.59, 0.6, 0.86, 1], nattbord: [0.57, 0.43, 0.7, 0.88],
  koffert: [1.63, 0.24, 0.57, 0.8], krakk: [0.42, 0.43, 0.44, 0.9], nisse: [0.25, 0.21, 0.6, 1],
};

// Huset, og hva som står hvor: N2 er på nordveggen to meter fra hjørnet, og NV er kroken i nordvest. Det etter + står oppå.
const HOMES = {
  '3,5': 'N2 dagseng, NV nattbord+tv, V2 kommode+klokke, SV gyngestol, Ø2 koffert, NØ bord+lampe',
  '10,10': 'N4 sofa, N2 skap+vase, N6 kommode+fat, NV gyngestol, NØ ovn, V2 dagseng, V4 nattbord+tv, V6 koffert, Ø2 koffert+kurv, Ø4 sofa, SØ bord+lampe, S6 skap+hest, SV lenestol',
  '19,6': 'S2 sofa, S4 skap+klokke, SV gyngestol, Ø2 dagseng, NØ ovn, N4 nattbord+tv, SØ bord+vase',
  '23,7': 'N2 sofa, NØ bord+lampe, Ø2 kommode+hest, NV ovn',
  '26,12': 'N2 skap+fat, Ø2 dagseng, Ø4 nattbord+tv, V2 sofa, NV lenestol, NØ bord+vase, SØ ovn, S2 koffert',
  '21,22': 'N2 kommode+klokke, N4 sofa, NØ ovn, Ø2 skap+fat, Ø4 dagseng, SØ gyngestol, S4 nattbord+tv, S2 koffert+kurv, SV bord+lampe, NV lenestol',
  '4,27': 'SV nisse, NV krakk+kurv',
};
const CLOSE = 0.13;        // så nær veggen begynner møbelet, i meter
const PORTAL = 0.6;        // og så langt holder de seg unna portalen
const TURNS = { N: 0, Ø: -Math.PI / 2, S: Math.PI, V: Math.PI / 2 };
const CORNERS = { NV: [0, 0], NØ: [1, 0], SV: [0, 1], SØ: [1, 1] };

// Kalles når kartet leses, etter at portalen har fått sitt hus, så monstrene vet hva de må gå rundt.
export function moveIn(bane) {
  const portal = bane.things.find((t) => t.type === 'portal');
  bane.belongings = [];
  for (const h of bane.things) {
    if (h.type !== 'hus' || bane.outdoorsAt(h.x, h.y)) continue;
    const [x0, z0, w, d] = [h.x, h.y, h.w, h.h].map((v) => v * CELL);
    const low = bane.groundAt(x0 + w / 2, z0 + d / 2);
    for (const line of HOMES[`${h.x},${h.y}`]?.split(', ') ?? []) {
      const [spot, what] = line.split(' ');
      const [name, top] = what.split('+');
      const [wide, deep, high, size] = SIZES[name].map((v, i, all) => (i < 3 ? v * all[3] : v));
      let [x, z, turn] = [0, 0, 0];
      if (CORNERS[spot]) {
        const [right, down] = CORNERS[spot];
        const round = name === 'bord' || name === 'ovn' || name === 'nisse';
        const off = CLOSE + (round ? wide / 2 + 0.02 : (wide + deep) / 2 * Math.SQRT1_2 - 0.06);
        [x, z] = [right ? w - off : off, down ? d - off : off];
        turn = Math.atan2(right ? -1 : 1, down ? -1 : 1);
      } else {
        const along = +spot.slice(1);
        const off = CLOSE + deep / 2;
        turn = TURNS[spot[0]];
        [x, z] = { N: [along, off], S: [along, d - off], V: [off, along], Ø: [w - off, along] }[spot[0]];
      }
      const thing = { name, x: x0 + x, y: low, z: z0 + z, turn, wide, deep, high, size, top };
      if (portal && Furniture.distance({ ...thing, cos: Math.cos(turn), sin: Math.sin(turn) }, (portal.x + 0.5) * CELL, (portal.y + 0.5) * CELL) < PORTAL) continue;
      bane.belongings.push(thing);
    }
  }
  bane.furniture = new Furniture(bane.belongings);
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y - bane.groundAt(x, z), z);
}

let shapes;
export function loadBelongings() {
  shapes ??= new GLTFLoader().loadAsync(new URL('./modeller/stueting.glb', import.meta.url).href).then((gltf) => {
    const out = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => { if (o.isMesh && !o.name.startsWith('fjern')) out[o.name.split('-')[1]] = o.geometry; });
    return out;
  }).catch((error) => { shapes = null; console.error(error); return {}; });
  return shapes;
}

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const LAYERS = [0.3, 1.1];

// Legger tingene i parts, og svarer med de myke skyggene under dem.
export function placeBelongings(parts, bane, forms, list = bane.belongings, material = 'stueting') {
  const spots = [];
  const put = (name, { x, y, z, turn, size }, front) => {
    const g = forms[name];
    if (!g) return;
    const part = parts.get(material, Math.floor(x / CELL), Math.floor(z / CELL));
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    // Lyset måles foran tingen, ikke inne i veggen.
    const light = LAYERS.map((h) => SIDES.map((n) => parts.light.at(front[0], front[1] + h, front[2], ...n)));
    const { position, normal, uv } = g.attributes;
    const first = part.position.length / 3;
    for (let i = 0; i < position.count; i++) {
      const [px, py, pz] = [position.getX(i) * size, position.getY(i) * size, position.getZ(i) * size];
      const [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
      const n = [nx * cos + nz * sin, ny, nz * cos - nx * sin];
      const up = y + py - front[1];
      const f = Math.min(1, Math.max(0, (up - LAYERS[0]) / (LAYERS[1] - LAYERS[0])));
      const l = new Float32Array(10);
      for (let axis = 0; axis < 3; axis++) {
        const side = axis * 2 + (n[axis] < 0 ? 1 : 0);
        for (let c = 0; c < 10; c++) l[c] += n[axis] * n[axis] * (light[0][side][c] * (1 - f) + light[1][side][c] * f);
      }
      // Mørkere nede ved gulvet og bak mot veggen, der det kommer lite lys til.
      const shade = (0.5 + 0.5 * Math.min(1, Math.max(0, up) / 0.35)) * (0.8 + 0.2 * Math.min(1, Math.max(0, pz / size + 0.4) / 0.4));
      parts.point(part, [x + px * cos + pz * sin, y + py, z + pz * cos - px * sin], [uv.getX(i), uv.getY(i)], l, shade);
    }
    for (let i = 0; i < g.index.count; i++) part.index.push(g.index.getX(i) + first);
  };
  for (const t of list) {
    const front = [t.x + Math.sin(t.turn) * (t.deep / 2 + 0.2), t.y, t.z + Math.cos(t.turn) * (t.deep / 2 + 0.2)];
    put(t.name, t, front);
    if (t.top) put(t.top, { ...t, y: t.y + t.high - 0.005, turn: t.turn + (t.top === 'tv' ? 0.12 : 0.35), size: t.top === 'tv' ? 0.85 : 0.8 }, front);
    if (!t.up) spots.push(t);
  }
  return shadows(spots);
}

// Røret fra ovnen og opp i taket, som { x, z, from, to }.
export const pipes = (bane) => (bane.belongings ?? []).filter((t) => t.name === 'ovn').map((t) => ({ x: t.x, z: t.z, from: t.high - 0.03, to: HEIGHT }));

function shadows(spots) {
  const [position, uv, index] = [[], [], []];
  for (const { x, y, z, turn, wide, deep } of spots) {
    const [cos, sin, first] = [Math.cos(turn), Math.sin(turn), position.length / 3];
    for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      const [u, v] = [a * (wide * 0.62 + 0.1), b * (deep * 0.62 + 0.1)];
      position.push(x + u * cos + v * sin, y + 0.016, z - u * sin + v * cos);
      uv.push(a, b);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vec2 edge = smoothstep(vec2(1.0), vec2(0.45), abs(vUv));
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.7 * edge.x * edge.y);
      }`,
  }));
  mesh.renderOrder = 1;
  return mesh;
}
