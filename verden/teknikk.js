// Teknologien i spillet: konsollen på tribunen, nøkkelstasjonen, strømkjernen, klokka og kontrollrommet.
// Formene kommer fra verktoy/teknikk.py. De settes ut med en gang og fylles når filene er lastet ned.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { baked, loadBaked } from './metall.js';

const empty = new THREE.BufferGeometry();
const stores = new Map();

// Det en fil deler mellom alle tingene sine.
function store(file, renderer) {
  if (!stores.has(file)) {
    const maps = { uMap: { value: null }, uForm: { value: null }, uData: { value: null } };
    const signs = { value: null };
    const ready = loadBaked(file, renderer, true).then((got) => {
      for (const key of Object.keys(maps)) maps[key].value = got.maps[key].value;
      signs.value = got.text;
      return got.parts;
    });
    ready.catch(() => stores.delete(file)); // prøves på nytt neste gang
    stores.set(file, { maps, signs, ready });
  }
  return stores.get(file);
}

// Ferdig når tingene i fila er lastet ned.
export const loaded = (file, renderer = null) => store(file, renderer).ready;

// To lamper som følger med rommet, og litt gjenskinn. uLight er fargen på lyset der tingen står.
const ROOM = /* glsl */`
  uniform vec3 uLight;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 c = base * uLight * (0.75 + 0.45 * n.y);
    c += spill(vec3(1.4, 2.6, 1.6), uLight * 2.6, 0.03, n, v, base, f0, rough);
    c += spill(vec3(-1.8, 1.6, -1.2), uLight * 1.5, 0.03, n, v, base, f0, rough);
    vec3 r = reflect(-v, n);
    return c + f0 * (1.0 - 0.8 * rough) * uLight * (0.3 + 1.8 * smoothstep(0.2, 0.9, r.y));
  }`;

// De små lampene lyser i sin egen farge. Er tint 1, er det uColour og uGlow som bestemmer.
const SHINE = `c += paint * data.r * uLit;
  c = mix(c, uFogColour * uLight * 0.6, fogAmount(length(vV)) * uFade);`;

// En ting fra fila, med trykket på. light er lyset der den står, og fade er hvor mye tåka tar.
export function piece(file, name, { light = [0.4, 0.42, 0.4], colour = '#ffffff', glow = 0, lit = 1.2, tint = 0, fade = 1, renderer = null, others = null } = {}) {
  const { maps, signs, ready } = store(file, renderer);
  const uLight = { value: new THREE.Vector3(...light) };
  const material = baked(maps, { uLight, uLit: { value: lit }, uFade: { value: fade } }, `uniform float uLit, uFade;\n${ROOM}`, { glow: SHINE });
  material.uniforms.uColour.value.set(colour);
  material.uniforms.uGlow.value = glow;
  material.uniforms.uTint.value = tint;
  const mesh = new THREE.Mesh(empty, material);
  mesh.name = name;
  // Trykket er med fra starten, så skjermkortet har det klart før det skal vises.
  const words = new THREE.Mesh(empty, print(signs, uLight));
  mesh.add(words);
  ready.then((parts) => {
    // Ting som alltid står sammen, tegnes i ett. others er [navn, x, z] for hver av de andre, sett fra denne.
    mesh.geometry = others ? mergeGeometries([parts[name].geometry, ...others.map(([other, x, z]) => parts[other].geometry.clone().translate(x, 0, z))]) : parts[name].geometry;
    if (parts[`${name}-skilt`]) words.geometry = parts[`${name}-skilt`].geometry;
    else mesh.remove(words);
  }).catch(() => {}); // feilen er alt skrevet ut
  return mesh;
}

// Trykket på platene.
function print(signs, uLight) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uSigns: signs, uLight }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uSigns; uniform vec3 uLight; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uSigns, vUv);
        gl_FragColor = vec4(c.rgb * (uLight * 1.7 + 0.04), c.a * 0.9);
        #include <colorspace_fragment>
      }`,
  });
}

// Deler som mangler, vises som et svakt lysbilde av seg selv.
export function ghost(file, name) {
  const mesh = new THREE.Mesh(empty, new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV, vP; void main() { vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform float uTime; varying vec3 vN, vV, vP;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
        float line = 0.45 + 0.55 * step(0.5, fract(vP.y * 90.0 - uTime * 0.6));
        gl_FragColor = vec4(vec3(0.2, 0.85, 0.5) * (0.05 + 0.4 * rim) * line, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  store(file).ready.then((parts) => {
    mesh.geometry = parts[name].geometry.clone();
    mesh.geometry.computeVertexNormals();
  }).catch(() => {});
  return mesh;
}

// Strøm bak glass, i strømkjernen og ampullen. Den siger oppover i tynne tråder.
export function plasma(colour, radius, height) {
  return new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 24, 1, true), new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uColour: { value: new THREE.Color(colour) } },
    vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform sampler2D uNoise; uniform vec3 uColour; uniform float uTime; varying vec3 vP, vN, vV;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        float a = atan(vP.z, vP.x) * 0.31831;
        float wave = texture2D(uNoise, vec2(a, vP.y * 1.6 - uTime * 0.12)).r - texture2D(uNoise, vec2(a * 2.0 + 0.3, vP.y * 2.3 - uTime * 0.2)).g;
        float thread = smoothstep(0.07, 0.0, abs(wave));
        float face = max(dot(n, v), 0.0);
        vec3 c = uColour * (0.05 + 0.35 * pow(face, 3.0) + 1.1 * thread * (0.3 + 0.7 * face)) + vec3(0.5) * thread * thread * face;
        c += vec3(0.35, 0.4, 0.4) * smoothstep(0.985, 1.0, dot(normalize(v + normalize(vec3(0.5, 0.6, 0.6))), n)); // glansen i glasset
        c += uColour * 0.12 * pow(1.0 - face, 3.0);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

// Et hjerte tegnet på en skjerm. r er halve bredden.
export function heart(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(x, y + r);
  pen.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.8, y - r * 1.4, x, y - r * 0.45);
  pen.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.7, y - r * 0.1, x, y + r);
  pen.fill();
}

// En rad med ruter der de første er tent.
export function cells(pen, x, y, w, h, many, lit, on = ON, off = DIM) {
  const wide = w / many;
  for (let i = 0; i < many; i++) {
    pen.fillStyle = i < lit ? on : off;
    pen.fillRect(x + i * wide, y, wide - Math.min(8, wide * 0.18), h);
  }
}

// Skjermene: svart glass, tynne linjer og ett slags bokstaver.
export const MONO = 'ui-monospace, "Roboto Mono", "Droid Sans Mono", monospace';
// Lampene på knapper, spaker og brytere. Bare lampa lyser. Resten er mørk maling og bart stål.
export const LAMP = '#e8c890'; // i bruk, eller klar til bruk
export const WARN = '#b8402a'; // farlig
export const ON = '#7dffb8';
export const DIM = '#2f6b4c';
export const BAD = '#ff7a5a';

export function blank(pen, w, h, tint = '125, 255, 184') {
  pen.globalAlpha = 1;
  pen.fillStyle = '#030605';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = `rgba(${tint}, .035)`;
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 1);
}

// Hvor bred teksten blir når den skrives med write, i punkter.
export function wideOf(pen, words, size, weight = 800) { pen.font = `${weight} ${size}px ${MONO}`; return pen.measureText(words).width; }

// room er plassen det er til teksten. Er den for lang, blir den mindre.
export function write(pen, words, x, y, size, colour = ON, { align = 'left', weight = 600, room = Infinity } = {}) {
  pen.fillStyle = colour;
  pen.font = `${weight} ${size}px ${MONO}`;
  const wide = room < Infinity ? pen.measureText(words).width : 0;
  if (wide > room) pen.font = `${weight} ${Math.floor((size * room) / wide)}px ${MONO}`;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
}
