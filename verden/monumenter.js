// De store steinformene i arenaen: fire kolosser som holder vakt på tribunen med hvert sitt ildkar, masken rundt den store porten, og restene av taket.
// Formene er laget med verktoy/monumenter.py. Alt er sydd sammen til ett stykke, og lyset regnes ut én gang når banen bygges.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import * as look from './flater.js';
import { LIGHT } from './svake.js';

// Kolossene, ansiktet rundt porten og restene av taket. Sett false her, så er hele arenaen som før, og ingenting annet må endres. ?statues=0 i adressen gjør det samme for én gang.
export const STATUES = true && new URLSearchParams(location.search).get('statues') !== '0';

const LEANS = 0.75; // så langt fra rett inn buene er vridd, i radianer
const HIGH = 0.93; // kolossene er litt mindre enn formen, så de er sju meter til toppen av hjelmen
let file = null;
export function loadMonuments() {
  if (!STATUES) return null;
  return (file ??= new GLTFLoader().loadAsync(new URL('./modeller/monumenter.glb', import.meta.url).href)
    .then((gltf) => Object.fromEntries(gltf.scene.children.map((mesh) => [mesh.name, mesh.geometry])))
    .catch((error) => { file = null; throw error; }));
}

// Hvor alt står. corners er hjørnene i muren, fra ring() i arena.js, og sides er de fire skrå sidene.
export function plan({ sides, corners, top, wall, slant, back, gated }) {
  const list = [];
  for (const [i, { x, z, inward }] of sides.entries()) list.push({ shape: i % 2 ? 'koloss-brukket' : 'koloss', x: x - inward[0] * (slant + back), y: top, z: z - inward[1] * (slant + back), inward, size: HIGH, who: 0 });
  const gate = sides.find(({ inward: [a, b] }) => a > 0 && b > 0); // den store døra er i nordvest, se arenaporter.js
  const door = { x: gate.x - gate.inward[0] * slant, y: 0, z: gate.z - gate.inward[1] * slant, inward: gate.inward, size: 1, who: 1 };
  list.push({ shape: 'maske', ...door });
  if (!gated) list.push({ shape: null, ...door }); // i Boss rush er det ingen dør, og munnen er murt igjen
  const kinds = ['lang', 'stump', 'midt', 'lang', 'midt', 'lang', 'midt', 'stump'];
  for (const [i, { x, z, inward }] of corners.entries()) {
    // To og to buer lener seg mot hverandre over hver av de rette sidene, så du ser dem fra siden og ikke rett forfra.
    const [a, b] = inward, w = (Math.abs(a) > Math.abs(b) ? -Math.sign(a * b) : Math.sign(a * b)) * LEANS;
    const way = [a * Math.cos(w) - b * Math.sin(w), a * Math.sin(w) + b * Math.cos(w)];
    list.push({ shape: `bue-${kinds[i]}`, x, y: wall - 1, z, inward: way, size: 1, flip: i % 3 === 1, who: 2 });
  }
  return list;
}

// Muren i munnen: tre rader med store steiner.
function blocks() {
  const parts = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
    const [a, b] = [i, i + 1].map((k) => Math.max(-2, Math.min(2, (k - 2 + (row % 2 ? 0.5 : 0)) * 1.12)));
    if (b - a > 0.1) parts.push(new THREE.BoxGeometry(b - a - 0.05, 1.0, 0.3).translate((a + b) / 2, 0.52 + row * 1.04, -0.02 - 0.05 * ((i * 7 + row * 3) % 3)));
  }
  return look.join(parts);
}

// Et ildkar av jern, med tykk kant og en fot.
const PAN = [[0.5, -1.0], [0.42, -0.85], [0.24, -0.7], [0.24, -0.5], [0.62, -0.38], [0.88, -0.12], [0.95, 0], [1, 0.02], [1, 0.12], [0.9, 0.12], [0.8, -0.05], [0, -0.12]];
const pan = () => new THREE.LatheGeometry(PAN.map((q) => new THREE.Vector2(...q)), 16);

// Et spyd og en standard til gruppene på tribunen, se banners i arena.js. Første form er stanga, og den andre duken.
const pole = (high, r) => new THREE.CylinderGeometry(r * 0.8, r, high, 5, 1, true).translate(0, high / 2, 0);
const blade = () => { const g = new THREE.OctahedronGeometry(1); return g.setIndex([...Array(g.attributes.position.count).keys()]); };
export function spear(high, seed) {
  const lean = 0.07 * Math.sin(seed * 7.3), tip = blade().scale(0.12, 0.36, 0.05).translate(0, high, 0);
  return [look.join([pole(high, 0.05), tip]).rotateZ(lean)];
}
export function standard(high, seed) {
  const lean = 0.05 * Math.sin(seed * 5.1), [W, H] = [1.15, 1.7], bar = high - 0.55;
  const cloth = new THREE.PlaneGeometry(W, H, 6, 5), p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)], down = 0.5 - y / H, k = Math.round((x / W + 0.5) * 6);
    // Folder nedover, og en revet kant nederst.
    p.setXYZ(i, x * (1 - 0.1 * down), bar - 0.04 - down * (H - (k % 2 ? 0.3 : 0) - 0.16 * Math.abs(Math.sin(k * 2.7 + seed))), 0.07 + 0.07 * down * Math.sin(k * 1.9 + seed));
  }
  cloth.computeVertexNormals();
  const top = seed % 2
    ? [new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10).rotateX(Math.PI / 2).translate(0, high - 0.15, 0.02)]
    : [-1, 1].map((s) => blade().scale(0.3, 0.09, 0.04).rotateZ(s * 0.6).translate(s * 0.24, high - 0.12, 0)); // vinger
  const iron = [pole(high, 0.06), new THREE.BoxGeometry(W + 0.2, 0.07, 0.07).translate(0, bar, 0.03), blade().scale(0.06, 0.2, 0.04).translate(0, high + 0.14, 0), ...top];
  return [look.join(iron).rotateZ(lean), cloth.rotateZ(lean)];
}

// pans er ildkarene, og bowls ildfatene på søylene: { x, y, z, power }. lamps er lyskasterne. uBreak er illusjonen som ryker, se illusjon.js.
export function monuments(shapes, list, { pans, bowls, lamps, stone, uBreak, light }) {
  const [position, normal, lit, index] = [[], [], [], []];
  const [p, n, m, q, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
  const up = new THREE.Vector3(0, 1, 0);
  for (const { shape, x, y, z, inward, size, flip, who, lit: near, form } of [...list.flatMap((o) => (o.parts ? o.parts.map((form, i) => ({ ...o, form, who: 4 + i })) : o)), ...pans.map((b) => ({ x: b.x, y: b.y - 1.1, z: b.z, inward: [1, 0], size: 1, who: 3 }))]) {
    const g = form ?? (who === 3 ? pan() : shape ? shapes[LIGHT ? `${shape}-lett` : shape] : blocks());
    const { position: at, normal: way, color } = g.attributes;
    const first = position.length / 3;
    q.setFromAxisAngle(up, Math.atan2(inward[0], inward[1]));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(size, size, size));
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i); n.fromBufferAttribute(way, i);
      if (flip) { p.x *= -1; n.x *= -1; }
      p.applyMatrix4(m); n.applyQuaternion(q).normalize();
      const open = color ? color.getX(i) : form ? 1 : 0.4;
      let warm = 0, cold = 0;
      for (const l of [...pans, ...bowls]) {
        d.set(l.x, l.y, l.z).sub(p);
        const far = d.length();
        // Ilden er stor, så lyset går litt rundt kantene.
        warm += l.power * Math.max(0, (d.dot(n) / far + 0.18) / 1.18) * Math.max(0, 1 - far / l.reach) ** 1.5 / (far * far * 0.22 + 1.4);
      }
      // Nede ved sanden faller det samme lyset på masken som på muren rundt.
      if (who === 1) warm = warm * 4.5 + (p.y < 3 ? 1.5 : 3.6) * light.at(p.x + n.x * 0.15, Math.max(0.1, p.y + n.y * 0.15), p.z + n.z * 0.15, n.x, n.y, n.z)[9];
      for (const l of lamps) {
        d.set(l.x, l.y + 2, l.z).sub(p);
        const far = d.length();
        cold += Math.max(0, d.dot(n) / far) ** 1.5 * Math.max(0, 1 - far / 46);
      }
      if (who === 1) warm *= 0.45 + 0.95 * open; // brynet, nesa og kinnene fanger lyset, og resten faller av
      if (who === 0) warm *= p.y < y + 4 ? 1.7 : 1.15; // karet står lavt, så kappen får mest
      if (who === 2) { warm *= 1.7; cold *= 1.7; }
      if (who === 3) warm = p.y > y - 0.1 ? 1.6 : 0.5; // glør i kanten, mørkere under
      if (who > 3) { warm = warm * (0.08 + 1.8 * near) + (who === 5 ? 0.16 : 0.05); cold *= 0.15; } // i mørket er de bare omriss
      position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z);
      lit.push(Math.min(warm, who === 1 ? 2.2 : 2.6) * open, cold * (0.25 + 0.75 * open), open, who);
    }
    const ids = g.index.array;
    for (let i = 0; i < ids.length; i += 3) index.push(first + ids[i], first + ids[i + (flip ? 2 : 1)], first + ids[i + (flip ? 1 : 2)]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('lit', new THREE.Float32BufferAttribute(lit, 4));
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uStone: { value: stone }, uBreak },
    vertexShader: /* glsl */`
      attribute vec4 lit; varying vec3 vN, vWorld; varying vec4 vLit;
      void main() { vN = normal; vWorld = position; vLit = lit; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uStone, uNoise; uniform vec4 uLevels; uniform float uBreak;
      varying vec3 vN, vWorld; varying vec4 vLit;
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vN), side = abs(n);
        // Formene står på skrå i verden. Mønsteret regnes langs dem, ellers hopper det fram og tilbake mellom to retninger på samme flate.
        const mat2 SLANT = mat2(0.7071, 0.7071, -0.7071, 0.7071);
        vec2 flat2 = SLANT * vWorld.xz, facing = abs(SLANT * n.xz);
        vec2 along = vec2(facing.x > facing.y ? flat2.y : flat2.x, vWorld.y);
        vec2 uv = side.y > 0.75 ? vWorld.xz : along;
        vec3 c = mix(texture2D(uStone, uv / 2.7, 3.0).rgb, texture2D(uStone, uv / 1.3).rgb, 0.35) * 1.15;
        float stain = texture2D(uNoise, vec2(uv.x, uv.y * 0.28) * 0.23).r;
        c *= 0.62 + 0.72 * smoothstep(0.2, 0.75, stain);
        // Skjøtene mellom blokkene de er bygget av. Buene har sine i formen.
        if (vLit.w < 1.5) {
          float row = vWorld.y / 1.18 + 0.03 * stain, seam = abs(fract(row) - 0.5);
          c *= 1.0 - 0.5 * smoothstep(0.478, 0.492, seam) * step(side.y, 0.8);
          c *= 0.9 + 0.2 * fract(sin(floor(row) * 17.3) * 43.7);
        }
        if (vLit.w > 2.5) c = vec3(0.16, 0.14, 0.13); // jern
        if (vLit.w > 4.5) c = vec3(0.2, 0.016, 0.012) * (0.6 + 0.7 * stain); // duken på standardene
        vec3 cold = vec3(0.05, 0.07, 0.085) * (0.55 + 0.45 * n.y) * vLit.z * 1.3 + vec3(0.2, 0.3, 0.42) * vLit.y * 1.2;
        c *= cold + vec3(1.0, 0.43, 0.12) * vLit.x * uLevels.w;
        if (uBreak > 0.0) { // den går i oppløsning sammen med muren
          vec3 cell = floor(vWorld / vec3(0.55, 0.42, 0.55) + 0.01);
          float gone = uBreak * 1.25 - 0.55 * fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.45 * (1.0 - clamp(vWorld.y / 11.0, 0.0, 1.0));
          if (gone > 0.1) discard;
          c = mix(c, vec3(0.08, 0.9, 0.75) * (0.12 + 0.9 * step(0.9, fract((vWorld.y + vWorld.x * 0.4) * 14.0))), smoothstep(-0.12, 0.08, gone));
        }
        c = mix(c, uFogColour * 0.05, fogAmount(distance(vWorld, cameraPosition)) * (abs(vLit.w - 1.0) < 0.1 ? smoothstep(0.0, 0.3, vLit.z) : 1.0)); // øyehulene er svarte også på avstand
        gl_FragColor = vec4(finish(c, vWorld, vec3(0.05 + 0.3 * vLit.x)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}
