// Det man oppdager langt ute når man står på toppen: apen av stein som sitter ved innsjøen, trappetempelet i skogen, og de gamle kjempetrærne.
// Ingen kan gå dit. Alt er ett tegnekall.
import * as THREE from 'three';
import { shared } from './flater.js';
import { DUSTY, air } from './ruinlys.js';
import { CARVED, CORNERS, SCALE } from './fjernape.js';
import { CLOUDED, HAZE, WATER, land, sky } from './kronehimmel.js';
import { night } from './villstoff.js';

export const APE = { x: -96, z: -604, high: 150, turn: 0.2 };      // sitter på den andre bredden og ser på oss, mellom solnedgangen og det høyeste fjellet
export const TEMPLE = { x: 262, z: 262, high: 92, turn: -0.7 };    // i sørøst
export const GIANTS = [[-300, -70, 92, 34], [-338, -30, 74, 27], [330, 60, 84, 32], [-150, 372, 88, 33], [-205, 398, 66, 25], [40, 470, 80, 30]]; // x, z, hvor høyt, og hvor bred krona er

// Apen er hugget ut på forhånd av verktoy/fjernape.mjs, og ligger som hele tall i fjernape.js.
function carved() {
  const read = (text) => new Int16Array(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(read(CARVED), (v) => v / SCALE), 3));
  g.setIndex([...read(CORNERS)]);
  g.computeVertexNormals();
  return { position: g.attributes.position.array, normal: g.attributes.normal.array, index: [...g.index.array] };
}

// Alt samlet i ett. kind er hva flaten er: 0 stein, 1 bark, og 2 det som lyser om natten.
export function wondersFar() {
  const [position, normal, index, kind] = [[], [], [], []];
  const add = (part, { x, y, z, high = 1, turn = 0 }, k) => {
    const from = position.length / 3;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i < part.position.length; i += 3) {
      const [px, py, pz] = [part.position[i] * high, part.position[i + 1] * high, part.position[i + 2] * high];
      const [mx, my, mz] = [part.normal[i], part.normal[i + 1], part.normal[i + 2]];
      position.push(x + px * c + pz * s, y + py, z + pz * c - px * s);
      normal.push(mx * c + mz * s, my, mz * c - mx * s);
      kind.push(k);
    }
    for (const i of part.index) index.push(from + i);
  };
  const plain = (g) => ({ position: g.attributes.position.array, normal: g.attributes.normal.array, index: g.index ? [...g.index.array] : [...g.attributes.position.array.keys()].slice(0, g.attributes.position.count) });
  const box = (w, h, d, x, y, z) => plain(new THREE.BoxGeometry(w, h, d).translate(x, y, z));

  const shore = { ...APE, y: WATER + 0.11 * APE.high };
  add(carved(), shore, 0);
  add(box(1, 0.15, 0.96, 0, -0.045, 0.14), shore, 0); // sokkelen
  for (const s of [-1, 1]) add(plain(new THREE.IcosahedronGeometry(0.0165, 1).translate(s * 0.052, 0.868, 0.176)), shore, 2); // øynene

  // Tempelet: sju trinn som blir mindre, en bratt trapp på hver side, og et hus med lys i døra på toppen.
  const base = { ...TEMPLE, y: land(TEMPLE.x, TEMPLE.z) - 6 };
  for (let i = 0; i < 7; i++) {
    const w = 1.16 - i * 0.145;
    add(box(w, 0.112, w, 0, 0.05 + i * 0.112, 0), base, 0);
    add(box(w + 0.03, 0.02, w + 0.03, 0, 0.1 + i * 0.112, 0), base, 0);
  }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 14; k++) { const o = 0.65 - k * 0.0375; add(box(0.2, 0.06, 0.09, 0, 0.03 + k * 0.057, o), { ...base, turn: base.turn + (i * Math.PI) / 2 }, 0); }
  add(box(0.24, 0.13, 0.24, 0, 0.84, 0), base, 0);
  add(box(0.3, 0.03, 0.3, 0, 0.915, 0), base, 0);
  add(box(0.17, 0.1, 0.17, 0, 0.97, 0), base, 0);
  for (let i = 0; i < 4; i++) {
    const turned = { ...base, turn: base.turn + (i * Math.PI) / 2 };
    add(box(0.07, 0.085, 0.01, 0, 0.822, 0.12), turned, 2);
    for (const s of [-1, 1]) add(box(0.022, 0.03, 0.022, s * 0.13, 0.12 + 0.112 * 3, 0.4), turned, 2); // ildskåler langs trappa
  }

  // Stammene til kjempetrærne. Kronene er med i crowns, se giantCrowns.
  for (const [x, z, high, r] of GIANTS) {
    const y = land(x, z) - 4;
    const p = [];
    for (let i = 0; i < 9; i++) { const t = i / 8; p.push(new THREE.Vector2(r * (0.13 + 0.17 * (1 - t) ** 5 + 0.09 * t ** 6), t * high)); }
    add(plain(new THREE.LatheGeometry(p, 9)), { x, y, z }, 1);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + x;
      const g = new THREE.CylinderGeometry(r * 0.035, r * 0.08, r * 0.95, 5, 1).translate(0, r * 0.47, 0).rotateZ(-0.95).rotateY(a).translate(0, high * (0.7 + 0.05 * (i % 3)), 0);
      add(plain(g), { x, y, z }, 1);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...sky, uNight: night, uNoise: shared.uNoise },
    vertexShader: 'uniform vec3 uShift; attribute float kind; varying vec3 vP, vN; varying float vKind; void main() { vP = position + uShift; vN = normal; vKind = kind; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uNight; varying vec3 vP, vN; varying float vKind;
      ${DUSTY}
      ${HAZE}
      ${CLOUDED}
      void main() {
        vec3 n = normalize(vN), to = vP - cameraPosition; float d = length(to); to /= d;
        float side = smoothstep(0.35, 0.65, abs(n.x) / (abs(n.x) + abs(n.z) + 0.001)), y = vP.y - uShift.y;
        vec2 q = mix(vP.xy, vP.zy, side);
        float grit = mix(texture2D(uNoise, vP.xy * 0.052).r, texture2D(uNoise, vP.zy * 0.052).r, side), run = mix(texture2D(uNoise, vP.xy * vec2(0.021, 0.004)).g, texture2D(uNoise, vP.zy * vec2(0.021, 0.004)).g, side), patch_ = texture2D(uNoise, vP.xz * 0.012 + vP.y * 0.007).b;
        vec3 rock = mix(vec3(0.4, 0.36, 0.28), vec3(0.55, 0.49, 0.37), smoothstep(0.3, 0.7, grit * 0.35 + run * 0.65));
        // Fugene mellom steinblokkene, i forband.
        float row = y / 7.5, brick = abs(fract(row) - 0.5), along = abs(fract((mix(vP.x, vP.z, side) + 6.0 * floor(row)) / 12.0) - 0.5);
        rock *= 1.0 - 0.3 * max(smoothstep(0.44, 0.49, brick), smoothstep(0.465, 0.49, along));
        rock *= 0.72 + 0.4 * run;                                                  // regnet har rent nedover
        // Mose og busker der det er flatt, og der regnet blir liggende.
        float moss = smoothstep(0.4, 0.5, n.y * 0.4 + patch_ * 0.5 + 0.22 * run);
        rock = mix(rock, mix(vec3(0.06, 0.13, 0.03), vec3(0.22, 0.28, 0.06), grit), moss * 0.9);
        vec3 c = vKind > 0.5 ? mix(vec3(0.12, 0.085, 0.055), vec3(0.3, 0.22, 0.14), run) : rock;
        n = normalize(n + vec3(0.0, (grit - 0.5) * 0.2, 0.0) + (1.0 - side) * vec3((run - 0.5) * 0.5, 0.0, 0.0));
        vec3 sun = uSunny * clouded(vP.xz, d);
        float edge = pow(1.0 - max(dot(-to, n), 0.0), 3.0);
        c = c * (uSoft * (0.7 + 0.5 * n.y) + sun * max(dot(n, uWay), 0.0)) + sun * vec3(0.5, 0.42, 0.3) * edge * max(dot(to, uWay) * 0.5 + 0.5, 0.0) * 0.4;
        vec3 shown = hazed(c, vP);
        if (vKind > 1.5) shown = mix(vec3(0.05, 0.045, 0.035), (y > 0.0 && vP.z < 0.0) ? vec3(0.35, 1.5, 1.3) : vec3(1.7, 0.85, 0.28), uNight) * (0.86 + 0.14 * sin(uTime * 1.3 + vP.x));
        gl_FragColor = vec4(tone(shown), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// Kronene på kjempetrærne, og skogen på åsene bak den nærmeste. Gir listen crowns() vil ha, i landets egne mål.
export function farCrowns(roll) {
  const list = [];
  const tint = (k) => [[0.13, 0.24, 0.05], [0.18, 0.27, 0.05], [0.08, 0.2, 0.07], [0.44, 0.25, 0.04], [0.46, 0.16, 0.03]][Math.floor(k * 4.99)];
  for (const [x, z, high, r] of GIANTS) {
    const top = land(x, z) - 4 + high;
    for (let i = 0; i < 11; i++) { const a = i * 2.4; const o = i ? r * (0.45 + 0.4 * roll(i + x)) : 0; list.push({ x: x + Math.sin(a) * o, z: z + Math.cos(a) * o, y: top + r * (i ? 0.02 + 0.2 * roll(i * 3 + x) : 0.3), r: r * (i ? 0.42 + 0.14 * roll(i * 5) : 0.55), tint: tint(0.1 + 0.4 * roll(x)), seed: roll(i * 7 + x) }); }
  }
  for (let i = 0; i < 2600 && list.length < 900; i++) {
    const [a, d] = [i * 2.39996 + roll(i), 225 + 620 * roll(i * 3 + 1) ** 1.3];
    const [x, z] = [60 + Math.sin(a) * d, 60 - Math.cos(a) * d];
    const y = land(x, z);
    if (y < WATER + 3 || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 74 || Math.hypot(x - APE.x, z - APE.z - 20) < 92) continue;
    if (Math.abs(land(x + 8, z) - y) + Math.abs(land(x, z + 8) - y) > 9 || roll(Math.floor(x / 60) * 7 + Math.floor(z / 60)) < 0.45) continue; // ikke i stupene, og med åpninger her og der
    const r = 7 + 5 * roll(i * 5 + 2) + d * 0.004;
    list.push({ x, z, y: y + r * 0.02, r, tint: tint(roll(Math.floor(x / 45) * 3 + Math.floor(z / 45) * 11) * 0.8 + 0.2 * roll(i * 11 + 3)).map((v) => v * 0.8), seed: roll(i * 13) });
  }
  // Trær som har slått rot på apen.
  for (const [u, v, w, r] of [[0.02, 1.03, 0.0, 7], [-0.07, 1.01, -0.02, 5], [0.27, 0.7, -0.02, 6], [-0.25, 0.71, -0.04, 5], [0.42, 0.03, 0.4, 7], [-0.44, 0.03, 0.3, 8], [-0.4, 0.03, 0.52, 5]]) {
    const [c, s] = [Math.cos(APE.turn), Math.sin(APE.turn)];
    list.push({ x: APE.x + (u * c + w * s) * APE.high, y: WATER + (0.11 + v) * APE.high, z: APE.z + (w * c - u * s) * APE.high, r, tint: tint(roll(r + u * 9)), seed: roll(u * 90) });
  }
  return list;
}
