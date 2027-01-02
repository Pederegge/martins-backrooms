// Klippen med fyrtårnet utenfor øya, bare på Quest 3. Den er for langt ute til at du kommer dit, og gir stranden noe stort å se mot.
// Stein, tårn og hus er ett kall, og lyskjeglen ett. Ingen av dem tegnes når du ser en annen vei.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { smooth } from './smaatt.js';

export const LIGHT = { x: -9, z: 74, top: 31.9 };
const noise = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const soft = (x, y) => { const [i, j] = [Math.floor(x), Math.floor(y)], [a, b] = [smooth(0, 1, x - i), smooth(0, 1, y - j)]; return (noise(i, j) * (1 - a) + noise(i + 1, j) * a) * (1 - b) + (noise(i, j + 1) * (1 - a) + noise(i + 1, j + 1) * a) * b; };
const rough = (x, y) => soft(x, y) * 0.55 + soft(x * 2.2, y * 2.2) * 0.28 + soft(x * 4.7, y * 4.7) * 0.17;

// En form til inn i haugen. color(x, y, z, nx, ny, nz) er fargen i punktet.
function pour(pile, g, color, scale) {
  const first = pile.position.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    pile.position.push(p[i], p[i + 1], p[i + 2]); pile.normal.push(n[i], n[i + 1], n[i + 2]);
    const a = Math.atan2(p[i + 2] - LIGHT.z, p[i] - LIGHT.x);
    pile.uv.push(...(Math.abs(n[i + 1]) > 0.75 ? [p[i] * scale, p[i + 2] * scale] : [a * 11 * scale, p[i + 1] * scale]));
    pile.tint.push(...color(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]));
  }
  for (const v of g.index.array) pile.index.push(v + first);
}

export function lighthouse(pile) {
  const { x: cx, z: cz } = LIGHT;
  // Klippen: loddrett stein i lag, smalere øverst, med gress på toppen.
  const cliff = new THREE.CylinderGeometry(1, 1, 1, 72, 20), p = cliff.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), t = p.getY(i) + 0.5, in_ = Math.hypot(p.getX(i), p.getZ(i)), [c, s] = [Math.cos(a), Math.sin(a)];
    const big = rough(c * 3 + 15, s * 3 + t * 2.2 + 20), crack = Math.abs(rough(c * 9 + 32, s * 9 + t * 1.3 + 30) - 0.5), shelf = ((t * 5 + big * 2) % 1) ** 3;
    const r = 11.5 + 6 * (1 - t) ** 2.2 + (big - 0.5) * 9 - 3.4 * (1 - smooth(0.02, 0.12, crack)) + 1.1 * shelf;
    p.setXYZ(i, cx + c * r * in_ * 1.25, 19 * t + (rough(c * 2 + 11, s * 2 + 19) - 0.5) * 5 * t - 1.6 + (in_ < 0.5 && t > 0.5 ? 1.4 : 0), cz + s * r * in_);
  }
  cliff.computeVertexNormals();
  pour(pile, cliff, (x, y, z, nx, ny) => {
    const wet = smooth(0, 3.5, y), grass = smooth(0.55, 0.85, ny) * smooth(8, 12, y), k = (0.3 + 0.38 * wet) * (0.75 + 0.5 * rough(x * 0.3 + 40, y * 0.5 + z * 0.3 + 60));
    return [k * (1 - 0.45 * grass), k * (0.98 + 0.05 * grass), k * (1.02 - 0.55 * grass)];
  }, 0.16);
  // Skjærene rundt
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 18 + noise(i, 1) * 8, s = 1 + noise(i, 2) * 1.9, g = new THREE.SphereGeometry(1, 8, 6), q = g.attributes.position;
    for (let j = 0; j < q.count; j++) { const [x, y, z] = [q.getX(j), q.getY(j), q.getZ(j)], k = s * (0.6 + 0.9 * rough(x * 2 + i * 3 + y + 20, z * 2 + y * 1.7 + 20)); q.setXYZ(j, cx + Math.cos(a) * r * 1.25 + x * k, y * k * (1 + noise(i, 3) * 1.3) - 0.3, cz + Math.sin(a) * r + z * k); }
    g.computeVertexNormals();
    pour(pile, g, (x, y) => { const k = 0.26 + 0.25 * smooth(0, 2, y); return [k, k, k * 1.04]; }, 0.16);
  }
  // Tårnet: brede striper i rødt og hvitt, galleri, lykt og tak
  const base = 17.4, red = [1.05, 0.13, 0.11], white = [1.75, 1.7, 1.6], iron = [0.16, 0.17, 0.19];
  const ring = (r0, r1, y0, y1, color, many = 20) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, many); g.translate(cx, base + (y0 + y1) / 2, cz); pour(pile, g, (x, y, z, nx, ny) => color.map((c) => c * (ny < -0.5 ? 0.4 : 1)), 0.1); };
  const width = (y) => 2.5 - 0.95 * (y / 13);
  for (let k = 0; k < 5; k++) ring(width(k * 2.6), width((k + 1) * 2.6), k * 2.6, (k + 1) * 2.6, k % 2 ? red : white);
  ring(1.6, 2.4, 12.6, 13.2, iron); ring(2.4, 2.4, 13.2, 13.3, iron);
  for (const h of [13.8, 14.25]) ring(2.36, 2.36, h, h + 0.07, iron);
  for (let i = 0; i < 12; i++) pile.box([cx + Math.cos(i * 0.5236) * 2.33, base + 13.75, cz + Math.sin(i * 0.5236) * 2.33], [0.07, 1.1, 0.07], { tint: iron });
  for (let i = 0; i < 8; i++) pile.box([cx + Math.cos(i * 0.785) * 1.2, base + 14.5, cz + Math.sin(i * 0.785) * 1.2], [0.1, 2.4, 0.1], { tint: iron });
  ring(1.75, 0.15, 15.7, 17.1, red); ring(0.08, 0.02, 17.1, 18.6, iron, 6);
  // Huset til fyrvokteren
  const [hx, hz] = [cx + 6.2, cz - 3.4];
  pile.box([hx, base + 1.3, hz], [4.4, 3.4, 3.4], { tint: white });
  for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(5, 0.2, 2.5).rotateX(s * 0.72).translate(hx, base + 3.75, hz + s * 0.92); pour(pile, g, () => [0.5, 0.12, 0.1], 0.2); }
}

// Lykten og de to lysstrålene som går rundt. Alt dreies i shaderen.
export function beams() {
  const p = [], k = [], index = [];
  const fan = (turn, tilt) => {
    const first = p.length / 3, [cols, rows] = [6, 10];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const u = (i / cols) * 2 - 1, far = 1.3 + (j / rows) ** 1.5 * 74, w = (0.7 + far * 0.06) * u; p.push(far, tilt ? w : 0, tilt ? 0 : w); k.push(u, j / rows, turn); if (i < cols && j < rows) { const q = first + j * (cols + 1) + i; index.push(q, q + 1, q + cols + 2, q, q + cols + 2, q + cols + 1); } }
  };
  for (const turn of [0, Math.PI]) for (const tilt of [0, 1]) fan(turn, tilt);
  const first = p.length / 3; // gløden i lykten, et kort som alltid vender mot deg
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(0, 0, 0); k.push(u, v, 9); }
  index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('kind', new THREE.Float32BufferAttribute(k, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: air, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 kind; uniform float uTime; varying vec3 vKind, vP;
      void main() {
        vKind = kind; vec3 at = vec3(${LIGHT.x.toFixed(1)}, ${LIGHT.top.toFixed(1)}, ${LIGHT.z.toFixed(1)});
        if (kind.z > 8.0) { vP = at; vec4 v = viewMatrix * vec4(at, 1.0); v.xy += kind.xy * 4.2; v.z += 2.0; gl_Position = projectionMatrix * v; return; }
        float a = uTime * 0.42 + kind.z, c = cos(a), s = sin(a);
        vP = at + vec3(position.x * c - position.z * s, position.y - position.x * 0.05, position.x * s + position.z * c);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vKind, vP;
      ${DUSTY}
      void main() {
        float d = length(vKind.xy), a = vKind.z > 8.0 ? 1.3 * exp(-d * d * 26.0) + 0.3 * exp(-d * 4.5) * smoothstep(1.0, 0.6, d) : pow(1.0 - vKind.x * vKind.x, 2.0) * pow(1.0 - vKind.y, 1.6) * 0.3;
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * a * uDim, 1.0);
      }`,
  }));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(LIGHT.x, LIGHT.top, LIGHT.z), 40); mesh.renderOrder = 4; mesh.name = 'fyrlys';
  return mesh;
}
