// Himmelen og landskapet man ser fra tretoppene: skogen som bølger utover, elva og innsjøen, fjellene i det fjerne, og døgnet som går over dem.
// Ingenting av dette kan man gå på. Det er formet av land(), og alt av lys kommer fra ruinlys.js som på de andre stedene ute.
import * as THREE from 'three';
import { shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { night } from './villstoff.js';

export const MIDDLE = { x: 60, z: 60 };
const WATER = -34;                                   // høyden på innsjøen
export const LAKE = { x: 40, z: -430, rx: 260, rz: 170 };
export const FALL = { x: 268, z: -418, top: 96 };    // fossen ut fra platået i nordøst
const NEAR = 30;                                     // innenfor dette er det bare trekroner
const FAR = 2700;

// Hvor mye dis det ligger i dalene, og hvor mye nordlys det er.
// uShift flytter hele landet, så det passer til stedet man ser det fra.
export const sky = { uMist: { value: 0 }, uAurora: { value: 0 }, uShift: { value: new THREE.Vector3() } };

// Lufta mellom deg og det som er langt unna, og disen som ligger lavt i dalene.
export const HAZE = /* glsl */`
  uniform float uMist; uniform vec3 uShift;
  vec3 hazed(vec3 c, vec3 p) {
    vec3 to = p - cameraPosition; float d = length(to); to /= max(d, 0.01);
    vec3 far = airAt(normalize(vec3(to.x, 0.03, to.z)));
    float low = smoothstep(26.0, -34.0, p.y - uShift.y + 26.0 * (texture2D(uNoise, p.xz * 0.0024 + uTime * 0.0006).r - 0.5)) * smoothstep(70.0, 260.0, d);
    float drift = smoothstep(0.32, 0.62, texture2D(uNoise, p.xz * 0.0041 - uTime * vec2(0.0009, 0.0004)).g);
    c = mix(c, far * 0.72 + uSoft * 0.5 + uSunny * 0.1, low * uMist * (0.45 + 0.55 * drift) * 0.88);
    return mix(c, far, 1.0 - exp(-d * 0.00046 - max(0.0, d - 1400.0) * 0.0005));
  }`;

const { smoothstep, lerp } = THREE.MathUtils;
const down = (v, from, to) => 1 - smoothstep(v, from, to); // går fra 1 til 0
const wave = (x, z, s, k) => Math.sin(x / s + k) * Math.cos(z / (s * 1.13) + k * 1.7) + 0.5 * Math.sin((x + z * 0.7) / (s * 0.47) + k * 2.3) + 0.28 * Math.cos((z - x * 0.6) / (s * 0.23) + k * 3.1);
// Støy uten gjentakelse, og skarpe rygger laget av den: hver runde er finere og sterkest der det alt er høyt, slik vann former et fjell.
const dice = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const grain = (x, z) => {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((t) => t * t * t * (t * (t * 6 - 15) + 10));
  return lerp(lerp(dice(i, j), dice(i + 1, j), u), lerp(dice(i, j + 1), dice(i + 1, j + 1), u), v);
};
const ridges = (x, z) => {
  let [sum, much, held] = [0, 0.55, 1];
  for (let k = 0; k < 4; k++) {
    const v = (1 - Math.abs(2 * grain(x, z) - 1)) ** 2;
    sum += much * v * held;
    held = Math.min(1, v * 1.6);
    [x, z] = [1.62 * x + 1.21 * z + 11.3, 1.62 * z - 1.21 * x + 4.7];
    much *= 0.5;
  }
  return sum;
};

// Fjellene man kjenner igjen, hvert med sin form og farge: retningen fra oss (0 er nord, og det vokser mot øst), hvor langt ut, hvor høyt, hvor bredt.
const [GREY, RED, DARK, FAIR] = [[0.27, 0.27, 0.3], [0.46, 0.25, 0.16], [0.17, 0.14, 0.15], [0.44, 0.4, 0.35]];
const SUMMITS = [
  ['horn', 0.02, 1900, 760, 560, GREY], ['horn', 0.27, 1650, 480, 380, GREY], ['table', 0.62, 1750, 400, 420, RED],
  ['dome', 1.5, 1300, 400, 300, FAIR], ['spires', 1.86, 1500, 520, 330, RED], ['horn', 2.36, 1750, 860, 640, GREY], ['table', 2.86, 1500, 330, 420, RED],
  ['cone', -2.72, 1950, 760, 820, DARK], ['dome', -2.2, 1300, 300, 260, FAIR], ['spires', -1.86, 1600, 600, 360, FAIR], ['horn', -1.32, 1700, 780, 620, GREY], ['dome', -0.98, 1350, 260, 300, FAIR],
].map(([form, a, far, high, wide, tint], i) => ({ form, high, wide, tint, turn: i * 1.3, x: MIDDLE.x + Math.sin(a) * far, z: MIDDLE.z - Math.cos(a) * far, far }));

function summit({ form, high, wide, turn, x: cx, z: cz }, x, z) {
  const [dx, dz] = [(x - cx) / wide, (z - cz) / wide];
  if (Math.abs(dx) > 1.3 || Math.abs(dz) > 1.3) return 0;
  const [u, v] = [dx * Math.cos(turn) - dz * Math.sin(turn), dx * Math.sin(turn) + dz * Math.cos(turn)];
  const r = Math.hypot(u, v);
  if (form === 'horn') { const k = Math.max(0, 1 - 0.55 * r - 0.55 * Math.max(Math.abs(u), Math.abs(v))); return high * (0.45 * k + 0.55 * k ** 2.4); } // en pyramide med fire kanter
  if (form === 'table') { const k = r + 0.12 * (grain(x / 90, z / 90) - 0.5); return high * (0.72 * down(k, 0.5, 0.6) + 0.28 * down(k, 0.55, 1.05)); }
  if (form === 'dome') { const k = Math.max(0, 1 - r * r * 1.1); return high * Math.sqrt(k) * (0.25 + 0.75 * down(u, 0.2, 0.36)); } // en kuppel som er kløvd på den ene siden
  if (form === 'cone') { const k = Math.exp(-2.6 * r) * down(r, 0.8, 1.25); return high * Math.min(1.35 * k, 0.84 - 0.6 * down(r, 0, 0.17) + 0.1 * Math.sin(turn + 3 * Math.atan2(v, u))); } // en vulkan med krater
  let top = 0.3 * down(r, 0.2, 1);
  for (let i = 0; i < 6; i++) { const [a, b] = [0.62 * (dice(i, 3) - 0.5) * 2, 0.24 * (dice(i, 8) - 0.5) * 2]; const k = Math.max(0, 1 - Math.hypot(u - a, v - b) / (0.17 + 0.06 * dice(i, 5))); top = Math.max(top, (0.55 + 0.45 * dice(i, 1)) * (0.25 + 0.75 * Math.sqrt(k)) * smoothstep(k, 0, 0.12)); }
  return high * top;
}

// Elva fra oss og ned til innsjøen: hvor langt det er til midten av den.
const river = (x, z) => Math.abs(x - (70 + 70 * Math.sin(z / 95 + 0.4) + 26 * Math.sin(z / 41)));

export function land(x, z) {
  const [dx, dz] = [x - MIDDLE.x, z - MIDDLE.z];
  const d = Math.hypot(dx, dz);
  let h = 1 + 2.4 * wave(x, z, 38, 1) * smoothstep(d, 20, 90) - 34 * smoothstep(d, 60, 330) + 17 * wave(x, z, 130, 2) * smoothstep(d, 90, 420) + 30 * smoothstep(d, 420, 900) * (1 + wave(x, z, 240, 5));
  // Dalen der elva går.
  if (z < 0) h -= 26 * down(river(x, z), 6, 58) * smoothstep(-z, 60, 200) * down(-z, 330, 420);
  const lake = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + 0.09 * wave(x, z, 60, 4);
  h = lerp(h, Math.min(h, WATER - 9), down(lake, 0.9, 1.12));
  // Platået fossen faller fra. Det stuper bratt mot innsjøen.
  const edge = (x - 236) * 0.8 - (z + 470) * 0.35 + 14 * wave(x, z, 34, 7);
  h = lerp(h, FALL.top + 9 * wave(x, z, 70, 3) + 40 * smoothstep(edge, 40, 320), smoothstep(edge, -7, 9) * down(Math.hypot(x - 450, z + 420), 230, 330));
  // Fjellene ytterst. De er lavere der sola går ned og opp, så lyset slipper fram.
  const a = Math.atan2(dx, -dz);
  const gap = Math.max(Math.exp(-(((a + 0.5) / 0.34) ** 2)), 0.75 * Math.exp(-(((a - 1.05) / 0.3) ** 2)));
  const open = 1 - 0.8 * gap;
  const start = smoothstep(d, 760, 1500);
  if (start > 0) {
    // Kjedene bølger mellom lave åser og høye rygger, og fjellene man kjenner igjen står i dem.
    const rough = ridges(x / 520 + 3.1, z / 520 + 7.7);
    const chain = 0.25 + 0.75 * smoothstep(grain(a * 1.3 + 9, 2.5), 0.3, 0.75);
    let high = (50 + 560 * rough * chain) * smoothstep(d, 900, 1700);
    for (const s of SUMMITS) { const v = summit(s, x, z); if (v > 0) high = Math.max(high, v * (s.form === 'horn' || s.form === 'cone' ? 0.8 + 0.42 * rough : 0.96 + 0.08 * rough) + 0.18 * high); }
    h += high * open * start;
  }
  return h;
}

// Fargen på berget her: som det nærmeste av fjellene man kjenner igjen, og ellers gråbrunt.
function rockAt(x, z) {
  const c = [0.3, 0.26, 0.23];
  for (const s of SUMMITS) { const k = down(Math.hypot(x - s.x, z - s.z) / s.wide, 0.75, 1.25); for (let i = 0; i < 3; i++) c[i] = lerp(c[i], s.tint[i], k); }
  return c;
}

// Alt landet i ett: ringer som blir bredere jo lenger ut de er.
// from er hvor langt fra midten landet begynner. Innenfor er det bare trekroner.
export function country(from = NEAR) {
  const [around, out] = [272, 100];
  const position = [];
  const rock = [];
  for (let j = 0; j <= out; j++) {
    const r = from * (FAR / from) ** ((j / out) ** 0.72); // tettest der fjellene er
    for (let i = 0; i <= around; i++) {
      const a = ((i % around) / around) * Math.PI * 2;
      const [x, z] = [MIDDLE.x + Math.sin(a) * r, MIDDLE.z - Math.cos(a) * r];
      position.push(x, land(x, z), z);
      rock.push(...rockAt(x, z));
    }
  }
  const index = [];
  for (let j = 0; j < out; j++) for (let i = 0; i < around; i++) { const k = j * (around + 1) + i; index.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1); }
  const normal = [];
  const n = new THREE.Vector3();
  for (let i = 0; i < position.length; i += 3) {
    const [x, z] = [position[i], position[i + 2]];
    const e = Math.max(2, 0.011 * Math.hypot(x - MIDDLE.x, z - MIDDLE.z));
    n.set(land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e)).normalize();
    normal.push(n.x, n.y, n.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('rock', new THREE.Float32BufferAttribute(rock, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: 'uniform vec3 uShift; attribute vec3 rock; varying vec3 vP, vN, vRock; void main() { vP = position + uShift; vN = normal; vRock = rock; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP, vN, vRock;
      ${DUSTY}
      ${HAZE}
      void main() {
        vec3 n = normalize(vN), to = vP - cameraPosition; float d = length(to); to /= d;
        vec2 p = vP.xz;
        float big = texture2D(uNoise, p * 0.0011).r, mid = texture2D(uNoise, p * 0.0052).g;
        // Trekronene: tette, runde topper. De minste blir borte langt unna, så det ikke flimrer.
        float fine = smoothstep(520.0, 90.0, d), wide = smoothstep(2200.0, 400.0, d);
        vec2 q = p * 0.034, e = vec2(0.004, 0.0);
        float h0 = texture2D(uNoise, q).r, h1 = texture2D(uNoise, p * 0.011).r;
        vec2 slope = vec2(texture2D(uNoise, q + e.xy).r - h0, texture2D(uNoise, q + e.yx).r - h0) * 3.4 * fine
          + vec2(texture2D(uNoise, p * 0.011 + e.xy).r - h1, texture2D(uNoise, p * 0.011 + e.yx).r - h1) * 4.0 * wide;
        float steep = 1.0 - min(n.y, abs(normalize(cross(dFdx(vP), dFdy(vP))).y) + 0.12); // også flaten selv, så stupene ikke får gress i kiler
        float bare = smoothstep(0.22, 0.36, steep + (mid - 0.5) * 0.24) + smoothstep(190.0, 280.0, vP.y - uShift.y + 160.0 * (mid - 0.5));
        bare = min(bare, 1.0);
        vec3 leafy_n = normalize(n - vec3(slope.x, 0.0, slope.y) * (1.0 - bare));
        vec3 wood = mix(vec3(0.055, 0.115, 0.03), vec3(0.15, 0.2, 0.045), smoothstep(0.32, 0.68, h0 * 0.5 + mid * 0.5));
        wood = mix(wood, vec3(0.035, 0.1, 0.06), smoothstep(0.5, 0.7, big) * 0.7);
        wood = mix(wood, vec3(0.42, 0.2, 0.1), smoothstep(0.66, 0.74, texture2D(uNoise, p * 0.017 + 0.4).b) * 0.5 * wide); // trær som blomstrer
        wood *= 0.45 + 1.0 * smoothstep(0.3, 0.7, h0 * fine + 0.5 * (1.0 - fine));
        // Berget sett rett fra siden, så mønsteret ikke strekkes nedover stupene: sprekker som går nedover, og noen få lag på tvers.
        float y = vP.y - uShift.y, side = smoothstep(0.35, 0.65, abs(n.x) / (abs(n.x) + abs(n.z) + 0.001));
        float crack = mix(texture2D(uNoise, vec2(p.x * 0.0083, y * 0.0031)).r, texture2D(uNoise, vec2(p.y * 0.0083, y * 0.0031) + 0.3).r, side);
        float chip = mix(texture2D(uNoise, vec2(p.x, y) * 0.021).g, texture2D(uNoise, vec2(p.y, y) * 0.021 + 0.6).g, side);
        float layer = smoothstep(0.4, 0.6, texture2D(uNoise, vec2(y * 0.009 + mid * 0.12, 0.3)).r);
        vec3 rock = vRock * (0.42 + 0.85 * smoothstep(0.3, 0.68, crack * 0.6 + chip * 0.4)) * (0.82 + 0.36 * layer);
        n = normalize(n + vec3(1.0 - side, 0.0, side) * (crack - 0.5) * 1.1 * steep);
        leafy_n = mix(leafy_n, n, bare);
        // Snøen ligger der det ikke er for bratt, langt nede i skyggen og høyere der sola tar.
        float snow = smoothstep(300.0, 400.0, y + 190.0 * (mid - 0.5) + 90.0 * (chip - 0.5) - 90.0 * dot(n.xz, uWay.xz)) * smoothstep(0.66, 0.42, steep + 0.25 * (crack - 0.5));
        vec3 c = mix(wood, mix(rock, vec3(0.8, 0.84, 0.9), snow), bare);
        float up = max(dot(leafy_n, uWay), 0.0);
        c *= uSoft * (0.75 + 0.45 * leafy_n.y) + uSunny * up + uSunny * vec3(0.7, 0.8, 0.2) * pow(max(dot(to, uWay), 0.0), 4.0) * 0.35 * (1.0 - bare);
        gl_FragColor = vec4(tone(hazed(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// Innsjøen og elva. Den speiler himmelen, og sola og månen legger en stripe over den.
export function lake() {
  const g = new THREE.PlaneGeometry(1000, 760, 1, 1).rotateX(-Math.PI / 2).translate(90, WATER, -360);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNight: night, uNoise: shared.uNoise },
    vertexShader: 'uniform vec3 uShift; varying vec3 vP; void main() { vP = position + uShift; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uAurora; varying vec3 vP;
      ${DUSTY}
      ${HAZE}
      float wave(vec2 p, float s, float k) { return sin(p.x / s + k) * cos(p.y / (s * 1.13) + k * 1.7) + 0.5 * sin((p.x + p.y * 0.7) / (s * 0.47) + k * 2.3) + 0.28 * cos((p.y - p.x * 0.6) / (s * 0.23) + k * 3.1); }
      void main() {
        vec3 to = normalize(vP - cameraPosition); float far = distance(vP, cameraPosition);
        // Hvor nær bredden det er: 0 ute på dypet og 1 der landet begynner, se land().
        vec2 q = vP.xz - uShift.xz;
        float shore = smoothstep(0.72, 1.06, length((q - vec2(${LAKE.x.toFixed(1)}, ${LAKE.z.toFixed(1)})) / vec2(${LAKE.rx.toFixed(1)}, ${LAKE.rz.toFixed(1)})) + 0.09 * wave(q, 60.0, 4.0));
        // Rolig vann. Krusningene er bare med nær deg. Lenger ute er flaten blank, så det ikke blir ruter eller streker av et mønster som gjentar seg.
        vec2 t = vP.xz, r = vec2(t.x * 0.8 - t.y * 0.6, t.x * 0.6 + t.y * 0.8);
        vec2 s = (texture2D(uNoise, t * 0.013 + uTime * 0.003).rg + texture2D(uNoise, r * 0.031 - uTime * 0.005).gr - 1.0) * 0.07 * smoothstep(420.0, 90.0, far);
        vec3 n = normalize(vec3(s.x, 1.0, s.y)), back = reflect(to, n); back.y = abs(back.y);
        float up = 1.0 - max(dot(-to, n), 0.0);
        // Dybden og brisen er store, myke flekker av bølger som aldri går opp i hverandre, ikke et bilde.
        float deep = 0.5 + 0.22 * wave(q, 97.0, 1.3), breeze = 0.5 + 0.2 * wave(vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6) + uTime * 0.9, 71.0, 5.1);
        vec3 body = mix(mix(vec3(0.015, 0.13, 0.22), vec3(0.03, 0.27, 0.32), deep), vec3(0.16, 0.38, 0.3), shore * 0.8) * (uSoft * 1.5 + uSunny * 0.22);
        vec3 sky_ = airAt(normalize(vec3(back.x, back.y + 0.12, back.z)));
        // Den andre bredden speiler seg som en myk, grønn skygge inn mot land.
        float hills = smoothstep(0.45, 1.0, shore) * smoothstep(-300.0, -520.0, q.y);
        vec3 c = mix(body, sky_ * mix(vec3(0.86, 0.95, 1.05), vec3(0.36, 0.5, 0.4), hills * 0.8), 0.08 + 0.6 * up * up * up);
        c *= 0.95 + 0.1 * breeze;
        c = mix(c, vec3(0.62, 0.6, 0.48) * (uSoft * 1.5 + uSunny * 0.3), smoothstep(0.9, 1.0, shore) * 0.16);
        float glint = max(dot(back, uWay), 0.0);
        c += uSunny * (pow(glint, 260.0) * 1.8 + pow(glint, 30.0) * 0.14) + vec3(0.03, 0.2, 0.12) * uAurora * 0.5;
        gl_FragColor = vec4(tone(hazed(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// Fossen i det fjerne: hvite slør nedover stupet, og en sky av dråper der den lander.
export function farFalls() {
  const position = [];
  const at = [];
  const index = [];
  const low = WATER;
  for (const [n, [off, wide, top]] of [[0, 15, 0], [-19, 6, 4], [16, 5, -3]].entries()) {
    const k = position.length / 3;
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { position.push(FALL.x + off * 0.4 + s * wide * 0.42 - 26 - 6 * (1 - t), lerp(low, FALL.top + top, t), FALL.z + off + s * wide * 0.95 + 4); at.push(s, t, n); }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: shared.uNoise }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'uniform vec3 uShift; attribute vec3 at; varying vec3 vP, vAt; void main() { vP = position + uShift; vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP, vAt;
      ${DUSTY}
      ${HAZE}
      void main() {
        float run = texture2D(uNoise, vec2(vAt.x * 0.13 + vAt.z * 0.3, vAt.y * 0.32 + uTime * 0.035)).r * 0.6 + texture2D(uNoise, vec2(vAt.x * 0.37, vAt.y * 0.7 + uTime * 0.06)).g * 0.4;
        // Den deler seg i strenger på vei ned, og blir bredere og tynnere nederst, der dråpene står som en sky.
        float falls = 1.0 - vAt.y, strand = texture2D(uNoise, vec2(vAt.x * 0.21 + vAt.z * 0.37 + 0.02 * sin(vAt.y * 9.0), 0.3 + vAt.y * 0.05 + uTime * 0.004)).g;
        float edge = smoothstep(1.0, 0.25, abs(vAt.x) * (1.25 - 0.35 * falls) + (run - 0.5) * 0.9);
        float thin = mix(1.0, smoothstep(0.34, 0.6, strand + 0.25 * (run - 0.5)), 0.25 + 0.6 * falls);
        float spray = smoothstep(0.3, 0.0, vAt.y) * smoothstep(1.0, 0.2, abs(vAt.x));
        vec3 c = vec3(0.8, 0.88, 0.92) * (uSoft * 1.5 + uSunny * 0.45) * (0.62 + 0.7 * run);
        gl_FragColor = vec4(tone(hazed(c, vP)), max(edge * thin * 0.95, spray * 0.6 * run * 1.6) * smoothstep(0.0, 0.08, vAt.y) * smoothstep(1.0, 0.97, vAt.y));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

// Himmelen: sola, tynne skyer som får farge når den står lavt, og om natten Melkeveien, nordlys og et stjerneskudd nå og da.
export function heaven() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNight: night, uNoise: shared.uNoise, uFine: shared.uFine }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uNight, uAurora, uFine; varying vec3 vWay;
      ${DUSTY}
      float cloudAt(vec2 q) {
        float a = texture2D(uNoise, q * vec2(0.05, 0.085) + uTime * vec2(0.0011, 0.0005)).r, b = texture2D(uNoise, q * vec2(0.13, 0.27) - uTime * vec2(0.0007, 0.0012)).g, e = texture2D(uNoise, q * vec2(0.4, 0.8) + uTime * 0.0016).r;
        return smoothstep(0.47, 0.86, a * 0.6 + b * 0.36 + e * 0.16);
      }
      // De store, runde skyene som står langs horisonten.
      float puff(vec2 q) { return 0.5 * texture2D(uNoise, q).r + 0.31 * texture2D(uNoise, q * vec2(3.0, 2.6) + 0.3).g + 0.19 * texture2D(uNoise, q * vec2(8.0, 7.0) + uTime * 0.0012).r; }
      // Et slør av nordlys. k skiller dem fra hverandre.
      vec3 curtain(vec3 w, float k) {
        float a = atan(w.x, -w.z), fold = texture2D(uNoise, vec2(a * 0.21 + k + uTime * 0.0021, k * 0.7 + uTime * 0.0013)).r - 0.5;
        float foot = 0.2 + 0.13 * k + 0.62 * fold, up = w.y - foot;
        float ray = texture2D(uNoise, vec2(a * 1.6 + fold * 1.5 + uTime * 0.004, 0.2 + k)).g;
        float much = smoothstep(0.0, 0.035, up) * exp(-max(up, 0.0) * (5.5 - 3.5 * ray)) * smoothstep(0.28, 0.7, ray) * smoothstep(2.9, 1.1, abs(a + 0.1));
        vec3 hue = mix(vec3(0.05, 0.66, 0.34), vec3(0.42, 0.12, 0.7), smoothstep(0.05, 0.42, up));
        return (hue + vec3(0.75, 0.1, 0.35) * smoothstep(0.05, 0.0, up)) * much * (0.75 + 0.5 * k + 0.35 * sin(uTime * 0.21 + a * 3.0 + k * 9.0));
      }
      void main() {
        vec3 w = normalize(vWay);
        vec3 c = airAt(vec3(w.x, max(w.y, 0.0), w.z));
        float near = max(dot(w, uWay), 0.0), sunny = min(1.0, uSunny.r) * (1.0 - uNight);
        c += uGlowing * (pow(near, 7.0) * 0.4 + pow(near, 40.0) * 0.6) * (1.0 - uNight);
        c += (uSunny * 2.2 + 0.6) * smoothstep(0.99925, 0.9996, dot(w, uWay)) * sunny;
        if (uNight > 0.01) {
          vec3 m = normalize(vec3(0.62, 0.34, 0.7));
          float off = dot(w, m), along = atan(dot(w, normalize(cross(m, vec3(0.0, 1.0, 0.0)))), w.y);
          vec4 dust = texture2D(uNoise, vec2(along * 0.33, off * 0.8)), fine = texture2D(uNoise, vec2(along * 1.3, off * 3.1));
          float band = exp(-off * off * 17.0) * (0.35 + 0.9 * smoothstep(0.3, 0.7, dust.r * 0.65 + fine.g * 0.35));
          float dark = smoothstep(0.42, 0.66, dust.g * 0.6 + fine.r * 0.4) * exp(-off * off * 70.0);
          vec3 milk = mix(vec3(0.1, 0.13, 0.25), vec3(0.3, 0.2, 0.26), exp(-off * off * 60.0)) * band * (1.0 - 0.8 * dark);
          c += milk * uNight * smoothstep(-0.02, 0.3, w.y);
          // Tåker av gass i rosa, blått og grønt, langs Melkeveien og litt utenfor.
          vec4 gas = texture2D(uNoise, w.xz * 0.34 / (1.0 + 0.55 * w.y) + 0.17);
          float cloud = smoothstep(0.44, 0.72, gas.r * 0.7 + fine.r * 0.3) * (0.3 + 0.7 * exp(-off * off * 5.0));
          c += mix(mix(vec3(0.5, 0.07, 0.32), vec3(0.06, 0.2, 0.62), smoothstep(0.38, 0.6, gas.g)), vec3(0.04, 0.4, 0.38), smoothstep(0.5, 0.66, gas.b)) * cloud * 0.42 * uNight * smoothstep(0.05, 0.4, w.y);
          if (uAurora > 0.01 && w.y > 0.0) c += (curtain(w, 0.0) + (uFine > 0.5 ? 0.7 * curtain(w, 0.55) : vec3(0.0))) * uAurora; // ett slør mindre når brillene sliter
          // Et stjerneskudd hvert niende sekund, et nytt sted hver gang.
          float turn = floor(uTime / 9.0), t = fract(uTime / 9.0) * 9.0;
          if (t < 0.9) {
            vec3 r = fract(sin(vec3(turn * 12.9, turn * 78.2, turn * 37.7)) * 43758.5);
            vec3 from = normalize(vec3(r.x * 2.0 - 1.0, 0.45 + 0.4 * r.y, -0.3 - r.z)), go = normalize(cross(from, vec3(r.y - 0.5, 1.0, r.x)) + vec3(0.0, -0.45, 0.0));
            vec3 rel = w - from; float s = dot(rel, go), side = length(rel - go * s), tip = t * 0.75;
            c += vec3(0.8, 0.9, 1.0) * uNight * smoothstep(0.0035, 0.0008, side) * smoothstep(tip - 0.26, tip, s) * step(s, tip) * smoothstep(0.9, 0.5, t);
          }
        }
        if (w.y > 0.02 && w.y < 0.62) {
          vec2 q = vec2(atan(w.x, -w.z) * 0.47746 + uTime * 0.00035, w.y * 1.15), side = normalize(vec2(sign(dot(w, cross(vec3(0.0, 1.0, 0.0), uWay))) * -0.7, 0.8));
          float tall = texture2D(uNoise, vec2(q.x * 0.6667 + 0.1, 0.37)).g; // hvor høyt de tårner seg opp her
          float edge = 0.43 + 0.3 * smoothstep(0.05, 0.14 + 0.6 * smoothstep(0.4, 0.75, tall), w.y) + 0.12 * smoothstep(0.08, 0.02, w.y);
          float body = puff(q) - edge, much = smoothstep(0.0, 0.03, body);
          if (much > 0.0) {
            float lit = clamp(0.52 + (puff(q) - puff(q + side * 0.03)) * 7.0 - body * 1.1, 0.0, 1.0);
            vec3 dark = c * 0.42 + uSoft * 0.3, bright = c * 0.5 + uGlowing * (0.45 + 0.4 * near * near) + uSunny * (0.26 + 0.2 * near) + uSoft * 0.4;
            vec3 cloud = mix(dark, bright, lit) + uSunny * 0.5 * pow(near, 6.0) * smoothstep(0.06, 0.0, body);
            c = mix(c, mix(cloud, c, 0.35 * smoothstep(0.16, 0.03, w.y)), much * (0.94 - 0.55 * uNight));
          }
        }
        float up = smoothstep(0.015, 0.2, w.y);
        if (up > 0.0) {
          vec2 q = w.xz / (w.y + 0.2);
          float thick = cloudAt(q) * up;
          vec2 to = normalize(uWay.xz / (max(uWay.y, 0.02) + 0.2) - q + 1e-4);
          float lit = exp(-cloudAt(q + to * 0.3) * 1.5);
          vec3 cloud = c * 0.62 + uGlowing * (0.1 + 0.5 * near * near) * lit + uSunny * 0.13 * lit + uSoft * 0.3;
          c = mix(c, cloud, thick * (0.82 - 0.4 * uNight));
          c += uGlowing * pow(near, 4.0) * thick * (1.0 - thick) * 1.5 * (1.0 - uNight);
        }
        gl_FragColor = vec4(tone(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 10; // etter alt som er tett
  return mesh;
}

// Trekronene rundt dekkene: runde topper i mange størrelser. spots er { x, y, z, r, tint, seed }.
export function crowns(spots, detail) {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  const p = ball.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.13 * Math.sin(x * 5.1 + 1) * Math.cos(z * 4.7) + 0.1 * Math.sin(y * 7.3 + x * 3) + 0.07 * Math.cos(z * 9.7 + y * 5);
    p.setXYZ(i, x * k, y * k * 0.74, z * k);
  }
  ball.computeVertexNormals();
  // Kula er laget av løse trekanter. Normalen rett ut gjør den rund.
  for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i) * 1.5, p.getZ(i)); ball.attributes.normal.setXYZ(i, p.getX(i) / l, (p.getY(i) * 1.5) / l, p.getZ(i) / l); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', p);
  g.setAttribute('normal', ball.attributes.normal);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => [s.x, s.y, s.z, s.r])), 4));
  g.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => [...s.tint, s.seed])), 4));
  g.instanceCount = spots.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: shared.uNoise },
    vertexShader: /* glsl */`
      attribute vec4 place, tone; uniform float uTime; varying vec3 vP, vN, vAt; flat varying vec4 vTone;
      void main() {
        float a = tone.w * 6.2832, c = cos(a), s = sin(a);
        vec3 p = position; p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); vN = vec3(normal.x * c + normal.z * s, normal.y, normal.z * c - normal.x * s);
        vAt = position; vTone = tone;
        vP = p * place.w + place.xyz;
        vP.xz += 0.12 * (0.5 + 0.5 * p.y) * vec2(sin(uTime * 0.8 + place.x * 0.13 + place.z * 0.09), cos(uTime * 0.6 + place.z * 0.12));
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP, vN, vAt; flat varying vec4 vTone;
      ${DUSTY}
      ${HAZE}
      void main() {
        vec3 n = normalize(vN), to = vP - cameraPosition; float d = length(to); to /= d;
        vec2 q = vP.xz * 0.21 + vP.y * 0.16 + vTone.w * 3.0;
        const vec2 E = vec2(0.012, 0.0);
        float h = texture2D(uNoise, q).r, f = texture2D(uNoise, q * 4.3).g, fine = smoothstep(70.0, 12.0, d);
        vec2 s = vec2(texture2D(uNoise, q + E.xy).r - h, texture2D(uNoise, q + E.yx).r - h) * 7.0 + vec2(texture2D(uNoise, q * 4.3 + E.xy).g - f, texture2D(uNoise, q * 4.3 + E.yx).g - f) * 3.2 * fine;
        n = normalize(n - vec3(s.x, 0.25 * (s.x + s.y), s.y));
        float deep = smoothstep(0.3, 0.66, h * 0.6 + f * 0.4);
        vec3 c = vTone.rgb * (0.28 + 1.0 * deep) * (0.4 + 0.6 * smoothstep(-0.35, 0.55, vAt.y));
        vec3 light = uSoft * (0.75 + 0.5 * n.y) + uSunny * (0.08 + 0.85 * max(dot(n, uWay) * 0.8 + 0.2, 0.0)) + firesOn(vP, n);
        c = c * light + c * vec3(1.1, 1.15, 0.3) * uSunny * pow(max(dot(to, uWay), 0.0), 3.0) * 0.7;
        gl_FragColor = vec4(tone(hazed(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// En flokk store fugler langt ute, som glir i ring over dalen.
export function flock(count = 22) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.35, 1, 0, -0.1, 0, 0, 0.5, -1, 0, -0.1, 0, 0, -0.35, 1, 0, -0.1, 0, 0, -0.35, 2.1, 0, -0.55, -1, 0, -0.1, -2.1, 0, -0.55, 0, 0, -0.35], 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => (i * 0.618) % 1), 1));
  g.instanceCount = count;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNoise: shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float seed; uniform float uTime; uniform vec3 uShift; varying vec3 vP;
      void main() {
        float group = step(0.5, seed), a = uTime * (0.045 + 0.012 * group) + group * 2.4 + seed * 0.55 + 0.06 * sin(uTime * 0.3 + seed * 40.0), r = 95.0 + 60.0 * group + 26.0 * fract(seed * 7.0);
        vec3 c = vec3(${MIDDLE.x.toFixed(1)} + sin(a) * r, 24.0 + 9.0 * group + 7.0 * fract(seed * 13.0) + 2.0 * sin(uTime * 0.4 + seed * 20.0), ${(MIDDLE.z - 70).toFixed(1)} - cos(a) * r);
        // De slår noen tak, og så glir de.
        float beat = smoothstep(0.1, 0.7, sin(uTime * 0.5 + seed * 30.0)), flap = 0.16 + beat * 0.6 * sin(uTime * 7.0 + seed * 50.0);
        vec3 p = position; p.y = abs(p.x) * flap * (abs(p.x) > 1.5 ? 0.7 : 1.0); p.z -= 0.1 * abs(p.x);
        p.y += p.x * 0.25;
        float h = a + 1.5708; p.xz = vec2(p.x * cos(h) + p.z * sin(h), p.x * sin(h) - p.z * cos(h));
        vP = c + p * 0.8 + uShift;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vP;
      ${DUSTY}
      ${HAZE}
      void main() { gl_FragColor = vec4(tone(hazed(vec3(0.5, 0.48, 0.44) * (uSoft + uSunny * 0.3), vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
