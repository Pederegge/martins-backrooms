// Taket over BUNKER i Gun Ape PvP, bare på Quest 3: et stort hvelv av blikk på rustne stålbuer. Det har rast inn tre steder, og månen lyser ned der.
// Hvelvet, buene og himmelen i hullene er ett kall. Strålene og flekkene på gulvet er ett til. Alt henger over veggene, så ingenting er i veien.
import * as THREE from 'three';
import * as look from './flater.js';

const { shared } = look;
const MOON = new THREE.Vector3(0.38, 0.84, -0.38).normalize();
// Midten av hvelvet på x, halve bredden, lengden langs z, der det begynner og hvor høyt det er på midten
const V = { x: 47, half: 17.5, from: -0.4, to: 44.4, low: 3.5, rise: 9.4 };
// Hullene: x, z og halve størrelsen på tvers og langs
const HOLES = [[52, 11.5, 4.1, 3.2], [57, 32, 3, 3.4], [38.5, 24, 2.6, 2.1]];
const ARCH = 5.6; // så langt er det mellom buene

const roofAt = (x) => V.low + V.rise * Math.sqrt(Math.max(0, 1 - ((x - V.x) / V.half) ** 2));
const roll = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

export function vault() {
  return [shell(this.duel?.ropes ?? []), light()]; // this er banen
}

function shell(ropes) {
  const P = [], N = [], K = [], I = [];
  const add = (p, n, k) => { P.push(...p); N.push(...n); K.push(...k); return P.length / 3 - 1; };
  const on = (t, in_ = 0) => [V.x - (V.half - in_) * Math.cos(t), V.low + (V.rise - in_) * Math.sin(t)];
  const inward = (t) => { const [x, y] = [Math.cos(t) / V.half, -Math.sin(t) / V.rise], l = Math.hypot(x, y); return [x / l, y / l, 0]; };
  // Blikket. u er meter langs buen, v er meter langs hallen.
  const many = 40, arc = [0];
  for (let i = 1; i <= many; i++) { const [a, b] = [on(((i - 1) / many) * Math.PI), on((i / many) * Math.PI)]; arc.push(arc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  for (let i = 0; i <= many; i++) { const t = (i / many) * Math.PI, [x, y] = on(t); for (const z of [V.from, V.to]) add([x, y, z], inward(t), [arc[i], z, 0]); }
  for (let i = 0; i < many; i++) { const q = i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  // Gavlene i hver ende
  for (const [z, n] of [[V.from, 1], [V.to, -1]]) {
    const mid = add([V.x, V.low - 0.6, z], [0, 0, n], [V.x, V.low - 0.6, 1]), first = P.length / 3;
    for (let i = 0; i <= many; i++) { const [x, y] = on((i / many) * Math.PI); add([x, y, z], [0, 0, n], [x, y, 1]); }
    for (let i = 0; i < many; i++) I.push(mid, first + i, first + i + 1);
  }
  // Et rør eller en bjelke fra a til b
  const beam = (a, b, r, sides = 4, kind = 2) => {
    const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), long = d.length(); d.normalize();
    const u = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), w = new THREE.Vector3().crossVectors(d, u), first = P.length / 3;
    if (!Number.isFinite(u.x) || u.lengthSq() < 0.5) { u.set(1, 0, 0); w.set(0, 1, 0); }
    for (let i = 0; i <= sides; i++) { const t = ((i + 0.5) / sides) * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); for (const [p, v] of [[a, 0], [b, long]]) add(p.map((c, k) => c + n.getComponent(k) * r), n.toArray(), [i * 0.4 + p[0] * 0.3, v + p[2], kind]); }
    for (let i = 0; i < sides; i++) { const q = first + i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  };
  // Buene er fagverk: to rør med skrå stag mellom
  for (let z = V.from + 0.5; z <= V.to; z += ARCH) {
    const n = 22;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
      for (const [in_, r, s] of [[0.22, 0.12, 6], [1.05, 0.1, 6]]) beam([...on(a, in_), z], [...on(b, in_), z], r, s);
      beam([...on(i % 2 ? b : a, 0.22), z], [...on(i % 2 ? a : b, 1.05), z], 0.05);
      if (i % 2) beam([...on(a, 0.22), z], [...on(a, 1.05), z], 0.05);
    }
  }
  // Åser på langs, og noen er knekt ved hullene
  for (const k of [3, 6, 9, 11, 13, 16, 19]) {
    const t = (k / 22) * Math.PI;
    for (let z = V.from + 0.5; z + ARCH <= V.to + 0.5; z += ARCH) {
      const [x, y] = on(t, 0.2), gone = HOLES.some(([hx, hz, rx, rz]) => Math.hypot((x - hx) / rx, (z + ARCH / 2 - hz) / (rz + 1)) < 1);
      if (!gone) beam([x, y, z], [x, y, z + ARCH], 0.07);
      else { beam([x, y, z], [x + 0.2, y - 0.7 - roll(k + z), z + 1.7 + roll(k)], 0.07); beam([x, y, z + ARCH], [x - 0.15, y - 1.3 * roll(k * 3 + z), z + ARCH - 1.5], 0.07); }
    }
  }
  // Tauene man svinger i, henger i en kjetting helt opp til hvelvet, med en krok nederst
  for (const { sling: { x, y, z } } of ropes) {
    const high = roofAt(x) - 0.2; if (high - y < 0.3) continue;
    beam([x, high, z], [x, y + 0.1, z], 0.03, 4); beam([x, y + 0.2, z], [x, y - 0.12, z], 0.085, 6); beam([x - 0.35, high - 0.05, z], [x + 0.35, high - 0.05, z], 0.09, 4);
  }
  // Kabler og en plate som henger fra kanten
  HOLES.forEach(([hx, hz, rx, rz], h) => {
    for (let i = 0; i < 6; i++) {
      const a = roll(h * 9 + i) * 6.28, [x, z] = [hx + Math.cos(a) * rx * 1.02, hz + Math.sin(a) * rz * 1.02], long = 1 + 2.4 * roll(h * 5 + i * 3.3); let from = [x, roofAt(x) - 0.1, z];
      for (let j = 1; j <= 4; j++) { const to = [x + Math.sin(j * 1.1 + i) * 0.13 * j, roofAt(x) - 0.1 - (long * j) / 4, z + Math.cos(j * 0.9 + i * 2) * 0.1 * j]; beam(from, to, 0.022, 3); from = to; }
    }
    for (const s of [-1, 1]) {
      const [x, z] = [hx + s * rx * 0.94, hz + 0.6 * s], y = roofAt(x), lean = 0.5 + 0.3 * roll(h + s);
      const n = [[0, -0.9], [0, 0.9], [1, 0.8], [1, -1]].map(([d, w]) => add([x - s * d * lean, y - d * 1.9, z + w], [s * 0.9, -0.3, 0], [x + d * 1.9, z + w, 1]));
      I.push(n[0], n[1], n[2], n[0], n[2], n[3]);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', P], ['normal', N], ['skin', K]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(I);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uHoles: { value: HOLES.map((h) => new THREE.Vector4(...h)) } }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 skin; varying vec3 vSkin, vWorld, vN; void main() { vSkin = skin; vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec4 uHoles[3]; uniform float uGain; varying vec3 vSkin, vWorld, vN;
      ${look.FINISH}
      const vec3 MOON = vec3(${MOON.toArray().map((v) => v.toFixed(4))});
      float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float hole(vec2 p) { float d = 9.0; for (int i = 0; i < 3; i++) d = min(d, length((p - uHoles[i].xy) / uHoles[i].zw)); return d; }
      vec3 night(vec3 w) {
        vec3 c = mix(vec3(0.045, 0.085, 0.17), vec3(0.015, 0.03, 0.085), w.y);
        vec2 q = w.xz / (abs(w.y) + 0.3);
        float cloud = smoothstep(0.42, 0.72, texture2D(uNoise, q * 0.3 + uTime * 0.0015).r * 0.65 + texture2D(uNoise, q * 0.9).g * 0.35), near = max(dot(w, MOON), 0.0);
        vec2 cell = floor(q * 30.0); float r = rnd(cell);
        c += vec3(0.9, 0.95, 1.1) * step(0.88, r) * smoothstep(0.12, 0.0, length(fract(q * 30.0) - 0.5)) * (1.0 - cloud);
        c = mix(c, vec3(0.07, 0.11, 0.18) + vec3(0.35, 0.42, 0.5) * pow(near, 18.0), 0.8 * cloud);
        float off = acos(min(near, 1.0));
        c = mix(c, vec3(1.2, 1.2, 1.08) * (0.72 + 0.4 * texture2D(uNoise, q * 2.3).g), smoothstep(0.1, 0.094, off) * (1.0 - 0.4 * cloud));
        return c + vec3(0.3, 0.42, 0.6) * 0.5 * exp(-off * 9.0);
      }
      void main() {
        vec3 to = vWorld - cameraPosition; float far = length(to);
        float rough = texture2D(uNoise, vSkin.xy * 0.11).r, fine = texture2D(uNoise, vSkin.xy * 0.47).g;
        float gap = 9.0, lit = exp(-3.2 * max(hole(vWorld.xz) - 1.0, 0.0));
        vec3 n = normalize(vN), c; float edge = 0.0;
        if (vSkin.z < 0.5) {
          // Platene ligger i rader. Hele plater er borte i hullet, og kanten er revet.
          vec2 plate = vec2(1.45, 2.8), id = floor(vSkin.xy / plate), in_ = fract(vSkin.xy / plate);
          float torn = hole(vWorld.xz) + 0.42 * (rnd(id) - 0.5) + 0.3 * (rough - 0.5);
          if (torn < 1.0 || rnd(id + 7.0) > 0.988) { gl_FragColor = vec4(finish(night(to / far) * min(uGain, 1.0)), 1.0);
            #include <colorspace_fragment>
            return; }
          edge = smoothstep(1.06, 1.0, torn);
          float wave = sin(vSkin.x * 41.0), seam = smoothstep(0.03, 0.0, min(in_.x, 1.0 - in_.x)) + smoothstep(0.016, 0.0, min(in_.y, 1.0 - in_.y));
          wave *= smoothstep(26.0, 9.0, far);
          n = normalize(n + vec3(wave * 0.3, 0.0, 0.0));
          c = mix(vec3(0.2, 0.22, 0.24), vec3(0.3, 0.13, 0.055), smoothstep(0.42, 0.66, rough + 0.25 * fine + 0.12 * rnd(id) - 0.06)) * (0.75 + 0.5 * rnd(id + 3.0)) * (1.0 - 0.6 * min(seam, 1.0)) * (0.85 + 0.15 * wave);
        } else if (vSkin.z < 1.5) { c = mix(vec3(0.17, 0.19, 0.2), vec3(0.27, 0.12, 0.05), smoothstep(0.45, 0.65, rough + 0.2 * fine)) * (0.8 + 0.2 * sin(vSkin.x * 21.0)); }
        else { c = mix(vec3(0.34, 0.15, 0.07), vec3(0.15, 0.14, 0.14), smoothstep(0.4, 0.62, rough)) * (0.7 + 0.6 * fine); }
        // Kaldt lys fra himmelen gjennom hullene, og litt varmt opp fra lampene under
        float low = exp(-max(vWorld.y - 3.0, 0.0) * 0.22);
        vec3 light = vec3(0.32, 0.43, 0.58) * (0.32 + 1.5 * lit * (0.6 + 0.4 * abs(n.y))) + vec3(1.0, 0.68, 0.4) * low * (0.55 - 0.45 * n.y) * 0.5;
        light += vec3(0.6, 0.78, 1.0) * lit * 2.2 * max(dot(n, MOON), 0.0) * step(1.5, vSkin.z);
        c = c * light + vec3(0.25, 0.34, 0.45) * edge * 0.5;
        gl_FragColor = vec4(finish(c * uGain, vWorld, light), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'hvelv'; mesh.userData.tall = true;
  return mesh;
}

// Månelyset ned fra hullene: brede stråler som vender mot deg, og flekken på gulvet.
function light() {
  const [position, at, index] = [[], [], []];
  const quad = (points, r, w) => { const k = position.length / 3; points.forEach(([p, u, v]) => { position.push(...p); at.push(u, v, r, w); }); index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  HOLES.forEach(([x, z, rx, rz], h) => {
    const y = roofAt(x), foot = (dx, dz) => [x + dx - MOON.x / MOON.y * y, 0.03, z + dz - MOON.z / MOON.y * y];
    for (const [dx, dz, r] of [[0, 0, 0.8], [0.45, 0.3, 0.42], [-0.5, 0.35, 0.36], [0.1, -0.5, 0.5]]) { const [a, b] = [dx * rx, dz * rz]; quad([[foot(a, b), -1, 0], [foot(a, b), 1, 0], [[x + a, y, z + b], 1, 1], [[x + a, y, z + b], -1, 1]], r * Math.min(rx, rz), roll(h * 4 + dx * 3 + 1)); }
    quad([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => [foot(u * rx, v * rz), u, v]), 0, roll(h + 2));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 4));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 at; varying vec4 vAt; varying vec3 vP;
      void main() {
        vec3 p = position;
        if (at.z > 0.0) p += normalize(cross(vec3(${MOON.toArray().map((v) => v.toFixed(4))}), cameraPosition - p) + 1e-5) * at.x * at.z;
        vAt = at; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uRich, uGain; varying vec4 vAt; varying vec3 vP;
      void main() {
        float far = distance(vP, cameraPosition), a;
        if (vAt.z > 0.0) {
          float e = 1.0 - vAt.x * vAt.x, streak = texture2D(uNoise, vec2(vAt.x * 0.2 + vAt.w + uTime * 0.004, vAt.w * 3.0 + vAt.y * 0.06)).r;
          a = e * e * (0.35 + 0.9 * smoothstep(0.35, 0.7, streak)) * smoothstep(0.0, 0.08, vAt.y) * smoothstep(1.0, 0.9, vAt.y) * (0.45 + 0.55 * vAt.y) * smoothstep(0.8, 4.0, far) * 0.115;
        } else a = smoothstep(1.0, 0.72, length(vAt.xy) + 0.5 * (texture2D(uNoise, vP.xz * 0.16).r - 0.5)) * (0.7 + 0.5 * texture2D(uNoise, vP.xz * 0.6).g) * 0.2;
        gl_FragColor = vec4(vec3(0.6, 0.77, 0.98) * a * uRich * min(uGain, 1.0), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'hvelvlys'; mesh.frustumCulled = false; mesh.renderOrder = 13;
  return mesh;
}
