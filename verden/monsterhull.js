// Hullet over hallen i Be the monster, bare på Quest 3: noe har revet seg ned gjennom fire etasjer, og nå ser det på deg.
// Tårnet av møbler midt på gulvet fortsetter opp gjennom hullet. Øverst fyller ett øye hele åpningen. Det følger deg, blunker, og blir rødt når jakten er i gang.
// Alt henger over taket, så ingen kan gå, gjemme seg eller bli sett på grunn av det. Skallet er ett kall og møblene ett.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import * as look from './flater.js';
import { CELL, HEIGHT, cellIndex } from './bane.js';
import { Heap } from './banemerker.js';
import { rollB as roll } from './smaatt.js';

const V = (...p) => new THREE.Vector3(...p);
const [LOW, STOREY, FLOORS] = [HEIGHT + 0.1, 2.9, 4], TOP = LOW + STOREY * FLOORS;
export const mood = { uHunt: { value: 0 } }; // 0 når dere velger, 1 når jakten er i gang

let ready = null;
// Møblene er de samme som i rommene, i den enkle utgaven. Svarer med null hvis de ikke kom, og da er alt som før.
export function gather() {
  ready ??= Promise.all([
    new GLTFLoader().loadAsync(new URL('./modeller/stueting.glb', import.meta.url).href).then((gltf) => {
      const out = {}; gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => { if (o.isMesh) out[o.name] = o.geometry; });
      return out;
    }),
    new THREE.TextureLoader().loadAsync(new URL('./bilder/stueting.webp', import.meta.url).href).then((map) => Object.assign(map, { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 })),
  ]).then(([forms, map]) => ({ forms, map })).catch((error) => { ready = null; console.error(error); return null; });
  return ready;
}

export const hallOf = (bane) => { const { left, right, top, bottom } = bane.hall; return new Set(bane.inside.filter((c) => c.x >= left && c.x <= right && c.y >= top && c.y <= bottom).map((c) => cellIndex(c.x, c.y))); };

const LIGHT = /* glsl */`
  uniform float uHunt; uniform vec3 uMid;
  float pick(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
  vec3 iris() { return mix(vec3(1.0, 0.62, 0.13), vec3(1.0, 0.13, 0.03), uHunt); }
  float lidOpen() { float t = fract(uTime * 0.087); return 1.0 - smoothstep(0.0, 0.012, t) * smoothstep(0.04, 0.02, t); }
  // Lyset fra øyet øverst, og det kalde fra rommene langt nede.
  vec3 lit(vec3 p, vec3 n) {
    vec3 to = vec3(uMid.x, ${(TOP - 0.6).toFixed(1)}, uMid.z) - p; float far = dot(to, to);
    return iris() * (0.15 + 0.85 * max(dot(n, to / sqrt(far)), 0.0)) * 26.0 / (9.0 + far) * (0.25 + 0.75 * lidOpen())
      + vec3(0.13, 0.17, 0.15) * (0.75 - 0.35 * n.y) * exp(-max(p.y - ${LOW.toFixed(1)}, 0.0) * 0.28) + vec3(0.016, 0.02, 0.026);
  }
  vec3 lay(vec3 c, vec3 p, vec3 light) { return mix(finish(c), finish(c, p, light), 0.16); }`;

export function nest(bane, { forms, map }) {
  const { left, right, top, bottom } = bane.hall, [x0, x1, z0, z1] = [left * CELL, (right + 1) * CELL, top * CELL, (bottom + 1) * CELL];
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2], [tx, tz] = [bane.hall.x * CELL, bane.hall.y * CELL]; // midten av hullet, og tårnet
  const uniforms = { ...look.shared, ...mood, uMid: { value: V(cx, LOW, cz) } };
  const h = new Heap();
  const sides = [[V(x0, 0, z0), V(1, 0, 0), V(0, 0, 1), x1 - x0], [V(x1, 0, z0), V(0, 0, 1), V(-1, 0, 0), z1 - z0], [V(x1, 0, z1), V(-1, 0, 0), V(0, 0, -1), x1 - x0], [V(x0, 0, z1), V(0, 0, -1), V(1, 0, 0), z1 - z0]];
  sides.forEach(([from, along, inn, long], s) => {
    const at = (u, y, out) => from.clone().addScaledVector(along, u).addScaledVector(inn, out).setY(y).toArray(), n = inn.toArray();
    for (let f = 0; f < FLOORS; f++) {
      const y = LOW + f * STOREY, seed = f * 7 + s, many = 16, step = long / many;
      h.quad([at(0, y, 0.02), at(long, y, 0.02), at(long, y + STOREY, 0.02), at(0, y + STOREY, 0.02)], n, 0, [[0, 0], [long, 0], [long, STOREY], [0, STOREY]], f * 10 + s);
      if (!f) continue; // det nederste gulvet er taket i hallen
      // Gulvet er revet av: en ujevn kant, bjelker som stikker ut, og tepper som henger.
      const deep = (i) => 0.3 + 0.85 * roll(seed * 3.1 + Math.floor(i / 3)) + 0.3 * roll(seed * 5.7 + i);
      for (let i = 0; i < many; i++) {
        const [a, b] = [i * step, (i + 1) * step], [da, db] = [deep(i), deep(i + 1)], thick = 0.24;
        h.quad([at(a, y, 0), at(b, y, 0), at(b, y, db), at(a, y, da)], [0, 1, 0], 1, [[a, 0], [b, 0], [b, db], [a, da]], f);
        h.quad([at(a, y - thick, 0), at(b, y - thick, 0), at(b, y - thick, db), at(a, y - thick, da)], [0, -1, 0], 2, [[a, 0], [b, 0], [b, db], [a, da]], seed);
        h.quad([at(a, y - thick, da), at(b, y - thick, db), at(b, y, db), at(a, y, da)], n, 3, [[a, 0], [b, 0], [b, thick], [a, thick]], seed);
        if (i % 2 && i < many - 1) { const d = da + 0.25 + 0.9 * roll(seed + i * 2.3); h.beam(V(...at(a, y - thick - 0.1, 0)), V(...at(a + 0.2 * (roll(i + seed) - 0.5), y - thick - 0.1 - 0.25 * roll(seed + i), d)), 0.13, 0.2, 4, i + seed); }
        if (roll(seed * 2.9 + i * 1.7) > 0.7) { const fall = 0.6 + 1.5 * roll(i + seed * 2); h.quad([at(a + 0.05, y - fall, da + 0.1), at(b - 0.05, y - fall * 0.8, db + 0.1), at(b, y + 0.02, db + 0.03), at(a, y + 0.02, da + 0.03)], n, 1, [[a, fall], [b, fall], [b, 0], [a, 0]], f); }
      }
    }
  });
  // Øyet ligger i huden som fyller toppen. Det regnes ut i shaderen som en kule bak åpningen.
  h.quad([[x0, TOP, z0], [x1, TOP, z0], [x1, TOP, z1], [x0, TOP, z1]], [0, -1, 0], 5, [[x0 - cx, z0 - cz], [x1 - cx, z0 - cz], [x1 - cx, z1 - cz], [x0 - cx, z1 - cz]]);

  const shell = h.mesh('monsterhull', uniforms, `${look.FINISH}\n${LIGHT}`, /* glsl */`
    vec3 n = normalize(vN), c; float k = floor(vSkin.z + 0.5), seed = floor(vSkin.w + 0.5); if (k > 0.5 && k < 4.5 && dot(n, cameraPosition - vP) < 0.0) n = -n;
    vec4 big = texture2D(uNoise, vSkin.xy * 0.09 + seed * 0.13), fine = texture2D(uNoise, vSkin.xy * 0.5); vec3 glow = vec3(0.0);
    if (k > 4.5) {
      vec2 q = vSkin.xy; float open = lidOpen(), wave = 0.25 * (texture2D(uNoise, q * 0.05).r - 0.5);
      float arch = 1.0 - q.x * q.x / 21.0, upper = (3.3 * open + 0.02) * arch + wave, lower = -(2.5 * open + 0.02) * arch + wave, inside = min(upper - q.y, q.y - lower);
      vec3 way = normalize(vP - cameraPosition), mid = vec3(uMid.x, ${(TOP + 6.3).toFixed(1)}, uMid.z), o = vP - mid; float R = 7.0, b = dot(o, way), d = b * b - dot(o, o) + R * R;
      // Huden: folder rundt åpningen, blanke kanter og mørkt i dypet av foldene.
      float off = -inside, fold = texture2D(uNoise, q * vec2(0.06, 0.1)).g, ring = sin(off * 5.5 + fold * 9.0), scale = texture2D(uNoise, q * 0.33).r;
      c = mix(vec3(0.1, 0.055, 0.075), vec3(0.2, 0.1, 0.09), scale) * (0.45 + 0.4 * ring + 0.35 * fold) * smoothstep(5.2, 1.0, off);
      c += iris() * 0.34 * exp(-off * 2.2) * (0.5 + 0.5 * ring); c *= 1.0 + 1.2 * smoothstep(0.25, 0.0, abs(off - 0.16));
      vec3 eye = vec3(0.0);
      if (d > 0.0 && inside > -0.02) {
        vec3 s = (vP + way * (-b - sqrt(d)) - mid) / R;
        vec3 gaze = normalize(vec3((cameraPosition.xz - uMid.xz) * 0.3, -8.0).xzy + vec3(0.5 * sin(uTime * 0.37), 0.0, 0.4 * sin(uTime * 0.53 + 1.0)));
        float turn = acos(clamp(dot(s, gaze), -1.0, 1.0)); vec3 e1 = normalize(cross(gaze, vec3(0.0, 0.0, 1.0))), e2 = cross(gaze, e1); vec2 f = vec2(dot(s, e1), dot(s, e2)); float a = atan(f.y, f.x);
        float fibre = texture2D(uNoise, vec2(a * 1.9, turn * 0.8)).r, fibre2 = texture2D(uNoise, vec2(a * 4.5, turn * 0.9 + 0.3)).g, edge = 0.35;
        float slit = abs(f.x) / (mix(0.036, 0.07, uHunt) + 0.01 * sin(uTime * 0.9)) + pow(abs(f.y) / 0.25, 2.0);
        vec3 white = vec3(0.5, 0.42, 0.3) * (0.5 + 0.4 * big.r); float vein = smoothstep(0.04, 0.0, abs(texture2D(uNoise, s.xz * 0.5).r - 0.5)) * smoothstep(edge, 0.62, turn);
        white = mix(white, vec3(0.5, 0.03, 0.02), 0.7 * vein) * (1.0 - 0.5 * smoothstep(edge + 0.09, edge, turn));
        vec3 ir = iris() * (0.35 + 1.5 * fibre * fibre + 0.6 * fibre2) * (0.5 + 0.9 * smoothstep(edge, 0.12, turn)) * smoothstep(edge, edge - 0.045, turn); ir += iris().brg * 0.0 + vec3(1.0, 0.8, 0.3) * 0.5 * smoothstep(1.9, 1.0, slit) * smoothstep(0.3, 0.7, fibre);
        eye = mix(white, ir, smoothstep(edge, edge - 0.03, turn)) * smoothstep(0.82, 1.12, slit);
        vec2 g = s.xz - vec2(-0.14, -0.12); eye += vec3(0.9, 0.95, 1.0) * (smoothstep(0.052, 0.036, length(g * vec2(1.0, 1.5))) + 0.4 * smoothstep(0.024, 0.014, length(s.xz - vec2(0.11, 0.14)))); // gjenskinnet
        eye *= 0.25 + 0.75 * smoothstep(0.0, 1.1, inside); // skyggen fra lokkene
      }
      c = mix(c, eye, smoothstep(0.0, 0.05, inside));
      gl_FragColor = vec4(lay(c * 1.25, vP, vec3(1.0)), 1.0);
      #include <colorspace_fragment>
      return;
    }
    if (k < 0.5) { // rommene i hver etasje har sitt eget tapet, og noen dører står åpne
      float floor_ = floor(seed / 10.0), door = 9.0; vec2 q = vSkin.xy;
      vec3 paper = floor_ < 0.5 ? vec3(0.34, 0.27, 0.07) : floor_ < 1.5 ? vec3(0.1, 0.24, 0.17) : floor_ < 2.5 ? vec3(0.34, 0.11, 0.08) : vec3(0.15, 0.15, 0.27);
      vec2 cell = vec2(fract(q.x / 0.62) - 0.5, fract(q.y / 0.7 + 0.5 * mod(floor(q.x / 0.62), 2.0)) - 0.5); float leaf = length(vec2(abs(cell.x) - 0.12, cell.y * 0.9 + abs(cell.x) * 0.8)) - 0.2;
      c = paper * (0.55 + 0.8 * big.r) * (1.0 - 0.38 * smoothstep(0.03, -0.03, leaf)) * (1.0 - 0.3 * smoothstep(0.46, 0.49, abs(cell.x)));
      float torn = smoothstep(0.56, 0.6, texture2D(uNoise, q * vec2(0.12, 0.07) + seed * 0.31).r + 0.08 * fine.g); c = mix(c, vec3(0.3, 0.27, 0.22) * (0.5 + 0.6 * fine.r), torn); c *= 1.0 - 0.5 * smoothstep(0.05, 0.0, abs(torn - 0.5));
      if (q.y < 0.95) { c = vec3(0.16, 0.085, 0.04) * (0.6 + 0.7 * texture2D(uNoise, q * vec2(1.3, 0.12)).r) * (1.0 - 0.5 * smoothstep(0.45, 0.48, abs(fract(q.x / 0.5) - 0.5))); c *= 1.0 + 0.7 * smoothstep(0.06, 0.0, abs(q.y - 0.92)); }
      for (int i = 0; i < 3; i++) { float id = seed * 3.0 + float(i), x = 1.9 + 3.1 * float(i) + 0.7 * pick(id); vec2 d = vec2(abs(q.x - x), q.y); float r = pick(id + 5.0);
        vec3 shine = r > 0.72 ? vec3(1.0, 0.5, 0.16) : r > 0.5 ? vec3(0.2, 0.75, 0.6) : vec3(0.0); glow += shine * 0.34 * exp(-dot(d - vec2(0.0, 1.0), d - vec2(0.0, 1.0)) * 0.8);
        if (d.x < 0.62 && d.y < 2.2) c = vec3(0.2, 0.11, 0.05) * (0.7 + 0.5 * fine.r);
        if (d.x < 0.5 && d.y < 2.08) { gl_FragColor = vec4(lay(shine * (0.1 + 0.34 * smoothstep(1.9, 0.0, d.y + 1.2 * d.x)) * (0.6 + 0.6 * big.g), vP, vec3(1.0)), 1.0);
          #include <colorspace_fragment>
          return; } }
      c *= smoothstep(-0.1, 0.5, q.y) * mix(0.45, 1.0, smoothstep(${STOREY.toFixed(1)}, ${(STOREY - 0.9).toFixed(1)}, q.y));
    } else if (k < 1.5) { vec3 rug = seed < 1.5 ? vec3(0.3, 0.24, 0.09) : seed < 2.5 ? vec3(0.28, 0.08, 0.07) : vec3(0.1, 0.15, 0.26); c = rug * (0.5 + 0.6 * fine.r) * (0.7 + 0.6 * big.r) * (1.0 - 0.4 * smoothstep(0.1, 0.0, abs(fract(vSkin.y * 1.4) - 0.5) - 0.06)); }
    else if (k < 2.5) { vec2 q = vSkin.xy * vec2(0.5, 4.0); c = vec3(0.25, 0.13, 0.06) * (0.35 + 0.6 * pick(floor(q.y))) * (0.7 + 0.5 * texture2D(uNoise, vSkin.xy * vec2(0.1, 0.9)).r) * (1.0 - 0.6 * smoothstep(0.42, 0.48, abs(fract(q.y) - 0.5))); }
    else if (k < 3.5) c = mix(vec3(0.34, 0.3, 0.24), vec3(0.2, 0.12, 0.06), step(0.5, fract(vSkin.y * 8.0))) * (0.4 + 0.9 * texture2D(uNoise, vSkin.xy * vec2(1.7, 0.6)).r);
    else c = vec3(0.27, 0.17, 0.085) * (0.5 + 0.7 * texture2D(uNoise, (vP.xz + vP.y) * 0.8).r);
    vec3 light = lit(vP, n) + glow;
    gl_FragColor = vec4(lay(c * light * 1.9, vP, light), 1.0);`);

  // Møblene: tårnet skrur seg opp mot øyet, og noen står igjen på kantene i etasjene.
  const [position, normal, uv, local, index] = [[], [], [], [], []];
  const put = (name, at, turn, size, tilt = [0, 0], near = false) => {
    const g = forms[`${near ? 'nær' : 'fjern'}-${name}`] ?? forms[`fjern-${name}`]; if (!g) return;
    g.boundingBox ?? g.computeBoundingBox(); const box = g.boundingBox, mid = (box.max.y + box.min.y) / 2;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], turn, tilt[1], 'YXZ')), p = V(), first = position.length / 3, kind = name === 'tv' ? 1 : name === 'lampe' ? 2 : 0;
    for (let i = 0; i < g.attributes.position.count; i++) {
      p.fromBufferAttribute(g.attributes.position, i); local.push(p.x / (box.max.x || 1), (p.y - box.min.y) / (box.max.y - box.min.y), kind, size * (p.z - box.min.z) / (box.max.z - box.min.z));
      position.push(...p.setY(p.y - mid).multiplyScalar(size).applyQuaternion(q).add(at)); normal.push(...p.fromBufferAttribute(g.attributes.normal, i).applyQuaternion(q)); uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
    }
    for (let i = 0; i < g.index.count; i++) index.push(g.index.getX(i) + first);
  };
  const PILE = ['sofa', 'kommode', 'lenestol', 'skap', 'tv', 'bord', 'koffert', 'gyngestol', 'kommode', 'lampe', 'krakk', 'dagseng', 'nattbord', 'tv', 'sofa', 'hylle'], N = 46;
  for (let k = 0; k < N; k++) {
    const t = k / N, a = k * 1.25, y = 2.35 + t * (TOP - 6.8), r = (0.3 + 0.75 * Math.sin(t * Math.PI) + 0.35 * roll(k * 1.9)) * 1.05, lean = t * t; // øverst lener tårnet seg mot øyet
    put(PILE[k % PILE.length], V(tx + (cx - tx) * lean + Math.cos(a) * r, y, tz + (cz - tz) * lean + Math.sin(a) * r), Math.PI / 2 - a + 0.7 * (roll(k) - 0.5), 0.82 + 0.3 * roll(k * 3.3), [0.7 * (roll(k * 2.1) - 0.5), 0.9 * (roll(k * 4.7) - 0.5)], t < 0.12);
  }
  for (let f = 1; f < FLOORS; f++) sides.forEach(([from, along, inn, long], s) => { for (let i = 0; i < 2; i++) {
    const id = f * 11 + s * 3 + i, name = ['lenestol', 'skap', 'tv', 'kommode', 'lampe', 'sofa', 'nattbord'][Math.floor(roll(id * 1.3) * 7)], box = forms[`fjern-${name}`]?.boundingBox ?? forms[`fjern-${name}`]?.computeBoundingBox() ?? forms[`fjern-${name}`]?.boundingBox;
    const at = from.clone().addScaledVector(along, long * (0.25 + 0.5 * i + 0.16 * (roll(id) - 0.5))).addScaledVector(inn, 0.55).setY(LOW + f * STOREY + ((box?.max.y ?? 1) - (box?.min.y ?? 0)) / 2);
    put(name, at, Math.atan2(inn.x, inn.z) + 0.5 * (roll(id * 2) - 0.5), 1);
  } });
  const g = new THREE.BufferGeometry();
  for (const [key, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['local', local, 4]]) g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index); g.computeBoundingSphere();
  const pile = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uThings: { value: map } },
    vertexShader: 'attribute vec4 local; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vLocal; void main() { vP = position; vN = normal; vUv = uv; vLocal = local; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uThings; varying vec3 vP, vN; varying vec2 vUv; varying vec4 vLocal;
      ${look.FINISH}
      ${LIGHT}
      void main() {
        vec3 n = normalize(vN), c = texture2D(uThings, vUv).rgb, light = lit(vP, n); float out_ = length(vP.xz - vec2(${tx.toFixed(1)}, ${tz.toFixed(1)}));
        c *= light * 2.6 * mix(0.35, 1.0, smoothstep(0.15, 1.2, out_)) * (0.6 + 0.4 * smoothstep(0.0, 0.4, vLocal.y)); // mørkt inne i haugen
        if (vLocal.z > 1.5) c += vec3(1.0, 0.5, 0.17) * 0.9 * smoothstep(0.5, 0.75, vLocal.y);
        else if (vLocal.z > 0.5) { vec2 q = vLocal.xy * vec2(1.0, 2.0) - vec2(0.0, 1.05); float glass = smoothstep(0.74, 0.66, max(abs(q.x + 0.12), abs(q.y))) * smoothstep(0.75, 0.9, vLocal.w); c += glass * vec3(0.25, 0.65, 0.75) * (0.35 + 1.3 * texture2D(uNoise, q * 1.7 + fract(uTime * vec2(7.3, 5.1))).g) * (0.8 + 0.2 * sin(vP.y * 180.0)); }
        gl_FragColor = vec4(lay(c, vP, light), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  pile.name = 'møbeltårn'; pile.userData.tall = true;
  for (const m of [shell, pile]) m.userData.hall = (head) => { if (Math.max(Math.abs(head.x - cx), Math.abs(head.z - cz)) < 19) m.layers.enable(0); else m.layers.disable(0); };
  return [shell, pile];
}
