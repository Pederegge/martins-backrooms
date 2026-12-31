// Lyset og lufta på operasjonsrommet: de store lampene over benken, røyken de lyser gjennom, og støvet som svever.
// Alt er i rommet til benken: origo er øynene dine, og lampene henger over deg.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { GLOWING, shader } from './kosmos.js';

// Hvor lampene henger, og hvor store de er: x, y, z og radius.
const LAMPS = [[0, 1.55, -0.55, 0.62], [-0.98, 1.62, -0.2, 0.42], [1.02, 1.7, 0.0, 0.44], [-0.72, 1.85, -1.4, 0.36], [0.1, 1.95, 0.55, 0.38], [0.05, 2.25, -1.95, 0.36]];
const AIM = new THREE.Vector3(0, -0.4, -0.7);    // dit peker de
const SHEETS = [-0.8, -1.5, -2.6];               // så langt foran deg henger røyken. Hvert slør koster i brillene, så det er bare tre
const DUST = 70;

const flat = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));

// Lyset som treffer røyken: lampene ovenfra, det kalde fra glasset og det røde fra laseren.
const AIR = `uniform float uLamp, uBack, uHot; uniform vec3 uSpot;
  vec3 air(vec3 p) {
    float wide = 0.34 + 0.42 * max(0.0, 1.4 - p.y);
    float beam = exp(-dot(p.xz - vec2(0.0, -0.72), p.xz - vec2(0.0, -0.72)) / (wide * wide)) * smoothstep(-1.3, 1.3, p.y);
    vec3 to = uSpot - p;
    return vec3(1.0, 0.95, 0.84) * uLamp * beam * 0.5
      + vec3(0.2, 0.62, 0.52) * uBack * exp(-dot(p.xy - vec2(0.0, 0.35), p.xy - vec2(0.0, 0.35)) * 0.5) * 0.24
      + vec3(1.0, 0.1, 0.04) * uHot * 0.16 / (0.06 + dot(to, to));
  }`;

export function theatre(add, uniforms, metal) {
  const lit = { uLamp: uniforms.uLamp, uBack: uniforms.uBack, uHot: uniforms.uHot, uSpot: uniforms.uSpot, uRoom: uniforms.uRoom };
  // Skålene, stengene opp i taket og leddene.
  const down = new THREE.Vector3(0, -1, 0);
  const place = (g, [x, y, z]) => {
    const way = AIM.clone().sub(new THREE.Vector3(x, y, z)).normalize();
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(down, way)).translate(x, y, z);
  };
  const dishes = LAMPS.flatMap((lamp) => {
    const [x, y, z, r] = lamp;
    return [
      place(new THREE.CylinderGeometry(r * 0.55, r * 1.06, r * 0.26, 32).translate(0, r * 0.13, 0), lamp),
      place(new THREE.TorusGeometry(r * 1.05, r * 0.05, 8, 36).rotateX(Math.PI / 2), lamp),
      new THREE.CylinderGeometry(0.028, 0.028, 1.4, 8).translate(x, y + 0.7 + r * 0.24, z), new THREE.SphereGeometry(0.06, 10, 8).translate(x, y + r * 0.3, z),
    ];
  });
  add(flat(dishes), metal);
  // Hver lampe har mange linser, tette som i et insektøye.
  const glass = add(flat(LAMPS.map((lamp) => place(new THREE.CircleGeometry(lamp[3], 36).rotateX(Math.PI / 2).translate(0, -0.07 * lamp[3] - 0.01, 0), lamp))), shader({ uLamp: uniforms.uLamp }, `uniform float uLamp; void main() {
    vec2 p = (vUv - 0.5) * 2.0, q = p * 3.6;
    vec2 cell = vec2(1.0, 1.732), a = mod(q, cell) - cell * 0.5, b = mod(q - cell * 0.5, cell) - cell * 0.5;
    vec2 g = dot(a, a) < dot(b, b) ? a : b;
    float r = length(g), inside = step(length(q - g), 3.2);
    float lens = smoothstep(0.46, 0.38, r) * inside, core = exp(-r * r * 16.0) * inside;
    float worn = 0.8 + 0.4 * texture2D(uNoise, vUv * 2.3).r;
    vec3 c = vec3(0.02, 0.024, 0.026) + lens * vec3(0.05, 0.06, 0.06);
    c += (vec3(1.0, 0.95, 0.84) * lens * 0.3 + vec3(1.7, 1.65, 1.5) * core + vec3(0.1, 0.095, 0.08) * (1.0 - length(p))) * uLamp * worn;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`));
  // Blendingen: et slør av lys rundt hver lampe, med stråler. Den vender mot øynene dine.
  const glareAt = LAMPS.map(([x, y, z, r]) => {
    const at = new THREE.Vector3(x, y, z).multiplyScalar(0.72);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), at.clone().negate().normalize());
    return new THREE.PlaneGeometry(r * 3.9, r * 3.9).applyQuaternion(turn).translate(...at.toArray());
  });
  const glare = add(flat(glareAt), shader({ uLamp: uniforms.uLamp, uGlare: uniforms.uGlare }, `uniform float uLamp, uGlare; void main() {
    vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x);
    float haze = exp(-r * r * 9.0) * 0.2 + exp(-r * 4.2) * 0.2;
    float rays = pow(texture2D(uNoise, vec2(a * 0.6366, 0.17 + 0.004 * uTime)).r, 2.0) * exp(-r * 3.0) * 0.55;
    gl_FragColor = vec4(vec3(1.0, 0.96, 0.86) * (haze + rays) * smoothstep(1.0, 0.55, r) * uLamp * uGlare, 1.0);
    #include <colorspace_fragment>
  }`, GLOWING));
  glare.renderOrder = 7;

  // Røyken: noen få slør bak hverandre, og ett like over gulvet. De skjuler det som er bak, og lyser der lyset går gjennom.
  const vertexShader = 'uniform mat4 uRoom; varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = (uRoom * modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const smoke = (geometry, thick, seed, order) => {
    const mesh = add(geometry, shader(lit, `${AIR} void main() {
      vec2 p = vUv * vec2(1.3, 0.8) + ${seed.toFixed(2)};
      float slow = texture2D(uNoise, p * 0.55 + vec2(0.011, -0.007) * uTime).r;
      float fine = texture2D(uNoise, p * 1.7 + vec2(-0.017, 0.012) * uTime + slow * 0.25).g;
      float thick = smoothstep(0.34, 0.82, slow * 0.62 + fine * 0.42);
      vec2 e = abs(vUv - 0.5) * 2.0;
      thick *= smoothstep(1.0, 0.45, e.x) * smoothstep(1.0, 0.5, e.y) * ${thick.toFixed(2)};
      vec3 light = air(vP);
      gl_FragColor = vec4(light * (0.6 + 0.8 * fine), thick);
      #include <colorspace_fragment>
    }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader }));
    mesh.renderOrder = order;
    return mesh;
  };
  const sheets = SHEETS.map((z, i) => smoke(new THREE.PlaneGeometry(3.4 - z * 0.9, 3.0).translate(0, 0.45, z), 0.34 + 0.11 * i, i * 0.37, 3 - i * 0.1));
  sheets.push(smoke(new THREE.PlaneGeometry(6.4, 5).rotateX(-Math.PI / 2).translate(0, -0.95, -1.4), 0.75, 0.6, 2), smoke(new THREE.PlaneGeometry(3.6, 3.2).rotateX(Math.PI / 2).translate(0, 1.0, -0.5), 0.34, 0.9, 6));

  // Støv i lyset.
  const at = new Float32Array(DUST * 3).map((_, i) => [1.5 * (Math.random() - 0.5), -0.5 + 1.7 * Math.random(), -0.35 - 1.3 * Math.random()][i % 3]);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)), shader(lit, `${AIR} varying float vSoft; void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(air(vP) * 1.5 * smoothstep(1.0, 0.1, r) * vSoft, 1.0);
    #include <colorspace_fragment>
  }`, { ...GLOWING, vertexShader: `uniform float uTime; varying vec3 vP; varying float vSoft; void main() {
    vec3 p = position; float s = p.x * 31.0 + p.z * 17.0;
    p += 0.07 * vec3(sin(uTime * 0.21 + s), sin(uTime * 0.13 + s * 1.7), cos(uTime * 0.17 + s * 0.6));
    vP = p; vSoft = 0.5 + 0.5 * sin(uTime * 0.7 + s * 3.0);
    vec4 at = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * at; gl_PointSize = clamp(3.4 / -at.z, 1.0, 7.0);
  }` }));
  dust.frustumCulled = false;
  dust.renderOrder = 4;
  glass.parent.add(dust);
  return { sheets, dust, glare };
}
