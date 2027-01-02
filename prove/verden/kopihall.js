// De høye hallene på skipet, bare på Quest 3: glasstanker med kloner i flere etasjer over hodet på deg, med gangbroer foran.
// Alt henger over 3,3 m, så ingenting er i veien. Stålet i en hall er ett kall og tankene ett til. Klonen i tanken er regnet i shaderen, den er ikke en figur.
// Bjelkene i taket er borte der hallen er høy (open i innredning.js og tallRoom i skip.js), og det gjør plass til dette.
import * as THREE from 'three';
import * as look from './flater.js';

const { shared } = look;
const [LOW, STOREY, GLASS] = [3.3, 3.1, 2.05]; // der veggen nede slutter, høyden på en etasje, og på glasset
const R = 0.72;
const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

// room: { x0, x1, z0, z1 } i meter, og floors er antall etasjer.
export function cloneHall({ x0, x1, z0, z1, floors = 3, tint = [0.07, 0.5, 0.5] }) {
  const P = [], N = [], K = [], I = [];
  const tanks = [];
  const add = (p, n, k) => { P.push(...p); N.push(...n); K.push(...k); return P.length / 3 - 1; };
  const box = (x, y, z, w, h, d, kind = 1) => {
    for (const [a, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const half = [w / 2, h / 2, d / 2], n = [0, 0, 0], [b, c] = [(a + 1) % 3, (a + 2) % 3]; n[a] = s;
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = [x, y, z]; p[a] += s * half[a]; p[b] += i * half[b]; p[c] += j * half[c]; return add(p, n, [a === 1 ? p[0] : p[0] + p[2], a === 1 ? p[2] : p[1], kind]); });
      I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  };
  const round = (x, y, z, rings, many = 14) => rings.slice(1).forEach(([r1, y1], k) => {
    const [r0, y0] = rings[k], l = Math.hypot(r1 - r0, y1 - y0) || 1, first = P.length / 3;
    for (let i = 0; i <= many; i++) { const a = (i / many) * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)]; for (const [r, h] of [[r0, y0], [r1, y1]]) add([x + c * r, y + h, z + s * r], [(c * (y1 - y0)) / l, -(r1 - r0) / l, (s * (y1 - y0)) / l], [a * r, h, 1]); }
    for (let i = 0; i < many; i++) { const q = first + i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  });
  const top = LOW + floors * STOREY + 0.9;
  // Veggene bak og over tankene, to centimeter foran veggen nede, ellers blinker de om hverandre der de overlapper
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const wall = (a, b, n) => { const u = (p) => p[0] + p[1]; const q = [[a, LOW - 0.1], [b, LOW - 0.1], [b, top + 1.6], [a, top + 1.6]].map(([p, y]) => add([p[0] + n[0] * 0.02, y, p[1] + n[2] * 0.02], n, [u(p), y, 0])); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  wall([x0, z0], [x1, z0], [0, 0, 1]); wall([x1, z0], [x1, z1], [-1, 0, 0]); wall([x1, z1], [x0, z1], [0, 0, -1]); wall([x0, z1], [x0, z0], [1, 0, 0]);
  const DEEP = 1.95; // gangbroa
  for (let f = 0; f < floors; f++) {
    const y = LOW + f * STOREY + 0.12;
    box(mx, y, z0 + DEEP / 2, x1 - x0, 0.16, DEEP); box(mx, y, z1 - DEEP / 2, x1 - x0, 0.16, DEEP);
    box(x0 + DEEP / 2, y, mz, DEEP, 0.16, z1 - z0 - 2 * DEEP); box(x1 - DEEP / 2, y, mz, DEEP, 0.16, z1 - z0 - 2 * DEEP);
    // Lyslista under kanten, rekkverket og stolpene
    const sides = [[mx, z0 + DEEP, x1 - x0 - 2 * DEEP, 0], [mx, z1 - DEEP, x1 - x0 - 2 * DEEP, 0], [x0 + DEEP, mz, z1 - z0 - 2 * DEEP, 1], [x1 - DEEP, mz, z1 - z0 - 2 * DEEP, 1]];
    for (const [cx, cz, long, turned] of sides) {
      const bar = (h, t, kind) => box(cx, y + h, cz, turned ? t : long, t, turned ? long : t, kind);
      bar(0.55, 0.045, 1); bar(1, 0.06, 1); bar(-0.1, 0.03, 3);
      const n = Math.round(long / 1.5); for (let i = 0; i <= n; i++) { const d = (i / n - 0.5) * long; box(cx + (turned ? 0 : d), y + 0.52, cz + (turned ? d : 0), 0.05, 1, 0.05); }
    }
    const row = (from, to, line, along) => {
      const n = Math.floor((to - from) / 2.05), step = (to - from) / n;
      for (let i = 0; i < n; i++) {
        const d = from + step * (i + 0.5), [x, z] = along ? [line, d] : [d, line], id = tanks.length + f * 7.3 + x * 0.1;
        round(x, y + 0.08, z, [[R + 0.2, 0], [R + 0.2, 0.12], [R + 0.1, 0.2], [R + 0.08, 0.32], [R, 0.32]]);
        round(x, y + 0.4 + GLASS, z, [[R, -0.02], [R + 0.1, -0.02], [R + 0.16, 0.08], [R + 0.12, 0.3], [0.2, 0.42], [0.14, 0.44], [0.14, STOREY - GLASS - 0.5]]);
        tanks.push([x, y + 0.4, z, roll(id)]);
      }
    };
    row(x0 + 0.2, x1 - 0.2, z0 + 0.98, false); row(x0 + 0.2, x1 - 0.2, z1 - 0.98, false); row(z0 + 2.1, z1 - 2.1, x0 + 0.98, true); row(z0 + 2.1, z1 - 2.1, x1 - 0.98, true);
  }
  // Dragere og rør under taket
  for (let x = x0 + 1.5; x < x1; x += 3.2) { box(x, top, mz, 0.16, 0.5, z1 - z0); box(x, top + 0.28, mz, 0.5, 0.08, z1 - z0); box(x, top - 0.28, mz, 0.42, 0.07, z1 - z0); }
  for (let z = z0 + 1.2; z < z1; z += 4) box(mx, top + 0.5, z, x1 - x0, 0.3, 0.22);
  // Over dragerne er det plater, så du ikke ser rett ut i mørket
  { const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => add([x, top + 1.1, z], [0, -1, 0], [x, z, 0])); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', P], ['normal', N], ['skin', K]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(I);
  const span = { uMid: { value: new THREE.Vector4(mx, mz, (x1 - x0) / 2, (z1 - z0) / 2) }, uTint: { value: new THREE.Vector3(...tint) }, uTop: { value: top } };
  const steel = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, ...span }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 skin; varying vec3 vSkin, vWorld, vN; void main() { vSkin = skin; vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uMid, uLevels; uniform vec3 uTint; uniform float uTop, uGain; varying vec3 vSkin, vWorld, vN;
      ${look.FINISH}
      void main() {
        float a = texture2D(uNoise, vSkin.xy * 0.13).r, b = texture2D(uNoise, vSkin.xy * 0.6).g, on = 0.35 + 0.65 * uLevels.x;
        if (vSkin.z > 2.5) { gl_FragColor = vec4(finish((uTint * 0.4 + 0.03) * on * min(uGain, 1.2), vWorld, vec3(1.0)), 1.0);
          #include <colorspace_fragment>
          return; }
        vec3 n = normalize(vN), c = vec3(0.17, 0.19, 0.205) * (0.6 + 0.8 * b) * mix(1.0, 0.65, smoothstep(0.5, 0.7, a)), eye = normalize(cameraPosition - vWorld);
        float pane = 1.0;
        if (vSkin.z < 0.5 || n.y < -0.9) { vec2 q = abs(fract(vSkin.xy / vec2(1.7, 1.55)) - 0.5); float line = max(q.x, q.y); pane = mix(1.0, 0.3, smoothstep(0.475, 0.49, line)) + 0.35 * smoothstep(0.45, 0.47, line) * smoothstep(0.49, 0.475, line); c *= pane * 0.8; }
        // Lyset fra tankene: sterkest nær veggene, og i høyde med glasset
        vec2 in_ = uMid.zw - abs(vWorld.xz - uMid.xy); float near = min(in_.x, in_.y);
        float storey = fract((vWorld.y - ${LOW.toFixed(1)}) / ${STOREY.toFixed(1)}), glass = smoothstep(0.02, 0.3, storey) * smoothstep(0.98, 0.72, storey);
        float deep = smoothstep(uTop + 1.5, uTop - 1.5, vWorld.y) * smoothstep(${(LOW - 0.6).toFixed(1)}, ${(LOW + 0.5).toFixed(1)}, vWorld.y);
        vec3 light = uTint * (0.05 + 0.5 * exp(-near * 0.9) * (0.2 + 0.8 * glass)) * deep * mix(0.7 - 0.2 * n.y, 0.12, smoothstep(0.5, 0.9, -n.y)) + vec3(0.25, 0.42, 0.5) * 0.13 * (0.6 - 0.3 * n.y);
        light *= on;
        float rim = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
        gl_FragColor = vec4(finish((c * light * 2.1 + uTint * rim * 0.05 * deep * on) * uGain, vWorld, light), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  // Tankene. Hvert punkt på glasset ser inn mot aksen, og der står klonen som en mørk form i væsken.
  const shape = new THREE.CylinderGeometry(R, R, GLASS, 18, 1, true).translate(0, GLASS / 2, 0), t = new THREE.InstancedBufferGeometry();
  t.index = shape.index; t.attributes.position = shape.attributes.position; t.attributes.normal = shape.attributes.normal;
  t.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(tanks.flat()), 4));
  t.instanceCount = tanks.length;
  t.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, (LOW + top) / 2, mz), Math.hypot(x1 - x0, z1 - z0, top - LOW) / 2);
  const glass = new THREE.Mesh(t, new THREE.ShaderMaterial({
    uniforms: { ...shared, ...span },
    vertexShader: 'attribute vec4 place; varying vec3 vIn, vN, vWorld; varying vec4 vPlace; void main() { vIn = position; vN = normal; vPlace = place; vWorld = position + place.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uLevels; uniform vec3 uTint; uniform float uGain; varying vec3 vIn, vN, vWorld; varying vec4 vPlace;
      ${look.FINISH}
      float ball(vec2 p, vec2 at, vec2 r) { p = (p - at) / r; return (length(p) - 1.0) * min(r.x, r.y); }
      float limb(vec2 p, vec2 a, vec2 b, float r) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
      float join(float a, float b) { float h = max(0.07 - abs(a - b), 0.0) / 0.07; return min(a, b) - h * h * 0.0175; }
      // En liten ape som sover med hodet bøyd: kropp, hode, ører, armer inntil og bein trukket opp.
      float ape(vec2 p, float pick) {
        p.y -= 0.07 * sin(uTime * 0.5 + pick * 20.0); p.x += 0.012 * sin(uTime * 0.37 + pick * 9.0);
        float turn = (pick - 0.5) * 0.9, other = fract(pick * 7.3), side = step(0.0, p.x) * other; p = vec2(0.0, 0.86) + mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * (p - vec2(0.0, 0.86)) * (0.92 + 0.3 * other);
        float q = abs(p.x), s = ball(p, vec2(0.0, 0.86), vec2(0.215, 0.31));
        vec2 m = vec2(q, p.y);
        s = join(s, ball(p, vec2(0.02 + 0.1 * (other - 0.5), 1.31 - 0.06 * pick), vec2(0.215, 0.195)));
        s = min(s, ball(m, vec2(0.245, 1.35), vec2(0.075, 0.085)));
        s = join(s, limb(m, vec2(0.19, 1.05), vec2(0.34, 0.76 + 0.3 * side), 0.062)); s = join(s, limb(m, vec2(0.34, 0.76 + 0.3 * side), vec2(0.2, 0.55 + 0.75 * side), 0.055));
        s = join(s, limb(m, vec2(0.11, 0.62), vec2(0.27 + 0.05 * side, 0.44 + 0.2 * side), 0.085)); s = join(s, limb(m, vec2(0.27 + 0.05 * side, 0.44 + 0.2 * side), vec2(0.12, 0.25 + 0.1 * side), 0.062));
        return s;
      }
      void main() {
        vec3 to = normalize(vWorld - cameraPosition), n = normalize(vN);
        // Der blikket går nærmest aksen i tanken
        vec2 flat_ = to.xz; float len = max(length(flat_), 0.05); vec2 way = flat_ / len;
        float go = -dot(vIn.xz, way) / len; // veien fram til planet gjennom aksen
        vec3 hit = vIn + to * max(go, 0.0);
        vec2 p = vec2(dot(hit.xz, vec2(-way.y, way.x)), hit.y);
        float pick = vPlace.w, s = ape((p - vec2(0.0, 0.12)) / 1.22, pick) * 1.22, h = vIn.y / ${GLASS.toFixed(2)};
        float murk = texture2D(uNoise, vec2(p.x * 0.35 + pick, hit.y * 0.22 - uTime * 0.012)).r;
        vec3 glow = uTint * (0.14 + 1.25 * exp(-hit.y * 1.9) + 0.45 * exp(-(${GLASS.toFixed(2)} - hit.y) * 3.4)) * (0.45 + 1.1 * murk) + vec3(0.1, 0.3, 0.28) * exp(-hit.y * 5.0);
        // Litt form på kroppen: lyst i kanten der væsken lyser gjennom, og mørkt inni
        float body = smoothstep(0.045, -0.03, s) * (0.8 + 0.2 * smoothstep(0.7, 0.3, murk)), rim = smoothstep(-0.085, 0.0, s);
        vec3 skin = uTint * (0.05 + 0.5 * rim * rim) * (0.7 + 0.5 * murk) + vec3(0.03, 0.02, 0.025);
        skin += uTint * 0.3 * smoothstep(0.55, 0.25, p.y) * rim;
        vec3 c = mix(glow, skin, body * smoothstep(-0.05, 0.1, p.y) * smoothstep(${GLASS.toFixed(2)}, 1.9, p.y));
        // Bobler som stiger
        vec2 cell = vec2(floor(p.x * 9.0), 0.0); float lane = fract(sin(cell.x * 41.3 + pick * 97.0) * 4375.5);
        vec2 b = vec2(fract(p.x * 9.0) - 0.5, fract(p.y * 1.1 - uTime * (0.12 + 0.2 * lane) + lane * 7.0) * 8.0 - 4.0);
        c += uTint * 0.9 * step(0.45, lane) * smoothstep(0.3, 0.16, length(b)) * smoothstep(0.05, 0.2, length(b)) * (1.0 - 0.6 * body);
        float face = max(-dot(n, to), 0.0), edge = pow(1.0 - face, 3.0);
        c = c * (0.55 + 0.45 * face) + uTint * edge * 0.8 + vec3(0.55, 0.75, 0.8) * (0.5 * smoothstep(0.05, 0.0, abs(face - 0.62)) * smoothstep(0.1, 0.3, h) * smoothstep(0.95, 0.7, h) * 0.35 + edge * edge * 0.3);
        float on = (0.4 + 0.6 * uLevels.x) * (pick > 0.93 ? 0.35 + 0.65 * step(0.3, fract(uTime * 0.9 + pick * 3.0) * texture2D(uNoise, vec2(uTime * 0.07, pick)).r * 2.0) : 1.0);
        gl_FragColor = vec4(finish(c * on * min(uGain, 1.3) * 0.85, vWorld, vec3(0.8)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  steel.name = 'klonehall'; glass.name = 'klonetanker';
  // Hallen hviler til du er nærmere enn ti meter, for før det er det vegger i mellom.
  for (const mesh of [steel, glass]) mesh.userData.hall = (head) => { const near = Math.max(x0 - head.x, head.x - x1, z0 - head.z, head.z - z1) < 10; if (near) mesh.layers.enable(0); else mesh.layers.disable(0); };
  return [steel, glass];
}
