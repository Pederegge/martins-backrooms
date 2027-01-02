// Resten av blekkspruten som sover. Den er så stor at armene går rundt hele ytterkanten av dypet, opp langs fjellet og ut i mørket.
// Alt ligger utenfor kartet, så du kommer aldri borti det. Ett tegnekall.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { SEA } from './bane.js';
import * as look from './flater.js';

const ROUND = 11; // hjørner rundt en arm
const STEP = 2.6; // meter mellom hver ring

// Hver arm: tykkelsen innerst og ytterst, og punktene den går gjennom: hvor langt inn mot midten fra den som sover, høyde over bunnen, og hvor langt sør. Alt i meter.
const ARMS = [
  // Langs nordkanten, rundt hjørnet og sørover på den andre siden
  { thick: [6, 1.4], path: [[8, 4, -36], [28, 7, -33], [46, 3, -30], [62, 5, -20], [65, 12, -4], [61, 4, 9], [60, 3, 22], [62, 6, 36], [68, 16, 50]] },
  { thick: [5, 0.9], path: [[12, 8, -42], [32, 19, -43], [52, 9, -40], [71, 14, -28], [79, 27, -10], [73, 13, 6], [77, 5, 20], [86, 14, 36]] },
  { thick: [3.4, 0.5], path: [[18, 1, -30], [33, 9, -25], [45, 2, -19], [56, 1.5, -11], [59, 8, 1], [57, 3, 12], [59, 9, 19]] },
  // Den nære siden
  { thick: [5.6, 1.2], path: [[-8, 3, -36], [-25, 7, -29], [-31, 3, -13], [-26, 10, 1], [-23, 3, 14], [-22, 2, 26], [-26, 9, 40], [-36, 22, 52]] },
  { thick: [4.4, 0.8], path: [[-6, 8, -44], [-30, 21, -40], [-44, 9, -22], [-39, 19, -2], [-46, 34, 14]] },
  { thick: [2.6, 0.4], path: [[-14, 1, -28], [-21, 5, -19], [-20, 1.2, -8], [-24, 1.5, 3], [-20, 6, 11], [-23, 11, 18]] },
  // To som reiser seg opp i mørket bak den
  { thick: [4.6, 1.2], path: [[26, 2, -46], [36, 20, -50], [30, 38, -46], [42, 52, -42]] },
  { thick: [4.2, 1.0], path: [[-12, 4, -48], [-22, 24, -52], [-11, 41, -48], [-20, 56, -44]] },
];

// En arm. Den første siden av røret vender inn mot midten av bunnen, og der sitter sugekoppene.
function arm({ thick, path }, spot, centre) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => spot(...p)), false, 'centripetal');
  const length = curve.getLength(), rings = Math.round(length / STEP);
  const [position, normal, own, index] = [[], [], [], []]; // own er hvor langt ut på armen i egne tykkelser, vinkelen rundt, tykkelsen, og hvor langt ut fra 0 til 1
  const [at, along, inn, up, out] = Array.from({ length: 5 }, () => new THREE.Vector3());
  let walked = 0;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, r = thick[1] + (thick[0] - thick[1]) * (1 - t) ** 0.85;
    curve.getPointAt(t, at);
    curve.getTangentAt(t, along);
    inn.copy(centre).sub(at).addScaledVector(along, -along.dot(inn)).normalize();
    up.crossVectors(along, inn).normalize();
    if (i) walked += length / rings / r;
    for (let k = 0; k <= ROUND; k++) {
      const w = (k / ROUND) * Math.PI * 2;
      out.copy(inn).multiplyScalar(Math.cos(w)).addScaledVector(up, Math.sin(w));
      position.push(at.x + out.x * r, at.y + out.y * r, at.z + out.z * r);
      normal.push(...out);
      own.push(walked, w, r, t);
      if (i === rings || k === ROUND) continue;
      const p = i * (ROUND + 1) + k;
      index.push(p, p + 1, p + ROUND + 1, p + 1, p + ROUND + 2, p + ROUND + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 4));
  g.setIndex(index);
  return g;
}

// Kroppen bak hodet: en svær, foldet sekk som går opp i mørket.
function mantle(spot) {
  const g = new THREE.SphereGeometry(1, 26, 16), { position } = g.attributes, mid = spot(0, 12, -58);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const fold = 1 + 0.05 * Math.sin(p.x * 9 + p.y * 4) + 0.04 * Math.sin(p.y * 11 - p.x * 3);
    position.setXYZ(i, mid.x + p.x * 27 * fold, mid.y + p.y * (p.y > 0 ? 34 : 20) * fold, mid.z + p.z * 20 * fold);
  }
  g.computeVertexNormals();
  g.setAttribute('own', new THREE.Float32BufferAttribute(new Float32Array(position.count * 4).map((_, i) => [0, 3.14, 20, 0][i % 4]), 4));
  g.deleteAttribute('uv');
  return g;
}

// uStir er hvor våken den er. Da rører armene seg mer.
export function buildEdge(bane, uStir, x, z) {
  const { side } = bane.sleeper;
  const spot = (inward, high, south) => {
    const px = x + side * inward;
    return new THREE.Vector3(px, high - SEA - bane.abyss.extra(px, south), south);
  };
  const centre = new THREE.Vector3(32, -SEA - bane.abyss.extra(32, 4) + 5, 4);
  const mesh = new THREE.Mesh(mergeGeometries([...ARMS.map((a) => arm(a, spot, centre)), mantle(spot)]), new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uStir },
    vertexShader: /* glsl */`
      attribute vec4 own; uniform float uTime, uStir; varying vec3 vWorld, vN; varying vec4 vOwn;
      void main() {
        // Den puster tungt, og en langsom bølge går utover armene.
        float wave = sin(uTime * 0.32 - own.w * 7.0 + own.z), breath = sin(uTime * 0.75 - own.w * 3.0);
        vec3 p = position + normal * own.z * 0.025 * breath;
        p += vec3(0.7 * sin(uTime * 0.21 + own.w * 5.0), 0.9 * wave, 0.6 * cos(uTime * 0.18 + own.w * 6.0)) * smoothstep(0.0, 0.3, own.w) * (1.0 + 1.5 * uStir);
        vWorld = p; vN = normal; vOwn = own;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uStir; varying vec3 vWorld, vN; varying vec4 vOwn;
      ${look.FINISH}
      void main() {
        vec3 way = vWorld - cameraPosition; float d = length(way); way /= d;
        vec3 n = normalize(vN);
        vec4 big = texture2D(uNoise, vec2(vOwn.x * 0.11, vOwn.y * 0.16 + vWorld.y * 0.01)), small = texture2D(uNoise, vWorld.xy * 0.13 + vWorld.z * 0.09);
        // To rader sugekopper på siden som vender inn: en lys krage, og en mørk grop.
        float turn = vOwn.y > 3.14159 ? vOwn.y - 6.28318 : vOwn.y, row = step(0.0, turn);
        vec2 cup = vec2((fract(vOwn.x * 1.25 + row * 0.5) - 0.5) / 1.25, abs(turn) - 0.42);
        float r = length(cup) / 0.31, has = step(0.001, vOwn.w);
        float collar = smoothstep(1.0, 0.86, r) * smoothstep(0.5, 0.72, r) * has, pit = smoothstep(0.62, 0.4, r) * has;
        n = normalize(n + 0.75 * (vec3(big.r, small.g, big.b) - 0.5) + vec3(0.0, 0.5 * collar * sign(cup.x), 0.0));
        float top = max(n.y, 0.0), facing = max(dot(n, -way), 0.0), rim = pow(1.0 - facing, 3.0);
        vec3 water = waterAt(way);
        // Nesten svart, med et vått, kaldt skjær ovenfra. Sugekoppene er så vidt lysere.
        vec3 skin = mix(vec3(0.030, 0.018, 0.042), vec3(0.085, 0.050, 0.105), smoothstep(0.35, 0.7, small.r)) * (0.6 + 0.8 * big.g);
        skin = mix(skin, vec3(0.16, 0.11, 0.17), 0.75 * collar) * (1.0 - 0.85 * pit);
        vec3 c = skin * (vec3(0.10, 0.24, 0.30) * (0.5 + 2.6 * top * top) + vec3(0.6, 0.8, 0.9) * facing / (1.0 + 0.012 * d * d));
        c += vec3(0.012, 0.050, 0.060) * rim * (0.35 + top) * (1.0 + 0.6 * uStir);
        // Lenger ut er den bare en skygge, og til slutt er den borte i vannet.
        float dim = exp(-pow(d * 0.021, 1.6));
        gl_FragColor = vec4(finish((c * 1.7 * dim + water * mix(0.10, 1.0, smoothstep(34.0, 96.0, d))) * uDeep), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'ytterkanten';
  mesh.frustumCulled = false;
  mesh.visible = false; // Sleeper viser den når du er dypt nok
  return mesh;
}
