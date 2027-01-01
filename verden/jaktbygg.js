// Det man ser langs ruta gjennom romskipet: bruene og sjaktene, ledningene, og kulissene fra alle banene, baklengs fra arenaen til jungelen (Peder 30.12.2026).
// Kulissene skal bare kjennes igjen. Hver er et malt lerret på en ramme med stag og lodd bak, og noen få ting i flatt treverk.
import * as THREE from 'three';
import * as look from './flater.js';
import { indoors } from './slenge.js';
import { BEAMS } from './jaktfart.js';
import { TANKS, buildMachines, hunter } from './jaktmaskin.js';
import { RADIUS, LOW, HIGH, behind, body, glass, instanced, mesh } from './tanker.js';
import { frozen, sized } from './studioting.js';

const PICTURE = new URL('./bilder/kulisser-2.webp', import.meta.url).href;
const [COLS, ROWS] = [4, 2];
// Bildene i den rekkefølgen dere møter dem: nummer i bildet, midten i meter, veien det vender, bredde, høyde og hvor høyt det begynner.
const SETS = [
  [0, 59.72, 33.2, -90, 6.4, 2.5, 0.12],   // arenaen, bak dere der dere våkner
  [3, 56.24, 24.6, 90, 3.6, 2.5, 0.12], [2, 59.76, 25, -90, 3.6, 2.5, 0.12, true], [1, 52.3, 37.3, 90, 3, 2.5, 0.12], // ruinbyen, øya og kopiene
  [5, 27.7, 51.9, -90, 3, 2.4, 0.12], [6, 25, 57.2, 180, 5, 2.5, 0.12, true],  // havet og de gule gangene, bak munnen
  [7, 5.9, 59.7, 180, 7.4, 6.2, 0.2],      // jungelen, bak romjageren
];
const LAMP = [1.5, 1.32, 1];
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const rod = (r, a, b, sides = 7) => {
  const way = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r, r, way.length(), sides);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Ledningen man svinger i: tykk og mørk, tvunnet av flere, med en plugg i enden.
export function cables() {
  const light = [0.55, 0.6, 0.66];
  const plug = look.join([new THREE.CylinderGeometry(0.055, 0.075, 0.16, 12).translate(0, -0.04, 0), new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12).translate(0, -0.14, 0), ...[-1, 1].map((s) => box(0.018, 0.09, 0.03, 0.03 * s, -0.2, 0))]);
  return { rope: look.prop('#d0702c', { light, shine: 0.4 }), grip: { geometry: plug, material: indoors(light).grip.material } };
}

// Lerretene i ett kall, med lyset fra lampene over hvert av dem. Baksiden er rått lerret.
function pictures(uniforms) {
  const [position, uv, side, index] = [[], [], [], []];
  for (const [cell, x, z, turn, wide, high, low, flip] of SETS) {
    const a = THREE.MathUtils.degToRad(turn);
    const first = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      position.push(x + (u - 0.5) * wide * Math.cos(a), low + v * high, z - (u - 0.5) * wide * Math.sin(a));
      // Bildet er kvadratisk. Er lerretet bredere enn det er høyt, skjæres det bort oppe og nede.
      const [cw, ch] = wide > high ? [1, high / wide] : [wide / high, 1];
      const [s, t] = [0.5 + ((flip ? 1 - u : u) - 0.5) * cw * 0.98, 0.5 + (v - 0.5) * ch * 0.98];
      uv.push(((cell % COLS) + s) / COLS, 1 - (Math.floor(cell / COLS) + 1 - t) / ROWS);
      side.push(u, v);
    }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('side', new THREE.Float32BufferAttribute(side, 2));
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 side; varying vec2 vUv, vSide; varying vec3 vAt; void main() { vUv = uv; vSide = side; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uNoise; varying vec2 vUv, vSide; varying vec3 vAt;
      void main() {
        // Tre lamper ovenfra lager hver sin bue av lys, og lerretet er litt buklete og slitt nederst.
        float across = abs(fract(vSide.x * 3.0) - 0.5) * 2.0;
        float pool = 0.42 + 0.85 * smoothstep(1.25, 0.0, across * 0.75 + (1.0 - vSide.y) * 0.85);
        float folds = texture2D(uNoise, vec2(vSide.x * 0.9, vAt.y * 0.03)).r - 0.5;
        vec2 rim = smoothstep(vec2(0.0), vec2(0.012), min(vSide, 1.0 - vSide));
        vec3 c;
        if (gl_FrontFacing) {
          c = texture2D(uMap, vUv).rgb * pool * (1.0 + 0.5 * folds);
          c *= 1.0 - 0.45 * smoothstep(0.16, 0.0, vSide.y) * (0.5 + texture2D(uNoise, vAt.xz * 0.2 + vAt.y * 0.13).b);
        } else c = vec3(0.2, 0.17, 0.125) * (0.75 + 0.7 * folds) * (0.5 + 0.35 * vSide.y);
        gl_FragColor = vec4(mix(vec3(0.02), c, rim.x * rim.y), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

// Rammen, stagene med lodd bak, og armene med lampene foran.
function frames(steel, lamps) {
  for (const [, x, z, turn, wide, high, low] of SETS) {
    const a = THREE.MathUtils.degToRad(turn);
    const put = (g) => g.rotateY(a).translate(x, 0, z);
    const top = low + high;
    for (const s of [-1, 1]) steel.push(put(box(0.09, top + 0.1, 0.08, s * wide / 2, (top + 0.1) / 2, -0.05)));
    for (const y of [low, top]) steel.push(put(box(wide + 0.09, 0.09, 0.08, 0, y, -0.05)));
    for (const k of [-0.25, 0.25]) steel.push(put(box(0.06, high, 0.05, k * wide, low + high / 2, -0.06)));
    for (const k of [-1 / 3, 0, 1 / 3]) {
      steel.push(put(rod(0.02, V(k * wide, top, -0.04), V(k * wide, top + 0.34, 0.7))));
      steel.push(new THREE.CylinderGeometry(0.075, 0.13, 0.2, 12).rotateX(0.75).translate(k * wide, top + 0.3, 0.74).rotateY(a).translate(x, 0, z));
      lamps.push(new THREE.CircleGeometry(0.115, 14).rotateX(Math.PI / 2 + 0.75).translate(k * wide, top + 0.225, 0.672).rotateY(a).translate(x, 0, z));
    }
  }
}

// Setter inn kulissene og de tre hallene. Kroppene i glassene og bamsene på krokene kommer når figurene er hentet.
export function buildSets(parent, quest) {
  const light = [0.55, 0.6, 0.64];
  const group = new THREE.Group();
  const uniforms = { uMap: { value: null }, uNoise: look.shared.uNoise };
  const [steel, lamps] = [[], []];
  frames(steel, lamps);
  const mats = [look.prop('#4d565c', { light, shine: 0.7 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(...LAMP).multiplyScalar(1.3), fog: false, side: THREE.DoubleSide })];
  for (const [i, list] of [steel, lamps].entries()) group.add(new THREE.Mesh(look.join(list), mats[i]));
  const pictured = pictures(uniforms);
  group.add(pictured);
  parent.add(group);
  const halls = buildMachines(group, BEAMS.length);
  const machine = hunter();
  group.add(machine);
  // Glassene i tårnet.
  const tube = new THREE.CylinderGeometry(RADIUS, RADIUS, HIGH - LOW, 20, 1);
  const pane = new THREE.CylinderGeometry(RADIUS, RADIUS, HIGH - LOW, 20, 1, true);
  const [water, clear] = [mesh(instanced(tube, TANKS), behind()), mesh(instanced(pane, TANKS), glass(), 1)];
  const flesh = body(null);
  halls.extra[0].push(water, clear);
  group.add(water, clear);
  let gone = false;
  // Kroppene i glassene: fulle av detaljer nær deg, grove lenger unna, og ingen bak ryggen din.
  const crowd = [];
  let sorted = 0;
  const share = (delta, { head, forward }) => {
    if (crowd.length < 2 || !crowd[0].visible || (sorted -= delta) > 0) return;
    sorted = 0.15;
    const lists = [[], []];
    for (const o of TANKS) {
      const [dx, dy, dz] = [o.place[0] - head.x, o.place[1] - head.y, o.place[2] - head.z];
      const far = Math.hypot(dx, dy, dz);
      if (far > 5 && (dx * forward.x + dz * forward.z) / far < -0.1) continue;
      lists[far < 6.5 ? 0 : 1].push(o);
    }
    lists.forEach((list, i) => {
      const { geometry: g } = crowd[i];
      list.forEach((o, k) => { g.attributes.place.setXYZW(k, ...o.place); g.attributes.tint.setXYZ(k, ...o.tint); });
      g.instanceCount = list.length;
      g.attributes.place.needsUpdate = g.attributes.tint.needsUpdate = true;
    });
  };
  // Det som står ved kontrollrommet og der dere våkner, tegnes ikke når dere er høyt oppe i hallene. Hallene har egne vegger.
  let hidden = null;
  const hush = ({ game, feet, s, over }) => {
    const { world } = game;
    if (!world?.group) return;
    if (!hidden) {
      hidden = { west: [], east: [], jars: [] };
      const box = new THREE.Box3();
      const low = ({ index, attributes: { place } }) => { if (!place || (index?.count ?? 0) < 90) return false; for (let i = 0; i < place.count; i++) if (place.getY(i) > 2.5) return false; return true; };
      const alive = (o, root) => { for (let p = o; p && p !== root; p = p.parent) if (p.isBone || p.isSkinnedMesh || p.name === 'Skjelett') return true; return false; };
      for (const root of [world.group, quest.group]) root.traverse((o) => {
        if (!o.isMesh || alive(o, root)) return;
        const [ox, oz] = [o.matrixWorld.elements[12], o.matrixWorld.elements[14]];
        if (o.geometry.isInstancedBufferGeometry || !o.frustumCulled) { if (ox > 0.5 && ox < 27 && oz > 0.5) hidden.west.push(o); else if (root === world.group && low(o.geometry)) hidden.jars.push(o); return; }
        o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
        box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        if (box.max.x <= 28.3 && box.max.x > 0.5) hidden.west.push(o); else if (box.min.x >= 43.5 && box.min.z >= 15.5 && box.max.z <= 44) hidden.east.push(o);
      });
    }
    const { x, z } = game.head;
    const up = !over && !game.trip && feet > 3 && x > 28;
    const [west, east] = [!(up && !(z > 51 && x < 41)), !(up && x < 56)];
    if (west !== hidden.w) { hidden.w = west; for (const o of hidden.west) if (!o.userData.waits) o.layers.mask = Number(west); }
    if (east !== hidden.e) { hidden.e = east; for (const o of hidden.east) if (!o.userData.waits) o.layers.mask = Number(east); }
    const jars = !(!over && !game.trip && feet > 1.2 && x > 28); // glassene på gulvet i gangene, sett fra hallene
    if (jars !== hidden.j) { hidden.j = jars; for (const o of hidden.jars) if (!o.userData.waits) o.layers.mask = Number(jars); }
    void s;
  };
  const ready = new THREE.TextureLoader().loadAsync(PICTURE).then((map) => {
    if (gone) { map.dispose(); return; }
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    uniforms.uMap.value = map;
  });
  // Den samme apen i alle glassene. Det er Bo.
  quest.clones?.ready?.then(() => {
    if (gone || !quest.clones.crew.length) return;
    const { root } = quest.clones.crew[0].ape;
    for (const [grain, rough] of [[0.075, false], [0.12, true]]) {
      const apes = mesh(instanced(sized(frozen(root, null, grain, rough), 1.5, 0.98), TANKS), flesh);
      crowd.push(apes);
      halls.extra[0].push(apes);
      group.add(apes);
    }
  }).catch(console.error);
  const fast = new THREE.Vector3();
  return {
    group, ready, halls, machine,
    dent: (x, z, much) => halls.dent(x, z, much),
    update(delta, flight) {
      const { rush, brawls, chase, over, game: { head } } = flight;
      share(delta, flight.game);
      hush(flight);
      const { gate } = brawls;
      const fences = [];
      if (gate) for (let i = 0; i < 7; i++) { const y = gate.h + 0.12 + i * 0.32 * gate.much; const [[ax, az], [bx, bz]] = gate.line; fences.push({ from: V(ax, y, az), to: V(bx, y, bz), on: gate.much }); }
      halls.update(delta, { rush, head, fear: chase && !over ? flight.fear ?? 0 : 0, fences });
      machine.visible = Boolean(chase?.at) && !over && head.x > 27;
      if (!machine.visible) { machine.userData.was = null; return; }
      const was = machine.userData.was ??= chase.at.clone().add(V(1, 0, 0));
      machine.position.copy(chase.at);
      fast.copy(head).sub(chase.at);
      const want = Math.atan2(fast.x, fast.z);
      machine.rotation.y += Math.atan2(Math.sin(want - machine.rotation.y), Math.cos(want - machine.rotation.y)) * Math.min(1, 5 * delta);
      machine.rotation.z = 0.09 * Math.sin(flight.time * 5);
      was.copy(chase.at);
    },
    dispose() {
      gone = true;
      uniforms.uMap.value?.dispose();
      halls.dispose();
      group.traverse((o) => o.geometry?.dispose());
      for (const m of [...mats, pictured.material, water.material, clear.material, flesh]) m.dispose();
      group.removeFromParent();
    },
  };
}
