// Det man ser langs ruta gjennom romskipet: bruene og sjaktene, ledningene, og kulissene fra alle banene, baklengs fra arenaen til jungelen (Peder 30.12.2026).
// Kulissene skal bare kjennes igjen. Hver er et malt lerret på en ramme med stag og lodd bak, og noen få ting i flatt treverk.
import * as THREE from 'three';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { indoors } from './slenge.js';
import { CAGE, DECKS, HIGH, LIP, SHAFTS } from './jaktvei.js';

const PICTURE = new URL('./bilder/kulisser-2.webp', import.meta.url).href;
const [COLS, ROWS] = [4, 2];
// Bildene i den rekkefølgen dere møter dem: nummer i bildet, midten i meter, veien det vender, bredde, høyde og hvor høyt det begynner.
const SETS = [
  [0, 59.72, 33.2, -90, 6.4, 5.6, 0.25],   // arenaen, bak dere der dere våkner
  [1, 56.24, 18.1, 90, 4.6, 4.6, 0.2], [1, 59.76, 18.1, -90, 4.6, 4.6, 0.2, true],   // kopiene
  [2, 50, 6.24, 0, 10.6, 6.2, 0.4],        // øya
  [3, 35.74, 17.2, -90, 9, 6.6, 0.4],      // ruinbyen
  [4, 27, 30, 90, 9, 7, 0.3],              // de skeive husene
  [5, 32.24, 46, 90, 7.4, 4.2, 0.2], [5, 35.76, 46, -90, 7.4, 4.2, 0.2, true],       // havet
  [6, 33.2, 56.6, 180, 5, 3.4, 0.1], [6, 25, 57.2, 180, 5, 3.4, 0.1, true],          // de gule gangene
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

// Bruene: rister av stål på to bjelker, med gule kanter, og veggene under med rør og trinn å klatre i.
function decks(steel, edge, pipes) {
  for (const [name, [cx, cy, w, h]] of Object.entries(DECKS)) {
    const [x0, z0, x1, z1] = [cx * CELL, cy * CELL, (cx + w) * CELL, (cy + h) * CELL];
    const [mx, mz, wide, deep] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    // Spiler med luft mellom, så du aner gulvet langt under deg.
    const long = Math.round(deep / 0.2);
    for (let i = 0; i < long; i++) steel.push(box(wide - 0.1, 0.05, 0.13, mx, HIGH - 0.026, z0 + (i + 0.5) * deep / long));
    for (const s of [-0.94, -0.32, 0.32, 0.94]) steel.push(box(0.08, 0.16, deep, mx + s * wide / 2, HIGH - 0.13, mz));
    for (const s of [-1, 1]) { edge.push(box(wide, 0.2, 0.07, mx, HIGH - 0.08, mz + s * (deep / 2 - 0.03))); edge.push(box(0.07, 0.2, deep, mx + s * (wide / 2 - 0.03), HIGH - 0.08, mz)); }
    if (name === 'd' || name === 'c' || name === 'b') for (const a of [x0 + 0.12, x1 - 0.12]) for (const b of [z0 + 0.12, z1 - 0.12]) steel.push(box(0.16, HIGH - 0.2, 0.16, a, (HIGH - 0.2) / 2, b));
  }
  // Veggen man klatrer langs: mørke plater, tre rør og trinn mellom dem.
  for (const { x, z, wide, out: [dx, dz] } of [...SHAFTS, { x: 42, z: 8, wide: 3.9, out: [-1, 0], bare: true }]) {
    const a = Math.atan2(dx, dz);
    const put = (g) => g.rotateY(a).translate(x, 0, z);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) steel.push(put(box(wide / 4 - 0.03, 0.96, 0.1, ((i + 0.5) / 4 - 0.5) * wide, 0.5 + k, 0.02)));
    for (const s of [-0.42, -0.14, 0.14, 0.42]) {
      pipes.push(put(new THREE.CylinderGeometry(0.055, 0.055, HIGH + 0.02, 10).translate(s * wide, HIGH / 2, 0.17)));
      for (const y of [0.35, 1.5, 2.65]) steel.push(put(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 10).translate(s * wide, y, 0.17)));
    }
    for (let y = 0.4; y < HIGH - 0.1; y += 0.36) for (const s of [-0.28, 0.28]) edge.push(put(new THREE.CylinderGeometry(0.026, 0.026, wide * 0.28, 7).rotateZ(Math.PI / 2).translate(s * wide, y, 0.17)));
  }
}

// En palme i flatt treverk på et brett med hjul, slik man ser den bakfra i et studio.
function palm(wood, green, steel, x, z, turn, high) {
  const put = (g) => g.rotateY(turn).translate(x, 0, z);
  const flat = (points, d = 0.03) => { const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); return Object.assign(g, { index: new THREE.BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1) }); };
  wood.push(put(flat([[-0.16, 0.2], [0.14, 0.2], [0.2, high * 0.5], [0.42, high], [0.24, high], [0.02, high * 0.5]])));
  for (let i = 0; i < 7; i++) {
    const a = -0.5 + i * 0.68;
    const leaf = [[0, 0.05], [0.4, 0.2], [0.95, 0.1], [1.35, -0.24], [0.92, -0.08], [0.45, -0.04], [0, -0.06]];
    green.push(put(flat(leaf).rotateZ(a).translate(0.33, high, 0.012 * (i % 3) - 0.01)));
  }
  steel.push(put(box(0.9, 0.06, 0.6, 0, 0.17, 0)), put(rod(0.02, V(0.1, high * 0.55, 0), V(0, 0.2, -0.28))));
  for (const a of [-0.36, 0.36]) for (const b of [-0.22, 0.22]) steel.push(put(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12).rotateZ(Math.PI / 2).translate(a, 0.07, b)));
}

// Studiohallen rundt det hele, som man ser når man er oppe på bruene: platevegger med søyler, lamper i taket, og vinduer der de sitter og ser på.
// Ett kall. Den tegnes sist av det som ikke er gjennomsiktig, så bare det som faktisk synes, koster noe.
const HALL = { x0: -5, x1: 71, z0: -5, z1: 67, y0: 2.4, y1: 13.6 };
function shell(uniforms) {
  const { x0, x1, z0, z1, y0, y1 } = HALL;
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.setIndex([...g.index.array].slice(0, 18).concat([...g.index.array].slice(24))); // uten bunn
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide,
    vertexShader: 'varying vec3 vAt, vN; void main() { vAt = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec3 vAt, vN;
      float line(float v, float wide) { float d = abs(v), w = fwidth(v); return smoothstep(wide + w, wide - w * 0.5, d) * min(1.0, wide / max(w, 1e-4) + 0.25); }
      void main() {
        vec3 c;
        float far = length(vAt - cameraPosition);
        if (abs(vN.y) > 0.5) { // taket: fagverk, og rader av lamper
          vec2 p = vAt.xz / vec2(5.0, 4.0), q = fract(p) - 0.5, id = floor(p);
          float beams = max(line(q.y * 4.0, 0.16), line(q.x * 5.0, 0.12));
          float brace = line((abs(q.x) - abs(q.y)) * 3.0, 0.05) * 0.6;
          float on = step(0.3, fract(sin(dot(id, vec2(12.7, 78.2))) * 437.5)); // noen er slått av
          float r = length(q * vec2(5.0, 4.0) * vec2(0.55, 1.0));
          c = vec3(0.016, 0.022, 0.026) + vec3(0.045, 0.058, 0.066) * max(beams, brace) * (0.5 + 1.6 * on * exp(-r * 1.1));
          c += on * (vec3(0.9, 0.95, 1.0) * smoothstep(0.34, 0.2, r) + vec3(0.09, 0.115, 0.13) * exp(-r * 1.4));
        } else {
          bool side = abs(vN.x) > 0.5;
          float u = side ? vAt.z : vAt.x, y = vAt.y;
          float bay = u / 6.0, k = fract(bay) - 0.5, id = floor(bay) + (side ? 40.0 : 0.0) + sign(vN.x + vN.z) * 9.0;
          float ribs = 0.5 + 0.5 * sin(u * 12.566);
          ribs = mix(ribs, 0.5, smoothstep(0.1, 0.5, fwidth(u) * 2.0));
          float worn = texture2D(uNoise, vec2(u * 0.06, y * 0.09)).r;
          vec3 plate = mix(vec3(0.05, 0.066, 0.072), vec3(0.085, 0.074, 0.06), smoothstep(0.5, 0.75, worn)) * (0.65 + 0.5 * ribs);
          float pool = exp(-pow(k * 2.6, 2.0)) * smoothstep(2.0, 12.5, y); // lyset faller nedover veggen fra taket
          vec3 tone = mix(vec3(0.75, 1.0, 1.1), vec3(1.25, 0.95, 0.65), step(0.6, fract(id * 0.37)));
          c = plate * (0.3 + 1.5 * pool * tone);
          c = mix(c, vec3(0.022, 0.028, 0.032), line((abs(k) - 0.5) * 6.0, 0.2)); // søylene
          c = mix(c, vec3(0.03, 0.036, 0.04), line(y - 5.7, 0.13));
          c += vec3(0.8, 0.12, 0.05) * smoothstep(0.1, 0.03, length(vec2(k * 6.0, y - 5.7))) * (0.55 + 0.45 * sin(uTime * 2.2 + id)); // små røde lamper på gangveien
          // Vinduene, og de som ser på.
          vec2 w = vec2(k * 6.0, y - 8.3);
          float glass = step(abs(w.x), 1.55) * step(abs(w.y), 1.35), frame = step(abs(w.x), 1.72) * step(abs(w.y), 1.52) - glass;
          c = mix(c, vec3(0.05, 0.058, 0.06), frame);
          if (glass > 0.5) {
            vec3 warm = mix(vec3(0.5, 0.2, 0.05), vec3(0.17, 0.05, 0.015), smoothstep(-1.2, 1.3, w.y)) * (0.75 + 0.35 * worn);
            float own = fract(sin(id * 91.7) * 43.7);
            vec2 h = w - vec2(0.35 * sin(uTime * 0.23 + id * 2.1) + (own - 0.5) * 0.7, -0.35 + 0.05 * sin(uTime * 0.9 + id));
            float edge = 0.03 + fwidth(y);
            float body = smoothstep(edge, -edge, length(h * vec2(1.35, 1.0)) - 0.52);
            body = max(body, smoothstep(edge, -edge, length((h + vec2(0.0, 1.15)) * vec2(0.75, 1.0)) - 0.72));
            c = mix(warm, vec3(0.012, 0.01, 0.01), body * step(0.22, own));
            float blink = smoothstep(0.0, 0.05, abs(fract(uTime * 0.11 + own) - 0.5) - 0.012);
            vec2 e = vec2(abs(h.x) - 0.17, (h.y - 0.02) / max(0.1, blink));
            c += vec3(0.95, 0.9, 0.75) * smoothstep(0.09, 0.05, length(e * vec2(0.8, 1.5))) * step(0.22, own);
          }
        }
        gl_FragColor = vec4(mix(c, vec3(0.03, 0.042, 0.048), 0.55 * smoothstep(12.0, 60.0, far)), 1.0); // litt dis langt borte
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 5;
  return m;
}

export function buildSets(parent, light = [0.55, 0.6, 0.64]) {
  const group = new THREE.Group();
  const uniforms = { uMap: { value: null }, uNoise: look.shared.uNoise };
  const [steel, edge, pipes, lamps, wood, green] = [[], [], [], [], [], []];
  frames(steel, lamps);
  decks(steel, edge, pipes);
  palm(wood, green, steel, 45.4, 6.75, 0.1, 4.6);
  palm(wood, green, steel, 54.4, 9.65, Math.PI - 0.08, 4.1);
  palm(wood, green, steel, 49.6, 9.7, Math.PI + 0.06, 4.9);
  // Kabelbunter langs veggene, så ledningene du svinger i, kommer fra et sted.
  for (const [a, b] of [[V(42, 3.6, 6.1), V(60, 3.9, 6.1)], [V(32.1, 3.7, 12), V(32.1, 3.4, 40)]]) for (let i = 0; i < 3; i++) pipes.push(rod(0.035 + 0.012 * i, a.clone().add(V(0, 0.12 * i, 0)), b.clone().add(V(0, 0.12 * i, 0)), 6));
  // Bjelkene ledningene henger i.
  for (const x of [52.7, 47.3]) steel.push(box(0.2, 0.26, 6, x, HIGH + 6.7, 8));
  for (const z of [25.4, 31.1]) steel.push(box(6, 0.26, 0.2, 34, HIGH + 6.7, z));
  // Og stengene bjelkene henger i, helt opp til taket.
  for (const x of [52.7, 47.3]) for (const z of [5.6, 10.4]) steel.push(rod(0.05, V(x, HIGH + 6.8, z), V(x, HALL.y1, z), 5));
  for (const z of [25.4, 31.1]) for (const x of [31.6, 36.4]) steel.push(rod(0.05, V(x, HIGH + 6.8, z), V(x, HALL.y1, z), 5));
  const hall = shell({ uNoise: look.shared.uNoise, uTime: look.shared.uTime });
  const pictured = pictures(uniforms);
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(...LAMP).multiplyScalar(1.3), fog: false, side: THREE.DoubleSide });
  const mats = [look.prop('#4d565c', { light, shine: 0.7 }), look.prop('#c99a1e', { light, shine: 0.35 }), look.prop('#a5502c', { light, shine: 0.65 }), lit, look.prop('#8a6a44', { light, shine: 0.1 }), look.prop('#4a6338', { light, shine: 0.1 })];
  for (const [i, list] of [steel, edge, pipes, lamps, wood, green].entries()) group.add(new THREE.Mesh(look.join(list), mats[i]));
  for (const i of [4, 5]) mats[i].side = THREE.DoubleSide;
  group.add(pictured, hall);
  parent.add(group);
  let gone = false;
  const ready = new THREE.TextureLoader().loadAsync(PICTURE).then((map) => {
    if (gone) { map.dispose(); return; }
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    uniforms.uMap.value = map;
  });
  return { group, ready, dispose() { gone = true; uniforms.uMap.value?.dispose(); for (const m of group.children) m.geometry.dispose(); for (const m of [...mats, pictured.material, hall.material]) m.dispose(); group.removeFromParent(); } };
}

// Buret i laboratoriet. Veggene står, og gitteret foran faller ned når Kiki drar i spaken.
export function buildCage(parent) {
  const { x, z, long, wide, high } = CAGE;
  const light = [0.55, 0.6, 0.64];
  const [bars, gate] = [[], []];
  const post = (list, px, pz, r = 0.028) => list.push(new THREE.CylinderGeometry(r, r, high, 8).translate(px, high / 2, pz));
  const rows = [0.06, high * 0.5, high];
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 10; i++) post(bars, x - long / 2 + (i / 10) * long, z + s * wide / 2);
    for (const y of rows) bars.push(box(long, 0.07, 0.07, x, y, z + s * wide / 2));
  }
  for (let i = 0; i <= 5; i++) post(bars, x - long / 2, z - wide / 2 + (i / 5) * wide); // så langt fra hverandre at Kiki kommer ut
  for (const y of rows) bars.push(box(0.07, 0.07, wide, x - long / 2, y, z));
  for (let i = 0; i < 6; i++) bars.push(box(0.05, 0.05, wide, x - long / 2 + ((i + 0.5) / 6) * long, high, z));
  for (const s of [-1, 1]) for (const k of [-1, 1]) bars.push(box(0.12, high + 0.1, 0.12, x + k * long / 2, high / 2, z + s * wide / 2));
  for (const s of [-1, 1]) bars.push(box(0.1, 2 * high + 0.1, 0.1, x + long / 2 + 0.12, high, z + s * wide / 2)); // skinnene gitteret går i
  for (let i = 0; i <= 8; i++) post(gate, x + long / 2, z - wide / 2 + (i / 8) * wide);
  for (const y of rows) gate.push(box(0.08, 0.09, wide, x + long / 2, y, z));
  const steel = look.prop('#6a7278', { light, shine: 0.8 });
  const paint = look.prop('#c99a1e', { light, shine: 0.4 });
  const walls = new THREE.Mesh(look.join(bars), steel);
  const drop = new THREE.Mesh(look.join(gate), paint);
  parent.add(walls, drop);
  let [want, at, speed] = [0, 0, 0];
  drop.position.y = high;
  return {
    shut(on) { want = on; if (!on) { at = speed = 0; drop.position.y = high; } },
    update(delta) {
      if (!want || at >= 1) return;
      speed += 9.8 * delta;
      at = Math.min(1, at + (speed * delta) / high);
      drop.position.y = high * (1 - at);
    },
    dispose() { for (const m of [walls, drop]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } },
  };
}

// Døra vaktene kommer ut av i kamerahallen. Den glir opp, det lyser rødt der inne, og så lukker den seg bak dem.
export const DOOR = { x: 41.9, z: 32.6, wide: 1.5, high: 2.15 };
export function buildDoor(parent) {
  const { x, z, wide, high } = DOOR;
  const light = [0.55, 0.6, 0.64];
  const half = wide / 2;
  const frame = [
    ...[-1, 1].map((k) => box(0.2, high + 0.16, 0.16, 0, (high + 0.16) / 2, k * (half + 0.08))), box(0.2, 0.16, wide + 0.32, 0, high + 0.08, 0), box(0.24, 0.03, wide, 0, 0.015, 0),
    ...[-1, 1].flatMap((k) => [0.4, 1.1, 1.8].map((y) => box(0.03, 0.09, 0.09, -0.115, y, k * (half + 0.08)))),
  ];
  const leaf = (k) => look.join([box(0.07, high, half, 0, high / 2, k * half / 2), box(0.03, 0.5, half * 0.66, -0.045, 1.5, k * half / 2), box(0.03, 0.7, half * 0.66, -0.045, 0.6, k * half / 2), box(0.05, high, 0.05, -0.02, high / 2, k * 0.03)]);
  const steel = look.prop('#5b656b', { light, shine: 0.75 });
  const paint = look.prop('#c99a1e', { light, shine: 0.4 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.003, 0.002), fog: false });
  const group = new THREE.Group();
  const back = new THREE.Mesh(look.join([box(0.02, high, wide, 0.06, high / 2, 0), box(0.05, 0.07, 0.5, -0.11, high + 0.08, 0)]), glow);
  const leaves = [-1, 1].map((k) => new THREE.Mesh(leaf(k), steel));
  group.add(new THREE.Mesh(look.join(frame), paint), back, ...leaves);
  group.position.set(x, 0, z);
  parent.add(group);
  let [open, left] = [0, 0];
  return {
    swing() { left = 2.2; },
    update(delta) {
      left = Math.max(0, left - delta);
      const want = left > 0 ? 1 : 0;
      if (open === want) return;
      open = want > open ? Math.min(1, open + delta * 3.2) : Math.max(0, open - delta * 1.6);
      const k = open * open * (3 - 2 * open);
      leaves.forEach((m, i) => { m.position.z = (i ? 1 : -1) * k * half * 0.93; m.scale.z = 1 - 0.86 * k; });
      glow.color.setRGB(0.02 + 1.1 * k, 0.003 + 0.1 * k, 0.002 + 0.04 * k);
    },
    dispose() { for (const m of group.children) m.geometry.dispose(); for (const m of [steel, paint, glow]) m.dispose(); group.removeFromParent(); },
  };
}
