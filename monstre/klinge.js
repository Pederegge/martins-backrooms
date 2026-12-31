// Metallet, speilingen og byggesettet (Kit) som våpnene, armbåndet og pynten deler. Selve sverdet er i storsverd.js.
import * as THREE from 'three';
import { AROUND, AROUND_UNIFORMS } from '../verden/flater.js';

export const NOISE = /* glsl */`
  float rand(float n) { return fract(sin(n * 91.7) * 43758.5); }
  float wave(float x, float seed) { float i = floor(x), f = fract(x); return mix(rand(i + seed), rand(i + 1.0 + seed), f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0; }
  float rand2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(rand2(i), rand2(i + vec2(1, 0)), f.x), mix(rand2(i + vec2(0, 1)), rand2(i + 1.0), f.x), f.y); }
`;
// Metallet speiler et tenkt rom: mørkt under, lys ovenfra og en kald stripe fra siden. Oppå det kommer det som er rundt deg på ordentlig.
export const MIRROR_UNIFORMS = AROUND_UNIFORMS;
export const MIRROR = /* glsl */`
  ${AROUND}
  vec3 room(vec3 r) {
    vec3 c = mix(vec3(0.03, 0.035, 0.04), vec3(0.34, 0.37, 0.40), smoothstep(-0.25, 0.9, r.y));
    c += vec3(1.0, 0.93, 0.82) * 1.5 * pow(max(dot(r, normalize(vec3(0.35, 0.8, 0.45))), 0.0), 18.0);
    c += vec3(0.45, 0.65, 0.85) * 0.7 * pow(max(dot(r, normalize(vec3(-0.85, 0.25, -0.3))), 0.0), 10.0);
    return c * (1.0 - 0.45 * uAroundOn) + around(r, 0.22) * 1.5;
  }
`;

export const BRONZE = [0.48, 0.25, 0.10];
export const DARK = [0.10, 0.10, 0.12];
export const GRIP = [0.05, 0.04, 0.045];
export const COPPER = [0.85, 0.36, 0.14];
export const STEEL = [0.55, 0.56, 0.58];

// --- Bygging: mange små former blir til én, så hele hjaltet tegnes i én omgang ---

export class Kit {
  constructor() { this.position = []; this.normal = []; this.tint = []; }

  // shade gir hvor mørkt det er i hvert punkt, sett fra selve formen.
  add(geometry, tint, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, shade = () => 1 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const place = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3().setScalar(1).multiply(Array.isArray(size) ? new THREE.Vector3(...size) : new THREE.Vector3(size, size, size)));
    const { position, normal } = g.attributes;
    const p = new THREE.Vector3();
    const around = new THREE.Matrix3().getNormalMatrix(place);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const k = shade(p);
      this.tint.push(tint[0] * k, tint[1] * k, tint[2] * k);
      p.applyMatrix4(place);
      this.position.push(p.x, p.y, p.z);
      p.fromBufferAttribute(normal, i).applyMatrix3(around).normalize();
      this.normal.push(p.x, p.y, p.z);
    }
    return this;
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 3));
    return new THREE.Mesh(g, material);
  }
}

export const lathe = (rows, parts = 14) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), parts);

const VERTEX = /* glsl */`
  varying vec3 vN, vWorld;
  void place() {
    vN = mat3(modelMatrix) * normal;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// Metallet på hjaltet og delene. tint er fargen, og glow gjør det lysende.
export function metal(uniforms, glow = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { ...MIRROR_UNIFORMS, ...uniforms, uGlow: { value: glow } },
    vertexShader: `attribute vec3 tint; varying vec3 vTint, vAt; ${VERTEX} void main() { vTint = tint; vAt = position; place(); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uPower, uFlash, uGlow; uniform vec3 uColour; varying vec3 vTint, vAt, vN, vWorld; ${NOISE} ${MIRROR}
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld);
        float worn = cloud(vAt.xy * 260.0 + vAt.z * 190.0);
        vec3 c = vTint * room(reflect(-view, n)) * (1.1 + 0.8 * worn) + vTint * (0.10 + 0.10 * n.y);
        c += uColour * (uGlow + uFlash * 0.3) * (0.7 + 0.3 * sin(uTime * 3.0 - vAt.y * 40.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
