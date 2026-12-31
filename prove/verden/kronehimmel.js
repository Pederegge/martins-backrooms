// Himmelen og landskapet man ser fra tretoppene: skogen som bølger utover, elva og innsjøen, fjellene i det fjerne, og døgnet som går over dem.
// Ingenting av dette kan man gå på. Det er formet av land(), og alt av lys kommer fra ruinlys.js som på de andre stedene ute.
import * as THREE from 'three';
import { shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { night } from './villstoff.js';

export const MIDDLE = { x: 60, z: 60 };
export const WATER = -34;                                 // høyden på innsjøen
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
    // Lufta tar det røde først og legger på blått, så det fjerne blir blåere og ikke bare blekere.
    return mix(c, far, 1.0 - exp(-(d * 0.00036 + max(0.0, d - 1400.0) * 0.00042) * vec3(0.84, 1.0, 1.3)));
  }`;

// Skyggene av skyene, som glir over landet. De begynner et stykke unna, så dekkene du står på ikke skifter lys.
export const CLOUDED = /* glsl */`
  float clouded(vec2 p, float d) {
    vec2 q = p * 0.00085 + uTime * vec2(0.0016, 0.0007);
    float k = texture2D(uNoise, q).r * 0.72 + texture2D(uNoise, q * 3.1 + 0.4).g * 0.28;
    return 1.0 - 0.72 * smoothstep(0.47, 0.6, k) * smoothstep(110.0, 300.0, d);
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
const CONE = SUMMITS.find((s) => s.form === 'cone');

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
  // Kakestykke for kakestykke, og to ganger rundt, så det du ser mot alltid ligger samlet og kan tegnes i ett. Resten hoppes over.
  const index = [];
  for (let i = 0; i < around * 2; i++) for (let j = 0; j < out; j++) { const k = j * (around + 1) + (i % around); index.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1); }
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
    uniforms: { ...air, ...sky, uNight: night, uNoise: shared.uNoise, uFine: shared.uFine }, side: THREE.DoubleSide,
    vertexShader: 'uniform vec3 uShift; attribute vec3 rock; varying vec3 vP, vN, vRock; void main() { vP = position + uShift; vN = normal; vRock = rock; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uNight, uFine; varying vec3 vP, vN, vRock;
      ${DUSTY}
      ${HAZE}
      ${CLOUDED}
      vec3 dice(vec2 p) { vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      // Det nærmeste treet: veien ut fra midten av krona (xy), hvor langt ut på den vi er (z), og et tilfeldig tall for treet (w).
      vec4 tree(vec2 p) {
        vec2 id = floor(p - 0.5); vec4 best = vec4(0.0, 0.0, 9.0, 0.0);
        for (int i = 0; i < 4; i++) {
          vec2 c = id + vec2(float(i - (i / 2) * 2), float(i / 2)); vec3 r = dice(c + 7.0);
          vec2 off = p - c - 0.5 - (r.xy - 0.5) * 0.62; float d = length(off) / (0.62 + 0.3 * r.z);
          if (d < best.z) best = vec4(off, d, fract(r.z * 7.3 + r.x));
        }
        return best;
      }
      // Bergveggen sett rett fra siden, i tre størrelser. De minste blir borte langt unna, så det ikke flimrer.
      float cliff(vec2 q, float near) { return texture2D(uNoise, q * vec2(0.0047, 0.0029)).r * 0.5 + texture2D(uNoise, q * vec2(0.0136, 0.0098) + 0.37).g * 0.32 + mix(0.5, texture2D(uNoise, q * vec2(0.047, 0.036) + 0.71).b, near) * 0.18; }
      void main() {
        vec3 n = normalize(vN), to = vP - cameraPosition; float d = length(to); to /= d;
        vec2 p = vP.xz;
        float y = vP.y - uShift.y;
        float big = texture2D(uNoise, p * 0.0011).r, mid = texture2D(uNoise, p * 0.0052).g, tint = texture2D(uNoise, p * 0.0023 + 0.6).b;
        vec3 px = dFdx(vP), py = dFdy(vP);
        float steep = 1.0 - min(n.y, abs(normalize(cross(px, py)).y) + 0.12); // også flaten selv, så stupene ikke får gress i kiler
        float bare = smoothstep(0.22, 0.36, steep + (mid - 0.5) * 0.24) + smoothstep(190.0, 280.0, y + 160.0 * (mid - 0.5));
        bare = min(bare, 1.0);

        // Skogen: hver krone har sin egen form, farge og skygge. Når kronene blir mindre enn noen få prikker, tar større klynger over.
        float foot = max(length(px.xz), length(py.xz));
        float small = smoothstep(0.55, 0.16, foot / 12.0) * uFine, // bare klyngene når brillene sliter
           clump = smoothstep(0.6, 0.16, foot / 41.0);
        vec4 t1 = small > 0.0 ? tree(p / 12.0) : vec4(0.0, 0.0, 0.6, 0.5), t2 = tree(p / 41.0 + 3.7);
        vec2 slope = t1.xy * 1.5 * small + t2.xy * 0.95 * clump * (1.0 - 0.45 * small);
        float gap = mix(1.0, smoothstep(1.02, 0.5, t1.z), small * 0.72) * mix(1.0, smoothstep(1.15, 0.45, t2.z), clump * 0.42);
        float pick = mix(t2.w, t1.w, small);
        // Fargene går i de samme dragene som løvet rundt dekkene, og blir grønnere og blåere utover.
        float fall = sin(p.x * 0.047 + 1.0) * cos(p.y * 0.041 - 1.3) + 0.6 * sin((p.x + p.y) * 0.083 + 2.1);
        float warm = smoothstep(-0.15, 0.2, mix((tint - 0.5) * 5.0 - 0.18, fall, smoothstep(520.0, 210.0, d)) + (pick - 0.5) * 0.9) * smoothstep(1500.0, 500.0, d);
        vec3 green = mix(vec3(0.05, 0.13, 0.035), vec3(0.17, 0.25, 0.045), pick);
        green = mix(green, vec3(0.03, 0.11, 0.075), smoothstep(0.5, 0.66, big) * 0.75);
        vec3 amber = mix(vec3(0.5, 0.17, 0.025), vec3(0.5, 0.33, 0.05), fract(pick * 5.7));
        amber = mix(amber, vec3(0.5, 0.17, 0.2), step(0.86, fract(pick * 11.3)));
        vec3 wood = mix(green, amber, warm * 0.85) * (0.34 + 0.86 * gap);
        // Enger mellom skogene, lyse og jevne.
        float meadow = smoothstep(0.6, 0.66, mid * 0.62 + big * 0.38 + 0.06 * (pick - 0.5)) * smoothstep(240.0, 380.0, d);
        wood = mix(wood, mix(vec3(0.2, 0.27, 0.06), vec3(0.34, 0.31, 0.09), tint) * (0.9 + 0.3 * mid), meadow * 0.85);
        slope *= 1.0 - meadow;
        vec3 leafy_n = normalize(n + vec3(slope.x, 0.0, slope.y));

        // Berget: hyller og sprekker som fanger lyset, med lag som bukter seg.
        float side = smoothstep(0.3, 0.7, abs(n.x) / (abs(n.x) + abs(n.z) + 0.001)), close = smoothstep(1500.0, 420.0, d) * uFine;
        float lean = 26.0 * (mid - 0.5);
        float h = mix(cliff(vec2(p.x + lean, y), close), cliff(vec2(p.y - lean, y) + 90.0, close), side);
        float ledge = texture2D(uNoise, vec2(y * 0.0135 + mid * 0.09 + h * 0.03, 0.3)).r;
        vec3 rough_n = n;
        if (bare > 0.01 && uFine > 0.5) { // hvor berget heller her: det måles litt til siden og litt opp
          vec2 q = side < 0.5 ? vec2(p.x + lean, y) : vec2(p.y - lean, y) + 90.0, e = vec2(9.0, 0.0);
          float across = cliff(q + e.xy, 0.0) - cliff(q - e.xy, 0.0), upward = cliff(q + e.yx, 0.0) - cliff(q - e.yx, 0.0);
          rough_n = normalize(n - (vec3(1.0 - side, 0.0, side) * across * 3.4 + vec3(0.0, 1.0, 0.0) * upward * 3.0) * (0.3 + 0.7 * steep));
        }
        vec3 rock = vRock * (0.5 + 0.95 * smoothstep(0.34, 0.66, h)) * (0.8 + 0.36 * smoothstep(0.36, 0.62, ledge));
        rock = mix(rock, vec3(0.1, 0.17, 0.05), smoothstep(0.5, 0.3, steep) * smoothstep(260.0, 120.0, y) * 0.8); // hyllene er grodd til
        leafy_n = normalize(mix(leafy_n, rough_n, bare));
        // Snøen ligger der det ikke er for bratt, og fyller renner og hyller.
        float snow = smoothstep(-0.1, 0.12, (y - 335.0) / 330.0 + 0.55 * (mid - 0.5) + 0.22 * dot(n.xz, -uWay.xz) + 0.9 * (0.5 - h) + 0.35 * (rough_n.y - 0.62)) * smoothstep(0.86, 0.5, steep);
        vec3 c = mix(wood, mix(rock, vec3(0.84, 0.88, 0.95), snow), bare);
        leafy_n = normalize(mix(leafy_n, n, snow * bare * 0.45));
        float up = max(dot(leafy_n, uWay), 0.0), open = clouded(p, d);
        vec3 sun = uSunny * open;
        vec3 lit = c * (uSoft * (0.72 + 0.45 * leafy_n.y) * mix(1.0, gap, 0.5 * (1.0 - bare)) + sun * up);
        lit += c * sun * vec3(0.9, 0.85, 0.25) * pow(max(dot(to, uWay), 0.0), 4.0) * 0.5 * (1.0 - bare); // sola skinner gjennom løvet
        lit += mix(c, vec3(0.5), 0.3) * sun * vec3(1.0, 0.9, 0.7) * pow(1.0 - max(dot(-to, leafy_n), 0.0), 3.0) * max(dot(to, uWay) * 0.5 + 0.5, 0.0) * 0.32; // en lys kant mot sola
        vec3 out_ = hazed(lit, vP);
        // Vulkanen gløder i krateret, og litt nedover sidene. Det synes mest når det er mørkt.
        vec2 v = p - uShift.xz - vec2(${CONE.x.toFixed(1)}, ${CONE.z.toFixed(1)});
        float r = length(v) / ${CONE.wide.toFixed(1)};
        if (r < 0.75) {
          float a = atan(v.x, v.y), vein = smoothstep(0.06, 0.0, abs(texture2D(uNoise, vec2(a * 0.6, 0.2 + r * 0.35)).r - 0.5 + 0.02 * sin(r * 40.0)));
          float hot = smoothstep(0.2, 0.09, r) + vein * smoothstep(0.7, 0.16, r) * smoothstep(0.45, 0.6, texture2D(uNoise, vec2(a * 0.31, 0.7)).g + 0.12);
          out_ += vec3(1.5, 0.34, 0.05) * hot * (0.16 + 0.84 * uNight) * (0.75 + 0.35 * texture2D(uNoise, v * 0.004 + uTime * 0.01).r);
        }
        // Om natten lyser det i skogen: små lykter der noen bor, og blått og grønt i blomster som bare åpner seg da.
        if (uNight > 0.02 && bare < 0.9) {
          float home = smoothstep(0.55, 0.62, texture2D(uNoise, p * 0.0031 + 0.13).g) * smoothstep(1250.0, 600.0, d) * smoothstep(150.0, 260.0, d);
          vec2 g = p / 17.0; vec3 s = dice(floor(g) + 31.0); vec2 at = fract(g) - 0.5 - (s.xy - 0.5) * 0.6;
          float wide = max(0.075, 0.9 * foot / 17.0), lamp = step(0.62, s.z) * home * smoothstep(wide, wide * 0.25, length(at)) * min(1.0, 0.35 + 0.11 / wide);
          out_ += vec3(2.4, 1.2, 0.4) * lamp * uNight * (0.8 + 0.2 * sin(uTime * (0.7 + s.x) + s.y * 40.0));
          float bloom = smoothstep(0.52, 0.64, texture2D(uNoise, p * 0.0043 + 0.77).r) * smoothstep(1100.0, 300.0, d) * (1.0 - meadow);
          out_ += mix(vec3(0.02, 0.42, 0.4), vec3(0.32, 0.12, 0.6), step(0.68, pick)) * bloom * step(0.3, fract(pick * 3.1)) * smoothstep(0.8, 0.1, mix(0.45, t1.z, small)) * uNight * (1.15 + 0.2 * sin(uTime * 0.4 + pick * 30.0));
        }
        gl_FragColor = vec4(tone(out_), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  const way = new THREE.Vector3();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    way.setFromMatrixColumn(camera.matrixWorld, 2).negate();
    const tilt = Math.abs(way.y);
    const wide = tilt > 0.6 ? around : Math.round(around * (tilt > 0.35 ? 0.72 : 0.54)); // ser du bratt opp eller ned, er alt med
    const first = Math.round((Math.atan2(way.x, -way.z) / (Math.PI * 2)) * around - wide / 2);
    g.setDrawRange((((first % around) + around) % around) * out * 6, wide * out * 6);
  };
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
      ${CLOUDED}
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
        vec3 body = mix(mix(vec3(0.008, 0.12, 0.2), vec3(0.015, 0.3, 0.33), deep), vec3(0.1, 0.46, 0.36), shore * 0.85) * (uSoft * 1.5 + uSunny * 0.22);
        vec3 sky_ = airAt(normalize(vec3(back.x, back.y + 0.12, back.z)));
        // Den andre bredden speiler seg som en myk, grønn skygge inn mot land.
        float hills = smoothstep(0.45, 1.0, shore) * smoothstep(-300.0, -520.0, q.y);
        vec3 c = mix(body, sky_ * mix(vec3(0.86, 0.95, 1.05), vec3(0.36, 0.5, 0.4), hills * 0.8), 0.08 + 0.6 * up * up * up);
        // Fjellene på den andre siden står som mørke, lange speilbilder, brutt av brisen.
        float peak = texture2D(uNoise, vec2(atan(back.x, -back.z) * 0.9 + 0.2, 0.61)).r;
        c = mix(c, c * vec3(0.55, 0.66, 0.68), smoothstep(0.03, -0.03, back.y - 0.24 * peak + 0.03 * sin(q.y * 0.21 + 3.0 * breeze)) * 0.55 * smoothstep(150.0, 330.0, far));
        c *= clouded(vP.xz, far) * 0.3 + 0.7;
        c *= 0.95 + 0.1 * breeze;
        // Glitter der brisen krusser vannet.
        float spark = texture2D(uNoise, t * vec2(0.021, 0.083) + uTime * vec2(0.004, 0.011)).r * texture2D(uNoise, t * vec2(0.034, 0.127) - uTime * vec2(0.006, 0.009)).g;
        c += (uSunny * 0.55 + uSoft * 0.25) * smoothstep(0.33, 0.44, spark) * (0.25 + 0.75 * breeze) * 0.5;
        c = mix(c, vec3(0.62, 0.6, 0.48) * (uSoft * 1.5 + uSunny * 0.3), smoothstep(0.9, 1.0, shore) * 0.16);
        float glint = max(dot(back, uWay), 0.0);
        c += uSunny * (pow(glint, 260.0) * 1.8 + pow(glint, 30.0) * 0.14) + mix(vec3(0.03, 0.42, 0.26), vec3(0.26, 0.1, 0.42), smoothstep(0.25, 0.75, peak)) * uAurora * (0.2 + 0.5 * breeze); // nordlyset ligger i vannet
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
  // Regnbuen i dråpene foran fossen, og røyken fra vulkanen. De er flate, og vendt mot oss.
  const card = (x, y, z, wide, high, n) => {
    const k = position.length / 3;
    const l = Math.hypot(x - MIDDLE.x, z - MIDDLE.z);
    const [ux, uz] = [-(z - MIDDLE.z) / l, (x - MIDDLE.x) / l];
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { position.push(x + (ux * s * wide) / 2, y + high * t, z + (uz * s * wide) / 2); at.push(s, t, n); }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  card(FALL.x - 78, WATER, FALL.z + 34, 250, 125, 3);
  card(CONE.x, land(CONE.x, CONE.z) - 50, CONE.z, 760, 620, 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNight: night, uNoise: shared.uNoise }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'uniform vec3 uShift; attribute vec3 at; varying vec3 vP, vAt; void main() { vP = position + uShift; vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uNight; uniform sampler2D uNoise; varying vec3 vP, vAt;
      ${DUSTY}
      ${HAZE}
      void main() {
        if (vAt.z > 3.5) { // røyken: smal nederst, og så tar vinden den
          vec2 q = vec2(vAt.x - 0.55 * vAt.y * vAt.y, vAt.y); float wide = 0.05 + 0.34 * q.y;
          float puff = texture2D(uNoise, vec2(q.x * 0.55, q.y * 0.5 - uTime * 0.006)).r * 0.6 + texture2D(uNoise, vec2(q.x * 1.7, q.y * 1.4 - uTime * 0.013)).g * 0.4;
          float much = smoothstep(1.0, 0.2, abs(q.x) / wide + (0.5 - puff) * 2.2) * smoothstep(0.0, 0.05, q.y) * smoothstep(1.0, 0.45, q.y);
          vec3 c = vec3(0.6, 0.58, 0.58) * (uSoft + uSunny * (0.15 + 0.4 * puff)) + vec3(1.3, 0.3, 0.05) * uNight * exp(-q.y * 9.0);
          gl_FragColor = vec4(tone(hazed(c, vP)), much * 0.7);
          #include <colorspace_fragment>
          return;
        }
        if (vAt.z > 2.5) { // regnbuen
          float r = length(vAt.xy), k = (r - 0.8) / 0.14;
          vec3 c = clamp(vec3(1.5 - abs(k - 1.0) * 2.6, 1.25 - abs(k - 0.55) * 3.2, 1.3 - abs(k - 0.1) * 2.8), 0.0, 1.0) + vec3(0.25, 0.0, 0.3) * smoothstep(0.2, 0.0, k);
          float much = smoothstep(0.0, 0.2, k) * smoothstep(1.0, 0.8, k) * smoothstep(0.02, 0.3, vAt.y) * smoothstep(0.1, 0.7, vAt.x * 0.5 + 0.62) * min(uSunny.g * 0.5, 1.0) * (1.0 - uNight) * smoothstep(-0.5, 0.2, sin(uTime * 0.035 + 1.0)); // den kommer og går
          gl_FragColor = vec4(c * 0.95, much * 0.42);
          #include <colorspace_fragment>
          return;
        }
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
        float much = smoothstep(0.0, 0.11, up) * exp(-max(up, 0.0) * (5.5 - 3.5 * ray)) * smoothstep(0.28, 0.7, ray) * smoothstep(2.9, 1.1, abs(a + 0.1));
        vec3 hue = mix(vec3(0.05, 0.66, 0.34), vec3(0.42, 0.12, 0.7), smoothstep(0.05, 0.42, up));
        return (hue + vec3(0.42, 0.06, 0.26) * smoothstep(0.08, 0.0, up)) * much * (0.75 + 0.5 * k + 0.35 * sin(uTime * 0.21 + a * 3.0 + k * 9.0));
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
          vec2 q = vec2(atan(w.x, -w.z) * 0.47746 + uTime * 0.00035, w.y * 1.15), side = normalize(vec2(clamp(dot(w, cross(vec3(0.0, 1.0, 0.0), uWay)) * 5.0, -1.0, 1.0) * -0.7, 0.8));
          float tall = texture2D(uNoise, vec2(q.x * 0.6667 + 0.1, 0.37)).g; // hvor høyt de tårner seg opp her
          float edge = 0.375 + 0.3 * smoothstep(0.06, 0.17 + 0.6 * smoothstep(0.34, 0.62, tall), w.y) + 0.1 * smoothstep(0.08, 0.02, w.y) + 0.35 * smoothstep(0.3, 0.55, w.y);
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
  if (detail < 2) { // undersiden av kronene langt unna ser ingen
    const all = ball.attributes.position.array;
    const kept = [];
    for (let i = 0; i < all.length; i += 9) if (Math.max(all[i + 1], all[i + 4], all[i + 7]) > -0.42) kept.push(...all.slice(i, i + 9));
    for (const name of ['normal', 'uv']) ball.deleteAttribute(name);
    ball.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
  }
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
        // Mønsteret legges fra den siden flaten vender mot, så det ikke dras ut til striper på sidene av krona.
        vec3 face = abs(n); vec2 q = (face.y > 0.55 ? vP.xz : face.x > face.z ? vP.zy : vP.xy) * 0.21 + vTone.w * 3.0;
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
