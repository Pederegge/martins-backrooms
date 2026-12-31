// Hvordan missilene fra romjageren ser ut, se jagermissil.js: en gul kropp med rød snute og grønne finner, i de samme fargene som skipet, og røyken bak.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';

export function look() {
  const paint = (g, r, gr, b) => { const n = g.attributes.position.count; g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, gr, b]).flat(), 3)); return g; };
  const tube = (a, b, long, z) => new THREE.CylinderGeometry(a, b, long, 10).rotateX(-Math.PI / 2).translate(0, 0, z);
  const parts = [
    paint(tube(0.15, 0.15, 1.5, 0), 0.95, 0.62, 0.08),
    paint(tube(0.02, 0.15, 0.45, -0.97), 0.85, 0.1, 0.05),
    paint(tube(0.155, 0.155, 0.12, -0.55), 0.12, 0.12, 0.13),
    paint(tube(0.13, 0.1, 0.16, 0.82), 0.12, 0.12, 0.13),
  ];
  for (let i = 0; i < 4; i++) parts.push(paint(new THREE.BoxGeometry(0.03, 0.36, 0.42).translate(0, 0.28, 0.55).rotateZ((i + 0.5) * Math.PI / 2), 0.08, 0.35, 0.14));
  return mergeGeometries(parts);
}

export const shader = {
  body: (uSun) => new THREE.ShaderMaterial({
    uniforms: { uSun },
    vertexShader: 'attribute vec3 tint; varying vec3 vT, vN; varying float vZ; void main() { vT = tint; vZ = position.z; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    // Sola fra siden, og flammen lyser opp bakenden.
    fragmentShader: 'uniform vec3 uSun; varying vec3 vT, vN; varying float vZ; void main() { gl_FragColor = vec4(vT * (0.3 + 1.1 * max(dot(vN, normalize(uSun)), 0.0)) + vec3(1.6, 0.7, 0.2) * smoothstep(0.55, 0.95, vZ), 1.0);\n#include <colorspace_fragment>\n}',
  }),
  // Først en flamme, så røyk som blir tynn. Fargen på hver er alderen og et tall som gjør dem ulike.
  smoke: (shared) => new THREE.ShaderMaterial({
    uniforms: { ...shared }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt, vAge; void main() { vAt = position.xy; vAge = instanceColor.rg; vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); p.xy += position.xy * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform sampler2D uNoise; varying vec2 vAt, vAge;
      void main() {
        float r = length(vAt), age = vAge.x;
        float lumps = texture2D(uNoise, vAt * 0.32 + vAge.y).r;
        float body = smoothstep(1.0, 0.25, r + (lumps - 0.5) * 0.7);
        float fire = exp(-age * 16.0);
        vec3 c = mix(vec3(0.34, 0.33, 0.36) * (0.6 + 0.6 * lumps), vec3(2.4, 1.3, 0.45), fire);
        gl_FragColor = vec4(c, body * mix(0.38 * (1.0 - age), 0.95, fire));
        #include <colorspace_fragment>
      }`,
  }),
};
