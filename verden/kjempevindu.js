// Det store, runde vinduet på kjøkkenet og solsikkene utenfor, bare på Quest 3. Du er så liten at blomstene er høye som hus.
// Karmen ligger i haugene som alt tegnes. Himmelen med åkeren er ett kall, og blomstene ett.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { rollB as roll, smooth } from './smaatt.js';
import { shared } from './flater.js';

const MID = 34.5, HALF = 21, LOW = 12.2, SPRING = 25, RISE = 9; // midten, halve bredden, kanten nede, der buen starter og hvor høyt den går
export const BIG = [MID - HALF, MID + HALF, LOW, SPRING + RISE];
const arch = (z, grow = 0) => SPRING + (RISE + grow) * Math.sqrt(Math.max(0, 1 - ((z - MID) / (HALF + grow)) ** 2));

// Veggen rundt hullet, karmen, sprossene og gardinene.
export function bigWindow({ wall, gloss, matt, wood, soft, at, x: X, walls: [Z0, Z1, TOP], tints: { white, oak, gold } }) {
  const west = (a, b, low, high) => wall.quad([X, low(b), b], [X, low(a), a], [X, high(a), a], [X, high(b), b], [1, 1, 1], [[b / 11, low(b) / 11], [a / 11, low(a) / 11], [a / 11, high(a) / 11], [b / 11, high(b) / 11]]);
  const [a, b] = [MID - HALF, MID + HALF], flat = (v) => () => v;
  west(Z0, a, flat(0), flat(TOP)); west(b, Z1, flat(0), flat(TOP)); west(a, b, flat(0), flat(LOW));
  const many = 32, edge = (i) => MID - HALF * Math.cos((i / many) * Math.PI);
  for (let i = 0; i < many; i++) west(edge(i), edge(i + 1), arch, flat(TOP));
  // Karmen: en bred list på veggen, en smalere utenpå og dybden innover i muren.
  const outline = (grow) => { const s = []; for (let i = 0; i <= 40; i++) { const t = (i / 40) * Math.PI; s.push([MID - (HALF + grow) * Math.cos(t), SPRING + (RISE + grow) * Math.sin(t)]); } return [[MID - HALF - grow, LOW - 0.2], ...s, [MID + HALF + grow, LOW - 0.2]]; };
  const ring = (g0, g1, x0, x1, tint) => {
    const [p, q] = [outline(g0), outline(g1)];
    for (let i = 0; i < p.length - 1; i++) {
      const [s, t, u, v] = [p[i], p[i + 1], q[i], q[i + 1]];
      gloss.quad([x1, s[1], s[0]], [x1, u[1], u[0]], [x1, v[1], v[0]], [x1, t[1], t[0]], tint, null, 0.09); // mot rommet
      gloss.quad([x0, s[1], s[0]], [x1, s[1], s[0]], [x1, t[1], t[0]], [x0, t[1], t[0]], tint.map((c) => c * 0.94), null, 0.09); // innsiden
      gloss.quad([x1, u[1], u[0]], [x0, u[1], u[0]], [x0, v[1], v[0]], [x1, v[1], v[0]], tint.map((c) => c * 0.8), null, 0.09); // utsiden
    }
  };
  ring(-0.5, 1, X - 1.5, X + 0.45, white); ring(0.1, 0.5, X, X + 0.8, white);
  for (const z of [-10.5, 0, 10.5]) { const high = arch(MID + z) - LOW; soft(gloss, [X - 0.5, LOW + high / 2, MID + z], [0.7, high, 0.5], white); }
  for (const y of [18.6, SPRING]) soft(gloss, [X - 0.5, y, MID], [0.7, 0.45, HALF * 2], white);
  soft(gloss, [X + 0.9, LOW - 0.35, MID], [3.4, 0.7, HALF * 2 + 4], white, { round: 0.25 });
  for (const s of [-1, 1]) soft(gloss, [X + 0.6, LOW - 1.5, MID + s * 15], [1.6, 1.8, 0.8], white, { round: 0.2 });
  // Gardinene er dratt til side og bundet opp.
  for (const s of [-1, 1]) {
    const mid = MID + s * (HALF + 2.9), g = new THREE.PlaneGeometry(1, 1, 40, 18), p = g.attributes.position, tint = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, t = p.getY(i) + 0.5, tie = Math.exp(-(((t - 0.36) / 0.16) ** 2)), fold = Math.cos(u * 17 + Math.sin(t * 5) * 0.5);
      p.setXYZ(i, X + 1.35 + fold * 0.34 * (1 - 0.4 * tie), 5 + t * 27, mid + u * (2.5 - 1.5 * tie) + s * tie * 0.9);
      const k = (0.72 + 0.3 * fold) * (1 - 0.25 * tie); tint.push(k * 1.25, k * 0.4, k * 0.13);
    }
    g.computeVertexNormals();
    { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getX(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    matt.add(g, at(0, 0, 0), tint, 0.09);
    g.index.array.reverse(); matt.add(g, at(0, 0, 0), tint.map((c) => c * 0.8), 0.09);
    soft(matt, [X + 1.4, 14.7, mid + s * 0.9], [1.3, 0.7, 2.3], [0.95, 0.9, 0.78], { round: 0.25 });
    wood.tube([X + 1.5, 32.2, mid - 3.2], [X + 1.5, 32.2, mid + 3.2], 0.26, oak);
    for (const e of [-1, 1]) gloss.add(new THREE.SphereGeometry(0.48, 14, 10), at(X + 1.5, 32.2, mid + e * 3.3), gold);
  }
}

// Solsikkene. Hver har to kranser av blader, en rund midte og en stilk med store blader.
const FLOWERS = [[-6.5, 26, 24, 0.55, 1.2], [-9, 21.5, 43.5, -0.2, 1.1], [-15, 31, 35, 0.12, 1.3], [-6, 15.5, 33.5, 0.3, 0.72], [-20, 25, 54, -0.35, 1.15], [-22, 22, 14, 0.4, 1.1], [-27, 27, 27, 0.2, 1.1], [-32, 24, 44, -0.1, 1.15], [-7.5, 14.5, 52, -0.3, 0.7], [-38, 23, 66, -0.3, 1.1], [-38, 24, 2, 0.3, 1.1]];
function flowers() {
  const [position, normal, tint, sway, index] = [[], [], [], [], []];
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Matrix3();
  const pour = (g, move, color, bend) => {
    const first = position.length / 3, [p, n] = [g.attributes.position, g.attributes.normal]; q.getNormalMatrix(move);
    for (let i = 0; i < p.count; i++) {
      tint.push(...color(p.getX(i), p.getY(i), p.getZ(i)));
      v.fromBufferAttribute(p, i).applyMatrix4(move); position.push(v.x, v.y, v.z); sway.push(...bend(v));
      v.fromBufferAttribute(n, i).applyMatrix3(q).normalize(); normal.push(v.x, v.y, v.z);
    }
    for (const i of g.index.array) index.push(i + first);
  };
  const blade = (long, wide, rows, curl) => {
    const g = new THREE.PlaneGeometry(wide, long, 4, rows), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / long + 0.5, u = p.getX(i) / (wide / 2); p.setXYZ(i, p.getX(i) * Math.sin(Math.min(1, t * 0.94 + 0.05) * Math.PI) ** 0.7, t * long, 0.14 * wide * u * u - curl * t * t * long + 0.05 * wide * (Math.abs(u) < 0.1 ? -1 : 0)); }
    g.computeVertexNormals(); return g;
  };
  const [petal, leaf] = [blade(3.9, 1.5, 5, 0.12), blade(8, 5.4, 8, 0.3)];
  const middle = new THREE.SphereGeometry(1, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const back = new THREE.ConeGeometry(2, 1.4, 14).rotateX(-Math.PI / 2);
  FLOWERS.forEach(([x, y, z, turn, size], f) => {
    const bend = (far) => () => [far, f * 1.7];
    const head = new THREE.Matrix4().makeTranslation(x, y, z).multiply(m.clone().makeRotationY(Math.PI / 2 + turn)).multiply(m.clone().makeRotationX(0.12 + 0.12 * roll(f))).multiply(m.clone().makeScale(size, size, size));
    const near = f < 5 || f === 8;
    for (const [ring, many, from, tilt, deep] of near ? [[0, 17, 1.75, 0.34, -0.05], [1, 17, 1.9, 0.02, -0.2]] : [[0, 18, 1.8, 0.2, -0.1]]) for (let i = 0; i < many; i++) {
      const r = roll(f * 31 + i * 3 + ring * 7), a = ((i + ring * 0.5 + (r - 0.5) * 0.35) / many) * Math.PI * 2, k = 0.86 + 0.28 * r;
      const move = head.clone().multiply(m.clone().makeRotationZ(a)).multiply(m.clone().makeTranslation(0, from, deep)).multiply(m.clone().makeRotationX(tilt + (r - 0.5) * 0.35)).multiply(m.clone().makeScale(1, k, 1));
      const tone = (ring ? 0.8 : 1) * (0.88 + 0.2 * roll(f + i * 5));
      pour(petal, move, (px, py) => { const t = py / 3.9, vein = 1 - 0.2 * (Math.abs(px) < 0.05 ? 1 : 0); return [1.02 * tone * vein, (0.36 + 0.34 * smooth(0, 0.6, t)) * tone * vein, 0.02, 1]; }, bend(1));
    }
    pour(middle, head.clone().multiply(m.clone().makeScale(2.25, 2.25, 0.95)), (px, py) => [Math.atan2(py, px), 0, 0, 2 + Math.min(0.99, Math.hypot(px, py))], bend(1));
    pour(back, head.clone().multiply(m.clone().makeTranslation(0, 0, -0.75)), () => [0.16, 0.34, 0.06, 0], bend(1));
    const curve = new THREE.CatmullRomCurve3([[x - 2.4, -8, z + 1.5], [x - 2.2, y * 0.45, z + 0.8], [x - 1.9, y - 2, z], [x - 0.9 * size, y - 0.1, z]].map((p) => new THREE.Vector3(...p)));
    const reach = (p) => [Math.max(0, p.y / y) ** 2, f * 1.7];
    pour(new THREE.TubeGeometry(curve, 16, 0.52 * size, 8), m.clone(), () => [0.2, 0.4, 0.08, 0], reach);
    if (f < 9) for (let i = 0; i < 3; i++) {
      const s = i % 2 ? 1 : -1, p = curve.getPoint(0.5 + i * 0.13), k = size * (1 - i * 0.16);
      pour(leaf, m.clone().makeTranslation(p.x + 0.4, p.y, p.z).multiply(m.clone().makeRotationY(Math.PI / 2 + turn * 0.5 - s * 0.35)).multiply(m.clone().makeRotationZ(-s * (1.15 + 0.3 * roll(i + f)))).multiply(m.clone().makeScale(k, k, k)),
        (px, py) => { const vein = Math.min(Math.abs(px), Math.abs(((py * 0.9 - Math.abs(px) * 0.8 + 9) % 1.1) - 0.55)); const c = vein < 0.16 ? 1.35 : 0.92; return [0.17 * c, 0.31 * c, 0.06 * c, 1]; }, reach);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', position, 3], ['normal', normal, 3], ['tint', tint, 4], ['sway', sway, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 tint; attribute vec2 sway; uniform float uTime; varying vec4 vTint; varying vec3 vP, vN;
      void main() {
        vec3 p = position; float a = uTime * 0.7 + sway.y;
        p.z += sway.x * (0.5 * sin(a) + 0.18 * sin(a * 2.3 + p.y * 0.3)); p.x += sway.x * 0.22 * sin(a * 1.3 + 1.0);
        vTint = tint; vP = p; vN = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec4 vTint; varying vec3 vP, vN; uniform sampler2D uNoise;
      ${DUSTY}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.0) n = -n;
        vec3 sun = normalize(uWay), c = vTint.rgb; float lit = max(dot(n, sun), 0.0), through = max(dot(-n, sun), 0.0), thin = vTint.a > 0.5 && vTint.a < 1.5 ? 1.0 : 0.0;
        float grain = texture2D(uNoise, vec2(vP.y * 0.19 + vP.x * 0.07, vP.z * 0.19)).r;
        if (vTint.a > 1.5) { // frøene i midten, i kranser
          float r = vTint.a - 2.0, a = vTint.r, t = r * 15.0;
          float seeds = (0.5 + 0.5 * sin(a * 21.0 + t * 1.9)) * (0.5 + 0.5 * sin(a * 21.0 - t * 1.9)) * (1.0 - smoothstep(0.12, 0.0, 3.14159 - abs(a))); // spiraler hver sin vei
          c = mix(vec3(0.1, 0.045, 0.018), vec3(0.5, 0.24, 0.07), smoothstep(0.15, 0.6, seeds) * (0.35 + 0.65 * r));
          c = mix(c, vec3(0.8, 0.42, 0.06), smoothstep(0.8, 0.98, r) * 0.7) * mix(0.6, 1.0, smoothstep(0.0, 0.5, r));
        } else c *= 0.84 + 0.32 * grain;
        vec3 light = vec3(0.5, 0.54, 0.6) * (0.75 + 0.25 * n.y) + vec3(1.15, 1.0, 0.74) * (lit + thin * 1.15 * through);
        c *= light;
        c = mix(c, vec3(0.78, 0.86, 0.9), 0.35 * smoothstep(8.0, 60.0, -vP.x));
        gl_FragColor = vec4(tone(c), 1.0);
      }`,
  }));
  mesh.name = 'solsikker'; g.computeBoundingSphere();
  return mesh;
}

// Himmelen, åsene og solsikkeåkeren langt borte på én stor, buet flate.
function view() {
  const g = new THREE.CylinderGeometry(420, 420, 2400, 40, 1, true, Math.PI, Math.PI).translate(0, 1090, MID);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.9999; }', // bakerst, også når det er lenger unna enn øyet tegner
    fragmentShader: /* glsl */`
      varying vec3 vP; uniform sampler2D uNoise;
      ${DUSTY}
      float hill(float a, float s, float at) { return sin(a * s + at) * 0.5 + sin(a * s * 2.3 + at * 2.1) * 0.25; }
      void main() {
        vec3 w = normalize(vP - vec3(10.0, 15.0, ${MID.toFixed(1)})); float a = atan(w.z, -w.x), y = w.y; // sett fra midt i rommet
        vec3 c = mix(vec3(1.15, 1.02, 0.78), vec3(0.3, 0.68, 1.15), smoothstep(-0.02, 0.5, y));
        vec2 q = vec2(a * 0.75 + uTime * 0.0012, y * 1.5);
        float n = texture2D(uNoise, q * 0.42).r * 0.62 + texture2D(uNoise, q * 1.1 + 0.3).r * 0.27 + texture2D(uNoise, q * 2.9).r * 0.11;
        float up = texture2D(uNoise, (q + vec2(0.03, 0.06)) * 0.42).r * 0.62 + texture2D(uNoise, (q + vec2(0.015, 0.03)) * 1.1 + 0.3).r * 0.27;
        float cloud = smoothstep(0.46, 0.6, n) * smoothstep(0.03, 0.16, y);
        c = mix(c, mix(vec3(0.95, 0.94, 1.0), vec3(1.5, 1.42, 1.3), smoothstep(-0.02, 0.1, n - up)), cloud * 0.92);
        float fine = texture2D(uNoise, vec2(a * 6.0, y * 9.0)).r;
        // Tre åser, den bakerste blå av luft. Den nærmeste er full av solsikker på rekke.
        float h1 = 0.1 + 0.05 * hill(a, 3.1, 0.4) + 0.006 * fine, h2 = 0.045 + 0.045 * hill(a, 4.3, 2.2) + 0.008 * fine, h3 = -0.03 + 0.03 * hill(a, 2.4, 4.0);
        float soft = fwidth(y) + 0.001;
        c = mix(c, mix(vec3(0.42, 0.58, 0.62), vec3(0.5, 0.66, 0.5), fine), smoothstep(h1 + soft, h1 - soft, y));
        c = mix(c, mix(vec3(0.2, 0.4, 0.14), vec3(0.42, 0.6, 0.22), texture2D(uNoise, vec2(a * 2.2, (h2 - y) * 7.0)).r), smoothstep(h2 + soft, h2 - soft, y));
        if (y < h3 + soft) {
          float d = max(h3 - y, 0.0), depth = 0.05 / (d + 0.02), row = depth * 9.0;              // langt borte ligger rekkene tett
          vec2 cell = vec2(a * (70.0 / (1.0 + d * 30.0)) * 1.6 + floor(row) * 0.5, row), id = floor(cell), f = fract(cell) - 0.5;
          float r = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5), e = length(f + vec2(r - 0.5, 0.0) * 0.3);
          vec3 field = mix(vec3(0.12, 0.27, 0.05), vec3(0.3, 0.46, 0.1), fine);
          field = mix(field, mix(vec3(0.98, 0.64, 0.05), vec3(0.16, 0.07, 0.02), smoothstep(0.17, 0.12, e)), smoothstep(0.44, 0.36, e));
          float far = smoothstep(0.0, 0.07, d);
          field = mix(mix(vec3(0.72, 0.6, 0.12), vec3(0.4, 0.5, 0.14), fine), field, far);
          field = mix(field, vec3(0.1, 0.2, 0.04) * (0.7 + 0.6 * fine), smoothstep(0.14, 0.3, d)); // rett under vinduet er det bare gress
          c = mix(c, field, smoothstep(h3 + soft, h3 - soft, y));
        }
        gl_FragColor = vec4(tone(c), 1.0);
      }`,
  }));
  mesh.name = 'hage'; mesh.renderOrder = -1; mesh.frustumCulled = false;
  return mesh;
}

// Utsikten. Blomstene kaster ikke skygge inn, for da når nesten ikke sola bordet.
export function outside() {
  return new THREE.Group().add(view(), flowers());
}
