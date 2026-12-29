// Landskapet utenfor kraftfeltet på gresset: åser som fortsetter der banen slutter, og trær. Man kommer aldri dit.
import * as THREE from 'three';
import { CELL, SIZE } from './bane.js';
import { dusk } from './lys.js';
import * as look from './flater.js';
import { roll } from './smaatt.js';

const [LOW, HIGH] = [CELL, (SIZE - 2) * CELL]; // så langt går banen
const WIDE = 52;                               // og så langt går landskapet utenfor
const TREES = 110;

const outside = (x, z) => Math.hypot(Math.max(LOW - x, 0, x - HIGH), Math.max(LOW - z, 0, z - HIGH));

export function heightAt(bane, x, z) {
  const clamp = (v) => Math.min(HIGH - 0.01, Math.max(LOW + 0.01, v));
  const out = outside(x, z);
  const hills = 5.5 + 3 * Math.sin(x * 0.075 + 1) + 2.6 * Math.sin(z * 0.066 + x * 0.03 + 2);
  return bane.groundAt(clamp(x), clamp(z)) * Math.max(0, 1 - out / 14) + hills * THREE.MathUtils.smoothstep(out, 2, 34);
}

// Bakken legges i de samme delene som resten av gresset.
export function country(parts, bane, material) {
  const steps = [];
  for (let v = LOW - WIDE; v < LOW; v += 4) steps.push(v);
  for (let v = LOW; v <= HIGH; v += 2) steps.push(v);
  for (let v = HIGH + 4; v <= HIGH + WIDE; v += 4) steps.push(v);
  const part = parts.get(material, -99, -99);
  const n = steps.length;
  for (const z of steps) for (const x of steps) {
    const e = 1;
    const normal = new THREE.Vector3(heightAt(bane, x - e, z) - heightAt(bane, x + e, z), 2 * e, heightAt(bane, x, z - e) - heightAt(bane, x, z + e)).normalize();
    const light = new Float32Array(10);
    light.set(dusk(normal.x, normal.y, normal.z));
    parts.point(part, [x, heightAt(bane, x, z) - (outside(x, z) ? 0 : 0.02), z], [x / 2.6, z / 2.6], light, 1);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (outside((steps[i] + steps[i + 1]) / 2, (steps[j] + steps[j + 1]) / 2) === 0 && !(bane.filled && !bane.floorAt(Math.floor(steps[i] / CELL + 0.5), Math.floor(steps[j] / CELL + 0.5)))) continue;
    const k = j * n + i;
    part.index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  }
}

const SHAPE = /* glsl */`
  attribute vec4 at; attribute float high;
  uniform float uTime;
  vec3 stand() {
    vec3 p = position * vec3(high * 0.684, high, high * 0.684);
    float c = cos(at.w * 6.283), s = sin(at.w * 6.283);
    p.xz = mat2(c, s, -s, c) * p.xz;
    p.xz += position.y * position.y * 0.12 * vec2(sin(uTime * 0.8 + at.x), cos(uTime * 0.63 + at.z));
    return at.xyz + p;
  }`;

// To kort i kryss for hvert tre.
export function trees(bane, map) {
  const cards = look.join([0, 1].map((i) => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(i * Math.PI / 2)));
  const g = new THREE.InstancedBufferGeometry();
  g.index = cards.index;
  for (const name of ['position', 'uv']) g.setAttribute(name, cards.attributes[name]);
  const [at, high] = [[], []];
  for (let i = 0; i < TREES * 6 && high.length < TREES; i++) {
    // De står i små lunder, og noen få står alene nær gjerdet.
    const lund = i % 5 ? Math.floor(i / 9) : i + 500;
    const [x, z] = [roll(lund * 2 + 0.7), roll(lund * 2 + 5.1)].map((r, k) => LOW - WIDE + r * (HIGH - LOW + 2 * WIDE) + (roll(i * 3 + k * 1.9) - 0.5) * 11);
    const out = outside(x, z);
    if (out < 2.6 || out > WIDE - 6) continue;
    at.push(x, heightAt(bane, x, z) - 0.15, z, roll(i + 0.37));
    high.push(5.5 + 5.5 * roll(i + 0.91));
  }
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  g.setAttribute('high', new THREE.InstancedBufferAttribute(new Float32Array(high), 1));
  g.instanceCount = high.length;
  const uniforms = { ...look.shared, uMap: { value: map } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${SHAPE}
      varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
      void main() { vUv = uv; vSeed = at.w; vWorld = stand(); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform float uDay, uLow; uniform vec3 uDaylight;
      varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
      ${look.SUN}
      ${look.FINISH}
      void main() {
        vec4 t = texture2D(uMap, vUv);
        if (t.a < 0.42) discard;
        float away = distance(vWorld, cameraPosition), leaf = smoothstep(0.0, 0.06, t.g - t.r);
        vec3 c = t.rgb * mix(vec3(1.0), mix(vec3(1.5, 1.45, 0.7), vec3(1.7, 1.2, 0.6), fract(vSeed * 7.0)), leaf) * 0.62;
        // Kronen er lysest øverst mot sola, og lyset skinner gjennom når du ser mot den.
        vec2 crown = (vUv - vec2(0.5, 0.68)) / vec2(0.5, 0.34);
        float top = 0.5 + 0.5 * clamp(crown.y + 0.3, -1.0, 1.0), behind = pow(max(dot((vWorld - cameraPosition) / away, uSunWay), 0.0), 3.0);
        vec3 light = uDaylight * (0.25 + 0.55 * top) * mix(1.0, 1.35, uDay);
        c = c * light + t.rgb * leaf * behind * uDay * vec3(0.6, 0.55, 0.1) * (0.3 + 0.7 * top) * (1.0 - smoothstep(0.55, 0.8, uLow));
        vec3 haze = mix(uFogColour * 0.05, vec3(0.075, 0.1, 0.092) + vec3(0.17, 0.1, 0.035) * behind, uDay);
        c = mix(c, haze, fogAmount(away));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  // Det samme treet sett fra sola.
  mesh.userData.shadow = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, colorWrite: false,
    vertexShader: `${SHAPE} varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(stand(), 1.0); }`,
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main() { if (texture2D(uMap, vUv).a < 0.4) discard; gl_FragColor = vec4(1.0); }',
  });
  return mesh;
}
