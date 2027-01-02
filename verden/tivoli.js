// Kveldstivoliet på skytebanen og i mesterskapet, bare på Quest 3: et pariserhjul som går rundt bak blinkene, sirkustelt i skogkanten, en port av lyspærer og lyskjeder mellom trærne.
// Alt står bak eller høyt over blinkene, så de synes like godt som før. Det faste og hjulet er ett kall, og gløden rundt pærene ett til.
import * as THREE from 'three';
import { Heap } from './banemerker.js';
import { rollB as roll } from './smaatt.js';

const V = (...p) => new THREE.Vector3(...p);
const WHEEL = { x: 33, y: 17, z: 4.5, r: 13, cars: 14 };
const [PAINT, CLOTH, BULB, GOLD, CAR, INSIDE] = [0, 1, 2, 3, 4, 5];
const [TURNS, HANGS] = [10, 20];   // lagt til slaget: følger hjulet rundt, eller henger i det uten å snu seg
const DUSK = 0.74;                 // så langt på kveld er det

// Lyskjedene: fra, til og hvor mye de henger. De går på kryss over banen, høyere enn noen kaster.
const CHAINS = [[[23.4, 7.6, 37.6], [41.2, 7.2, 35.6], 1.5], [[41.2, 8, 35.6], [23, 7.8, 30.4], 1.6], [[23, 8.6, 30.4], [40.6, 8.2, 27.2], 1.5], [[40.6, 9, 27.2], [23.2, 8.6, 22.6], 1.6], [[23.2, 9.4, 22.6], [41, 9, 19.5], 1.5], [[41, 9.8, 19.5], [24.6, 9.2, 17.6], 1.4],
  [[25.4, 6.4, 48.5], [23.4, 6.8, 37.6], 1.1], [[40.6, 6.4, 46.8], [41.2, 6.6, 35.6], 1.1]];

const bulbs = (h, glows) => (p, size, tint, kind = BULB) => {
  const q = [V(1, 0, 0), V(0, 0, 1), V(-1, 0, 0), V(0, 0, -1)];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const [a, b] = [q[i], q[(i + 1) % 4]], n = a.clone().add(b).add(V(0, s, 0)).normalize(), t = p.clone().addScaledVector(V(0, s * 1.25, 0), size); h.tri([p.clone().addScaledVector(a, size), p.clone().addScaledVector(b, size), t].map((v) => v.toArray()), n.toArray(), kind, tint); }
  glows.push([p.x, p.y, p.z, size, kind, tint]);
};

// Lyskjeder som henger mellom to og to steder.
function chains(h, bulb, list) {
  list.forEach(([a, b, sag], k) => {
    const long = Math.hypot(a[0] - b[0], a[2] - b[2]), n = Math.round(long / 0.85), at = (t) => V(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t);
    for (let i = 0; i < n; i++) { h.beam(at(i / n), at((i + 1) / n), 0.025, 0.025, PAINT, 0.9); if (i) bulb(at(i / n).add(V(0, -0.12, 0)), 0.085, (i + k) % 5); }
  });
}
const BULBS = /* glsl */`
  vec3 bulb(float t, float where) {
    vec3 c = t < 0.5 ? vec3(1.0, 0.66, 0.24) : t < 1.5 ? vec3(1.0, 0.24, 0.12) : t < 2.5 ? vec3(0.2, 0.8, 0.75) : t < 3.5 ? vec3(1.0, 0.45, 0.08) : vec3(1.0, 0.8, 0.5);
    return c * (0.72 + 0.28 * sin(uTime * 2.2 - where * 1.1));
  }`;

export function fair(jungle) {
  const h = new Heap(), glows = [];
  const bulb = bulbs(h, glows);
  chains(h, bulb, CHAINS);
  // --- Porten bak de siste blinkene: to stolper i striper, en bue med stråler og pærer hele veien ---
  const GATE = { x: 33, z: 12.6, half: 6.6, post: 5.2 }, arc = (t, out = 0) => V(GATE.x - Math.cos(t) * (GATE.half + out), GATE.post + Math.sin(t) * (3.1 + out), GATE.z);
  for (const s of [-1, 1]) {
    h.beam(V(GATE.x + s * GATE.half, 0, GATE.z), V(GATE.x + s * GATE.half, GATE.post, GATE.z), 0.8, 0.8, CLOTH, 0, V(1, 0, 0));
    for (const [y, w, t] of [[0.2, 1.15, 0.4], [GATE.post, 1.15, 0.3], [GATE.post + 0.25, 0.9, 0.25]]) h.box(V(GATE.x + s * GATE.half, y, GATE.z), V(w / 2, 0, 0), V(0, t / 2, 0), V(0, 0, w / 2), GOLD);
    for (let y = 3; y < GATE.post - 0.3; y += 0.62) for (const d of [-0.3, 0.3]) bulb(V(GATE.x + s * GATE.half + d, y, GATE.z + 0.45), 0.075, Math.round(y) % 2 ? 0 : 4);
  }
  for (let i = 0; i < 22; i++) {
    const [a, b] = [(i / 22) * Math.PI, ((i + 1) / 22) * Math.PI], m = (a + b) / 2;
    h.quad([arc(a, -0.45), arc(b, -0.45), arc(b, 0.75), arc(a, 0.75)].map((v) => v.toArray()), [0, 0, 1], CLOTH, [[i * 0.5, 0], [(i + 1) * 0.5, 0], [(i + 1) * 0.5, 1], [i * 0.5, 1]], 1);
    for (const out of [-0.45, 0.75]) h.beam(arc(a, out), arc(b, out), 0.16, 0.16, GOLD);
    bulb(arc(a, 0.78).add(V(0, 0, 0.14)), 0.1, 0); bulb(arc(m, -0.45).add(V(0, 0, 0.14)), 0.085, 4);
    if (i % 2) { const [f, t] = [arc(m, 0.9), arc(m, i % 4 === 1 ? 2.2 : 1.6)]; h.beam(f, t, 0.22, 0.1, GOLD, 0, V(0, 0, 1)); bulb(t, 0.12, 0); }
  }
  // Kokosnøtta midt på toppen, som skiltet til hele plassen
  { const g = new THREE.IcosahedronGeometry(1.15, 2), p = g.attributes.position, n = g.attributes.normal, c = arc(Math.PI / 2, 1.5), first = h.position.length / 3;
    for (let i = 0; i < p.count; i++) { h.position.push(c.x + p.getX(i), c.y + p.getY(i), c.z + p.getZ(i) * 0.8); h.normal.push(n.getX(i), n.getY(i), n.getZ(i)); h.skin.push(p.getX(i) / 1.15, p.getY(i) / 1.15, INSIDE, 1); h.index.push(first + i); } }
  // --- Pariserhjulet. Delene er tegnet rundt navet og flyttes i shaderen ---
  const W = WHEEL, rim = (a, r, z = 0) => V(W.x + Math.cos(a) * r, W.y + Math.sin(a) * r, W.z + z), many = 48;
  for (const z of [-0.75, 0.75]) {
    for (let i = 0; i < many; i++) { const [a, b] = [(i / many) * Math.PI * 2, ((i + 1) / many) * Math.PI * 2]; h.beam(rim(a, W.r, z), rim(b, W.r, z), 0.17, 0.17, PAINT + TURNS, 0.1, V(0, 0, 1)); h.beam(rim(a, W.r * 0.78, z), rim(b, W.r * 0.78, z), 0.1, 0.1, PAINT + TURNS, 0.5, V(0, 0, 1)); if (i % 2) h.beam(rim(a, W.r, z), rim(b, W.r * 0.78, z), 0.06, 0.06, PAINT + TURNS, 0.5, V(0, 0, 1)); }
    for (let i = 0; i < W.cars; i++) { const a = (i / W.cars) * Math.PI * 2; h.beam(rim(a, 0.5, z * 0.7), rim(a, W.r, z), 0.13, 0.13, PAINT + TURNS, i % 2 ? 0.1 : 0.5, V(0, 0, 1)); }
  }
  for (let i = 0; i < 72; i++) bulb(rim((i / 72) * Math.PI * 2, W.r, 0.9), 0.11, i % 6 < 3 ? 0 : 2, BULB + TURNS);
  for (let i = 0; i < W.cars; i++) { const a = (i / W.cars) * Math.PI * 2; h.beam(rim(a, W.r, -0.8), rim(a, W.r, 0.8), 0.14, 0.14, PAINT + TURNS, 0.5); for (let k = 1; k < 8; k++) bulb(rim(a, W.r * (0.08 + k * 0.088), 0.85), 0.085, i % 2 ? 1 : 3, BULB + TURNS); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, p = rim(0, 0, 1.0).toArray(); h.quad([p, rim(a, 1.5, 0.95).toArray(), rim(b, 1.5, 0.95).toArray(), p], [0, 0, 1], i % 2 ? GOLD + TURNS : PAINT + TURNS, undefined, 0.1); bulb(rim(a, 1.5, 1.05), 0.1, 0, BULB + TURNS); }
  for (let i = 0; i < W.cars; i++) { // gondolene: et kar, et tak i striper og stenger mellom
    const a = (i / W.cars) * Math.PI * 2, c = V(W.x, W.y, W.z), put = (y, r0, r1, high, kind, tint) => { for (let j = 0; j < 8; j++) { const [u, v] = [(j / 8) * Math.PI * 2, ((j + 1) / 8) * Math.PI * 2], p = (t, r, up) => [c.x + Math.cos(t) * r, c.y + y + up, c.z + Math.sin(t) * r * 0.8]; h.quad([p(u, r0, 0), p(v, r0, 0), p(v, r1, high), p(u, r1, high)], [Math.cos((u + v) / 2), 0.3, Math.sin((u + v) / 2)], kind + HANGS, [[j * 0.5, 0], [(j + 1) * 0.5, 0], [(j + 1) * 0.5, 1], [j * 0.5, 1]], a); } };
    put(-2.2, 0.55, 0.95, 0.35, CAR); put(-1.85, 0.95, 0.9, 0.55, CAR); put(-0.55, 1.15, 0.05, 0.55, CLOTH); put(-1.5, 0.02, 0.9, -0.05, INSIDE);
    for (const s of [-1, 1]) h.beam(V(c.x + s * 0.8, c.y - 1.4, c.z), V(c.x + s * 0.8, c.y - 0.45, c.z), 0.07, 0.07, GOLD + HANGS, a, V(1, 0, 0));
    bulb(V(c.x, c.y - 0.72, c.z + 0.1), 0.13, a + 0.001, BULB + HANGS);
  }
  for (const s of [-1, 1]) for (const z of [-1.5, 1.5]) { h.beam(V(W.x, W.y, W.z + z * 0.8), V(W.x + s * 6.2, -0.5, W.z + z * 1.5), 0.42, 0.42, PAINT, 0.1, V(0, 0, 1)); h.beam(V(W.x + s * 3.2, W.y * 0.5, W.z + z * 1.15), V(W.x - s * 3.2, W.y * 0.5, W.z + z * 1.15), 0.2, 0.2, PAINT, 0.5, V(0, 0, 1)); for (let k = 1; k < 9; k++) bulb(V(W.x + s * 6.2 * (k / 9), W.y - (W.y + 0.5) * (k / 9), W.z + 1.5 * (0.8 + 0.7 * (k / 9)) + 0.3), 0.09, 0); }
  // --- Teltene i skogkanten: vegg, tak som bøyer seg opp, vimpel og lys ut av åpningen ---
  for (const [x, z, r, high, tint, face] of [[22.2, 11.6, 4.4, 8.6, 1, 0.5], [44, 11.8, 4.8, 9.4, 2, -0.55], [20.4, 25.6, 2.9, 6, 2, 1.1], [44.2, 23.4, 3.1, 6.4, 1, -1.1]]) {
    const n = 16, y0 = jungle.bane.earthAt(x, z) - 0.3, p = (i, k, y) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a + face) * k, y0 + y, z + Math.cos(a + face) * k]; };
    const rings = [[1, 0], [1.02, high * 0.34], [1.14, high * 0.35], [0.62, high * 0.52], [0.3, high * 0.7], [0.03, high * 0.94]];
    for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) {
      const [[k0, a], [k1, b]] = [rings[j - 1], rings[j]], t = ((i + 0.5) / n) * Math.PI * 2 + face, lean = Math.atan2(r * (k0 - k1), b - a), door = j === 1 && (i === 0 || i === n - 1);
      h.quad([p(i, k0 * r, a), p(i + 1, k0 * r, a), p(i + 1, k1 * r, b), p(i, k1 * r, b)], [Math.sin(t) * Math.cos(lean), Math.sin(lean), Math.cos(t) * Math.cos(lean)], door ? INSIDE : CLOTH, [[i * 0.5, a / high], [(i + 1) * 0.5, a / high], [(i + 1) * 0.5, b / high], [i * 0.5, b / high]], door ? 0 : tint);
      if (j === 2) bulb(V(...p(i, r * 1.16, high * 0.345)), 0.1, i % 2 ? 0 : 4);
    }
    h.beam(V(x, y0 + high * 0.9, z), V(x, y0 + high * 1.12, z), 0.07, 0.07, GOLD, 0, V(1, 0, 0));
    h.quad([[x, y0 + high * 1.12, z], [x + 1.2, y0 + high * 1.06, z], [x + 1.2, y0 + high * 1.06, z], [x, y0 + high * 1.0, z]], [0, 0, 1], PAINT, undefined, 0.1);
  }

  const TURN = /* glsl */`
    float spin = uTime * 0.07, ca = cos(spin), sa = sin(spin); vec3 hub = vec3(${W.x.toFixed(1)}, ${W.y.toFixed(1)}, ${W.z.toFixed(1)});
    if (kind > 19.5) { float a = tint + spin; p += vec3(cos(a), sin(a), 0.0) * ${W.r.toFixed(1)}; p.x += 0.12 * sin(uTime * 0.9 + tint * 5.0) * (hub.y - position.y); }
    else if (kind > 9.5) { p -= hub; p = vec3(p.x * ca - p.y * sa, p.x * sa + p.y * ca, p.z) + hub; }`;
  const mesh = jungle.add(new THREE.Mesh(h.geometry(), jungle.make(`attribute vec4 skin; varying float vKind; void main() {
      vec3 p = position; float kind = skin.z, tint = skin.w; ${TURN}
      vKind = mod(kind, 10.0); vUv = skin.xy; vSeed = kind > 19.5 ? fract(tint * 1.91) : tint; vN = normal; if (kind > 9.5 && kind < 19.5) vN.xy = mat2(ca, sa, -sa, ca) * vN.xy;
      vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `varying float vKind; ${BULBS}
    void main() {
      float k = floor(vKind + 0.5), fine = texture2D(uNoise, vP.xy * 0.5 + vP.z * 0.3).g; vec3 c, n = normalize(vN); if (dot(n, cameraPosition - vP) < 0.0) n = -n;
      if (k > 1.5 && k < 2.5) { gl_FragColor = vec4(bulb(vSeed, vP.x + vP.y) * 1.9 + 0.2, 1.0);
        #include <colorspace_fragment>
        return; }
      if (k < 0.5) c = mix(vec3(0.5, 0.06, 0.035), vec3(0.72, 0.6, 0.42), step(0.3, vSeed)) * (vSeed > 0.8 ? 0.06 : 1.0);
      else if (k < 1.5) { vec3 dye = vSeed > 1.5 ? vec3(0.05, 0.24, 0.27) : vec3(0.52, 0.055, 0.04); c = mix(dye, vec3(0.8, 0.7, 0.5), step(0.5, fract(vUv.x))); c *= 0.75 + 0.35 * smoothstep(0.0, 0.25, abs(fract(vUv.x * 2.0) - 0.5)); }
      else if (k < 3.5) c = vec3(0.75, 0.42, 0.1);
      else if (k < 4.5) c = vSeed < 0.33 ? vec3(0.6, 0.07, 0.04) : vSeed < 0.66 ? vec3(0.06, 0.34, 0.36) : vec3(0.75, 0.45, 0.08);
      else if (vSeed > 0.5) { // kokosnøtta: bast, og tre mørke øyne
        float eyes = min(min(length(vUv - vec2(-0.3, 0.22)), length(vUv - vec2(0.3, 0.22))) - 0.13, length(vUv * vec2(0.8, 1.0) - vec2(0.0, -0.22)) - 0.17);
        c = mix(vec3(0.03, 0.015, 0.01), vec3(0.42, 0.22, 0.09) * (0.5 + texture2D(uNoise, vec2(vUv.x * 2.2, vUv.y * 0.3)).r), smoothstep(-0.02, 0.03, eyes));
      } else { gl_FragColor = vec4(haze(vec3(0.95, 0.42, 0.12) * (0.5 + 0.8 * (1.0 - vUv.y)) * (0.8 + 0.3 * fine)), 1.0);
        #include <colorspace_fragment>
        return; }
      c *= 0.75 + 0.5 * fine;
      // Skumringen, og det varme lyset fra alle pærene rundt
      vec3 glow = vec3(1.0, 0.56, 0.22) * (0.5 + 0.35 * n.z - 0.15 * n.y) * (k > 0.5 && k < 1.5 ? 1.25 : 1.0);
      gl_FragColor = vec4(haze(lit(c, vP, n, 0.0, 0.05, vec2(0.25, 1.0), 1.0) + c * glow * 0.72), 1.0);
      #include <colorspace_fragment>
    }`, { fade: 0.35, side: THREE.DoubleSide })));
  mesh.name = 'tivoli';
  // Gløden: et lite kort rundt hver pære. De fjerneste holder seg like store på skjermen.
  const card = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  card.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap((g) => g.slice(0, 4))), 4));
  card.setAttribute('what', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap((g) => g.slice(4))), 2));
  card.instanceCount = glows.length;
  const halo = jungle.add(new THREE.Mesh(card, jungle.make(`attribute vec4 place; attribute vec2 what; void main() {
      vec3 p = place.xyz, position_ = position; float kind = what.x, tint = what.y;
      { vec3 position = place.xyz; ${TURN} }
      vUv = position_.xy; vSeed = kind > 19.5 ? 0.0 : tint; vP = p; vN = vec3(0.0); vec4 v = viewMatrix * vec4(p, 1.0); v.xy += position_.xy * (place.w * 2.6 + 0.011 * -v.z); gl_Position = projectionMatrix * v; }`, `${BULBS}
    void main() { float r = length(vUv), a = pow(max(1.0 - r, 0.0), 2.4) * 0.4; gl_FragColor = vec4(bulb(vSeed, vP.x + vP.y) * a, 1.0);
      #include <colorspace_fragment>
    }`, { fade: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), 3);
  halo.name = 'tivoliglød';
  jungle.uniforms.uDusk.value = DUSK;
}

// Lyskjedene over dekket oppe i trærne, der man kaster kokosnøtter i solnedgangen. Der er apekongen landemerket, så her er det bare lysene.
const ABOVE = [[[27.4, 15.4, 57], [38.6, 15.2, 49], 1.1], [[38.6, 15.4, 57], [27.4, 15.2, 49], 1.1], [[27.4, 15.2, 49], [38.6, 15.4, 42.4], 0.9], [[38.6, 15.2, 49], [27.4, 15.4, 42.4], 0.9], [[27.4, 15.4, 42.4], [22, 19.6, 29], 1.6], [[38.6, 15.4, 42.4], [44, 19.6, 29], 1.6], [[22, 19.4, 29], [20, 19.6, 20], 0.9], [[44, 19.4, 29], [46, 19.6, 20], 0.9], [[20, 19.6, 20], [46, 19.6, 20], 3.2]];
export function lanterns(air, tone) {
  const h = new Heap(), glows = [], bulb = bulbs(h, glows);
  chains(h, bulb, ABOVE);
  for (const [x, z] of [[27.4, 57], [38.6, 57], [27.4, 49], [38.6, 49], [27.4, 42.4], [38.6, 42.4]]) { h.beam(V(x, 9.4, z), V(x, 15.7, z), 0.16, 0.16, PAINT, 0.1, V(1, 0, 0)); bulb(V(x, 15.85, z), 0.16, 4); }
  const [vertex, fragment] = [`uniform float uTime; varying vec3 vP, vN; varying vec4 vSkin;`, `uniform sampler2D uNoise; varying vec3 vP, vN; varying vec4 vSkin; ${tone} ${BULBS}`];
  const mesh = new THREE.Mesh(h.geometry(), new THREE.ShaderMaterial({ uniforms: air, side: THREE.DoubleSide,
    vertexShader: `${vertex} attribute vec4 skin; void main() { vP = position; vN = normal; vSkin = skin; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${fragment} void main() { vec3 c = vSkin.z > 1.5 ? bulb(vSkin.w, vP.x + vP.z) * 2.6 + 0.3 : (vSkin.w > 0.5 ? vec3(0.05) : vec3(0.13, 0.08, 0.05) * (0.6 + 0.8 * texture2D(uNoise, vP.xy * vec2(2.0, 0.3)).r)) * lightOn(normalize(vN)); gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
      #include <colorspace_fragment>
    }` }));
  const card = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  card.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap((g) => g.slice(0, 4))), 4));
  card.setAttribute('what', new THREE.InstancedBufferAttribute(new Float32Array(glows.map((g) => g[5])), 1));
  card.instanceCount = glows.length;
  const halo = new THREE.Mesh(card, new THREE.ShaderMaterial({ uniforms: air, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${vertex} attribute vec4 place; attribute float what; void main() { vP = place.xyz; vN = vec3(0.0); vSkin = vec4(position.xy, 0.0, what); vec4 v = viewMatrix * vec4(place.xyz, 1.0); v.xy += position.xy * (place.w * 2.8 + 0.009 * -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `${fragment} void main() { gl_FragColor = vec4(bulb(vSkin.w, vP.x + vP.z) * pow(max(1.0 - length(vSkin.xy), 0.0), 2.2) * 0.55, 1.0);
      #include <colorspace_fragment>
    }` }));
  halo.frustumCulled = false; halo.renderOrder = 6; mesh.name = 'lyskjeder'; halo.name = 'lyskjedeglød';
  return [mesh, halo];
}
