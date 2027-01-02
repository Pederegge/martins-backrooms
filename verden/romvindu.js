// Det store vinduet på romskipet, bare på Quest 3: hele endeveggen i rommet du kommer til, fra gulv til tak ni meter oppe, med en planet med ringer utenfor.
// Alt utenfor er regnet på glasset, så det er ingen planet å tegne og ingenting av skipet synes bak. Veggene over de vanlige, bjelkene og sprossene er ett kall, og glasset ett.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL } from './bane.js';
export { RICH } from './svake.js';

const { shared } = look;
export const HALL = { x: 25, y: 11, w: 6, h: 9 };                       // rutene i rommet
export const inHall = (x, y) => x >= HALL.x && x < HALL.x + HALL.w && y >= HALL.y && y < HALL.y + HALL.h;
export const onGlass = (x, y) => y === HALL.y + HALL.h && x >= HALL.x && x < HALL.x + HALL.w; // streken på kartet der glasset står
export const FRONT = Array.from({ length: HALL.w }, (_, i) => [HALL.x + i, HALL.y + HALL.h - 1]); // rutene foran vinduet, der det ikke skal stå møbler
const [X0, X1, Z0, Z1] = [HALL.x * CELL, (HALL.x + HALL.w) * CELL, HALL.y * CELL, (HALL.y + HALL.h) * CELL];
const [LOW, TOP, GLASS] = [2.6, 9.4, Z1 - 0.16];
const POSTS = [0, 0.24, 0.5, 0.76, 1].map((t) => X0 + 0.25 + t * (X1 - X0 - 0.5));

function steel() {
  const P = [], N = [], K = [], I = [];
  const quad = (c, n, kind) => { const q = P.length / 3; for (const p of c) { P.push(...p); N.push(...n); K.push(Math.abs(n[1]) > 0.5 ? p[0] : p[0] + p[2], Math.abs(n[1]) > 0.5 ? p[2] : p[1], kind); } I.push(q, q + 1, q + 2, q, q + 2, q + 3); };
  const beam = (a, b, w, d, side = new THREE.Vector3(0, 0, 1)) => {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)], way = to.clone().sub(from).normalize(), s = side.clone().addScaledVector(way, -side.dot(way)).normalize(), t = way.clone().cross(s);
    for (const [n, half, m, other] of [[s, d / 2, t, w / 2], [s, -d / 2, t, w / 2], [t, w / 2, s, d / 2], [t, -w / 2, s, d / 2]]) {
      const c = [[from, -1], [from, 1], [to, 1], [to, -1]].map(([p, k]) => p.clone().addScaledVector(n, half).addScaledVector(m, k * other).toArray());
      quad(c, n.clone().multiplyScalar(Math.sign(half)).toArray(), 1);
    }
  };
  const wall = (a, b, n) => quad([[a[0], LOW, a[1]], [b[0], LOW, b[1]], [b[0], TOP + 0.6, b[1]], [a[0], TOP + 0.6, a[1]]], n, 0);
  wall([X0 + 0.02, Z0], [X0 + 0.02, Z1], [1, 0, 0]); wall([X1 - 0.02, Z1], [X1 - 0.02, Z0], [-1, 0, 0]); wall([X1, Z0 + 0.02], [X0, Z0 + 0.02], [0, 0, 1]);
  quad([[X0, TOP + 0.6, Z0], [X1, TOP + 0.6, Z0], [X1, TOP + 0.6, Z1], [X0, TOP + 0.6, Z1]], [0, -1, 0], 0);
  // Ribbene langs veggene, som bøyer seg inn og møtes i taket.
  const across = new THREE.Vector3(0, 0, 1);
  for (let z = Z0 + 1.5; z < Z1 - 0.5; z += 3.1) {
    const arch = [[0.12, LOW - 0.1], [0.12, 5.4], [0.5, 7.2], [1.5, 8.5], [3.1, 9.15], [6, 9.35]];
    for (const s of [0, 1]) for (let i = 1; i < arch.length; i++) { const at = ([u, y]) => [s ? X1 - u : X0 + u, y, z]; beam(at(arch[i - 1]), at(arch[i]), 0.34, 0.5, across); }
  }
  for (const x of [X0 + 3.1, X1 - 3.1]) beam([x, 9.1, Z0], [x, 9.1, Z1], 0.2, 0.3, new THREE.Vector3(1, 0, 0));
  for (const s of [X0 + 0.16, X1 - 0.16]) for (const y of [4.1, 4.5]) beam([s, y, Z0], [s, y, Z1], 0.16, 0.16, new THREE.Vector3(1, 0, 0));
  // Sprossene: tykke stolper, en bjelke på tvers og skrå armer øverst.
  const z = GLASS - 0.22;
  for (const x of POSTS) beam([x, 0, z], [x, TOP + 0.3, z], 0.26, 0.42, across);
  for (const [y, w] of [[0.22, 0.44], [5.9, 0.16], [TOP - 0.1, 0.5]]) beam([X0, y, z], [X1, y, z], w, w > 0.3 ? 0.5 : 0.34, across);
  for (let i = 0; i < 4; i++) for (const s of [0, 1]) { const x = POSTS[i + s], k = s ? -1 : 1; beam([x, 7.7, z], [x + k * 1.25, TOP - 0.2, z], 0.14, 0.26, across); }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', P], ['normal', N], ['skin', K]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(I);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 skin; varying vec3 vSkin, vWorld, vN; void main() { vSkin = skin; vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uGain; varying vec3 vSkin, vWorld, vN;
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vN), eye = normalize(cameraPosition - vWorld);
        float a = texture2D(uNoise, vSkin.xy * 0.13).r, b = texture2D(uNoise, vSkin.xy * 0.6).g;
        vec3 c = vec3(0.15, 0.17, 0.2) * (vSkin.z < 0.5 ? 0.42 : 0.62) * (0.6 + 0.8 * b) * mix(1.0, 0.6, smoothstep(0.5, 0.7, a));
        if (vSkin.z < 0.5) { vec2 q = abs(fract(vSkin.xy / vec2(1.55, 1.15)) - 0.5); float line = max(q.x, q.y); c *= (mix(1.0, 0.3, smoothstep(0.475, 0.49, line)) + 0.4 * smoothstep(0.45, 0.47, line) * smoothstep(0.49, 0.475, line)) * 0.85; }
        // Lyset kommer inn gjennom glasset, varmt fra planeten og kaldt fra stjernene, og blir svakere innover i rommet.
        float in_ = ${GLASS.toFixed(2)} - vWorld.z, near = exp(-max(in_, 0.0) * 0.13);
        vec3 from = normalize(vec3(56.0 - vWorld.x, 3.5 - vWorld.y, ${GLASS.toFixed(2)} + 1.0 - vWorld.z));
        vec3 light = vec3(1.0, 0.62, 0.42) * near * (0.1 + 0.95 * max(dot(n, from), 0.0)) + vec3(0.1, 0.16, 0.22) * (0.5 - 0.35 * n.y);
        float rim = pow(1.0 - max(dot(n, eye), 0.0), 3.0) * near;
        gl_FragColor = vec4(finish((c * light * 2.3 + vec3(0.5, 0.26, 0.13) * rim * 0.12 * step(0.5, vSkin.z)) * uGain, vWorld, light), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

function pane() {
  const g = new THREE.PlaneGeometry(X1 - X0, TOP + 0.4).rotateY(Math.PI).translate((X0 + X1) / 2, (TOP + 0.4) / 2, GLASS);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uGain; varying vec3 vWorld;
      float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      // Hvor langt det er til en kule, eller minus én.
      float ball(vec3 d, vec3 at, float r) { float b = dot(d, at), h = b * b - dot(at, at) + r * r; return h < 0.0 ? -1.0 : b - sqrt(h); }
      void main() {
        vec3 d = normalize(vWorld - cameraPosition), sun = normalize(vec3(-0.72, 0.5, -0.48));
        // Stjernene, og svake skyer av gass
        float gas = texture2D(uNoise, d.xy * 0.55 + 0.2).r, gas2 = texture2D(uNoise, d.xy * 1.3 + 0.6).g;
        vec3 c = vec3(0.004, 0.006, 0.014) + vec3(0.05, 0.018, 0.06) * smoothstep(0.45, 0.8, gas) * gas2 * 1.6 + vec3(0.0, 0.03, 0.045) * smoothstep(0.5, 0.75, gas2) * gas;
        for (float i = 0.0; i < 2.0; i++) {
          vec3 q = d * (70.0 + 60.0 * i), cell = floor(q); float pick = hash3(cell + i * 17.0);
          c += step(0.972, pick) * smoothstep(0.34, 0.05, length(fract(q) - 0.5)) * mix(vec3(0.8, 0.9, 1.2), vec3(1.2, 0.95, 0.7), fract(pick * 517.0)) * (0.35 + 0.9 * fract(pick * 91.0));
        }
        const vec3 WORLD = vec3(-28.0, 38.0, 259.0), TILT = normalize(vec3(0.34, 0.9, -0.215));
        float t = ball(d, WORLD, 95.0);
        if (t > 0.0) {
          vec3 n = (d * t - WORLD) / 95.0;
          float up = dot(n, TILT);
          vec3 side = normalize(cross(TILT, vec3(0.0, 0.0, 1.0))), ahead = cross(side, TILT);
          vec2 on = vec2(atan(dot(n, side), -dot(n, ahead)) * 0.32 + uTime * 0.0006, up);
          float swirl = texture2D(uNoise, on * vec2(0.9, 1.6)).r - 0.5, fine = texture2D(uNoise, on * vec2(2.2, 7.0) + swirl * 0.3).g;
          float band = texture2D(uNoise, vec2(0.37 + swirl * 0.05, up * 1.15 + swirl * 0.16)).r * 0.7 + fine * 0.3;
          vec3 land = mix(vec3(0.42, 0.13, 0.06), vec3(0.95, 0.6, 0.33), smoothstep(0.34, 0.6, band));
          land = mix(land, vec3(0.26, 0.07, 0.045), smoothstep(0.56, 0.68, fine) * 0.7);
          float day = smoothstep(-0.12, 0.85, dot(n, sun)), rim = pow(1.0 - max(dot(n, -d), 0.0), 3.0);
          // Skyggen ringene kaster på planeten
          float h = -up / dot(sun, TILT); vec3 cast_ = n + sun * h; float far = length(cast_);
          float shade = h > 0.0 ? 1.0 - 0.55 * smoothstep(1.2, 1.26, far) * smoothstep(1.78, 1.7, far) : 1.0;
          c = land * (day * 1.25 * shade + 0.006) + vec3(1.0, 0.5, 0.24) * rim * (0.12 + day) * 1.1;
        } else c += vec3(0.5, 0.22, 0.09) * exp(-(length(cross(d, WORLD)) - 95.0) * 0.06) * 0.35;
        // Ringene: en flate gjennom midten av planeten
        float r = dot(WORLD, TILT) / dot(d, TILT);
        if (r > 0.0 && (t < 0.0 || r < t)) {
          float far = length(d * r - WORLD) / 95.0, lines = texture2D(uNoise, vec2(far * 1.7, 0.31)).r * 0.6 + texture2D(uNoise, vec2(far * 6.0, 0.77)).g * 0.4;
          float a = smoothstep(1.2, 1.24, far) * smoothstep(1.8, 1.72, far) * smoothstep(0.3, 0.55, lines) * (1.0 - 0.9 * smoothstep(0.02, 0.0, abs(far - 1.52)));
          vec3 on = d * r - WORLD; float dark = ball(sun, -on, 95.0) > 0.0 ? 0.06 : 1.0;
          c = mix(c, vec3(0.85, 0.6, 0.42) * (0.35 + 0.75 * lines) * dark, a * 0.88);
        }
        const vec3 MOON = vec3(72.0, 44.0, 190.0);
        float m = ball(d, MOON, 11.0);
        if (m > 0.0) { vec3 n = (d * m - MOON) / 11.0; c = vec3(0.55, 0.54, 0.55) * (0.5 + 0.8 * texture2D(uNoise, n.xy * 0.5 + 0.3).r) * smoothstep(-0.05, 0.7, dot(n, sun)); }
        // Glasset selv: litt støv nederst, og et svakt skjær fra rommet
        float dust = texture2D(uNoise, vWorld.xy * 0.22).r;
        c = c * (1.0 - 0.18 * dust) + vec3(0.012, 0.016, 0.018) * (0.5 + dust) * smoothstep(3.0, 0.0, vWorld.y);
        gl_FragColor = vec4(c * min(uGain, 1.25), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

// Lyset fra planeten på gulvet, i striper mellom sprossene.
function spill() {
  const g = new THREE.PlaneGeometry(X1 - X0 - 0.3, 10).rotateX(-Math.PI / 2).translate((X0 + X1) / 2, 0.02, GLASS - 5.1);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uPosts: { value: POSTS } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, // ganges med gulvet, så det synes i lyset
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uPosts[5]; varying vec3 vWorld;
      void main() {
        float in_ = ${GLASS.toFixed(2)} - vWorld.z, x = vWorld.x + in_ * 0.16, soft = 0.1 + in_ * 0.05, bar = 1.0;
        for (int i = 0; i < 5; i++) bar *= 1.0 - 0.85 * smoothstep(0.14 + soft, 0.12, abs(x - uPosts[i]));
        float cross_ = 1.0 - 0.6 * smoothstep(0.3, 0.1, abs(in_ - 6.2));
        gl_FragColor = vec4(vec3(0.62, 0.36, 0.2) * bar * cross_ * smoothstep(0.1, 0.9, in_) * smoothstep(10.0, 3.0, in_) * smoothstep(0.0, 0.4, vWorld.x - ${X0.toFixed(1)} - 0.15) * smoothstep(0.0, 0.4, ${X1.toFixed(1)} - 0.15 - vWorld.x), 1.0);
      }`,
  }));
  mesh.renderOrder = 3;
  return mesh;
}

export function spaceWindow() {
  const list = [steel(), pane(), spill()];
  ['romvindu-stål', 'romvindu', 'romvindu-lys'].forEach((name, i) => { list[i].name = name; });
  return list;
}
