// Kjempeansiktet i fjellet på lavabanen, bare på Quest 3. Det tar plassen til apekongen i jern: samme sted, samme brøl og samme lava ut av munnen, bare så stort som hele veggen.
// Ansiktet er en del av fjellveggen (samme haug og stoff), så det koster ingen nye tegnekall. Bare øynene tegnes for seg.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { shared } from './flater.js';
import { smooth } from './smaatt.js';

const [WIDE, HIGH, DEEP, FOOT] = [1.08, 0.74, 0.8, 2]; // målene mot formen under
const MID = 27;                                 // midten av ansiktet, på x
const noise = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const soft = (x, y) => { const [i, j] = [Math.floor(x), Math.floor(y)], [a, b] = [smooth(0, 1, x - i), smooth(0, 1, y - j)]; return (noise(i, j) * (1 - a) + noise(i + 1, j) * a) * (1 - b) + (noise(i, j + 1) * (1 - a) + noise(i + 1, j + 1) * a) * b; };
const rough = (x, y) => soft(x, y) * 0.55 + soft(x * 2.2, y * 2.2) * 0.28 + soft(x * 4.7, y * 4.7) * 0.17;
const bell = (v) => Math.exp(-v * v);

const eye = (x, y, s) => Math.hypot((x - s * 6.6) / 3.6, (y - 25.5 + Math.abs(x) * 0.12) / 1.9);
const mouth = (x, y) => Math.hypot(x / 7.6, (y - 9.3) / 4.2);

// Hvor langt ansiktet stikker ut fra veggen. Dette er et apeansikt: lave, tunge bryn, bred nese og en stor snute rundt munnen.
export function relief(x, y) {
  const head = Math.hypot(x / 17, (y - 19) / (y > 19 ? 17.5 : 24)), wide = Math.abs(x);
  let z = 11 * Math.sqrt(Math.max(0, 1 - head * head * 0.92));
  z += 3.6 * bell((y - 29.5 - wide * 0.16) / 1.9) * (1 - smooth(11, 16, wide));       // brynene
  for (const s of [-1, 1]) { z -= 5 * (1 - smooth(0.6, 1.3, eye(x, y, s))); z += 3.2 * Math.exp(-(((x - s * 9) / 3.4) ** 2) - ((y - 19.5) / 3) ** 2); }
  z += 4.6 * bell(x / (1.7 + (28 - y) * 0.17)) * smooth(14.5, 17, y) * (1 - smooth(25, 31, y)); // nesa
  for (const s of [-1, 1]) z -= 2.6 * Math.exp(-(((x - s * 1.7) / 0.85) ** 2) - ((y - 16.6) / 0.8) ** 2);
  z += 2.4 * bell((Math.hypot(x / 11.5, (y - 9.6) / 7) - 0.72) / 0.3);                  // snuten
  z -= 9 * (1 - smooth(0.7, 1.12, mouth(x, y)));
  z += 1.8 * bell((mouth(x, y) - 1.25) / 0.2);                                          // leppene
  for (const s of [-1, 1]) for (const [at, up] of [[4.6, 1], [5.2, -1]]) z += 5.5 * Math.exp(-(((x - s * at) / 0.85) ** 2)) * smooth(0, 1, up * (y - 9.3) / 4.2 + 0.1) * (1 - smooth(0.85, 1.1, mouth(x, y))); // tennene
  z += (rough(x * 0.35 + 9, y * 0.35 + 40) - 0.5) * 2.2 + (rough(x * 1.1 + 50, y * 1.1 + 4) - 0.5) * 0.7;
  z -= 1.4 * (1 - smooth(0, 0.025, Math.abs(rough(x * 0.22 + 33, y * 0.22 + 7) - 0.5)));  // sprekkene
  return z - Math.max(0, head - 0.97) * 16; // utenfor hodet går det inn i fjellet igjen
}

// Hvor hulveggen er, omtrent som i cave() i lava.js. Ansiktet følger den oppover og til sidene.
function wallAt(x, y) {
  const t = Math.asin(Math.min(0.98, (y + 2) / 30)) / 1.5, r = 41 * Math.max(0, Math.cos(Math.max(0, t - 0.15) * 1.84)) ** 0.8;
  return 36 - 1.1 * Math.sqrt(Math.max(0, r * r - (x - 30) ** 2)) + 1.5;
}
const at = (x, y) => [MID + x * WIDE, y * HIGH + FOOT, Math.min(3, wallAt(MID + x * WIDE, Math.min(24, y * HIGH + FOOT))) + relief(x, y) * DEEP - 1.5];

// Legger ansiktet i haugen med stein.
export function face(pile) {
  const [cols, rows] = [84, 84], first = pile.position.length / 3;
  const g = new THREE.BufferGeometry(), p = [], index = [], depth = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const [x, y] = [(i / cols - 0.5) * 42, (j / rows) * 40];
    p.push(...at(x, y)); depth.push(relief(x, y));
    if (i < cols && j < rows) { const q = j * (cols + 1) + i; index.push(q, q + 1, q + cols + 2, q, q + cols + 2, q + cols + 1); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals();
  for (const v of p) pile.position.push(v);
  for (const v of g.attributes.normal.array) pile.normal.push(v);
  const look = (i, j) => depth[Math.min(rows, Math.max(0, j)) * (cols + 1) + Math.min(cols, Math.max(0, i))];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const [x, y] = [(i / cols - 0.5) * 42, (j / rows) * 40], q = (j * (cols + 1) + i) * 3;
    pile.uv.push(p[q] * 0.2, p[q + 1] * 0.2);
    // Mørkt i gropene, lyst på det som stikker fram, og lyset kommer nedenfra.
    const here = look(i, j), round = (look(i - 3, j) + look(i + 3, j) + look(i, j - 3) + look(i, j + 3)) / 4;
    const nook = Math.min(1.7, Math.max(0.05, 0.85 + (here - round) * 0.9)), down = Math.max(0, -g.attributes.normal.array[q + 1]);
    const near = Math.exp(-Math.max(0, mouth(x, y) - 1) * 2.4), k = 0.36 * nook * (0.16 + 0.3 * Math.exp(-y * 0.05) + 1.9 * down) * (1 - 0.8 * smooth(29, 37, y));
    pile.tint.push(k * (1 + 1.3 * near), k * (0.9 + 0.35 * near), k * (0.9 + 0.05 * near));
  }
  for (const v of index) pile.index.push(v + first);
}

// Hvor lavaen renner ut: midt i munnen, nede ved leppa.
export const LIP = (() => { const [x, y, z] = at(0, 5.2); return [x, y + 0.5, z - 0.6]; })();

// Øynene og gapet: glødende stein. uAwake er hvor våken han er, den samme som for apekongen.
export function embers() {
  const p = [], uv = [], index = [];
  const disc = (cx, cy, rx, ry, out, kind) => {
    const first = p.length / 3, n = 20, [, , back] = at(cx, cy), steep = kind ? 0 : (at(cx, cy + ry)[2] - at(cx, cy - ry)[2]) / (2 * ry);
    const put = (x, y, r) => { const [a, b] = at(x, y); p.push(a, b, back + (y - cy) * steep * 0.6 + out); uv.push(r, kind); };
    put(cx, cy, 0);
    for (const r of [0.5, 1]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; put(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r, r); }
    for (let i = 0; i < n; i++) { const k = (i + 1) % n; index.push(first, first + 1 + i, first + 1 + k, first + 1 + i, first + 1 + n + i, first + 1 + n + k, first + 1 + i, first + 1 + n + k, first + 1 + k); }
  };
  for (const s of [-1, 1]) disc(s * 6.4, 25, 2.9, 1.5, 1.5, 0);
  disc(0, 9.3, 7.4, 4.1, 0.6, 1);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uAwake: { value: 0.42 } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uAwake; varying vec2 vUv; varying vec3 vP;
      ${DUSTY}
      void main() {
        float a = texture2D(uNoise, vP.xy * 0.11 + uTime * vec2(0.006, -0.012)).r, b = texture2D(uNoise, vP.xy * 0.4 - uTime * vec2(0.01, 0.02)).g;
        float heat = (1.0 - vUv.x * vUv.x) * (vUv.y < 0.5 ? 0.45 + 1.1 * uAwake : 0.3 + 0.75 * uAwake) + 0.9 * (a * 0.6 + b * 0.4 - 0.5);
        vec3 c = mix(vec3(0.16, 0.012, 0.004), vec3(1.35, 0.26, 0.025), smoothstep(0.0, 0.5, heat));
        c = mix(c, vec3(2.6, 1.15, 0.25), smoothstep(0.5, 1.15, heat));
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}
