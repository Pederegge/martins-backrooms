// Syr delene av en figur sammen til én, så skjermkortet får ett kall i stedet for ett per del, og én strek i stedet for flere.
// Hver del beholder bildet sitt. Et tall på hvert punkt sier hvilket av dem som gjelder.
import * as THREE from 'three';
import { toon } from './strek.js';

const MOST = 3; // så mange bilder får plass i det samme materialet
const done = new WeakMap(); // samme deler gir samme form, så fire venner deler den

function join(meshes) {
  const [head] = meshes;
  const kept = done.get(head.geometry);
  if (kept && kept.parts.every((g, i) => g === meshes[i]?.geometry) && kept.parts.length === meshes.length) return kept.whole;
  const whole = new THREE.BufferGeometry();
  const count = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
  for (const [name, size, Kind] of [['position', 3, Float32Array], ['normal', 3, Float32Array], ['uv', 2, Float32Array], ['skinIndex', 4, Uint16Array], ['skinWeight', 4, Float32Array], ['_strek', 1, Float32Array]]) {
    const all = new Kind(count * size);
    let at = 0;
    for (const { geometry: { attributes: { [name]: a } } } of meshes) for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) all[at++] = a.getComponent(i, k);
    whole.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  const part = new Float32Array(count);
  const index = [];
  let from = 0;
  meshes.forEach(({ geometry: g }, n) => {
    part.fill(n, from, from + g.attributes.position.count);
    for (let i = 0; i < g.index.count; i++) index.push(from + g.index.getX(i));
    from += g.attributes.position.count;
  });
  whole.setAttribute('part', new THREE.BufferAttribute(part, 1));
  whole.setIndex(index);
  done.set(head.geometry, { parts: meshes.map((m) => m.geometry), whole });
  return whole;
}

// materials er materialene i samme rekkefølge som delene i figuren, og rettes opp her. Hodet er først, for munnen hører til der.
export function sew(root, materials, wanted) {
  const all = [];
  root.traverse((o) => { if (o.isMesh) all.push(o); });
  const own = all.filter((o) => o.isSkinnedMesh && o.geometry.attributes._strek && o.geometry.index && wanted(o.name)).sort((a, b) => b.name.startsWith('Hodet') - a.name.startsWith('Hodet'));
  const [head] = own;
  if (own.length < 2 || own.length > MOST || !own.every((o) => o.skeleton.bones.every((b, i) => b === head.skeleton.bones[i]) && o.bindMatrix.equals(head.bindMatrix))) return;
  const looks = own.map((o) => materials[all.indexOf(o)]);
  if (!looks.every((m) => m.map)) return;
  const mesh = new THREE.SkinnedMesh(join(own), looks[0]);
  mesh.name = own.map((o) => o.name).join(' ');
  mesh.position.copy(head.position);
  mesh.quaternion.copy(head.quaternion);
  mesh.scale.copy(head.scale);
  const maps = looks.map((m) => m.map);
  mesh.userData.sewn = function sewn(shader) {
    toon(shader);
    maps.slice(1).forEach((map, i) => { shader.uniforms[`uMap${i + 1}`] = { value: map }; });
    if (maps.length < MOST) shader.uniforms.uMap2 = { value: maps[1] };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float part;\nvarying float vPart;')
      .replace('#include <begin_vertex>', 'vPart = part;\n#include <begin_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMap1;\nuniform sampler2D uMap2;\nvarying float vPart;')
      .replace('#include <map_fragment>', `
        vec4 one = texture2D(map, vMapUv), two = texture2D(uMap1, vMapUv), three = texture2D(uMap2, vMapUv);
        diffuseColor *= vPart < 0.5 ? one : vPart < 1.5 ? two : three;`);
  };
  mesh.userData.sewn.maps = maps; // for den som leser fargene ut av bildene, se studioting.js
  head.parent.add(mesh);
  mesh.bind(head.skeleton, head.bindMatrix);
  for (const o of own) o.removeFromParent();
  // Resten av materialene i den rekkefølgen figuren nå leses i.
  const left = [];
  root.traverse((o) => { if (o.isMesh) left.push(o === mesh ? looks[0] : materials[all.indexOf(o)]); });
  materials.splice(0, materials.length, ...left);
}
