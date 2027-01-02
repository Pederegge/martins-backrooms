// De store formene i lobbyen, bare på Quest 3: stålbuer under taket, takvinduer med stjerner og en planet, lyset ned fra dem, og portalene speilet i gulvet.
// Buene legges i de samme samlingene som veggene, så lyset på dem er regnet ut på forhånd. Resten er tre kall.
// Alt dette henger over 2,75 m eller ligger i gulvet, så ingenting er i veien for skiltene, tavlene eller den som går.
// Her er målene i verden: x er 10 + z i plantegning.js, og z er 13 - x.
import * as THREE from 'three';
import { CELL, LOFT } from './bane.js';
import { GATES, HALL, LOUNGE, OPENING, STORY } from './plantegning.js';
import * as look from './flater.js';

const STEEL = 'wall4';
const [FOOT, CROWN] = [2.98, 3.46];  // buen er så høy ved veggen, og så høy på midten
const ACROSS = { hall: [13 - HALL.x[1] + 0.1, 13 - HALL.x[0] - 0.1], lounge: [13 - LOUNGE.x[1] + 0.1, 13 - LOUNGE.x[0] - 0.1] };
const ARCHES = [['hall', 9], ['hall', 12], ['hall', 18], ['hall', 26.3], ['lounge', 12], ['lounge', 18], ['lounge', 24], ['lounge', 28.6]];
const TONE = { hall: [1, 0.44, 0.09], lounge: [0.3, 0.85, 1] }; // lyslista under buen: varm i hallen og kald i stua
// Takvinduene: midten, og halve størrelsen. De ligger mellom lampene.
const WELLS = [[10.5, 5.2, 1.05, 1.5], [15, 5, 2.1, 1.25], [21, 5.2, 2.1, 1.25], [15.2, 11.4, 1.5, 1.6], [22.2, 12, 1.4, 1.6]];
const DEEP = 0.75; // så høy er sjakta over vinduet

const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

export function lobbyForms(parts) {
  const cell = (v) => Math.floor(v / CELL);
  const quad = (points, normal, uv, dark) => {
    const part = parts.get(STEEL, cell(points[0][0]), cell(points[0][2]));
    const first = part.position.length / 3;
    points.forEach((p, i) => parts.point(part, p, uv[i], parts.light.at(p[0] + normal[0] * 0.15, Math.min(LOFT - 0.15, p[1] + normal[1] * 0.15), p[2] + normal[2] * 0.15, ...normal), dark.call ? dark(p) : dark));
    const [a, b, c] = [0, 1, 2].map((i) => new THREE.Vector3(...points[i]));
    const right = b.sub(a).cross(c.sub(a)).dot(new THREE.Vector3(...normal)) > 0;
    part.index.push(...(right ? [first, first + 1, first + 2, first, first + 2, first + 3] : [first, first + 2, first + 1, first, first + 3, first + 2]));
  };
  const strips = []; // lyslistene: fire hjørner og farge
  // En bue fra from til to, målt langs z, eller langs x når along er 0. line er hvor den står, og half er halve tykkelsen.
  const arch = (along, line, from, to, half, foot, crown, tone) => {
    const at = (s, y, o) => (along ? [line + o, y, s] : [s, y, line + o]);
    const n = 18, mid = (from + to) / 2, wide = (to - from) / 2;
    const curve = (k) => { const t = -Math.cos((k / n) * Math.PI); return [mid + t * wide, foot + (crown - foot) * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6))]; };
    const shade = ([, y]) => 1.05 - 0.5 * Math.max(0, (y - FOOT) / (LOFT - FOOT)) ** 2;
    for (let k = 0; k < n; k++) {
      const [[s0, y0], [s1, y1]] = [curve(k), curve(k + 1)];
      const long = Math.hypot(s1 - s0, y1 - y0);
      const down = along ? [0, -(s1 - s0) / long, (y1 - y0) / long] : [(y1 - y0) / long, -(s1 - s0) / long, 0];
      // Flensen under, og steget opp til taket, litt tynnere.
      quad([at(s0, y0, -half), at(s0, y0, half), at(s1, y1, half), at(s1, y1, -half)], down, [[0, s0 / 2.4], [half * 2 / 2.4, s0 / 2.4], [half * 2 / 2.4, s1 / 2.4], [0, s1 / 2.4]], 0.95);
      const lip = 0.07;
      for (const e of [-1, 1]) {
        const out = along ? [e, 0, 0] : [0, 0, e];
        quad([at(s0, y0, e * half), at(s1, y1, e * half), at(s1, y1 + lip, e * half), at(s0, y0 + lip, e * half)], out, [[s0 / 2.4, 0], [s1 / 2.4, 0], [s1 / 2.4, 0.03], [s0 / 2.4, 0.03]], 1.5);
        quad([at(s0, y0 + lip, e * half), at(s1, y1 + lip, e * half), at(s1, y1 + lip, e * half * 0.45), at(s0, y0 + lip, e * half * 0.45)], [0, 1, 0], [[s0 / 2.4, 0], [s1 / 2.4, 0], [s1 / 2.4, 0.05], [s0 / 2.4, 0.05]], 1.1);
        quad([at(s0, y0 + lip, e * half * 0.45), at(s1, y1 + lip, e * half * 0.45), at(s1, LOFT, e * half * 0.45), at(s0, LOFT, e * half * 0.45)], out, [[s0 / 2.4, y0 / 2.4], [s1 / 2.4, y1 / 2.4], [s1 / 2.4, LOFT / 2.4], [s0 / 2.4, LOFT / 2.4]], shade);
      }
      // Stivere på tvers av steget.
      if (k % 3 === 1 && LOFT - y0 > 0.34) for (const e of [-1, 1]) for (const w of [-1, 1]) {
        const s = s0 + w * 0.025;
        quad([at(s, y0 + lip, e * half * 0.45), at(s, y0 + lip, e * half * 0.95), at(s, LOFT, e * half * 0.95), at(s, LOFT, e * half * 0.45)], along ? [0, 0, w] : [w, 0, 0], [[0, 0], [0.05, 0], [0.05, 0.3], [0, 0.3]], 0.9);
      }
      const r = 0.028;
      strips.push([at(s0, y0 - 0.006, -r), at(s0, y0 - 0.006, r), at(s1, y1 - 0.006, r), at(s1, y1 - 0.006, -r), tone]);
    }
    // Konsollen på veggen som buen står på.
    for (const [s, e] of [[from, 1], [to, -1]]) {
      const w = half + 0.05, [y0, y1, y2] = [foot - 0.22, foot - 0.05, foot + 0.02], o = 0.26;
      const flat = along ? [0, 0, e] : [e, 0, 0];
      quad([at(s + e * 0.05, y0, -w), at(s + e * 0.05, y0, w), at(s + e * o, y1, w), at(s + e * o, y1, -w)], along ? [0, -0.7, e * 0.7] : [e * 0.7, -0.7, 0], [[0, 0], [0.15, 0], [0.15, 0.2], [0, 0.2]], 0.8);
      quad([at(s + e * o, y1, -w), at(s + e * o, y1, w), at(s + e * o, y2, w), at(s + e * o, y2, -w)], flat, [[0, 0], [0.15, 0], [0.15, 0.05], [0, 0.05]], 1.4);
      for (const q of [-1, 1]) quad([at(s, y0, q * w), at(s + e * 0.05, y0, q * w), at(s + e * o, y1, q * w), at(s, y1, q * w)], along ? [q, 0, 0] : [0, 0, q], [[0, 0], [0.02, 0], [0.12, 0.12], [0, 0.12]], 0.85);
      for (const q of [-1, 1]) quad([at(s, y1, q * w), at(s + e * o, y1, q * w), at(s + e * o, y2, q * w), at(s, y2, q * w)], along ? [q, 0, 0] : [0, 0, q], [[0, 0], [0.12, 0], [0.12, 0.05], [0, 0.05]], 1.1);
    }
  };
  for (const [room, x] of ARCHES) arch(2, x, ...ACROSS[room], 0.17, FOOT, CROWN, TONE[room]);
  arch(0, 13 - OPENING.x, 10 + OPENING.z[0] + 0.1, 10 + OPENING.z[1] - 0.1, 0.22, 3, 3.5, TONE.hall);

  // Karmen rundt takvinduene.
  for (const [cx, cz, a, b] of WELLS) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [w, low] = [0.14, LOFT - 0.13], long = dx ? b : a;
    const at = (u, y, o) => (dx ? [cx + dx * (a + o), y, cz + u] : [cx + u, y, cz + dz * (b + o)]);
    const uv = [[-long / 2, 0], [long / 2, 0], [long / 2, 0.06], [-long / 2, 0.06]];
    quad([at(-long, low, 0), at(long, low, 0), at(long + w, low, w), at(-long - w, low, w)], [0, -1, 0], uv, 1.3);
    quad([at(-long - w, low, w), at(long + w, low, w), at(long + w, LOFT, w), at(-long - w, LOFT, w)], [dx, 0, dz], uv, 0.9);
    quad([at(-long, low, 0), at(long, low, 0), at(long, LOFT, 0), at(-long, LOFT, 0)], [-dx, 0, -dz], uv, 1.6);
  }
  return [windows(strips), shafts(), floors()];
}

const mesh = (attributes, index, material, name) => {
  const g = new THREE.BufferGeometry();
  for (const [key, [list, size]] of Object.entries(attributes)) g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index);
  return Object.assign(new THREE.Mesh(g, material), { name });
};
const PLAIN = 'vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);';

// Takvinduene og lyslistene. Sjakta over vinduet og himmelen regnes ut i shaderen, så det er dybde der uten at noe er bygd.
function windows(strips) {
  const [position, at, half, index] = [[], [], [], []];
  const add = (points, ats, size) => { const k = position.length / 3; points.forEach((p, i) => { position.push(...p); at.push(...ats[i]); half.push(...size); }); index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const [cx, cz, a, b] of WELLS) { const c = [[-a, -b], [a, -b], [a, b], [-a, b]]; add(c.map(([u, v]) => [cx + u, LOFT - 0.008, cz + v]), c, [a, b, 0]); }
  for (const [p, q, r, s, tone] of strips) add([p, q, r, s], [[-9, -9], [-9, -9], [-9, -9], [-9, -9]], tone);
  return mesh({ position: [position, 3], at: [at, 2], half3: [half, 3] }, index, new THREE.ShaderMaterial({
    uniforms: { uNoise: look.shared.uNoise, uTime: look.shared.uTime }, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 at; attribute vec3 half3; varying vec2 vAt; varying vec3 vP, vHalf; void main() { vAt = at; vHalf = half3; ${PLAIN} }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec2 vAt; varying vec3 vP, vHalf;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      vec3 sky(vec3 d) {
        vec3 c = vec3(0.008, 0.014, 0.035);
        float cloud = texture2D(uNoise, d.xz * 0.55 + 0.2).r * texture2D(uNoise, d.zx * 1.3).r;
        c += vec3(0.16, 0.1, 0.3) * smoothstep(0.16, 0.5, cloud) + vec3(0.02, 0.1, 0.16) * smoothstep(0.5, 0.2, abs(d.x * 0.6 + d.z * 0.5 - 0.1));
        vec3 g = d * 46.0, id = floor(g); float s = hash(id);
        c += vec3(1.0, 0.95, 0.85) * step(0.9, s) * smoothstep(0.34, 0.05, length(fract(g) - 0.5)) * (0.5 + 2.0 * fract(s * 91.0));
        // Planeten: en lys kant mot sola, og skyer.
        vec3 to = normalize(vec3(0.3, 0.72, -0.5)); float away = acos(clamp(dot(d, to), -1.0, 1.0)) / 0.52;
        if (away < 1.0) {
          vec3 u = normalize(cross(to, vec3(0.0, 0.0, 1.0))), v = cross(to, u); vec2 q = vec2(dot(d, u), dot(d, v)) / 0.497;
          vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q, q)))); float sun = dot(n, normalize(vec3(-0.5, 0.3, 0.8)));
          float land = texture2D(uNoise, q * 0.3 / (0.5 + 0.5 * n.z) + 0.3 + uTime * 0.0004).r * 0.7 + texture2D(uNoise, q * 1.9).r * 0.3, air = texture2D(uNoise, q * vec2(0.35, 0.9) / (0.5 + 0.5 * n.z) + 0.7).r * 0.66 + texture2D(uNoise, q * vec2(1.6, 2.9) + 0.4).r * 0.34;
          vec3 p = mix(vec3(0.03, 0.17, 0.34), vec3(0.2, 0.34, 0.15), smoothstep(0.5, 0.58, land));
          p = mix(p, vec3(0.85, 0.9, 0.95), smoothstep(0.48, 0.72, air));
          p = p * smoothstep(-0.12, 0.7, sun) * 1.25 + vec3(0.15, 0.45, 0.9) * pow(1.0 - n.z, 2.5) * smoothstep(-0.25, 0.5, sun);
          c = mix(c, p + 0.004, smoothstep(1.0, 0.985, away));
        } else c += vec3(0.1, 0.32, 0.7) * exp(-(away - 1.0) * 16.0) * 0.6;
        return c;
      }
      void main() {
        if (vAt.x < -8.0) { gl_FragColor = vec4(vHalf * 1.05 + 0.03, 1.0); }
        else {
          vec3 d = normalize(vP - cameraPosition); d.y = max(d.y, 0.02);
          vec2 wall = (sign(d.xz) * vHalf.xy - vAt) / (abs(d.xz) + 1e-4) * 1.0 * sign(d.xz);
          float t = min(wall.x, wall.y), up = ${DEEP.toFixed(2)} / d.y; vec3 c;
          if (up < t) {
            vec2 q = vAt + d.xz * up, n = vec2(floor(vHalf.x / 0.5), floor(vHalf.y / 0.5)), b = abs(fract((q / vHalf.xy * 0.5 + 0.5) * n + 0.5) - 0.5) / n * 2.0 * vHalf.xy;
            float line = min(b.x, b.y), w = fwidth(line) + 0.004;
            c = mix(vec3(0.03, 0.04, 0.05), sky(d), smoothstep(0.035 - w, 0.035 + w, line));
          } else {
            vec3 p = vec3(vAt.x, 0.0, vAt.y) + d * t; float side = wall.x < wall.y ? p.z : p.x, h = p.y / ${DEEP.toFixed(2)};
            float seam = min(abs(fract(side / 0.7) - 0.5) * 0.7, abs(p.y - 0.42)), w = fwidth(seam) + 0.003;
            c = mix(vec3(0.05, 0.065, 0.08), vec3(0.24, 0.34, 0.46), h * h) * (wall.x < wall.y ? 1.0 : 0.72) * (0.65 + 0.7 * texture2D(uNoise, vec2(side, p.y) * 0.6).r);
            c *= 0.45 + 0.55 * smoothstep(0.008 - w * 0.5, 0.008 + w, seam);
            c += vec3(0.45, 0.85, 1.0) * (1.1 * smoothstep(0.03, 0.015, abs(p.y - 0.14)) + 0.14 * exp(-abs(p.y - 0.14) * 7.0));
          }
          gl_FragColor = vec4(c, 1.0);
        }
        #include <colorspace_fragment>
      }`,
  }), 'takvinduer');
}

// Lyset fra takvinduene: brede, svake god rays, og flekken på gulvet med skyggen av sprossene.
function shafts() {
  const [position, at, index] = [[], [], []];
  const add = (points, kind, n) => { const k = position.length / 3; points.forEach(([p, u, v]) => { position.push(...p); at.push(u, v, kind, roll(n)); }); index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  WELLS.forEach(([cx, cz, a, b], i) => {
    for (const s of [-0.6, 0, 0.6]) {
      const foot = [cx + s * a * 1.3 + 0.35, 0.02, cz + s * b * 0.5 + 0.3], top = [cx + s * a, LOFT - 0.05, cz - s * b * 0.3];
      add([[foot, -1, 0], [foot, 1, 0], [top, 1, 1], [top, -1, 1]], 0.75 + 0.2 * (s === 0), i * 3 + s);
    }
    const [w, d] = [a * 1.05, b * 1.05];
    add([[[cx + 0.35 - w, 0.012, cz + 0.3 + d], -1, 1], [[cx + 0.35 + w, 0.012, cz + 0.3 + d], 1, 1], [[cx + 0.35 + w, 0.012, cz + 0.3 - d], 1, -1], [[cx + 0.35 - w, 0.012, cz + 0.3 - d], -1, -1]], 0, i);
  });
  const m = mesh({ position: [position, 3], at: [at, 4] }, index, new THREE.ShaderMaterial({
    uniforms: { ...look.shared }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 at; varying vec4 vAt; varying vec3 vP;
      void main() {
        vec3 p = position;
        if (at.z > 0.0) p += normalize(vec3(cameraPosition.z - p.z, 0.0, p.x - cameraPosition.x) + 1e-5) * at.x * at.z;
        vAt = at; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uRich; varying vec4 vAt; varying vec3 vP;
      void main() {
        float far = distance(vP, cameraPosition), a;
        if (vAt.z > 0.0) {
          float edge = 1.0 - vAt.x * vAt.x, streak = texture2D(uNoise, vec2(vAt.x * 0.15 + vAt.w + uTime * 0.004, vAt.w * 3.0 + vAt.y * 0.04)).r;
          a = edge * edge * (0.3 + 1.0 * smoothstep(0.35, 0.7, streak)) * smoothstep(0.0, 0.12, vAt.y) * (0.35 + 0.65 * vAt.y) * smoothstep(0.8, 2.6, far) * 0.075 * exp(-far * 0.11);
        } else {
          vec2 q = abs(vAt.xy), bars = abs(fract(vAt.xy * 2.0 + 0.5) - 0.5);
          a = smoothstep(1.0, 0.84, max(q.x, q.y)) * (0.3 + 0.7 * smoothstep(0.02, 0.12, min(bars.x, bars.y))) * (0.85 + 0.3 * texture2D(uNoise, vP.xz * 2.3).r) * 0.085;
        }
        gl_FragColor = vec4(vec3(0.5, 0.74, 1.0) * a * uRich * exp(-far * 0.04), 1.0);
        #include <colorspace_fragment>
      }`,
  }), 'takvindulys');
  m.renderOrder = 13;
  return m;
}

// Portalene, porten til historien og takvinduene speilet i det blanke gulvet. Ingenting tegnes på nytt: shaderen regner ut hva strålen fra gulvet treffer.
function floors() {
  const row = GATES.filter((g) => g.y === 0);
  const rooms = [[10 + HALL.z[0] + 0.1, 30 - 0.1, ...ACROSS.hall, 0], [10.1, 29.9, 8 - 0.1, ACROSS.lounge[1], 1]];
  const [position, kind, index] = [[], [], []];
  for (const [x0, x1, z0, z1, k] of rooms) { const n = position.length / 3; for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]) { position.push(x, 0.008, z); kind.push(k); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const m = mesh({ position: [position, 3], kind: [kind, 1] }, index, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uGates: { value: row.map(({ x, rgb }) => new THREE.Vector4(...rgb, (x + 0.5) * CELL)) }, uWells: { value: WELLS.map((w) => new THREE.Vector4(...w)) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float kind; varying float vKind; varying vec3 vP; void main() { vKind = kind; ${PLAIN} }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uRich; uniform vec4 uGates[${row.length}], uWells[${WELLS.length}]; varying float vKind; varying vec3 vP;
      void main() {
        vec3 to = vP - cameraPosition; float far = length(to); to /= far;
        vec2 rough = vec2(texture2D(uNoise, vP.xz * 0.9).r, texture2D(uNoise, vP.zx * 0.9 + 0.37).r) - 0.5;
        float worn = texture2D(uNoise, vP.xz * 0.21 + 0.13).r * 0.55 + texture2D(uNoise, vP.xz * vec2(3.1, 1.7)).r * 0.45, plate = min(abs(fract(vP.x) - 0.5), abs(fract(vP.z) - 0.5));
        vec3 r = normalize(vec3(to.x + rough.x * 0.07, -to.y * (1.0 + 0.5 * rough.y), to.z)), c = vec3(0.0);
        float wall = vKind < 0.5 ? 0.35 : 15.7, t = (wall - vP.z) / r.z;
        if (t > 0.0) {
          vec2 hit = vec2(vP.x + r.x * t, r.y * t); float soft = 0.22 + 0.16 * t;
          if (vKind < 0.5) { for (int i = 0; i < ${row.length}; i++) c += uGates[i].rgb * smoothstep(1.0 + soft, 1.0 - soft, length((hit - vec2(uGates[i].w, 1.15)) / vec2(0.7, 1.05))) * 0.95; }
          else c += vec3(1.0, 0.74, 0.25) * smoothstep(0.62 + soft, 0.62 - soft, abs(hit.x - ${(10 + STORY.z).toFixed(1)})) * smoothstep(2.1 + soft, 2.1 - soft, hit.y);
        }
        c *= 0.12 + 0.95 * smoothstep(0.36, 0.66, worn);
        vec2 top = vP.xz + (to.xz + rough * 0.05) * ${LOFT.toFixed(2)} / max(-to.y, 0.02);
        for (int i = 0; i < ${WELLS.length}; i++) { vec2 q = abs(top - uWells[i].xy) - uWells[i].zw; c += vec3(0.34, 0.6, 0.9) * smoothstep(0.35, -0.5, max(q.x, q.y)) * (0.2 + 0.28 * worn); }
        float glance = 0.07 + 0.75 * pow(1.0 - abs(to.y), 3.0);
        c *= glance * (0.5 + 0.5 * smoothstep(0.004, 0.02, plate)) * smoothstep(0.3, 1.2, far) * exp(-far * 0.05);
        gl_FragColor = vec4(c * uRich, 1.0);
        #include <colorspace_fragment>
      }`,
  }), 'gulvspeil');
  m.renderOrder = 1;
  return m;
}
