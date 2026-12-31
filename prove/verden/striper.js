// Brede lysstriper fra sterke lys, slik en anamorfisk filmlinse gir. Alle stripene fra samme ting tegnes i ett.
// De er lys som ligger i rommet, ikke noe som legges over bildet. Derfor er de like for begge øyne, og det som står foran, dekker dem.
import * as THREE from 'three';
import { shared } from './flater.js';

// Stripa ligger vannrett for deg uansett hvor du ser, også når lyset er rett over hodet. Målene er vinkler, så den er like lang på avstand.
export const STREAK = /* glsl */`
  vec3 streak(vec3 at, vec2 corner, vec2 size) {
    vec3 way = at - cameraPosition; float far = length(way); way /= max(far, 1e-3);
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-5, 0.0, 0.0));
    vec3 up = normalize(cross(right, way) + vec3(0.0, 1e-5, 0.0));
    return at + (right * corner.x * size.x + up * corner.y * size.y) * far;
  }
  // Svakest når lyset er helt i kanten av det du ser.
  float streakSeen(vec3 at) { return smoothstep(0.15, 0.75, dot(normalize(at - cameraPosition), -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]))); }`;
// p går fra -1 til 1 begge veier. Midten er nesten hvit, og endene har fargen.
export const STREAK_LIGHT = /* glsl */`
  vec3 streakLight(vec2 p, vec3 tint) {
    float out_ = max(1.0 - abs(p.x), 0.0);
    float y = p.y / mix(0.1, 0.24, out_ * out_);
    float line = exp(-y * y) * out_ * (0.4 + 0.6 * out_ * out_);
    float wide = exp(-p.y * p.y * 7.0) * pow(out_, 5.0) * 0.22;
    return (tint * (line + wide) + vec3(0.7) * line * pow(out_, 14.0)) * smoothstep(1.0, 0.7, abs(p.y));
  }`;

// En stripe som kan slås sammen med en annen form, så den ikke koster en egen tegning. Hjørnene står i x og z, og y er så stor at skyggeleggingen kan kjenne den igjen.
// Den har begge sider, for formen den hører til, kan bli tegnet fra innsiden.
export const STRIP = 9;
export function strip() {
  const g = new THREE.PlaneGeometry(2, 2).rotateX(Math.PI / 2).translate(0, STRIP, 0);
  g.setIndex([...g.index.array, ...[...g.index.array].reverse()]);
  return g;
}

// Hver stripe: at er stedet, size er halve lengden og halve høyden som vinkel, tint er fargen. Med round er det en rund glød, og size er i meter.
// pull er hvor mange meter nærmere deg den regnes å ligge når noe kan dekke den. kind sendes til level, som er GLSL og svarer med styrken akkurat nå.
export function streaks(list, { uniforms = {}, level = 'float level(vec3 at, float kind) { return 1.0; }' } = {}) {
  const plane = new THREE.PlaneGeometry(2, 2);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  const add = (name, size, of) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  add('place', 4, (s) => [...s.at, s.kind ?? 0]);
  add('shape', 4, (s) => [...s.size, s.pull ?? 0, s.round ? 1 : 0]);
  add('tint', 3, (s) => s.tint);
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uTint: { value: new THREE.Color(1, 1, 1) }, uDim: { value: 1 }, ...uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime; attribute vec4 place, shape; attribute vec3 tint;
      varying vec2 vAt; varying vec3 vTint; varying float vRound;
      ${STREAK}
      ${level}
      void main() {
        vAt = position.xy; vRound = shape.w;
        vec3 at = (modelMatrix * vec4(place.xyz, 1.0)).xyz;
        float far = distance(at, cameraPosition), on = level(at, place.w) * mix(streakSeen(at), 1.0, shape.w);
        vTint = tint * on;
        vec3 p = streak(at, position.xy, shape.w > 0.5 ? shape.xy / max(far, 1.0) : shape.xy);
        p = cameraPosition + (p - cameraPosition) * max(1.0 - shape.z / max(far, 0.1), 0.2);
        gl_Position = on > 0.002 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); // slukkede tegnes ikke
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTint; uniform float uDim; varying vec2 vAt; varying vec3 vTint; varying float vRound;
      ${STREAK_LIGHT}
      void main() {
        gl_FragColor = vec4((vRound > 0.5 ? vTint * pow(max(1.0 - length(vAt), 0.0), 2.2) : streakLight(vAt, vTint)) * uTint * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
