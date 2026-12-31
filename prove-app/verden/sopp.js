// Sopp i jungelen: klynger på røttene og hyller oppover stammene. Om dagen er de brune og myke.
// Når det mørkner, lyser de svakt nedenfra, så du ser hvor trærne er når du løper.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { GLOWING } from './kosmos.js';

const roll = (n) => { const v = Math.sin(n * 12.9898 + 1.3) * 43758.5453; return v - Math.floor(v); };
const lathe = (points, sides) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const kind = (g, k) => g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1));

// Én sopp er én meter bred. kind: 0 er stilken, 1 er hatten og 2 er undersiden.
function cap() {
  return mergeGeometries([
    kind(lathe([[0.13, -0.1], [0.09, 0.35], [0.075, 0.74]], 6), 0),
    kind(lathe([[0.5, 0.7], [0.47, 0.82], [0.34, 0.96], [0.16, 1.03], [0, 1.05]], 12), 1),
    kind(lathe([[0.06, 0.74], [0.5, 0.7]], 12), 2),
  ]);
}

// En hylle på stammen: en halv skive som peker ut langs z.
function shelf() {
  const half = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 9, -Math.PI / 2 - 0.25, Math.PI + 0.5);
  return mergeGeometries([kind(half([[0.5, 0], [0.49, 0.07], [0.3, 0.18], [0, 0.24]]), 1), kind(half([[0, -0.12], [0.5, 0]]), 2)]);
}

// jungle er jungelen, og sites er { x, z, r } for hver stamme. log er en stokk som ligger på tvers, der man står: { x, y, z, thick }.
export function mushrooms(jungle, sites, instanced, done, log = null) {
  const { bane } = jungle;
  const [caps, shelves, glows] = [[], [], []];
  sites.forEach(({ x, z, r }, i) => {
    // To klynger ved foten av hvert tre, og hyller i trapp på den ene siden.
    for (let c = 0; c < 2; c++) {
      if (roll(i * 7.1 + c) < 0.2) continue;
      const a = roll(i * 3.3 + c * 0.7) * Math.PI * 2;
      const out = r * (1.5 + 0.7 * roll(i + c * 2.9)) + 0.12;
      const [cx, cz] = [x + Math.cos(a) * out, z + Math.sin(a) * out];
      const many = 3 + Math.floor(roll(i + c * 5.5) * 5);
      for (let k = 0; k < many; k++) {
        const [px, pz] = [cx + (roll(i + k * 1.9 + c) - 0.5) * 0.5, cz + (roll(i + k * 2.7 + c) - 0.5) * 0.5];
        caps.push([[px, bane.earthAt(px, pz) - 0.01, pz, roll(i + k * 4.1)], [0.1 + 0.2 * roll(i + k * 3.7 + c) ** 1.5, a + k, 0, 0]]);
      }
      glows.push([[cx, bane.earthAt(cx, cz) + 0.03, cz, roll(i + c)], [1.5 + 0.7 * roll(i + c * 3), 0, 0, 0]]);
    }
    if (roll(i + 0.77) < 0.3) return;
    const a = roll(i * 1.7) * Math.PI * 2;
    const base = bane.earthAt(x, z);
    for (let k = 0; k < 5; k++) {
      const turn = a + (roll(i + k * 6.1) - 0.5) * 0.9;
      const up = 0.65 + k * 0.3 + 0.16 * roll(i + k * 2.3);
      const thick = r * 0.9;
      shelves.push([[x + Math.cos(turn) * thick, base + up, z + Math.sin(turn) * thick, roll(i + k * 1.1)], [0.3 + 0.34 * roll(i + k * 5.1), Math.PI / 2 - turn, 0, 0]]);
    }
  });
  if (log) for (let i = 0; i < 13; i++) {
    // Små hyller i flokk på siden mot deg, og tuster med sopp oppå.
    const x = log.x - 4.6 + 9.2 * ((i * 0.618) % 1);
    const wide = 0.33 * log.thick;
    for (let k = 0; k < 3; k++) shelves.push([[x + (k - 1) * 0.13, log.y + wide * (0.05 + 0.42 * roll(i + k * 2.1)), log.z + wide * 0.9, roll(i * 1.3 + k)], [0.12 + 0.13 * roll(i + k * 4.4), 0.5 * (roll(i + k) - 0.5), 0, 0]]);
    if (i % 2) for (let k = 0; k < 4; k++) caps.push([[x + 0.5 + 0.22 * (roll(i + k * 1.9) - 0.5), log.y + wide * 0.9, log.z + 0.16 * (roll(i + k * 2.7) - 0.5), roll(i + k * 4.1)], [0.05 + 0.08 * roll(i + k * 3.7), k, 0, 0]]);
  }
  const vertex = `attribute vec4 place, extra; attribute float kind; varying float vKind;
    void main() {
      float s = sin(extra.y), c = cos(extra.y);
      mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
      vec3 p = position; p.x += 0.12 * (place.w - 0.5) * p.y; p.y *= 0.8 + 0.7 * place.w;
      vP = place.xyz + turn * p * extra.x; vN = turn * normal; vUv = uv; vSeed = place.w; vKind = kind;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
    }`;
  const fragment = `varying float vKind;
    void main() {
      vec3 n = normalize(vN);
      float spots = texture2D(uNoise, vUv * vec2(2.0, 1.1) + vSeed).b, fine = texture2D(uNoise, vP.xz * 3.0 + vP.y).g;
      float lamella = 0.6 + 0.4 * sin(vUv.x * 190.0);
      vec3 hat = mix(vec3(0.42, 0.2, 0.09), vec3(0.62, 0.4, 0.2), vSeed) * (0.6 + 0.7 * fine);
      hat = mix(hat, vec3(0.78, 0.66, 0.46), smoothstep(0.56, 0.68, spots) * 0.7);
      vec3 pale = vec3(0.7, 0.58, 0.4);
      vec3 c = vKind < 0.5 ? pale * (0.5 + 0.5 * fine) : vKind < 1.5 ? hat : pale * lamella;
      c = lit(c, vP, n, 0.25, 0.12, vec2(shadeAt(vP).x, 1.0), 0.85);
      // Undersiden lyser i mørket, og litt av det skinner gjennom hatten.
      float breath = 0.75 + 0.25 * sin(uTime * 0.7 + vSeed * 12.0);
      c += vec3(0.1, 0.95, 0.6) * uDusk * breath * (vKind < 0.5 ? 0.12 : vKind < 1.5 ? 0.09 * (0.5 + spots) : 0.55 * lamella);
      ${done} }`;
  const plant = (shape, list) => jungle.add(instanced(shape, list.map(([p]) => p), jungle.make(vertex, fragment, { side: THREE.DoubleSide }), list.map(([, e]) => e)));
  plant(cap(), caps);
  plant(shelf(), shelves);
  // Skinnet på bakken under klyngene. Det tegnes bare når det er mørkt.
  const pools = jungle.add(instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glows.map(([p]) => p), jungle.make(`attribute vec4 place, extra;
    void main() { vUv = uv; vN = vec3(0.0, 1.0, 0.0); vSeed = place.w; vP = place.xyz + position * extra.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0); }`, `void main() {
      float r = distance(vUv, vec2(0.5)) * 2.0;
      float leaf = texture2D(uGround, vP.xz * 0.42).g;
      gl_FragColor = vec4(vec3(0.05, 0.5, 0.32) * pow(max(1.0 - r, 0.0), 1.8) * (0.25 + 1.6 * leaf) * uDusk * (0.75 + 0.25 * sin(uTime * 0.7 + vSeed * 12.0)) * (1.0 - vFog.a), 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING }), glows.map(([, e]) => e)), 2);
  return pools;
}
