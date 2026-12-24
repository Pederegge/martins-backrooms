// Det store dypet: svermene av glassmaneter, det kjempestore som ligger på bunnen, og fallet ned i vannet.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL, SEA } from './bane.js';
import * as look from './flater.js';

const roll = (n) => { const v = Math.sin(n * 78.233) * 43758.5453; return v - Math.floor(v); };
export const DROP = 25;       // så høyt over vannet du slippes, i meter

// Skjelettet, apehodet, det havarerte skipet og porten. colour er lyset der, og reach er hvor langt det når.
const WHALE = { colour: [0.12, 0.75, 0.95], reach: 13 };
const IDOL = { colour: [0.95, 0.34, 0.75], reach: 21, lamp: [-1.2, 4.2, 2.6] };
const WRECK = { colour: [0.35, 1, 0.6], reach: 13 };
const GATE = { colour: [0.2, 1, 0.45], reach: 10 };
const KINDS = [WHALE, IDOL, WRECK];

// Perlene i kartet ligger ved hver sin ting, i den rekkefølgen de står i.
function places(bane) {
  const at = (t) => new THREE.Vector3((t.x + 0.5) * CELL, -SEA, (t.y + 0.5) * CELL);
  const pearls = bane.things.filter((t) => t.type === 'perle').slice(0, KINDS.length).map((t, i) => ({ kind: KINDS[i], at: at(t) }));
  const gate = bane.things.find((t) => t.type === 'portal');
  return { pearls, gate: gate && { kind: GATE, at: at(gate) } };
}

// --- Svermene ---

function swarmShape() {
  const bell = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const threads = [0, 1, 2].map((i) => new THREE.PlaneGeometry(0.1, 3, 1, 3).translate(0, -1.4, 0).rotateY((i / 3) * Math.PI).translate(0.3 * Math.cos(i * 2.1), 0, 0.3 * Math.sin(i * 2.1)));
  return mergeGeometries([bell, ...threads]);
}

// Hver sverm driver samlet, og hver manet pulserer for seg selv. Kommer du nær, viker de unna.
const swarmLook = () => new THREE.ShaderMaterial({
  uniforms: look.shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    uniform float uTime, uFog;
    attribute vec4 place, off; attribute vec3 tint;
    varying vec3 vLight;
    void main() {
      float s = off.w, t = uTime * (0.8 + 0.4 * fract(s * 3.0)) + s * 40.0;
      vec3 p = position;
      float squeeze = sin(t * 2.0 + p.y * 0.6);
      p.xz *= 1.0 + 0.2 * squeeze * smoothstep(0.9, 0.0, p.y);
      p.xz += max(0.0, -p.y) * 0.22 * vec2(sin(t * 0.9 + p.y * 1.4), cos(t * 0.7 + p.y * 1.2));
      float drift = uTime * 0.05 + place.w * 6.283;
      vec3 heart = place.xyz + vec3(sin(drift) * 3.0, sin(drift * 1.7) * 1.1, cos(drift * 0.8) * 3.0);
      float turn = uTime * 0.07 + s * 0.6;
      vec3 o = vec3(off.x * cos(turn) - off.z * sin(turn), off.y + 0.35 * sin(t * 0.33) + 0.05 * squeeze, off.x * sin(turn) + off.z * cos(turn));
      vec3 centre = heart + o;
      vec3 away = centre - cameraPosition;
      float d = length(away);
      centre += away / max(d, 0.01) * 1.6 * smoothstep(2.6, 0.3, d);
      vec3 at = centre + p * (0.05 + 0.09 * fract(s * 11.0));
      vec3 n = normalize(normal);
      float rim = 1.0 - abs(dot(n, normalize(at - cameraPosition)));
      float bell = step(-0.2, position.y);
      // De lyser lenger enn vannet ellers slipper gjennom, så du ser svermene som stjerner langt der borte.
      float reach = exp(-pow(d * uFog * 0.6, 1.3));
      float pulse = 0.7 + 0.3 * sin(uTime * 0.8 + place.w * 20.0 + off.y);
      vLight = tint * (bell * (0.25 + 0.95 * rim * rim) + (1.0 - bell) * 0.3 * smoothstep(-3.0, 0.0, position.y)) * reach * pulse * smoothstep(0.25, 0.8, d);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vLight;
    void main() {
      gl_FragColor = vec4(vLight, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Et lite lysskjær per manet, så en sverm langt unna blir en tåke av lys.
const glowLook = () => new THREE.ShaderMaterial({
  uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
    uniform float uTime, uFog;
    attribute vec4 off; attribute vec4 place2; attribute vec3 tint;
    varying vec3 vLight;
    void main() {
      float s = off.w, drift = uTime * 0.05 + place2.w * 6.283, turn = uTime * 0.07 + s * 0.6;
      vec3 heart = place2.xyz + vec3(sin(drift) * 3.0, sin(drift * 1.7) * 1.1, cos(drift * 0.8) * 3.0);
      vec3 at = heart + vec3(off.x * cos(turn) - off.z * sin(turn), off.y, off.x * sin(turn) + off.z * cos(turn));
      float d = distance(at, cameraPosition);
      vLight = tint * 0.32 * exp(-pow(d * uFog * 0.6, 1.3)) * smoothstep(2.0, 6.0, d);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      gl_PointSize = clamp(420.0 / d, 3.0, 60.0);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vLight;
    void main() {
      float r = distance(gl_PointCoord, vec2(0.5));
      gl_FragColor = vec4(vLight * (smoothstep(0.5, 0.0, r) * 0.35 + smoothstep(0.12, 0.0, r)), 1.0);
      #include <colorspace_fragment>
    }`,
});

function swarms(bane, { pearls, gate }) {
  const start = bane.start();
  const from = new THREE.Vector3((start.x + 0.5) * CELL, -5, (start.y + 0.5) * CELL);
  const hearts = [];
  // Svermene ligger som en sti av lys fra der du faller i, og ned til hver perle.
  for (const { kind, at } of pearls) for (const k of [0.36, 0.72, 0.98]) hearts.push({ at: from.clone().lerp(at.clone().setY(k > 0.9 ? -SEA + 5.5 : -SEA + 4), k), rgb: kind.colour, many: k > 0.9 ? 34 : 24, wide: k > 0.9 ? 4.5 : 2.6 });
  if (gate) hearts.push({ at: gate.at.clone().setY(-SEA + 6), rgb: gate.kind.colour, many: 26, wide: 4 });
  hearts.push({ at: from.clone().setY(-7), rgb: [0.4, 0.7, 1], many: 30, wide: 5 });
  const [place, off, tint] = [[], [], []];
  let n = 5;
  for (const h of hearts) {
    const phase = roll(n++);
    for (let i = 0; i < h.many; i++) {
      const a = roll(n++) * Math.PI * 2;
      const r = h.wide * Math.sqrt(roll(n++));
      place.push(h.at.x, h.at.y, h.at.z, phase);
      off.push(Math.cos(a) * r, (roll(n++) - 0.5) * h.wide, Math.sin(a) * r, roll(n++));
      const pale = 0.25 * roll(n++);
      tint.push(...h.rgb.map((c) => c * (1 - pale) + pale));
    }
  }
  const count = off.length / 4;
  const shape = swarmShape();
  const g = new THREE.InstancedBufferGeometry();
  g.index = shape.index;
  for (const name of ['position', 'normal']) g.setAttribute(name, shape.attributes[name]);
  for (const [name, data, size] of [['place', place, 4], ['off', off, 4], ['tint', tint, 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(data), size));
  g.instanceCount = count;
  const p = new THREE.BufferGeometry();
  p.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  for (const [name, data, size] of [['place2', place, 4], ['off', off, 4], ['tint', tint, 3]]) p.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  return [new THREE.Mesh(g, swarmLook()), new THREE.Points(p, glowLook())].map((m) => { m.frustumCulled = false; return m; });
}

// --- Det som ligger på bunnen ---

// tint er fargen på steinen, og glow er hvor mye den lyser av seg selv.
function part(geometry, tint, glow = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = g.attributes.position.count;
  g.deleteAttribute('uv');
  g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [...tint, glow]).flat(), 4));
  return g;
}

const relic = (kind, at) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uGlow: { value: new THREE.Vector3(...kind.colour) }, uFrom: { value: at }, uReach: { value: kind.reach } },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    attribute vec4 tint; varying vec4 vTint; varying vec3 vWorld, vN;
    void main() { vTint = tint; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform vec3 uGlow, uFrom; uniform float uReach;
    varying vec4 vTint; varying vec3 vWorld, vN;
    ${look.FINISH}
    void main() {
      vec3 n = normalize(vN); vec3 view = vWorld - cameraPosition; float d = length(view); view /= d;
      if (dot(n, view) > 0.0) n = -n;
      float a = texture2D(uNoise, vWorld.xz * 0.11 + vWorld.y * vec2(0.13, 0.07)).r, b = texture2D(uNoise, vWorld.xy * 0.45 + vWorld.zz * 0.31).g;
      n = normalize(n + 0.5 * (vec3(a, b, 1.0 - a) - 0.5));
      vec3 to = uFrom - vWorld; float far = length(to);
      float light = (0.25 + 0.75 * max(dot(n, to / far), 0.0)) * pow(max(1.0 - far / uReach, 0.0), 1.5) * 1.5;
      // Alt du er helt inntil, ser du litt av, og kantene fanger lyset ovenfra.
      float mine = 0.09 * max(dot(n, -view), 0.0) / (1.0 + 0.1 * d * d);
      float rim = pow(1.0 - max(dot(n, -view), 0.0), 3.0);
      vec3 c = vTint.rgb * (0.4 + 0.9 * a) * (0.6 + 0.8 * b) * (uGlow * light + vec3(0.7, 0.9, 1.0) * mine + vec3(0.02, 0.05, 0.07) * max(n.y, 0.0));
      c += uGlow * rim * 0.05 * (0.3 + a) + uGlow * vTint.a * (0.75 + 0.25 * sin(uTime * 0.9 + vWorld.x));
      c *= exp(-pow(d * uFog * 0.72, 1.35));
      gl_FragColor = vec4(finish(c), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Skjelettet av noe som var tjue meter langt. Man kan svømme inn mellom ribbeina.
function whale() {
  const bone = [0.62, 0.6, 0.5];
  const out = [];
  const spine = (k) => new THREE.Vector3(Math.sin(k * 2.4) * 1.6, 4.3 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62) + 0.5, (k - 0.42) * 21);
  for (let i = 0; i < 22; i++) {
    const k = i / 21;
    const p = spine(k);
    const size = 0.34 * (1 - 0.65 * k);
    out.push(part(new THREE.CylinderGeometry(size, size * 1.1, 0.62, 7).rotateX(Math.PI / 2).translate(p.x, p.y, p.z), bone));
    out.push(part(new THREE.BoxGeometry(0.09, 0.9 * (1 - 0.6 * k), 0.24).translate(p.x, p.y + 0.55 * (1 - 0.6 * k), p.z), bone));
  }
  for (let i = 0; i < 9; i++) {
    const p = spine(0.14 + i * 0.058);
    const r = 2.1 + 1.0 * Math.sin((i / 8) * Math.PI);
    for (const s of [-1, 1]) {
      if (i === 6 && s === 1) continue; // ett ribbein er borte
      out.push(part(new THREE.TorusGeometry(r, 0.13, 6, 12, Math.PI * (0.74 - 0.05 * roll(i + s))).rotateZ(Math.PI / 2 + 0.1).scale(s, p.y / (r * 1.0), 1).translate(p.x, p.y - p.y * 0.98, p.z), bone));
    }
  }
  const head = spine(0.02);
  out.push(part(new THREE.SphereGeometry(1, 14, 9).scale(1.35, 0.95, 1.9).translate(head.x, 1.5, head.z - 1.7), bone));
  out.push(part(new THREE.ConeGeometry(0.95, 4.6, 9).rotateX(-Math.PI / 2).scale(1, 0.5, 1).translate(head.x, 1.25, head.z - 4.9), bone));
  for (const s of [-1, 1]) {
    out.push(part(new THREE.CapsuleGeometry(0.17, 4.6, 3, 7).rotateX(Math.PI / 2).rotateY(s * 0.16).translate(head.x + s * 0.75, 0.35, head.z - 4), bone));
    out.push(part(new THREE.SphereGeometry(0.42, 10, 7).translate(head.x + s * 1.1, 1.65, head.z - 2.1), [0.01, 0.01, 0.01], 0.35));
  }
  return out;
}

// Et apehode i stein, ti meter høyt, som noen har laget for lenge siden. Øynene lyser fortsatt.
function idol() {
  const stone = [0.5, 0.52, 0.48];
  const ball = (x, y, z, sx, sy, sz, n = 18) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(sx, sy, sz).translate(x, y, z);
  const out = [
    part(ball(0, 5.4, -0.4, 3.5, 3.9, 3.4, 26), stone),
    part(ball(0, 3.1, 1.9, 2.5, 1.9, 2.0, 22), stone),
    part(ball(0, 6.35, 2.25, 2.55, 0.62, 0.95), stone),
    part(ball(0, 4.45, 3.35, 0.95, 0.55, 0.7), stone),
    part(ball(0, 1.0, 0, 2.7, 1.5, 2.4), stone),
    part(ball(0, 2.25, 3.35, 1.75, 0.5, 0.75), [0.015, 0.012, 0.015]),
    part(ball(0, 1.5, 3.1, 1.9, 0.5, 1.0), stone),
  ];
  for (const s of [-1, 1]) {
    out.push(part(ball(s * 3.75, 5.3, -0.5, 0.55, 1.45, 1.15), stone), part(ball(s * 4.0, 5.3, -0.25, 0.4, 0.95, 0.75), [0.16, 0.16, 0.16]));
    out.push(part(ball(s * 1.2, 5.5, 2.45, 0.78, 0.5, 0.55), [0.02, 0.02, 0.02]), part(ball(s * 1.15, 5.45, 2.83, 0.27, 0.27, 0.2, 10), stone, 1.1));
    out.push(part(ball(s * 0.38, 4.4, 3.98, 0.2, 0.16, 0.16, 8), [0.01, 0.01, 0.01]));
    for (let i = 0; i < 3; i++) out.push(part(new THREE.ConeGeometry(0.17, 0.62, 6).rotateX(Math.PI).translate(s * (0.4 + i * 0.42), 2.35, 3.85 - i * 0.16), stone));
  }
  return out;
}

// En UFO som falt ned for lenge siden.
function wreck() {
  const hull = [0.42, 0.5, 0.52];
  const lathe = (list, n = 34) => new THREE.LatheGeometry(list.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const out = [
    part(lathe([[0, 3], [1.7, 2.8], [2.9, 2.1], [3.3, 1.35], [6, 0.8], [8.2, 0.2], [8.5, 0], [7.8, -0.4], [4.8, -0.9], [2, -1], [0, -1]]), hull),
    part(new THREE.TorusGeometry(3.32, 0.12, 6, 30).rotateX(Math.PI / 2).translate(0, 1.35, 0), hull),
  ];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    out.push(part(new THREE.BoxGeometry(0.5, 0.2, 0.3).translate(8.35, 0.05, 0).rotateY(a), hull, i % 3 === 0 ? 1.3 : i % 3 === 1 ? 0.25 : 0));
    if (i % 2) out.push(part(new THREE.BoxGeometry(4.6, 0.07, 0.07).translate(5.6, 0.98, 0).rotateZ(-0.115).rotateY(a), hull));
  }
  const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12, 0, 0.44));
  return out.map((g) => g.applyMatrix4(tilt).translate(0, 3.1, 0));
}

function gateway() {
  const stone = [0.45, 0.5, 0.5];
  const out = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < (s < 0 ? 7 : 5); i++) out.push(part(new THREE.CylinderGeometry(0.72, 0.76, 1.05, 11).rotateY(roll(i + s) * 3).translate(s * 2.9 + 0.1 * (roll(i * 3 + s) - 0.5), 0.55 + i * 1.07, 0.12 * (roll(i * 5 + s) - 0.5)), stone));
    out.push(part(new THREE.BoxGeometry(2, 0.5, 2).translate(s * 2.9, 0.1, 0), stone));
  }
  out.push(part(new THREE.BoxGeometry(4.4, 1, 1.5).rotateZ(-0.62).translate(-1.6, 6.5, 0), stone));
  out.push(part(new THREE.CylinderGeometry(0.72, 0.72, 2.4, 11).rotateZ(1.5).rotateY(0.7).translate(5.4, 0.5, 2), stone));
  return out;
}

function rocks(bane) {
  const cells = bane.things.filter((t) => ['perle', 'portal', 'bobler'].includes(t.type));
  const out = [];
  for (let i = 0; i < 90; i++) {
    const [x, y] = [2 + 28 * roll(i + 0.1), 2 + 28 * roll(i + 0.7)];
    if (!bane.floorAt(Math.floor(x), Math.floor(y)) || cells.some((t) => Math.hypot(t.x + 0.5 - x, t.y + 0.5 - y) < 2.4)) continue;
    const size = 0.35 + 2.1 * roll(i + 0.4) ** 3;
    const g = new THREE.IcosahedronGeometry(size, 1);
    const { position } = g.attributes;
    for (let k = 0; k < position.count; k++) {
      const [a, b, c] = [position.getX(k), position.getY(k), position.getZ(k)];
      const f = 0.72 + 0.5 * roll(Math.round(a * 50) + Math.round(b * 50) * 3 + Math.round(c * 50) * 7 + i);
      position.setXYZ(k, a * f * 1.25, b * f * 0.8, c * f);
    }
    g.computeVertexNormals();
    out.push(part(g.rotateY(roll(i) * 6).translate(x * CELL, -SEA + size * 0.15, y * CELL), [0.3, 0.33, 0.33]));
  }
  return out;
}

// Stammene under vann er bare tykke sylindre du ikke kan svømme gjennom.
const SOLID = { idol: [[0, 0, 3.7, 9.4], [0, 2.2, 2.2, 5]], gate: [[-2.9, 0, 0.8, 7.5], [2.9, 0, 0.8, 5.4]] };

export function buildDeep(bane) {
  const all = places(bane);
  const out = [];
  const spots = [];
  const set = (kind, parts, at, turn, shift = [0, 0], solid = []) => {
    const mesh = new THREE.Mesh(mergeGeometries(parts), relic(kind, at.clone().add(new THREE.Vector3(...(kind.lamp ?? [0, 1.8, 0])))));
    mesh.position.set(at.x + shift[0], -SEA, at.z + shift[1]);
    mesh.rotation.y = turn;
    out.push(mesh);
    for (const [x, z, r, top] of solid) spots.push({ x: mesh.position.x + x * Math.cos(turn) + z * Math.sin(turn), z: mesh.position.z - x * Math.sin(turn) + z * Math.cos(turn), r, top: -SEA + top });
  };
  const [a, b, c] = all.pearls;
  if (a) set(WHALE, whale(), a.at, 0.5);
  // Hodet ser mot der du kommer fra, og perla ligger foran munnen.
  if (b) set(IDOL, idol(), b.at, -0.75, [Math.sin(-0.75) * -6.6, Math.cos(-0.75) * -6.6], SOLID.idol);
  if (c) set(WRECK, wreck(), c.at, 2.4, [-3.2, -4.4]);
  if (all.gate) set(GATE, gateway(), all.gate.at, 0, [0, -0.6], SOLID.gate);
  const stones = rocks(bane);
  if (stones.length) {
    const mesh = new THREE.Mesh(mergeGeometries(stones), relic(WHALE, new THREE.Vector3(0, 900, 0)));
    out.push(mesh);
  }
  bane.trunks = spots;
  out.push(...swarms(bane, all), moon());
  return out;
}

// Månen over havet, bak drivende skyer. Den er alt du har å styre etter der oppe.
function moon() {
  const at = new THREE.Vector3(...look.MOON).normalize().multiplyScalar(70);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0;
      gl_Position = cameraPosition.y > -0.07 ? projectionMatrix * viewMatrix * vec4(mat3(modelMatrix) * position + cameraPosition + vec3(${at.toArray().map((c) => c.toFixed(2)).join(', ')}), 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float cloud = texture2D(uNoise, vUv * vec2(0.35, 0.7) + vec2(uTime * 0.004, 0.0)).r * 0.65 + texture2D(uNoise, vUv * vec2(0.9, 1.7) - vec2(uTime * 0.006, 0.0)).g * 0.35;
        float disc = smoothstep(0.158, 0.15, r) * (0.65 + 0.5 * texture2D(uNoise, vUv * 1.3 + 0.2).b);
        float halo = 0.2 * pow(max(1.0 - r, 0.0), 2.6);
        vec3 c = vec3(0.62, 0.74, 0.8) * (disc * (0.35 + 0.65 * smoothstep(0.66, 0.45, cloud)) + halo * (0.35 + 1.2 * smoothstep(0.35, 0.7, cloud)));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.lookAt(at.negate());
  mesh.frustumCulled = false;
  return mesh;
}

// --- Fallet ---

// Regn og skyer du faller forbi, så du kjenner farten i magen.
export class Plunge {
  constructor(scene, at) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.copy(at);
    const lines = [];
    for (let i = 0; i < 260; i++) {
      const a = roll(i) * Math.PI * 2;
      const r = 0.9 + 6 * roll(i + 0.3) ** 1.4;
      const y = roll(i + 0.6) * (DROP + 6);
      const long = 0.25 + 0.7 * roll(i + 0.8);
      lines.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * r, y + long, Math.sin(a) * r);
    }
    this.rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: 0x8fc4d8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    const clouds = [];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 2.6 + 4.5 * roll(i + 0.2);
      clouds.push({ place: [Math.cos(a) * r, 2 + (i / 26) * DROP, Math.sin(a) * r, roll(i)], size: [7, 3.2], tint: [0.16, 0.22, 0.26, 0] });
    }
    this.clouds = look.billboards(clouds.map((c) => ({ ...c, place: [c.place[0] + at.x, c.place[1] + at.y, c.place[2] + at.z, c.place[3]] })), cloudLook());
    this.clouds.position.copy(at).negate();
    // Boblene rundt deg når du slår gjennom flaten.
    const seeds = Array.from({ length: 200 * 3 }, () => Math.random());
    this.foam = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3)), new THREE.ShaderMaterial({
      uniforms: { uAge: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uAge; varying float vA;
        void main() {
          float a = position.x * 6.283, r = 0.35 + 2.4 * position.y * (0.4 + uAge * 0.5);
          vec3 p = cameraPosition + vec3(cos(a + uAge) * r, (position.z - 0.65) * 3.5 + uAge * (1.0 + 2.2 * fract(position.x * 9.0)), sin(a + uAge) * r);
          vA = smoothstep(2.6, 0.6, uAge) * smoothstep(0.0, 0.1, uAge) * smoothstep(0.25, 0.7, distance(p, cameraPosition));
          vec4 v = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = clamp((14.0 + 30.0 * fract(position.y * 13.0)) / max(-v.z, 0.3), 2.0, 60.0);
        }`,
      fragmentShader: /* glsl */`
        varying float vA;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
          if (r > 1.0) discard;
          gl_FragColor = vec4(vec3(0.5, 0.85, 0.95) * (0.08 + 0.7 * pow(r, 5.0) + 0.8 * smoothstep(0.3, 0.0, distance(p, vec2(-0.35)))) * vA * 0.7, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.foam.frustumCulled = this.rain.frustumCulled = false;
    this.foam.visible = false;
    this.group.add(this.rain, this.clouds, this.foam);
    scene.add(this.group);
  }

  // age er sekunder siden du traff vannet, eller under 0 mens du faller.
  update(age, height) {
    this.rain.visible = this.clouds.visible = age < 0;
    this.rain.material.opacity = 0.4 * Math.min(1, height / 5);
    this.foam.visible = age >= 0;
    this.foam.material.uniforms.uAge.value = Math.max(0, age);
  }

  dispose() {
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.scene.remove(this.group);
  }
}

// Skyer med eget, svakt lys. Røyken ellers i spillet tar fargen fra tåka, og den er nesten svart her.
const cloudLook = () => new THREE.ShaderMaterial({
  uniforms: look.shared, transparent: true, depthWrite: false,
  vertexShader: /* glsl */`
    uniform float uTime;
    ${look.BILLBOARD}
    void main() {
      vUv = uv; vSeed = place.w; vTint = tint;
      vec3 at = facing(place.xyz, position.xy * size, true);
      vNear = smoothstep(0.6, 3.0, vDist) * smoothstep(26.0, 12.0, vDist);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv; varying vec4 vTint; varying float vSeed, vNear;
    void main() {
      float n = texture2D(uNoise, vUv * vec2(0.6, 0.35) + vSeed * 7.0 + uTime * 0.01).r;
      float a = smoothstep(0.5, 0.05, distance(vUv, vec2(0.5))) * smoothstep(0.3, 0.75, n) * vNear * 0.8;
      gl_FragColor = vec4(vTint.rgb * (0.4 + n), a);
      #include <colorspace_fragment>
    }`,
});

// En tynn søyle av lys som står opp fra hver perle, så du ser hvor du skal helt fra overflaten.
export function beacon(x, z, rgb) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, SEA - 1.5, 14, 1, true).translate(x, -SEA / 2 - 0.4, z), new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uTint: { value: new THREE.Vector3(...rgb) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld, vOut; void main() { vUv = uv; vWorld = position; vOut = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uTint; uniform float uTime, uFog; varying vec2 vUv; varying vec3 vWorld, vOut;
      void main() {
        vec3 to = vWorld - cameraPosition; float d = length(to);
        float thin = pow(abs(dot(normalize(vOut), to / d)), 1.4);
        float ray = 0.35 + texture2D(uNoise, vec2(vUv.x * 2.0, vUv.y * 0.6 - uTime * 0.05)).r;
        gl_FragColor = vec4(uTint * thin * ray * pow(1.0 - vUv.y, 1.2) * smoothstep(0.0, 0.1, vUv.y) * 0.2 * exp(-pow(d * uFog * 0.5, 1.3)) * smoothstep(0.6, 3.0, d), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
export const glowOf = (i) => (KINDS[i] ?? WHALE).colour;
