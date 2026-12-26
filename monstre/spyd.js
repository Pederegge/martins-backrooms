// Spydene som står i sanden i arenaen. Du drar dem opp med venstre hånd, kaster dem, og henter dem igjen der de lander.
// Selve kastet er det samme som for våpnene du slår ut av hendene på fiendene, se Loose i duell.js.
import * as THREE from 'three';
import { BRONZE, Kit, MIRROR, MIRROR_UNIFORMS, STEEL } from './klinge.js';

export const LONG = 1.7; // fra enden av skaftet til odden, i meter. Midten er i origo, og odden peker mot pluss z
export const STANDS = [[27, 29], [39, 29], [27.5, 41], [38.5, 41]]; // her står de i arenaen, i meter
const RED = [0.30, 0.03, 0.02];
const LEATHER = [0.045, 0.020, 0.012];
const WOOD = [0.16, 0.085, 0.040];
let geometry = null;

function shape() {
  const kit = new Kit();
  const along = [Math.PI / 2, 0, 0];
  const tube = (from, to, thin, thick, tint, sides = 9) => kit.add(new THREE.CylinderGeometry(thick, thin, to - from, sides), tint, { at: [0, 0, (from + to) / 2], turn: along });
  tube(-0.80, 0.47, 0.0135, 0.0150, WOOD);
  tube(-0.86, -0.78, 0.004, 0.0170, STEEL);               // sko i enden
  for (const z of [-0.77, -0.70, 0.40, 0.46]) tube(z - 0.006, z + 0.006, 0.0195, 0.0195, BRONZE, 12);
  tube(-0.12, 0.13, 0.0180, 0.0185, LEATHER, 10);           // lær rundt grepet
  for (let i = 0; i < 6; i++) kit.add(new THREE.TorusGeometry(0.0182, 0.0016, 4, 10), WOOD, { at: [0, 0, -0.10 + i * 0.042], turn: [0.35, 0, 0] });
  tube(0.45, 0.56, 0.0175, 0.0110, STEEL, 10);
  // Bladet: smalt inn mot skaftet, bredt på midten og spisst, med en rygg på hver side.
  const outline = [[0.50, 0.012], [0.555, 0.052], [0.60, 0.050], [0.72, 0.030], [0.85, 0]];
  const p = [];
  for (let i = 0; i < outline.length - 1; i++) {
    const [[z0, w0], [z1, w1]] = [outline[i], outline[i + 1]];
    const [t0, t1] = [0.011 * (1 - i / 4), 0.011 * (1 - (i + 1) / 4)];
    for (const s of [-1, 1]) for (const u of [-1, 1]) {
      const quad = [[0, u * t0, z0], [s * w0, 0, z0], [s * w1, 0, z1], [0, u * t1, z1]];
      const order = s * u > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const k of order) p.push(...quad[k]);
    }
  }
  const blade = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  blade.computeVertexNormals();
  kit.add(blade, STEEL);
  // To røde bånd som henger under bladet.
  for (const s of [-1, 1]) kit.add(new THREE.BoxGeometry(0.022, 0.0025, 0.17), RED, { at: [s * 0.020, -0.012, 0.335], turn: [0.10, s * 0.13, s * 0.5] });
  return kit.mesh(null).geometry;
}

export function spearMesh() {
  geometry ??= shape();
  return new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: MIRROR_UNIFORMS, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 tint; varying vec3 vTint, vN, vWorld; void main() { vTint = tint; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vTint, vN, vWorld; ${MIRROR}
      void main() {
        vec3 view = normalize(cameraPosition - vWorld), n = normalize(vN);
        if (dot(n, view) < 0.0) n = -n;
        float metal = smoothstep(0.30, 0.45, vTint.b);
        vec3 c = vTint * room(reflect(-view, n)) * mix(0.8, 1.9, metal) + vTint * (0.34 + 0.24 * n.y) * mix(1.6, 0.7, metal);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}
