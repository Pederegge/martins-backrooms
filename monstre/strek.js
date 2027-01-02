// Tegneseriestilen: lys og skygge i to trinn, og en mørk strek rundt figuren.
// Gjelder figurer som har _strek på punktene fra Blender. Tallet sier hvor tykk streken er der, og 0 er ingen strek.
import * as THREE from 'three';
import { shared } from '../verden/flater.js';
import { LIGHT, outlines } from '../verden/svake.js';
import { dressing } from './drakt.js';
import { litMaterial } from './figur.js';

const INK = new THREE.Color('#0b1030');

// Skyggen har en tydelig kant i stedet for å gli over. Litt av det myke lyset blir igjen, så figuren hører hjemme i rommet.
export function toon(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('outgoingLight = mix(outgoingLight * (six + torch)', `
        vec3 around = (uSix[0] + uSix[1] + uSix[2] + uSix[3] + uSix[4] + uSix[5]) / 6.0;
        vec3 wn1 = normalize(vWn);
        float high = dot(vSix, vec3(0.33)) / max(dot(around, vec3(0.33)), 0.0001) + 0.16 * wn1.y;
        float kant = 1.0 - max(0.0, -dot(normalize(vView), wn1));
        vec3 flat2 = around * (mix(0.74, 1.12, smoothstep(0.90, 0.96, high)) + 0.16 * smoothstep(0.64, 0.70, kant) * smoothstep(0.90, 0.96, high));
        outgoingLight = mix(outgoingLight * (mix(flat2, vSix, 0.25) + torch)`);
  // En bøyd arm kan brette en trekant, så den vender innsiden ut. Da tegnes den som pels, ellers ser man den mørke streken bak som et hull.
  shader.fragmentShader = shader.fragmentShader.replace('vec3 wN = normalize(vWn), six = vSix;', 'if (!gl_FrontFacing && dot(normalize(vView), normalize(vWn)) > 0.1) discard;\n        vec3 wN = normalize(vWn), six = vSix;');
  dressing(shader, shared.uTime);
}

// Streken er baksiden av den samme formen, litt større. Den blir tykkere på avstand, så den ikke forsvinner.
function hull(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float _strek;\nattribute vec3 inked;\nvarying vec3 vInked;\nvarying float vMine;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vInked = inked;
      mvPosition.xyz -= normalize(transformedNormal) * _strek * (1.0 + 1.3 * max(dott, 0.0)) * clamp(-mvPosition.z * 0.0026, 0.0012, 0.0090); // tuppen av en dott trenger mer for at streken skal bli hel
      gl_Position = projectionMatrix * mvPosition;
      // Ser du ned på din egen mage, er du så nær at du ville sett streken fra innsiden.
      vec3 over = cameraPosition - modelMatrix[3].xyz;
      vMine = step(abs(position.x), 0.23) * step(length(over.xz), 0.4) * step(0.3, over.y) * step(over.y, 1.0);`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vMine;\nvarying vec3 vInked;')
    .replace('#include <color_fragment>', '#include <color_fragment>\nif (vInked.r > 0.0) diffuseColor.rgb = vInked;') // pels har strek i sin egen farge, se dotter.js
    // Der formen bretter seg ved en bøyd arm, kan baksiden havne foran. Vender den mot deg, er det ingen kant der.
    .replace('#include <map_fragment>', 'if (vMine > 0.01 || dot(normalize(vView), normalize(vWn)) > 0.0) discard;');
}

// Tegner streken rundt en figur. Den heter det samme som delen den hører til, så de skjules og ryddes bort sammen.
export function ink(figure) {
  for (const mesh of [...figure.meshes]) {
    if (!mesh.isSkinnedMesh || !mesh.geometry.attributes._strek) continue;
    const from = { name: 'Strek', color: INK, map: null, vertexColors: false, side: THREE.BackSide, alphaTest: 0 };
    const line = new THREE.SkinnedMesh(mesh.geometry, litMaterial(from, figure.uniforms, hull));
    Object.assign(line.material, { polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 }); // bak figuren, så den ikke stikker gjennom i folder
    line.name = `${mesh.name} strek`;
    line.userData.original = from;
    line.bind(mesh.skeleton, mesh.bindMatrix);
    line.frustumCulled = false;
    line.renderOrder = mesh.renderOrder;
    line.visible = mesh.visible;
    // Den er like tung som figuren selv, så den lette utgaven slår av alle på en gang. Lag og visible på formen brukes av andre.
    if (LIGHT) Object.defineProperty(line.material, 'visible', { get: () => outlines.on, set() {} });
    line.position.copy(mesh.position);
    line.quaternion.copy(mesh.quaternion);
    line.scale.copy(mesh.scale);
    mesh.parent.add(line);
    figure.meshes.push(line);
  }
}
