// Tsunamien: en vegg av vann som blir brattere, krummer seg over deg og bryter. Formen er en kurve sett fra siden, regnet ut her for hvert bilde,
// og skjermkortet strekker den ut til sidene. Båten bruker den samme kurven, så den ligger alltid på vannet.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { FOAM, SWELL, WATER } from './bolger.js';
import { BEND, HOLE, LEVEL, hull, wall, wild } from './sjo.js';

const PARTS = [30, 16, 12];                       // punkter opp forsiden, under leppa og over toppen
const N = PARTS[0] + PARTS[1] + PARTS[2] + 1;
const SPRAY = 260;
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;

// Tre former, i hele bølgehøyder: en bratt bakke, en som krummer seg, og en der leppa er på vei ned. Hvert par er (framover, opp).
// Kurven går fra foten F til K innerst i hulen, videre til leppetuppen T, og over toppen ned på baksiden E.
const FORMS = [
  { F: [1.45, 0], a: [0.95, 0], b: [0.62, 0.3], K: [0.4, 0.6], c: [0.28, 0.78], d: [0.16, 0.96], T: [0.03, 1], e: [-0.12, 1.02], f: [-0.7, 0.75], E: [-1.9, 0] },
  { F: [1.2, 0], a: [0.6, 0], b: [0.06, 0.13], K: [0, 0.52], c: [-0.03, 0.84], d: [0.24, 1.02], T: [0.6, 0.8], e: [0.5, 1.1], f: [-0.45, 1.22], E: [-1.7, 0] },
  { F: [1.15, 0], a: [0.56, 0], b: [0, 0.1], K: [-0.03, 0.5], c: [-0.06, 0.94], d: [0.75, 1.06], T: [0.98, 0.16], e: [1.02, 0.98], f: [-0.3, 1.2], E: [-1.7, 0] },
];

const bezier = (p, q, r, s, t) => { const u = 1 - t; return u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s; };

// curl går fra 0 (bakke) til 2 (leppa treffer). into får z og y etter hverandre fra plassen at, med fire tall per punkt.
function shape(curl, high, into, at) {
  const k = clamp(curl, 0, 1.999);
  const [p, q, t] = [FORMS[Math.floor(k)], FORMS[Math.floor(k) + 1], k % 1];
  const o = {};
  for (const name of Object.keys(p)) o[name] = [mix(p[name][0], q[name][0], t) * high, mix(p[name][1], q[name][1], t) * high];
  let i = 0;
  const run = (A, B, C, D, n, last) => { for (let j = 0; j < n + last; j++, i++) for (const d of [0, 1]) into[i * 4 + at + d] = bezier(A[d], B[d], C[d], D[d], j / n); };
  run(o.F, o.a, o.b, o.K, PARTS[0], 0);
  run(o.K, o.c, o.d, o.T, PARTS[1], 0);
  run(o.T, o.e, o.f, o.E, PARTS[2], 1);
}

const FORM = /* glsl */`
  uniform vec4 uForm[${N}]; uniform float uTime, uWild, uFall, uFront; uniform vec4 uWall; uniform vec2 uTip;
  ${BEND}
  // Leppa er kommet lengre noen steder enn andre. Rett ved båten er den alltid slik koden regner med.
  float aheadAt(float x) { float a = (x - uWall.w) * 0.021; return smoothstep(0.0, 0.7, abs(a)) * (0.5 + 0.5 * sin(a * 2.3 + 0.9 * sin(a * 1.1) + 1.0)); }
  float highAt(float x) { float a = (x - uWall.w) * 0.013; return 1.0 + smoothstep(0.0, 0.8, abs(a)) * (0.1 * sin(a * 2.0 + 0.6) + 0.05 * sin(a * 5.3)); }
  vec2 formAt(int i, float x) { vec4 f = uForm[i]; return mix(f.xy, f.zw, aheadAt(x)) * vec2(1.0, highAt(x)); }`;

export class Breaker {
  constructor(noise) {
    this.form = new Float32Array(N * 4);
    this.group = new THREE.Group();
    this.group.visible = false;
    this.uniforms = { ...air, ...FOAM, uNoise: noise, uWall: wall, uWild: wild, uHull: hull, uForm: { value: this.form }, uTip: { value: new THREE.Vector2() }, uFall: { value: 0 }, uFront: { value: 99 } };
    this.group.add(this.face(), this.mist());
    this.group.traverse((o) => { o.frustumCulled = false; });
  }

  face() {
    const across = 128;
    const position = [];
    const index = [];
    for (let j = 0; j < N; j++) for (let i = 0; i <= across; i++) {
      const u = (i / across) * 2 - 1;
      position.push(Math.sign(u) * (70 * Math.abs(u) + 330 * Math.abs(u) ** 3), 0, j);
      if (j < N - 1 && i < across) { const k = j * (across + 1) + i; index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        varying vec3 vP, vN; varying vec4 vOn; varying float vRush;
        ${FORM}
        ${SWELL}
        void main() {
          int i = int(position.z + 0.5);
          float x = uWall.w + position.x;
          vec2 f = formAt(i, x), fore = formAt(max(i - 1, 0), x), next = formAt(min(i + 1, ${N - 1}), x);
          vec2 t = normalize(next - fore + vec2(0.0, 1e-4));
          float side = (bendAt(x + 1.0) - bendAt(x - 1.0)) * 0.5;
          vN = normalize(vec3(-t.y * side, -t.x, t.y));
          vec3 p = vec3(x, ${LEVEL.toFixed(2)} + f.y, uWall.x + f.x + bendAt(x));
          // Nede ved foten følger den bølgene i sjøen. Høyere opp er flaten bulkete og full av drag.
          float up = smoothstep(0.02, 0.2, f.y / max(uWall.y, 1.0));
          float lip = smoothstep(${PARTS[0].toFixed(1)}, ${(PARTS[0] + PARTS[1]).toFixed(1)}, position.z);
          Swell s = swellAt(p.xz, uTime, vec2(0.65, 0.5), distance(p, cameraPosition), uWild);
          p.y += s.move.y * (1.0 - up);
          float a = position.z * 0.55 - uTime * 2.1;
          float bulge = sin(x * 0.23 + 1.7 * sin(a * 0.31)) * sin(a * 0.7 + x * 0.05) + 0.6 * sin(x * 0.61 + a) * sin(a * 1.3 - x * 0.12);
          float near = smoothstep(4.0, 20.0, abs(position.x));
          p += vN * bulge * up * (0.25 + 0.75 * near) * (0.35 + 1.5 * lip) * uWall.y * 0.012;
          vN.x += up * (0.25 + 0.75 * near) * 0.16 * cos(x * 0.23 + 1.7 * sin(a * 0.31)) * sin(a * 0.7 + x * 0.05);
          // Raset av skum kommer ned forsiden mot deg. Det er tykt og klumpete, og går litt ujevnt.
          vRush = smoothstep(-0.8, 1.6, position.z - uFront + 1.3 * sin(x * 0.19 + 2.0) + 0.8 * sin(x * 0.53)) * (1.0 - lip);
          p += vN * vRush * (2.6 + 1.7 * sin(x * 0.42 + uTime * 3.0 + position.z) * sin(position.z * 1.4 + uTime * 5.0) + 0.9 * sin(x * 1.1 - uTime * 4.0));
          vP = p; vOn = vec4(position.z, up, lip, f.y / max(uWall.y, 1.0));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform vec4 uWall; uniform float uFall; varying vec3 vP, vN; varying vec4 vOn; varying float vRush;
        ${DUSTY}
        ${WATER}
        ${HOLE}
        void main() {
          if (inBoat(vP)) discard;
          vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
          float d = distance(vP, cameraPosition);
          // Vannet suges opp forsiden og ut i leppa, så skummet blir dratt ut i lange striper.
          vec2 q = vec2(vP.x, vOn.x * uWall.y * 0.052 - uTime * 11.0);
          vec2 ripple = ripples(q * vec2(1.0, 0.6), d) * 1.25;
          vec3 up = normalize(cross(n, vec3(1.0, 0.0, 0.0)));
          n = normalize(n - vec3(1.0, 0.0, 0.0) * ripple.x + up * ripple.y);
          float streak = texture2D(uNoise, vec2(q.x * 0.045, q.y * 0.0065)).r * 0.6 + texture2D(uNoise, vec2(q.x * 0.17 + 0.3, q.y * 0.02)).g * 0.4;
          float over = smoothstep(${(PARTS[0] + PARTS[1] - 5).toFixed(1)}, ${(PARTS[0] + PARTS[1]).toFixed(1)}, vOn.x);
          float cover = 0.12 + smoothstep(0.52, 0.72, streak) * (0.3 + 0.3 * vOn.y) + 1.1 * over + 0.3 * smoothstep(0.82, 1.0, vOn.w) + smoothstep(0.08, 0.0, vOn.w) * 0.5;
          vec3 hull = (uHull * vec4(vP, 1.0)).xyz;
          cover += 0.8 * smoothstep(3.2, 1.0, length(hull.xz * vec2(1.0, 0.42)));
          float foam = lace(q * vec2(1.35, 0.5), min(cover, 1.0)) * 0.9;
          if (d < 30.0) foam = mix(foam * (0.55 + 0.6 * texture2D(uFoam, q * vec2(0.45, 0.22)).r), foam, smoothstep(8.0, 30.0, d)); // nært er skummet bobler
          float boil = texture2D(uFoam, vec2(vP.x * 0.06, vOn.x * 0.16 + uTime * 0.55)).r * 0.6 + texture2D(uFoam, vec2(vP.x * 0.19, vOn.x * 0.45 + uTime * 0.9)).r * 0.55;
          if (d < 24.0) boil = mix(boil * (0.4 + 0.95 * texture2D(uFoam, vec2(vP.x * 0.55, vOn.x * 1.3 + uTime * 1.6)).r), boil, smoothstep(6.0, 24.0, d));
          foam = max(foam, over * (0.55 + 0.45 * texture2D(uFoam, q * 0.05).r));
          // Leppa er tynn, så lynet og himmelen lyser grønt gjennom den. Innerst i hulen er det mørkt.
          float thin = smoothstep(0.35, 0.95, vOn.w) * (0.55 + 1.1 * vOn.z);
          vec3 c = seaColour(n, v, foam, thin);
          c = mix(c, (uSoft * 1.05 + uSunny * 0.42 + uBolt * vec3(0.5, 0.6, 0.65)) * vec3(0.9, 1.0, 1.02) * (0.3 + 1.0 * boil), vRush * smoothstep(0.1, 0.5, boil + vRush * 0.6));
          float cave = smoothstep(0.0, 0.5, vOn.w) * (1.0 - vOn.z) * smoothstep(0.55, 0.0, n.y) * (1.0 - vRush);
          c *= mix(1.0, 0.5 + 0.5 * streak, cave) * (0.72 + 0.5 * smoothstep(0.35, 0.62, streak));
          gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.renderOrder = 1;
    return mesh;
  }

  // Skummet som slynges ut fra leppa, og vannrøyken der det lander.
  mist() {
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SPRAY * 4 }, Math.random), 4));
    g.instanceCount = SPRAY;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 seed; varying vec2 vAt; varying float vAge, vSeed; varying vec3 vP;
        ${FORM}
        void main() {
          float u = seed.x * 2.0 - 1.0, x = uWall.w + 190.0 * u * (0.25 + 0.75 * abs(u));
          float t = fract(uTime * (0.22 + 0.16 * seed.w) + seed.y), much = clamp(uFall, 0.0, 1.0);
          vec2 tip = formAt(${PARTS[0] + PARTS[1]}, x), top = formAt(${PARTS[0] + PARTS[1] + 4}, x);
          bool foot = seed.z > 0.72;
          // De fleste rives av leppa og faller med den. Resten koker opp fra foten.
          vec2 at = foot ? formAt(int(2.0 + 5.0 * seed.w), x) + vec2(6.0 * t, 7.0 * t * (1.0 - 0.6 * t)) : mix(tip, top, seed.z) + vec2(9.0 + 14.0 * seed.w, 2.0) * t * (0.5 + much) + vec2(0.0, 5.0 * t * (1.0 - much) - 26.0 * t * t * much);
          vec3 c = vec3(x + 6.0 * (seed.w - 0.5) * t, ${LEVEL.toFixed(2)} + max(at.y, 0.4), uWall.x + at.x + bendAt(x));
          float s = uWall.y * (foot ? 0.1 : 0.13) * (0.5 + seed.w) * (0.5 + 1.3 * sqrt(t));
          vec3 view = normalize(c - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
          float turn = 6.28 * seed.y + (seed.z - 0.5) * 1.6 * t; vec2 r = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy;
          vAt = position.xy * 2.0; vAge = t; vSeed = seed.w * 7.0 + seed.x * 3.0;
          vP = c + (right * r.x + up * r.y) * s;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise, uFoam; uniform vec4 uWall; varying vec2 vAt; varying float vAge, vSeed; varying vec3 vP;
        ${DUSTY}
        void main() {
          float r = length(vAt), n = texture2D(uNoise, vAt * 0.17 + vSeed + vAge * 0.1).r, drops = texture2D(uFoam, vAt * 0.33 + vSeed - vec2(0.0, vAge * 0.2)).r;
          float a = smoothstep(0.95, 0.1, r + 1.5 * (0.5 - n)) * smoothstep(0.0, 0.12, vAge) * smoothstep(1.0, 0.45, vAge);
          a *= mix(0.55, 0.35 + 0.9 * drops, 0.7) * smoothstep(1.5, 9.0, distance(vP, cameraPosition)) * smoothstep(0.0, 12.0, uWall.y);
          vec3 c = (uSoft * (1.0 + 0.5 * n - 0.35 * vAt.y * 0.6) + uSunny * (0.3 + 0.25 * n) + uBolt * vec3(0.7, 0.8, 0.9)) * vec3(0.85, 0.97, 1.0);
          gl_FragColor = vec4(tone(throughAir(c, vP)), min(a, 0.85));
          #include <colorspace_fragment>
        }`,
    }));
    mesh.renderOrder = 4;
    return mesh;
  }

  // Bøyer formen. curl er hvor langt den er kommet i å bryte, fra 0 til 2.
  // front er hvor langt ned skumraset er kommet: 1 er øverst i hulen, og 0 er ved foten.
  set(high, curl, front = 2) {
    this.uniforms.uFront.value = front * PARTS[0];
    shape(curl, high, this.form, 0);
    shape(curl + 0.5 * clamp(curl * 1.5, 0, 1), high, this.form, 2);
    this.high = high;
    this.uniforms.uFall.value = clamp(curl - 0.7, 0, 1);
    this.group.visible = high > 0.5;
  }

  // Setter den i havet, så punktet back fra toppen ligger ved (x, z).
  place(x, z, back = this.form[0]) { wall.value.set(z - back, this.high, this.form[0], x); }

  // Stedet s (fra 0 ved foten til 1 innerst i hulen) sett fra toppen: hvor langt framme, hvor høyt, og hvor bratt det er i radianer.
  at(s, out = {}) {
    const k = clamp(s, 0, 1.4) * PARTS[0];
    const i = Math.min(Math.floor(k), N - 2);
    const get = (j, d) => this.form[j * 4 + d];
    const [z0, y0, z1, y1] = [get(i, 0), get(i, 1), get(i + 1, 0), get(i + 1, 1)];
    const [zb, yb, zf, yf] = [get(Math.max(i - 1, 0), 0), get(Math.max(i - 1, 0), 1), get(Math.min(i + 2, N - 1), 0), get(Math.min(i + 2, N - 1), 1)];
    out.z = mix(z0, z1, k - i);
    out.y = mix(y0, y1, k - i);
    out.steep = mix(Math.atan2(y1 - yb, zb - z1), Math.atan2(yf - y0, z0 - zf), k - i);
    return out;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    wall.value.set(0, 0, 1, 0);
  }
}
