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
      if (hair < 0.24 + 0.52 * vUp + bare) discard;
      diffuseColor.rgb *= mix(0.62, 1.22, vUp) * (0.88 + 0.24 * clump);`);
}

// Legger pels på en figur. layers er antall lag: flere er mykere, men tyngre å tegne.
export function grow(figure, { layers = 10, long = 0.020 } = {}) {
  const [uLayers, uLong] = [{ value: layers }, { value: long }];
  function fur(shader) { Object.assign(shader.uniforms, { uLayers, uLong }); pels(shader); }
  const coats = [];
  for (const mesh of figure.meshes) {
    if (!FURRY.test(mesh.name) || !mesh.geometry.attributes._pels || !mesh.isSkinnedMesh) continue;
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(mesh.geometry.index);
    for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) g.setAttribute(name, attribute);
    g.instanceCount = layers;
    const coat = new THREE.SkinnedMesh(g, litMaterial(mesh.userData.original, figure.uniforms, fur));
    coat.name = `${mesh.name} pels`;
    coat.bind(mesh.skeleton, mesh.bindMatrix);
    coat.frustumCulled = false;
    coat.renderOrder = mesh.renderOrder;
    mesh.parent.add(coat);
    coat.position.copy(mesh.position);
    coat.quaternion.copy(mesh.quaternion);
    coat.scale.copy(mesh.scale);
    coats.push({ coat, mesh });
  }
  return {
    coats,
    // Pelsen følger om delen den sitter på, vises.
    show(on = true) { for (const { coat, mesh } of coats) coat.visible = on && mesh.visible; },
    dispose() { for (const { coat } of coats) { coat.removeFromParent(); coat.material.dispose(); } },
  };
}
