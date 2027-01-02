// Landemerkene på banene i Gun Ape PvP, bare på Quest 3: ett stort på hver bane, høyt over alle vegger, så du ser hvor du er fra overalt.
// De står eller henger der ingen kan gå, skyte eller gjemme seg, og de er like for alle. Hvert er ett kall. BUNKER har sitt i duelltak.js, og COPY LAB i kopihall.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { relief } from './lavakjempe.js';
import { rollB as roll } from './smaatt.js';

const { shared } = look;
const V = (...p) => new THREE.Vector3(...p);

// En haug med flater. skin er u og v i meter, hva slags flate det er, og et tall som skiller dem fra hverandre.
export class Heap {
  constructor() { this.position = []; this.normal = []; this.skin = []; this.index = []; }
  quad(points, n, kind, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], seed = 0) {
    const k = this.position.length / 3;
    points.forEach((p, i) => { this.position.push(...p); this.normal.push(...n); this.skin.push(...uv[i], kind, seed); });
    this.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tri(points, n, kind, seed = 0) {
    const k = this.position.length / 3;
    for (const p of points) { this.position.push(...p); this.normal.push(...n); this.skin.push(0, 0, kind, seed); }
    this.index.push(k, k + 1, k + 2);
  }
  // En boks med egne akser: a, b og c er halve sidene som vektorer.
  box(m, a, b, c, kind, seed = 0, open = false) { // open er uten endene
    for (const [n, u, v] of [[a, b, c], [b, c, a], [c, a, b]].slice(open ? 1 : 0)) for (const s of [-1, 1]) {
      const [w, h] = [u.length() * 2, v.length() * 2], at = (i, j) => m.clone().addScaledVector(n, s).addScaledVector(u, i).addScaledVector(v, j).toArray();
      this.quad([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n.clone().multiplyScalar(s).normalize().toArray(), kind, [[0, 0], [w, 0], [w, h], [0, h]], seed);
    }
  }
  beam(from, to, wide, deep, kind, seed = 0, side = V(0, 1, 0)) {
    const way = to.clone().sub(from), s = side.clone().addScaledVector(way, -side.dot(way) / way.lengthSq()).normalize(), t = way.clone().normalize().cross(s);
    this.box(from.clone().add(to).multiplyScalar(0.5), way.multiplyScalar(0.5), s.multiplyScalar(deep / 2), t.multiplyScalar(wide / 2), kind, seed, true);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [key, size] of [['position', 3], ['normal', 3], ['skin', 4]]) g.setAttribute(key, new THREE.Float32BufferAttribute(this[key], size));
    g.setIndex(this.index); g.computeBoundingSphere();
    return g;
  }
  mesh(name, uniforms, head, main) {
    const mesh = new THREE.Mesh(this.geometry(), new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 skin; varying vec3 vP, vN; varying vec4 vSkin; void main() { vP = position; vN = normal; vSkin = skin; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uNoise; varying vec3 vP, vN; varying vec4 vSkin;\n${head}\nvoid main() { ${main}\n#include <colorspace_fragment>\n}`,
    }));
    mesh.name = name; mesh.userData.tall = true;
    return mesh;
  }
}

// YELLOW HALLS: taket er elleve meter oppe, med felter av det samme tapetet, og under det henger en lysekrone av lysrør så bred som hele hallen.
const CROWN = { x: 25, z: 36, rings: [[10.5, 8.2], [7, 6.9], [3.6, 5.6]] };
export function crown() {
  const h = new Heap(), [X0, X1, Z0, Z1, LOW, TOP] = [-0.4, 48.4, 15.6, 58.4, 2.5, 12];
  const wall = (a, b, n) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]); h.quad([[a[0], LOW, a[1]], [b[0], LOW, b[1]], [b[0], TOP, b[1]], [a[0], TOP, a[1]]], n, 0, [[0, LOW], [long, LOW], [long, TOP], [0, TOP]]); };
  wall([X0, Z0], [X1, Z0], [0, 0, 1]); wall([X1, Z0], [X1, Z1], [-1, 0, 0]); wall([X1, Z1], [X0, Z1], [0, 0, -1]); wall([X0, Z1], [X0, Z0], [1, 0, 0]);
  h.quad([[X0, TOP, Z0], [X1, TOP, Z0], [X1, TOP, Z1], [X0, TOP, Z1]], [0, -1, 0], 0, [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]);
  for (let x = X0 + 0.2; x <= X1; x += 6.05) { h.beam(V(x, TOP - 0.45, Z0), V(x, TOP - 0.45, Z1), 0.55, 0.9, 1); for (const z of [Z0 + 0.3, Z1 - 0.3]) h.beam(V(x, LOW, z), V(x, TOP, z), 0.7, 0.5, 1, 0, V(0, 0, 1)); }
  for (let z = Z0 + 0.2; z <= Z1; z += 6.05) { h.beam(V(X0, TOP - 0.35, z), V(X1, TOP - 0.35, z), 0.55, 0.7, 1); for (const x of [X0 + 0.3, X1 - 0.3]) h.beam(V(x, LOW, z), V(x, TOP, z), 0.7, 0.5, 1, 0, V(1, 0, 0)); }
  // Ringene: et rør av blikk med lysrør under og på siden, og stenger opp til taket.
  CROWN.rings.forEach(([r, y], k) => {
    const many = [36, 24, 14][k], at = (i, out = 0, up = 0) => { const a = (i / many) * Math.PI * 2; return V(CROWN.x + Math.cos(a) * (r + out), y + up, CROWN.z + Math.sin(a) * (r + out)); };
    for (let i = 0; i < many; i++) {
      h.beam(at(i, 0, 0.2), at(i + 1, 0, 0.2), 0.95, 0.24, 2); h.beam(at(i, 0.5, 0.1), at(i + 1, 0.5, 0.1), 0.07, 0.5, 2);  h.beam(at(i, -0.5, 0.1), at(i + 1, -0.5, 0.1), 0.07, 0.5, 2);
      const seed = i + k * 50, dead = roll(seed * 1.7) > 0.9;
      for (const out of [-0.24, 0.24]) h.beam(at(i + 0.06, out), at(i + 0.94, out), 0.15, 0.13, dead ? 2 : 3, seed);
      h.beam(at(i + 0.06, 0.56, 0.12), at(i + 0.94, 0.56, 0.12), 0.06, 0.16, dead ? 2 : 3, seed);
      if (i % (many / (k === 2 ? 7 : 12)) === 0) h.beam(at(i, 0, 0.3), V(at(i).x, TOP, at(i).z), 0.06, 0.06, 2, 0, V(1, 0, 0));
    }
  });
  h.beam(V(CROWN.x, 5.2, CROWN.z), V(CROWN.x, TOP, CROWN.z), 0.5, 0.5, 2, 0, V(1, 0, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; h.beam(V(CROWN.x, 8.5, CROWN.z), V(CROWN.x + Math.cos(a) * 10.4, 8.5, CROWN.z + Math.sin(a) * 10.4), 0.12, 0.2, 2); }
  return h.mesh('lysekrone', shared, /* glsl */`
    uniform float uGain;
    ${look.FINISH}
    float pick(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
    vec3 ring(vec3 n, float r, float y) { // lyset fra en ring: det nærmeste stedet på den teller mest
      vec2 d = vP.xz - vec2(${CROWN.x.toFixed(1)}, ${CROWN.z.toFixed(1)}); vec3 to = vec3(d * (r / max(length(d), 0.1) - 1.0), y - vP.y).xzy; float f = dot(to, to);
      return vec3(1.0, 0.86, 0.5) * (0.3 + 0.7 * max(dot(n, normalize(to)), 0.0)) * r / (5.0 + f);
    }`, /* glsl */`
    vec3 n = normalize(vN), c; if (dot(n, cameraPosition - vP) < 0.0) n = -n;
    float k = floor(vSkin.z + 0.5), big = texture2D(uNoise, vSkin.xy * 0.07).r, fine = texture2D(uNoise, vSkin.xy * 0.43).g;
    if (k > 2.5) { // lysrør, og noen få som blunker
      float odd = pick(vSkin.w + 3.0), on = odd > 0.93 ? 0.25 + 0.75 * step(0.42, texture2D(uNoise, vec2(uTime * 0.09, odd)).r) : 1.0;
      gl_FragColor = vec4(finish(mix(vec3(0.5, 0.36, 0.12), vec3(2.3, 1.95, 1.25), on)), 1.0);
      #include <colorspace_fragment>
      return;
    }
    if (k < 0.5) { // tapetet: brede striper, et blad i hvert felt og store skjolder av fukt
      vec2 q = vSkin.xy; float line = abs(fract(q.x / 1.1) - 0.5); vec2 leaf = (fract(q / vec2(1.1, 1.3) + vec2(0.0, 0.5 * mod(floor(q.x / 1.1), 2.0))) - 0.5) * vec2(1.1, 1.3);
      c = vec3(0.5, 0.37, 0.085) * (0.7 + 0.5 * big) * (0.9 + 0.2 * fine) * (1.0 - 0.28 * smoothstep(0.44, 0.47, line));
      leaf.x = abs(leaf.x); c *= 1.0 - 0.35 * smoothstep(0.02, -0.02, length(leaf - vec2(0.17, 0.02 + leaf.x * 0.6)) - 0.13);
      float damp = smoothstep(0.5, 0.64, big * 0.75 + 0.25 * fine); c = mix(c, vec3(0.16, 0.1, 0.03), 0.6 * damp); c *= 1.0 - 0.4 * smoothstep(0.03, 0.0, abs(damp - 0.3));
    } else if (k < 1.5) c = vec3(0.36, 0.25, 0.07) * (0.6 + 0.6 * fine) * (0.8 + 0.4 * big);
    else c = mix(vec3(0.3, 0.27, 0.2), vec3(0.25, 0.1, 0.03), smoothstep(0.5, 0.66, texture2D(uNoise, (vP.xz + vP.y) * 0.4).r)) * (0.6 + 0.6 * fine);
    vec3 light = ring(n, 10.5, 8.0) + ring(n, 7.0, 6.7) * 0.8 + ring(n, 3.6, 5.4) * 0.7 + vec3(0.05, 0.04, 0.02);
    gl_FragColor = vec4(finish(c * light * 2.6 * uGain, vP, light), 1.0);`);
}

// SPACESHIP: over de store rommene er taket et hvelv av glass, og planeten med ringene fyller halve himmelen.
const ROOF = { x0: 24, x1: 57, z: 21, half: 22, low: 2.75, rise: 11 };
export const underGlass = (x, y) => x >= 12 && x <= 28 && y >= 0;
export function glassRoof() {
  const h = new Heap(), R = ROOF, on = (t, in_ = 0) => [R.z - (R.half - in_) * Math.cos(t), R.low + (R.rise - in_) * Math.sin(t)], many = 32;
  for (let i = 0; i < many; i++) {
    const [[a, b], [c, d]] = [on((i / many) * Math.PI), on(((i + 1) / many) * Math.PI)], n = [0, -Math.sin(((i + 0.5) / many) * Math.PI), Math.cos(((i + 0.5) / many) * Math.PI)];
    h.quad([[R.x0, b, a], [R.x1, b, a], [R.x1, d, c], [R.x0, d, c]], n, 0);
  }
  for (const [x, s] of [[R.x0, 1], [R.x1, -1]]) for (let i = 0; i < many; i++) { const [[a, b], [c, d]] = [on((i / many) * Math.PI), on(((i + 1) / many) * Math.PI)]; h.quad([[x, R.low - 0.3, a], [x, R.low - 0.3, c], [x, d, c], [x, b, a]], [s, 0, 0], 1, [[a, R.low], [c, R.low], [c, d], [a, b]]); }
  // Spantene: tykke bjelker tvers over, smale på langs, og en ring rundt hver gavl.
  for (let x = R.x0 + 0.3; x <= R.x1; x += 5.4) for (let i = 0; i < 24; i++) {
    const [a, b] = [on((i / 24) * Math.PI, 0.35), on(((i + 1) / 24) * Math.PI, 0.35)], [c, d] = [on((i / 24) * Math.PI, 0.72), on(((i + 1) / 24) * Math.PI, 0.72)];
    h.beam(V(x, a[1], a[0]), V(x, b[1], b[0]), 0.6, 0.5, 1, 0, V(1, 0, 0).cross(V(0, b[1] - a[1], b[0] - a[0])).normalize());
    h.beam(V(x, c[1], c[0]), V(x, d[1], d[0]), 0.1, 0.05, 2, x, V(1, 0, 0).cross(V(0, b[1] - a[1], b[0] - a[0])).normalize());
  }
  for (const i of [3, 7, 12, 17, 21]) { const [z, y] = on((i / 24) * Math.PI, 0.25); h.beam(V(R.x0, y, z), V(R.x1, y, z), 0.24, 0.3, 1); }
  return h.mesh('glasstak', shared, /* glsl */`
    uniform float uGain; uniform vec4 uLevels;
    ${look.FINISH}
    float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float ball(vec3 d, vec3 at, float r) { float b = dot(d, at), h = b * b - dot(at, at) + r * r; return h < 0.0 ? -1.0 : b - sqrt(h); }
    const vec3 WORLD = vec3(10.0, 165.0, -150.0), TILT = normalize(vec3(0.5, 0.62, 0.6)), SUN = normalize(vec3(-0.75, 0.35, 0.42));
    vec3 space(vec3 d) {
      float gas = texture2D(uNoise, d.xz * 0.55 + 0.2).r, gas2 = texture2D(uNoise, d.xz * 1.3 + 0.6).g;
      vec3 c = vec3(0.006, 0.01, 0.022) + vec3(0.02, 0.05, 0.12) * smoothstep(0.42, 0.75, gas) * gas2 * 1.8 + vec3(0.0, 0.05, 0.07) * smoothstep(0.5, 0.75, gas2) * gas;
      for (float i = 0.0; i < 2.0; i++) { vec3 q = d * (70.0 + 60.0 * i), cell = floor(q); float pick = hash3(cell + i * 17.0); c += step(0.972, pick) * smoothstep(0.34, 0.05, length(fract(q) - 0.5)) * mix(vec3(0.8, 0.9, 1.2), vec3(1.2, 0.95, 0.7), fract(pick * 517.0)) * (0.35 + 0.9 * fract(pick * 91.0)); }
      float t = ball(d, WORLD, 92.0);
      if (t > 0.0) {
        vec3 n = (d * t - WORLD) / 92.0, side = normalize(cross(TILT, vec3(0.0, 0.0, 1.0))), ahead = cross(side, TILT); float up = dot(n, TILT);
        vec2 on = vec2(atan(dot(n, side), -dot(n, ahead)) * 0.32 + uTime * 0.0006, up);
        float swirl = texture2D(uNoise, on * vec2(0.9, 1.6)).r - 0.5, fine = texture2D(uNoise, on * vec2(2.2, 7.0) + swirl * 0.3).g;
        float band = texture2D(uNoise, vec2(0.37 + swirl * 0.05, up * 1.15 + swirl * 0.16)).r * 0.7 + fine * 0.3;
        vec3 land = mix(vec3(0.06, 0.2, 0.36), vec3(0.55, 0.86, 0.95), smoothstep(0.34, 0.6, band)); land = mix(land, vec3(0.05, 0.1, 0.26), smoothstep(0.56, 0.68, fine) * 0.7);
        float day = smoothstep(-0.15, 0.8, dot(n, SUN)), rim = pow(1.0 - max(dot(n, -d), 0.0), 3.0), h = -up / dot(SUN, TILT); vec3 cast_ = n + SUN * h; float far = length(cast_);
        c = land * (day * 1.15 * (h > 0.0 ? 1.0 - 0.6 * smoothstep(1.2, 1.26, far) * smoothstep(1.78, 1.7, far) : 1.0) + 0.012) + vec3(0.25, 0.7, 1.0) * rim * (0.1 + day);
      } else c += vec3(0.06, 0.26, 0.42) * exp(-(length(cross(d, WORLD)) - 92.0) * 0.06) * 0.35;
      float r = dot(WORLD, TILT) / dot(d, TILT);
      if (r > 0.0 && (t < 0.0 || r < t)) {
        float far = length(d * r - WORLD) / 92.0, lines = texture2D(uNoise, vec2(far * 1.7, 0.31)).r * 0.6 + texture2D(uNoise, vec2(far * 6.0, 0.77)).g * 0.4;
        float a = smoothstep(1.2, 1.24, far) * smoothstep(1.8, 1.72, far) * smoothstep(0.3, 0.55, lines) * (1.0 - 0.9 * smoothstep(0.02, 0.0, abs(far - 1.52)));
        float dark = ball(SUN, WORLD - d * r, 92.0) > 0.0 ? 0.08 : 1.0; c = mix(c, vec3(0.95, 0.82, 0.62) * (0.35 + 0.75 * lines) * dark, a * 0.9);
      }
      return c;
    }`, /* glsl */`
    vec3 to = normalize(vP - cameraPosition), n = normalize(vN); if (dot(n, to) > 0.0) n = -n;
    if (vSkin.z < 0.5) { // glasset, med smale gjenskinn og litt støv
      float dust = texture2D(uNoise, vec2(vP.x, vP.z + vP.y) * 0.13).r, slant = fract((vP.x + vP.z * 0.7) * 0.037);
      vec3 c = space(to) * (1.0 - 0.15 * dust) + vec3(0.1, 0.16, 0.2) * 0.14 * smoothstep(0.02, 0.0, abs(slant - 0.5) - 0.06) * dust;
      gl_FragColor = vec4(finish(c * min(uGain, 1.2)), 1.0);
      #include <colorspace_fragment>
      return;
    }
    if (vSkin.z > 1.5) { gl_FragColor = vec4(finish(vec3(0.16, 0.62, 0.8) * (0.55 + 0.45 * uLevels.x)), 1.0);
      #include <colorspace_fragment>
      return; }
    float a = texture2D(uNoise, vSkin.xy * 0.13).r, b = texture2D(uNoise, vSkin.xy * 0.6).g; vec2 q = abs(fract(vSkin.xy / vec2(1.9, 1.4)) - 0.5); float line = max(q.x, q.y);
    vec3 c = vec3(0.13, 0.15, 0.17) * (0.6 + 0.8 * b) * mix(1.0, 0.6, smoothstep(0.5, 0.7, a)) * mix(1.0, 0.35, smoothstep(0.475, 0.49, line));
    vec3 light = vec3(0.55, 0.85, 1.0) * (0.1 + 0.75 * max(dot(n, normalize(vec3(0.3, 0.64, -0.64))), 0.0)) + vec3(0.9, 0.85, 0.75) * 0.3 * exp(-max(vP.y - 2.6, 0.0) * 0.35) * (0.7 - 0.3 * n.y);
    light += vec3(0.16, 0.5, 0.65) * 0.35 * pow(1.0 - max(dot(n, -to), 0.0), 3.0);
    gl_FragColor = vec4(finish(c * light * 1.5 * uGain, vP, light), 1.0);`);
}

// RUINED CITY: en skyskraper som har veltet over gata og blitt liggende mot den neste. Den går tvers over himmelen fra alle steder på banen.
export function fallen() {
  const h = new Heap(), FLOOR = 3.4, BAY = 2.2;
  // from og to er midt i foten og toppen, og ragged er hvor langt ned den er revet opp i toppen.
  const tower = (from, to, bays, ragged, seed) => {
    const way = to.clone().sub(from), long = way.length(), up = way.normalize(), side = V(0, 0, 1).addScaledVector(up, -up.z).normalize(), across = up.clone().cross(side), half = (bays * BAY) / 2, floors = Math.round(long / FLOOR);
    for (let f = 0; f <= floors; f++) {
      const m = from.clone().addScaledVector(up, f * FLOOR), torn = Math.max(0, 1 - (floors - f) / ragged), wide = half * (1 - 0.5 * torn * roll(f * 3 + seed)), deep = half * (1 - 0.45 * torn * roll(f * 7 + seed));
      m.addScaledVector(side, (roll(f + seed) - 0.5) * (half - wide)).addScaledVector(across, (roll(f * 2 + seed) - 0.5) * (half - deep));
      h.box(m, up.clone().multiplyScalar(0.24), side.clone().multiplyScalar(wide + 0.12), across.clone().multiplyScalar(deep + 0.12), 1, f + seed);
      if (f === floors) break;
      if (torn < 0.55) h.box(m.clone().addScaledVector(up, FLOOR / 2), up.clone().multiplyScalar(FLOOR / 2), side.clone().multiplyScalar(half * 0.45), across.clone().multiplyScalar(half * 0.45), 3, f);
      for (const [n, along] of [[side, across], [across, side]]) for (const s of [-1, 1]) for (let b = 0; b < bays; b++) {
        const id = seed + f * 41 + b * 7 + s * 3 + (n === side ? 0 : 900), gone = roll(id) < 0.07 + 1.1 * torn + 0.75 * Math.max(0, Math.sin(f * 0.55 + seed + b * 0.35 + (n === side ? 0 : 1.6) + s) - 0.72) * 3;
        const at = from.clone().addScaledVector(up, (f + 0.5) * FLOOR).addScaledVector(n, s * half).addScaledVector(along, (b + 0.5 - bays / 2) * BAY);
        if (b) h.box(at.clone().addScaledVector(along, -BAY / 2), up.clone().multiplyScalar(FLOOR / 2), n.clone().multiplyScalar(0.3), along.clone().multiplyScalar(0.16), 1, id); // stolpen mellom vinduene
        if (gone) continue;
        const [u, v] = [along.clone().multiplyScalar(BAY / 2), up.clone().multiplyScalar(FLOOR / 2)], p = (i, j) => at.clone().addScaledVector(u, i).addScaledVector(v, j).toArray();
        h.quad([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n.clone().multiplyScalar(s).toArray(), 0, [[-1, -1], [1, -1], [1, 1], [-1, 1]], id);
      }
    }
    for (let i = 0; i < 22; i++) { // armeringsjern i bruddet
      const a = from.clone().addScaledVector(up, (floors - ragged * 0.6 * roll(i * 3 + seed)) * FLOOR).addScaledVector(side, (roll(i + seed) - 0.5) * half * 1.7).addScaledVector(across, (roll(i * 5 + seed) - 0.5) * half * 1.7);
      h.beam(a, a.clone().addScaledVector(up, 2 + 4 * roll(i * 9)).add(V(roll(i) - 0.5, roll(i * 2) - 0.7, roll(i * 4) - 0.5).multiplyScalar(2.4)), 0.09, 0.09, 2, i, side);
    }
  };
  tower(V(-34, -6, 84), V(66, 47, 84), 6, 5, 0);
  tower(V(74, -3, 84), V(74, 50, 84), 7, 6, 500);
  return h.mesh('veltet tårn', { ...air, uNoise: shared.uNoise }, /* glsl */`
    ${DUSTY}
    float pick(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }`, /* glsl */`
    vec3 n = normalize(vN), c; if (dot(n, cameraPosition - vP) < 0.0) n = -n;
    float k = floor(vSkin.z + 0.5); vec2 w = abs(n.y) > 0.6 ? vP.xz : vec2(vP.x + vP.z, vP.y); float big = texture2D(uNoise, w * 0.05).r, fine = texture2D(uNoise, w * 0.33).g;
    c = mix(vec3(0.36, 0.31, 0.25), vec3(0.2, 0.17, 0.145), smoothstep(0.4, 0.65, big)) * (0.65 + 0.7 * fine);
    if (k < 0.5) { // brystning, karm og et svart vindu, noen med rester av glass
      vec2 q = vSkin.xy; float frame = max(abs(q.x) * 1.1 - 0.84, abs(q.y - 0.14) - 0.56), hole = smoothstep(0.02, -0.02, frame), r = pick(floor(vSkin.w + 0.5));
      float shard = step(0.55, r) * smoothstep(0.0, 0.03, texture2D(uNoise, q * 0.16 + r * 7.0).r - 0.5 + 0.35 * abs(q.x) - 0.1);
      vec3 inside = mix(vec3(0.012, 0.011, 0.012), vec3(0.16, 0.19, 0.22) * (0.6 + 0.5 * q.y), shard);
      c *= 1.0 - 0.5 * smoothstep(0.07, 0.0, abs(frame)); c *= 1.0 - 0.35 * smoothstep(-0.4, -0.95, q.y) * big;
      c = mix(c, inside, hole);
    } else if (k > 2.5) c *= 0.12; else if (k > 1.5) c = vec3(0.17, 0.07, 0.03);
    c *= lightOn(n) * 1.25;
    gl_FragColor = vec4(tone(mix(throughAir(c, vP), c, 0.3)), 1.0);`);
}

// JUNGLE: fossen i enden av stien renner ut av munnen på et apehode i stein. Formen er den samme som ansiktet på lavabanen. Steinen er den i jungelen.
export const SPOUT = 7.4; // så høyt oppe er leppa
export function stoneHead(x0, z0) {
  const [n, S] = [72, 0.6], p = [], index = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const [x, y] = [(i / n - 0.5) * 42, (j / n) * 40]; p.push(x0 + x * S * 1.08, y * S + 1.6, z0 + relief(x, y) * S * 0.72);
    if (i < n && j < n) { const q = j * (n + 1) + i; index.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); }
  }
  // u er hvor mørkt det er i gropene, og v er øynene, som er lagt inn i gull.
  const uv = [], deep = (i, j) => relief((Math.min(n, Math.max(0, i)) / n - 0.5) * 42, (Math.min(n, Math.max(0, j)) / n) * 40);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const [x, y] = [(i / n - 0.5) * 42, (j / n) * 40], round = [2, 4].reduce((sum, d) => sum + deep(i - d, j) + deep(i + d, j) + deep(i, j - d) + deep(i, j + d), 0) / 8;
    uv.push(Math.min(1.5, Math.max(0.06, 0.8 + (deep(i, j) - round) * 0.55)), Math.hypot((Math.abs(x) - 6.5) / 2.6, (y - 24.9) / 1.35));
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
