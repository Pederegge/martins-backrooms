// Det som henger på nattehimmelen over tretoppene: planetene, og kometene som glir forbi med lang hale.
// Alt er flate ruter helt bakerst, tegnet i ett kall. Stjernene, Melkeveien og nordlyset ligger i villstoff.js og kronehimmel.js.
import * as THREE from 'three';
import { shared } from './flater.js';
import { air } from './ruinlys.js';
import { night } from './villstoff.js';

// [veien dit, hvor stor, hva slags, hvor skjevt den står]. 0 er kjempen med ringene, 1 er den rosa med gullstriper og et stort uvær, 2 er den røde, og 3 er den lilla med striper.
// Ingen av dem skal være blå med land og skyer. Da ser det ut som jorda, og den står vi jo på.
const PLANETS = [
  [[-0.5, 0.36, -0.78], 0.6, 0, 0.42],
  [[0.93, 0.5, -0.12], 0.2, 1, 0.2],
  [[0.02, 0.74, -0.66], 0.085, 2, 0],
  [[-0.36, 0.4, 0.84], 0.4, 3, -0.3],
  [[0.75, 0.62, 0.62], 0.075, 2, 0.5],
];
// Kometene: der de kommer inn, og der de blir borte. Hver av dem kommer en gang i runden, så det er alltid en ny på vei.
export const COMETS = { every: 54, long: 17, ways: [[[-0.95, 0.5, -0.35], [0.5, 0.36, -0.85]], [[0.9, 0.75, 0.1], [-0.25, 0.3, -0.9]], [[0.3, 0.8, 0.6], [-0.9, 0.32, -0.3]]] };

// Hvor mye av en komet man ser nå, fra 0 til 1.
export function passing(time) {
  const t = (time % (COMETS.every / COMETS.ways.length)) / COMETS.long;
  return t < 1 ? Math.sin(Math.PI * t) : 0;
}

export function wonders() {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  const [spot, goal] = [[], []];
  const unit = (v) => new THREE.Vector3(...v).normalize().toArray();
  for (const [way, size, kind, lean] of PLANETS) { spot.push(...unit(way), kind); goal.push(size, lean, 0, 0); }
  COMETS.ways.forEach(([from, to], i) => { spot.push(...unit(from), 10 + i); goal.push(...unit(to), 0); });
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spot), 4));
  g.setAttribute('goal', new THREE.InstancedBufferAttribute(new Float32Array(goal), 4));
  g.instanceCount = spot.length / 4;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNight: night, uNoise: shared.uNoise }, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 spot, goal; uniform float uTime, uNight; varying vec2 vAt; flat varying float vKind; varying float vLit;
      void main() {
        vec3 at = spot.xyz, right, up; vec2 size = vec2(goal.x);
        vKind = spot.w; vLit = smoothstep(0.25, 1.0, uNight); vAt = position.xy * 2.0;
        if (vKind > 9.0) {
          // Hodet er ved vAt.x = 0.78, og halen ligger bak.
          float t = (mod(uTime, ${COMETS.every.toFixed(1)}) - (vKind - 10.0) * ${(COMETS.every / COMETS.ways.length).toFixed(1)}) / ${COMETS.long.toFixed(1)};
          vec3 go = goal.xyz;
          vLit *= step(0.0, t) * step(t, 1.0) * smoothstep(0.0, 0.16, t) * smoothstep(1.0, 0.8, t);
          at = normalize(mix(at, go, clamp(t, 0.0, 1.0)));
          right = normalize(go - spot.xyz); right = normalize(right - at * dot(right, at)); up = cross(right, at);
          size = vec2(0.75, 0.13);
          at -= right * 0.29;
        } else {
          right = normalize(cross(at, vec3(0.0, 1.0, 0.01))); up = cross(right, at);
          float c = cos(goal.y), s = sin(goal.y); vec3 r = right;
          right = r * c + up * s; up = up * c - r * s;
        }
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(at + right * position.x * size.x + up * position.y * size.y, 1.0);
        gl_Position = vLit > 0.004 ? p.xyww : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uDim; varying vec2 vAt; flat varying float vKind; varying float vLit;
      const vec3 SUN = vec3(0.62, 0.42, 0.66);
      void main() {
        vec3 c = vec3(0.0); float a = 0.0; // a er hvor mye den dekker det som er bak
        if (vKind > 9.0) {
          float back = 0.78 - vAt.x, wide = 0.06 + 0.6 * clamp(back / 1.8, 0.0, 1.0), y = abs(vAt.y) / wide;
          float wisp = 0.55 + 0.75 * texture2D(uNoise, vec2(back * 0.22 - uTime * 0.05, vAt.y * 0.3 + vKind)).r;
          float tail = step(0.0, back) * exp(-back * 1.9) * exp(-y * y * 2.6) * wisp * smoothstep(1.9, 1.3, back);
          float r = length(vec2(back, vAt.y * 0.173) * 24.0), head = 1.6 * exp(-r * r * 2.2) + 0.5 * exp(-r * 1.4);
          c = mix(vec3(0.25, 0.75, 1.0), vec3(0.65, 0.4, 1.0), clamp(back * 0.75, 0.0, 1.0)) * tail * 0.85 + vec3(0.85, 1.0, 1.0) * head;
          c *= smoothstep(1.0, 0.6, abs(vAt.y)) * smoothstep(1.0, 0.9, vAt.x);
        } else {
          float R = vKind < 0.5 ? 0.4 : 0.8, r = length(vAt) / R;
          float edge = fwidth(r) * 1.2, disc = smoothstep(1.0 + edge, 1.0 - edge, r);
          vec3 n = vec3(vAt / R, sqrt(max(0.0, 1.0 - r * r)));
          float day = smoothstep(-0.12, 0.75, dot(n, SUN)), lat = n.y, turn = atan(n.x, n.z + 0.001) * 0.16 + uTime * 0.0012;
          float swirl = texture2D(uNoise, vec2(turn, lat * 0.22 + vKind * 0.31)).r - 0.5;
          vec3 skin, rim;
          if (vKind < 0.5) {
            float band = texture2D(uNoise, vec2(0.13 + turn * 0.12, lat * 0.62 + swirl * 0.1)).g;
            skin = mix(vec3(0.62, 0.28, 0.17), vec3(1.0, 0.78, 0.48), smoothstep(0.36, 0.62, band)); rim = vec3(1.0, 0.55, 0.3);
          } else if (vKind < 1.5) {
            vec2 eye = (n.xy - vec2(0.2, -0.22)) * vec2(1.0, 1.9); float storm = smoothstep(0.34, 0.1, length(eye));
            float band = texture2D(uNoise, vec2(0.31 + turn * 0.1, lat * 0.8 + swirl * 0.1 + storm * 0.12)).g;
            skin = mix(vec3(0.75, 0.16, 0.3), vec3(1.0, 0.74, 0.42), smoothstep(0.36, 0.62, band));
            skin = mix(skin, vec3(1.0, 0.9, 0.78), storm * (0.55 + 0.45 * sin(length(eye) * 42.0))); rim = vec3(1.0, 0.5, 0.6);
          } else if (vKind < 2.5) { skin = mix(vec3(0.5, 0.15, 0.08), vec3(0.95, 0.45, 0.25), 0.5 + swirl * 3.0); rim = vec3(1.0, 0.4, 0.2); }
          else {
            float band = texture2D(uNoise, vec2(0.6 + turn * 0.12, lat * 0.5 + swirl * 0.14)).g;
            skin = mix(vec3(0.24, 0.12, 0.5), vec3(0.85, 0.45, 0.8), smoothstep(0.38, 0.62, band)); rim = vec3(0.7, 0.4, 1.0);
          }
          c = (skin * (0.035 + 0.8 * day) + rim * pow(1.0 - n.z, 3.0) * (0.1 + 0.7 * day)) * disc; a = disc;
          float out_ = max(r - 1.0, 0.0);
          c += rim * 0.2 * exp(-out_ * 9.0) * (1.0 - disc) * smoothstep(1.0 / R, 0.8 / R, r);
          if (vKind < 0.5) {
            // Ringene er flate rundt den. Den fremste halvdelen ligger foran kloden, og kloden kaster skygge på den bakre.
            vec2 q = vec2(vAt.x, vAt.y / 0.24); float d = length(q), w = fwidth(d);
            float on = smoothstep(0.54 - w, 0.54 + w, d) * smoothstep(0.97 + w, 0.97 - w, d);
            on *= 0.25 + 0.75 * smoothstep(0.34, 0.6, texture2D(uNoise, vec2(d * 1.4, 0.37)).r); on *= 1.0 - 0.85 * smoothstep(0.03, 0.012, abs(d - 0.8));
            on *= q.y < 0.0 ? 1.0 : 1.0 - disc;
            float shade = q.y > 0.0 ? 1.0 - 0.8 * smoothstep(0.1, 0.0, abs(vAt.x + 0.26) - 0.16) : 1.0;
            c = mix(c, vec3(1.0, 0.8, 0.6) * (0.35 + 0.35 * smoothstep(0.5, 0.95, d)) * shade, on * 0.88); a = max(a, on * 0.7);
          }
        }
        gl_FragColor = vec4(c * uDim, a) * vLit;
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // foran stjernene, og bak alt annet man ser gjennom
  return mesh;
}
