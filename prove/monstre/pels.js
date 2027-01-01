// Tykk, myk pels: flere tynne lag utenpå hverandre, der hvert lag har færre strå enn det under.
// Alle lagene tegnes i ett kall. _PELS fra Blender sier hvor lang den er, og 0 er bar hud.
import * as THREE from 'three';
import { litMaterial } from './figur.js';

const FURRY = /^(Kropp|Hodet|Bein)$/;

function pels(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uLayers;\nuniform float uLong;\nattribute float _pels;\nvarying float vGrow;\nvarying float vUp;\nvarying vec3 vRest;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vUp = (float(gl_InstanceID) + 1.0) / uLayers;
      vRest = position;
      vGrow = _pels;
      // Stråene står ut fra huden og henger litt ned mot tuppen.
      transformed += (normal + vec3(0.0, -0.55, 0.0) * vUp) * uLong * vUp * _pels;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vUp;
      varying float vGrow;
      varying vec3 vRest;
      float grain(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float strands(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(grain(i), grain(i + vec3(1, 0, 0)), f.x), mix(grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), f.x), mix(grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float bare = 1.0 - smoothstep(0.05, 0.6, vGrow);
      float clump = strands(vRest * vec3(60.0, 34.0, 60.0));
      float hair = strands(vRest * vec3(330.0, 190.0, 330.0)) * 0.72 + clump * 0.28;
      // Myk kant på hvert strå, så pelsen ikke blir hakkete.
      float over = hair - 0.24 - 0.52 * vUp - bare;
      diffuseColor.a *= clamp(over / max(fwidth(hair), 0.001) + 0.5, 0.0, 1.0);
      if (diffuseColor.a < 0.02) discard;
      diffuseColor.rgb *= mix(0.62, 1.22, vUp) * (0.88 + 0.24 * clump);`);
}

// Geometrien deles mellom alle figurer fra samme fil, én for hvert antall lag.
const sheets = new Map();
const THIN = 3; // så mange lag er det når brillene ikke henger med
const EXTRA = 1.7; // og så mange flere når Quest 3 har plass til det
let [sparse, dense] = [false, false];

const spread = (made) => { made.g.instanceCount = made.uLayers.value = sparse ? Math.min(THIN, made.layers) : Math.round(made.layers * (dense ? EXTRA : 1)); };

// Færre lag i all pelsen, så den blir lettere å tegne.
export function thinner(on) {
  if (sparse === on) return;
  sparse = on;
  for (const made of sheets.values()) for (const one of made.values()) spread(one);
}

export function thicker(on) {
  if (dense === on) return;
  dense = on;
  for (const made of sheets.values()) for (const one of made.values()) spread(one);
}

function sheet(geometry, layers) {
  if (!sheets.has(geometry)) sheets.set(geometry, new Map());
  const made = sheets.get(geometry);
  if (!made.has(layers)) {
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) g.setAttribute(name, attribute);
    const one = { g, layers, uLayers: { value: layers } };
    spread(one);
    made.set(layers, one);
  }
  return made.get(layers);
}

// Legger pels på en figur. layers er antall lag: flere er mykere, men tyngre å tegne. long er lengden i meter.
// Lagene blir en del av figuren og heter det samme som delen de sitter på, så de skjules og ryddes bort sammen med den.
// Figuren må ha sin egen kopi av filen (own: true).
export function grow(figure, { layers = 6, long = 0.020 } = {}) {
  const uLong = { value: long };
  if (!figure.meshes.some((m) => m.geometry.attributes._pels)) return; // glatte figurer har ikke pels
  for (const mesh of [...figure.meshes]) {
    // De løse stråene trengs ikke når pelsen er der.
    if (/ ?hår/.test(mesh.name.normalize('NFC').replaceAll('_', ' ')) && !mesh.name.startsWith('Stubb')) mesh.material.visible = false;
    if (!FURRY.test(mesh.name) || !mesh.geometry.attributes._pels || !mesh.isSkinnedMesh) continue;
    const { g, uLayers } = sheet(mesh.geometry, layers);
    const fur = function fur(shader) { Object.assign(shader.uniforms, { uLayers, uLong }); pels(shader); };
    const coat = new THREE.SkinnedMesh(g, litMaterial(mesh.userData.original, figure.uniforms, fur));
    coat.material.alphaToCoverage = true;
    coat.name = `${mesh.name} pels`;
    coat.userData.original = mesh.userData.original;
    coat.bind(mesh.skeleton, mesh.bindMatrix);
    coat.frustumCulled = false;
    coat.renderOrder = mesh.renderOrder;
    coat.visible = mesh.visible;
    coat.position.copy(mesh.position);
    coat.quaternion.copy(mesh.quaternion);
    coat.scale.copy(mesh.scale);
    mesh.parent.add(coat);
    figure.meshes.push(coat);
  }
}
