// Tankene på romskipet: en kropp som sover i væske, bak buet glass. Kroppen er det vanlige monsteret, krøket sammen og gjort enklere,
// så alle tankene på banen tegnes i tre omganger: væsken bak, kroppene og glasset foran. Går du nær, åpner det øynene.
import * as THREE from 'three';
import { clone } from '../vendor/utils/SkeletonUtils.js';
import { loadFigure } from '../monstre/figur.js';
import * as look from './flater.js';

const FILE = './figurer/monster.glb'; // den er alltid hentet fra før
export const [RADIUS, LOW, HIGH] = [0.56, 0.33, 2.57]; // glasset, i meter
const [TALL, WIDE] = [1.8, 0.47]; // så stor kan kroppen være
const GRAIN = 0.026; // punkter som er nærmere hverandre enn dette, slås sammen
// Hvordan den er krøket sammen, i radianer.
const POSE = { Rygg: [0.22, 0, 0], Bryst: [0.3, 0, 0.04], Hode: [0.5, 0.12, 0.08] };
// Og hvilken vei armene peker, sett fra den selv. Den holder dem inntil brystet.
const ARMS = [['Overarm', 'Underarm', [0.22, -1, 0.12]], ['Underarm', 'Hånd', [-0.42, 0.25, 0.8]]];

// Lokk og fot i metall, med ringer og kanter. Hver ring er for seg, så kantene blir skarpe.
const turned = (points) => look.join(points.slice(1).map((p, i) => new THREE.LatheGeometry([points[i], p].map(([r, y]) => new THREE.Vector2(r, y)), 32)));
export const foot = () => turned([[0.8, 0], [0.8, 0.09], [0.74, 0.12], [0.7, 0.25], [0.64, 0.27], [0.64, 0.35], [0.5, 0.36]]);
export const lid = () => turned([[0.5, 2.54], [0.64, 2.55], [0.64, 2.63], [0.7, 2.65], [0.7, 2.78], [0.5, 2.9], [0.22, 2.94], [0.22, 3.0], [0.15, 3.02], [0.15, 4.2]]);

export function instanced(from, items) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = from.index;
  for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.place)), 4));
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.tint.slice(0, 3))), 3));
  g.instanceCount = items.length;
  return g;
}

export const mesh = (geometry, material, order = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.frustumCulled = false;
  m.renderOrder = order;
  return m;
};

// Dreier en knokkel så den neste ligger i retningen way.
export function point(bones, from, to, way) {
  const [a, b] = [bones[from], bones[to]];
  if (!a || !b) return;
  const now = b.getWorldPosition(new THREE.Vector3()).sub(a.getWorldPosition(new THREE.Vector3())).normalize();
  const over = a.parent.getWorldQuaternion(new THREE.Quaternion());
  a.quaternion.premultiply(over.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(now, way)).multiply(over));
  a.updateWorldMatrix(true, true);
}

// Kroppen slik den henger, som én form uten knokler. eye er 1 på øynene og -1 på slangen.
export function asleep(file) {
  const root = clone(file.scene);
  root.position.set(0, 0, 0);
  root.traverse((o) => { const turn = o.isBone && (POSE[o.name] ?? POSE[o.userData.name]); if (turn) o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn))); });
  root.updateMatrixWorld(true);
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  for (const side of ['L', 'R']) for (const [from, to, [x, y, z]] of ARMS) point(bones, `${from}${side}`, `${to}${side}`, new THREE.Vector3(side === 'L' ? x : -x, y, z).normalize());
  const [position, uv, eye, index] = [[], [], [], []];
  const p = new THREE.Vector3();
  let map = null;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || o.name.startsWith('Tenner')) return;
    const glows = o.name.startsWith('Pupiller') ? 1 : 0;
    const material = o.userData.original?.isMaterial ? o.userData.original : o.material;
    if (!glows) map ??= material.map;
    const { position: at, uv: spot } = o.geometry.attributes;
    const found = new Map();
    const to = [];
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i);
      o.applyBoneTransform(i, p);
      p.applyMatrix4(o.matrixWorld);
      const [u, v] = [spot.getX(i), spot.getY(i)];
      const key = glows ? i : [p.x / GRAIN, p.y / GRAIN, p.z / GRAIN, u * 12, v * 12].map(Math.round).join();
      if (!found.has(key)) { found.set(key, position.length / 3); position.push(p.x, p.y, p.z); uv.push(u, v); eye.push(glows); }
      to.push(found.get(key));
    }
    const list = o.geometry.index;
    for (let i = 0; i < list.count; i += 3) {
      const [a, b, c] = [to[list.getX(i)], to[list.getX(i + 1)], to[list.getX(i + 2)]];
      if (a !== b && b !== c && a !== c) index.push(a, b, c);
    }
  });
  // Slangen fra lokket til nakken.
  const { min: low, max: high } = new THREE.Box3().setFromArray(position);
  const size = Math.min(TALL / (high.y - low.y), WIDE * 2 / Math.max(high.x - low.x, high.z - low.z));
  const neck = (bones.Hode ?? root).getWorldPosition(new THREE.Vector3());
  const way = [[0, 0, 0.02], [0.02, 0.1, -0.16], [0.05, 0.4, -0.2], [-0.03, 0.75, -0.06], [0, 1.3, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z).divideScalar(size).add(neck));
  const hose = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), 20, 0.022 / size, 7);
  index.push(...[...hose.index.array].map((i) => i + position.length / 3));
  position.push(...hose.attributes.position.array);
  uv.push(...hose.attributes.uv.array);
  eye.push(...Array(hose.attributes.position.count).fill(-1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('eye', new THREE.Float32BufferAttribute(eye, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  g.translate(-(low.x + high.x) / 2, -(low.y + high.y) / 2, -(low.z + high.z) / 2).scale(size, size, size);
  return { geometry: g, map };
}

export const PARTS = /* glsl */`
  attribute vec4 place; attribute vec3 tint;
  varying vec3 vWorld, vN, vTint, vMid; varying float vSeed;`;

// Væsken bak kroppen, malt på innsiden av tanken: lys nedenfra, og noe grumsete som driver.
export const behind = () => new THREE.ShaderMaterial({
  uniforms: look.shared, side: THREE.BackSide,
  vertexShader: /* glsl */`
    ${PARTS}
    void main() {
      vTint = tint; vSeed = place.w; vN = normal; vMid = place.xyz;
      vWorld = position + place.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; varying vec3 vWorld, vN, vTint, vMid; varying float vSeed;
    ${look.FINISH}
    void main() {
      vec3 away = vWorld - cameraPosition; float far = length(away);
      float deep = max(dot(normalize(vN.xz), normalize(away.xz)), 0.0); // 1 midt i tanken, 0 ved kanten
      float h = (vWorld.y - vMid.y) / 1.12;
      float t = uTime + vSeed * 50.0;
      float murk = texture2D(uNoise, vec2(vN.x + vN.z, h) * vec2(0.22, 0.3) + vec2(vSeed, -t * 0.012)).r;
      float light = 0.1 + 0.5 * pow(smoothstep(1.1, -1.1, h), 2.0) + 0.2 * smoothstep(0.6, 1.05, h);
      vec3 c = vTint * light * (0.35 + 0.65 * deep) * (0.45 + 0.9 * murk);
      if (abs(vN.y) > 0.5) { // lampa i foten under en rist, og lokket
        vec2 q = vWorld.xz - vMid.xz;
        float r = length(q), bars = smoothstep(0.25, 0.4, abs(fract(q.x * 9.0) - 0.5)) * smoothstep(0.5, 0.47, r);
        c = vN.y < 0.0 ? mix(vTint, vec3(1.0), 0.25) * (0.12 + 0.75 * bars * smoothstep(0.62, 0.1, r)) : vTint * 0.12 * smoothstep(0.6, 0.2, abs(r - 0.3));
      }
      c = mix(c, uFogColour * vTint * 0.3, 0.7 * fogAmount(far));
      gl_FragColor = vec4(finish(c, vWorld, vTint * 0.4), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Uten bilde har formen fargen i punktene, se frossen i studioting.js.
export const body = (map) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uMap: { value: map } }, side: THREE.DoubleSide, defines: map ? {} : { PAINTED: '' },
  vertexShader: /* glsl */`
    ${PARTS}
    attribute float eye; uniform float uTime; varying vec2 vUv; varying float vEye;
    #ifdef PAINTED
      attribute vec3 color; varying vec3 vSkin;
    #endif
    void main() {
      #ifdef PAINTED
        vSkin = color;
      #endif
      vUv = uv; vEye = eye; vTint = tint; vSeed = place.w; vMid = place.xyz;
      float t = uTime + vSeed * 50.0;
      // Den driver sakte rundt og opp og ned, og det nederste henger etter.
      float turn = vSeed * 6.283 + 0.35 * sin(t * 0.13) + 0.12 * sin(t * 0.4 - position.y * 1.6);
      vec3 p = position;
      p.xz += 0.018 * vec2(sin(t * 0.7 + p.y * 4.0), cos(t * 0.6 + p.y * 3.0)) * (1.0 - p.y);
      p *= 1.0 + 0.012 * sin(t * 1.1); // den puster
      mat2 r = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
      p.xz = r * p.xz; vN = normal; vN.xz = r * vN.xz;
      p.y += 0.05 * sin(t * 0.31) - 0.02;
      // Væsken og det buede glasset gjør den bredere enn den er.
      vec2 way = normalize(place.xz - cameraPosition.xz), side = vec2(-way.y, way.x);
      p.xz += side * dot(p.xz, side) * 0.16;
      vWorld = p + place.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uMap, uNoise; varying vec3 vWorld, vN, vTint, vMid; varying vec2 vUv; varying float vSeed, vEye;
    #ifdef PAINTED
      varying vec3 vSkin;
    #endif
    ${look.FINISH}
    void main() {
      vec3 away = vWorld - cameraPosition; float far = length(away); vec3 view = away / far;
      vec3 n = normalize(vN); if (dot(n, view) > 0.0) n = -n;
      float t = uTime + vSeed * 50.0;
      #ifdef PAINTED
        vec3 skin = vSkin;
      #else
        vec3 skin = texture2D(uMap, vUv).rgb;
      #endif
      if (vEye < -0.5) skin = vec3(0.05) * (0.6 + 0.4 * step(0.3, fract(vUv.x * 40.0)));
      skin = mix(vec3(dot(skin, vec3(0.35, 0.5, 0.15))), skin, 0.45); // blek av å ligge i vann
      #ifdef PAINTED
        skin = mix(vSkin, skin, 0.35) * 1.7; // i kontrollrommet løper du forbi, så her må du kjenne dem igjen med en gang
      #endif
      float edge = 1.0 - max(-dot(n, view), 0.0);
      // Lampa i foten, et svakere lys i lokket, og væsken som skinner rundt kanten.
      float under = max(0.0, 0.35 - n.y) * (0.5 - 0.32 * (vWorld.y - vMid.y));
      vec3 lit = mix(vTint, vec3(1.0), 0.3) * (under * 1.5 + 0.55 * max(n.y, 0.0) + 0.16);
      vec3 c = skin * lit + vTint * (0.16 * edge * edge + 0.1 * edge * edge * edge * edge);
      // Lyset fra overflaten danser over huden.
      float dance = texture2D(uNoise, vWorld.xz * 0.9 + n.xz * 0.2 + t * vec2(0.03, 0.021)).r;
      c *= 0.75 + 0.6 * smoothstep(0.45, 0.65, dance);
      // Jo lenger inn i væsken, jo mer forsvinner den.
      float deep = clamp(dot(vWorld.xz - vMid.xz, normalize(view.xz)) + 0.45, 0.0, 1.0);
      #ifdef PAINTED
        deep *= 0.45;
      #endif
      c = mix(c, vTint * 0.13, 0.12 + 0.55 * deep);
      float open = smoothstep(4.5, 2.6, length(cameraPosition.xz - vMid.xz)) * smoothstep(0.0, 0.03, abs(fract(t * 0.17) - 0.5));
      c = mix(c, mix(vec3(0.01), vec3(1.5, 0.85, 0.25), open), max(vEye, 0.0));
      c = mix(c, uFogColour * vTint * 0.3, 0.7 * fogAmount(far));
      gl_FragColor = vec4(finish(c, vWorld, vTint * 0.4), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Glasset foran: litt av væsken, bobler som stiger, og rommet som speiler seg, mest i kanten.
export const glass = () => new THREE.ShaderMaterial({
  uniforms: look.shared, transparent: true, depthWrite: false,
  vertexShader: /* glsl */`
    ${PARTS}
    varying vec2 vUv;
    void main() {
      vUv = uv; vTint = tint; vSeed = place.w; vN = normal; vMid = place.xyz;
      vWorld = position + place.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; varying vec3 vWorld, vN, vTint, vMid; varying vec2 vUv; varying float vSeed;
    ${look.FINISH}
    ${look.AROUND}
    float bubbles(vec2 p, float size) {
      vec2 id = floor(p); vec2 at = fract(p) - 0.5;
      vec2 r = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1))) + vSeed * 9.0) * 437.5);
      at -= (r - 0.5) * 0.6;
      float d = length(at), wide = size * (0.4 + 0.6 * r.y);
      return step(0.8, r.x) * (smoothstep(wide, wide * 0.8, d) * smoothstep(wide * 0.45, wide, d) + 0.8 * smoothstep(wide * 0.4, 0.0, length(at + wide * vec2(0.35, -0.35))));
    }
    void main() {
      vec3 away = vWorld - cameraPosition; float far = length(away); vec3 view = away / far;
      vec3 n = normalize(vN);
      float facing = max(-dot(n, normalize(vec3(view.x, 0.0, view.z))), 0.0);
      float edge = pow(1.0 - facing, 3.0);
      float t = uTime + vSeed * 50.0;
      float h = (vWorld.y - vMid.y) / 1.12;
      float haze = 0.14 + 0.12 * texture2D(uNoise, vUv * vec2(2.0, 0.5) + vec2(vSeed, -t * 0.02)).r;
      vec3 c = vTint * (0.07 + 0.2 * smoothstep(0.4, -1.0, h));
      float alpha = haze + 0.45 * edge;
      if (far < 14.0) {
        float b = bubbles(vec2(vUv.x * 30.0 + 0.2 * sin(t + h * 6.0), h * 9.0 - t * 1.1), 0.13) + 0.6 * bubbles(vec2(vUv.x * 52.0 + 7.0, h * 17.0 - t * 1.7), 0.17);
        b *= smoothstep(14.0, 9.0, far) * smoothstep(0.0, 0.3, facing);
        c += mix(vTint, vec3(1.0), 0.4) * b * 0.35; alpha += 0.35 * b;
      }
      vec3 shine = around(reflect(view, n), 0.12) * (0.1 + 0.9 * edge);
      // Kondens og fingermerker nederst og øverst.
      float wet = smoothstep(0.5, 0.75, texture2D(uNoise, vUv * vec2(5.0, 2.2) + vSeed).g) * smoothstep(0.55, 1.0, abs(h));
      c += vTint * 0.12 * wet; alpha += 0.2 * wet;
      c = mix(c, uFogColour * vTint * 0.3, 0.7 * fogAmount(far));
      gl_FragColor = vec4(finish(c + shine), clamp(alpha + dot(shine, vec3(0.5)), 0.0, 0.95));
      #include <colorspace_fragment>
    }`,
});

// items er { place: [x, y, z, tilfeldig tall], tint }, med y midt i glasset. Svarer med formene. Kroppene kommer når figuren er hentet.
export function buildTanks(items) {
  const tube = new THREE.CylinderGeometry(RADIUS, RADIUS, HIGH - LOW, 32, 1);
  const pane = new THREE.CylinderGeometry(RADIUS, RADIUS, HIGH - LOW, 32, 1, true);
  const bodies = new THREE.Group();
  loadFigure(FILE).then((file) => {
    const { geometry, map } = asleep(file);
    bodies.add(mesh(instanced(geometry, items), body(map)));
  }).catch(console.error); // uten kropp er det bare væske i tankene
  return [mesh(instanced(tube, items), behind()), bodies, mesh(instanced(pane, items), glass(), 1)];
}
