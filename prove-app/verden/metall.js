// Slitt metall fra Blender. Hver modell har tre bilder: farge, form (retningen på flaten) og data (rød: lys, grønn: ruhet, blå: bart metall).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import * as look from './flater.js';

const files = new Map();
const here = (path) => new URL(path, import.meta.url).href;

// Spillet legger skjermkortet inn her når det starter, så også de som ikke har det for hånden, får bildene sine klare på forhånd.
export const card = { renderer: null };
let queue = Promise.resolve();
// Ett bilde om gangen, hvert i sitt øyeblikk. De største tar så lang tid at to på rad merkes.
function send(renderer, map) {
  queue = queue.then(() => new Promise((next) => setTimeout(next, 20))).then(() => renderer.initTexture(map)).catch((error) => console.error(error));
  return queue;
}

async function picture(renderer, name, colour, more = {}) {
  const map = await new THREE.TextureLoader().loadAsync(here(`./bilder/${name}.webp`));
  Object.assign(map, { flipY: false, anisotropy: 8, colorSpace: colour ? THREE.SRGBColorSpace : THREE.NoColorSpace }, more);
  const to = renderer ?? card.renderer;
  if (to) { await map.image.decode?.().catch(() => {}); await send(to, map); } // til skjermkortet nå, så det ikke hakker når det skal vises
  return map;
}

// Svarer med { parts, maps }. parts er formene etter navn, og maps er bildene som uniforms. signs er sant når den har skilt, eller tallet bak navnet på skiltene når de er byttet.
export function loadBaked(name, renderer, signs = false) {
  if (!files.has(name)) {
    const file = Promise.all([
      new GLTFLoader().loadAsync(here(`./modeller/${name}.glb`)),
      picture(renderer, `${name}-farge`, true), picture(renderer, `${name}-form`), picture(renderer, `${name}-data`),
      signs ? picture(renderer, `${name}-skilt${signs === true ? '' : signs}`, true) : null,
    ]).then(([gltf, colour, form, data, text]) => {
      const parts = {};
      gltf.scene.updateMatrixWorld(true);
      for (const o of gltf.scene.children) parts[o.name] = o;
      return { parts, maps: { uMap: { value: colour }, uForm: { value: form }, uData: { value: data } }, text };
    });
    files.set(name, file);
    file.catch((error) => { files.delete(name); console.error(error); });
  }
  return files.get(name);
}

// Lys på en flate. spill() er én lampe, med glans som følger ruheten.
export const LIT = /* glsl */`
  vec3 spill(vec3 to, vec3 colour, float fade, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    float d2 = dot(to, to);
    vec3 l = to / sqrt(d2), h = normalize(l + v);
    float a = max(rough * rough, 0.03), nh = max(dot(n, h), 0.0);
    float d = nh * nh * (a * a - 1.0) + 1.0;
    float shine = min(a * a / (d * d) * 0.25, 9.0);
    return colour * max(dot(n, l), 0.0) * (base + f0 * shine) / (1.0 + d2 * fade);
  }`;

// lights er GLSL som regner ut hvor mye lys som treffer: vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough).
// frame er rommet lyset regnes i. Uten den regnes det i verden.
export function baked(maps, uniforms, lights, { frame = false, glow = '' } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, ...maps, uColour: { value: new THREE.Color('#ffffff') }, uGlow: { value: 0 }, uTint: { value: 0 }, ...uniforms },
    vertexShader: /* glsl */`
      ${frame ? 'uniform mat4 uCab;' : ''}
      varying vec2 vUv; varying vec3 vP, vV, vO; varying mat3 vTurn;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        ${frame ? 'm = uCab * m;' : ''}
        vUv = uv; vO = position;
        vP = (m * vec4(position, 1.0)).xyz;
        vV = ${frame ? '(uCab * vec4(cameraPosition, 1.0)).xyz' : 'cameraPosition'} - vP;
        vTurn = mat3(m);
        #ifdef USE_INSTANCING
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #endif
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uForm, uData; uniform vec3 uColour; uniform float uGlow, uTint;
      varying vec2 vUv; varying vec3 vP, vV, vO; varying mat3 vTurn;
      ${look.FINISH}
      ${LIT}
      ${frame ? '' : look.AROUND}
      ${lights}
      void main() {
        vec3 n = normalize(vTurn * (texture2D(uForm, vUv).xyz * 2.0 - 1.0)), v = normalize(vV);
        vec3 data = texture2D(uData, vUv).rgb, paint = texture2D(uMap, vUv).rgb;
        paint = mix(paint, paint * uColour, data.r * uTint);
        vec3 c = light(vP, n, v, paint * (1.0 - data.b), mix(vec3(0.045), paint * 1.3, data.b), clamp(data.g, 0.12, 1.0));
        ${frame ? '' : `float rough = clamp(data.g, 0.12, 1.0), rim = pow(1.0 - max(dot(n, v), 0.0), 5.0);
        c += around(reflect(-v, n), rough) * mix(mix(vec3(0.045), paint * 1.3, data.b), vec3(1.0), rim * (1.0 - rough)) * (1.0 - 0.5 * rough);`}
        c += uColour * uGlow * data.r * (0.55 + 0.45 * max(dot(n, v), 0.0));
        ${glow}
        gl_FragColor = vec4(film(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
